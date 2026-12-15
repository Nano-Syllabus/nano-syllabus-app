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
import { pickRound, shuffle, type ModelQuestion, type RedPenQuestion, type RoundKind } from '../game/questions';
import { FigureView, type Area, type Figure } from '../game/figure';
import { SITE, useSeo } from '../lib/seo';
import { useQuery } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Lesson } from '../lib/types';
import { STAR_AT, bestStars, percentOf, saveStars, starsFor } from '../game/stars';
import { setSoundOn, sfx, soundOn } from '../game/sound';
import '../game/red-pen.css';
import '../game/lecture.css';
import '../game/site.css';

const ROUND = 10;
const RAPID_FROM = 5; // question index (0-based) where Rapid Fire starts
const TIME = 30; // seconds to find the mistake
const TIME_RAPID = 18;
const BEST_KEY = 'ns-redpen-best';

type Step = 'find' | 'fix' | 'order' | 'review';
type Result = { found: boolean; fixed: boolean; points: number };

// Played inside the landing page's phone frame (/games/red-pen?embed=1): no back button, links leave the frame.
const EMBED = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('embed');

const readBest = (key: string) => {
  try { return Number(localStorage.getItem(key)) || 0; } catch { return 0; }
};

/** A topic's game: who it is for (title, course) and its rounds. */
export type TopicGame = { lessonId: number; title: string; topic?: string; course: { slug: string; title: string }; rounds: RedPenQuestion[]; models: ModelQuestion[] };
type RawRound = { kind?: RoundKind; q: string; lines?: string[]; wrong?: number; fix?: string[]; why: string; marks?: number; code?: boolean; mq?: string; skill?: string; figure?: Figure; areas?: Area[]; answer?: string | number; options?: string[]; steps?: string[] };
type GameFile = { format?: number; models?: ModelQuestion[]; rounds?: RawRound[] };

const isStrs = (x: unknown, min: number, max: number): x is string[] => Array.isArray(x) && x.length >= min && x.length <= max && x.every((s) => typeof s === 'string' && s.trim() !== '');
function okFigure(f: unknown): f is Figure {
  const g = f as Figure | undefined;
  if (!g || typeof g !== 'object') return false;
  if (g.type === 'flow') return Array.isArray(g.nodes) && g.nodes.length >= 2 && g.nodes.every((n) => n && typeof n.id === 'string' && typeof n.text === 'string') && Array.isArray(g.edges);
  if (g.type === 'svg') return typeof g.svg === 'string' && /^\s*<svg[\s>]/i.test(g.svg);
  if (g.type === 'table') return Array.isArray(g.rows) && g.rows.every((r) => Array.isArray(r));
  if (g.type === 'code') return typeof g.code === 'string';
  return false;
}

/** A line that talks about where the content came from ("The textbook also names…", "as the teacher said")
 *  instead of stating the subject. Such a round can't be judged right or wrong, so it is not played. */
export const SOURCE_TALK = /\b(?:text ?books?|course ?books?|the (?:book|author|lesson|lecture|lecturer|teacher|notes|slides?|syllabus|chapter|video)\b(?! (?:card|memory|signal|game|ram|adapter|controller|driver)s?\b))/i;
const talksSource = (r: RawRound) => [r.q, ...(r.lines ?? []), ...(r.fix ?? []), ...(r.options ?? []), ...(r.steps ?? [])].some((t) => typeof t === 'string' && SOURCE_TALK.test(t));

