import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  fetchRecipeCatalog,
  getCachedRecipe,
  lookupRecipe as lookupRecipeFromApi,
} from '@/lib/recipe-api';
import type { Recipe } from '@/types';

export type CatalogStatus = 'loading' | 'ready' | 'error';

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
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [extras, setExtras] = useState<Record<string, Recipe>>({});
  const [status, setStatus] = useState<CatalogStatus>('loading');
  const [error, setError] = useState<string | null>(null);

  const registerRecipe = useCallback((recipe: Recipe) => {
    setExtras((previous) => previous[recipe.id] ? previous : { ...previous, [recipe.id]: recipe });
  }, []);

  const load = useCallback(() => {
    let active = true;

    fetchRecipeCatalog()
      .then((loaded) => {
        if (!active) return;
        setRecipes(loaded);
        setStatus('ready');
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setError(
          reason instanceof Error && reason.message
            ? reason.message
            : 'Could not reach the Recipe API.',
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
    const cached = getCachedRecipe(id);
    if (cached) {
      registerRecipe(cached);
      return cached;
    }

    const recipe = await lookupRecipeFromApi(id);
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
