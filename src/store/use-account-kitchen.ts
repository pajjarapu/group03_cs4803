import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState as DeviceAppState, Platform } from 'react-native';

import type { AchievementId } from '@/lib/achievements';
import {
  apiEnabled,
  KitchenApiError,
  kitchenRequest,
  type KitchenSnapshot,
  type Mutation,
  type SessionResponse,
} from '@/lib/kitchen-api';
import { readSessionToken, storeSessionToken } from '@/lib/session-storage';

type Session = { token?: string };
type ConnectedKitchen = {
  session: Session;
  kitchen: KitchenSnapshot;
};
type Call = <T>(path: string, method?: string, body?: object) => Promise<T>;
type Mutate = (call: Call, apply: (mutation: Mutation) => void) => Promise<void>;

export function useAccountKitchen() {
  const [connected, setConnected] = useState<ConnectedKitchen | null>(null);
  const [ready, setReady] = useState(!apiEnabled);
  const [startupError, setStartupError] = useState<string | null>(null);
  const [awards, setAwards] = useState<AchievementId[] | null>(null);
  const active = useRef<Session | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const clear = useCallback(async () => {
    active.current = null;
    setConnected(null);
    setAwards(null);
    await storeSessionToken();
  }, []);

  const connect = useCallback(async (session: Session) => {
    const kitchen = await kitchenRequest<KitchenSnapshot>('/me/bootstrap', { token: session.token });
    if (active.current !== session) return;
    setConnected({ session, kitchen });
    setAwards(null);
    return kitchen;
  }, []);

  const restore = useCallback(async () => {
    setStartupError(null);
    setReady(false);
    const session = active.current ?? { token: await readSessionToken() };
    active.current = session;
    try {
      if (Platform.OS !== 'web' && !session.token) return;
      await connect(session);
    } catch (error) {
      if (active.current !== session) return;
      if (error instanceof KitchenApiError && error.status === 401) await clear();
      else setStartupError(error instanceof Error ? error.message : 'Could not load your kitchen.');
    } finally {
      setReady(true);
    }
  }, [clear, connect]);

  useEffect(() => {
    if (!apiEnabled) return;
    const timer = setTimeout(() => void restore(), 0);
    return () => clearTimeout(timer);
  }, [restore]);

  const authenticate = useCallback(async (mode: 'signup' | 'login', email: string, password: string) => {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC';
    const body = { email, password, ...(mode === 'signup' ? { timeZone } : {}) };
    const result = await kitchenRequest<SessionResponse>(`/auth/${mode}`, { method: 'POST', body });
    const session = { token: result.token };
    active.current = session;
    if (result.token) await storeSessionToken(result.token);
    setStartupError(null);
    try {
      return await connect(session);
    } catch (error) {
      if (active.current === session) setStartupError('Your account is signed in. Try loading your kitchen again.');
      throw error;
    }
  }, [connect]);

  const run = useCallback((operation: Mutate, session = active.current) => {
    const task = queue.current.then(async () => {
      if (!session || active.current !== session) throw new Error('Sign in to access your kitchen.');
      const call: Call = (path, method, body) => kitchenRequest(path, { token: session.token, method, body });
      const apply = ({ kitchen, newlyEarned }: Mutation) => {
        if (active.current !== session) return;
        setConnected((previous) => previous?.session === session ? { ...previous, kitchen } : previous);
        if (newlyEarned?.length) setAwards((previous) => [...new Set([...(previous ?? []), ...newlyEarned])]);
      };
      try {
        await operation(call, apply);
      } catch (error) {
        if (error instanceof KitchenApiError && error.status === 401 && active.current === session) await clear();
        throw error;
      }
    });
    queue.current = task.catch(() => {});
    return task;
  }, [clear]);

  const refresh = useCallback(() => run(async (call, apply) => {
    apply({ kitchen: await call<KitchenSnapshot>('/me/bootstrap') });
  }), [run]);

  const midnight = connected?.kitchen.progress.nextLocalMidnightAt;
  useEffect(() => {
    if (!midnight) return;
    const refreshIfPossible = () => void refresh().catch(() => {});
    const timer = setTimeout(refreshIfPossible, Math.max(1000, Date.parse(midnight) - Date.now() + 500));
    const subscription = DeviceAppState.addEventListener('change', (status) => {
      if (status === 'active') refreshIfPossible();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [midnight, refresh]);

  const logout = useCallback(async () => {
    await run(async (call) => {
      await call('/auth/logout', 'POST');
      await clear();
    });
  }, [clear, run]);

  return { connected, ready, startupError, authenticate, restore, run, logout, awards, setAwards };
}
