import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { useToast } from '@/components/toast';
import { apiEnabled, mealPhotoUrl, type Account, type Mutation } from '@/lib/kitchen-api';
import type {
  AppState,
  PantryItem,
  Preferences,
  Recipe,
} from '@/types';

import {
  addIngredients,
  createInitialState,
  recordMeal,
  restoreIngredient,
  restoreKitchen,
  serializeKitchen,
  type IngredientEntry,
  type LogMealInput,
} from './kitchen-state';
import { useAccountKitchen } from './use-account-kitchen';

type SubmitMeal = LogMealInput & { clientLogId: string; photoBase64?: string };

type AppContextValue = {
  state: AppState;
  ready: boolean;
  account?: Account;
  today?: string;
  photoHeaders?: Record<string, string>;
  startupError: string | null;
  authenticate: ReturnType<typeof useAccountKitchen>['authenticate'];
  retryConnection: () => Promise<void>;
  signOut: () => Promise<boolean>;
  startKitchen: (demo: boolean) => void;
  addPantryItems: (ingredients: IngredientEntry[]) => Promise<boolean>;
  removePantryItem: (item: PantryItem) => Promise<boolean>;
  restorePantryItem: (item: PantryItem) => Promise<boolean>;
  togglePantryStatus: (item: PantryItem) => Promise<boolean>;
  hideRecipe: (recipe: Recipe) => Promise<boolean>;
  showRecipe: (recipeId: string) => Promise<boolean>;
  setPreferences: (patch: Partial<Preferences>, finishOnboarding?: boolean) => Promise<boolean>;
  logMeal: (input: SubmitMeal) => Promise<boolean>;
  openLogMeal: (recipeId: string) => void;
  closeLogMeal: () => void;
  dismissCelebration: () => void;
  resetApp: () => Promise<boolean>;
};

const AppContext = createContext<AppContextValue | null>(null);

const STORAGE_KEY = 'stoveside-kitchen-v1';