/** One round of a game file, made playable (a flow answer becomes its node's index); null = skip it. */
function toRound(r: RawRound): Omit<RedPenQuestion, 'id' | 'subject' | 'head'> | null {
  if (!r || typeof r.q !== 'string' || typeof r.why !== 'string') return null;
  if (talksSource(r)) return null;
  const kind: RoundKind = r.kind === 'choice' || r.kind === 'tap' || r.kind === 'order' ? r.kind : 'spot';
  const figure = r.figure && okFigure(r.figure) ? r.figure : undefined;
  const base = { kind, q: r.q, why: r.why, marks: r.marks, code: r.code, mq: r.mq, skill: r.skill, figure, lines: [] as string[], wrong: 0, fix: [] as string[] };
  if (kind === 'spot') {
    if (!isStrs(r.lines, 1, 20) || !isStrs(r.fix, 3, 3) || typeof r.wrong !== 'number' || r.wrong < 0 || r.wrong >= r.lines.length) return null;
    return { ...base, lines: r.lines, wrong: r.wrong, fix: r.fix };
  }
  if (kind === 'choice') return isStrs(r.options, 2, 5) ? { ...base, options: r.options } : null;
  if (kind === 'order') return isStrs(r.steps, 3, 8) ? { ...base, steps: r.steps } : null;
  // tap: on a flowchart box or an svg area
  if (!figure || (figure.type !== 'flow' && figure.type !== 'svg')) return null;
  const fix = isStrs(r.fix, 3, 3) ? r.fix : [];
  if (figure.type === 'flow') {
    const k = typeof r.answer === 'number' ? r.answer : figure.nodes.findIndex((n) => n.id === r.answer);
    return k >= 0 && k < figure.nodes.length ? { ...base, wrong: k, fix } : null;
  }
  const areas = Array.isArray(r.areas) ? r.areas.filter((a) => a && [a.x, a.y, a.w, a.h].every((n) => typeof n === 'number')) : [];
  const k = Number(r.answer);
  return areas.length >= 2 && Number.isInteger(k) && k >= 0 && k < areas.length ? { ...base, areas, wrong: k, fix } : null;
}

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
        const rounds: RedPenQuestion[] = (g.rounds ?? []).flatMap((r, k) => {
          const x = toRound(r);
          return x ? [{ ...x, id: `${l.id}-${k}`, subject: l.course.title, head }] : [];
        });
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
    sfx('next');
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
    <button type="button" className="rp-back" aria-label="Back" onClick={() => (window.history.length > 1 ? nav(-1) : nav('/app/topics'))}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
    </button>
  );
}

const Flag = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M5 2h2v20H5zM8 3h11l-2.5 4.5L19 12H8z" /></svg>
);

