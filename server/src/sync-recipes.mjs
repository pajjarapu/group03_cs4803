import { pathToFileURL } from 'node:url';
import { mapApiRecipe } from '../../src/lib/recipe-api.ts';
import { putCatalog } from './catalog.mjs';
import { createPool, transaction } from './db.mjs';

const upstream = 'https://recipeapi.io/api/v1/recipes';

function httpsUrl(value) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:') return url.href;
  } catch {
    // The recipe stays available if the provider sent a malformed optional URL.
  }
  return undefined;
}

export async function syncRecipes(pool, {
  key = process.env.RECIPE_API_KEY,
  fetchPage = fetch,
  pages = 3,
} = {}) {
  if (!key?.trim()) throw new Error('Set RECIPE_API_KEY in server/.env to import recipes.');
  const recipes = new Map();
  for (let page = 1; page <= pages; page += 1) {
    const url = new URL(upstream);
    url.search = new URLSearchParams({
      page: String(page), per_page: '10', meal_type: 'main', sort: 'prep_time', order: 'asc',
    });
    const response = await fetchPage(url, {
      headers: { Authorization: `Bearer ${key.trim()}`, Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Recipe API returned HTTP ${response.status} on page ${page}.`);
    const payload = await response.json();
    if (!Array.isArray(payload?.data)) throw new Error('Recipe API returned an invalid catalog.');
    for (const input of payload.data) {
      if (!Number.isSafeInteger(input?.id) || input.id < 1 || typeof input.name !== 'string' ||
          !input.name.trim() || !Array.isArray(input.instructions) ||
          !input.instructions.some((step) => typeof step === 'string' && step.trim()) ||
          !Array.isArray(input.ingredients)) continue;
      const recipe = mapApiRecipe(input);
      if (recipe.ingredients.length === 0) continue;
      recipe.imageUrl = httpsUrl(recipe.imageUrl);
      recipe.sourceUrl = httpsUrl(recipe.sourceUrl);
      recipes.set(recipe.id, recipe);
    }
    if (payload.data.length === 0 || page >= payload.meta?.last_page) break;
  }
  if (!recipes.size) throw new Error('Recipe API returned no recipes with ingredients and instructions.');
  await transaction(pool, async (db) => {
    await db.query('SELECT pg_advisory_xact_lock(4803003)');
    await putCatalog(db, [...recipes.values()], 1000);
  });
  return recipes.size;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pool = createPool();
  try {
    const count = await syncRecipes(pool);
    console.log(`Imported ${count} recipes into PostgreSQL.`);
  } finally {
    await pool.end();
  }
}
