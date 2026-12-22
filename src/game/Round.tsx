// One round of Red Pen (2026-12-16 remake, user: "how it is played should be entirely removed … line by line thing, tick
// or cross"). The player is the examiner:
// - spot:   the whole answer is on the page; the pen goes down it to the last line and each gets ✓ or ✗. The wrong line is
//           circled when the pen passes it; after the last line the round ends and the right line is written under it.
//           No fix step, in spot or tap rounds (2026-12-21 ticket: "remove correct-wrong answer part from the game").
// Any wrong call fails the whole game (RedPen.tsx: "You failed", back to the topic page), so a review only follows a
// round that went right.
// - choice: the same ways, or cross out every wrong answer.   - tap: tap the part of the figure.
// - order: tap the next step, again and again.
// No select-then-confirm, and no clock: reading carefully is the skill.
// Rhythm (2026-12-22, user: "revamp the flow … dopamine and intensity … without too much graphic and distraction"):
// - a tick lands at once; a call that can decide the round (a cross, the answer) hangs in silence for HOLD ms first,
//   the same whether it is right or wrong, so the silence gives nothing away;
// - a round that went right moves on by itself, after the time its explanation takes to read. "Keep this open" stops that.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { FigureView } from './figure';
import { PenCross, PenRing, PenTick } from './pen';
import { shuffle, type RedPenQuestion } from './questions';
import { sfx } from './sound';
import { gapOf, numberOf, othersOf, rightOf, tilesOf, toNumber, wasOf, type Way } from './ways';

/** found = the wrong line caught with no good line crossed out (or the question answered); fixed = put right. */
export type Outcome = { found: boolean; fixed: boolean };
/** A wrong call, told back on the "You failed" screen so the fail teaches something: what was done, what is right. */
/** `at`: the line marked (spot) or the part tapped (tap), so the screen can show the mistake where it was made. */
export type Miss = { did: string; yours?: string; at?: number };
type Stage = 'mark' | 'fix' | 'review';

const PTS = { line: 10, step: 10, caught: 50, answer: 50, fix: 30 };
const SWIPE = 72; // px a line is dragged before letting go marks it
const HOLD = 480, HOLD_LAST = 850; // ms of silence before the verdict; longer on the last answer
/** ms a round that went right stays before the next one comes: the time its explanation takes to read. */
const beatOf = (why: string) => Math.min(7500, 1500 + why.split(/\s+/).length * 210);
const DOUBLE = 170; // ms: a double tap never marks the next line too

