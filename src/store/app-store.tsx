import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState as DeviceState, Platform } from 'react-native';

import { useToast } from '@/components/toast';
import {
  api, ApiError, newOperationId, type Account, type KitchenCommand, type KitchenResult, type Session,
} from '@/lib/stoveside-api';
import type { AppState, Ingredient, PantryItem, Preferences } from '@/types';

import { applyKitchenAction, type KitchenAction } from './kitchen-actions';
import { createInitialState, restoreKitchen, serializeKitchen, type LogMealInput } from './kitchen-state';

type AppContextValue = {
  state: AppState;
  account: Account | null;
  token?: string;
  ready: boolean;
  authenticate: (mode: 'signup' | 'login', email: string, password: string) => Promise<Session>;
  logout: () => Promise<boolean>;
  startDemo: (reset?: boolean) => void;
  addPantryItems: (ingredients: Ingredient[]) => Promise<boolean>;
  removePantryItem: (item: PantryItem) => Promise<boolean>;
  restorePantryItem: (item: PantryItem) => Promise<boolean>;
  togglePantryStatus: (item: PantryItem) => Promise<boolean>;
  setPreferences: (patch: Partial<Preferences>, complete?: boolean) => Promise<boolean>;
  logMeal: (input: LogMealInput, operationId: string, photo?: string) => Promise<boolean>;
  openLogMeal: (recipeId: string) => void;
  closeLogMeal: () => void;
  dismissCelebration: () => void;
  resetApp: () => Promise<boolean>;
};

const AppContext = createContext<AppContextValue | null>(null);
const demoStorageKey = 'stoveside-demo-kitchen-v1';
const legacyStorageKey = 'stoveside-kitchen-v1';
const tokenKey = 'stoveside.session.v1';

