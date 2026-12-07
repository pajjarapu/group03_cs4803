import { useRecipeCatalog } from '@/store/recipe-catalog';

export function useRecipe(id: string | undefined) {
  const { recipesById, status, error, refresh } = useRecipeCatalog();
  const recipe = id && Object.hasOwn(recipesById, id) ? recipesById[id] : undefined;
  return {
    recipe,
    failed: !recipe && status !== 'loading',
    retry: refresh,
    catalogStatus: status,
    catalogError: error,
  };
}