function Intro({ best, onPlay, topic }: { best: number; onPlay: () => void; topic?: TopicGame }) {
  const topicBest = topic ? bestStars(topic.lessonId) : null;
  const n = topic?.rounds.length ?? ROUND;
  const facts = topic
    ? [topic.models.length ? [String(topic.models.length), `model question${topic.models.length === 1 ? '' : 's'}`] : null, [String(n), 'rounds'], [`~${Math.max(1, Math.round(n * 0.4))}`, 'min']].filter((x): x is string[] => !!x)
    : [[String(ROUND), 'rounds'], ['Free', 'to play'], ...(best > 0 ? [[String(best), 'best score']] : [])];
  return (
    <main className="rp-intro">
      <div className="rp-intro-top"><Back /></div>
      <section className="rp-hero">
        <img className="rp-mascot" src="/landing/mascot.png" width={132} height={132} alt="" />
        <span className="rp-eyebrow">{topic ? 'Topic game' : 'IOE Edition'}</span>
        <h1 className="rp-logo"><span>Red Pen</span></h1>
        {topic ? <p className="rp-badge">{topic.topic ? <b>{topic.topic}</b> : null}{topic.title}</p> : null}
        <p className="rp-tag">Catch the mistake before the examiner does.</p>
        {topicBest ? <div className="rp-best"><Stars n={topicBest.stars} /><span>Your best · {topicBest.pct}%</span></div> : null}
        <dl className="rp-facts">{facts.map(([v, k]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <button type="button" className="rp-cta rp-cta-gap" onClick={onPlay}><Flag /> {topicBest && topicBest.stars < 3 ? 'Go for 3 stars' : 'Play now'}</button>
        <ol className="rp-steps3">
          <li><i>1</i>Spot the wrong line</li>
          <li><i>2</i>Pick the fix</li>
          <li><i>3</i>Beat the clock</li>
        </ol>
      </section>
    </main>
  );
}

function Play({ round, onDone, topic: game }: { round: RedPenQuestion[]; onDone: (r: Result[]) => void; topic?: TopicGame }) {
  const topic = !!game;
  const [i, setI] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [combo, setCombo] = useState(0);
  const q = round[i];
  const kind: RoundKind = q.kind ?? 'spot';
  // the round's first step: find (spot, tap), the options (choice) or ordering (order); the clock runs only then
  const first: Step = kind === 'choice' ? 'fix' : kind === 'order' ? 'order' : 'find';
  // a topic's game is study, not a race: no rapid fire, and bigger rounds get more time
  const rapid = !topic && i >= RAPID_FROM;
  const size = kind === 'spot' ? q.lines.length : kind === 'order' ? (q.steps?.length ?? 4) + 2 : kind === 'tap' ? 5 : 3;
  const limit = rapid ? TIME_RAPID : topic ? Math.max(TIME, 20 + size * 6) : TIME;

  const [step, setStep] = useState<Step>(first);
  const [pick, setPick] = useState<number | null>(null); // line / part tapped
  const [flagged, setFlagged] = useState<number | null>(null); // committed (-1 = time ran out)
  const [opt, setOpt] = useState<number | null>(null); // option tapped
  const [placed, setPlaced] = useState<number[]>([]); // order: pool indexes, in the learner's order
  const [ok, setOk] = useState<boolean | null>(null); // the fix / option / order was right
  const [left, setLeft] = useState(limit);
  const [pop, setPop] = useState<{ n: number; key: number } | null>(null);
  const [shake, setShake] = useState(false);
  const [help, setHelp] = useState(false);
  const pointsRef = useRef(0);
  const options = useMemo(() => shuffle((kind === 'choice' ? q.options ?? [] : q.fix).map((text, k) => ({ text, right: k === 0 }))), [q, kind]);
  const pool = useMemo(() => {
    if (kind !== 'order') return [];
    const steps = (q.steps ?? []).map((text, k) => ({ text, k }));
    let s = shuffle(steps.slice());
    for (let n = 0; n < 5 && s.every((x, j) => x.k === j); n++) s = shuffle(steps.slice());
    return s;
  }, [q, kind]);
  const score = results.reduce((s, r) => s + r.points, 0) + (step !== first ? pointsRef.current : 0);

  // New question: everything at once (no writing out), clock reset.
  useEffect(() => {
    setStep(first); setPick(null); setFlagged(null); setOpt(null); setPlaced([]); setOk(null); setLeft(limit); setPop(null);
    pointsRef.current = 0;
  }, [q, limit, first]);

  useEffect(() => {
    if (step !== first || help) return; // the clock waits while How to play is open
    const t = window.setInterval(() => setLeft((s) => Math.max(0, s - 0.1)), 100);
    return () => window.clearInterval(t);
  }, [step, first, q, help]);

  // the clock ticks out loud in its last 5 seconds
  const secs = Math.ceil(left);
  useEffect(() => {
    if (step === first && !help && secs > 0 && secs <= 5 && secs < limit) sfx(secs <= 2 ? 'tock' : 'tick');
  }, [secs, step, first, help, limit]);

  const mult = Math.min(combo + 1, 3);
  const bonus = () => Math.round((left / limit) * 50);
  const hit = (pts: number, level = mult) => { pointsRef.current += pts; setPop({ n: pts, key: Date.now() }); sfx('right', level); };
  const miss = () => {
    sfx('wrong');
    setShake(true);
    window.setTimeout(() => setShake(false), 450);
    try { navigator.vibrate?.(120); } catch { /* not supported */ }
  };

  // spot / tap: commit the tapped line or part
  const flag = useCallback((k: number) => {
    const found = k === q.wrong;
    pointsRef.current = 0;
    setFlagged(k);
    if (found) hit((100 + bonus()) * mult); else miss();
    if (q.fix.length) setStep('fix');
    else { setOk(found); setCombo(found ? combo + 1 : 0); setStep('review'); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, combo, left, limit]);

  // the options: the fix of a spot/tap round, or a choice round's answer
  const check = useCallback(() => {
    const right = opt != null && options[opt].right;
    setOk(right);
    if (kind === 'choice') {
      pointsRef.current = 0;
      if (right) hit((150 + bonus()) * mult); else miss();
      setCombo(right ? combo + 1 : 0);
    } else {
      if (right) hit(50, 1); else sfx('wrong');
      setCombo(flagged === q.wrong && right ? combo + 1 : 0);
    }
    setStep('review');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opt, options, kind, combo, flagged, q, left, limit]);

  const checkOrder = useCallback(() => {
    const right = placed.length === pool.length && placed.every((p, j) => pool[p].k === j);
    pointsRef.current = 0;
    setOk(right);
    if (right) hit((150 + bonus()) * mult); else miss();
    setCombo(right ? combo + 1 : 0);
    setStep('review');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placed, pool, combo, left, limit]);

  // time's up in the first step
  useEffect(() => {
    if (step !== first || left > 0) return;
    if (first === 'find') flag(-1);
    else if (first === 'fix') check();
    else checkOrder();
  }, [left, step, first, flag, check, checkOrder]);

  const spotLike = kind === 'spot' || kind === 'tap';
  const found = spotLike ? flagged === q.wrong : !!ok;
  const good = found && !!ok;

  const next = () => {
    const r: Result = { found, fixed: !!ok, points: pointsRef.current };
    const all = [...results, r];
    if (i + 1 >= round.length) { onDone(all); return; }
    sfx('next');
    setResults(all);
    setI(i + 1);
    window.scrollTo(0, 0);
  };

  const place = (p: number) => { sfx('tap'); setPlaced((x) => (x.includes(p) ? x : [...x, p])); };
  const unplace = (p: number) => setPlaced((x) => x.filter((y) => y !== p));

  // Keyboard (desktop): 1–9 / ↑↓ pick, A–D an option, Backspace takes an ordered step back, Enter goes on.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.classList.contains('rp-back'))) return;
      if (help) { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); setHelp(false); } return; }
      if (e.key === '?') { e.preventDefault(); setHelp(true); return; }
      const n = Number(e.key);
      if (step === 'find') {
        const count = kind === 'spot' ? q.lines.length : q.figure?.type === 'flow' ? q.figure.nodes.length : q.areas?.length ?? 0;
        if (n >= 1 && n <= Math.min(9, count)) { e.preventDefault(); setPick(n - 1); }
        else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && count) { e.preventDefault(); setPick((p) => (p == null ? 0 : Math.max(0, Math.min(count - 1, p + (e.key === 'ArrowDown' ? 1 : -1))))); }
        else if (e.key === 'Enter') { e.preventDefault(); if (pick != null) flag(pick); }
      } else if (step === 'fix') {
        const k = 'abcde'.indexOf(e.key.toLowerCase());
        const idx = k >= 0 ? k : n >= 1 ? n - 1 : -1;
        if (idx >= 0 && idx < options.length) { e.preventDefault(); setOpt(idx); }
        else if (e.key === 'Enter') { e.preventDefault(); if (opt != null) check(); }
      } else if (step === 'order') {
        const rest = pool.map((_, p) => p).filter((p) => !placed.includes(p));
        if (n >= 1 && n <= rest.length) { e.preventDefault(); place(rest[n - 1]); }
        else if (e.key === 'Backspace' && placed.length) { e.preventDefault(); setPlaced((x) => x.slice(0, -1)); }
        else if (e.key === 'Enter') { e.preventDefault(); if (placed.length === pool.length) checkOrder(); }
      } else if (e.key === 'Enter') { e.preventDefault(); next(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const mqi = q.mq && game ? game.models.findIndex((m) => m.id === q.mq) : -1;
  const steps = mqi >= 0 ? round.filter((r) => r.mq === q.mq) : [];
  const stepAt = steps.indexOf(q) + 1;
  const frac = Math.max(0, left / limit);

  return (
    <main className="rp-play">
      <div className="rp-stage">
        <header className="rp-bar">
          <Back />
          <div className="rp-pips" role="progressbar" aria-valuemin={1} aria-valuemax={round.length} aria-valuenow={i + 1} aria-label={`Question ${i + 1} of ${round.length}`}>
            {round.map((r, k) => {
              const res = k < i ? results[k] : k === i && step === 'review' ? { found, fixed: !!ok } : null;
              const c = res ? (res.found && res.fixed ? 'is-good' : 'is-bad') : k === i ? 'is-now' : '';
              return <i key={r.id} className={c} data-gap={k > 0 && game?.models.length && r.mq !== round[k - 1].mq ? '' : undefined} />;
            })}
          </div>
          <div className="rp-score"><small>Score</small><b key={score}>{score}</b></div>
          <SoundButton />
          <button type="button" className="rp-help-btn" aria-label="How to play" onClick={() => setHelp(true)}>?</button>
        </header>

        <div className="rp-sub">
          <div className="rp-where">
            {mqi >= 0 ? (
              <>
                <span className="rp-mqtag">Q{mqi + 1}</span>
                <span className="rp-steps" aria-label={`Step ${stepAt} of ${steps.length}`}>{steps.map((s, k) => <i key={s.id} className={k < stepAt - 1 ? 'is-done' : k === stepAt - 1 ? 'is-now' : ''} />)}</span>
              </>
            ) : (
              <span className="rp-count"><b>{i + 1}</b>/{round.length}</span>
            )}
            {rapid && <span className="rp-rapid">Rapid fire</span>}
            {combo >= 1 && <span className="rp-combo" key={combo}>🔥 x{mult}</span>}
          </div>
          <div className={`rp-clock${step !== first ? ' is-stopped' : frac < 0.3 ? ' is-low' : frac < 0.6 ? ' is-mid' : ''}`} role="timer" aria-label={`${Math.ceil(left)} seconds left`}>
            <svg viewBox="0 0 40 40" aria-hidden="true">
              <circle className="rp-clock-bg" cx="20" cy="20" r="16" />
              <circle className="rp-clock-fg" cx="20" cy="20" r="16" style={{ strokeDashoffset: 100.53 * (1 - frac) }} />
            </svg>
            <span aria-hidden="true">{Math.ceil(left)}</span>
          </div>
        </div>

        {step !== 'review' ? (
          <p className="rp-do" key={`${q.id}-${step}`}>
            <span aria-hidden="true">{step === 'find' ? '👆' : step === 'order' ? '🔢' : '✅'}</span>
            <span>{step === 'find'
              ? kind === 'spot' ? <>Tap the line that is <b>wrong</b>, then <b>Flag it</b></> : <>Tap the <b>{q.fix.length ? 'wrong' : 'right'} part</b> on the figure, then <b>{q.fix.length ? 'Flag it' : 'Check'}</b></>
              : step === 'order' ? <>Tap the steps <b>in order</b>, first to last</>
              : kind === 'choice' ? <>Pick the <b>right answer</b> below</> : <>Pick what the {kind === 'spot' ? 'line' : 'part'} <b>should say</b></>}</span>
          </p>
        ) : null}
        <article className={`rp-sheet${shake ? ' is-shake' : ''}${q.code ? ' rp-code' : ''}${step === 'find' ? ' is-finding' : ''}`} key={q.id}>
          {q.head ? <h2 className="rp-title">{q.head}</h2> : null}
          {q.skill || q.marks ? (
            <div className="rp-sheet-head">
              <span className="rp-sheet-skill">{q.skill ?? 'Model answer'}</span>
              {q.marks ? <span className="rp-marks">{q.marks}m</span> : null}
            </div>
          ) : null}
          <p className="rp-q">{q.q}</p>
          {q.figure ? (
            <FigureView
              fig={q.figure}
              areas={q.areas}
              tap={kind === 'tap' ? { pick: step === 'find' ? pick : flagged, wrong: q.wrong, reveal: step !== 'find', onPick: step === 'find' ? setPick : undefined } : undefined}
            />
          ) : null}
          {kind === 'spot' && (
            <ul className="rp-lines" role="listbox" aria-label="Answer lines. Tap the wrong one.">
              {q.lines.map((line, k) => {
                const isWrong = k === q.wrong;
                const reveal = step !== 'find';
                const c = [
                  'rp-line',
                  step === 'find' && pick === k ? 'is-picked' : '',
                  reveal && isWrong ? 'is-wrong' : '',
                  reveal && flagged === k && !isWrong ? 'is-miss' : '',
                  reveal && !isWrong && flagged !== k ? 'is-dim' : '',
                ].join(' ');
                return (
                  <li key={k} role="option" aria-selected={pick === k}>
                    <button type="button" className={c} data-n={k + 1} disabled={step !== 'find'} onClick={() => { sfx('tap'); setPick(k); }}>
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
          )}
          {kind === 'tap' && step === 'review' && q.fix.length ? (
            <div className="rp-line rp-fixline"><span className="rp-ink">{q.fix[0]}</span><span className="rp-tick" aria-hidden="true">✓</span></div>
          ) : null}
          {kind === 'order' && (
            <ol className="rp-order">
              {step === 'review'
                ? (q.steps ?? []).map((t, j) => (
                    <li key={j} className={pool[placed[j]]?.k === j ? 'is-ok' : 'is-fix'}><span className="rp-order-n">{j + 1}</span><span className="rp-ink">{t}</span></li>
                  ))
                : pool.map((_, j) => {
                    const p = placed[j];
                    return p == null ? (
                      <li key={j} className="is-empty"><span className="rp-order-n">{j + 1}</span></li>
                    ) : (
                      <li key={j}><button type="button" onClick={() => unplace(p)}><span className="rp-order-n">{j + 1}</span><span className="rp-ink">{pool[p].text}</span><span className="rp-x" aria-label="Take back">×</span></button></li>
                    );
                  })}
            </ol>
          )}
          {step !== first && found && spotLike && <span className="rp-stamp">Caught</span>}
          {pop && <span className="rp-pop" key={pop.key}>+{pop.n}</span>}
        </article>
      </div>

      <footer className={`rp-dock is-${step}${step === 'review' ? (good ? ' is-good' : ' is-bad') : ''}`}>
        <div className="rp-dock-in">
          {step === 'find' && (
            <>
              <div className="rp-msg"><p><b className="rp-marked">{pick == null ? '' : kind === 'spot' ? `Line ${pick + 1} marked` : 'Part marked'}</b></p></div>
              <div className="rp-act">
                <button type="button" className="rp-cta" disabled={pick == null} onClick={() => pick != null && flag(pick)}><Flag /> {q.fix.length ? 'Flag it' : 'Check'}</button>
              </div>
            </>
          )}
          {step === 'fix' && (
            <>
              {kind !== 'choice' && (
                <div className={`rp-msg ${found ? 'is-good' : 'is-bad'}`}>
                  <span className="rp-msg-ico" aria-hidden="true">{found ? '✓' : '✗'}</span>
                  <p><b>{found ? 'Caught it! Now fix it' : flagged === -1 ? 'Time’s up. Fix the circled one' : 'Not that one. Fix the circled one'}</b></p>
                </div>
              )}
              <div className={`rp-chips${q.code ? ' rp-code' : ''}`} role="radiogroup" aria-label="Pick one">
                {options.map((o, k) => (
                  <button key={o.text} type="button" role="radio" aria-checked={opt === k} className={`rp-chip${opt === k ? ' is-on' : ''}`} onClick={() => { sfx('tap'); setOpt(k); }}>
                    <span className="rp-chip-k" aria-hidden="true">{'ABCDE'[k]}</span>
                    <span className={`rp-chip-t${kind === 'choice' ? '' : ' rp-hand'}`}>{o.text}</span>
                  </button>
                ))}
              </div>
              <div className="rp-act">
                <button type="button" className="rp-cta" disabled={opt == null} onClick={check}>Check</button>
              </div>
            </>
          )}
          {step === 'order' && (
            <>
              <div className="rp-chips rp-pool">
                {pool.map((s, p) => (placed.includes(p) ? null : (
                  <button key={p} type="button" className="rp-chip" onClick={() => place(p)}>
                    <span className="rp-chip-t">{s.text}</span>
                  </button>
                )))}
              </div>
              <div className="rp-act">
                {placed.length ? <button type="button" className="rp-ghost" onClick={() => setPlaced([])}>Reset</button> : null}
                <button type="button" className="rp-cta" disabled={placed.length !== pool.length} onClick={checkOrder}>Check</button>
              </div>
            </>
          )}
          {step === 'review' && (
            <>
              <div className={`rp-msg ${good ? 'is-good' : 'is-bad'}`}>
                {good ? <img className="rp-msg-mascot" src="/landing/mascot.png" width={58} height={58} alt="" /> : <span className="rp-msg-ico" aria-hidden="true">{spotLike && ok ? '½' : '✗'}</span>}
                <p>
                  {good ? <b>Spot on!</b> : <b>{spotLike && ok ? 'Good fix' : kind === 'choice' ? `Answer: ${q.options?.[0] ?? ''}` : 'Not quite'}</b>}
                  <small>{q.why}</small>
                </p>
              </div>
              <div className="rp-act">
                <button type="button" className={`rp-cta${good ? ' is-go' : ''}`} onClick={next}>{i + 1 >= round.length ? 'Results' : 'Next'}</button>
              </div>
            </>
          )}
        </div>
      </footer>
      {help && <HowToPlay kind={kind} onClose={() => setHelp(false)} />}
    </main>
  );
}

/** "?" in the play bar: the four kinds of round, the one being played first; the clock waits while it is open. */
function SoundButton() {
  const [on, setOn] = useState(soundOn);
  return (
    <button type="button" className="rp-help-btn" aria-label={on ? 'Sound off' : 'Sound on'} aria-pressed={on} onClick={() => { setSoundOn(!on); setOn(!on); }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" />
        {on ? <><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></> : <><path d="m16 9 6 6" /><path d="m22 9-6 6" /></>}
      </svg>
    </button>
  );
}

function HowToPlay({ kind, onClose }: { kind: RoundKind; onClose: () => void }) {
  const all: { k: RoundKind; icon: string; title: string; how: string }[] = [
    { k: 'spot', icon: '✍️', title: 'Find the wrong line', how: 'One line of the answer is wrong. Tap it, press Flag it, then pick what it should say.' },
    { k: 'choice', icon: '🅰️', title: 'Exam question', how: 'Read the question (and any figure), pick the right answer, press Check.' },
    { k: 'tap', icon: '👆', title: 'Tap the figure', how: 'Tap the part of the flowchart or diagram the question asks for, then press the button.' },
    { k: 'order', icon: '🔢', title: 'Put in order', how: 'Tap the steps from first to last. Tap a placed step to take it back.' },
  ];
  const list = [...all.filter((x) => x.k === kind), ...all.filter((x) => x.k !== kind)];
  return (
    <div className="rp-help" role="dialog" aria-modal="true" aria-label="How to play" onClick={onClose}>
      <div className="rp-help-card" onClick={(e) => e.stopPropagation()}>
        <h2>How to play</h2>
        <ul>
          {list.map((x) => (
            <li key={x.k} className={x.k === kind ? 'is-now' : ''}>
              <span className="rp-help-ico" aria-hidden="true">{x.icon}</span>
              <div><b>{x.title}{x.k === kind ? <em>This round</em> : null}</b><small>{x.how}</small></div>
            </li>
          ))}
        </ul>
        <p className="rp-help-foot">Faster = more points · right in a row = combo · 40% ★ · 70% ★★ · 90% ★★★</p>
        <button type="button" className="rp-cta" onClick={onClose} autoFocus>Got it</button>
      </div>
    </div>
  );
}

function rankFor(found: number, of: number) {
  const f = of ? found / of : 0;
  if (f >= 0.9) return 'Examiner’s Eye';
  if (f >= 0.7) return 'Sharp Checker';
  if (f >= 0.5) return 'Careful Student';
  return 'Getting There';
}

function Stars({ n, big }: { n: number; big?: boolean }) {
  return (
    <span className={`rp-stars${big ? ' is-big' : ''}`} role="img" aria-label={`${n} of 3 stars`}>
      {[0, 1, 2].map((k) => (
        <svg key={k} viewBox="0 0 24 24" className={k < n ? 'is-on' : ''} style={{ '--k': k } as React.CSSProperties} aria-hidden="true">
          <path d="M12 2.6l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5L2.5 9.4l6.6-.8z" />
        </svg>
      ))}
    </span>
  );
}

function Done({ results, round, best, onAgain, topic }: { results: Result[]; round: RedPenQuestion[]; best: number; onAgain: (only?: string[]) => void; topic?: TopicGame }) {
  const score = results.reduce((s, r) => s + r.points, 0);
  const cleared = clearedOf(topic, round, results);
  const left = cleared?.filter((c) => !c.cleared).map((c) => c.m.id) ?? [];
  const found = results.filter((r) => r.found).length;
  const fixed = results.filter((r) => r.fixed).length;
  const pct = percentOf(results);
  const stars = starsFor(pct);
  // a practice of only what was left is not a whole play: it doesn't set the topic's stars
  const whole = !topic || round.length >= topic.rounds.length;
  const [top] = useState(() => (topic && whole ? saveStars(topic.lessonId, pct) : topic ? bestStars(topic.lessonId) : null));
  const next = STAR_AT.find((at) => at > pct);
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${window.location.origin}/games/red-pen`;
    const text = `I scored ${pct}% (${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}) on Red Pen and caught ${found}/${results.length} hidden mistakes. Can you beat me?`;
    try {
      if (navigator.share) { await navigator.share({ title: 'Red Pen · IOE Edition', text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch { /* cancelled */ }
  };
  useEffect(() => { sfx(stars >= 1 ? 'win' : 'lose'); }, [stars]);
  const head = stars === 3 ? 'Flawless!' : stars === 2 ? 'Great job!' : stars === 1 ? 'Topic passed' : 'Keep going';
  return (
    <main className="rp-done">
      <div className="rp-intro-top"><Back /></div>
      <section className={`rp-win s${stars}`}>
        <Stars n={stars} big />
        <h1 className="rp-win-head">{head}</h1>
        {topic ? <p className="rp-win-sub">{topic.topic ? `${topic.topic} · ` : ''}{topic.title}</p> : <p className="rp-win-sub">{rankFor(found, results.length)}</p>}
        <div className="rp-pct" style={{ '--p': pct } as React.CSSProperties}>
          <b>{pct}<small>%</small></b>
          <span>scored</span>
        </div>
        <p className="rp-win-next">
          {next != null ? <><b>{next}%</b> for {starsFor(next)}★</> : null}
          {top && top.pct > pct ? <>{next != null ? ' · ' : ''}Best {top.pct}%</> : null}
          {!whole ? <> · Practice</> : null}
        </p>
      </section>
      <dl className="rp-stats">
        <div><dt>Caught</dt><dd>{found}/{results.length}</dd></div>
        <div><dt>Fixed</dt><dd>{fixed}/{results.length}</dd></div>
        <div><dt>Points</dt><dd>{score}{Math.max(best, score) > score ? <small> · best {best}</small> : null}</dd></div>
      </dl>
      {cleared ? (
        <section className="rp-mqs" aria-label="Model questions">
          <p className="rp-mqs-head">Model questions <b>{cleared.filter((c) => c.cleared).length}/{cleared.length}</b></p>
          <ul>
            {cleared.map((c) => (
              <li key={c.m.id} className={c.cleared ? 'is-ok' : 'is-left'}>
                <span className="rp-mqs-mark" aria-hidden="true">{c.cleared ? '✓' : `${c.ok}/${c.of}`}</span>
                <div>
                  <p>{c.m.q}{c.m.marks ? <small> [{c.m.marks}]</small> : null}</p>
                  {c.cleared ? null : <small>{c.miss.length ? c.miss.join(', ') : `${c.of - c.ok} step${c.of - c.ok === 1 ? '' : 's'} left`}</small>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="rp-done-btns">
        {left.length ? <button type="button" className="rp-cta" onClick={() => onAgain(left)}><Flag /> Practise the rest</button> : null}
        <button type="button" className={left.length ? 'rp-ghost' : 'rp-cta'} onClick={() => onAgain()}>{left.length ? null : <Flag />} {stars < 3 ? 'Go for 3 stars' : 'Play again'}</button>
        <button type="button" className="rp-ghost" onClick={share}>{copied ? 'Link copied' : 'Challenge a friend'}</button>
      </div>
      {topic
        ? <Link to={`/app/courses/${topic.course.slug}`} className="rp-learn">Topics →</Link>
        : EMBED
          ? <a href="/courses" target="_top" className="rp-learn">Learn these topics step by step on NanoSyllabus →</a>
          : <Link to="/courses" className="rp-learn">Learn these topics step by step on NanoSyllabus →</Link>}
    </main>
  );
}
