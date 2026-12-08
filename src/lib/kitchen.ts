import { INGREDIENTS_BY_ID } from '@/data/ingredients';
import { matchRecipe } from '@/lib/pantry';
import type { AppState, PantryCategory, Preferences, Recipe } from '@/types';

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

export type RecipeDifficulty = 'Any' | Recipe['difficulty'];
export type RecipeReadiness = 'Any' | 'Ready' | 'Have everything';

export type RecipeFilters = {
  time: string;
  equipment?: string[];
  dietary: string[];
  difficulty: RecipeDifficulty;
  readiness: RecipeReadiness;
  useLowIngredients: boolean;
  newToMe: boolean;
  onePan: boolean;
};

export type KitchenMatchOptions = {
  dietary: string[];
  equipment?: string[];
};

export function defaultRecipeFilters(prefs: Preferences): RecipeFilters {
  return {
    time: prefs.time,
    equipment: prefs.equipment,
    dietary: prefs.dietary,
    difficulty: prefs.skill === 'Beginner' ? 'Easy' : 'Any',
    readiness: 'Any',
    useLowIngredients: false,
    newToMe: false,
    onePan: false,
  };
}

function sameStringSet(a?: string[], b?: string[]): boolean {
  if (a === undefined || b === undefined) return a === b;
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort();
  const sortedB = [...b].sort();
  return sortedA.every((value, index) => value === sortedB[index]);
}

export function hasCustomRecipeFilters(filters: RecipeFilters, prefs: Preferences): boolean {
  const defaults = defaultRecipeFilters(prefs);
  return filters.time !== defaults.time ||
    !sameStringSet(filters.equipment, defaults.equipment) ||
    !sameStringSet(filters.dietary, defaults.dietary) ||
    filters.difficulty !== defaults.difficulty ||
    filters.readiness !== defaults.readiness ||
    filters.useLowIngredients !== defaults.useLowIngredients ||
    filters.newToMe !== defaults.newToMe ||
    filters.onePan !== defaults.onePan;
}

export function isOnePan(recipe: Recipe): boolean {
  return recipe.panLabel === '1 pan' || recipe.panLabel === '1 pot';
}

function ingredientCategory(recipe: Recipe, id: string): PantryCategory | undefined {
  const ingredient = recipe.ingredients.find((entry) => entry.id === id);
  return ingredient?.category ?? INGREDIENTS_BY_ID[id]?.category;
}

export function kitchenMatches(
  state: AppState,
  recipes: Recipe[],
  filters?: KitchenMatchOptions,
) {
  const { prefs, pantry } = state;
  const dietary = filters ? filters.dietary : prefs.dietary;
  const equipment = filters ? filters.equipment : prefs.equipment;
  const knownEquipment = equipment === undefined
    ? null
    : new Set(EQUIPMENT.filter(({ id }) => equipment.includes(id)).flatMap(({ tools }) => tools));

  return recipes.filter((recipe) => {
    const ingredientText = (id: string, name?: string) => `${id} ${name ?? ''}`.toLowerCase();
    const animalProtein = recipe.ingredients.some(
      ({ id }) => ingredientCategory(recipe, id) === 'Meat & Fish',
    );
    const nonSeafoodMeat = recipe.ingredients.some(({ id, name }) =>
      ingredientCategory(recipe, id) === 'Meat & Fish' &&
      !/\b(fish|prawn|shrimp|salmon|tuna|cod|mussel|squid|oyster|crab|lobster|anchov|sardine|mackerel|octopus|clam|scallop|seafood|haddock|tilapia)\b/.test(ingredientText(id, name)),
    );
    const dairy = recipe.ingredients.some(({ id }) =>
      id !== 'eggs' && ingredientCategory(recipe, id) === 'Dairy & Eggs',
    );
    const eggs = recipe.ingredients.some(({ id }) => id === 'eggs');
    const honey = recipe.ingredients.some(({ id }) => id === 'honey');
    const gluten = recipe.ingredients.some(({ id, name }) =>
      /flour|pasta|spaghetti|noodle|bread|couscous|barley|tortilla|pastry/.test(
        ingredientText(id, name),
      ),
    );
    const pork = recipe.ingredients.some(({ id, name }) =>
      /\b(pork|bacon|ham|prosciutto|pancetta|chorizo|sausage|lard)\b/.test(ingredientText(id, name)),
    );
    const alcohol = recipe.ingredients.some(({ id, name }) =>
      /\b(wine|beer|sherry|rum|brandy|vodka|whisky|whiskey|sake|mirin)\b/.test(ingredientText(id, name)),
    );
    const nuts = recipe.ingredients.some(({ id, name }) =>
      /\b(peanut|almond|cashew|walnut|pecan|pistachio|hazelnut|macadamia|nut|praline|marzipan)\b/.test(ingredientText(id, name)),
    );
    const shellfish = recipe.ingredients.some(({ id, name }) =>
      /\b(prawn|shrimp|crab|lobster|mussel|oyster|clam|scallop|squid|octopus)\b/.test(ingredientText(id, name)),
    );

    if (dietary.includes('Vegan') && (animalProtein || dairy || eggs || honey)) return false;
    if (dietary.includes('Vegetarian') && animalProtein) return false;
    if (dietary.includes('Pescatarian') && nonSeafoodMeat) return false;
    if (dietary.includes('Dairy-free') && dairy) return false;
    if (dietary.includes('Gluten-free') && gluten) return false;
    if (dietary.includes('Nut-free') && nuts) return false;
    if (dietary.includes('Halal') && (pork || alcohol)) return false;
    if (dietary.includes('Kosher') && (pork || shellfish || (nonSeafoodMeat && dairy))) return false;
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
  return time === 'Any' || time === '60+' ? Infinity : Number.parseInt(time, 10) || 30;
}