export function Round({ q, way, last, cleared, onCall, onOutcome, onNext }: {
  q: RedPenQuestion;
  /** How the fix (or a choice round's answer) is given. */
  way: Way;
  last: boolean;
  /** With this outcome, the model question this round belongs to is cleared: its name ("Question 2"), else null. */
  cleared: (o: Outcome) => string | null;
  onCall: (good: boolean, points: number, miss?: Miss) => void;
  onOutcome: (o: Outcome) => void;
  onNext: () => void;
}) {
  const kind = q.kind ?? 'spot';
  const [stage, setStage] = useState<Stage>('mark');
  const [cur, setCur] = useState(0); // spot: the line being marked
  const [slips, setSlips] = useState<number[]>([]); // good lines crossed out; order: steps tapped too early
  const [late, setLate] = useState<number[]>([]); // spot: lines crossed out after the wrong one (they may carry it on)
  const [caught, setCaught] = useState(false);
  const [pick, setPick] = useState<number | null>(null); // tap: the part tapped
  const [chose, setChose] = useState<number | null>(null); // the fix / option tapped
  const [placed, setPlaced] = useState(0); // order: how many are in place
  const [nope, setNope] = useState<{ k: number; n: number } | null>(null); // order: shake this step
  const [end, setEnd] = useState<Outcome | null>(null);
  const [typed, setTyped] = useState(''); // number: what is on the keypad
  const [put, setPut] = useState<number[]>([]); // build: tiles written so far
  const [misses, setMisses] = useState(0); // build: tiles that don't come next
  const [words, setWords] = useState<number[]>([]); // swap / strike: words tapped in the wrong line
  const [outs, setOuts] = useState<number[]>([]); // out: answers crossed out
  const [held, setHeld] = useState(false); // a deciding call is made, its verdict not in yet
  const [stay, setStay] = useState(false); // "Keep this open": no moving on by itself
  const beat = beatOf(q.why);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  /** The silence before a verdict. Nothing else can be pressed in it, so what `then` closes over stays true. */
  const hold = (then: () => void) => {
    setHeld(true);
    sfx('hold');
    timer.current = window.setTimeout(() => { setHeld(false); then(); }, last ? HOLD_LAST : HOLD);
  };
  const lastAt = useRef(0);
  const sheet = useRef<HTMLElement>(null);
  const tray = useRef<HTMLDivElement>(null);

  const options = useMemo(() => shuffle((kind === 'choice' ? q.options ?? [] : q.fix).map((text, k) => ({ text, right: k === 0 }))), [q, kind]);
  const gap = useMemo(() => gapOf(wasOf(q), rightOf(q)), [q]);
  const { tiles, n: need } = useMemo(() => tilesOf(gap, rightOf(q), [...othersOf(q), ...(wasOf(q) ? [wasOf(q)] : [])]), [q, gap]);
  const num = useMemo(() => numberOf(q, gap), [q, gap]);
  const pool = useMemo(() => {
    const ks = (q.steps ?? []).map((_, k) => k);
    let s = shuffle(ks.slice());
    for (let n = 0; n < 8 && s.every((x, j) => x === j); n++) s = shuffle(ks.slice());
    return s;
  }, [q]);

  const finish = (o: Outcome) => { setEnd(o); setStage('review'); onOutcome(o); };
  const bad = (miss?: Miss) => onCall(false, 0, miss);
  const answerMiss = (yours?: string): Miss => ({ did: kind === 'choice' ? 'Your answer was not right' : 'Your correction was not right', yours });

  // ---- the moves ----
  const mark = (right: boolean) => {
    if (kind !== 'spot' || stage !== 'mark' || held || performance.now() - lastAt.current < DOUBLE) return;
    lastAt.current = performance.now();
    if (right) land(true); else hold(() => land(false));
  };
  const land = (right: boolean) => {
    if (cur === q.wrong) {
      setCaught(!right);
      if (!right) onCall(true, PTS.caught); else bad({ did: 'You ticked a wrong line as right', at: cur });
    } else if (right) onCall(true, PTS.line);
    // a line after the mistake may carry it on, and the game file doesn't say: crossing it out costs nothing
    else if (cur > q.wrong) { setLate((s) => [...s, cur]); sfx('tap'); }
    else { setSlips((s) => [...s, cur]); bad({ did: 'You crossed out a line that was right', at: cur }); }
    // every line is marked, caught or not. No fix step after the last one (2026-12-16, user: "omit this fix step"):
    // the round ends there and the review writes the corrected line under the wrong one.
    setCur(cur + 1);
    if (cur + 1 >= q.lines.length) {
      const got = cur === q.wrong ? !right : caught;
      finish({ found: got && !slips.length, fixed: got }); // the last line is never before the wrong one: slips are all in
    }
  };

  const tapPart = (k: number) => {
    if (stage !== 'mark' || held) return;
    setPick(k);
    hold(() => landPart(k));
  };
  const landPart = (k: number) => {
    const ok = k === q.wrong;
    setCaught(ok);
    const name = (j: number) => (q.figure?.type === 'flow' ? q.figure.nodes[j]?.text : `part ${j + 1}`);
    if (ok) onCall(true, PTS.caught); else bad({ did: q.fix.length ? 'You tapped a part that was right' : 'You tapped the wrong part', yours: q.figure?.type === 'flow' ? name(k) : undefined, at: k });
    lastAt.current = performance.now();
    // no fix step (2026-12-21 ticket: "remove correct-wrong answer part"): the right part tapped ends the round
    finish({ found: ok, fixed: ok });
  };

  /** The fix, or a choice round's answer, is given: right or not. `said` = a slip already made its sound. */
  const settle = (ok: boolean, said = false, yours?: string) => {
    if (ok) onCall(true, kind === 'choice' ? PTS.answer : PTS.fix); else if (!said) bad(answerMiss(yours));
    finish(kind === 'choice' ? { found: ok, fixed: ok } : { found: caught && !slips.length, fixed: ok });
  };
  const answering = !end && !held && (stage === 'fix' || kind === 'choice');
  const early = () => performance.now() - lastAt.current < DOUBLE;

  const choose = (k: number) => {
    if (!answering || chose != null || !options[k] || early()) return;
    if (way === 'out') {
      if (outs.includes(k)) return;
      if (options[k].right) { setChose(k); hold(() => bad({ did: 'You crossed out the right answer' })); return; }
      const now = [...outs, k];
      setOuts(now);
      // the last one standing is the answer
      if (now.length === options.length - 1) hold(() => { setChose(options.findIndex((o) => o.right)); settle(true); }); else sfx('mark', now.length);
      return;
    }
    setChose(k);
    hold(() => settle(options[k].right, false, options[k].text.trim()));
  };

  const place = (k: number) => {
    const t = tiles[k];
    if (!answering || !t || put.includes(k) || early()) return;
    // the same word twice: either tile does
    if (t.text !== tiles.find((x) => x.at === put.length)?.text) { setMisses(misses + 1); setNope({ k, n: (nope?.n ?? 0) + 1 }); bad(answerMiss(`${put.map((j) => tiles[j].text).join(' ')}${put.length ? ' ' : ''}${t.text} …`)); return; }
    const now = [...put, k];
    setPut(now); setNope(null);
    if (now.length < need) { sfx('mark', now.length); return; }
    const ok = misses <= (need >= 4 ? 1 : 0); // a long line forgives one slip
    settle(ok, true);
  };

  const type = (key: string) => {
    if (!answering || early()) return;
    sfx('tap');
    setTyped((t) => (key === 'back' ? t.slice(0, -1) : key === '−' ? (t.startsWith('−') ? t.slice(1) : `−${t}`) : t.replace('−', '').length >= 8 || (key === '.' && t.includes('.')) ? t : t + key));
  };
  const typedOk = /\d/.test(typed);
  const write = () => { if (answering && typedOk) hold(() => settle(toNumber(typed) === toNumber(num.value), false, `${num.pre ? `${num.pre} ` : ''}${typed}${num.post}`)); };

  const tapWord = (k: number) => {
    if (!answering || early()) return;
    if (way === 'strike') { setWords([k]); settle(k >= gap.bad[0] && k < gap.bad[1], false, `You crossed out “${gap.words[k]}”`); return; }
    if (words.includes(k)) { setWords([]); sfx('tap'); return; }
    const now = [...words, k];
    setWords(now);
    if (now.length < 2) { sfx('tap'); return; }
    settle(!!gap.swap && gap.swap.every((x) => now.includes(x)), false, `You swapped “${now.map((x) => gap.words[x]).join('” and “')}”`);
  };

  const step = (k: number) => {
    if (stage !== 'mark' || k < placed) return;
    if (k !== placed) { setSlips((s) => [...s, placed]); setNope({ k, n: (nope?.n ?? 0) + 1 }); bad({ did: `“${q.steps?.[k]}” does not come next` }); return; }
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
      if (answering && way === 'number') {
        const t = /^[0-9.]$/.test(key) ? key : key === '-' ? '−' : key === 'backspace' ? 'back' : null;
        if (t) { e.preventDefault(); type(t); } else if (key === 'enter') { e.preventDefault(); write(); }
        return;
      }
      if (answering && way === 'build') { if (/^[1-9]$/.test(key)) { e.preventDefault(); place(n); } return; }
      if (answering && (way === 'swap' || way === 'strike')) return;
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
  // ---- right: the next one comes by itself, so nothing breaks the run ----
  const go = useRef(onNext);
  go.current = onNext;
  useEffect(() => {
    if (!good || stay) return;
    const t = window.setTimeout(() => go.current(), beat);
    return () => clearTimeout(t);
  }, [good, stay, beat]);
  const won = end ? cleared(end) : null;
  const head = !end ? '' : good ? (kind === 'spot' || (kind === 'tap' && q.fix.length) ? 'Caught it' : kind === 'order' ? 'Perfect order' : 'Right')
    : kind === 'order' ? `The right order, after ${slips.length} slip${slips.length === 1 ? '' : 's'}` : kind === 'choice' || !q.fix.length ? 'Not this time'
    : end.fixed ? (caught ? 'Caught, after crossing out a good line' : 'It slipped past, but you fixed it') : caught ? 'Caught, but the fix was off' : 'This one got away';

  // The job of the round, the first and biggest thing on the sheet (2026-12-22, user: "since it's our game moat it should be on top")
  const job = kind === 'spot' ? 'Find the line that is wrong' : kind === 'order' ? 'Tap the steps in order' : kind === 'tap' ? (q.fix.length ? 'Tap the part that is wrong' : 'Tap the right part')
    : way === 'out' ? 'Cross out every wrong answer' : way === 'build' ? 'Write the answer with these words' : way === 'number' ? 'Write the answer' : 'Choose the right answer';
  const fixAsk = { number: 'What should the number be?', swap: 'Two parts are swapped. Tap both.', strike: 'Cross out the part that is wrong.', build: 'Write it correctly.', out: '', pick: 'What should it say?' }[way];
  const optionList = (
    <div className={`rp-opts${q.code ? ' is-code' : ''}`}>
      {options.map((o, k) => {
        const out = outs.includes(k);
        const mark = end ? (o.right ? 'v' : out || chose === k ? 'x' : '') : out ? 'x' : '';
        return (
          <button key={k} type="button" disabled={!!end || out} onClick={() => choose(k)}
            className={`rp-opt${out ? ' is-out' : ''}${!end ? (held && chose === k ? ' is-held' : '') : o.right ? ' is-right' : chose === k ? ' is-wrong' : ' is-off'}`}>
            <span className="rp-opt-k" aria-hidden="true">{mark === 'v' ? <PenTick /> : mark === 'x' ? <PenCross /> : 'ABCDE'[k]}</span>
            <span>{o.text.trim()}</span>
          </button>
        );
      })}
    </div>
  );
  // build / number: the corrected line, written as the player goes, and what it is written with
  const writing = way === 'build' ? (
    <span className="rp-writing" aria-live="polite">
      {gap.pre ? `${gap.pre} ` : ''}
      {Array.from({ length: need }, (_, j) => (
        <span key={j}>{j ? ' ' : ''}{j < put.length ? <b>{tiles[put[j]].text}</b> : <i className={j === put.length ? 'is-here' : ''} />}</span>
      ))}
      {gap.post}
    </span>
  ) : way === 'number' ? (
    <span className="rp-writing" aria-live="polite">{num.pre ? `${num.pre} ` : ''}<b className="rp-numbox">{typed}<u /></b>{num.post}</span>
  ) : null;
  const pad = way === 'build' ? (
    <div className={`rp-tiles${q.code ? ' is-code' : ''}`}>
      {tiles.map((t, k) => (
        <button key={nope?.k === k ? `${k}-${nope.n}` : k} type="button" disabled={put.includes(k)} onClick={() => place(k)} className={nope?.k === k ? 'is-nope' : ''}>{t.text}</button>
      ))}
    </div>
  ) : way === 'number' ? (
    <div className="rp-pad">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '−'].map((k) => <button key={k} type="button" className={/\d/.test(k) ? '' : 'is-sign'} aria-label={k === '−' ? 'Minus sign' : k === '.' ? 'Point' : undefined} onClick={() => type(k)}>{k}</button>)}
      <button type="button" className="is-sign" aria-label="Delete" disabled={!typed} onClick={() => type('back')}>⌫</button>
      <button type="button" className="rp-cta" disabled={!typedOk} onClick={write}>Write it</button>
    </div>
  ) : null;
  // swap / strike: the wrong line's own words are what is tapped
  const wordLine = (way === 'swap' || way === 'strike') && stage !== 'mark' ? gap.words.map((w, k) => {
    const hit = way === 'swap' ? !!gap.swap?.includes(k) : k >= gap.bad[0] && k < gap.bad[1];
    return <span key={k}>{k ? ' ' : ''}{end
      ? <span className={hit ? `rp-hit is-${way}` : words.includes(k) ? 'rp-off' : ''}>{w}</span>
      : <button type="button" className={`rp-word${words.includes(k) ? ' is-on' : ''}`} aria-pressed={words.includes(k)} onClick={() => tapWord(k)}>{w}</button>}</span>;
  }) : null;
  const yours = !end || end.fixed ? null : way === 'number' && typed ? `You wrote ${typed}` : null;

  return (
    <>
      <article data-held={held ? '' : undefined} className={`rp-sheet${q.code ? ' is-code' : ''}${kind === 'tap' && !q.fix.length ? ' is-right-part' : ''}`} ref={sheet}>
        <p className="rp-job">{job}</p>
        <header className="rp-sheet-head">
          {q.skill ? <span className="rp-skill">{q.skill}</span> : <span className="rp-skill">{q.head ?? q.subject}</span>}
          {q.marks && !end ? <span className="rp-marks">{q.marks} mark{q.marks === 1 ? '' : 's'}</span> : null}
        </header>
        <h1 className="rp-q">{q.q}</h1>
        {q.figure ? (
          <FigureView fig={q.figure} areas={q.areas}
            tap={kind === 'tap' ? { pick, wrong: q.wrong, reveal: stage !== 'mark', onPick: stage === 'mark' ? tapPart : undefined } : undefined} />
        ) : null}

        {kind === 'spot' ? (
          <ol className="rp-lines">
            {q.lines.map((text, k) => {
              const state = k < cur ? (k === q.wrong ? 'is-bad' : k > q.wrong && stage !== 'mark' ? 'is-marked is-after' : 'is-marked') : k === cur ? 'is-now' : 'is-next';
              // a tick after the mistake means "no new mistake", never "this is the answer": say so at the end
              const note = stage === 'review' && k > q.wrong ? (k === q.lines.length - 1 ? `${k === q.wrong + 1 ? 'This line' : 'These lines'} may change once the mistake is fixed` : null)
                : slips.includes(k) ? 'This line was right' : late.includes(k) ? 'No new mistake here' : null;
              return (
                <Line key={k} state={state} held={held && k === cur} onMark={mark} focus={k === (stage === 'mark' ? cur : q.wrong)} aside={note}
                  ink={k === q.wrong ? wordLine : null} under={k === q.wrong && stage === 'fix' ? writing : null} yours={k === q.wrong ? yours : null}
                  fixed={stage === 'review' && k === q.wrong ? q.fix[0] : null} slip={slips.includes(k)} missed={!caught}>
                  {text}
                </Line>
              );
            })}
          </ol>
        ) : null}
        {kind === 'tap' && stage === 'fix' && writing ? <p className="rp-alone" data-now>{writing}</p> : null}
        {kind === 'tap' && stage === 'review' && q.fix.length ? <p className="rp-fixed is-alone" data-now><PenTick /><span>{q.fix[0]}</span></p> : null}
        {kind === 'choice' ? (!writing ? optionList : end
          ? <>{yours ? <small className="rp-aside">{yours}</small> : null}<p className="rp-fixed is-alone"><PenTick /><span>{rightOf(q)}</span></p></>
          : <><p className="rp-alone">{writing}</p>{pad}</>) : null}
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
      </article>

      <div hidden={stage === 'mark' && kind !== 'spot'} className={`rp-tray is-${stage}${end ? (good ? ' is-good' : ' is-bad') : ''}`} ref={tray}>
        {stage === 'mark' && kind === 'spot' ? (
          <>
            <p className="rp-ask" aria-live="polite">{held ? <b>…</b> : cur === 0 ? <><b>One line goes wrong.</b> Is this one right?</> : cur === q.wrong + 1 ? <><b>{caught ? 'Caught it.' : 'That was the wrong line.'}</b> Does the rest hold up?</> : cur > q.wrong ? <b>Does this one hold up too?</b> : <b>Is this line right?</b>}</p>
            <div className="rp-calls">
              <button type="button" className="rp-call is-x" disabled={held} onClick={() => mark(false)}><PenCross /><span>Wrong</span><kbd>←</kbd></button>
              <button type="button" className="rp-call is-v" disabled={held} onClick={() => mark(true)}><PenTick /><span>Right</span><kbd>→</kbd></button>
            </div>
          </>
        ) : null}
        {stage === 'fix' ? (
          <>
            <p className="rp-ask" aria-live="polite"><b>{kind === 'spot' && q.wrong < q.lines.length - 1 ? 'Now fix the wrong line.' : caught ? 'Caught it.' : 'It was this one.'}</b> {fixAsk}</p>
            {pad ?? (way === 'pick' ? optionList : null)}
          </>
        ) : null}
        {end ? (
          <>
            <div className="rp-verdict" aria-live="polite">
              <span className="rp-verdict-ico">{good ? <PenTick /> : <PenCross />}</span>
              <div>
                <b>{head}</b>
                <p>{q.why}</p>
                {good && !stay ? <button type="button" className="rp-stay" onClick={() => setStay(true)}>Keep this open</button> : null}
                {won ? <span className="rp-won">{won} cleared</span> : null}
              </div>
            </div>
            <button type="button" className={`rp-cta${good && !stay ? ' is-soon' : ''}`} style={{ '--beat': `${beat}ms` } as CSSProperties} onClick={onNext}>{last ? 'Finish' : 'Next'}</button>
          </>
        ) : null}
      </div>
    </>
  );
}

