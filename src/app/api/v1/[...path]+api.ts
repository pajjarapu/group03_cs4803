const maxBody = 3 * 1024 * 1024;
const redirectStatuses = new Set([301, 302, 303, 307, 308]);
const localApiOrigin = 'http://127.0.0.1:3000';
const hostedApiOrigin = 'https://stoveside-api-production.up.railway.app';
const hostedAppOrigin = 'https://stoveside--app.expo.app';
const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
const sessionCookie = 'stoveside_session=';
const hostedDevSessionCookie = 'stoveside_hosted_dev_session=';

// Metro re-evaluates API routes, so keep the database choice on the local Expo process.
const expoProcess = globalThis as typeof globalThis & { stovesideDevApiOrigin?: Promise<string> };

async function chooseDevApiOrigin() {
  try {
    const response = await fetch(`${localApiOrigin}/api/v1/health`, {
      signal: AbortSignal.timeout(800), redirect: 'manual',
    });
    if (response.ok && (await response.json())?.ok === true) return localApiOrigin;
  } catch {
    // A stopped local server usually refuses the connection immediately.
  }
  return hostedApiOrigin;
}

async function proxy(request: Request) {
  try {
    const incoming = new URL(request.url);
    const localWeb = loopbackHosts.has(incoming.hostname)
      && (__DEV__ || process.env.STOVESIDE_LOCAL_PREVIEW === '1');
    let target = process.env.STOVESIDE_API_ORIGIN;
    if (target === undefined && (__DEV__ || localWeb)) {
      target = localWeb ? await (expoProcess.stovesideDevApiOrigin ??= chooseDevApiOrigin()) : localApiOrigin;
    }
    if (!target) return unavailable();

    const upstream = new URL(target);
    upstream.pathname = incoming.pathname;
    upstream.search = incoming.search;
    const hostedFromLocalWeb = localWeb && upstream.origin === hostedApiOrigin;
    const browserCookieName = hostedFromLocalWeb ? hostedDevSessionCookie : sessionCookie;
    const headers = new Headers();
    for (const name of ['accept', 'content-type', 'origin']) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    const cookie = request.headers.get('cookie')?.split(';').map((part) => part.trim())
      .find((part) => part.startsWith(browserCookieName));
    if (cookie) headers.set('cookie', sessionCookie + cookie.slice(browserCookieName.length));

    let body: ArrayBuffer | undefined;
    if (request.method === 'POST') {
      if (hostedFromLocalWeb) {
        // Check the browser's origin before forwarding the hosted app's origin to Railway.
        if (headers.get('origin') !== incoming.origin) {
          return Response.json({ error: 'This app origin is not allowed.' }, { status: 403 });
        }
        headers.set('origin', hostedAppOrigin);
      }
      if (Number(request.headers.get('content-length')) > maxBody) return tooLarge();
      body = await request.arrayBuffer();
      if (body.byteLength > maxBody) return tooLarge();
    }
    const startedAt = Date.now();
    const signal = AbortSignal.timeout(15_000);
    const forward = () => fetch(upstream, {
      method: request.method, headers, body, signal, redirect: 'manual',
    });
    const response = await forward().catch((error: unknown) => {
      if (__DEV__) {
        const cause = error instanceof Error ? error.cause : undefined;
        const code = cause && typeof cause === 'object' && 'code' in cause ? cause.code : undefined;
        console.warn('Stoveside upstream connection failed', {
          origin: upstream.origin,
          method: request.method,
          elapsedMs: Date.now() - startedAt,
          error: typeof code === 'string' ? code : error instanceof Error ? error.name : 'Unknown',
        });
      }
      if (request.method === 'GET' && !signal.aborted) return forward();
      throw error;
    });
    // Reject redirects before forwarding any response headers to the browser.
    if (redirectStatuses.has(response.status)) return unavailable();
    const forwarded = new Headers({ 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    const contentType = response.headers.get('content-type');
    if (contentType) forwarded.set('content-type', contentType);
    const setCookie = response.headers.get('set-cookie');
    if (setCookie && !hostedFromLocalWeb) forwarded.set('set-cookie', setCookie);
    if (hostedFromLocalWeb && setCookie?.startsWith(sessionCookie)) {
      forwarded.set('set-cookie', hostedDevSessionCookie + setCookie.slice(sessionCookie.length));
    }
    return new Response(response.body, { status: response.status, headers: forwarded });
  } catch {
    return unavailable();
  }
}

function unavailable() {
  return Response.json({ error: 'Could not reach Stoveside. Try again.' }, { status: 503 });
}

function tooLarge() {
  return Response.json({ error: 'Choose a smaller photo.' }, { status: 413 });
}

export const GET = proxy;
export const POST = proxy;
