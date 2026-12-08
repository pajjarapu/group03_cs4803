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
import { api, ApiError } from '@/lib/stoveside-api';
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
  const [attempt, setAttempt] = useState(0);

  const registerRecipe = useCallback((recipe: Recipe) => {
    setExtras((previous) => previous[recipe.id] ? previous : { ...previous, [recipe.id]: recipe });
  }, []);

  useEffect(() => {
    let active = true;

    api<{ recipes: Recipe[]; limited: boolean }>('/recipes')
      .then(({ recipes: loaded, limited }) => {
        if (!active) return;
        setRecipes(withCustomRecipes(loaded));
        setStatus(limited ? 'error' : 'ready');
        setError(limited ? 'Could not refresh recipes from TheMealDB.' : null);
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
  }, [attempt]);

  const refresh = useCallback(() => {
    setStatus('loading');
    setError(null);
    setAttempt((previous) => previous + 1);
  }, []);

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

    try {
      const recipe = await api<Recipe>(`/recipes/${encodeURIComponent(id)}`);
      registerRecipe(recipe);
      return recipe;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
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
