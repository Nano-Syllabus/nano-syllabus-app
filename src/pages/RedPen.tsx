// /games/red-pen: "Red Pen · IOE Edition". The player is the examiner (2026-12-16 remake, user: "line by line … tick or
// cross"): the whole answer is on the page, each line gets ✓ or ✗, and the wrong one is circled and corrected.
// The round itself is src/game/Round.tsx; this file loads a game, keeps the score and the streak, and shows the results.
// Public on purpose (no sign-in), so shared links can send anyone straight into a round. Bests stay in this browser.
// /games/red-pen?lesson=<id>: that topic's own game, made in the studio and shipped with the lesson (gameUrl, sent only
// when the lecture is open). It lists its model questions (`models`); each round clears one step of one of them (`mq`,
// `skill`). The results say which are cleared and offer the rest again.
// 2026-12-21 tickets: one wrong call fails the game ("You failed" with the reason, then back to the topic page), and
// the model questions and their rounds play in a new random order each time (options were already shuffled), so the
// answers can't be learnt as a pattern.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { pickRound, shuffle, type ModelQuestion, type RedPenQuestion, type RoundKind } from '../game/questions';
import { type Area, type Figure } from '../game/figure';
import { Round, type Miss, type Outcome } from '../game/Round';
import { planWays } from '../game/ways';
import { DemoSheet, Flame, PenCross, PenTick, Stars } from '../game/pen';
import { SITE, useSeo } from '../lib/seo';
import { useQuery } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Lesson } from '../lib/types';
import { STAR_AT, bestStars, percentOf, saveStars, starsFor } from '../game/stars';
import { setSoundOn, sfx, soundOn } from '../game/sound';
import '../game/red-pen.css';

const ROUND = 10;
const BEST_KEY = 'ns-redpen-best-v2'; // v2: scored by line and streak (2026-12-16), not by the clock
/** Right calls in a row multiply the points: ×2 from 5, ×3 from 10. */
const MULT_AT = [5, 10];
const multOf = (streak: number) => 1 + MULT_AT.filter((n) => streak >= n).length;

type Play = { round: RedPenQuestion[]; results: Outcome[]; score: number; streak: number };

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
  useSeo({ title: `Red Pen · ${l?.title ?? 'Topic game'} · ${SITE}`, description: 'Mark a worked answer line by line: tick what is right, cross out what is wrong.' });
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
      <main className="rp-page">
        <div className="rp-top"><Back /></div>
        {msg ? (
          <section className="rp-note">
            {l ? <p className="rp-over">{l.topic ? `${l.topic} · ` : ''}{l.title}</p> : null}
            <h1>{msg}</h1>
            {l?.locked ? (user ? <Link className="rp-cta" to={`/app/premium/${l.course.slug}`}>Unlock to play</Link> : <Link className="rp-cta" to={`/login?next=${encodeURIComponent(`/games/red-pen?lesson=${id}`)}`}>Sign in to play</Link>) : null}
            <Link to={course} className={l?.locked ? 'rp-learn' : 'rp-cta'}>Back to the lectures</Link>
          </section>
        ) : <p className="rp-fine is-wait" role="status">Getting the answers ready…</p>}
      </main>
    </div>
  );
}

function RedPenGame({ topic }: { topic?: TopicGame }) {
  useSeo(topic ? { title: `Red Pen · ${topic.title} · ${SITE}`, description: 'Mark a worked answer line by line: tick what is right, cross out what is wrong.' } : {
    title: `Red Pen · IOE Edition · ${SITE}`,
    description: 'You are the examiner. Mark real IOE-style answers line by line, catch the mistake and correct it. Free to play.',
  });
  const bestKey = topic ? `${BEST_KEY}:${topic.lessonId}` : BEST_KEY;
  const [screen, setScreen] = useState<'intro' | 'play' | 'done' | 'failed'>('intro');
  const [round, setRound] = useState<RedPenQuestion[]>([]);
  const [play, setPlay] = useState<Play | null>(null);
  const [best, setBest] = useState(() => readBest(bestKey));
  const [failed, setFailed] = useState<{ q: RedPenQuestion; miss?: Miss } | null>(null);
  const nav = useNavigate();

  // A new random order every play. `again` = only these rounds (what was not right last time).
  const start = (again?: RedPenQuestion[]) => {
    sfx('next');
    setRound(again ? shuffle(again.slice()) : topic ? (topic.models.length ? playOrder(topic) : shuffle(topic.rounds.slice())) : pickRound(ROUND));
    setPlay(null);
    setScreen('play');
    window.scrollTo(0, 0);
  };
  const finish = (p: Play) => {
    setPlay(p);
    if (p.score > best) {
      setBest(p.score);
      try { localStorage.setItem(bestKey, String(p.score)); } catch { /* private mode */ }
    }
    setScreen('done');
    window.scrollTo(0, 0);
  };

  // Failed: a topic's game goes back to the topic page it was opened from; the open game to its start.
  const leave = () => {
    if (!topic) { setScreen('intro'); window.scrollTo(0, 0); return; }
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) nav(-1); else nav(`/app/courses/${topic.course.slug}`, { replace: true });
  };

  return (
    <div className={EMBED ? 'rp rp-embed' : 'rp'}>
      {screen === 'intro' && <Intro best={best} onPlay={() => start()} topic={topic} />}
      {screen === 'play' && <PlayScreen round={round} onDone={finish} onFail={(f) => { setFailed(f); setScreen('failed'); window.scrollTo(0, 0); }} onQuit={() => { setScreen('intro'); window.scrollTo(0, 0); }} topic={topic} />}
      {screen === 'failed' && failed && <Failed topic={topic} q={failed.q} miss={failed.miss} onLeave={leave} />}
      {screen === 'done' && play && <Done play={play} best={best} onAgain={start} topic={topic} />}
    </div>
  );
}

