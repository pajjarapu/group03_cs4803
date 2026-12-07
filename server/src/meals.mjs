import { createHash, randomUUID } from 'node:crypto';
import { HttpError, id, invalid, missing, objectBody, uuid } from './http.mjs';
import { kitchenSnapshot, snapshotWithAwards } from './kitchen.mjs';

function mealInput(body) {
  const input = objectBody(body);
  const clientLogId = uuid(input.clientLogId);
  const recipeId = id(input.recipeId);
  const rating = input.rating ?? null;
  if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) throw invalid('Choose a rating from 1 to 5.');
  if (!Array.isArray(input.updates) || input.updates.length > 64) throw invalid('Invalid pantry updates.');
  const updates = input.updates.map((update) => {
    const item = objectBody(update);
    if (!['used', 'low', 'have'].includes(item.status)) throw invalid('Invalid pantry status.');
    return { ingredientId: id(item.ingredientId), status: item.status };
  }).sort((a, b) => a.ingredientId.localeCompare(b.ingredientId));
  if (new Set(updates.map((update) => update.ingredientId)).size !== updates.length) {
    throw invalid('Only send one update per ingredient.');
  }
  const fingerprint = createHash('sha256').update(JSON.stringify({ recipeId, rating, updates })).digest('hex');
  return { clientLogId, recipeId, rating, updates, fingerprint };
}

export async function logMeal(db, userId, body) {
  const input = mealInput(body);
  const { rows: [existing] } = await db.query(`
    SELECT id, request_fingerprint FROM meal_logs WHERE user_id = $1 AND client_log_id = $2
  `, [userId, input.clientLogId]);
  if (existing && existing.request_fingerprint !== input.fingerprint) {
    throw new HttpError(409, 'log_conflict', 'This meal submission ID has already been used for different details.');
  }
  if (existing) {
    return { kitchen: await kitchenSnapshot(db, userId), newlyEarned: [], mealId: existing.id, replayed: true };
  }

  const { rows: [recipe] } = await db.query('SELECT name FROM recipes WHERE id = $1', [input.recipeId]);
  if (!recipe) throw missing('Recipe not found.');
  const { rows } = await db.query('SELECT ingredient_id FROM recipe_ingredients WHERE recipe_id = $1', [input.recipeId]);
  const ingredients = new Set(rows.map((item) => item.ingredient_id));
  if (input.updates.some((item) => !ingredients.has(item.ingredientId))) {
    throw invalid('Pantry updates must reference ingredients in this recipe.');
  }

  const mealId = randomUUID();
  await db.query(`
    INSERT INTO meal_logs (id, user_id, recipe_id, recipe_name, cooked_at, cooked_on, rating, client_log_id, request_fingerprint)
    SELECT $1, id, $3, $4, now(), (now() AT TIME ZONE time_zone)::date, $5, $6, $7 FROM users WHERE id = $2
  `, [mealId, userId, input.recipeId, recipe.name, input.rating, input.clientLogId, input.fingerprint]);
  await db.query(`
    DELETE FROM pantry_items WHERE user_id = $1 AND ingredient_id = ANY($2::text[])
  `, [userId, input.updates.filter((item) => item.status === 'used').map((item) => item.ingredientId)]);
  const changes = input.updates.filter((item) => item.status !== 'used');
  await db.query(`
    UPDATE pantry_items p SET status = change.status, updated_at = now()
    FROM unnest($2::text[], $3::text[]) AS change(ingredient_id, status)
    WHERE p.user_id = $1 AND p.ingredient_id = change.ingredient_id
  `, [userId, changes.map((item) => item.ingredientId), changes.map((item) => item.status)]);
  return { ...(await snapshotWithAwards(db, userId)), mealId, replayed: false };
}

const PNG_SIGNATURE = Buffer.from('89504e470d0a1a0a', 'hex');

function photoInput(body) {
  const { imageBase64 } = objectBody(body);
  if (typeof imageBase64 !== 'string' || imageBase64.length === 0 || imageBase64.length % 4 !== 0 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(imageBase64)) throw invalid('Expected a base64-encoded meal photo.');
  const bytes = Buffer.from(imageBase64, 'base64');
  if (bytes.length > 2 * 1024 * 1024) throw new HttpError(413, 'photo_too_large', 'Choose a photo under 2 MiB.');
  let mimeType;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) mimeType = 'image/jpeg';
  if (bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) mimeType = 'image/png';
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') mimeType = 'image/webp';
  if (!mimeType) throw new HttpError(415, 'invalid_photo_type', 'Choose a JPEG, PNG, or WebP image.');
  return { bytes, mimeType };
}

export async function savePhoto(db, userId, mealId, body) {
  const { bytes, mimeType } = photoInput(body);
  const result = await db.query(`
    INSERT INTO meal_photos (meal_id, mime_type, bytes)
    SELECT id, $3, $4 FROM meal_logs WHERE user_id = $1 AND id = $2
    ON CONFLICT (meal_id) DO UPDATE SET mime_type = excluded.mime_type, bytes = excluded.bytes
  `, [userId, mealId, mimeType, bytes]);
  if (!result.rowCount) throw missing('Meal not found.');
}
