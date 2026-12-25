// Every round is answered with ✓ or ✗ and nothing else (2026-12-25, user: "dragging dropping currently not working …
// right wrong click type of questions can only work"). Game files still hold choices, steps to order and figures to tap;
// each is turned into something to mark here, when it is played, so no live game needs a remake:
// - spot:   a worked answer; one line is wrong.
// - choice: one of its answers is put forward: is it right?
// - order:  the steps with one out of place.
// - tap:    one part of the picture is marked: is it the one asked for (or, when something is wrong in it, the wrong one)?
import { shuffle, type RedPenQuestion } from './questions';

export type Marking = RedPenQuestion & {
  /** The biggest words on the sheet: what to do. */
  job: string;
  /** One call decides it (a line that is the whole round). Then `wrong` = -1 when the line is right. */
  single?: boolean;
  /** The part of the figure put forward, and the one that is right (the figure shows both at the end). */
  marked?: number;
  answer?: number;
  /** What the wrong part of the figure should say, shown at the end. */
  put?: string;
};

/** An answer that talks about the other answers means nothing alone. */
const ABOUT_OTHERS = /\b(all|none|both|any|neither|either) of (the|these|them)\b|\b(all|none) (the )?above\b|\babove\b|\b(both|only|neither) \(?[a-e]\)?\b/i;
const pick = <T,>(xs: T[]): T | undefined => xs[Math.floor(Math.random() * xs.length)];
const coin = () => Math.random() < 0.5;

/** The round to play, or null when it can't be marked. A round made already comes back as it is. */
export function toMarking(q: RedPenQuestion | Marking): Marking | null {
  if ('job' in q) return q;
  const kind = q.kind ?? 'spot';
  if (kind === 'spot') return { ...q, job: 'Find the line that is wrong' };
  if (kind === 'choice') {
    const [right, ...rest] = q.options ?? [];
    const others = rest.filter((t) => !ABOUT_OTHERS.test(t));
    if (!right || ABOUT_OTHERS.test(right)) return null;
    const shown = coin() ? right : pick(others) ?? right;
    return { ...q, job: 'Is this answer right?', single: true, lines: [shown], wrong: shown === right ? -1 : 0, fix: [right] };
  }
  if (kind === 'order') {
    const steps = q.steps ?? [];
    if (steps.length < 3) return null;
    const a = Math.floor(Math.random() * (steps.length - 1));
    const b = Math.min(steps.length - 1, a + 1 + Math.floor(Math.random() * 2));
    const lines = steps.slice();
    [lines[a], lines[b]] = [lines[b], lines[a]];
    if (lines[a] === steps[a]) return null; // the same step twice
    return { ...q, job: 'Find the step out of place', lines, wrong: a, fix: [steps[a]] };
  }
  const fig = q.figure;
  const n = fig?.type === 'flow' ? fig.nodes.length : q.areas?.length ?? 0;
  if (n < 2) return null;
  const marked = coin() ? q.wrong : pick(Array.from({ length: n }, (_, k) => k).filter((k) => k !== q.wrong))!;
  const part = fig?.type === 'flow' ? 'box' : 'part';
  const wrongOne = q.fix.length > 0;
  return {
    ...q, q: q.q.replace(/\bTap( on)?\b/, 'Find').replace(/\btap( on)?\b/, 'find'), job: wrongOne ? `Is the wrong ${part} marked?` : `Is the right ${part} marked?`,
    single: true, lines: [wrongOne ? `The marked ${part} is the wrong one.` : `The marked ${part} is the one asked for.`], fix: [], put: q.fix[0], wrong: marked === q.wrong ? -1 : 0, marked, answer: q.wrong,
  };
}

export const toMarkings = (qs: RedPenQuestion[]) => qs.flatMap((q) => toMarking(q) ?? []);

/** A public round: `n` questions in random order. */
export const someMarkings = (qs: RedPenQuestion[], n: number) => toMarkings(shuffle(qs.slice()).slice(0, n));