/** The model questions in a random order, each one's rounds shuffled too and kept together (the rest last, shuffled). */
function playOrder(topic: TopicGame) {
  return [...shuffle(topic.models.slice()).flatMap((m) => shuffle(topic.rounds.filter((r) => r.mq === m.id))), ...shuffle(topic.rounds.filter((r) => !r.mq || !topic.models.some((m) => m.id === r.mq)))];
}

/** One wrong call ends the game. Before going back, it says why (2026-12-21, user: "give me the good learning reason
 *  why you failed before back to home"): what was done, what is right, and the question's own explanation. */
function Failed({ topic, q, miss, onLeave }: { topic?: TopicGame; q: RedPenQuestion; miss?: Miss; onLeave: () => void }) {
  useEffect(() => { sfx('lose'); }, []);
  return (
    <main className="rp-page">
      <section className="rp-note rp-failed" role="alert">
        <span className="rp-verdict-ico" aria-hidden="true"><PenCross /></span>
        <h1>You failed</h1>
        <div className="rp-why">
          <p className="rp-why-q">{q.q}</p>
          {miss ? (
            <>
              <p className="rp-why-did">{miss.did}</p>
              {miss.yours ? <p className="rp-why-yours"><PenCross /><span>{miss.yours}</span></p> : null}
              {miss.right ? <><p className="rp-why-label">{miss.rightLabel ?? 'The right answer'}</p><p className="rp-why-right"><PenTick /><span>{miss.right}</span></p></> : null}
            </>
          ) : null}
          <p className="rp-why-label">Why</p>
          <p className="rp-why-text">{q.why}</p>
        </div>
        <button type="button" className="rp-cta" onClick={onLeave}>{topic ? 'Back to the topic' : 'Try again'}</button>
      </section>
    </main>
  );
}

/** Which model questions a play cleared: every one of its rounds caught AND fixed. */
function clearedOf(topic: TopicGame | undefined, round: RedPenQuestion[], results: Outcome[]) {
  if (!topic?.models.length) return null;
  const played = topic.models.filter((m) => round.some((r) => r.mq === m.id));
  return played.map((m) => {
    const ks = round.map((r, k) => (r.mq === m.id ? k : -1)).filter((k) => k >= 0);
    const ok = ks.filter((k) => results[k]?.found && results[k]?.fixed).length;
    const miss = ks.filter((k) => !(results[k]?.found && results[k]?.fixed)).map((k) => round[k].skill).filter((x): x is string => !!x);
    return { m, of: ks.length, ok, cleared: ok === ks.length, miss };
  });
}

