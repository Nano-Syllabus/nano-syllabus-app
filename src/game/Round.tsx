// One round of Red Pen (2026-12-16 remake, user: "how it is played should be entirely removed … line by line thing, tick
// or cross"). The player is the examiner:
// - spot:   the answer opens one line at a time; each line gets ✓ or ✗. The wrong line is circled, then corrected.
// - choice: tap the right answer.   - tap: tap the part of the figure.   - order: tap the next step, again and again.
// Every tap counts at once; there is no select-then-confirm, and no clock: reading carefully is the skill.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent} from 'react';
import { FigureView } from './figure';
import { PenCross, PenRing, PenTick } from './pen';
import { shuffle, type RedPenQuestion } from './questions';
import { sfx } from './sound';

/** found = the wrong line caught with no good line crossed out (or the question answered); fixed = put right. */
export type Outcome = { found: boolean; fixed: boolean };
type Stage = 'mark' | 'fix' | 'review';

const PTS = { line: 10, step: 10, caught: 50, answer: 50, fix: 30 };
const SWIPE = 72; // px a line is dragged before letting go marks it
const DOUBLE = 170; // ms: a double tap never marks the next line too

export function Round({ q, last, cleared, onCall, onOutcome, onNext }: {
  q: RedPenQuestion;
  last: boolean;
  /** With this outcome, the model question this round belongs to is cleared: its name ("Question 2"), else null. */
  cleared: (o: Outcome) => string | null;
  onCall: (good: boolean, points: number) => void;
  onOutcome: (o: Outcome) => void;
  onNext: () => void;
}) {
  const kind = q.kind ?? 'spot';
  const [stage, setStage] = useState<Stage>('mark');
  const [cur, setCur] = useState(0); // spot: the line being marked
  const [slips, setSlips] = useState<number[]>([]); // good lines crossed out; order: steps tapped too early
  const [caught, setCaught] = useState(false);
  const [pick, setPick] = useState<number | null>(null); // tap: the part tapped
  const [chose, setChose] = useState<number | null>(null); // the fix / option tapped
  const [placed, setPlaced] = useState(0); // order: how many are in place
  const [nope, setNope] = useState<{ k: number; n: number } | null>(null); // order: shake this step
  const [end, setEnd] = useState<Outcome | null>(null);
  const lastAt = useRef(0);
  const sheet = useRef<HTMLElement>(null);
  const tray = useRef<HTMLDivElement>(null);

  const options = useMemo(() => shuffle((kind === 'choice' ? q.options ?? [] : q.fix).map((text, k) => ({ text, right: k === 0 }))), [q, kind]);
  const pool = useMemo(() => {
    const ks = (q.steps ?? []).map((_, k) => k);
    let s = shuffle(ks.slice());
    for (let n = 0; n < 8 && s.every((x, j) => x === j); n++) s = shuffle(ks.slice());
    return s;
  }, [q]);

  const finish = (o: Outcome) => { setEnd(o); setStage('review'); onOutcome(o); };
  const bad = () => { sfx('wrong'); try { navigator.vibrate?.(60); } catch { /* not supported */ } onCall(false, 0); };

  // ---- the moves ----
  const mark = useCallback((right: boolean) => {
    if (kind !== 'spot' || stage !== 'mark' || performance.now() - lastAt.current < DOUBLE) return;
    lastAt.current = performance.now();
    const isWrong = cur === q.wrong;
    if (!isWrong) {
      if (right) onCall(true, PTS.line); else { setSlips((s) => [...s, cur]); bad(); }
      setCur(cur + 1);
      return;
    }
    setCaught(!right);
    if (!right) onCall(true, PTS.caught); else bad();
    setStage('fix');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, stage, cur, q, onCall]);

  const tapPart = (k: number) => {
    if (stage !== 'mark') return;
    const ok = k === q.wrong;
    setPick(k); setCaught(ok);
    if (ok) onCall(true, PTS.caught); else bad();
    lastAt.current = performance.now();
    if (q.fix.length) setStage('fix'); else finish({ found: ok, fixed: ok });
  };

  const choose = (k: number) => {
    if (chose != null || !options[k] || performance.now() - lastAt.current < DOUBLE) return;
    const ok = options[k].right;
    setChose(k);
    if (ok) onCall(true, kind === 'choice' ? PTS.answer : PTS.fix); else bad();
    finish(kind === 'choice' ? { found: ok, fixed: ok } : { found: caught && !slips.length, fixed: ok });
  };

  const step = (k: number) => {
    if (stage !== 'mark' || k < placed) return;
    if (k !== placed) { setSlips((s) => [...s, placed]); setNope({ k, n: (nope?.n ?? 0) + 1 }); bad(); return; }
    // the last one is the only one left: it goes in by itself
    const n = placed + 1 >= pool.length - 1 ? pool.length : placed + 1;
    onCall(true, PTS.step);
    setPlaced(n); setNope(null);
    if (n === pool.length) { const ok = !slips.length; finish({ found: ok, fixed: ok }); }
  };
  const rest = pool.filter((k) => k >= placed);
  const order = [...pool.map((_, j) => j).slice(0, placed), ...rest];

  // ---- keyboard: ← wrong, → right, 1–4 / A–D options, Enter next ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const key = e.key.toLowerCase();
      if (stage === 'review') { if (key === 'enter' && !(e.target as HTMLElement | null)?.closest?.('button, a')) { e.preventDefault(); onNext(); } return; }
      const n = /^[1-9]$/.test(key) ? Number(key) - 1 : /^[a-e]$/.test(key) ? 'abcde'.indexOf(key) : -1;
      if (stage === 'fix' || kind === 'choice') { if (n >= 0 && n < options.length) { e.preventDefault(); choose(n); } return; }
      if (kind === 'spot' && (key === 'arrowright' || key === 'arrowleft')) { e.preventDefault(); mark(key === 'arrowright'); }
      if (kind === 'order' && n >= 0 && n < rest.length) { e.preventDefault(); step(rest[n]); }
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
  }, [cur, stage]);

  // ---- order: steps glide to their place ----
  const tops = useRef(new Map<number, number>());
  const list = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    const now = new Map<number, number>();
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    list.current?.querySelectorAll<HTMLElement>('li').forEach((li) => {
      const k = Number(li.dataset.k), was = tops.current.get(k);
      now.set(k, li.offsetTop);
      if (was != null && was !== li.offsetTop && !calm) li.animate([{ transform: `translateY(${was - li.offsetTop}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
    tops.current = now;
  }, [placed]);

  const good = !!end && end.found && end.fixed;
  const won = end ? cleared(end) : null;
  const head = !end ? '' : good ? (kind === 'spot' || (kind === 'tap' && q.fix.length) ? 'Caught and corrected' : kind === 'order' ? 'Perfect order' : 'Right')
    : kind === 'order' ? `The right order, after ${slips.length} slip${slips.length === 1 ? '' : 's'}` : kind === 'choice' || !q.fix.length ? 'Not this time'
    : end.fixed ? (caught ? 'Caught, after crossing out a good line' : 'It slipped past, but you fixed it') : caught ? 'Caught, but the fix was off' : 'This one got away';

  // what to do in the rounds that are not marked line by line; it stands right above the thing to tap
  const ask = stage !== 'mark' || kind === 'spot' ? null : kind === 'choice' ? 'Choose the right answer' : kind === 'tap' ? (q.fix.length ? 'Tap the part that is wrong' : 'Tap the right part') : placed === 0 ? 'Tap the first step' : 'What comes next?';
  const optionList = (
    <div className={`rp-opts${q.code ? ' is-code' : ''}`}>
      {options.map((o, k) => (
        <button key={k} type="button" disabled={chose != null} onClick={() => choose(k)}
          className={`rp-opt${chose == null ? '' : o.right ? ' is-right' : chose === k ? ' is-wrong' : ' is-off'}`}>
          <span className="rp-opt-k" aria-hidden="true">{chose == null ? 'ABCDE'[k] : o.right ? <PenTick /> : chose === k ? <PenCross /> : 'ABCDE'[k]}</span>
          <span>{o.text.trim()}</span>
        </button>
      ))}
    </div>
  );

  return (
    <>
      <article className={`rp-sheet${q.code ? ' is-code' : ''}${kind === 'tap' && !q.fix.length ? ' is-right-part' : ''}`} ref={sheet}>
        <header className="rp-sheet-head">
          {q.skill ? <span className="rp-skill">{q.skill}</span> : <span className="rp-skill">{q.head ?? q.subject}</span>}
          {q.marks && !end ? <span className="rp-marks">{q.marks} mark{q.marks === 1 ? '' : 's'}</span> : null}
        </header>
        <h1 className="rp-q">{q.q}</h1>
        {ask && kind === 'tap' ? <p className="rp-do">{ask}</p> : null}
        {q.figure ? (
          <FigureView fig={q.figure} areas={q.areas}
            tap={kind === 'tap' ? { pick, wrong: q.wrong, reveal: stage !== 'mark', onPick: stage === 'mark' ? tapPart : undefined } : undefined} />
        ) : null}

        {kind === 'spot' ? (
          <ol className="rp-lines">
            {q.lines.map((text, k) => {
              const over = stage !== 'mark';
              const state = over && k === q.wrong ? 'is-bad' : over && k > q.wrong ? (stage === 'review' ? 'is-after' : 'is-next') : k < cur ? 'is-marked' : k === cur ? 'is-now' : 'is-next';
              return (
                <Line key={k} state={state} onMark={mark} aside={slips.includes(k) ? 'This line was right' : null}
                  fixed={stage === 'review' && k === q.wrong ? q.fix[0] : null} slip={slips.includes(k)} missed={!caught}>
                  {text}
                </Line>
              );
            })}
          </ol>
        ) : null}
        {kind === 'tap' && stage === 'review' && q.fix.length ? <p className="rp-fixed is-alone" data-now><PenTick /><span>{q.fix[0]}</span></p> : null}
        {kind === 'choice' || kind === 'order' ? <p className="rp-do" aria-live="polite">{ask ?? (good ? 'Right' : kind === 'choice' ? 'The right answer is ticked' : 'The right order')}</p> : null}
        {kind === 'choice' ? optionList : null}
        {kind === 'order' ? (
          <ol className="rp-order" ref={list}>
            {order.map((k, j) => {
              const done = k < placed;
              return (
                <li key={k} data-k={k} className={done ? `is-in${slips.includes(k) ? ' is-slip' : ''}` : ''}>
                  <button type="button" disabled={done} onClick={() => step(k)}>
                    <span className="rp-n" aria-hidden="true">{done ? j + 1 : ''}</span>
                    <span className={nope?.k === k ? 'is-nope' : ''} key={nope?.k === k ? nope.n : 0}>{q.steps?.[k]}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        ) : null}
        {end ? <span className={`rp-stamp${good ? '' : ' is-miss'}`} aria-hidden="true">{good ? (kind === 'spot' ? 'Caught!' : 'Correct!') : 'Not quite'}</span> : null}
      </article>

      <div hidden={stage === 'mark' && kind !== 'spot'} className={`rp-tray is-${stage}${end ? (good ? ' is-good' : ' is-bad') : ''}`} ref={tray}>
        {stage === 'mark' && kind === 'spot' ? (
          <>
            <p className="rp-ask" aria-live="polite">{cur === 0 ? <><b>One line is wrong.</b> Is this one right?</> : <b>Is this line right?</b>}</p>
            <div className="rp-calls">
              <button type="button" className="rp-call is-x" onClick={() => mark(false)}><PenCross /><span>Wrong</span><kbd>←</kbd></button>
              <button type="button" className="rp-call is-v" onClick={() => mark(true)}><PenTick /><span>Right</span><kbd>→</kbd></button>
            </div>
          </>
        ) : null}
        {stage === 'fix' ? (
          <>
            <p className="rp-ask" aria-live="polite"><b>{caught ? 'Caught it.' : 'It was this one.'}</b> What should it say?</p>
            {optionList}
          </>
        ) : null}
        {end ? (
          <>
            <div className="rp-verdict" aria-live="polite">
              <span className="rp-verdict-ico">{good ? <PenTick /> : <PenCross />}</span>
              <div>
                <b>{head}</b>
                <p>{q.why}</p>
                {won ? <span className="rp-won">{won} cleared</span> : null}
              </div>
            </div>
            <button type="button" className="rp-cta" onClick={onNext}>{last ? 'See results' : 'Next'}</button>
          </>
        ) : null}
      </div>
    </>
  );
}

/** Program code keeps its indentation as a margin, so a wrapped line and the pen's loop start at the text. */
const inset = (t: string): CSSProperties | undefined => { const n = t.length - t.trimStart().length; return n ? { marginLeft: `${n}ch` } : undefined; };

/** One line of the answer. The one being marked can be swiped on a touch screen: right = ✓, left = ✗. */
function Line({ state, slip, missed, aside, fixed, onMark, children }: { state: string; slip: boolean; missed: boolean; aside: string | null; fixed: string | null; onMark: (right: boolean) => void; children: string }) {
  const [dx, setDx] = useState(0);
  const from = useRef<{ x: number; y: number; id: number } | null>(null);
  const now = state === 'is-now';
  const down = (e: PointerEvent<HTMLLIElement>) => {
    if (!now || e.pointerType === 'mouse') return;
    from.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => { if (from.current?.id === e.pointerId) setDx(Math.max(-130, Math.min(130, e.clientX - from.current.x))); };
  const up = () => {
    if (!from.current) return;
    from.current = null;
    if (now && Math.abs(dx) >= SWIPE) onMark(dx > 0);
    setDx(0);
  };
  const lean = now && dx !== 0;
  return (
    <li className={`rp-line ${state}${slip ? ' is-slip' : ''}${lean ? (dx > 0 ? ' is-lean-v' : ' is-lean-x') : ''}${Math.abs(dx) >= SWIPE ? ' is-armed' : ''}`}
      data-now={now || state === 'is-bad' ? '' : undefined} aria-current={now ? 'step' : undefined} aria-hidden={state === 'is-next' || undefined}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { from.current = null; setDx(0); }}>
      <span className="rp-margin" aria-hidden="true">
        {state === 'is-marked' ? <PenTick /> : state === 'is-bad' ? <PenCross /> : lean ? (dx > 0 ? <PenTick className="is-still" /> : <PenCross className="is-still" />) : null}
      </span>
      <div className="rp-text" style={lean ? { transform: `translateX(${dx * 0.55}px)` } as CSSProperties : undefined}>
        <span className="rp-ink" style={inset(children)}>{children.trimStart()}{state === 'is-bad' ? <PenRing /> : null}</span>
        {aside ? <small className="rp-aside">{aside}</small> : null}
        {state === 'is-bad' && missed && !fixed ? <small className="rp-aside">This is the wrong line</small> : null}
        {fixed ? <span className="rp-fixed" style={inset(fixed)}>{fixed.trimStart()}</span> : null}
      </div>
    </li>
  );
}
