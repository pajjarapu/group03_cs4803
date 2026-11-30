import { INGREDIENTS_BY_ID, INITIAL_PANTRY } from '@/data/ingredients';
import { RECIPES_BY_ID } from '@/data/recipes';
import { eligibleAchievementIds } from '@/lib/achievements';
import { addDays, currentStreak, dayKey } from '@/lib/dates';
import type { AppState, PantryItem, PantryUpdate, Preferences } from '@/types';

export type LogMealInput = {
  recipeId: string;
  updates: { ingredientId: string; status: PantryUpdate }[];
  rating: number;
  photoUri?: string;
};

const DEFAULT_PREFERENCES: Preferences = {
  dietary: [],
  time: '30 min',
  skill: 'Comfortable',
  goals: [],
};

export function createInitialState(demo = false, now = new Date()): AppState {
  const cookedDays = demo ? [1, 2, 3, 4, 5, 6].map((offset) => dayKey(addDays(now, -offset))) : [];

  const state: AppState = {
    started: demo,
    demo,
    pantry: demo ? [
      ...INITIAL_PANTRY.map((item) => item.id === 'eggs' ? { ...item, status: 'have' as const } : item),
      { ...INGREDIENTS_BY_ID.tomato, status: 'have' },
    ] : [],
    prefs: { ...DEFAULT_PREFERENCES },
    cookedDays,
    bestStreak: cookedDays.length,
    mealsCooked: demo ? 6 : 0,
    recipesTried: demo ? 2 : 0,
    triedRecipeIds: demo ? ['garlic-butter-pasta', 'lemon-chicken'] : [],
    avgRating: demo ? 4.5 : 0,
    ratingsCount: demo ? 2 : 0,
    history: demo ? [
      {
        id: 'seed-garlic-pasta',
        recipeId: 'garlic-butter-pasta',
        name: 'Garlic Butter Pasta',
        cookedAt: addDays(now, -1).toISOString(),
        rating: 4,
      },
      {
        id: 'seed-lemon-chicken',
        recipeId: 'lemon-chicken',
        name: 'One-Pan Lemon Chicken',
        cookedAt: addDays(now, -3).toISOString(),
        rating: 5,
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

export function addIngredients(prev: AppState, ingredientIds: string[]): AppState {
  const existing = new Set(prev.pantry.map((item) => item.id));
  const additions = [...new Set(ingredientIds)]
    .filter((id) => INGREDIENTS_BY_ID[id] && !existing.has(id))
    .map((id) => ({ ...INGREDIENTS_BY_ID[id], status: 'have' as const }));
  if (!additions.length) return prev;
  return awardAchievements(prev, { ...prev, started: true, pantry: [...prev.pantry, ...additions] });
}

export function restoreIngredient(prev: AppState, item: PantryItem): AppState {
  if (prev.pantry.some((entry) => entry.id === item.id)) return prev;
  return awardAchievements(prev, { ...prev, pantry: [...prev.pantry, item] });
}

export function recordMeal(prev: AppState, input: LogMealInput, now = new Date()): AppState {
  const recipe = RECIPES_BY_ID[input.recipeId];
  if (!recipe) return prev;

  const today = dayKey(now);
  const isNewDay = !prev.cookedDays.includes(today);

  const pantry = prev.pantry.flatMap((item) => {
    const update = input.updates.find((entry) => entry.ingredientId === item.id);
    if (!update) return [item];
    if (update.status === 'used') return [];
    return [{ ...item, status: update.status }];
  });

  const cookedDays = isNewDay ? [...prev.cookedDays, today] : prev.cookedDays;
  const streak = currentStreak(cookedDays, now);
  const mealsCooked = prev.mealsCooked + 1;
  const ratingsCount = prev.ratingsCount + Number(input.rating > 0);
  const avgRating = input.rating > 0
    ? (prev.avgRating * prev.ratingsCount + input.rating) / ratingsCount
    : prev.avgRating;
  const isNewRecipe = !prev.triedRecipeIds.includes(recipe.id);

  const history = [
    {
      id: `${recipe.id}-${now.getTime()}-${mealsCooked}`,
      recipeId: recipe.id,
      name: recipe.name,
      cookedAt: now.toISOString(),
      rating: input.rating,
      photoUri: input.photoUri,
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
    triedRecipeIds: isNewRecipe ? [...prev.triedRecipeIds, recipe.id] : prev.triedRecipeIds,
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
  return {
    ...kitchen,
    prefs: { ...DEFAULT_PREFERENCES, ...kitchen.prefs },
    earnedAchievementIds: kitchen.earnedAchievementIds ?? eligibleAchievementIds(kitchen),
    celebration: null,
    logSheetRecipeId: null,
  };
}
