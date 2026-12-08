import { CUSTOM_RECIPES, CUSTOM_RECIPES_BY_ID } from '../../src/data/custom-recipes.ts';
import { mapMealToRecipe } from '../../src/lib/meal-db.ts';

const ttl = 5 * 60_000;
const backoff = 20_000;
const featured = CUSTOM_RECIPES[0];

export function createCatalog({ key = process.env.MEALDB_API_KEY?.trim() || '1', fetchPage = fetch } = {}) {
  const byId = new Map();
  const lookups = new Map();
  let catalog;
  let limited = true;
  let nextRefresh = 0;
  let refresh;

  async function read(version, endpoint) {
    const url = new URL(`https://www.themealdb.com/api/json/${version}/${encodeURIComponent(key)}/${endpoint}`);
    try {
      const response = await fetchPage(url, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(8_000),
        redirect: 'error',
      });
      if (!response.ok) throw new Error();
      const { meals } = await response.json();
      if (meals === null) return [];
      if (!Array.isArray(meals)) throw new Error();
      return meals.flatMap((meal) => {
        if (!/^\d{1,12}$/.test(meal?.idMeal ?? '') || typeof meal.strMeal !== 'string' ||
            typeof meal.strInstructions !== 'string' || !meal.strInstructions.trim()) return [];
        const recipe = mapMealToRecipe(meal);
        return recipe.name && recipe.steps.length && recipe.ingredients.length ? [recipe] : [];
      });
    } catch {
      // The provider credential is part of the upstream URL.
      throw new Error('TheMealDB is temporarily unavailable.');
    }
  }

  function remember(recipe) {
    byId.set(recipe.id, { recipe, expires: Date.now() + ttl });
    if (byId.size > 500) byId.delete(byId.keys().next().value);
    return recipe;
  }

  async function reload() {
    const requests = [read('v1', 'search.php?s=')];
    if (key === '1') {
      for (let index = 0; index < 12; index += 1) requests.push(read('v1', 'random.php'));
    } else {
      requests.push(read('v2', 'latest.php'), read('v2', 'randomselection.php'), read('v2', 'randomselection.php'));
    }
    const responses = await Promise.allSettled(requests);
    const unique = new Map();
    for (const response of responses) {
      if (response.status !== 'fulfilled') continue;
      for (const recipe of response.value) unique.set(recipe.id, recipe);
    }
    if (unique.size) {
      catalog = [featured, ...Array.from(unique.values()).slice(0, 50).map(remember)];
      nextRefresh = Date.now() + ttl;
    } else {
      nextRefresh = Date.now() + backoff;
    }
    limited = unique.size === 0;
    return { recipes: catalog ?? CUSTOM_RECIPES, limited };
  }

  return {
    async list() {
      if (Date.now() < nextRefresh) return { recipes: catalog ?? CUSTOM_RECIPES, limited };
      refresh ??= reload().finally(() => { refresh = undefined; });
      return refresh;
    },
    async find(id) {
      if (Object.hasOwn(CUSTOM_RECIPES_BY_ID, id)) return CUSTOM_RECIPES_BY_ID[id];
      if (!/^\d{1,12}$/.test(id)) return null;
      const cached = byId.get(id);
      if (cached && cached.expires > Date.now()) return cached.recipe;
      if (!lookups.has(id)) {
        if (lookups.size >= 32) throw new Error('TheMealDB is temporarily unavailable.');
        lookups.set(id, read('v1', `lookup.php?i=${id}`)
          .then((recipes) => recipes[0] ? remember(recipes[0]) : null)
          .catch((error) => {
            if (cached) return cached.recipe;
            throw error;
          })
          .finally(() => lookups.delete(id)));
      }
      return lookups.get(id);
    },
  };
}
