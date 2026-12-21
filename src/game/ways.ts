// How a round is answered (2026-12-16, user: "the answer is not always should be option, be creative on how it gets
// answered"). Worked out from the lines a game file already has, so no game needs a remake:
// - number: type it on a keypad         - swap: two parts stand in each other's place, tap both
// - strike: cross out the exact part    - build: fill 1–2 missing words from word tiles
//   (2026-12-17, user: "ask only one word or max two words to fill"; a longer fix is chosen from a list instead)
// - out: cross out every wrong answer   - pick: the plain list, only now and then
import { shuffle, type RedPenQuestion } from './questions';

export type Way = 'number' | 'swap' | 'strike' | 'build' | 'out' | 'pick';

/** The right line as `pre [good] tail post`, where [good] is what the wrong line got wrong. */
export type Gap = { pre: string; good: string[]; post: string; words: string[]; bad: [number, number]; swap: [number, number] | null };
/** The most words a learner is asked to fill in. */
export const MAX_FILL = 2;

export type Tile = { text: string; at: number }; // at: its place in the answer; -1 = belongs nowhere

const END = /[.,;:]+$/;
const core = (w: string) => w.replace(END, '');
const split = (t: string) => t.trim().split(/\s+/).filter(Boolean);
const NUM = /^[+\-−]?\d+(\.\d+)?$/;
export const toNumber = (t: string) => Number(t.replace('−', '-'));

/** Everything that depends on what the line said and what it should say. `was` = '' when nothing was written. */
export function gapOf(was: string, right: string): Gap {
  const a = split(was), b = split(right);
  let s = 0;
  while (s < a.length && s < b.length && a[s] === b[s]) s++;
  let e = 0;
  while (e < a.length - s && e < b.length - s && core(a[a.length - 1 - e]) === core(b[b.length - 1 - e])) e++;
  const good = b.slice(s, b.length - e);
  // a full stop after the last word is not part of the answer
  let tail = '';
  if (good.length) { const w = good[good.length - 1], c = core(w); if (c) { tail = w.slice(c.length); good[good.length - 1] = c; } }
  const off = a.length === b.length ? a.map((w, k) => (core(w) !== core(b[k]) ? k : -1)).filter((k) => k >= 0) : [];
  const swap = off.length === 2 && core(a[off[0]]) === core(b[off[1]]) && core(a[off[1]]) === core(b[off[0]]) ? [off[0], off[1]] as [number, number] : null;
  return { pre: b.slice(0, s).join(' '), good, post: tail + (e ? ` ${b.slice(b.length - e).join(' ')}` : ''), words: a, bad: [s, a.length - e], swap };
}

const chunk = (ws: string[], n: number) => { const out: string[] = []; for (let k = 0; k < ws.length; k += n) out.push(ws.slice(k, k + n).join(' ')); return out; };

/** The answer cut into at most 6 tiles, with up to 3 that belong to the mistakes. */
export function tilesOf(gap: Gap, right: string, others: string[]): { tiles: Tile[]; n: number } {
  const size = Math.ceil(gap.good.length / 6) || 1;
  const good = chunk(gap.good, size);
  const seen = new Set(good.map((t) => t.toLowerCase()));
  const extra: string[] = [];
  for (const o of others) {
    for (const t of chunk(gapOf(right, o).good, size)) {
      if (seen.has(t.toLowerCase())) continue;
      seen.add(t.toLowerCase());
      extra.push(t);
    }
  }
  const tiles = [...good.map((text, at) => ({ text, at })), ...shuffle(extra).slice(0, 3).map((text) => ({ text, at: -1 }))];
  return { tiles: shuffle(tiles), n: good.length };
}

/** What the corrected thing said before: the wrong line, or the words in the wrong box of a flowchart. */
export function wasOf(q: RedPenQuestion): string {
  if (q.kind === 'choice') return '';
  if (q.kind === 'tap') return q.figure?.type === 'flow' ? q.figure.nodes[q.wrong]?.text ?? '' : '';
  return q.lines[q.wrong] ?? '';
}
export const rightOf = (q: RedPenQuestion) => (q.kind === 'choice' ? q.options?.[0] : q.fix[0]) ?? '';
export const othersOf = (q: RedPenQuestion) => (q.kind === 'choice' ? q.options ?? [] : q.fix).slice(1);

/** A question that points at its list, or asks for one of them ("Which of these…") can't be answered without the list. */
const NEEDS_LIST = /\b(which|these|following|below|choose|select|not|except)\b/i;

/** The ways this round can be answered, the liveliest first. */
export function waysOf(q: RedPenQuestion): Way[] {
  const kind = q.kind ?? 'spot';
  if (kind === 'order' || (kind === 'tap' && !q.fix.length)) return ['pick'];
  const right = rightOf(q), gap = gapOf(wasOf(q), right), others = othersOf(q);
  const ways: Way[] = [];
  const free = kind !== 'choice' || !NEEDS_LIST.test(q.q);
  const unit = split(gap.post).length;
  if (kind === 'choice') {
    const [first, ...rest] = split(right);
    if (free && NUM.test(core(first ?? '')) && rest.length <= 1) ways.push('number');
    if (free && !q.code && gap.good.length >= 1 && gap.good.length <= MAX_FILL && !/,/.test(right)) ways.push('build');
    // what can be written is written; a list is only for a question that needs one
    if (ways.length) return ways;
    return others.length >= 2 ? ['out', 'pick'] : ['pick'];
  }
  if (gap.good.length === 1 && NUM.test(gap.good[0]) && (gap.pre || unit)) ways.push('number');
  if (kind === 'spot') {
    if (gap.swap) ways.push('swap');
    const n = gap.bad[1] - gap.bad[0];
    // a bare result ("limit = 1") would give itself away
    const result = gap.words[gap.bad[0] - 1] === '=' && gap.words.length - gap.bad[1] <= 1;
    if (!gap.swap && !result && n >= 1 && n <= 2 && gap.words.length >= n + 3) ways.push('strike');
  }
  const { tiles, n } = tilesOf(gap, right, [...others, ...(wasOf(q) ? [wasOf(q)] : [])]);
  if (n >= 1 && gap.good.length <= MAX_FILL && tiles.length >= Math.max(3, n + 1)) ways.push('build');
  return [...ways, 'pick'];
}

/** One way for each round of a game, so the same one rarely comes twice in a row. */
export function planWays(round: RedPenQuestion[]): Way[] {
  const used: Record<Way, number> = { number: 0, swap: 0, strike: 0, build: 0, out: 0, pick: 2 };
  let before: Way | null = null;
  return round.map((q) => {
    // only a choice round is answered in a way; spot and tap rounds have no fix step since 2026-12-21
    if (q.kind !== 'choice') { before = null; return 'pick'; }
    const cost = (w: Way) => used[w] + (w === before ? 0.5 : 0);
    const way = waysOf(q).reduce((a, b) => (cost(b) < cost(a) ? b : a));
    used[way]++;
    before = way;
    return way;
  });
}

/** Splits a choice answer "44 g" into the number to type and its unit. */
export function numberOf(q: RedPenQuestion, gap: Gap): { value: string; pre: string; post: string } {
  if (q.kind !== 'choice') return { value: gap.good[0] ?? '', pre: gap.pre, post: gap.post };
  const [first = '', ...rest] = split(rightOf(q));
  return { value: core(first), pre: '', post: rest.length ? ` ${rest.join(' ')}` : '' };
}