/** Program code keeps its indentation as a margin, so a wrapped line and the pen's loop start at the text. */
const inset = (t: string): CSSProperties | undefined => { const n = t.length - t.trimStart().length; return n ? { marginLeft: `${n}ch` } : undefined; };

/** One line of the answer. The one being marked can be swiped on a touch screen: right = ✓, left = ✗. */
function Line({ state, held, focus, slip, missed, aside, ink, under, yours, fixed, onMark, children }: { state: string; held: boolean; focus: boolean; slip: boolean; missed: boolean; aside: string | null; ink: ReactNode; under: ReactNode; yours: string | null; fixed: string | null; onMark: (right: boolean) => void; children: string }) {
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
    <li className={`rp-line ${state}${slip ? ' is-slip' : ''}${held ? ' is-lean-x is-armed' : ''}${lean ? (dx > 0 ? ' is-lean-v' : ' is-lean-x') : ''}${Math.abs(dx) >= SWIPE ? ' is-armed' : ''}`}
      data-now={focus ? '' : undefined} aria-current={now ? 'step' : undefined}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { from.current = null; setDx(0); }}>
      <span className="rp-margin" aria-hidden="true">
        {state.startsWith('is-marked') ? <PenTick /> : state === 'is-bad' ? (missed ? <PenCross /> : <span className="rp-caught">Caught</span>) : held ? <PenCross /> : lean ? (dx > 0 ? <PenTick className="is-still" /> : <PenCross className="is-still" />) : null}
      </span>
      <div className="rp-text" style={lean ? { transform: `translateX(${dx * 0.55}px)` } as CSSProperties : undefined}>
        <span className="rp-ink" style={inset(children)}>{ink ?? children.trimStart()}{state === 'is-bad' ? <PenRing /> : null}</span>
        {aside ? <small className="rp-aside">{aside}</small> : null}
        {state === 'is-bad' && missed && !fixed ? <small className="rp-aside">This is the wrong line</small> : null}
        {under ? <span className="rp-under" style={inset(children)}>{under}</span> : null}
        {yours ? <small className="rp-aside">{yours}</small> : null}
        {fixed ? <span className="rp-fixed" style={inset(fixed)}>{fixed.trimStart()}</span> : null}
      </div>
    </li>
  );
}
