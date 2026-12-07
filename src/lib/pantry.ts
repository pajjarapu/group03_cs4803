import { INGREDIENTS_BY_ID } from '@/data/ingredients';
import type { PantryItem, Recipe, RecipeIngredient } from '@/types';

export type RecipeMatch = {
  /** Names of ingredients with no pantry entry at all. */
  missing: string[];
  /** Names of ingredients in the pantry but running low. */
  low: string[];
  /** Ingredients fully stocked. */
  haveCount: number;
  totalTracked: number;
};

/** Ingredients every kitchen is assumed to have, so they never count as missing. */
export const ASSUMED_STAPLES = new Set(['salt', 'black-pepper', 'water']);

export function isAssumedStaple(id: string): boolean {
  return ASSUMED_STAPLES.has(id);
}

export function matchRecipe(recipe: Recipe, pantry: PantryItem[]): RecipeMatch {
  const byId = new Map(pantry.map((item) => [item.id, item]));
  const missing: string[] = [];
  const low: string[] = [];
  const tracked = recipe.ingredients.filter((ingredient) => !ingredient.optional && !isAssumedStaple(ingredient.id));
  let haveCount = 0;

  for (const ingredient of tracked) {
    const item = byId.get(ingredient.id);
    if (!item) {
      missing.push(ingredientName(ingredient));
    } else if (item.status === 'low') {
      low.push(ingredientName(ingredient));
    } else {
      haveCount += 1;
    }
  }

  return { missing, low, haveCount, totalTracked: tracked.length };
}

export function ingredientName(ingredient: RecipeIngredient): string {
  return ingredient.name?.trim() ||
    INGREDIENTS_BY_ID[ingredient.id]?.name ||
    ingredient.id.replace(/-/g, ' ');
}
