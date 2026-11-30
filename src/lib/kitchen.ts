import { INGREDIENTS_BY_ID } from '@/data/ingredients';
import { matchRecipe } from '@/lib/pantry';
import type { AppState, PantryCategory, Recipe } from '@/types';

export const EQUIPMENT = [
  { id: 'skillet', label: 'Skillet', tools: ['Large skillet', 'Frying pan'] },
  { id: 'pot', label: 'Pot', tools: ['Large pot'] },
  { id: 'second-pot', label: 'Second pot', tools: ['Small pot'] },
  { id: 'oven', label: 'Oven', tools: ['Oven', 'Baking tray'] },
  { id: 'microwave', label: 'Microwave', tools: ['Microwave'] },
  { id: 'blender', label: 'Blender', tools: ['Blender'] },
  { id: 'wok', label: 'Wok', tools: ['Wok'] },
  { id: 'grill', label: 'Grill', tools: ['Grill'] },
  { id: 'air-fryer', label: 'Air fryer', tools: ['Air fryer'] },
  { id: 'slow-cooker', label: 'Slow cooker', tools: ['Slow cooker'] },
];

export const DIETARY = ['None', 'Vegetarian', 'Vegan', 'Pescatarian', 'Gluten-free', 'Dairy-free', 'Nut-free', 'Halal', 'Kosher'];
export const RECIPE_SORTS = ['Best match', 'Fastest', 'Fewest tools', 'Fewest ingredients'] as const;
export type RecipeSort = (typeof RECIPE_SORTS)[number];

export function isOnePan(recipe: Recipe): boolean {
  return recipe.panLabel === '1 pan' || recipe.panLabel === '1 pot';
}

function ingredientCategory(recipe: Recipe, id: string): PantryCategory | undefined {
  const ingredient = recipe.ingredients.find((entry) => entry.id === id);
  return ingredient?.category ?? INGREDIENTS_BY_ID[id]?.category;
}

export function kitchenMatches(state: AppState, recipes: Recipe[]) {
  const { prefs, pantry } = state;
  const dietary = prefs.dietary;
  const equipment = prefs.equipment;
  const knownEquipment = equipment === undefined
    ? null
    : new Set(EQUIPMENT.filter(({ id }) => equipment.includes(id)).flatMap(({ tools }) => tools));

  return recipes.filter((recipe) => {
    const animalProtein = recipe.ingredients.some(
      ({ id }) => ingredientCategory(recipe, id) === 'Meat & Fish',
    );
    const dairy = recipe.ingredients.some(({ id }) =>
      id !== 'eggs' && ingredientCategory(recipe, id) === 'Dairy & Eggs',
    );
    const eggs = recipe.ingredients.some(({ id }) => id === 'eggs');
    const honey = recipe.ingredients.some(({ id }) => id === 'honey');
    const gluten = recipe.ingredients.some(({ id, name }) =>
      /flour|pasta|spaghetti|noodle|bread|couscous|barley|tortilla|pastry/.test(
        `${id} ${name ?? ''}`.toLowerCase(),
      ),
    );

    if (dietary.includes('Vegan') && (animalProtein || dairy || eggs || honey)) return false;
    if (dietary.includes('Vegetarian') && animalProtein) return false;
    if (dietary.includes('Dairy-free') && dairy) return false;
    if (dietary.includes('Gluten-free') && gluten) return false;
    if (knownEquipment && recipe.tools.some((tool) => tool !== 'Cutting board' && !knownEquipment.has(tool))) {
      return false;
    }
    return true;
  }).map((recipe) => ({ recipe, match: matchRecipe(recipe, pantry) }));
}

export function sortKitchenMatches(matches: ReturnType<typeof kitchenMatches>, sort: RecipeSort) {
  return [...matches].sort((a, b) => {
    const fastest = a.recipe.minutes - b.recipe.minutes;
    if (sort === 'Fastest') return fastest;
    if (sort === 'Fewest tools') return a.recipe.tools.length - b.recipe.tools.length || fastest;
    if (sort === 'Fewest ingredients') {
      return a.recipe.ingredients.length - b.recipe.ingredients.length || fastest;
    }
    return a.match.missing.length - b.match.missing.length ||
      a.match.low.length - b.match.low.length || fastest;
  });
}

export function isRecipeHidden(state: AppState, id: string, now = Date.now()) {
  const hiddenAt = state.hiddenRecipes[id];
  return hiddenAt !== undefined && now - hiddenAt < 30 * 24 * 60 * 60 * 1000;
}

export function timeLimit(time: string) {
  return time === '60+' ? Infinity : Number.parseInt(time, 10) || 30;
}
