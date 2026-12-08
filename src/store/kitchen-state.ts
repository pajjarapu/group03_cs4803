import { CUSTOM_RECIPES } from '../data/custom-recipes.ts';
import { INGREDIENTS_BY_ID, INITIAL_PANTRY } from '../data/ingredients.ts';
import { eligibleAchievementIds } from '../lib/achievements.ts';
import { addDays, currentStreak, dayKey } from '../lib/dates.ts';
import type { AppState, Ingredient, PantryItem, PantryUpdate, Preferences } from '@/types';

export type LogMealInput = {
  recipeId: string;
  /** Display name captured from TheMealDB when the meal was logged. */
  recipeName?: string;
  recipeImageUrl?: string;
  onePan?: boolean;
  updates: { ingredientId: string; status: PantryUpdate }[];
  rating: number;
  photoUri?: string;
};

export type IngredientEntry = string | Ingredient;

const DEFAULT_PREFERENCES: Preferences = {
  dietary: [],
  time: '30 min',
  skill: 'Comfortable',
  goals: [],
};

/**
 * The demo kitchen has a full starter pantry plus every ingredient needed for
 * the shipped custom recipes, so those recipes can be cooked end to end.
 */
function demoPantry(): PantryItem[] {
  const pantry = INITIAL_PANTRY.map((item) =>
    item.id === 'eggs' ? { ...item, status: 'have' as const } : item,
  );
  const stocked = new Set(pantry.map((item) => item.id));

  const extras: PantryItem[] = [{ ...INGREDIENTS_BY_ID.tomato, status: 'have' }];
  for (const recipe of CUSTOM_RECIPES) {
    for (const ingredient of recipe.ingredients) {
      const known = INGREDIENTS_BY_ID[ingredient.id];
      extras.push({
        id: ingredient.id,
        name: known?.name ?? ingredient.name ?? ingredient.id.replace(/-/g, ' '),
        category: known?.category ?? ingredient.category ?? 'Pantry',
        status: 'have',
      });
    }
  }

  for (const item of extras) {
    if (stocked.has(item.id)) continue;
    stocked.add(item.id);
    pantry.push(item);
  }
  return pantry;
}

export function createInitialState(demo = false, now = new Date()): AppState {
  const cookedDays = demo ? [1, 2, 3, 4, 5, 6].map((offset) => dayKey(addDays(now, -offset))) : [];

  const state: AppState = {
    started: demo,
    demo,
    pantry: demo ? demoPantry() : [],
    prefs: { ...DEFAULT_PREFERENCES },
    cookedDays,
    bestStreak: cookedDays.length,
    mealsCooked: demo ? 6 : 0,
    recipesTried: demo ? 6 : 0,
    triedRecipeIds: demo ? ['52772', '52771', '52795', '52773', '52777', '52785'] : [],
    onePanTried: demo,
    avgRating: demo ? 4.5 : 0,
    ratingsCount: demo ? 6 : 0,
    history: demo ? [
      {
        id: 'seed-teriyaki-casserole',
        recipeId: '52772',
        name: 'Teriyaki Chicken Casserole',
        cookedAt: addDays(now, -1).toISOString(),
        rating: 4,
        imageUrl: 'https://www.themealdb.com/images/media/meals/wvpsxx1468256321.jpg',
      },
      {
        id: 'seed-arrabiata-penne',
        recipeId: '52771',
        name: 'Spicy Arrabiata Penne',
        cookedAt: addDays(now, -2).toISOString(),
        rating: 4,
        imageUrl: 'https://www.themealdb.com/images/media/meals/ustsqw1468250014.jpg',
      },
      {
        id: 'seed-chicken-handi',
        recipeId: '52795',
        name: 'Chicken Handi',
        cookedAt: addDays(now, -3).toISOString(),
        rating: 5,
        imageUrl: 'https://www.themealdb.com/images/media/meals/wyxwsp1486979827.jpg',
      },
      {
        id: 'seed-teriyaki-salmon',
        recipeId: '52773',
        name: 'Honey Teriyaki Salmon',
        cookedAt: addDays(now, -4).toISOString(),
        rating: 5,
        imageUrl: 'https://www.themealdb.com/images/media/meals/xxyupu1468262513.jpg',
      },
      {
        id: 'seed-mediterranean-pasta-salad',
        recipeId: '52777',
        name: 'Mediterranean Pasta Salad',
        cookedAt: addDays(now, -5).toISOString(),
        rating: 4,
        imageUrl: 'https://www.themealdb.com/images/media/meals/wvqpwt1468339226.jpg',
      },
      {
        id: 'seed-dal-fry',
        recipeId: '52785',
        name: 'Dal fry',
        cookedAt: addDays(now, -6).toISOString(),
        rating: 5,
        imageUrl: 'https://www.themealdb.com/images/media/meals/wuxrtu1483564410.jpg',
      },
    ] : [],
    hiddenRecipes: {},
    earnedAchievementIds: [],
    celebration: null,
    logSheetRecipeId: null,
  };
  return { ...state, earnedAchievementIds: eligibleAchievementIds(state) };
}

