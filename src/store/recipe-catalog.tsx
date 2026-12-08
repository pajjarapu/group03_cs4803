import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { CUSTOM_RECIPES, CUSTOM_RECIPES_BY_ID } from '@/data/custom-recipes';
import { fetchMealCatalog, getCachedRecipe, lookupMeal } from '@/lib/meal-db';
import type { Recipe } from '@/types';

export type CatalogStatus = 'loading' | 'ready' | 'error';

function withCustomRecipes(recipes: Recipe[]): Recipe[] {
  const apiIds = new Set(recipes.map((recipe) => recipe.id));
  return [
    ...CUSTOM_RECIPES.filter((recipe) => !apiIds.has(recipe.id)),
    ...recipes,
  ];
}

type RecipeCatalogValue = {
  recipes: Recipe[];
  recipesById: Record<string, Recipe>;
  status: CatalogStatus;
  error: string | null;
  refresh: () => void;
  lookupRecipe: (id: string) => Promise<Recipe | null>;
};

const RecipeCatalogContext = createContext<RecipeCatalogValue | null>(null);

export function RecipeCatalogProvider({ children }: { children: ReactNode }) {
  const [recipes, setRecipes] = useState<Recipe[]>(() => [...CUSTOM_RECIPES]);
  const [extras, setExtras] = useState<Record<string, Recipe>>({});
  const [status, setStatus] = useState<CatalogStatus>('loading');
  const [error, setError] = useState<string | null>(null);

  const registerRecipe = useCallback((recipe: Recipe) => {
    setExtras((previous) => previous[recipe.id] ? previous : { ...previous, [recipe.id]: recipe });
  }, []);

  const load = useCallback(() => {
    let active = true;

    fetchMealCatalog()
      .then((loaded) => {
        if (!active) return;
        setRecipes(withCustomRecipes(loaded));
        setStatus('ready');
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setError(
          reason instanceof Error && reason.message
            ? reason.message
            : 'Could not reach TheMealDB.',
        );
        setStatus('error');
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => load(), [load]);

  const refresh = useCallback(() => {
    setStatus('loading');
    setError(null);
    load();
  }, [load]);

  const recipesById = useMemo(() => {
    const byId: Record<string, Recipe> = {};
    for (const recipe of recipes) byId[recipe.id] = recipe;
    for (const [id, recipe] of Object.entries(extras)) {
      if (!byId[id]) byId[id] = recipe;
    }
    return byId;
  }, [recipes, extras]);

  const lookupRecipe = useCallback(async (id: string) => {
    const custom = CUSTOM_RECIPES_BY_ID[id];
    if (custom) return custom;

    const cached = getCachedRecipe(id);
    if (cached) {
      registerRecipe(cached);
      return cached;
    }

    const recipe = await lookupMeal(id);
    if (recipe) registerRecipe(recipe);
    return recipe;
  }, [registerRecipe]);

  const value = useMemo<RecipeCatalogValue>(
    () => ({
      recipes,
      recipesById,
      status,
      error,
      refresh,
      lookupRecipe,
    }),
    [recipes, recipesById, status, error, refresh, lookupRecipe],
  );

  return (
    <RecipeCatalogContext.Provider value={value}>{children}</RecipeCatalogContext.Provider>
  );
}

export function useRecipeCatalog(): RecipeCatalogValue {
  const context = useContext(RecipeCatalogContext);
  if (!context) {
    throw new Error('useRecipeCatalog must be used inside a RecipeCatalogProvider');
  }
  return context;
}
