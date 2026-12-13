// /games/red-pen: "Red Pen · IOE Edition", the promo game (2026-12-13, user).
// A handwritten IOE-style answer is written out line by line; ONE line is wrong.
// The player taps that line and presses FLAG IT, then picks the right line from
// three choices (Duolingo-style: tap a chip, press CHECK). Nothing is typed.
// Public on purpose (no sign-in), so the landing page and shared links can send
// anyone straight into a round. Best score stays in this browser only.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { pickRound, shuffle, type RedPenQuestion } from '../game/questions';
import { SITE, useSeo } from '../lib/seo';
import '../game/red-pen.css';

const ROUND = 10;
const RAPID_FROM = 5; // question index (0-based) where Rapid Fire starts
const TIME = 30; // seconds to find the mistake
const TIME_RAPID = 18;
const LINE_MS = 520; // one handwritten line every LINE_MS
const BEST_KEY = 'ns-redpen-best';

type Step = 'find' | 'fix' | 'review';
type Result = { found: boolean; fixed: boolean; points: number };

// Played inside the landing page's phone frame (/games/red-pen?embed=1): no back button, links leave the frame.
const EMBED = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('embed');

const readBest = () => {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
};

export default function RedPen() {
  useSeo({
    title: `Red Pen · IOE Edition · ${SITE}`,
    description: 'Catch the mistake before the examiner does. Spot the wrong line in real IOE-style answers, then pick the fix. Free to play.',
  });
  const [screen, setScreen] = useState<'intro' | 'play' | 'done'>('intro');
  const [round, setRound] = useState<RedPenQuestion[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [best, setBest] = useState(readBest);

  const start = () => {
    setRound(pickRound(ROUND));
    setResults([]);
    setScreen('play');
    window.scrollTo(0, 0);
  };
  const finish = (all: Result[]) => {
    setResults(all);
    const score = all.reduce((s, r) => s + r.points, 0);
    if (score > best) {
      setBest(score);
      try { localStorage.setItem(BEST_KEY, String(score)); } catch { /* private mode */ }
    }
    setScreen('done');
    window.scrollTo(0, 0);
  };

  return (
    <div className={EMBED ? 'rp rp-embed' : 'rp'}>
      {screen === 'intro' && <Intro best={best} onPlay={start} />}
      {screen === 'play' && <Play round={round} onDone={finish} />}
      {screen === 'done' && <Done results={results} best={best} onAgain={start} />}
    </div>
  );
}

function Back() {
  const nav = useNavigate();
  if (EMBED) return null;
  return (
    <button type="button" className="rp-back" aria-label="Back to games" onClick={() => (window.history.length > 1 ? nav(-1) : nav('/games'))}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
    </button>
  );
}

const Flag = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M5 2h2v20H5zM8 3h11l-2.5 4.5L19 12H8z" /></svg>
);

function Intro({ best, onPlay }: { best: number; onPlay: () => void }) {
  return (
    <main className="rp-intro">
      <div className="rp-intro-top"><Back /></div>
      <p className="rp-kicker">This answer looks right.<br /><b>It&apos;s not.</b></p>
      <h1 className="rp-logo">Red Pen</h1>
      <span className="rp-badge">IOE Edition</span>
      <p className="rp-hand rp-tag">Catch the mistake<br />before the examiner does.</p>
      <ol className="rp-how">
        <li><span>1</span><div><b>Read an IOE-style question</b><small>Physics, Chemistry, Maths</small></div></li>
        <li><span>2</span><div><b>Tap the line that&apos;s wrong</b><small>Sign slips, unit errors, wrong steps</small></div></li>
        <li><span>3</span><div><b>Pick the right fix</b><small>Three choices, no typing</small></div></li>
      </ol>
      <button type="button" className="rp-cta" onClick={onPlay}><Flag /> Play now</button>
      <p className="rp-fine">{best > 0 ? <>Your best: <b>{best}</b> · </> : null}{ROUND} questions · Free to play</p>
    </main>
  );
}

