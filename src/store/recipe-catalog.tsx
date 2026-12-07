import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { INGREDIENTS } from '@/data/ingredients';
import { RECIPES } from '@/data/recipes';
import { apiEnabled, kitchenRequest, type Catalog } from '@/lib/kitchen-api';
import type { Recipe } from '@/types';

export type CatalogStatus = 'loading' | 'ready' | 'error';
type CatalogContextValue = Catalog & {
  recipesById: Record<string, Recipe>;
  status: CatalogStatus;
  error: string | null;
  refresh: () => void;
};

const bundled = { ingredients: INGREDIENTS, recipes: RECIPES };
const RecipeCatalogContext = createContext<CatalogContextValue | null>(null);

export function RecipeCatalogProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState<Catalog>(bundled);
  const [status, setStatus] = useState<CatalogStatus>(apiEnabled ? 'loading' : 'ready');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!apiEnabled) return;
    let active = true;
    kitchenRequest<Catalog>('/catalog').then((loaded) => {
      if (!active) return;
      setCatalog(loaded);
      setStatus('ready');
    }).catch((reason: unknown) => {
      if (!active) return;
      setError(reason instanceof Error ? reason.message : 'Could not load the recipe catalog.');
      setStatus('error');
    });
    return () => { active = false; };
  }, [attempt]);

  const refresh = useCallback(() => {
    if (!apiEnabled) return;
    setStatus('loading');
    setError(null);
    setAttempt((value) => value + 1);
  }, []);

  const recipesById = useMemo(() => Object.fromEntries(
    catalog.recipes.map((recipe) => [recipe.id, recipe]),
  ), [catalog]);

  return (
    <RecipeCatalogContext.Provider value={{ ...catalog, recipesById, status, error, refresh }}>
      {children}
    </RecipeCatalogContext.Provider>
  );
}

export function useRecipeCatalog() {
  const value = useContext(RecipeCatalogContext);
  if (!value) throw new Error('useRecipeCatalog must be used inside a RecipeCatalogProvider');
  return value;
}
