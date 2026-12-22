// Security headers for every page the Worker sends. The Go server sends the same set for the pages it serves
// itself (nano-syllabus-server internal/httpapi/security.go): change them together.
import { LANDING_SCRIPTS } from '../landing/LiveLanding';
import { SPECULATION, THEME_INIT } from '../lib/theme-init';

/** The only inline scripts allowed to run, by their hash: our own constants, never read back from a rendered page. */
const INLINE = [THEME_INIT, SPECULATION, ...LANDING_SCRIPTS];
let hashes: Promise<string> | undefined;
const inlineHashes = () =>
  (hashes ??= Promise.all(
    INLINE.map(async (s) => {
      const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
      return `'sha256-${btoa(String.fromCharCode(...new Uint8Array(d)))}'`;
    }),
  ).then((h) => h.join(' ')));

export async function secure(headers: Headers, path: string) {
  // Red Pen plays inside our own landing page's phone frame; nothing else may be framed, even by us.
  const framed = path === '/games/red-pen';
  headers.set(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      // The landing's prefetch rules, and Cloudflare's visitor counter when it is switched on.
      `script-src 'self' ${await inlineHashes()} 'inline-speculation-rules' https://static.cloudflareinsights.com`,
      "style-src 'self' 'unsafe-inline'", // style="" attributes
      "img-src 'self' data: blob: https:",
      "media-src 'self' blob: https:",
      "font-src 'self' data:",
      "connect-src 'self' https://cloudflareinsights.com",
      "frame-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      `frame-ancestors ${framed ? "'self'" : "'none'"}`,
    ].join('; '),
  );
  headers.set('X-Frame-Options', framed ? 'SAMEORIGIN' : 'DENY');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Strict-Transport-Security', 'max-age=31536000');
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()');
}
