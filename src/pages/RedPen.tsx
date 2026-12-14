// /games/red-pen: "Red Pen · IOE Edition", the promo game (2026-12-13, user).
// A handwritten IOE-style answer is written out line by line; ONE line is wrong.
// The player taps that line and presses FLAG IT, then picks the right line from
// three choices (Duolingo-style: tap a chip, press CHECK). Nothing is typed.
// Public on purpose (no sign-in), so the landing page and shared links can send
// anyone straight into a round. Best score stays in this browser only.
// /games/red-pen?lesson=<id> (2026-12-13): that topic's own game, made in the studio from its lecture and shipped
// with the lesson (gameUrl). It opens exactly when the lecture does (the server sends gameUrl only then).
// 2026-12-14 (user: "games always clear all things that need to be cleared by solving the model questions"): a topic's
// game lists its model questions (`models`) and each round clears one step of one of them (`mq`, `skill`). Rounds play
// model question by model question in the answer's order (the last one is the question itself); the result says which
// model questions are cleared (every round of it caught AND fixed) and offers to practise the rest again.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { pickRound, shuffle, type ModelQuestion, type RedPenQuestion } from '../game/questions';
import { SITE, useSeo } from '../lib/seo';
import { useQuery } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Lesson } from '../lib/types';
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

const readBest = (key: string) => {
  try { return Number(localStorage.getItem(key)) || 0; } catch { return 0; }
};

/** A topic's game: who it is for (title, course) and its rounds. */
export type TopicGame = { lessonId: number; title: string; topic?: string; course: { slug: string; title: string }; rounds: RedPenQuestion[]; models: ModelQuestion[] };
type GameFile = { format?: number; models?: ModelQuestion[]; rounds?: { q: string; lines: string[]; wrong: number; fix: string[]; why: string; marks?: number; code?: boolean; mq?: string; skill?: string }[] };

export default function RedPen() {
  const [params] = useSearchParams();
  const lessonId = params.get('lesson');
  if (lessonId && /^\d+$/.test(lessonId)) return <TopicRedPen id={lessonId} />;
  return <RedPenGame />;
}

/** /games/red-pen?lesson=<id>: load the lesson (access is the server's), then its game file. */
function TopicRedPen({ id }: { id: string }) {
  const { user } = useAuth();
  const { data: l, error } = useQuery<Lesson>(`lesson:${id}`, `/api/lessons/${encodeURIComponent(id)}`);
  const [game, setGame] = useState<TopicGame | null>(null);
  const [failed, setFailed] = useState(false);
  useSeo({ title: `Red Pen · ${l?.title ?? 'Topic game'} · ${SITE}`, description: 'Spot the wrong line in a worked answer from this lecture, then pick the fix.' });
  useEffect(() => {
    if (!l?.gameUrl) return;
    let on = true;
    fetch(l.gameUrl, { credentials: 'same-origin' })
      .then((r) => (r.ok ? (r.json() as Promise<GameFile>) : Promise.reject(new Error(String(r.status)))))
      .then((g) => {
        if (!on) return;
        const head = `${l.topic ? `${l.topic} · ` : ''}${l.title}`;
        const rounds: RedPenQuestion[] = (g.rounds ?? [])
          .filter((r) => Array.isArray(r.lines) && Array.isArray(r.fix) && r.fix.length === 3 && r.wrong >= 0 && r.wrong < r.lines.length)
          .map((r, k) => ({ id: `${l.id}-${k}`, subject: l.course.title, head, marks: r.marks, code: r.code, q: r.q, lines: r.lines, wrong: r.wrong, fix: [r.fix[0], r.fix[1], r.fix[2]], why: r.why, mq: r.mq, skill: r.skill }));
        const models = (g.models ?? []).filter((m) => m && typeof m.id === 'string' && typeof m.q === 'string' && rounds.some((r) => r.mq === m.id));
        if (!rounds.length) setFailed(true);
        else setGame({ lessonId: l.id, title: l.title, topic: l.topic, course: l.course, rounds, models });
      })
      .catch(() => on && setFailed(true));
    return () => { on = false; };
  }, [l]);
  if (game) return <RedPenGame topic={game} />;
  const course = l?.course.slug ? `/app/courses/${l.course.slug}` : '/courses';
  // locked, no game, or not found: say so plainly, with the way in
  const msg = error ? 'This game could not be found.' : failed || (l && !l.locked && !l.gameUrl) ? 'This topic has no Red Pen game yet.' : l?.locked ? 'This game opens with its lecture.' : null;
  return (
    <div className="rp">
      <main className="rp-intro">
        <div className="rp-intro-top"><Back /></div>
        <h1 className="rp-logo">Red Pen</h1>
        {l ? <span className="rp-badge">{l.topic ? `${l.topic} · ` : ''}{l.title}</span> : null}
        {msg ? (
          <>
            <p className="rp-hand rp-tag">{msg}</p>
            {l?.locked ? (user ? <Link className="rp-cta rp-cta-gap" to={`/app/premium/${l.course.slug}`}>Unlock to play</Link> : <Link className="rp-cta rp-cta-gap" to={`/login?next=${encodeURIComponent(`/games/red-pen?lesson=${id}`)}`}>Sign in to play</Link>) : null}
            <Link to={course} className="rp-learn">Back to the lectures →</Link>
          </>
        ) : (
          <p className="rp-fine">Loading the game…</p>
        )}
      </main>
    </div>
  );
}

