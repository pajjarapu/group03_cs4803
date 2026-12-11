const maxBody = 3 * 1024 * 1024;
const redirectStatuses = new Set([301, 302, 303, 307, 308]);

async function proxy(request: Request) {
  const target = process.env.STOVESIDE_API_ORIGIN ?? (__DEV__ ? 'http://127.0.0.1:3000' : undefined);
  if (!target) return unavailable();

  try {
    const incoming = new URL(request.url);
    const upstream = new URL(target);
    upstream.pathname = incoming.pathname;
    upstream.search = incoming.search;
    const headers = new Headers();
    for (const name of ['accept', 'content-type', 'cookie', 'origin']) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    let body: ArrayBuffer | undefined;
    if (request.method === 'POST') {
      if (Number(request.headers.get('content-length')) > maxBody) return tooLarge();
      body = await request.arrayBuffer();
      if (body.byteLength > maxBody) return tooLarge();
    }
    const response = await fetch(upstream, {
      method: request.method, headers, body, signal: AbortSignal.timeout(15_000), redirect: 'manual',
    });
    // Reject redirects before forwarding any response headers to the browser.
    if (redirectStatuses.has(response.status)) return unavailable();
    const forwarded = new Headers({ 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    for (const name of ['content-type', 'set-cookie']) {
      const value = response.headers.get(name);
      if (value) forwarded.set(name, value);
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
