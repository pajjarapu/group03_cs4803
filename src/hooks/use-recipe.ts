import { useCallback, useEffect, useState } from 'react';

import { useRecipeCatalog } from '@/store/recipe-catalog';
import type { Recipe } from '@/types';

/**
 * Load one recipe from the catalog cache, fetching it from TheMealDB when it
 * is not part of the current catalog (for example a history entry or deep link).
 */
export function useRecipe(id: string | undefined) {
  const { recipesById, lookupRecipe, status, error } = useRecipeCatalog();
  const [fetched, setFetched] = useState<{ id: string; recipe: Recipe | null } | null>(null);
  const [attempt, setAttempt] = useState(0);

  const cached = id ? recipesById[id] : undefined;
  const fetchedForId = fetched && fetched.id === id ? fetched : null;
  const recipe = cached ?? fetchedForId?.recipe ?? undefined;
  const failed = !id || fetchedForId?.recipe === null;

  useEffect(() => {
    if (!id || cached) return;
    let active = true;

    lookupRecipe(id)
      .then((result) => {
        if (active) setFetched({ id, recipe: result });
      })
      .catch(() => {
        if (active) setFetched({ id, recipe: null });
      });

    return () => {
      active = false;
    };
  }, [attempt, cached, id, lookupRecipe]);

  const retry = useCallback(() => {
    setFetched(null);
    setAttempt((previous) => previous + 1);
  }, []);

  return {
    recipe,
    failed,
    retry,
    catalogStatus: status,
    catalogError: error,
  };
}
