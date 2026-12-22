export const APP_START = '/app/topics';

/** ?next= after signing in: a path on this site, nothing else. Browsers read "\" as "/" and drop tabs and newlines
 *  inside an address, so "/\evil.com" and "/<tab>/evil.com" would leave the site: those are refused too. */
export function safeNext(next: string | null): string {
  // eslint-disable-next-line no-control-regex
  if (!next || !/^\/(?![/\\])/.test(next) || /[\\\u0000-\u001f]/.test(next)) return APP_START;
  return next;
}
