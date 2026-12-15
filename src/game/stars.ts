// Red Pen stars (2026-12-14, user: "how much scored like 80% … total 3 stars like Candy Crush").
// A round is worth 1: the wrong line caught = ½, the right fix picked = ½. The percent is the play's share of that;
// stars: 40% → 1, 70% → 2, 90% → 3. A topic's BEST stars stay in this browser (localStorage) and show on its path.
export type Played = { found: boolean; fixed: boolean };

export const percentOf = (rs: Played[]) => (rs.length ? Math.round((100 * rs.reduce((s, r) => s + (r.found ? 0.5 : 0) + (r.fixed ? 0.5 : 0), 0)) / rs.length) : 0);
export const starsFor = (pct: number) => (pct >= 90 ? 3 : pct >= 70 ? 2 : pct >= 40 ? 1 : 0);
export const STAR_AT = [40, 70, 90];

const KEY = 'ns-redpen-stars';
type Best = { stars: number; pct: number };
const readAll = (): Record<string, Best> => {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
};
export const bestStars = (lessonId: number | string): Best | null => readAll()[String(lessonId)] ?? null;
/** Keeps the better play; returns the best so far. */
export function saveStars(lessonId: number | string, pct: number): Best {
  const all = readAll();
  const was = all[String(lessonId)];
  const now = { stars: starsFor(pct), pct };
  const best = was && was.pct >= pct ? was : now;
  all[String(lessonId)] = best;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private mode */ }
  return best;
}
