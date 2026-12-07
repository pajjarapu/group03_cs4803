import { Platform } from 'react-native';

import type { AchievementId } from '@/lib/achievements';
import type { CookLog, Ingredient, PantryItem, Preferences, Recipe } from '@/types';

export const apiBase = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
export const apiEnabled = Boolean(apiBase);

export type Account = { id: string; email: string; timeZone: string };
export type Catalog = { ingredients: Ingredient[]; recipes: Recipe[] };

export type KitchenSnapshot = {
  user: Account;
  onboardingComplete: boolean;
  preferences: Omit<Preferences, 'equipment'> & { equipment: string[] | null };
  pantry: PantryItem[];
  hiddenRecipes: Record<string, number>;
  recentMeals: (Omit<CookLog, 'rating'> & { rating: number | null; photoAvailable: boolean })[];
  progress: {
    today: string;
    nextLocalMidnightAt: string;
    cookedDays: string[];
    bestStreak: number;
    currentStreak: number;
    mealsCooked: number;
    recipesTried: number;
    triedRecipeIds: string[];
    onePanTried: boolean;
    avgRating: number | null;
    ratingsCount: number;
    achievements: { id: AchievementId; count: number; target: number; unlockedAt: string | null }[];
  };
};

export type Mutation = {
  kitchen: KitchenSnapshot;
  newlyEarned?: AchievementId[];
};

export type SessionResponse = { user: Account; onboardingComplete: boolean; token?: string };

export class KitchenApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export function mealPhotoUrl(mealId: string) {
  return `${apiBase}/me/meals/${encodeURIComponent(mealId)}/photo`;
}

export async function kitchenRequest<T>(
  path: string,
  { method = 'GET', body, token }: { method?: string; body?: object; token?: string } = {},
): Promise<T> {
  if (!apiBase) throw new Error('The kitchen API has not been configured.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(apiBase + path, {
      method,
      signal: controller.signal,
      credentials: Platform.OS === 'web' ? 'include' : 'omit',
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(Platform.OS !== 'web' ? { 'X-Stoveside-Client': 'native' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status === 204) return undefined as T;
    const data = await response.json();
    if (!response.ok) throw new KitchenApiError(response.status, data.error?.message ?? 'The kitchen API could not complete the request.');
    return data as T;
  } catch (error) {
    if (error instanceof KitchenApiError) throw error;
    throw new Error('Could not reach the kitchen API. Check your connection and try again.');
  } finally {
    clearTimeout(timeout);
  }
}

export function newMealSubmissionId() {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  // This only deduplicates saves within one account. It does not authorize requests.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (placeholder) => {
    const value = Math.floor(Math.random() * 16);
    return (placeholder === 'x' ? value : (value & 3) | 8).toString(16);
  });
}
