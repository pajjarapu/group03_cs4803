import assert from 'node:assert/strict';
import { test } from 'node:test';

const localhost = 'http://localhost:8081';
const localApi = 'http://127.0.0.1:3000';
const hostedApi = 'https://stoveside-api-production.up.railway.app';

async function loadProxy(t, dev, override, localPreview = false) {
  const previous = process.env.STOVESIDE_API_ORIGIN;
  const previousPreview = process.env.STOVESIDE_LOCAL_PREVIEW;
  if (override === undefined) delete process.env.STOVESIDE_API_ORIGIN;
  else process.env.STOVESIDE_API_ORIGIN = override;
  if (localPreview) process.env.STOVESIDE_LOCAL_PREVIEW = '1';
  else delete process.env.STOVESIDE_LOCAL_PREVIEW;
  globalThis.__DEV__ = dev;
  t.after(() => {
    if (previous === undefined) delete process.env.STOVESIDE_API_ORIGIN;
    else process.env.STOVESIDE_API_ORIGIN = previous;
    if (previousPreview === undefined) delete process.env.STOVESIDE_LOCAL_PREVIEW;
    else process.env.STOVESIDE_LOCAL_PREVIEW = previousPreview;
    delete globalThis.__DEV__;
    delete globalThis.stovesideDevApiOrigin;
  });
  const route = new URL('../src/app/api/v1/[...path]+api.ts', import.meta.url);
  route.searchParams.set('test', t.name);
  return import(route.href);
}

test('localhost prefers the healthy local API and keeps using it after a failed write', async (t) => {
  const { GET } = await loadProxy(t, true);
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(new URL(url).origin, localApi);
    if (new URL(url).pathname === '/api/v1/health') return Response.json({ ok: true });
    if (options.method === 'POST') throw new TypeError('Connection lost');
    return Response.json({ ok: true });
  });

  const request = () => new Request(`${localhost}/api/v1/recipes`);
  const responses = await Promise.all([GET(request()), GET(request())]);
  assert.deepEqual(responses.map((response) => response.status), [200, 200]);
  const reloaded = await import('../src/app/api/v1/[...path]+api.ts?reloaded');
  const write = await reloaded.POST(new Request(`${localhost}/api/v1/kitchen/action`, { method: 'POST' }));
  assert.equal(write.status, 503);
  assert.equal(fetch.mock.callCount(), 4);
  assert.equal(fetch.mock.calls[0].arguments[0], `${localApi}/api/v1/health`);
});

test('hosted fallback uses a separate session and checks the localhost origin before writes', async (t) => {
  const { GET, POST } = await loadProxy(t, true);
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url) === `${localApi}/api/v1/health`) throw new TypeError('Connection refused');
    assert.equal(url.origin, hostedApi);
    assert.equal(options.redirect, 'manual');
    if (options.method === 'POST') {
      assert.equal(options.headers.get('origin'), 'https://stoveside--app.expo.app');
      assert.equal(options.headers.get('cookie'), null);
      return Response.json({}, { headers: { 'set-cookie': 'stoveside_session=new-token; Secure; HttpOnly' } });
    }
    assert.equal(options.headers.get('cookie'), 'stoveside_session=new-token');
    return Response.json({ ok: true });
  });

  const login = (origin) => new Request(`${localhost}/api/v1/auth/login`, {
    method: 'POST', headers: { origin, cookie: 'stoveside_session=local-token; unrelated=abc' },
  });
  assert.equal((await POST(login('http://localhost:9000'))).status, 403);
  assert.equal(fetch.mock.callCount(), 1);
  const response = await POST(login(localhost));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('set-cookie'), 'stoveside_hosted_dev_session=new-token; Secure; HttpOnly');
  const session = await GET(new Request(`${localhost}/api/v1/session`, {
    headers: { cookie: 'stoveside_session=local-token; stoveside_hosted_dev_session=new-token' },
  }));
  assert.equal(session.status, 200);
  assert.equal(fetch.mock.callCount(), 3);
});

test('an explicit API origin skips discovery', async (t) => {
  const override = 'http://127.0.0.1:4000';
  const { GET } = await loadProxy(t, true, override);
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ ok: true }));
  assert.equal((await GET(new Request(`${localhost}/api/v1/recipes`))).status, 200);
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(fetch.mock.calls[0].arguments[0].href, `${override}/api/v1/recipes`);
});

test('a production proxy without configuration skips discovery', async (t) => {
  const { GET } = await loadProxy(t, false);
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ ok: true }));
  const response = await GET(new Request('https://stoveside--app.expo.app/api/v1/recipes'));
  assert.equal(response.status, 503);
  assert.equal(fetch.mock.callCount(), 0);
});

test('an opted-in production preview can sign in on loopback only', async (t) => {
  const { GET, POST } = await loadProxy(t, false, undefined, true);
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url) === `${localApi}/api/v1/health`) throw new TypeError('Connection refused');
    assert.equal(url.origin, hostedApi);
    assert.equal(options.headers.get('origin'), 'https://stoveside--app.expo.app');
    return Response.json({}, { headers: { 'set-cookie': 'stoveside_session=new-session; Secure; HttpOnly' } });
  });

  const hosted = await GET(new Request('https://stoveside--app.expo.app/api/v1/recipes'));
  assert.equal(hosted.status, 503);
  assert.equal(fetch.mock.callCount(), 0);
  const login = (origin) => new Request(`${localhost}/api/v1/auth/login`, {
    method: 'POST', headers: { origin },
  });
  assert.equal((await POST(login('https://other.example'))).status, 403);
  const response = await POST(login(localhost));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('set-cookie'), 'stoveside_hosted_dev_session=new-session; Secure; HttpOnly');
  assert.equal(fetch.mock.callCount(), 2);
});

test('a read retries a dropped connection once without restarting its timeout', async (t) => {
  const { GET } = await loadProxy(t, false, hostedApi);
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ ok: true }));
  fetch.mock.mockImplementationOnce(async () => { throw new TypeError('Connection lost'); });

  const response = await GET(new Request('https://stoveside--app.expo.app/api/v1/health'));
  assert.equal(response.status, 200);
  assert.equal(fetch.mock.callCount(), 2);
  assert.equal(fetch.mock.calls[1].arguments[1].signal, fetch.mock.calls[0].arguments[1].signal);
});

test('a read returns an error if both connection attempts fail', async (t) => {
  const { GET } = await loadProxy(t, false, hostedApi);
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Connection lost'); });

  const response = await GET(new Request('https://stoveside--app.expo.app/api/v1/health'));
  assert.equal(response.status, 503);
  assert.equal(fetch.mock.callCount(), 2);
});
