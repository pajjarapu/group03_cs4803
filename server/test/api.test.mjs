import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/app.mjs';
import { createPool } from '../src/db.mjs';
import { setupDatabase } from '../src/setup.mjs';
import { syncRecipes } from '../src/sync-recipes.mjs';

test('accounts, kitchen mutations, concurrent meal retries, and private photos', async (t) => {
  const url = process.env.TEST_DATABASE_URL;
  assert.ok(url, 'Set TEST_DATABASE_URL to a disposable PostgreSQL database.');
  const schema = `stoveside_test_${randomUUID().replaceAll('-', '')}`;
  const admin = createPool(url);
  t.after(() => admin.end());
  await admin.query(`CREATE SCHEMA ${schema}`);

  const scoped = new URL(url);
  scoped.searchParams.set('options', `-c search_path=${schema}`);
  const pool = createPool(scoped.href);
  let server;
  t.after(async () => {
    if (server?.listening) await new Promise((resolve) => server.close(resolve));
    await pool.end();
    const cleanup = createPool(url);
    try {
      await cleanup.query(`DROP SCHEMA ${schema} CASCADE`);
    } finally {
      await cleanup.end();
    }
  });
  await setupDatabase(pool);
  await setupDatabase(pool);
  let upstreamCalls = 0;
  const fetchPage = async (url, options) => {
    upstreamCalls += 1;
    assert.equal(url.origin, 'https://recipeapi.io');
    assert.equal(url.searchParams.get('page'), '1');
    assert.equal(options.headers.Authorization, 'Bearer fixture-key');
    return Response.json({
      data: [{
        id: 449,
        name: 'Imported skillet eggs',
        difficulty: 'hard',
        prep_time: 5,
        cook_time: 10,
        description: 'Cooked in a skillet.',
        instructions: ['Cook the eggs in a skillet for 10 minutes.'],
        ingredients: [
          { name: 'Eggs', category: 'dairy', quantity: 2 },
          { name: 'Spinach', category: 'vegetable' },
          { name: 'Edible flowers', optional: true },
        ],
      }],
      meta: { last_page: 1 },
    });
  };
  assert.equal(await syncRecipes(pool, { key: 'fixture-key', fetchPage }), 1);
  assert.equal(await syncRecipes(pool, { key: 'fixture-key', fetchPage }), 1);
  assert.equal(upstreamCalls, 2);
  await assert.rejects(syncRecipes(pool, {
    key: 'fixture-key',
    fetchPage: async () => new Response(null, { status: 429 }),
  }), /429/);
  server = createApp(pool).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  const password = 'a kitchen test password';
  const origin = 'http://localhost:8081';

  function request(path, { method = 'GET', body, token, cookie, browserOrigin } = {}) {
    return fetch(base + path, {
      method,
      headers: {
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(cookie ? { cookie } : {}),
        ...(browserOrigin ? { origin: browserOrigin } : { 'x-stoveside-client': 'native' }),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  const send = async (path, options, status) => {
    const response = await request(path, options);
    assert.equal(response.status, status, response.ok ? undefined : await response.clone().text());
    return response;
  };

  const signup = async (email, browserOrigin) => send('/auth/signup', {
    method: 'POST', body: { email, password, timeZone: 'America/New_York' }, browserOrigin,
  }, 201);

  await send('/health', {}, 200);
  const catalog = await (await send('/catalog', {}, 200)).json();
  assert.ok(catalog.recipes.some(({ id }) => id === 'tomato-egg-skillet'));
  const recipe = catalog.recipes.find(({ id }) => id === 'recipeapi-449');
  assert.equal(recipe.difficulty, 'Hard');
  assert.equal(recipe.description, 'Cooked in a skillet.');
  assert.equal(recipe.ingredients.find(({ id }) => id === 'edible-flowers').optional, true);
  assert.ok(recipe.ingredients.some(({ id }) => id === 'eggs'));
  await send('/me/bootstrap', {}, 401);

  const browser = await signup('web@example.com', origin);
  assert.match(browser.headers.get('set-cookie'), /HttpOnly/i);
  const cookie = browser.headers.get('set-cookie').split(';')[0];
  assert.equal((await browser.json()).token, undefined);
  await send('/auth/logout', { method: 'POST', cookie, browserOrigin: 'https://other.example' }, 403);
  await send('/auth/logout', { method: 'POST', cookie, browserOrigin: origin }, 204);
  await send('/me/bootstrap', { cookie }, 401);

  const chef = await (await signup('Cook@Example.com')).json();
  assert.equal(chef.user.email, 'cook@example.com');
  const token = chef.token;
  const stranger = (await (await signup('stranger@example.com')).json()).token;

  const preferences = await (await send('/me/preferences', {
    method: 'PATCH', token, body: { time: '15 min', equipment: [], onboardingComplete: true },
  }, 200)).json();
  assert.deepEqual(preferences.kitchen.preferences.equipment, []);
  assert.equal(preferences.kitchen.onboardingComplete, true);
  await send('/me/preferences', { method: 'PATCH', token, body: { equipment: null } }, 200);

  await send('/me/pantry', { method: 'POST', token, body: { ingredientIds: ['eggs', 'spinach', 'eggs'] } }, 200);
  await send('/me/pantry/spinach', { method: 'PATCH', token, body: { status: 'low' } }, 200);
  await send('/me/pantry/spinach', { method: 'DELETE', token }, 200);
  await send('/me/pantry/spinach', { method: 'PUT', token, body: { status: 'low' } }, 200);
  const hidden = await (await send(`/me/hidden-recipes/${recipe.id}`, { method: 'PUT', token }, 200)).json();
  const repeated = await (await send(`/me/hidden-recipes/${recipe.id}`, { method: 'PUT', token }, 200)).json();
  assert.deepEqual(hidden.kitchen.hiddenRecipes, repeated.kitchen.hiddenRecipes);
  await send(`/me/hidden-recipes/${recipe.id}`, { method: 'DELETE', token }, 200);

  const body = {
    clientLogId: randomUUID(), recipeId: recipe.id, rating: 5,
    updates: [{ ingredientId: 'eggs', status: 'used' }],
  };
  const bad = { ...body, updates: [{ ingredientId: 'rice', status: 'used' }] };
  await send('/me/meals', { method: 'POST', token, body: bad }, 400);

  const responses = await Promise.all([
    request('/me/meals', { method: 'POST', token, body }),
    request('/me/meals', { method: 'POST', token, body }),
  ]);
  assert.deepEqual(responses.map(({ status }) => status).sort(), [200, 201]);
  const saved = await responses.find(({ status }) => status === 201).json();
  const retry = await responses.find(({ status }) => status === 200).json();
  assert.equal(saved.mealId, retry.mealId);
  assert.ok(saved.newlyEarned.includes('first-meal'));
  assert.deepEqual(retry.newlyEarned, []);
  assert.equal(saved.kitchen.progress.mealsCooked, 1);
  assert.equal(saved.kitchen.progress.avgRating, 5);
  assert.equal(saved.kitchen.progress.onePanTried, true);
  assert.equal(saved.kitchen.progress.today, saved.kitchen.recentMeals[0].cookedOn);
  assert.deepEqual(saved.kitchen.pantry.map(({ id, status }) => [id, status]), [['spinach', 'low']]);
  await send('/me/meals', { method: 'POST', token, body: { ...body, rating: 3 } }, 409);

  const path = `/me/meals/${saved.mealId}/photo`;
  const imageBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j1ioAAAAASUVORK5CYII=';
  await send(path, { method: 'PUT', token, body: { imageBase64 } }, 200);
  const image = await send(path, { token }, 200);
  assert.equal(image.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), Buffer.from(imageBase64, 'base64'));
  await send(path, { token: stranger }, 404);
  await send(path, { method: 'PUT', token: stranger, body: { imageBase64 } }, 404);
  const empty = await (await send('/me/bootstrap', { token: stranger }, 200)).json();
  assert.equal(empty.progress.mealsCooked, 0);

  await send('/auth/logout', { method: 'POST', token }, 204);
  await send('/me/bootstrap', { token }, 401);
  const login = await (await send('/auth/login', {
    method: 'POST', body: { email: 'cook@example.com', password },
  }, 200)).json();
  const history = await (await send('/me/meals?limit=1', { token: login.token }, 200)).json();
  assert.equal(history.meals[0].photoAvailable, true);
  const reset = await (await send('/me/kitchen', { method: 'DELETE', token: login.token }, 200)).json();
  assert.equal(reset.kitchen.progress.mealsCooked, 0);
  assert.equal(reset.kitchen.progress.avgRating, null);
  assert.equal(reset.kitchen.onboardingComplete, false);
  assert.equal(reset.kitchen.preferences.equipment, null);
  await send(path, { token: login.token }, 404);
});
