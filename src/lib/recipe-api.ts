import { INGREDIENTS, INGREDIENTS_BY_ID } from '@/data/ingredients';
import type { Ingredient, PantryCategory, Recipe, RecipeIngredient } from '@/types';

/**
 * recipeapi.io client.
 *
 * Docs: https://recipeapi.io/docs/api-reference/
 * The key is read from EXPO_PUBLIC_RECIPE_API_KEY so it can be injected from
 * GitHub Actions or a local .env.local file.
 */

const API_KEY = process.env.EXPO_PUBLIC_RECIPE_API_KEY?.trim() ?? '';
const BASE_URL = 'https://recipeapi.io/api/v1';
const REQUEST_TIMEOUT_MS = 12_000;

export type RecipeApiIngredient = {
  id?: number;
  name?: string | null;
  category?: string | null;
  quantity?: number | string | null;
  unit?: string | null;
  optional?: boolean | null;
};

export type RecipeApiRecipe = {
  id: number;
  name: string;
  description?: string | null;
  difficulty?: string | null;
  meal_type?: string | null;
  cuisine?: string | null;
  dietary_tags?: string[] | null;
  servings?: number | null;
  prep_time?: number | null;
  cook_time?: number | null;
  calories_per_serving?: number | null;
  protein?: number | null;
  instructions?: string[] | null;
  ingredients?: RecipeApiIngredient[] | null;
  image?: string | null;
  image_url?: string | null;
  source_url?: string | null;
};

type RecipeListResponse = { data: RecipeApiRecipe[] };
type RecipeDetailResponse = { data: RecipeApiRecipe };
type ApiErrorResponse = { error?: { code?: string; message?: string } };

const recipeCache = new Map<string, Recipe>();

function cacheRecipe(recipe: Recipe): Recipe {
  recipeCache.set(recipe.id, recipe);
  return recipe;
}

export function getCachedRecipe(id: string): Recipe | undefined {
  return recipeCache.get(id);
}