function RedPenGame({ topic }: { topic?: TopicGame }) {
  useSeo(topic ? { title: `Red Pen · ${topic.title} · ${SITE}`, description: 'Spot the wrong line in a worked answer from this lecture, then pick the fix.' } : {
    title: `Red Pen · IOE Edition · ${SITE}`,
    description: 'Catch the mistake before the examiner does. Spot the wrong line in real IOE-style answers, then pick the fix. Free to play.',
  });
  const bestKey = topic ? `${BEST_KEY}:${topic.lessonId}` : BEST_KEY;
  const [screen, setScreen] = useState<'intro' | 'play' | 'done'>('intro');
  const [round, setRound] = useState<RedPenQuestion[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [best, setBest] = useState(() => readBest(bestKey));

  // A game with model questions plays them in order, each one's steps in the answer's order; `only` = just these
  // model questions (Practise what's not cleared). Older games (no models) shuffle as before.
  const start = (only?: string[]) => {
    setRound(topic ? (topic.models.length ? playOrder(topic, only) : shuffle(topic.rounds.slice())) : pickRound(ROUND));
    setResults([]);
    setScreen('play');
    window.scrollTo(0, 0);
  };
  const finish = (all: Result[]) => {
    setResults(all);
    const score = all.reduce((s, r) => s + r.points, 0);
    if (score > best) {
      setBest(score);
      try { localStorage.setItem(bestKey, String(score)); } catch { /* private mode */ }
    }
    setScreen('done');
    window.scrollTo(0, 0);
  };

  return (
    <div className={EMBED ? 'rp rp-embed' : 'rp'}>
      {screen === 'intro' && <Intro best={best} onPlay={() => start()} topic={topic} />}
      {screen === 'play' && <Play round={round} onDone={finish} topic={topic} />}
      {screen === 'done' && <Done results={results} round={round} best={best} onAgain={start} topic={topic} />}
    </div>
  );
}

/** Rounds of the model questions in order (rounds with no model question last). */
function playOrder(topic: TopicGame, only?: string[]) {
  const ids = topic.models.map((m) => m.id).filter((id) => !only || only.includes(id));
  return [...ids.flatMap((id) => topic.rounds.filter((r) => r.mq === id)), ...(only ? [] : topic.rounds.filter((r) => !r.mq || !topic.models.some((m) => m.id === r.mq)))];
}

/** Which model questions a play cleared: every one of its rounds caught AND fixed. */
function clearedOf(topic: TopicGame | undefined, round: RedPenQuestion[], results: Result[]) {
  if (!topic?.models.length) return null;
  const played = topic.models.filter((m) => round.some((r) => r.mq === m.id));
  return played.map((m) => {
    const ks = round.map((r, k) => (r.mq === m.id ? k : -1)).filter((k) => k >= 0);
    const ok = ks.filter((k) => results[k]?.found && results[k]?.fixed).length;
    const miss = ks.filter((k) => !(results[k]?.found && results[k]?.fixed)).map((k) => round[k].skill).filter((x): x is string => !!x);
    return { m, of: ks.length, ok, cleared: ok === ks.length, miss };
  });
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

function Intro({ best, onPlay, topic }: { best: number; onPlay: () => void; topic?: TopicGame }) {
  if (topic) {
    return (
      <main className="rp-intro">
        <div className="rp-intro-top"><Back /></div>
        <p className="rp-kicker">This answer looks right.<br /><b>It&apos;s not.</b></p>
        <h1 className="rp-logo">Red Pen</h1>
        <span className="rp-badge">{topic.topic ? `${topic.topic} · ` : ''}{topic.title}</span>
        <p className="rp-hand rp-tag">Catch the mistake<br />before the examiner does.</p>
        {topic.models.length ? (
          <ol className="rp-how">
            <li><span>1</span><div><b>{topic.models.length} model question{topic.models.length === 1 ? '' : 's'}, step by step</b><small>Each step is a worked answer with one wrong line</small></div></li>
            <li><span>2</span><div><b>Tap the line that&apos;s wrong, pick the fix</b><small>Three choices, no typing</small></div></li>
            <li><span>3</span><div><b>Clear every step</b><small>Then you can solve the model question in the exam</small></div></li>
          </ol>
        ) : (
        <ol className="rp-how">
          <li><span>1</span><div><b>Read an exam question</b><small>From this lecture</small></div></li>
          <li><span>2</span><div><b>Tap the line that&apos;s wrong</b><small>The first line that goes wrong</small></div></li>
          <li><span>3</span><div><b>Pick the right fix</b><small>Three choices, no typing</small></div></li>
        </ol>
        )}
        <button type="button" className="rp-cta" onClick={onPlay}><Flag /> Play now</button>
        <p className="rp-fine">{best > 0 ? <>Your best: <b>{best}</b> · </> : null}{topic.models.length ? `${topic.models.length} model question${topic.models.length === 1 ? '' : 's'} · ${topic.rounds.length} steps` : `${topic.rounds.length} questions`} · {topic.course.title}</p>
      </main>
    );
  }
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

function Play({ round, onDone, topic: game }: { round: RedPenQuestion[]; onDone: (r: Result[]) => void; topic?: TopicGame }) {
  const topic = !!game;
  const [i, setI] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [combo, setCombo] = useState(0);
  const q = round[i];
  // a topic's game is study, not a race: no rapid fire, and longer answers (code) get more time
  const rapid = !topic && i >= RAPID_FROM;
  const limit = rapid ? TIME_RAPID : topic ? Math.max(TIME, 20 + q.lines.length * 6) : TIME;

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
  // where this round sits in its model question: "Model Q1 · step 2 of 3" (the last step is the question itself)
  const mqi = q.mq && game ? game.models.findIndex((m) => m.id === q.mq) : -1;
  const steps = mqi >= 0 ? round.filter((r) => r.mq === q.mq) : [];
  const stepAt = steps.indexOf(q) + 1;

  return (
    <main className="rp-play">
      <header className="rp-bar">
        <Back />
        <span className="rp-count">Q <b>{i + 1}</b>/{round.length}</span>
        <span className="rp-grow" />
        <div className="rp-score"><small>Score</small><b>{score}</b></div>
      </header>
      <div className={`rp-clock${step !== 'find' ? ' is-stopped' : ''}`} aria-label={`${Math.ceil(left)} seconds left`}>
        <span className="rp-clock-n" aria-hidden="true">⏱ {Math.ceil(left)}s</span>
        <div className="rp-time">
          <i style={{ width: `${(left / limit) * 100}%` }} className={left / limit < 0.3 ? 'is-low' : left / limit < 0.6 ? 'is-mid' : ''} />
        </div>
      </div>
      <div className="rp-tags">
        {mqi >= 0 && <span className="rp-mqtag">Model Q{mqi + 1} · step {stepAt}/{steps.length}</span>}
        {rapid && <span className="rp-rapid">Rapid fire</span>}
        {combo >= 1 && step === 'find' && <span className="rp-combo">Combo x{mult}</span>}
      </div>

      <article className={`rp-sheet${shake ? ' is-shake' : ''}${q.code ? ' rp-code' : ''}`} key={q.id}>
        <div className="rp-sheet-head"><span>{q.skill ?? q.head ?? `IOE · ${q.subject}`}</span>{q.marks ? <span>[{q.marks}]</span> : null}</div>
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
                  {step === 'find' && pick === k && <span className="rp-flagmark" aria-hidden="true"><Flag /></span>}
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
            <p className="rp-hint">{!written ? 'Watch the answer being written…' : pick == null ? 'Tap the first line that is wrong.' : `Line ${pick + 1} marked. Sure? Flag it, or tap another line.`}</p>
            <button type="button" className="rp-cta" disabled={pick == null} onClick={() => pick != null && flag(pick)}><Flag /> Flag it</button>
          </>
        )}
        {step === 'fix' && (
          <>
            <p className="rp-verdict">
              {found ? <><b>Caught it!</b> Now fix that line.</> : flagged === -1 ? <><b>Time&apos;s up.</b> This is the wrong line. Fix it.</> : <><b>Not that one.</b> The circled line is wrong. Fix it.</>}
            </p>
            <div className={`rp-chips${q.code ? ' rp-code' : ''}`} role="radiogroup" aria-label="Pick the right line">
              {options.map((o, k) => (
                <button key={o.text} type="button" role="radio" aria-checked={opt === k} className={`rp-chip rp-hand${opt === k ? ' is-on' : ''}`} onClick={() => setOpt(k)}>{o.text}</button>
              ))}
            </div>
            <button type="button" className="rp-cta" disabled={opt == null} onClick={check}>Check</button>
          </>
        )}
        {step === 'review' && (
          <>
            <p className="rp-verdict"><b>{found && fixedOk ? (q.skill ? `Cleared: ${q.skill}.` : 'Perfect! Full marks.') : fixedOk ? 'Good fix.' : 'Not quite.'}</b> {q.why}</p>
            <button type="button" className="rp-cta" onClick={next}>{i + 1 >= round.length ? 'See results' : mqi >= 0 && round[i + 1]?.mq !== q.mq ? `Next model question` : 'Next'}</button>
          </>
        )}
      </footer>
    </main>
  );
}

function rankFor(found: number, of: number) {
  const f = of ? found / of : 0;
  if (f >= 0.9) return 'Examiner’s Eye';
  if (f >= 0.7) return 'Sharp Checker';
  if (f >= 0.5) return 'Careful Student';
  return 'Getting There';
}

function Done({ results, round, best, onAgain, topic }: { results: Result[]; round: RedPenQuestion[]; best: number; onAgain: (only?: string[]) => void; topic?: TopicGame }) {
  const score = results.reduce((s, r) => s + r.points, 0);
  const cleared = clearedOf(topic, round, results);
  const left = cleared?.filter((c) => !c.cleared).map((c) => c.m.id) ?? [];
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
      <span className="rp-badge">{rankFor(found, results.length)}</span>
      {cleared ? (
        <section className="rp-mqs" aria-label="Model questions">
          <p className="rp-mqs-head">Model questions cleared <b>{cleared.filter((c) => c.cleared).length}/{cleared.length}</b></p>
          <ul>
            {cleared.map((c) => (
              <li key={c.m.id} className={c.cleared ? 'is-ok' : 'is-left'}>
                <span className="rp-mqs-mark" aria-hidden="true">{c.cleared ? '✓' : `${c.ok}/${c.of}`}</span>
                <div>
                  <p>{c.m.q}{c.m.marks ? <small> [{c.m.marks}]</small> : null}</p>
                  {c.cleared ? <small>Every step cleared: you can solve this one.</small> : <small>Practise again: {c.miss.length ? c.miss.join(', ') : `${c.of - c.ok} step${c.of - c.ok === 1 ? '' : 's'}`}</small>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <dl className="rp-stats">
        <div><dt>Mistakes caught</dt><dd>{found}/{results.length}</dd></div>
        <div><dt>Lines fixed</dt><dd>{fixed}/{results.length}</dd></div>
        <div><dt>Your best</dt><dd>{Math.max(best, score)}</dd></div>
      </dl>
      <div className="rp-done-btns">
        {left.length ? <button type="button" className="rp-cta" onClick={() => onAgain(left)}><Flag /> Practise what&apos;s left</button> : null}
        <button type="button" className={left.length ? 'rp-ghost' : 'rp-cta'} onClick={() => onAgain()}>{left.length ? null : <Flag />} Play {left.length ? 'all ' : ''}again</button>
        <button type="button" className="rp-ghost" onClick={share}>{copied ? 'Link copied' : 'Challenge a friend'}</button>
      </div>
      <p className="rp-hand rp-tag">Every slip here costs marks in the exam.</p>
      {topic
        ? <Link to={`/app/courses/${topic.course.slug}`} className="rp-learn">Back to the lectures →</Link>
        : EMBED
          ? <a href="/courses" target="_top" className="rp-learn">Learn these topics step by step on NanoSyllabus →</a>
          : <Link to="/courses" className="rp-learn">Learn these topics step by step on NanoSyllabus →</Link>}
    </main>
  );
}
