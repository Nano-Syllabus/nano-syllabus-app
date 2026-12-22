// The demo lesson's clock: what is said when (voice.json, made by scripts/demo-voice.mjs) and where the lesson waits
// for the viewer. Scenes ask for the moment of a word, so a new narration moves every drawing with it.
import script from './script.json';
import voice from './voice.json';

export type StopId = 'guess' | 'equal' | 'game' | 'check';
export type Line = { id: string; from: number; to: number; at: number[]; words: string[]; stop?: StopId };
export type Chapter = { id: string; title: string; from: number; to: number; lines: Line[] };

export const SRC = voice.src;
export const TOTAL = voice.total;

export const CHAPTERS: Chapter[] = script.chapters.map((c, i) => ({
  id: c.id,
  title: c.title,
  from: i ? voice.chapters[i].from : 0,
  to: voice.chapters[i].to,
  lines: c.lines.map((l, k) => ({
    id: l.id,
    from: voice.chapters[i].lines[k].from,
    to: voice.chapters[i].lines[k].to,
    at: voice.chapters[i].lines[k].words,
    words: l.say.split(/\s+/),
    stop: (l as { stop?: StopId }).stop,
  })),
}));
export const LINES = CHAPTERS.flatMap((c) => c.lines);
/** Where the lesson waits: just after the line that asks. */
export const STOPS = LINES.flatMap((l) => (l.stop ? [{ id: l.stop, at: l.to + 0.2 }] : []));

const byId = new Map(LINES.map((l) => [l.id, l]));
export const line = (id: string): Line => {
  const l = byId.get(id);
  if (!l) throw new Error(`demo: no line ${id}`);
  return l;
};
const bare = (w: string) => w.toLowerCase().replace(/[^a-z0-9]/g, '');
/** When a word of a line is said (the nth time it appears in the line). */
export function cue(id: string, word: string, nth = 1): number {
  const l = line(id);
  let n = 0;
  for (let i = 0; i < l.words.length; i++) if (bare(l.words[i]) === word && ++n === nth) return l.at[i];
  throw new Error(`demo: line ${id} has no "${word}" ×${nth}`);
}

/** Captions as they should be read: the voice says "sine theta", the page writes "sin θ". */
const WRITTEN: Record<string, string> = { theta: 'θ', sine: 'sin' };
export const written = (w: string) => w.replace(/^[a-z]+/i, (x) => WRITTEN[x] ?? x);

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
/** 0 → 1, eased, from `at` over `len` seconds. */
export const go = (t: number, at: number, len = 0.5) => ease(clamp((t - at) / len));
/** 0 → 1 at a constant rate from a to b. */
export const run = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/* The kick: 20 m/s, g = 10 m/s², no air. */
export const U = 20;
export const GRAV = 10;
const rad = (deg: number) => (deg * Math.PI) / 180;
export const side = (deg: number) => U * Math.cos(rad(deg));
export const up = (deg: number) => U * Math.sin(rad(deg));
export const flight = (deg: number) => (2 * up(deg)) / GRAV;
export const range = (deg: number) => side(deg) * flight(deg);
export const spot = (deg: number, s: number): [number, number] => [side(deg) * s, Math.max(0, up(deg) * s - (GRAV / 2) * s * s)];