export function AppProvider({ children }: { children: ReactNode }) {
  const [local, setLocal] = useState<AppState>(() => createInitialState());
  const [localReady, setLocalReady] = useState(Platform.OS !== 'web');
  const [remoteSheet, setRemoteSheet] = useState<{ accountId: string; recipeId: string } | null>(null);
  const { showToast } = useToast();
  const { connected, ready: accountReady, startupError, authenticate, restore, run, logout, awards, setAwards } = useAccountKitchen();
  const snapshot = connected?.kitchen;
  const account = snapshot?.user;
  const ready = localReady && accountReady;
  const state = useMemo<AppState>(() => {
    if (!snapshot) return local;
    const { progress } = snapshot;
    return {
      pantry: snapshot.pantry,
      prefs: { ...snapshot.preferences, equipment: snapshot.preferences.equipment ?? undefined },
      cookedDays: progress.cookedDays,
      bestStreak: progress.bestStreak,
      started: snapshot.onboardingComplete,
      demo: false,
      mealsCooked: progress.mealsCooked,
      recipesTried: progress.recipesTried,
      triedRecipeIds: progress.triedRecipeIds,
      onePanTried: progress.onePanTried,
      avgRating: progress.avgRating ?? 0,
      ratingsCount: progress.ratingsCount,
      history: snapshot.recentMeals.map(({ photoAvailable, ...meal }) => ({
        ...meal, rating: meal.rating ?? 0, photoUri: photoAvailable ? mealPhotoUrl(meal.id) : undefined,
      })),
      hiddenRecipes: snapshot.hiddenRecipes,
      earnedAchievementIds: progress.achievements.filter(({ unlockedAt }) => unlockedAt).map(({ id }) => id),
      celebration: awards,
      logSheetRecipeId: remoteSheet?.accountId === snapshot.user.id ? remoteSheet.recipeId : null,
    };
  }, [awards, local, remoteSheet, snapshot]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    // Deferring the storage read also keeps the first browser render consistent with SSR.
    const timer = setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const kitchen = restoreKitchen(saved);
          if (kitchen) setLocal(kitchen);
        }
      } catch {
        // The kitchen still works for this session if browser storage is unavailable.
      }
      setLocalReady(true);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!localReady || Platform.OS !== 'web') return;
    try {
      if (!local.started) {
        window.localStorage.removeItem(STORAGE_KEY);
        return;
      }
      window.localStorage.setItem(STORAGE_KEY, serializeKitchen(local));
    } catch {
      // Session updates still work with storage disabled.
    }
  }, [localReady, local]);

  const attempt = useCallback(async (operation: () => Promise<void>) => {
    try {
      await operation();
      return true;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not update your kitchen. Try again.');
      return false;
    }
  }, [showToast]);

  const mutate = useCallback(async (
    method: string,
    path: string,
    body: object | undefined,
    localUpdate: (previous: AppState) => AppState,
  ) => {
    if (!connected) {
      setLocal(localUpdate);
      return true;
    }
    return attempt(() => run(async (call, apply) => {
      apply(await call<Mutation>(path, method, body));
    }, connected.session));
  }, [attempt, connected, run]);

  const startKitchen = (demo: boolean) => {
    if (!account) setLocal((prev) => demo ? createInitialState(true) : { ...prev, started: true });
  };

  const addPantryItems = (ingredients: IngredientEntry[]) => mutate(
    'POST', '/me/pantry', { ingredientIds: ingredients.map((entry) => typeof entry === 'string' ? entry : entry.id) },
    (prev) => addIngredients(prev, ingredients),
  );

  const removePantryItem = (item: PantryItem) =>
    mutate('DELETE', `/me/pantry/${encodeURIComponent(item.id)}`, undefined, (prev) => ({
      ...prev,
      pantry: prev.pantry.filter((entry) => entry.id !== item.id),
    }));

  const restorePantryItem = (item: PantryItem) =>
    mutate('PUT', `/me/pantry/${encodeURIComponent(item.id)}`, { status: item.status }, (prev) => restoreIngredient(prev, item));

  const togglePantryStatus = (item: PantryItem) => {
    const status = item.status === 'have' ? 'low' : 'have';
    return mutate('PATCH', `/me/pantry/${encodeURIComponent(item.id)}`, { status }, (prev) => ({
      ...prev,
      pantry: prev.pantry.map((entry) => entry.id === item.id ? { ...entry, status } : entry),
    }));
  };

  const hideRecipe = (recipe: Recipe) =>
    mutate('PUT', `/me/hidden-recipes/${encodeURIComponent(recipe.id)}`, undefined, (prev) => ({
      ...prev,
      hiddenRecipes: { ...prev.hiddenRecipes, [recipe.id]: Date.now() },
    }));

  const showRecipe = (recipeId: string) =>
    mutate('DELETE', `/me/hidden-recipes/${encodeURIComponent(recipeId)}`, undefined, (prev) => {
      const hiddenRecipes = { ...prev.hiddenRecipes };
      delete hiddenRecipes[recipeId];
      return { ...prev, hiddenRecipes };
    });

  const setPreferences = (patch: Partial<Preferences>, finishOnboarding = false) => {
    const body = {
      ...patch,
      ...('equipment' in patch ? { equipment: patch.equipment ?? null } : {}),
      ...(finishOnboarding ? { onboardingComplete: true } : {}),
    };
    return mutate('PATCH', '/me/preferences', body, (prev) => ({
      ...prev,
      started: prev.started || finishOnboarding,
      prefs: { ...prev.prefs, ...patch },
    }));
  };

  const logMeal = async (input: SubmitMeal) => {
    if (!connected) {
      setLocal((prev) => recordMeal(prev, input));
      return true;
    }
    return attempt(() => run(async (call, apply) => {
      const result = await call<Mutation & { mealId: string }>('/me/meals', 'POST', {
        clientLogId: input.clientLogId,
        recipeId: input.recipeId,
        updates: input.updates,
        rating: input.rating || null,
      });
      apply(result);
      if (!input.photoBase64) return;
      const path = `/me/meals/${encodeURIComponent(result.mealId)}/photo`;
      const body = { imageBase64: input.photoBase64 };
      try {
        apply(await call<Mutation>(path, 'PUT', body));
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not save the photo.';
        showToast(`Meal saved. ${message}`, {
          actionLabel: 'Retry photo',
          onAction: () => void attempt(() => run(async (retry, applyRetry) => {
            applyRetry(await retry<Mutation>(path, 'PUT', body));
          }, connected.session)),
        });
      }
    }, connected.session));
  };

  const dismissCelebration = () => {
    if (account) setAwards(null);
    else setLocal((prev) => ({ ...prev, celebration: null }));
  };

  const openLogMeal = (recipeId: string) => {
    if (account) setRemoteSheet({ accountId: account.id, recipeId });
    else setLocal((prev) => ({ ...prev, logSheetRecipeId: recipeId }));
  };

  const closeLogMeal = () => {
    setRemoteSheet(null);
    setLocal((prev) => prev.logSheetRecipeId ? { ...prev, logSheetRecipeId: null } : prev);
  };

  const resetApp = async () => {
    const reset = await mutate('DELETE', '/me/kitchen', undefined, () => createInitialState());
    if (reset) {
      setAwards(null);
      setRemoteSheet(null);
    }
    return reset;
  };

  const value: AppContextValue = {
    state,
    ready,
    account,
    today: snapshot?.progress.today,
    photoHeaders: connected?.session.token ? { Authorization: `Bearer ${connected.session.token}` } : undefined,
    startupError: apiEnabled ? startupError : null,
    authenticate,
    retryConnection: restore,
    signOut: () => attempt(async () => {
      await logout();
      setRemoteSheet(null);
    }),
    startKitchen,
    addPantryItems,
    removePantryItem,
    restorePantryItem,
    togglePantryStatus,
    hideRecipe,
    showRecipe,
    setPreferences,
    logMeal,
    openLogMeal,
    closeLogMeal,
    dismissCelebration,
    resetApp,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used inside an AppProvider');
  }
  return context;
}
