import type { AchievementId } from '@/lib/achievements';

export type PantryCategory = 'Produce' | 'Dairy & Eggs' | 'Meat & Fish' | 'Pantry';

export type PantryStatus = 'have' | 'low';

export type Ingredient = {
  id: string;
  name: string;
  category: PantryCategory;
};

export type PantryItem = Ingredient & {
  status: PantryStatus;
};

export type RecipeIngredient = {
  /** Normalized ingredient id, used to match against the pantry. */
  id: string;
  /** Display name from the recipe source, kept for ingredients outside the pantry catalog. */
  name?: string;
  category?: PantryCategory;
  amount: string;
  optional?: boolean;
};

export type Recipe = {
  id: string;
  name: string;
  minutes: number;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  rating: number;
  ratingCount: number;
  /** Human label for the cookware count, e.g. "1 pan" or "2 tools". */
  panLabel: string;
  tools: string[];
  cleanupNote: string;
  ingredients: RecipeIngredient[];
  steps: string[];
  description?: string;
  servings?: number;
  calories?: number;
  protein?: number;
  /** Optional photo from a recipe source. The built-in API has no images. */
  imageUrl?: string;
  category?: string;
  area?: string;
  tags?: string[];
  sourceUrl?: string;
  youtubeUrl?: string;
};

export type CookLog = {
  id: string;
  recipeId: string;
  name: string;
  cookedAt: string;
  cookedOn?: string;
  rating: number;
  photoUri?: string;
  imageUrl?: string;
};

export type Preferences = {
  dietary: string[];
  time: string;
  equipment?: string[];
  skill: string;
  goals: string[];
};

export type AppState = {
  pantry: PantryItem[];
  prefs: Preferences;
  /** ISO day keys for every day a meal was cooked. */
  cookedDays: string[];
  bestStreak: number;
  started: boolean;
  demo: boolean;
  mealsCooked: number;
  recipesTried: number;
  triedRecipeIds: string[];
  /** True once a one-pan or one-pot meal has been logged. */
  onePanTried: boolean;
  avgRating: number;
  ratingsCount: number;
  history: CookLog[];
  /** Recipe id -> timestamp (ms) when it was hidden from the feed. */
  hiddenRecipes: Record<string, number>;
  earnedAchievementIds: AchievementId[];
  celebration: AchievementId[] | null;
  /** Recipe id whose "log meal" sheet is open, or null. */
  logSheetRecipeId: string | null;
};

export type PantryUpdate = 'used' | 'low' | 'have';
