import { applyKitchenAction } from '../../src/store/kitchen-actions.ts';
import { transaction } from './db.mjs';
import { badRequest, id, list, text } from './http.mjs';

const categories = new Set(['Produce', 'Dairy & Eggs', 'Meat & Fish', 'Pantry']);
const dispositions = new Set(['used', 'low', 'have']);
const kitchenLimit = 500;
const maxImageBytes = 2 * 1024 * 1024;

function choice(value, options) {
  if (!options.has(value)) throw badRequest('Some information is missing or invalid.');
  return value;
}

function ingredient(value) {
  return { id: id(value?.id), name: text(value?.name, 160), category: choice(value?.category, categories) };
}

function pantryStatus(value) {
  if (value !== 'have' && value !== 'low') throw badRequest('Invalid pantry status.');
  return value;
}

function parsePreferences(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw badRequest('Invalid cooking preferences.');
  const patch = {};
  for (const key of ['dietary', 'goals', 'equipment']) {
    if (!Object.hasOwn(value, key)) continue;
    patch[key] = key === 'equipment' && value[key] === null ? null : list(value[key], 24, (item) => text(item, 80));
  }
  for (const key of ['time', 'skill']) {
    if (Object.hasOwn(value, key)) patch[key] = text(value[key], 40);
  }
  return patch;
}

function imageUrl(value) {
  if (value === undefined) return undefined;
  try {
    const url = new URL(text(value, 1000));
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {}
  throw badRequest('Invalid recipe image.');
}

function photoBytes(base64) {
  if (base64 === undefined) return undefined;
  if (typeof base64 !== 'string' || base64.length > Math.ceil(maxImageBytes / 3) * 4 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) throw badRequest('Choose a smaller photo.');
  const value = Buffer.from(base64, 'base64');
  if (value.length > maxImageBytes || value[0] !== 0xff || value[1] !== 0xd8 || value[2] !== 0xff) {
    throw badRequest('Choose a JPEG photo under 2 MB.');
  }
  return value;
}

function parseAction(action) {
  switch (action?.type) {
    case 'add':
      return { type: 'add', ingredients: list(action.ingredients, 100, ingredient) };
    case 'restore':
      return {
        type: 'restore',
        ingredient: { ...ingredient(action.ingredient), status: pantryStatus(action.ingredient?.status) },
      };
    case 'remove':
      return { type: 'remove', id: id(action.id) };
    case 'status':
      return { type: 'status', id: id(action.id), status: pantryStatus(action.status) };
    case 'preferences':
      return { type: 'preferences', patch: parsePreferences(action.patch), complete: action.complete === true };
    case 'log': {
      const { meal } = action;
      if (!Number.isInteger(meal?.rating) || meal.rating < 0 || meal.rating > 5) throw badRequest('Invalid rating.');
      return {
        type: 'log',
        meal: {
          recipeId: id(meal.recipeId),
          recipeName: text(meal.recipeName, 240),
          recipeImageUrl: imageUrl(meal.recipeImageUrl),
          onePan: meal.onePan === true,
          rating: meal.rating,
          updates: list(meal.updates, 40, (update) => ({
            ingredientId: id(update?.ingredientId),
            status: choice(update?.status, dispositions),
          })),
        },
      };
    }
    case 'reset':
      return { type: 'reset' };
    default:
      throw badRequest('Unknown kitchen action.');
  }
}

function localDay(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  return ['year', 'month', 'day'].map((type) => parts.find((part) => part.type === type).value).join('-');
}

export async function updateKitchen(pool, accountId, body) {
  const operationId = id(body?.operationId);
  const action = parseAction(body?.action);
  const photo = action.type === 'log' ? photoBytes(body.photo) : undefined;
  return transaction(pool, async (db) => {
    const { rows: [account] } = await db.query(
      'SELECT kitchen, time_zone FROM app_accounts WHERE id = $1 FOR UPDATE', [accountId],
    );
    const { rowCount } = await db.query(`
      INSERT INTO app_kitchen_operations (account_id, operation_id)
      VALUES ($1, $2) ON CONFLICT DO NOTHING
    `, [accountId, operationId]);
    if (rowCount === 0) return { state: account.kitchen, newlyEarned: [] };

    const now = new Date();
    const updated = applyKitchenAction(account.kitchen, action, now, localDay(now, account.time_zone));
    if (updated.pantry.length > kitchenLimit) throw badRequest('Your pantry has reached 500 items.');
    const { celebration, ...data } = updated;
    const state = { ...data, celebration: null, logSheetRecipeId: null };
    if (photo) {
      const meal = state.history[0];
      await db.query('INSERT INTO app_meal_photos (account_id, meal_id, photo) VALUES ($1, $2, $3)',
        [accountId, meal.id, photo]);
      meal.photoUri = `/kitchen/photos/${encodeURIComponent(meal.id)}`;
    }
    if (action.type === 'log' || action.type === 'reset') {
      await db.query('DELETE FROM app_meal_photos WHERE account_id = $1 AND NOT (meal_id = ANY($2::text[]))',
        [accountId, state.history.map((meal) => meal.id)]);
    }
    await db.query('UPDATE app_accounts SET kitchen = $2 WHERE id = $1', [accountId, JSON.stringify(state)]);
    return { state, newlyEarned: celebration ?? [] };
  });
}
