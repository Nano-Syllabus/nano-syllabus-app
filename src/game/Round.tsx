// One round of Red Pen. The player is the examiner: the whole answer is on the page, the pen goes down it, and each line
// gets ✓ or ✗ (buttons, or ← →). Nothing is typed, dragged or picked from a list (2026-12-25, user: "right wrong click
// type of questions can only work"); marking.ts turns every kind of question into lines to mark.
// Any wrong call fails the whole game (RedPen.tsx: "You failed"), so a review only follows a round that went right.
// Rhythm (2026-12-22, user: "dopamine and intensity … without too much graphic and distraction"):
// - a tick lands at once; a call that decides the round hangs in silence for HOLD ms first, the same whether it is right
//   or wrong, so the silence gives nothing away;
// - a round that went right moves on by itself, after the time its explanation takes to read. "Keep this open" stops that.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { FigureView } from './figure';
import type { Marking } from './marking';
import { PenCross, PenRing, PenTick } from './pen';
import { sfx } from './sound';

/** found = the wrong line caught, with no good line crossed out. */
export type Outcome = { found: boolean; fixed: boolean };
/** A wrong call, told back on the "You failed" screen so the fail teaches something. `at`: the line marked. */
export type Miss = { did: string; at: number };

const PTS = { line: 10, caught: 50 };
const HOLD = 480, HOLD_LAST = 850; // ms of silence before the verdict; longer on the last answer
/** ms a round that went right stays before the next one comes: the time its explanation takes to read. */
const beatOf = (why: string) => Math.min(7500, 1500 + why.split(/\s+/).length * 210);
const DOUBLE = 170; // ms: a double tap never marks the next line too