function Back({ onClick }: { onClick?: () => void }) {
  const nav = useNavigate();
  if (EMBED && !onClick) return null;
  return (
    <button type="button" className="rp-ico" aria-label={onClick ? 'Leave this game' : 'Back'} onClick={onClick ?? (() => (window.history.length > 1 ? nav(-1) : nav('/app/topics')))}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{onClick ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M15 18l-6-6 6-6" />}</svg>
    </button>
  );
}

function SoundButton() {
  const [on, setOn] = useState(soundOn);
  return (
    <button type="button" className="rp-ico" aria-label={on ? 'Turn sound off' : 'Turn sound on'} onClick={() => { setSoundOn(!on); setOn(!on); }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" />
        {on ? <><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></> : <><path d="m16 9 6 6" /><path d="m22 9-6 6" /></>}
      </svg>
    </button>
  );
}

function Intro({ best, onPlay, topic }: { best: number; onPlay: () => void; topic?: TopicGame }) {
  const top = topic ? bestStars(topic.lessonId) : null;
  const n = topic?.rounds.length ?? ROUND;
  const facts = [
    topic?.models.length ? `${topic.models.length} model question${topic.models.length === 1 ? '' : 's'}` : null,
    `${n} answer${n === 1 ? '' : 's'} to mark`,
    'One wrong mark ends it',
    topic ? null : 'Free',
  ].filter(Boolean).join(' · ');
  return (
    <main className="rp-page">
      <div className="rp-top"><Back /></div>
      <section className="rp-hero">
        <div className="rp-hero-say">
          <p className="rp-over">{topic ? `${topic.topic ? `${topic.topic} · ` : ''}${topic.title}` : 'IOE Edition'}</p>
          <h1 className="rp-logo">Red Pen</h1>
          <p className="rp-lead">You are the examiner. Tick each line that is right, cross out the one that is wrong.</p>
          <button type="button" className="rp-cta" onClick={onPlay}>{top && top.stars < 3 ? 'Go for 3 stars' : 'Start marking'}</button>
          <p className="rp-fine">{facts}</p>
          {top ? <p className="rp-best"><Stars n={top.stars} /> Your best: {top.pct}%</p> : best > 0 ? <p className="rp-best">Your best score: {best}</p> : null}
        </div>
        <DemoSheet />
      </section>
    </main>
  );
}

function PlayScreen({ round, onDone, onFail, onQuit, topic }: { round: RedPenQuestion[]; onDone: (p: Play) => void; onFail: (f: { q: RedPenQuestion; miss?: Miss }) => void; onQuit: () => void; topic?: TopicGame }) {
  const [i, setI] = useState(0);
  const [results, setResults] = useState<Outcome[]>([]);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [pop, setPop] = useState<{ n: number; key: number; up: boolean } | null>(null);
  const longest = useRef(0);
  const q = round[i];
  const ways = useMemo(() => planWays(round), [round]);

  const call = (good: boolean, points: number, miss?: Miss) => {
    // any wrong call fails the game (2026-12-21 ticket: "if any option is wrong, say 'you failed'")
    if (!good) { onFail({ q, miss }); return; }
    const s = streak + 1, m = multOf(s);
    longest.current = Math.max(longest.current, s);
    setStreak(s);
    setScore((x) => x + points * m);
    setPop({ n: points * m, key: performance.now(), up: MULT_AT.includes(s) });
    sfx(points >= 50 ? 'right' : 'mark', points >= 50 ? m : s);
  };
  const next = () => {
    if (i + 1 >= round.length) { onDone({ round, results, score, streak: longest.current }); return; }
    sfx('next');
    setI(i + 1);
    window.scrollTo(0, 0);
  };

  const models = topic?.models.filter((m) => round.some((r) => r.mq === m.id)) ?? [];
  const at = models.findIndex((m) => m.id === q.mq);
  // The last step of a model question, with every step right: the question is cleared.
  const cleared = (o: Outcome) => {
    if (at < 0) return null;
    const ks = round.map((r, k) => (r.mq === q.mq ? k : -1)).filter((k) => k >= 0);
    if (ks[ks.length - 1] !== i || ks.length < (topic?.rounds.filter((r) => r.mq === q.mq).length ?? 0)) return null;
    return ks.every((k) => (k === i ? o.found && o.fixed : results[k]?.found && results[k]?.fixed)) ? `Model question ${at + 1}` : null;
  };
  const mult = multOf(streak);
  const to = MULT_AT.find((n) => n > streak);

  return (
    <main className="rp-play">
      <header className="rp-bar">
        <Back onClick={onQuit} />
        <div className="rp-pips" role="progressbar" aria-valuemin={1} aria-valuemax={round.length} aria-valuenow={i + 1} aria-label={`Answer ${i + 1} of ${round.length}`}>
          {round.map((r, k) => (
            <i key={r.id} className={results[k] ? (results[k].found && results[k].fixed ? 'is-good' : 'is-bad') : k === i ? 'is-now' : ''} data-gap={k > 0 && models.length && r.mq !== round[k - 1].mq ? '' : undefined} />
          ))}
        </div>
        <SoundButton />
      </header>
      <div className="rp-sub">
        <p className="rp-where">{at >= 0 ? <>Model question <b>{at + 1}</b> of {models.length}</> : <>Answer <b>{i + 1}</b> of {round.length}</>}</p>
        <div className="rp-tally">
          {streak >= 2 ? (
            <span className={`rp-streak x${mult}`} title={to ? `${to - streak} more for ×${mult + 1}` : 'Top multiplier'}>
              <Flame /><b>{streak}</b><span className="rp-inrow">in a row</span>{mult > 1 ? <em key={mult}>×{mult}</em> : null}
            </span>
          ) : null}
          <span className="rp-score" aria-label={`Score ${score}`}><b key={score}>{score}</b>{pop ? <i key={pop.key} className={pop.up ? 'is-up' : ''}>+{pop.n}</i> : null}</span>
        </div>
      </div>
      <Round key={q.id} q={q} way={ways[i]} last={i + 1 >= round.length} cleared={cleared} onCall={call} onOutcome={(o) => setResults((r) => [...r, o])} onNext={next} />
    </main>
  );
}

const right = (r?: Outcome) => !!r && r.found && r.fixed;

function Done({ play, best, onAgain, topic }: { play: Play; best: number; onAgain: (again?: RedPenQuestion[]) => void; topic?: TopicGame }) {
  const { round, results, score, streak } = play;
  const models = clearedOf(topic, round, results);
  const missed = round.filter((_, k) => !right(results[k]));
  const again = models ? round.filter((r) => missed.includes(r) || models.some((c) => c.m.id === r.mq && !c.cleared)) : missed;
  const pct = percentOf(results), stars = starsFor(pct);
  const ok = round.length - missed.length;
  // a practice of only what was left is not a whole play: it doesn't set the topic's stars
  const whole = round.length >= (topic ? topic.rounds.length : ROUND);
  const [top] = useState(() => (topic ? (whole ? saveStars(topic.lessonId, pct) : bestStars(topic.lessonId)) : null));
  const next = STAR_AT.find((x) => x > pct);
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${window.location.origin}/games/red-pen`;
    const text = `I marked ${round.length} answers on Red Pen and got ${pct}% (${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}). Can you beat me?`;
    try {
      if (navigator.share) { await navigator.share({ title: 'Red Pen · IOE Edition', text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch { /* cancelled */ }
  };
  useEffect(() => { sfx(stars >= 1 ? 'win' : 'lose'); }, [stars]);
  return (
    <main className="rp-page is-done">
      <div className="rp-top"><Back /></div>
      <section className="rp-win">
        <Stars n={stars} big />
        <h1>{stars === 3 ? 'Nothing gets past you' : stars === 2 ? 'Sharp eye' : stars === 1 ? 'Good start' : 'Mark it once more'}</h1>
        <p className="rp-win-pct" style={{ '--p': pct } as CSSProperties}><b>{pct}%</b><i aria-hidden="true"><u />{STAR_AT.map((x) => <s key={x} style={{ left: `${x}%` }} className={pct >= x ? 'is-on' : ''} />)}</i></p>
        <p className="rp-fine">{!whole ? 'Practice round' : next != null ? `${next}% gives you ${starsFor(next)} star${starsFor(next) === 1 ? '' : 's'}` : 'All three stars'}{top && top.pct > pct ? ` · Your best: ${top.pct}%` : ''}</p>
        <dl className="rp-stats">
          <div><dt>Fully right</dt><dd>{ok}<small>/{round.length}</small></dd></div>
          <div><dt>Longest streak</dt><dd>{streak}</dd></div>
          <div><dt>{score >= best && score > 0 ? 'Best score' : 'Score'}</dt><dd>{score}</dd></div>
        </dl>
        <div className="rp-done-btns">
          {again.length && again.length < round.length ? <button type="button" className="rp-cta" onClick={() => onAgain(again)}>Practise the {again.length} left</button> : null}
          <button type="button" className={again.length && again.length < round.length ? 'rp-ghost' : 'rp-cta'} onClick={() => onAgain()}>{stars < 3 ? 'Play again' : 'Play once more'}</button>
          <button type="button" className="rp-ghost" onClick={share}>{copied ? 'Link copied' : 'Challenge a friend'}</button>
        </div>
      </section>
      {models ? (
        <section className="rp-list">
          <h2>Model questions cleared <b>{models.filter((c) => c.cleared).length} of {models.length}</b></h2>
          <ul>
            {models.map((c) => (
              <li key={c.m.id}>
                {c.cleared ? <PenTick /> : <PenCross />}
                <div><p>{c.m.q}</p>{c.cleared ? null : <small>{c.miss.length ? `Left: ${c.miss.join(', ')}` : `${c.of - c.ok} step${c.of - c.ok === 1 ? '' : 's'} left`}</small>}</div>
              </li>
            ))}
          </ul>
        </section>
      ) : missed.length ? (
        <section className="rp-list">
          <h2>Worth another look</h2>
          <ul>{missed.map((r) => <li key={r.id}><PenCross /><div><p>{r.q}</p><small>{r.why}</small></div></li>)}</ul>
        </section>
      ) : null}
      {topic
        ? <Link to={`/app/courses/${topic.course.slug}`} className="rp-learn">Back to the topics</Link>
        : EMBED
          ? <a href="/courses" target="_top" className="rp-learn">Learn these topics step by step</a>
          : <Link to="/courses" className="rp-learn">Learn these topics step by step</Link>}
    </main>
  );
}
