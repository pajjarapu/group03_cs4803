import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';

import { createApp } from '../src/app.mjs';
import { createCatalog } from '../src/catalog.mjs';
import { createPool } from '../src/db.mjs';
import { setupDatabase } from '../src/setup.mjs';
import { fixtureFetch, fixtureMeals } from './catalog-fixture.mjs';

const featuredId = 'ritz-pb-j-butterflies';

test('TheMealDB V2 catalog, deduplication, image mapping, lookup and fallback', async () => {
  const routes = [];
  const catalog = createCatalog({ key: 'fixture', fetchPage: (url) => {
    assert.equal(url.origin, 'https://www.themealdb.com');
    routes.push(url.pathname);
    return fixtureFetch(url);
  } });
  const [first, second] = await Promise.all([catalog.list(), catalog.list()]);
  assert.deepEqual(first, second);
  assert.deepEqual(first.recipes.map(({ id }) => id), [featuredId, '52772', '52771']);
  assert.equal(first.recipes[1].imageUrl, fixtureMeals[0].strMealThumb);
  assert.equal(first.limited, false);
  assert.equal(routes.filter((route) => route === '/api/json/v2/fixture/randomselection.php').length, 2);
  assert.ok(routes.includes('/api/json/v2/fixture/latest.php'));
  assert.equal(await catalog.find('100'), null);
  assert.ok(routes.includes('/api/json/v1/fixture/lookup.php'));
  assert.equal((await catalog.find('52772')).name, fixtureMeals[0].strMeal);

  const offline = createCatalog({ key: 'fixture', fetchPage: () => Promise.reject(new Error('Offline')) });
  const fallback = await offline.list();
  assert.equal(fallback.limited, true);
  assert.deepEqual(fallback.recipes.map(({ id }) => id), [featuredId]);
  assert.deepEqual(await offline.list(), fallback);
});

const databaseUrl = process.env.TEST_DATABASE_URL;
const origin = 'https://stoveside.test';

