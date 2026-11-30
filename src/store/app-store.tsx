import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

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

type AppContextValue = {
  state: AppState;
  ready: boolean;
  startKitchen: (demo: boolean) => void;
  addPantryItems: (ingredients: IngredientEntry[]) => void;
  removePantryItem: (item: PantryItem) => void;
  restorePantryItem: (item: PantryItem) => void;
  togglePantryStatus: (item: PantryItem) => void;
  hideRecipe: (recipe: Recipe) => void;
  showRecipe: (recipeId: string) => void;
  setPreferences: (patch: Partial<Preferences>) => void;
  logMeal: (input: LogMealInput) => void;
  openLogMeal: (recipeId: string) => void;
  closeLogMeal: () => void;
  dismissCelebration: () => void;
  resetApp: () => void;
};

const AppContext = createContext<AppContextValue | null>(null);

const STORAGE_KEY = 'stoveside-kitchen-v1';

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => createInitialState());
  const [ready, setReady] = useState(Platform.OS !== 'web');

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    // Deferring the storage read also keeps the first browser render consistent with SSR.
    const timer = setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const kitchen = restoreKitchen(saved);
          if (kitchen) setState(kitchen);
        }
      } catch {
        // The kitchen still works for this session if browser storage is unavailable.
      }
      setReady(true);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!ready || Platform.OS !== 'web') return;
    try {
      if (!state.started) {
        window.localStorage.removeItem(STORAGE_KEY);
        return;
      }
      window.localStorage.setItem(STORAGE_KEY, serializeKitchen(state));
    } catch {
      // Session updates still work with storage disabled.
    }
  }, [ready, state]);

  const startKitchen = useCallback((demo: boolean) => {
    setState((prev) => demo ? createInitialState(true) : { ...prev, started: true });
  }, []);

  const addPantryItems = useCallback((ingredients: IngredientEntry[]) => {
    setState((prev) => addIngredients(prev, ingredients));
  }, []);

  const removePantryItem = useCallback((item: PantryItem) => {
    setState((prev) => ({
      ...prev,
      pantry: prev.pantry.filter((entry) => entry.id !== item.id),
    }));
  }, []);

  const restorePantryItem = useCallback((item: PantryItem) => {
    setState((prev) => restoreIngredient(prev, item));
  }, []);

  const togglePantryStatus = useCallback((item: PantryItem) => {
    setState((prev) => ({
      ...prev,
      pantry: prev.pantry.map((entry) =>
        entry.id === item.id
          ? { ...entry, status: entry.status === 'have' ? 'low' : 'have' }
          : entry,
      ),
    }));
  }, []);

  const hideRecipe = useCallback((recipe: Recipe) => {
    setState((prev) => ({
      ...prev,
      hiddenRecipes: { ...prev.hiddenRecipes, [recipe.id]: Date.now() },
    }));
  }, []);

  const showRecipe = useCallback((recipeId: string) => {
    setState((prev) => {
      const hiddenRecipes = { ...prev.hiddenRecipes };
      delete hiddenRecipes[recipeId];
      return { ...prev, hiddenRecipes };
    });
  }, []);

  const setPreferences = useCallback((patch: Partial<Preferences>) => {
    setState((prev) => ({ ...prev, prefs: { ...prev.prefs, ...patch } }));
  }, []);

  const logMeal = useCallback((input: LogMealInput) => {
    setState((prev) => recordMeal(prev, input));
  }, []);

  const dismissCelebration = useCallback(() => {
    setState((prev) => ({ ...prev, celebration: null }));
  }, []);

  const openLogMeal = useCallback((recipeId: string) => {
    setState((prev) => ({ ...prev, logSheetRecipeId: recipeId }));
  }, []);

  const closeLogMeal = useCallback(() => {
    setState((prev) => ({ ...prev, logSheetRecipeId: null }));
  }, []);

  const resetApp = useCallback(() => {
    setState(createInitialState());
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      ready,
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
    }),
    [
      state,
      ready,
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
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used inside an AppProvider');
  }
  return context;
}