function Play({ round, onDone }: { round: RedPenQuestion[]; onDone: (r: Result[]) => void }) {
  const [i, setI] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [combo, setCombo] = useState(0);
  const q = round[i];
  const rapid = i >= RAPID_FROM;
  const limit = rapid ? TIME_RAPID : TIME;

  const [shown, setShown] = useState(0); // lines written so far
  const [step, setStep] = useState<Step>('find');
  const [pick, setPick] = useState<number | null>(null); // line tapped
  const [flagged, setFlagged] = useState<number | null>(null); // line committed (-1 = time ran out)
  const [opt, setOpt] = useState<number | null>(null); // chip tapped
  const [fixedOk, setFixedOk] = useState<boolean | null>(null);
  const [left, setLeft] = useState(limit);
  const [pop, setPop] = useState<{ n: number; key: number } | null>(null);
  const [shake, setShake] = useState(false);
  const pointsRef = useRef(0);
  const options = useMemo(() => shuffle(q.fix.map((text, k) => ({ text, right: k === 0 }))), [q]);
  const score = results.reduce((s, r) => s + r.points, 0) + (step !== 'find' ? pointsRef.current : 0);

  // New question: reset and write the lines out one by one.
  useEffect(() => {
    setShown(0); setStep('find'); setPick(null); setFlagged(null); setOpt(null); setFixedOk(null); setLeft(limit);
    pointsRef.current = 0;
    let n = 0;
    const t = window.setInterval(() => { n += 1; setShown(n); if (n >= q.lines.length) window.clearInterval(t); }, LINE_MS);
    return () => window.clearInterval(t);
  }, [q, limit]);

  // The clock runs only while finding.
  useEffect(() => {
    if (step !== 'find') return;
    const t = window.setInterval(() => setLeft((s) => Math.max(0, s - 0.1)), 100);
    return () => window.clearInterval(t);
  }, [step, q]);

  const flag = useCallback((line: number) => {
    const found = line === q.wrong;
    const mult = found ? Math.min(combo + 1, 3) : 1;
    const pts = found ? (100 + Math.round((left / limit) * 50)) * mult : 0;
    pointsRef.current = pts;
    setFlagged(line);
    setStep('fix');
    if (found) setPop({ n: pts, key: Date.now() });
    else {
      setShake(true);
      window.setTimeout(() => setShake(false), 450);
      try { navigator.vibrate?.(120); } catch { /* not supported */ }
    }
  }, [q, combo, left, limit]);

  useEffect(() => { if (step === 'find' && left <= 0) flag(-1); }, [left, step, flag]);

  const check = () => {
    if (opt == null) return;
    const ok = options[opt].right;
    setFixedOk(ok);
    if (ok) {
      pointsRef.current += 50;
      setPop({ n: 50, key: Date.now() });
    }
    const found = flagged === q.wrong;
    setCombo(found && ok ? combo + 1 : 0);
    setStep('review');
  };

  const next = () => {
    const r: Result = { found: flagged === q.wrong, fixed: !!fixedOk, points: pointsRef.current };
    const all = [...results, r];
    if (i + 1 >= round.length) { onDone(all); return; }
    setResults(all);
    setI(i + 1);
    window.scrollTo(0, 0);
  };

  const found = flagged === q.wrong;
  const mult = Math.min(combo + 1, 3);
  const written = shown >= q.lines.length;

  return (
    <main className="rp-play">
      <header className="rp-bar">
        <Back />
        <div className="rp-score"><small>Score</small><b>{String(score).padStart(4, '0')}</b></div>
        <div className="rp-time" aria-label={`${Math.ceil(left)} seconds left`}>
          <i style={{ width: `${(left / limit) * 100}%` }} className={left / limit < 0.3 ? 'is-low' : left / limit < 0.6 ? 'is-mid' : ''} />
        </div>
        <span className="rp-count">{i + 1}/{round.length}</span>
      </header>
      <div className="rp-tags">
        {rapid && <span className="rp-rapid">Rapid fire</span>}
        {combo >= 1 && step === 'find' && <span className="rp-combo">Combo x{mult}</span>}
      </div>

      <article className={`rp-sheet${shake ? ' is-shake' : ''}`} key={q.id}>
        <div className="rp-sheet-head"><span>IOE · {q.subject}</span><span>[{q.marks}]</span></div>
        <p className="rp-q">{q.q}</p>
        <p className="rp-hand rp-soln">Soln:</p>
        <ul className="rp-lines" role="listbox" aria-label="Answer lines. Tap the wrong one.">
          {q.lines.map((line, k) => {
            if (k >= shown) return <li key={k} className="rp-line is-blank" aria-hidden="true" />;
            const isWrong = k === q.wrong;
            const reveal = step !== 'find';
            const cls = [
              'rp-line',
              step === 'find' && pick === k ? 'is-picked' : '',
              reveal && isWrong ? 'is-wrong' : '',
              reveal && flagged === k && !isWrong ? 'is-miss' : '',
            ].join(' ');
            return (
              <li key={k} role="option" aria-selected={pick === k}>
                <button type="button" className={cls} disabled={step !== 'find'} onClick={() => setPick(k)}>
                  <span className="rp-ink">{line}</span>
                  {reveal && isWrong && <svg className="rp-ring" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M8 22 C 6 8, 40 3, 70 5 S 98 14, 94 26 S 60 39, 30 36 S 2 30, 12 16" /></svg>}
                </button>
                {step === 'review' && isWrong && (
                  <div className="rp-line rp-fixline"><span className="rp-ink">{q.fix[0]}</span><span className="rp-tick" aria-hidden="true">✓</span></div>
                )}
              </li>
            );
          })}
        </ul>
        {step !== 'find' && found && <span className="rp-stamp">Mistake found</span>}
        {pop && <span className="rp-pop" key={pop.key}>+{pop.n}</span>}
      </article>

      <footer className={`rp-dock is-${step}${step === 'review' ? (found && fixedOk ? ' is-good' : ' is-bad') : ''}`}>
        {step === 'find' && (
          <>
            <p className="rp-hint">{written ? 'Spot the first wrong line. Tap it.' : 'Watch the answer being written…'}</p>
            <button type="button" className="rp-cta" disabled={pick == null} onClick={() => pick != null && flag(pick)}><Flag /> Flag it</button>
          </>
        )}
        {step === 'fix' && (
          <>
            <p className="rp-verdict">
              {found ? <><b>Caught it!</b> Now fix that line.</> : flagged === -1 ? <><b>Time&apos;s up.</b> This is the wrong line. Fix it.</> : <><b>Not that one.</b> The circled line is wrong. Fix it.</>}
            </p>
            <div className="rp-chips" role="radiogroup" aria-label="Pick the right line">
              {options.map((o, k) => (
                <button key={o.text} type="button" role="radio" aria-checked={opt === k} className={`rp-chip rp-hand${opt === k ? ' is-on' : ''}`} onClick={() => setOpt(k)}>{o.text}</button>
              ))}
            </div>
            <button type="button" className="rp-cta" disabled={opt == null} onClick={check}>Check</button>
          </>
        )}
        {step === 'review' && (
          <>
            <p className="rp-verdict"><b>{found && fixedOk ? 'Perfect! Full marks.' : fixedOk ? 'Good fix.' : 'Not quite.'}</b> {q.why}</p>
            <button type="button" className="rp-cta" onClick={next}>{i + 1 >= round.length ? 'See results' : 'Next'}</button>
          </>
        )}
      </footer>
    </main>
  );
}

function rankFor(found: number) {
  if (found >= 9) return 'Examiner’s Eye';
  if (found >= 7) return 'Sharp Checker';
  if (found >= 5) return 'Careful Student';
  return 'Getting There';
}

function Done({ results, best, onAgain }: { results: Result[]; best: number; onAgain: () => void }) {
  const score = results.reduce((s, r) => s + r.points, 0);
  const found = results.filter((r) => r.found).length;
  const fixed = results.filter((r) => r.fixed).length;
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${window.location.origin}/games/red-pen`;
    const text = `I scored ${score} on Red Pen (IOE Edition) and caught ${found}/${results.length} hidden mistakes. Can you beat me?`;
    try {
      if (navigator.share) { await navigator.share({ title: 'Red Pen · IOE Edition', text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch { /* cancelled */ }
  };
  return (
    <main className="rp-done">
      <div className="rp-intro-top"><Back /></div>
      <p className="rp-kicker">Round over</p>
      <h1 className="rp-logo rp-big">{score}</h1>
      <span className="rp-badge">{rankFor(found)}</span>
      <dl className="rp-stats">
        <div><dt>Mistakes caught</dt><dd>{found}/{results.length}</dd></div>
        <div><dt>Lines fixed</dt><dd>{fixed}/{results.length}</dd></div>
        <div><dt>Your best</dt><dd>{Math.max(best, score)}</dd></div>
      </dl>
      <div className="rp-done-btns">
        <button type="button" className="rp-cta" onClick={onAgain}><Flag /> Play again</button>
        <button type="button" className="rp-ghost" onClick={share}>{copied ? 'Link copied' : 'Challenge a friend'}</button>
      </div>
      <p className="rp-hand rp-tag">Every slip here costs marks in the exam.</p>
      {EMBED
        ? <a href="/courses" target="_top" className="rp-learn">Learn these topics step by step on NanoSyllabus →</a>
        : <Link to="/courses" className="rp-learn">Learn these topics step by step on NanoSyllabus →</Link>}
    </main>
  );
}
