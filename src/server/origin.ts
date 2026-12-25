// The Go server on the VPS: accounts, payments, the catalogue and lesson files. The Worker reads the public
// catalogue from it (never with a visitor's cookie) and passes everything that is not a page straight to it.
import { env } from 'cloudflare:workers';
import type { Program } from '../data/curriculum';
import type { RuntimeConfig } from '../lib/config';
import type { CourseCard, CourseDetail } from '../lib/types';

const ORIGIN = env.ORIGIN.replace(/\/+$/, '');

/** null = the server says there is no such thing (404). Anything else that goes wrong throws. */
async function get<T>(path: string): Promise<T | null> {
  const ask = (ms: number) => fetch(ORIGIN + path, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(ms) });
  // It answers in well under a second or, now and then, not at all (2026-12-25): then a second request gets through.
  const res = await ask(2000).catch(() => ask(5000));
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return (await res.json()) as T;
}

let settings: { at: number; value: Partial<RuntimeConfig> } | undefined;
/** The site's public settings, kept five minutes. undefined = not reachable; the browser then asks for them itself. */
export async function siteConfig(): Promise<Partial<RuntimeConfig> | undefined> {
  if (settings && Date.now() - settings.at < 300_000) return settings.value;
  try {
    const value = await get<Partial<RuntimeConfig>>('/api/config');
    if (value) settings = { at: Date.now(), value };
  } catch {
    /* an older copy is better than none */
  }
  return settings?.value;
}

export const programs = async () => (await get<{ programs: Program[] }>('/api/programs')) ?? { programs: [] };
export const courses = async () => (await get<{ courses: CourseCard[] }>('/api/courses')) ?? { courses: [] };
export const course = (slug: string) => get<CourseDetail>(`/api/courses/${encodeURIComponent(slug)}`);
export const lesson = (id: number) => get<Record<string, unknown>>(`/api/lessons/${id}`);

/** A page that could not be made here, because the catalogue did not come: the Go server makes the same page itself.
 *  Never "not found": the page exists, and a search engine would drop it. */
export async function pageFromOrigin(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    return await fetch(new Request(ORIGIN + url.pathname + url.search, request), { redirect: 'manual', signal: AbortSignal.timeout(8000) });
  } catch {
    return new Response('Nano Syllabus is slow to answer right now. Please reload the page.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '5', 'Cache-Control': 'no-store' },
    });
  }
}

/** Hands the request to the Go server as it came, and its answer back untouched (redirects and cookies too). */
export function toOrigin(request: Request): Promise<Response> {
  const url = new URL(request.url);
  return fetch(new Request(ORIGIN + url.pathname + url.search, request), { redirect: 'manual' });
}