async function saveToken(token?: string) {
  if (Platform.OS === 'web') return;
  if (token) await SecureStore.setItemAsync(tokenKey, token);
  else await SecureStore.deleteItemAsync(tokenKey);
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [{ demo, session, ready }, setKitchen] = useState(() => ({
    demo: createInitialState(), session: null as Session | null, ready: false,
  }));
  const current = useRef<Session | null>(null);
  const generation = useRef(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const authPending = useRef(false);
  const { showToast } = useToast();

  const publish = useCallback((value: Session | null) => {
    current.current = value;
    setKitchen((previous) => ({ ...previous, session: value }));
  }, []);

  const setDemo = useCallback((update: (previous: AppState) => AppState) => {
    setKitchen((previous) => ({ ...previous, demo: update(previous.demo) }));
  }, []);

  useEffect(() => {
    let active = true;
    async function restore() {
      let restoredDemo: AppState | null = null;
      let restoredSession: Session | null = null;
      if (Platform.OS === 'web') {
        try {
          const saved = window.localStorage.getItem(demoStorageKey) ?? window.localStorage.getItem(legacyStorageKey);
          const kitchen = saved && restoreKitchen(saved);
          if (kitchen && kitchen.demo) restoredDemo = kitchen;
        } catch {}
      }

      try {
        const token = Platform.OS === 'web' ? undefined : await SecureStore.getItemAsync(tokenKey) ?? undefined;
        if (Platform.OS === 'web' || token) {
          const restored = await api<Session>('/session', { token, timeoutMs: 10_000 });
          restoredSession = { ...restored, token };
        }
      } catch (error) {
        if (active && error instanceof ApiError && error.status === 401) await saveToken().catch(() => {});
      } finally {
        if (active) {
          current.current = restoredSession;
          setKitchen((previous) => ({
            demo: restoredDemo ?? previous.demo, session: restoredSession, ready: true,
          }));
        }
      }
    }
    void restore();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!ready || Platform.OS !== 'web') return;
    try {
      // An empty value also records that the old prototype's key has been read.
      window.localStorage.setItem(demoStorageKey, demo.started && demo.demo ? serializeKitchen(demo) : 'null');
    } catch {}
  }, [demo, ready]);

  const authenticate = useCallback(async (mode: 'signup' | 'login', email: string, password: string) => {
    if (authPending.current) throw new Error('Please wait for the current request.');
    authPending.current = true;
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const next = await api<Session>(`/auth/${mode}`, { body: { email, password, timeZone } });
      try {
        await saveToken(next.token);
      } catch {
        showToast('You may need to sign in again after closing the app.');
      }
      generation.current += 1;
      publish(next);
      return next;
    } finally {
      authPending.current = false;
    }
  }, [publish, showToast]);

  const perform = useCallback(async (
    action: KitchenAction, operationId = newOperationId(), photo?: string,
  ): Promise<boolean> => {
    const active = current.current;
    if (!active) {
      setDemo((previous) => applyKitchenAction(previous, action));
      return true;
    }
    if (authPending.current) return false;
    const when = generation.current;
    const command: KitchenCommand = { operationId, action, photo };
    const job = queue.current.then(async () => {
      if (when !== generation.current) return false;
      try {
        let result: KitchenResult;
        try {
          result = await api<KitchenResult>('/kitchen/action', { body: command, token: active.token });
        } catch (error) {
          if (!(error instanceof ApiError) || error.status !== 0) throw error;
          result = await api<KitchenResult>('/kitchen/action', { body: command, token: active.token });
        }
        const latest = current.current;
        if (!latest || when !== generation.current) return false;
        const earned = [...new Set([...(latest.state.celebration ?? []), ...result.newlyEarned])];
        publish({
          ...latest,
          state: {
            ...result.state,
            celebration: action.type === 'reset' ? null : earned.length ? earned : null,
            logSheetRecipeId: latest.state.logSheetRecipeId,
          },
        });
        return true;
      } catch (error) {
        if (when !== generation.current) return false;
        if (error instanceof ApiError && error.status === 401) {
          generation.current += 1;
          publish(null);
          await saveToken().catch(() => {});
        }
        showToast(error instanceof ApiError ? error.message : 'Could not save your changes.');
        return false;
      }
    });
    queue.current = job;
    return job;
  }, [publish, setDemo, showToast]);

  useEffect(() => {
    function refresh() {
      const active = current.current;
      if (!active || authPending.current) return;
      const when = generation.current;
      const job = queue.current.then(async () => {
        if (when !== generation.current || authPending.current) return;
        try {
          const latest = await api<Session>('/session', { token: active.token, timeoutMs: 5_000 });
          const presented = current.current;
          if (!presented || when !== generation.current) return;
          publish({
            ...latest, token: active.token,
            state: {
              ...latest.state, celebration: presented.state.celebration,
              logSheetRecipeId: presented.state.logSheetRecipeId,
            },
          });
        } catch (error) {
          if (when === generation.current && error instanceof ApiError && error.status === 401) {
            generation.current += 1;
            publish(null);
            await saveToken().catch(() => {});
            showToast('Your session expired. Sign in again.');
          }
        }
      });
      queue.current = job;
    }
    if (Platform.OS === 'web') {
      window.addEventListener('focus', refresh);
      return () => window.removeEventListener('focus', refresh);
    }
    const subscription = DeviceState.addEventListener('change', (status) => { if (status === 'active') refresh(); });
    return () => subscription.remove();
  }, [publish, showToast]);

  const logout = useCallback(async () => {
    const active = current.current;
    if (!active) return true;
    if (authPending.current) return false;
    authPending.current = true;
    try {
      await queue.current;
      await api('/auth/logout', { body: {}, token: active.token });
      await saveToken().catch(() => {});
      generation.current += 1;
      publish(null);
      return true;
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : 'Could not sign out. Try again.');
      return false;
    } finally {
      authPending.current = false;
    }
  }, [publish, showToast]);

  const present = useCallback((change: Partial<AppState>) => {
    const active = current.current;
    if (active) publish({ ...active, state: { ...active.state, ...change } });
    else setDemo((previous) => ({ ...previous, ...change }));
  }, [publish, setDemo]);

  const value = useMemo<AppContextValue>(() => ({
    state: session?.state ?? demo,
    account: session?.user ?? null,
    token: session?.token,
    ready,
    authenticate,
    logout,
    startDemo: (reset = false) => setDemo((previous) =>
      !reset && previous.demo && previous.started ? previous : createInitialState(true)),
    addPantryItems: (ingredients) => perform({ type: 'add', ingredients }),
    removePantryItem: (item) => perform({ type: 'remove', id: item.id }),
    restorePantryItem: (ingredient) => perform({ type: 'restore', ingredient }),
    togglePantryStatus: (item) => perform({ type: 'status', id: item.id, status: item.status === 'have' ? 'low' : 'have' }),
    setPreferences: (patch, complete = false) => perform({
      type: 'preferences',
      patch: Object.hasOwn(patch, 'equipment') ? { ...patch, equipment: patch.equipment ?? null } : patch,
      complete,
    }),
    logMeal: (meal, operationId, photo) => perform({ type: 'log', meal }, operationId, photo),
    openLogMeal: (recipeId) => present({ logSheetRecipeId: recipeId }),
    closeLogMeal: () => present({ logSheetRecipeId: null }),
    dismissCelebration: () => present({ celebration: null }),
    resetApp: () => perform({ type: 'reset' }),
  }), [session, demo, ready, authenticate, logout, perform, present, setDemo]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used within AppProvider.');
  return value;
}