test('PostgreSQL accounts, sessions, cooking, private photos, and kitchen data', {
  skip: !databaseUrl && 'Set TEST_DATABASE_URL to run against PostgreSQL.',
}, async () => {
  const schema = `stoveside_test_${randomUUID().replaceAll('-', '')}`;
  const admin = createPool(databaseUrl);
  const isolatedUrl = new URL(databaseUrl);
  isolatedUrl.searchParams.set('options', `-c search_path=${schema}`);
  const pool = createPool(isolatedUrl.toString());
  let server;

  async function start() {
    server = createApp(pool, { origins: [origin], secure: true,
      catalog: createCatalog({ key: 'fixture', fetchPage: fixtureFetch }) }).listen(0, '127.0.0.1');
    await once(server, 'listening');
  }

  async function stop() {
    if (!server?.listening) return;
    await new Promise((resolve) => server.close(resolve));
  }

  async function request(path, { body, cookie, headers = {} } = {}) {
    return fetch(`http://127.0.0.1:${server.address().port}/api/v1${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        ...(cookie ? { cookie } : {}),
        ...(body === undefined ? {} : { origin, 'content-type': 'application/json' }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  try {
    await admin.query(`CREATE SCHEMA ${schema}`);
    await setupDatabase(pool);
    await setupDatabase(pool);
    await start();
    assert.equal((await request('/health')).status, 200);
    assert.equal((await request('/session')).status, 401);
    assert.equal((await request(`/recipes/${featuredId}`)).status, 200);
    assert.equal((await request('/recipes/missing')).status, 404);

    const body = { email: 'Tester@Example.test', password: 'stoveside test password', timeZone: 'America/New_York' };
    assert.equal((await request('/auth/signup', { body, headers: { origin: 'https://different.test' } })).status, 403);
    assert.equal((await request('/auth/signup', { body: { ...body, password: 'weak' } })).status, 400);
    const signup = await request('/auth/signup', { body });
    assert.equal(signup.status, 201);
    const setCookie = signup.headers.get('set-cookie');
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /Secure/);
    assert.match(setCookie, /SameSite=Lax/);
    assert.match(setCookie, /Max-Age=2592000/);
    const cookie = setCookie.split(';')[0];
    const account = await signup.json();
    assert.equal(account.user.email, 'tester@example.test');
    assert.equal(account.token, undefined);
    assert.equal(account.state.demo, false);
    assert.equal(account.state.started, false);
    assert.deepEqual(account.state.pantry, []);
    assert.deepEqual(account.state.history, []);
    assert.equal((await request('/auth/signup', { body })).status, 409);

    async function write(action, operationId = randomUUID(), photo) {
      const response = await request('/kitchen/action', { cookie, body: { operationId, action, photo } });
      assert.equal(response.status, 200);
      return response.json();
    }

    await write({ type: 'preferences', patch: { time: '15 min', equipment: [], goals: ['Save money'] }, complete: true });
    await write({ type: 'add', ingredients: [{ id: 'rice', name: 'Rice', category: 'Pantry' }] });
    const meal = { type: 'log', meal: {
      recipeId: '52772', recipeName: fixtureMeals[0].strMeal, recipeImageUrl: fixtureMeals[0].strMealThumb,
      onePan: true, rating: 5, updates: [{ ingredientId: 'rice', status: 'low' }],
    } };
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
    const operationId = randomUUID();
    const results = await Promise.all([
      write(meal, operationId, jpeg.toString('base64')), write(meal, operationId, jpeg.toString('base64')),
    ]);
    assert.ok(results.some((result) => result.newlyEarned.length > 0));
    assert.equal(results[0].state.mealsCooked, 1);
    assert.equal(results[1].state.history.length, 1);
    const photoPath = results[0].state.history[0].photoUri;
    assert.match(photoPath, /^\/kitchen\/photos\//);
    assert.equal((await request(photoPath)).status, 401);
    const ownPhoto = await request(photoPath, { cookie });
    assert.match(ownPhoto.headers.get('content-type'), /^image\/jpeg/);
    assert.deepEqual(Buffer.from(await ownPhoto.arrayBuffer()), jpeg);

    // Restart the HTTP server and keep only the original cookie.
    await stop();
    await start();
    const persisted = await (await request('/session', { cookie })).json();
    assert.equal(persisted.state.prefs.time, '15 min');
    assert.equal(persisted.state.pantry[0].status, 'low');
    assert.equal(persisted.state.history[0].rating, 5);
    assert.equal(persisted.state.bestStreak, 1);
    assert.equal(persisted.state.cookedDays.length, 1);

    const other = await request('/auth/signup', { body: { ...body, email: 'second@example.test' } });
    assert.equal(other.status, 201);
    const otherCookie = other.headers.get('set-cookie').split(';')[0];
    assert.deepEqual((await other.json()).state.history, []);
    assert.equal((await request(photoPath, { cookie: otherCookie })).status, 404);

    assert.equal((await request('/auth/logout', { body: {}, cookie })).status, 204);
    assert.equal((await request('/session', { cookie })).status, 401);
    assert.equal((await request('/auth/login', { body: { ...body, password: 'wrong password' } })).status, 401);
    const login = await request('/auth/login', { body });
    assert.equal(login.status, 200);
    assert.deepEqual((await login.json()).state, persisted.state);

    // Native clients use a bearer token and can open the same kitchen on another device.
    const native = { 'x-stoveside-client': 'native', 'content-type': 'application/json' };
    const url = `http://127.0.0.1:${server.address().port}/api/v1`;
    const nativeLogin = await fetch(`${url}/auth/login`, { method: 'POST', headers: native, body: JSON.stringify(body) });
    assert.equal(nativeLogin.status, 200);
    assert.equal(nativeLogin.headers.get('set-cookie'), null);
    const credentials = await nativeLogin.json();
    const headers = { ...native, authorization: `Bearer ${credentials.token}` };
    const reopened = await fetch(`${url}/session`, { headers });
    assert.equal(reopened.status, 200);
    assert.deepEqual((await reopened.json()).state, persisted.state);
    assert.equal((await fetch(`${url}${photoPath}`, { headers })).status, 200);
    assert.equal((await fetch(`${url}/auth/logout`, { method: 'POST', headers, body: '{}' })).status, 204);
    assert.equal((await fetch(`${url}/session`, { headers })).status, 401);
  } finally {
    await stop();
    await pool.end();
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin.end();
  }
});