function awardAchievements(previous: AppState, next: AppState): AppState {
  const earned = previous.earnedAchievementIds ?? eligibleAchievementIds(previous);
  const newlyEarned = eligibleAchievementIds(next).filter((id) => !earned.includes(id));
  if (!newlyEarned.length) return next;

  return {
    ...next,
    earnedAchievementIds: [...earned, ...newlyEarned],
    celebration: [...(Array.isArray(previous.celebration) ? previous.celebration : []), ...newlyEarned],
  };
}

function resolveIngredient(entry: IngredientEntry): Ingredient | undefined {
  return typeof entry === 'string' ? INGREDIENTS_BY_ID[entry] : entry;
}

export function addIngredients(prev: AppState, entries: IngredientEntry[]): AppState {
  const existing = new Set(prev.pantry.map((item) => item.id));
  const byId = new Map<string, Ingredient>();
  for (const entry of entries) {
    const ingredient = resolveIngredient(entry);
    if (!ingredient?.id || existing.has(ingredient.id)) continue;
    byId.set(ingredient.id, ingredient);
  }
  const additions = [...byId.values()].map((entry) => ({ ...entry, status: 'have' as const }));
  if (!additions.length) return prev;
  return awardAchievements(prev, { ...prev, started: true, pantry: [...prev.pantry, ...additions] });
}

export function restoreIngredient(prev: AppState, item: PantryItem): AppState {
  if (prev.pantry.some((entry) => entry.id === item.id)) return prev;
  return awardAchievements(prev, { ...prev, pantry: [...prev.pantry, item] });
}

export function recordMeal(prev: AppState, input: LogMealInput, now = new Date(), today = dayKey(now)): AppState {
  if (!input.recipeId) return prev;

  const recipeId = input.recipeId;
  const recipeName = input.recipeName?.trim() || recipeId.replace(/-/g, ' ');
  const isNewDay = !prev.cookedDays.includes(today);

  const pantry = prev.pantry.flatMap((item) => {
    const update = input.updates.find((entry) => entry.ingredientId === item.id);
    if (!update) return [item];
    if (update.status === 'used') return [];
    return [{ ...item, status: update.status }];
  });

  const cookedDays = isNewDay ? [...prev.cookedDays, today] : prev.cookedDays;
  const [year, month, day] = today.split('-').map(Number);
  const streak = currentStreak(cookedDays, new Date(year, month - 1, day, 12));
  const mealsCooked = prev.mealsCooked + 1;
  const ratingsCount = prev.ratingsCount + Number(input.rating > 0);
  const avgRating = input.rating > 0
    ? (prev.avgRating * prev.ratingsCount + input.rating) / ratingsCount
    : prev.avgRating;
  const isNewRecipe = !prev.triedRecipeIds.includes(recipeId);

  const history = [
    {
      id: `${recipeId}-${now.getTime()}-${mealsCooked}`,
      recipeId,
      name: recipeName,
      cookedAt: now.toISOString(),
      rating: input.rating,
      photoUri: input.photoUri,
      imageUrl: input.recipeImageUrl,
    },
    ...prev.history,
  ].slice(0, 20);

  return awardAchievements(prev, {
    ...prev,
    pantry,
    started: true,
    cookedDays,
    bestStreak: Math.max(prev.bestStreak, streak),
    mealsCooked,
    avgRating,
    ratingsCount,
    recipesTried: isNewRecipe ? prev.recipesTried + 1 : prev.recipesTried,
    triedRecipeIds: isNewRecipe ? [...prev.triedRecipeIds, recipeId] : prev.triedRecipeIds,
    onePanTried: prev.onePanTried || Boolean(input.onePan),
    history,
  });
}

export function serializeKitchen(state: AppState): string {
  // Large photo data and open dialogs belong to the current session.
  const history = state.history.map((entry) => ({ ...entry, photoUri: undefined }));
  return JSON.stringify({ ...state, history, celebration: null, logSheetRecipeId: null });
}

export function restoreKitchen(saved: string): AppState | null {
  const kitchen = JSON.parse(saved) as AppState | null;
  if (!kitchen?.started || !Array.isArray(kitchen.pantry) || !Array.isArray(kitchen.cookedDays)) {
    return null;
  }
  const restored: AppState = {
    ...kitchen,
    prefs: { ...DEFAULT_PREFERENCES, ...kitchen.prefs },
    onePanTried: kitchen.onePanTried ?? kitchen.earnedAchievementIds?.includes('one-pan') ?? false,
    earnedAchievementIds: kitchen.earnedAchievementIds ?? [],
    celebration: null,
    logSheetRecipeId: null,
  };
  return {
    ...restored,
    earnedAchievementIds: kitchen.earnedAchievementIds ?? eligibleAchievementIds(restored),
  };
}
