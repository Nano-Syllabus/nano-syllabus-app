// A semester combo: every locked paid subject of a semester bought at once, the cheapest one free.
// The server works out what is charged (store/combo.go); this is for showing it on lists already loaded.

/** How many locked subjects a semester needs before it is sold together (the server's ComboMin). */
export const COMBO_MIN = 3;

/** What the combo costs and saves for these prices, or null when the semester has none. */
export function comboOf(prices: number[]): { price: number; save: number } | null {
  if (prices.length < COMBO_MIN) return null;
  const save = Math.min(...prices);
  return { price: prices.reduce((n, p) => n + p, 0) - save, save };
}

export const comboPath = (program: string, semester: number) => `semester/${encodeURIComponent(program)}/${semester}`;

/** GET /api/combos/:program/:semester */
export type Combo = {
  program: string;
  semester: number;
  name: string;
  courses: { slug: string; title: string; pricePaisa: number; free: boolean }[];
  fullPaisa: number;
  pricePaisa: number;
  offered: boolean;
};
