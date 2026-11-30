import type { Ionicons } from '@expo/vector-icons';

import { RECIPES_BY_ID } from '@/data/recipes';
import { isOnePan } from '@/lib/kitchen';
import type { AppState } from '@/types';

type AchievementRule = {
  id: string;
  name: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  target: number;
  count: (state: AppState) => number;
};

export const ACHIEVEMENTS = [
  {
    id: 'first-meal',
    name: 'First Meal',
    description: 'You logged your first meal.',
    icon: 'restaurant',
    target: 1,
    count: (state) => state.mealsCooked,
  },
  {
    id: '7-day',
    name: '7-Day Streak',
    description: 'You cooked 7 days in a row.',
    icon: 'flame',
    target: 7,
    count: (state) => state.bestStreak,
  },
  {
    id: 'one-pan',
    name: 'One-Pan Hero',
    description: 'You cooked your first one-pan or one-pot meal.',
    icon: 'pizza',
    target: 1,
    count: (state) => Number(state.triedRecipeIds.some((id) => {
      const recipe = RECIPES_BY_ID[id];
      return recipe && isOnePan(recipe);
    })),
  },
  {
    id: 'pantry-pro',
    name: 'Pantry Pro',
    description: 'You stocked your pantry with 20 ingredients.',
    icon: 'basket-outline',
    target: 20,
    count: (state) => state.pantry.length,
  },
  {
    id: '5-recipes',
    name: '5 Recipes',
    description: 'You cooked 5 different recipes.',
    icon: 'bookmark',
    target: 5,
    count: (state) => state.recipesTried,
  },
  {
    id: '30-day',
    name: '30-Day Streak',
    description: 'You cooked 30 days in a row.',
    icon: 'trophy',
    target: 30,
    count: (state) => state.bestStreak,
  },
  {
    id: '10-recipes',
    name: '10 Recipes',
    description: 'You cooked 10 different recipes.',
    icon: 'book',
    target: 10,
    count: (state) => state.recipesTried,
  },
] as const satisfies readonly AchievementRule[];

export type AchievementId = (typeof ACHIEVEMENTS)[number]['id'];

export function eligibleAchievementIds(state: AppState): AchievementId[] {
  return ACHIEVEMENTS.filter(({ count, target }) => count(state) >= target).map(({ id }) => id);
}

export function getAchievements(state: AppState) {
  const earned = state.earnedAchievementIds ?? eligibleAchievementIds(state);
  return ACHIEVEMENTS.map((achievement) => ({
    ...achievement,
    unlocked: earned.includes(achievement.id),
    progress: achievement.target > 1
      ? `${Math.min(achievement.count(state), achievement.target)} / ${achievement.target}`
      : undefined,
  }));
}

export type Achievement = ReturnType<typeof getAchievements>[number];
