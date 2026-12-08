import type { Recipe } from '@/types';

export const FEATURED_RECIPE_ID = 'ritz-pb-j-butterflies';

/**
 * Recipes that do not come from TheMealDB. They are shipped with the app and
 * merged into the catalog so they are always available, even offline.
 */
export const CUSTOM_RECIPES: Recipe[] = [
  {
    id: FEATURED_RECIPE_ID,
    name: 'RITZ PB & J Butterflies',
    minutes: 10,
    difficulty: 'Easy',
    rating: 0,
    ratingCount: 0,
    panLabel: 'No stove',
    tools: ['Cutting board'],
    cleanupNote: 'Just a board and a knife',
    description:
      'Crackers topped with creamy peanut butter, grape jelly and crisp apple slices make a playful after-school snack or kids’ party appetizer.',
    servings: '8 servings',
    servingsCount: 8,
    category: 'Appetizers & Snacks',
    tags: ['No-cook', 'Kid-friendly', 'After school', 'Party'],
    sourceUrl: 'https://www.snackworks.com/recipes/ritz-pb-j-butterflies-249663/',
    imageUrl: 'https://images-tastehub.mdlzapps.cloud/images/0ab94ccb-2321-49c8-8f50-1c6bc129b429.jpg',
    ingredients: [
      { id: 'ritz-crackers', name: 'RITZ crackers', category: 'Pantry', amount: '24 crackers' },
      { id: 'peanut-butter', name: 'Creamy peanut butter', category: 'Pantry', amount: '6 Tbsp.' },
      { id: 'grape-jelly', name: 'Grape jelly', category: 'Pantry', amount: '3 Tbsp.' },
      { id: 'apples', name: 'Apples', category: 'Produce', amount: '2 small, cut into 24 slices' },
    ],
    steps: [
      'Cut each apple into 24 thin slices, for 48 wings in total.',
      'Spread a thin layer of peanut butter over each cracker, then add a small dollop of jelly.',
      'Top each cracker with 2 apple slices, angled outward, to resemble a butterfly’s wings.',
      'Serve right away, or chill until ready to eat. For a variation, use your favorite nut butter or fruit jelly.',
    ],
  },
];

export const CUSTOM_RECIPES_BY_ID: Record<string, Recipe> = Object.fromEntries(
  CUSTOM_RECIPES.map((recipe) => [recipe.id, recipe]),
);
