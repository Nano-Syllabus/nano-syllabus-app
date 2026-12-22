// What a game remembers between runs, in this browser: how far the best run got, the fastest clean run, and how many
// runs it took. It is what makes a fail say "2 more and that was your best" instead of only "You failed" (2026-12-22).
export type Rec = { far: number; time: number; runs: number; clean: number };
const KEY = 'ns-redpen-record';
const all = (): Record<string, Rec> => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
/** `id`: the topic's lesson id, or 'open' for the public game. */
export const recordOf = (id: string): Rec => all()[id] ?? { far: 0, time: 0, runs: 0, clean: 0 };
/** A run is over: `got` answers right; `ms` = its length when it was clean, else 0. Returns the record from BEFORE it. */
export function saveRun(id: string, got: number, ms: number): Rec {
  const was = recordOf(id);
  const now: Rec = { far: Math.max(was.far, got), time: ms ? (was.time ? Math.min(was.time, ms) : ms) : was.time, runs: was.runs + 1, clean: was.clean + (ms ? 1 : 0) };
  try { localStorage.setItem(KEY, JSON.stringify({ ...all(), [id]: now })); } catch { /* private mode */ }
  return was;
}
export const clock = (ms: number) => { const s = Math.max(1, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
