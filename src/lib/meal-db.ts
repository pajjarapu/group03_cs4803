import { INGREDIENTS, INGREDIENTS_BY_ID } from '@/data/ingredients';
import { DEFAULT_RECIPE_SERVINGS } from '@/lib/servings';
import type { Ingredient, PantryCategory, Recipe, RecipeIngredient } from '@/types';

/**
 * TheMealDB client.
 *
 * The app used to ship hand-written recipes. Everything now comes from the
 * public TheMealDB API (https://www.themealdb.com/documentation). The free
 * "1" key is used unless EXPO_PUBLIC_MEALDB_API_KEY is set.
 */

const API_KEY = process.env.EXPO_PUBLIC_MEALDB_API_KEY ?? '1';
const BASE_URL = `https://www.themealdb.com/api/json/v1/${API_KEY}`;
const REQUEST_TIMEOUT_MS = 12_000;

export type MealDbMeal = Record<string, string | null | undefined> & {
  idMeal: string;
  strMeal: string;
  strCategory?: string | null;
  strArea?: string | null;
  strInstructions?: string | null;
  strMealThumb?: string | null;
  strTags?: string | null;
  strYoutube?: string | null;
  strSource?: string | null;
};

type MealsResponse = { meals: MealDbMeal[] | null };

const recipeCache = new Map<string, Recipe>();

function cacheRecipe(recipe: Recipe): Recipe {
  recipeCache.set(recipe.id, recipe);
  return recipe;
}

export function getCachedRecipe(id: string): Recipe | undefined {
  return recipeCache.get(id);
}

async function fetchJson<T>(path: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(BASE_URL + path, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`TheMealDB responded with ${response.status}`);
    }
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('TheMealDB took too long to respond');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function lookupMeal(id: string): Promise<Recipe | null> {
  const cached = recipeCache.get(id);
  if (cached) return cached;

  const data = await fetchJson<MealsResponse>(`/lookup.php?i=${encodeURIComponent(id)}`);
  const meal = data.meals?.[0];
  return meal ? cacheRecipe(mapMealToRecipe(meal)) : null;
}

/**
 * Load a varied starter catalog. TheMealDB caps text searches at 25 results,
 * so the latest additions plus a handful of random meals gives the feed enough
 * variety without pulling the whole database into the app.
 */
export async function fetchMealCatalog(randomMeals = 12): Promise<Recipe[]> {
  const requests: Promise<MealsResponse>[] = [
    fetchJson<MealsResponse>('/search.php?s='),
    ...Array.from({ length: randomMeals }, () => fetchJson<MealsResponse>('/random.php')),
  ];

  const settled = await Promise.allSettled(requests);
  const meals = settled.flatMap((result) =>
    result.status === 'fulfilled' ? (result.value.meals ?? []) : [],
  );

  if (meals.length === 0) {
    const reason = settled.find((result) => result.status === 'rejected');
    throw reason?.status === 'rejected' && reason.reason instanceof Error
      ? reason.reason
      : new Error('No recipes came back from TheMealDB');
  }

  const byId = new Map<string, Recipe>();
  for (const meal of meals) {
    if (!meal?.idMeal || !meal.strMeal) continue;
    byId.set(meal.idMeal, mapMealToRecipe(meal));
  }
  return [...byId.values()].map(cacheRecipe);
}

