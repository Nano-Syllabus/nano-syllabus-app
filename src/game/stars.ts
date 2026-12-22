// Red Pen stars (2026-12-14, user: "how much scored like 80% … total 3 stars like Candy Crush").
// The percent is how much of the game was marked right before it ended; a run that ended early is kept at 89 at most
// (RedPen.tsx), so the third star is only for a clean run (2026-12-22). Stars: 40% → 1, 70% → 2, 90% → 3. A topic's BEST stars stay in this browser (localStorage) and show on its path.

const starsFor = (pct: number) => (pct >= 90 ? 3 : pct >= 70 ? 2 : pct >= 40 ? 1 : 0);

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
