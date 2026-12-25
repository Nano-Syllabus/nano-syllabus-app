// Runs on the Worker for every request that reaches it.
//   1. Anything that is not a page goes to the Go server untouched (in production the routes already send it there).
//   2. A visitor with a session gets the app without server-rendered content, and nothing of theirs is cached.
//   3. Signed-out visitors share one cached copy of each public page, kept in the Cloudflare location near them.
import { defineMiddleware } from 'astro:middleware';
import { pageFromOrigin, toOrigin } from './server/origin';
import { secure } from './server/security';

const NOT_A_PAGE = /^\/(api|content|media|mcp|em)(\/|$)|^\/(sitemap\.xml|robots\.txt|lesson-frame\.html)$/;
const SHARED = /^\/($|courses(\/[^/]+)?$|programs\/[^/]+$|games$)/;

const FRESH = 60_000; // served as it is
const STALE = 10 * 60_000; // served at once while a new copy is made
const KEEP = 24 * 3600; // only used when the Go server cannot be reached
const AT = 'x-ns-rendered-at';

export const onRequest = defineMiddleware(async ({ request, url, locals, isPrerendered }, next) => {
  if (isPrerendered) return next();
  const path = url.pathname;
  if (NOT_A_PAGE.test(path)) return toOrigin(request);
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });

  const signedIn = /(?:^|;\s*)ns_session=[^;]/.test(request.headers.get('cookie') ?? '');
  // Only the Go server can tell a live session from an old cookie, and it decides where "/" leads.
  if (path === '/' && signedIn) return toOrigin(request);
  locals.signedIn = signedIn;

  const render = async () => {
    const res = await next();
    const headers = new Headers(res.headers);
    await secure(headers, path);
    headers.set('Cache-Control', signedIn ? 'private, no-cache' : 'no-cache');
    headers.set('Vary', 'Cookie');
    return new Response(res.body, { status: res.status, headers });
  };
  if (signedIn || request.method !== 'GET' || !SHARED.test(path) || import.meta.env.DEV) return render().catch(() => pageFromOrigin(request));

  // The build id keeps a page from pointing at a previous build's files; the query string (utm_… and the like)
  // never changes these pages, so it is left out.
  const cache = (caches as unknown as { default: Cache }).default;
  const key = new Request(`${url.origin}${path}?build=${__BUILD_ID__}`);
  const renew = async () => {
    const res = await render();
    if (res.status === 200) {
      const copy = res.clone();
      const headers = new Headers(copy.headers);
      headers.set('Cache-Control', `public, max-age=${KEEP}`);
      headers.delete('Vary');
      headers.set(AT, String(Date.now()));
      locals.cfContext.waitUntil(cache.put(key, new Response(copy.body, { headers })));
    }
    return res;
  };
  const send = (hit: Response) => {
    const headers = new Headers(hit.headers);
    headers.set('Cache-Control', 'no-cache');
    headers.set('Vary', 'Cookie');
    headers.delete(AT);
    return new Response(hit.body, { headers });
  };

  const hit = await cache.match(key);
  const age = hit ? Date.now() - Number(hit.headers.get(AT)) : Infinity;
  if (hit && age < FRESH) return send(hit);
  if (hit && age < STALE) {
    locals.cfContext.waitUntil(renew().then((r) => r.body?.cancel()).catch(() => {}));
    return send(hit);
  }
  try {
    const res = await renew();
    if (res.status < 500 || !hit) return res;
  } catch {
    if (!hit) return pageFromOrigin(request);
  }
  return send(hit);
});
