import express from 'express';
import { registerAuth } from './auth.mjs';
import { getCatalog } from './catalog.mjs';
import { transaction } from './db.mjs';
import { HttpError, id, invalid, missing, objectBody, uuid } from './http.mjs';
import { kitchenSnapshot, readMeals, savePreferences, snapshotWithAwards } from './kitchen.mjs';
import { logMeal, savePhoto } from './meals.mjs';

function pantryStatus(body) {
  const { status } = objectBody(body);
  if (!['have', 'low'].includes(status)) throw invalid('Choose have or low for a pantry item.');
  return status;
}

async function putPantry(db, userId, ids, status) {
  const { rows } = await db.query('SELECT id FROM ingredients WHERE id = ANY($1::text[])', [ids]);
  if (rows.length !== ids.length) throw missing('An ingredient is unavailable.');
  await db.query(`
    INSERT INTO pantry_items (user_id, ingredient_id, status)
    SELECT $1, id, $3 FROM unnest($2::text[]) AS ingredient(id)
    ON CONFLICT DO NOTHING
  `, [userId, ids, status]);
}

export function createApp(pool, {
  origins = ['http://localhost:8081', 'http://127.0.0.1:8081'],
  secureCookies = false,
} = {}) {
  const app = express();
  const router = express.Router();
  const allowedOrigins = new Set(origins);
  const json = express.json({ limit: '64kb' });
  const photoJson = express.json({ limit: '2800kb' });
  app.disable('x-powered-by');

  router.use((request, response, next) => {
    const origin = request.get('origin');
    response.vary('Origin');
    response.set('X-Content-Type-Options', 'nosniff');
    if (origin) {
      if (!allowedOrigins.has(origin)) throw new HttpError(403, 'invalid_origin', 'This origin cannot use the API.');
      response.set({
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Methods': 'GET, HEAD, POST, PATCH, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Stoveside-Client',
      });
    }
    if (request.method === 'OPTIONS') return response.sendStatus(204);
    if (request.path !== '/catalog') response.set('Cache-Control', 'no-store');
    next();
  });

  router.use((request, response, next) => {
    const isPhotoUpload = request.method === 'PUT' && /^\/me\/meals\/[^/]+\/photo\/?$/i.test(request.path);
    if (isPhotoUpload) return next();
    json(request, response, next);
  });

  const requireAccount = registerAuth(router, pool, { secureCookies, allowedOrigins });
  const readSnapshot = (userId) => transaction(pool, (db) => kitchenSnapshot(db, userId), { readOnly: true });
  const write = (userId, action) => transaction(pool, async (db) => {
    // Serialize writes for one kitchen while independent kitchens proceed in parallel.
    await db.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);
    return action(db, userId);
  });

  router.get('/health', async (_request, response) => {
    await pool.query('SELECT 1 FROM schema_migrations LIMIT 1');
    response.json({ ok: true });
  });

  router.get('/catalog', async (_request, response) => {
    const catalog = await transaction(pool, getCatalog, { readOnly: true });
    response.set('Cache-Control', 'public, max-age=300').json(catalog);
  });

  router.use('/me', requireAccount);

  router.get('/me/bootstrap', async (request, response) => {
    response.json(await readSnapshot(request.account.id));
  });

  router.patch('/me/preferences', async (request, response) => {
    const result = await write(request.account.id, async (db, userId) => {
      await savePreferences(db, userId, request.body);
      return { kitchen: await kitchenSnapshot(db, userId) };
    });
    response.json(result);
  });

  router.post('/me/pantry', async (request, response) => {
    const { ingredientIds } = objectBody(request.body);
    if (!Array.isArray(ingredientIds) || ingredientIds.length > 250) throw invalid('Expected a list of ingredient IDs.');
    const ids = [...new Set(ingredientIds.map(id))];
    response.json(await write(request.account.id, async (db, userId) => {
      await putPantry(db, userId, ids, 'have');
      return snapshotWithAwards(db, userId);
    }));
  });

  router.patch('/me/pantry/:ingredientId', async (request, response) => {
    const ingredient = id(request.params.ingredientId);
    const status = pantryStatus(request.body);
    response.json(await write(request.account.id, async (db, userId) => {
      const result = await db.query(`
        UPDATE pantry_items SET status = $3, updated_at = now() WHERE user_id = $1 AND ingredient_id = $2
      `, [userId, ingredient, status]);
      if (!result.rowCount) throw missing('Ingredient is not in your pantry.');
      return { kitchen: await kitchenSnapshot(db, userId) };
    }));
  });

  router.delete('/me/pantry/:ingredientId', async (request, response) => {
    const ingredient = id(request.params.ingredientId);
    response.json(await write(request.account.id, async (db, userId) => {
      await db.query('DELETE FROM pantry_items WHERE user_id = $1 AND ingredient_id = $2', [userId, ingredient]);
      return { kitchen: await kitchenSnapshot(db, userId) };
    }));
  });

  router.put('/me/pantry/:ingredientId', async (request, response) => {
    const ingredient = id(request.params.ingredientId);
    const status = pantryStatus(request.body);
    response.json(await write(request.account.id, async (db, userId) => {
      await putPantry(db, userId, [ingredient], status);
      return snapshotWithAwards(db, userId);
    }));
  });

  router.put('/me/hidden-recipes/:recipeId', async (request, response) => {
    const recipe = id(request.params.recipeId);
    response.json(await write(request.account.id, async (db, userId) => {
      if (!(await db.query('SELECT 1 FROM recipes WHERE id = $1', [recipe])).rowCount) throw missing('Recipe not found.');
      await db.query(`
        INSERT INTO hidden_recipes (user_id, recipe_id, hidden_at, hidden_until)
        VALUES ($1, $2, now(), now() + interval '720 hours')
        ON CONFLICT (user_id, recipe_id) DO UPDATE
        SET hidden_at = excluded.hidden_at, hidden_until = excluded.hidden_until
        WHERE hidden_recipes.hidden_until <= now()
      `, [userId, recipe]);
      return { kitchen: await kitchenSnapshot(db, userId) };
    }));
  });

  router.delete('/me/hidden-recipes/:recipeId', async (request, response) => {
    const recipe = id(request.params.recipeId);
    response.json(await write(request.account.id, async (db, userId) => {
      await db.query('DELETE FROM hidden_recipes WHERE user_id = $1 AND recipe_id = $2', [userId, recipe]);
      return { kitchen: await kitchenSnapshot(db, userId) };
    }));
  });

  router.post('/me/meals', async (request, response) => {
    const result = await write(request.account.id, (db, userId) => logMeal(db, userId, request.body));
    response.status(result.replayed ? 200 : 201).json(result);
  });

  router.get('/me/meals', async (request, response) => {
    const limit = request.query.limit === undefined ? 20 : Number(request.query.limit);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 20) throw invalid('Choose a meal history limit from 1 to 20.');
    response.json({ meals: await readMeals(pool, request.account.id, limit) });
  });

  router.put('/me/meals/:mealId/photo', photoJson, async (request, response) => {
    const mealId = uuid(request.params.mealId);
    response.json(await write(request.account.id, async (db, userId) => {
      await savePhoto(db, userId, mealId, request.body);
      return { kitchen: await kitchenSnapshot(db, userId), photoAvailable: true };
    }));
  });

  router.get('/me/meals/:mealId/photo', async (request, response) => {
    const mealId = uuid(request.params.mealId);
    const { rows: [photo] } = await pool.query(`
      SELECT p.bytes, p.mime_type FROM meal_photos p JOIN meal_logs m ON m.id = p.meal_id
      WHERE m.user_id = $1 AND m.id = $2
    `, [request.account.id, mealId]);
    if (!photo) throw missing('Meal photo not found.');
    response.type(photo.mime_type).send(photo.bytes);
  });

  router.delete('/me/kitchen', async (request, response) => {
    response.json(await write(request.account.id, async (db, userId) => {
      await db.query('DELETE FROM pantry_items WHERE user_id = $1', [userId]);
      await db.query('DELETE FROM hidden_recipes WHERE user_id = $1', [userId]);
      await db.query('DELETE FROM meal_logs WHERE user_id = $1', [userId]);
      await db.query('DELETE FROM earned_achievements WHERE user_id = $1', [userId]);
      await db.query('DELETE FROM preferences WHERE user_id = $1', [userId]);
      await db.query('INSERT INTO preferences (user_id) VALUES ($1)', [userId]);
      await db.query('UPDATE users SET onboarding_complete = false WHERE id = $1', [userId]);
      return { kitchen: await kitchenSnapshot(db, userId) };
    }));
  });

  app.use('/api/v1', router);
  app.use((_request, _response, next) => next(missing('API route not found.')));
  app.use((error, _request, response, _next) => {
    if (error instanceof HttpError) {
      return response.status(error.status).json({ error: { code: error.code, message: error.message } });
    }
    if (error.type === 'entity.too.large') {
      return response.status(413).json({ error: { code: 'body_too_large', message: 'The request is too large.' } });
    }
    if (error.type === 'entity.parse.failed' || error instanceof URIError) {
      return response.status(400).json({ error: { code: 'invalid_request', message: 'Could not read this request.' } });
    }
    console.error('API request failed:', error.code ?? error.name);
    return response.status(500).json({ error: { code: 'internal_error', message: 'The kitchen API could not complete this request.' } });
  });
  return app;
}
