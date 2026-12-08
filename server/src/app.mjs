import express from 'express';

import { createAuth, isNativeRequest } from './auth.mjs';
import { createCatalog } from './catalog.mjs';
import { HttpError, id } from './http.mjs';
import { updateKitchen } from './kitchen.mjs';

const defaultOrigins = ['http://localhost:8081', 'http://127.0.0.1:8081'];
const json = express.json({ limit: '16kb' });
const kitchenJson = express.json({ limit: '3mb' });

export function createApp(pool, { origins = defaultOrigins, secure = false, catalog = createCatalog() } = {}) {
  const app = express();
  app.disable('x-powered-by');
  const api = express.Router();
  app.use('/api/v1', api);
  api.use((request, response, next) => {
    response.set('Cache-Control', 'no-store');
    response.set('X-Content-Type-Options', 'nosniff');
    if (['GET', 'HEAD'].includes(request.method)) return next();
    if (!isNativeRequest(request) && !origins.includes(request.get('origin'))) {
      return next(new HttpError(403, 'This app origin is not allowed.'));
    }
    if (!request.is('application/json')) return next(new HttpError(415, 'Send an application/json request.'));
    next();
  });

  const auth = createAuth(pool, secure);
  api.get('/health', async (_request, response) => {
    await pool.query('SELECT 1 FROM app_accounts LIMIT 1');
    response.json({ ok: true });
  });
  api.get('/recipes', async (_request, response) => response.json(await catalog.list()));
  api.get('/recipes/:id', async (request, response) => {
    let recipe;
    try {
      recipe = await catalog.find(request.params.id);
    } catch {
      throw new HttpError(503, 'TheMealDB is temporarily unavailable.');
    }
    if (!recipe) throw new HttpError(404, 'Recipe not found.');
    response.json(recipe);
  });
  api.post('/auth/signup', json, auth.signup);
  api.post('/auth/login', json, auth.login);
  api.post('/auth/logout', json, auth.logout);
  api.get('/session', auth.requireSession, auth.bootstrap);
  api.post('/kitchen/action', auth.requireSession, kitchenJson, async (request, response) => {
    response.json(await updateKitchen(pool, request.account.id, request.body));
  });
  api.get('/kitchen/photos/:id', auth.requireSession, async (request, response) => {
    const { rows: [photo] } = await pool.query(
      'SELECT photo FROM app_meal_photos WHERE account_id = $1 AND meal_id = $2',
      [request.account.id, id(request.params.id)],
    );
    if (!photo) throw new HttpError(404, 'Photo not found.');
    response.type('jpeg').send(photo.photo);
  });
  app.use((_request, _response, next) => next(new HttpError(404, 'Endpoint not found.')));
  app.use((error, _request, response, _next) => {
    if (error instanceof HttpError) return response.status(error.status).json({ error: error.message });
    if (error.type === 'entity.too.large') return response.status(413).json({ error: 'Choose a smaller photo.' });
    if (error.type === 'entity.parse.failed') return response.status(400).json({ error: 'Invalid request.' });
    console.error('An API request failed.', error.code ?? error.name);
    response.status(500).json({ error: 'Could not complete that request. Try again.' });
  });
  return app;
}