export function Round({ q, last, cleared, onCall, onOutcome, onNext }: {
  q: Marking;
  last: boolean;
  /** With this outcome, the model question this round belongs to is cleared: its name ("Question 2"), else null. */
  cleared: (o: Outcome) => string | null;
  onCall: (good: boolean, points: number, miss?: Miss) => void;
  onOutcome: (o: Outcome) => void;
  onNext: () => void;
}) {
  const [cur, setCur] = useState(0); // the line being marked
  const [late, setLate] = useState<number[]>([]); // lines crossed out after the wrong one (they may carry it on)
  const [slip, setSlip] = useState(-1); // a good line crossed out
  const [caught, setCaught] = useState(false);
  const [end, setEnd] = useState<Outcome | null>(null);
  const [held, setHeld] = useState<boolean | null>(null); // a deciding call is made (✓ true, ✗ false), its verdict not in yet
  const [stay, setStay] = useState(false); // "Keep this open": no moving on by itself
  const beat = beatOf(q.why);
  const timer = useRef(0);
  const lastAt = useRef(0);
  const sheet = useRef<HTMLElement>(null);
  const tray = useRef<HTMLDivElement>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const mark = (right: boolean) => {
    if (end || held != null || performance.now() - lastAt.current < DOUBLE) return;
    lastAt.current = performance.now();
    if (right && !q.single) { land(true); return; }
    setHeld(right);
    sfx('hold');
    timer.current = window.setTimeout(() => { setHeld(null); land(right); }, last ? HOLD_LAST : HOLD);
  };
  const land = (right: boolean) => {
    const bad = cur === q.wrong;
    const ok = right !== bad;
    let got = caught;
    if (q.single || bad) {
      got = ok;
      setCaught(ok);
      if (!ok && !bad) setSlip(cur);
      if (ok) onCall(true, PTS.caught); else onCall(false, 0, { did: bad ? 'You ticked a wrong answer as right' : 'You crossed out the right answer', at: cur });
    } else if (right) onCall(true, PTS.line);
    // a line after the mistake may carry it on, and the game file doesn't say: crossing it out costs nothing
    else if (cur > q.wrong) { setLate((s) => [...s, cur]); sfx('tap'); }
    else { setSlip(cur); onCall(false, 0, { did: 'You crossed out a line that was right', at: cur }); }
    // every line is marked, caught or not; the round ends after the last one, and the right line is written under the wrong one
    setCur(cur + 1);
    if (cur + 1 >= q.lines.length) { const o = { found: got, fixed: got }; setEnd(o); onOutcome(o); }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (end) { if (e.key === 'Enter' && !(e.target as HTMLElement | null)?.closest?.('button, a')) { e.preventDefault(); onNext(); } return; }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); mark(e.key === 'ArrowRight'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // ---- what is being marked stays in view above the tray ----
  useLayoutEffect(() => {
    const el = sheet.current?.querySelector<HTMLElement>('[data-now]');
    if (!el) return;
    el.style.scrollMarginBottom = `${(tray.current?.offsetHeight ?? 0) + 28}px`;
    el.style.scrollMarginTop = '16px';
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [cur, end]);

  const good = !!end?.found;
  // ---- right: the next one comes by itself, so nothing breaks the run ----
  const go = useRef(onNext);
  go.current = onNext;
  useEffect(() => {
    if (!good || stay) return;
    const t = window.setTimeout(() => go.current(), beat);
    return () => clearTimeout(t);
  }, [good, stay, beat]);
  const won = end ? cleared(end) : null;
  const figure = q.figure ? (
    <FigureView fig={q.figure} areas={q.marked != null ? q.areas : undefined}
      tap={q.marked != null ? { pick: q.marked, wrong: q.answer!, reveal: !!end } : undefined} />
  ) : null;

  return (
    <>
      <article data-held={held != null ? '' : undefined} className={`rp-sheet${q.code ? ' is-code' : ''}${q.marked != null && !q.put ? ' is-right-part' : ''}${good ? ' is-won' : ''}`} ref={sheet}>
        <p className="rp-job">{q.job}</p>
        <header className="rp-sheet-head">
          <span className="rp-skill">{q.skill ?? q.head ?? q.subject}</span>
          {q.marks && !end ? <span className="rp-marks">{q.marks} mark{q.marks === 1 ? '' : 's'}</span> : null}
        </header>
        <h1 className="rp-q">{q.q}</h1>
        {figure}
        <ol className={`rp-lines${q.single ? ' is-single' : ''}`}>
          {q.lines.map((text, k) => {
            const bad = k === q.wrong, after = q.wrong >= 0 && k > q.wrong;
            const now = k === cur && !end;
            const state = k < cur ? (bad ? 'is-bad' : end && after ? 'is-marked is-after' : 'is-marked') : now ? 'is-now' : 'is-next';
            // a tick after the mistake means "no new mistake", never "this is the answer": say so at the end
            const note = end && after ? (k === q.lines.length - 1 ? `${k === q.wrong + 1 ? 'This line' : 'These lines'} may change once the mistake is fixed` : null)
              : slip === k ? (q.single ? 'This was right' : 'This line was right') : late.includes(k) ? 'No new mistake here' : null;
            const lean = now && held != null ? (held ? ' is-lean-v' : ' is-lean-x') : '';
            return (
              <li key={k} className={`rp-line ${state}${slip === k ? ' is-slip' : ''}${lean}`} data-now={!(end && q.put) && k === (end ? Math.max(0, q.wrong) : cur) ? '' : undefined} aria-current={now ? 'step' : undefined}>
                <span className="rp-margin" aria-hidden="true">
                  {state.startsWith('is-marked') ? <PenTick /> : bad && k < cur ? (caught ? <span className="rp-caught">Caught</span> : <PenCross />) : lean ? (held ? <PenTick /> : <PenCross />) : null}
                </span>
                <div className="rp-text">
                  <span className="rp-ink" style={inset(text)}>{text.trimStart()}{bad && k < cur ? <PenRing /> : null}</span>
                  {note ? <small className="rp-aside">{note}</small> : null}
                  {bad && k < cur && !caught && !end ? <small className="rp-aside">{q.single ? 'This is wrong' : 'This is the wrong line'}</small> : null}
                  {bad && end && q.fix[0] ? <span className="rp-fixed" style={inset(q.fix[0])}>{q.fix[0].trimStart()}</span> : null}
                </div>
              </li>
            );
          })}
        </ol>
        {end && q.put ? <p className="rp-fixed is-alone" data-now=""><PenTick /><span>{q.put}</span></p> : null}
      </article>

      <div className={`rp-tray${end ? ` is-review ${good ? 'is-good' : 'is-bad'}` : ''}`} ref={tray}>
        {end ? (
          <>
            <div className="rp-verdict" aria-live="polite">
              <span className="rp-verdict-ico">{good ? <PenTick /> : <PenCross />}</span>
              <div>
                <b>{!good ? 'This one got away' : q.wrong < 0 ? 'Right' : 'Caught it'}</b>
                <p>{q.why}</p>
                {good && !stay ? <button type="button" className="rp-stay" onClick={() => setStay(true)}>Keep this open</button> : null}
                {won ? <span className="rp-won">{won} cleared</span> : null}
              </div>
            </div>
            <button type="button" className={`rp-cta${good && !stay ? ' is-soon' : ''}`} style={{ '--beat': `${beat}ms` } as CSSProperties} onClick={onNext}>{last ? 'Finish' : 'Next'}</button>
          </>
        ) : (
          <>
            <p className="rp-ask" aria-live="polite">{held != null ? <b>…</b> : q.single ? <b>Right or wrong?</b> : cur === 0 ? <><b>One goes wrong.</b> Is this one right?</> : cur === q.wrong + 1 ? <><b>{caught ? 'Caught it.' : 'That was the wrong one.'}</b> Does the rest hold up?</> : cur > q.wrong ? <b>Does this one hold up too?</b> : <b>Is this one right?</b>}</p>
            <div className="rp-calls">
              <button type="button" className={`rp-call is-x${held === false ? ' is-down' : ''}`} disabled={held != null} onClick={() => mark(false)}><PenCross /><span>Wrong</span><kbd>←</kbd></button>
              <button type="button" className={`rp-call is-v${held ? ' is-down' : ''}`} disabled={held != null} onClick={() => mark(true)}><PenTick /><span>Right</span><kbd>→</kbd></button>
            </div>
          </>
        )}
      </div>
    </>
  );
}

/** Program code keeps its indentation as a margin, so a wrapped line and the pen's loop start at the text. */
const inset = (t: string): CSSProperties | undefined => { const n = t.length - t.trimStart().length; return n ? { marginLeft: `${n}ch` } : undefined; };