export function mapMealToRecipe(meal: MealDbMeal): Recipe {
  const ingredients = parseIngredients(meal);
  const steps = parseSteps(meal.strInstructions);
  const tools = inferTools(`${meal.strInstructions ?? ''} ${meal.strMeal}`);
  const tags = (meal.strTags ?? '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);
  const minutes = estimateMinutes(meal.strInstructions, ingredients.length, steps.length);

  return {
    id: meal.idMeal,
    name: meal.strMeal.trim(),
    minutes,
    difficulty: steps.length <= 6 && ingredients.length <= 10 ? 'Easy' : 'Medium',
    rating: 0,
    ratingCount: 0,
    servingsCount: DEFAULT_RECIPE_SERVINGS,
    panLabel: panLabelForTools(tools),
    tools,
    cleanupNote: cleanupNoteForTools(tools),
    ingredients,
    steps,
    imageUrl: meal.strMealThumb?.trim() || undefined,
    category: meal.strCategory?.trim() || undefined,
    area: meal.strArea?.trim() || undefined,
    tags: tags.length ? tags : undefined,
    sourceUrl: meal.strSource?.trim() || `https://www.themealdb.com/meal/${meal.idMeal}`,
    youtubeUrl: meal.strYoutube?.trim() || undefined,
  };
}

export function parseIngredients(meal: MealDbMeal): RecipeIngredient[] {
  const byId = new Map<string, RecipeIngredient>();

  for (let index = 1; index <= 20; index += 1) {
    const rawName = meal[`strIngredient${index}`]?.trim();
    if (!rawName) continue;

    const rawMeasure = meal[`strMeasure${index}`]?.trim() || '';
    const resolved = resolveIngredient(rawName);
    const existing = byId.get(resolved.id);

    if (existing) {
      const amounts = [existing.amount, rawMeasure].filter(
        (amount) => amount && amount.toLowerCase() !== 'to taste',
      );
      existing.amount = amounts.length ? amounts.join(' + ') : 'to taste';
      continue;
    }

    byId.set(resolved.id, {
      id: resolved.id,
      name: resolved.name,
      category: resolved.category,
      amount: rawMeasure || 'to taste',
    });
  }

  return [...byId.values()];
}

type ResolvedIngredient = {
  id: string;
  name: string;
  category: PantryCategory;
};

const INGREDIENT_ALIASES: Record<string, string> = {
  'all-purpose-flour': 'flour',
  'all-purpose': 'flour',
  'plain-flour': 'flour',
  'self-raising-flour': 'flour',
  'baking-potato': 'potato',
  'bell-pepper': 'bell-pepper',
  'black-peppercorns': 'black-pepper',
  'brown-rice': 'rice',
  'canned-tomato': 'canned-tomatoes',
  'canned-tomatoes': 'canned-tomatoes',
  'caster-sugar': 'sugar',
  'cheddar-cheese': 'cheddar',
  'chicken-breast': 'chicken',
  'chicken-breasts': 'chicken',
  'chicken-thigh': 'chicken-thighs',
  'chicken-thighs': 'chicken-thighs',
  'chilli-pepper': 'chilli',
  'chopped-tomatoes': 'canned-tomatoes',
  'coconut-milk': 'coconut-milk',
  'double-cream': 'cream',
  'dried-oregano': 'oregano',
  'fresh-basil': 'basil',
  'fresh-parsley': 'parsley',
  'garbanzo-beans': 'chickpeas',
  'greek-yogurt': 'yogurt',
  'greek-yoghurt': 'yogurt',
  'ground-black-pepper': 'black-pepper',
  'ground-cumin': 'cumin',
  'ground-ginger': 'ginger',
  'heavy-cream': 'cream',
  'large-eggs': 'eggs',
  'lemon-juice': 'lemon',
  'minced-garlic': 'garlic',
  'olive-oil': 'olive-oil',
  'parmesan-cheese': 'parmesan',
  'pepper': 'black-pepper',
  'red-onion': 'onion',
  'sea-salt': 'salt',
  'single-cream': 'cream',
  'soy-sauce': 'soy-sauce',
  'spring-onions': 'spring-onion',
  'sunflower-oil': 'sunflower-oil',
  'tinned-tomatoes': 'canned-tomatoes',
  'tomato-paste': 'tomato-paste',
  'tomato-puree': 'tomato-paste',
  'vegetable-oil': 'vegetable-oil',
  'white-rice': 'rice',
  'whole-milk': 'milk',
};

export function resolveIngredient(rawName: string): ResolvedIngredient {
  const cleanName = rawName
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const slug = slugify(cleanName);
  if (/^(?:(?:warm|cold|hot|boiling|ice|iced)\s+)?water$/.test(cleanName.toLowerCase())) {
    return { id: 'water', name: 'Water', category: 'Pantry' };
  }

  const plantMilk = /^(coconut|almond|soy|oat|rice) milk$/.test(cleanName.toLowerCase());
  const canonicalId = plantMilk ? undefined : resolveKnownId(slug);

  if (canonicalId) {
    const known = INGREDIENTS_BY_ID[canonicalId];
    return { id: known.id, name: known.name, category: known.category };
  }

  return {
    id: slug || slugify(rawName) || 'ingredient',
    name: titleCase(cleanName),
    category: inferCategory(cleanName),
  };
}

function resolveKnownId(slug: string): string | undefined {
  if (INGREDIENTS_BY_ID[slug]) return slug;
  if (INGREDIENTS_BY_ID[INGREDIENT_ALIASES[slug] ?? '']) return INGREDIENT_ALIASES[slug];

  const singular = slug.replace(/(?:es|s)$/, '');
  if (INGREDIENTS_BY_ID[singular]) return singular;
  if (INGREDIENTS_BY_ID[INGREDIENT_ALIASES[singular] ?? '']) return INGREDIENT_ALIASES[singular];

  // Match known pantry names inside longer MealDB labels such as
  // "finely chopped onion" or "free range eggs".
  for (const ingredient of INGREDIENTS) {
    const knownSlug = slugify(ingredient.name);
    if (hasWord(slug, knownSlug)) return ingredient.id;
  }

  return undefined;
}

function hasWord(value: string, word: string): boolean {
  if (!word) return false;
  return value === word || value.startsWith(`${word}-`) || value.endsWith(`-${word}`) ||
    value.includes(`-${word}-`);
}

const MEAT_WORDS = [
  'beef', 'chicken', 'chorizo', 'duck', 'goat', 'ham', 'lamb', 'liver', 'mince',
  'pork', 'sausage', 'steak', 'turkey', 'veal', 'venison', 'bacon', 'prosciutto',
  'pancetta', 'anchovy', 'clam', 'crab', 'fish', 'lobster', 'mackerel', 'mussel',
  'octopus', 'oyster', 'prawn', 'salmon', 'sardine', 'seafood', 'shrimp', 'squid',
  'tuna', 'cod', 'haddock', 'tilapia',
];

const DAIRY_WORDS = [
  'butter', 'cheese', 'cream', 'creme fraiche', 'egg', 'ghee', 'mascarpone',
  'milk', 'mozzarella', 'parmesan', 'ricotta', 'yogurt', 'yoghurt',
];

const PRODUCE_WORDS = [
  'apple', 'apricot', 'aubergine', 'avocado', 'banana', 'basil', 'bean sprout',
  'berry', 'broccoli', 'cabbage', 'carrot', 'cauliflower', 'celery', 'chilli',
  'chili', 'cilantro', 'coriander', 'corn', 'courgette', 'cucumber', 'eggplant',
  'garlic', 'ginger', 'herb', 'kale', 'leek', 'lemon', 'lettuce', 'lime',
  'mango', 'mushroom', 'onion', 'orange', 'parsley', 'pea', 'peach', 'pear',
  'pepper', 'potato', 'pumpkin', 'radish', 'shallot', 'spinach', 'squash',
  'tomato', 'zucchini',
];

function inferCategory(name: string): PantryCategory {
  const lower = ` ${name.toLowerCase()} `;
  if (/(coconut|almond|soy|oat|rice) milk/.test(lower)) return 'Pantry';
  if (MEAT_WORDS.some((word) => new RegExp(`(^|[^a-z])${word}([^a-z]|$)`).test(lower))) {
    return 'Meat & Fish';
  }
  if (DAIRY_WORDS.some((word) => new RegExp(`(^|[^a-z])${word}([^a-z]|$)`).test(lower))) {
    return 'Dairy & Eggs';
  }
  if (PRODUCE_WORDS.some((word) => new RegExp(`(^|[^a-z])${word}([^a-z]|$)`).test(lower))) {
    return 'Produce';
  }
  return 'Pantry';
}

const TOOL_RULES: { pattern: RegExp; tool: string }[] = [
  { pattern: /microwave/, tool: 'Microwave' },
  { pattern: /\bblender\b|\bfood processor\b/, tool: 'Blender' },
  { pattern: /\bair fryer\b/, tool: 'Air fryer' },
  { pattern: /\bslow cooker\b|\binstant pot\b/, tool: 'Slow cooker' },
  { pattern: /\bwok\b/, tool: 'Wok' },
  { pattern: /\bgrill\b|\bgrilled\b|\bbarbecue\b|\bbbq\b/, tool: 'Grill' },
  { pattern: /\boven\b|\bbake\b|\bbaked\b|\broast\b|\broasted\b|\bpreheat\b/, tool: 'Oven' },
  { pattern: /\bbaking (?:tray|sheet|tin)\b|\bcasserole dish\b|\broasting (?:tin|dish)\b/, tool: 'Baking tray' },
  { pattern: /\bskillet\b|\bfrying pan\b|\bfry pan\b|\bpan fry\b|\bpan\b/, tool: 'Large skillet' },
  { pattern: /\bsauce ?pan\b|\bstockpot\b|\bcooking pot\b|\blarge pot\b|\bpots?\b|\bboil(?:ing)? (?:the )?water\b/, tool: 'Large pot' },
];

export function inferTools(text: string): string[] {
  const lower = text.toLowerCase();
  const tools = TOOL_RULES
    .filter(({ pattern }) => pattern.test(lower))
    .map(({ tool }) => tool);

  return ['Cutting board', ...new Set(tools)];
}

function panLabelForTools(tools: string[]): string {
  const cookware = tools.filter((tool) => tool !== 'Cutting board');
  if (cookware.length === 0) return 'No stove';
  if (cookware.length === 1) {
    const [tool] = cookware;
    if (tool === 'Large skillet' || tool === 'Frying pan' || tool === 'Wok') return '1 pan';
    if (tool === 'Large pot' || tool === 'Small pot' || tool === 'Slow cooker') return '1 pot';
    if (tool === 'Oven' || tool === 'Baking tray') return 'Oven';
    return tool;
  }
  return `${cookware.length} tools`;
}

function cleanupNoteForTools(tools: string[]): string {
  const cookware = tools.filter((tool) => tool !== 'Cutting board');
  if (cookware.length === 0) return 'Just a board and a bowl';
  if (cookware.length === 1) return `One ${cookware[0].toLowerCase()} to wash`;
  return `${cookware.length} pieces of cookware to wash`;
}

export function estimateMinutes(
  instructions: string | null | undefined,
  ingredientCount: number,
  stepCount: number,
): number {
  const text = instructions ?? '';
  const matches = [
    ...text.matchAll(/(\d+)(?:\s*(?:-|to|–)\s*(\d+))?\s*(minutes?|mins?|hours?|hrs?)/gi),
  ];

  let longest = 0;
  for (const match of matches) {
    const first = Number.parseInt(match[1], 10);
    const second = match[2] ? Number.parseInt(match[2], 10) : 0;
    const unit = match[3].toLowerCase();
    const value = Math.max(first, second);
    const minutes = unit.startsWith('h') ? value * 60 : value;
    longest = Math.max(longest, minutes);
  }

  if (longest > 0) {
    return clamp(Math.round(longest + 10), 10, 180);
  }

  const estimate = 10 + ingredientCount * 2 + stepCount * 3;
  return clamp(Math.round(estimate / 5) * 5, 10, 120);
}

export function parseSteps(instructions: string | null | undefined): string[] {
  const text = (instructions ?? '').replace(/\r\n?/g, '\n').trim();
  if (!text) return ['No method was provided for this recipe.'];

  const lines = text
    .split(/\n+/)
    .map((line) => line.replace(/^\s*(?:step\s*)?\d+[).:\-]?\s*/i, '').trim())
    .filter((line) => line.length > 0);

  const chunks = lines.flatMap((line) => {
    if (line.length <= 220) return [line];
    const sentences = line.split(/(?<=[.!?])\s+/).filter(Boolean);
    const grouped: string[] = [];
    for (let index = 0; index < sentences.length; index += 2) {
      grouped.push(sentences.slice(index, index + 2).join(' '));
    }
    return grouped;
  });

  return chunks.slice(0, 14).map(finishStep);
}

function finishStep(step: string): string {
  const clean = step.replace(/\s+/g, ' ').trim();
  if (!clean) return clean;
  const capitalised = clean.charAt(0).toUpperCase() + clean.slice(1);
  return /[.!?]$/.test(capitalised) ? capitalised : `${capitalised}.`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function titleCase(value: string): string {
  return value
    .toLowerCase()
    .split(' ')
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : word))
    .join(' ');
}

/** Merge pantry ingredients used by the loaded recipes into the static catalog. */
export function ingredientsFromRecipes(recipes: Recipe[]): Ingredient[] {
  const byId = new Map<string, Ingredient>(INGREDIENTS.map((ingredient) => [ingredient.id, ingredient]));

  for (const recipe of recipes) {
    for (const ingredient of recipe.ingredients) {
      if (!ingredient.id || byId.has(ingredient.id)) continue;
      byId.set(ingredient.id, {
        id: ingredient.id,
        name: ingredient.name ?? titleCase(ingredient.id.replace(/-/g, ' ')),
        category: ingredient.category ?? 'Pantry',
      });
    }
  }

  return [...byId.values()];
}