async function fetchJson<T>(path: string): Promise<T> {
  if (!API_KEY) {
    throw new Error('Recipe API key is missing. Set EXPO_PUBLIC_RECIPE_API_KEY.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(BASE_URL + path, {
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    const payload = (await response.json().catch(() => null)) as T | ApiErrorResponse | null;

    if (!response.ok) {
      const message = (payload as ApiErrorResponse | null)?.error?.message;
      throw new Error(message || `Recipe API responded with ${response.status}`);
    }

    return payload as T;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Recipe API took too long to respond');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function lookupRecipe(id: string): Promise<Recipe | null> {
  const cached = recipeCache.get(id);
  if (cached) return cached;

  const data = await fetchJson<RecipeDetailResponse>(`/recipes/${encodeURIComponent(id)}`);
  return data.data ? cacheRecipe(mapApiRecipe(data.data)) : null;
}

/**
 * Load a starter catalog from the quickest mains plus a handful of random
 * mains. Sorting the list by prep time avoids an alphabetically biased pool
 * (recipeapi.io defaults to name ascending). The API caps per_page by plan, so
 * the exact list size varies.
 */
export async function fetchRecipeCatalog(randomRecipes = 8): Promise<Recipe[]> {
  const requests: Promise<RecipeListResponse | RecipeDetailResponse>[] = [
    fetchJson<RecipeListResponse>(
      '/recipes?per_page=24&page=1&meal_type=main&sort=prep_time&order=asc',
    ),
    ...Array.from({ length: randomRecipes }, () =>
      fetchJson<RecipeDetailResponse>('/recipes/random?meal_type=main'),
    ),
  ];

  const settled = await Promise.allSettled(requests);
  const apiRecipes: RecipeApiRecipe[] = [];

  for (const result of settled) {
    if (result.status !== 'fulfilled') continue;
    const data = result.value.data;
    if (Array.isArray(data)) apiRecipes.push(...data);
    else if (data) apiRecipes.push(data);
  }

  if (apiRecipes.length === 0) {
    const reason = settled.find((result) => result.status === 'rejected');
    throw reason?.status === 'rejected' && reason.reason instanceof Error
      ? reason.reason
      : new Error('No recipes came back from the Recipe API');
  }

  const byId = new Map<string, Recipe>();
  for (const apiRecipe of apiRecipes) {
    if (!apiRecipe?.id || !apiRecipe.name) continue;
    byId.set(String(apiRecipe.id), mapApiRecipe(apiRecipe));
  }
  return [...byId.values()].map(cacheRecipe);
}

export function mapApiRecipe(input: RecipeApiRecipe): Recipe {
  const steps = normalizeSteps(input.instructions);
  const tools = inferTools(`${steps.join(' ')} ${input.name}`);
  const ingredients = parseApiIngredients(input.ingredients);
  const prep = Number(input.prep_time) || 0;
  const cook = Number(input.cook_time) || 0;
  const totalTime = prep + cook;
  const minutes = totalTime > 0
    ? clamp(Math.round(totalTime), 5, 240)
    : estimateMinutes(steps.join(' '), ingredients.length, steps.length);
  const tags = (input.dietary_tags ?? [])
    .map((tag) => formatLabel(tag))
    .filter((tag): tag is string => Boolean(tag));

  return {
    id: String(input.id),
    name: input.name.trim(),
    minutes,
    difficulty: mapDifficulty(input.difficulty, steps.length),
    rating: 0,
    ratingCount: 0,
    panLabel: panLabelForTools(tools),
    tools,
    cleanupNote: cleanupNoteForTools(tools),
    ingredients,
    steps,
    description: input.description?.trim() || undefined,
    servings: input.servings ?? undefined,
    calories: input.calories_per_serving ?? undefined,
    protein: input.protein ?? undefined,
    imageUrl: input.image_url?.trim() || input.image?.trim() || undefined,
    category: formatLabel(input.meal_type),
    area: formatLabel(input.cuisine),
    tags: tags.length ? tags : undefined,
    sourceUrl: input.source_url?.trim() || undefined,
  };
}

export function parseApiIngredients(
  input: RecipeApiIngredient[] | null | undefined,
): RecipeIngredient[] {
  const byId = new Map<string, RecipeIngredient>();

  for (const ingredient of input ?? []) {
    const rawName = ingredient?.name?.trim();
    if (!rawName) continue;

    const resolved = resolveIngredient(rawName);
    const amount = formatAmount(ingredient.quantity, ingredient.unit) +
      (ingredient.optional ? ' (optional)' : '');
    const category = mapApiCategory(ingredient.category) ?? resolved.category;
    const existing = byId.get(resolved.id);

    if (existing) {
      const amounts = [existing.amount, amount].filter(
        (entry) => entry && entry.toLowerCase() !== 'to taste',
      );
      existing.amount = amounts.length ? amounts.join(' + ') : 'to taste';
      continue;
    }

    byId.set(resolved.id, {
      id: resolved.id,
      name: resolved.name,
      category,
      amount,
    });
  }

  return [...byId.values()];
}

function formatAmount(quantity: number | string | null | undefined, unit: string | null | undefined): string {
  const amount = quantity === null || quantity === undefined || quantity === ''
    ? ''
    : String(quantity);
  const unitText = unit?.trim() ?? '';

  if (amount && unitText) return `${amount} ${unitText}`;
  return amount || unitText || 'to taste';
}

function normalizeSteps(instructions: string[] | null | undefined): string[] {
  const steps = (instructions ?? []).map(finishStep).filter(Boolean);
  return steps.length ? steps : ['No method was provided for this recipe.'];
}

function mapDifficulty(value: string | null | undefined, stepCount: number): Recipe['difficulty'] {
  if (value === 'easy') return 'Easy';
  if (value === 'hard') return 'Hard';
  if (value === 'medium') return 'Medium';
  return stepCount <= 6 ? 'Easy' : 'Medium';
}

function formatLabel(value: string | null | undefined): string | undefined {
  const clean = value?.trim();
  return clean ? titleCase(clean.replace(/[_-]+/g, ' ')) : undefined;
}

function mapApiCategory(category: string | null | undefined): PantryCategory | undefined {
  const value = category?.toLowerCase().replace(/[_-]+/g, ' ');
  if (!value) return undefined;
  if (/meat|poultry|seafood|fish/.test(value)) return 'Meat & Fish';
  if (/dairy|egg|cheese/.test(value)) return 'Dairy & Eggs';
  if (/vegetable|fruit|herb|produce|fresh/.test(value)) return 'Produce';
  if (/spice|grain|pantry|condiment|sauce|baking|oil|nut|seed|legume/.test(value)) {
    return 'Pantry';
  }
  return undefined;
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

  // Match known pantry names inside longer labels such as "finely chopped onion".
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
