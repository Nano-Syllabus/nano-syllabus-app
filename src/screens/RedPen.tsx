// /games/red-pen: "Red Pen · IOE Edition". The player is the examiner (2026-12-16 remake, user: "line by line … tick or
// cross"): the whole answer is on the page, each line gets ✓ or ✗, and the wrong one is circled and corrected.
// The round itself is src/game/Round.tsx; this file loads a game, keeps the score and the streak, and shows the results.
// Public on purpose (no sign-in), so shared links can send anyone straight into a round. Bests stay in this browser.
// /games/red-pen?lesson=<id>: that topic's own game, made in the studio and shipped with the lesson (gameUrl, sent only
// when the lecture is open). It lists its model questions (`models`); each round clears one step of one of them (`mq`,
// `skill`).
// 2026-12-22 (user: dopamine and intensity, no extra graphics; "fill the knowledge gap"): rounds follow each other by
// themselves, a verdict comes after a silence, the last answers have a heartbeat and the last one counts double, and a
// fail shows the whole answer put right, its video, how near the end was, and starts again on the same answer.
// 2026-12-21 tickets: one wrong call fails the game ("You failed" with the reason, then back to the topic page), and
// the model questions and their rounds play in a new random order each time (options were already shuffled), so the
// answers can't be learnt as a pattern.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { QUESTIONS, shuffle, type ModelQuestion, type RedPenQuestion, type RoundKind } from '../game/questions';
import { FigureView, type Area, type Figure } from '../game/figure';
import { Round, type Miss, type Outcome } from '../game/Round';
import { someMarkings, toMarking, toMarkings, type Marking } from '../game/marking';
import { DemoSheet, PenCross, PenTick, Stars } from '../game/pen';
import { redPenSeo } from '../lib/pages';
import { SITE, useSeo } from '../lib/seo';
import { useQuery } from '../lib/api';
import { useAuth } from '../lib/auth';
import { LECTURE } from '../lib/parts';
import type { Lesson } from '../lib/types';
import { bestStars, saveStars } from '../game/stars';
import { clock, recordOf, saveRun, type Rec } from '../game/record';
import { buzz, setSoundOn, sfx, soundOn } from '../game/sound';
import '../game/red-pen.css';

const ROUND = 10;
const BEST_KEY = 'ns-redpen-best-v2'; // v2: scored by line and streak (2026-12-16), not by the clock
/** Right calls in a row multiply the points: ×2 from 5 … ×5 from 22 (a topic's game is about 20 calls). */
const MULT_AT = [5, 10, 16, 22];
const STILL = 950; // ms the page stands still on a wrong call
const multOf = (streak: number) => 1 + MULT_AT.filter((n) => streak >= n).length;

type Play = { round: Marking[]; results: Outcome[]; score: number; ms: number };
type Fail = { q: Marking; miss?: Miss; got: number; of: number; score: number };

// Played inside the landing page's phone frame (/games/red-pen?embed=1): no back button, links leave the frame.
const EMBED = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('embed');

const readBest = (key: string) => {
  try { return Number(localStorage.getItem(key)) || 0; } catch { return 0; }
};

/** A topic's game: who it is for (title, course) and its rounds. */
export type TopicGame = { lessonId: number; title: string; topic?: string; course: { slug: string; title: string }; rounds: RedPenQuestion[]; models: ModelQuestion[]; parts: NonNullable<Lesson['parts']> };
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
          const round = x && { ...x, id: `${l.id}-${k}`, subject: l.course.title, head };
          return round && toMarking(round) ? [round] : []; // only what can be marked ✓ or ✗
        });
        const models = (g.models ?? []).filter((m) => m && typeof m.id === 'string' && typeof m.q === 'string' && rounds.some((r) => r.mq === m.id));
        if (!rounds.length) setFailed(true);
        else setGame({ lessonId: l.id, title: l.title, topic: l.topic, course: l.course, rounds, models, parts: l.parts ?? [] });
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
  useSeo(topic ? { title: `Red Pen · ${topic.title} · ${SITE}`, description: 'Mark a worked answer line by line: tick what is right, cross out what is wrong.' } : redPenSeo());
  const bestKey = topic ? `${BEST_KEY}:${topic.lessonId}` : BEST_KEY;
  const [screen, setScreen] = useState<'intro' | 'play' | 'done' | 'failed'>('intro');
  const [round, setRound] = useState<Marking[]>([]);
  const [play, setPlay] = useState<Play | null>(null);
  const [best, setBest] = useState(() => readBest(bestKey));
  const [failed, setFailed] = useState<Fail | null>(null);
  const recId = topic ? String(topic.lessonId) : 'open';
  const [rec, setRec] = useState(() => recordOf(recId)); // as it was before the run on screen
  const nav = useNavigate();

  // A new random order every play. `beat` = the answer that ended the last run: it comes first, to be beaten.
  const start = (beat?: Marking) => {
    sfx('next');
    const order = topic ? (topic.models.length ? playOrder(topic) : toMarkings(shuffle(topic.rounds.slice()))) : someMarkings(QUESTIONS, ROUND);
    setRound(beat ? firstUp(order, beat) : order);
    setRec(recordOf(recId));
    setPlay(null);
    setScreen('play');
    window.scrollTo(0, 0);
  };
  const keepBest = (score: number) => {
    if (score <= best) return;
    setBest(score);
    try { localStorage.setItem(bestKey, String(score)); } catch { /* private mode */ }
  };
  const fail = (f: Fail) => {
    keepBest(f.score);
    setRec(saveRun(recId, f.got, 0));
    // a run that ended early still earns its stars, up to two: the third is only for a clean run
    if (topic) saveStars(topic.lessonId, Math.min(89, Math.round((100 * f.got) / f.of)));
    setFailed(f); setScreen('failed'); window.scrollTo(0, 0);
  };
  const finish = (p: Play) => {
    setPlay(p);
    keepBest(p.score);
    setRec(saveRun(recId, p.round.length, p.ms));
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
      {screen === 'intro' && <Intro best={best} rec={rec} onPlay={() => start()} topic={topic} />}
      {screen === 'play' && <PlayScreen key={round[0]?.id + rec.runs} round={round} best={rec} onDone={finish} onFail={fail} onQuit={() => { setScreen('intro'); window.scrollTo(0, 0); }} topic={topic} />}
      {screen === 'failed' && failed && <Failed topic={topic} f={failed} was={rec} onAgain={() => start(failed.q)} onLeave={leave} />}
      {screen === 'done' && play && <Done play={play} was={rec} onAgain={() => start()} topic={topic} />}
    </div>
  );
}

/** The model questions in a random order, each one's rounds shuffled too and kept together (the rest last, shuffled). */
function playOrder(topic: TopicGame) {
  return toMarkings([...shuffle(topic.models.slice()).flatMap((m) => shuffle(topic.rounds.filter((r) => r.mq === m.id))), ...shuffle(topic.rounds.filter((r) => !r.mq || !topic.models.some((m) => m.id === r.mq)))]);
}

/** The round that ended the last run comes first, its model question's other rounds right after it. */
function firstUp(order: Marking[], beat: Marking) {
  const kin = beat.mq ? order.filter((r) => r.id !== beat.id && r.mq === beat.mq) : [];
  return [beat, ...kin, ...order.filter((r) => r.id !== beat.id && !kin.includes(r))].slice(0, order.length);
}

/** How this run stands next to the best one, in one line: a near miss is the reason to go again. */
function nearLine(got: number, of: number, was: Rec) {
  const left = of - got;
  if (!got) return 'Read why, then beat this one.';
  if (got > was.far) return left === 1 ? 'Your best run yet. One answer from the end.' : was.runs ? 'Your best run yet.' : `${left} more to clear it.`;
  if (left === 1) return 'One answer from the end.';
  const more = was.far - got;
  return was.far >= of ? 'You have cleared this before.' : more === 0 ? 'Level with your best run.' : `Your best run got ${more} further.`;
}

/** What the player got wrong, said about this answer and not only "right" or "wrong". */
function wentWrong(q: Marking, miss: Miss) {
  if (q.single) return `${miss.did}.`;
  return miss.at === q.wrong ? `Line ${q.wrong + 1} is the wrong one, and you ticked it.` : `Line ${miss.at + 1} is right, and you crossed it out. The mistake comes later, in line ${q.wrong + 1}.`;
}

/** The video that explains this question: its own model answer when the lesson has one, else the topic's lecture. */
function videoOf(topic: TopicGame, q: RedPenQuestion) {
  const same = (t: string) => t.trim().toLowerCase();
  const model = topic.models.find((m) => m.id === q.mq);
  const part = model ? topic.parts.find((x) => x.model && same(x.title) === same(model.q)) : undefined;
  const to = `/app/watch/${topic.lessonId}`;
  if (part) return { to: `${to}?part=${encodeURIComponent(part.id)}&list=topic`, say: `Watch this answer explained${part.seconds ? ` · ${clock(part.seconds * 1000)}` : ''}` };
  return { to: topic.parts.length ? `${to}?part=${LECTURE}` : to, say: 'Watch the lecture on this' };
}

/** The whole answer as it should have been written (2026-12-22, user: "it's not filling the knowledge gap"). The wrong
 *  line is struck and its right version stands under it, so a wrong statement is never shown as something to learn. */
function Corrected({ q, miss }: { q: Marking; miss?: Miss }) {
  const code = q.code ? ' is-code' : '';
  if (q.kind === 'order') return <ol className="rp-put is-steps">{q.steps?.map((t, k) => <li key={k}><i>{k + 1}</i><span>{t}</span></li>)}</ol>;
  if (q.marked != null) {
    return (
      <div className={q.put ? '' : 'is-right-part'}>
        {q.figure ? <FigureView fig={q.figure} areas={q.areas} tap={{ pick: q.marked, wrong: q.answer!, reveal: true }} /> : null}
        {q.put ? <p className="rp-why-right"><PenTick /><span>{q.put}</span></p> : null}
      </div>
    );
  }
  if (q.kind === 'choice') return <p className={`rp-why-right${code}`}><PenTick /><span>{q.options?.[0]}</span></p>;
  return (
    <ol className={`rp-put${code}`}>
      {q.lines.map((t, k) => (
        <li key={k} className={k === q.wrong ? 'is-bad' : k > q.wrong ? 'is-after' : ''}>
          {k < q.wrong ? <PenTick /> : k === q.wrong ? <PenCross /> : <i>·</i>}
          <span>
            {k === q.wrong ? <><s>{t}</s><b>{q.fix[0]}</b></> : t}
            {miss?.at === k && k !== q.wrong ? <small>You crossed this out, but it is right</small> : null}
            {k > q.wrong && k === q.lines.length - 1 ? <small>{k === q.wrong + 1 ? 'This line' : 'These lines'} may change once the mistake is fixed</small> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** One wrong call ends the game. Before going back, it says why (2026-12-21, user: "give me the good learning reason
 *  why you failed before back to home"): what was done, what is right, and the question's own explanation. */
function Failed({ topic, f, was, onAgain, onLeave }: { topic?: TopicGame; f: Fail; was: Rec; onAgain: () => void; onLeave: () => void }) {
  const { q, miss } = f;
  useEnter(onAgain);
  const watch = topic ? videoOf(topic, q) : null;
  return (
    <main className="rp-page">
      <section className="rp-note rp-failed" role="alert">
        <span className="rp-verdict-ico" aria-hidden="true"><PenCross /></span>
        <h1>You failed</h1>
        <p className="rp-far"><b>{f.got} of {f.of}</b> answers right. {nearLine(f.got, f.of, was)}</p>
        <div className="rp-why">
          <p className="rp-why-q">{q.q}</p>
          <p className="rp-why-did">{miss ? wentWrong(q, miss) : null}</p>
          {q.single && q.marked == null && q.wrong === 0 ? <p className="rp-why-yours"><PenCross /><span>{q.lines[0]}</span></p> : null}
          <p className="rp-why-label">{q.kind === 'order' ? 'The right order' : q.single ? 'The right answer' : 'The answer, put right'}</p>
          <Corrected q={q} miss={miss} />
          <p className="rp-why-label">Why</p>
          <p className="rp-why-text">{q.why}</p>
          {watch ? <Link className="rp-learn" to={watch.to}>{watch.say}</Link> : null}
        </div>
        <div className="rp-done-btns">
          <button type="button" className="rp-cta" onClick={onAgain}>Go again</button>
          {EMBED ? null : <button type="button" className="rp-ghost" onClick={onLeave}>{topic ? 'Back to the topic' : 'Stop here'}</button>}
        </div>
      </section>
    </main>
  );
}

/** Which model questions a play cleared: every one of its rounds caught AND fixed. */
function clearedOf(topic: TopicGame | undefined, round: Marking[], results: Outcome[]) {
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

function Intro({ best, rec, onPlay, topic }: { best: number; rec: Rec; onPlay: () => void; topic?: TopicGame }) {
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
          <button type="button" className="rp-cta" onClick={onPlay}>{rec.clean ? 'Beat your time' : rec.runs ? 'Go again' : 'Start marking'}</button>
          <p className="rp-fine">{facts}</p>
          {top ? <p className="rp-best"><Stars n={top.stars} /> {rec.time ? `Your best time: ${clock(rec.time)}` : rec.far ? `Your best run: ${rec.far} of ${n}` : `Your best: ${top.pct}%`}</p> : best > 0 ? <p className="rp-best">{rec.time ? `Your best time: ${clock(rec.time)} · ` : ''}Best score: {best}</p> : null}
        </div>
        <DemoSheet />
      </section>
    </main>
  );
}

function PlayScreen({ round, best, onDone, onFail, onQuit, topic }: { round: Marking[]; best: Rec; onDone: (p: Play) => void; onFail: (f: Fail) => void; onQuit: () => void; topic?: TopicGame }) {
  const [i, setI] = useState(0);
  const [results, setResults] = useState<Outcome[]>([]);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [over, setOver] = useState(false); // a wrong call was made: the moment before "You failed"
  const began = useRef(performance.now());
  const timer = useRef(0);
  const q = round[i], last = i + 1 >= round.length;
  useEffect(() => () => clearTimeout(timer.current), []);

  const call = (good: boolean, points: number, miss?: Miss) => {
    if (over) return;
    // any wrong call fails the game (2026-12-21 ticket: "if any option is wrong, say 'you failed'"). The page stands
    // still on the mistake for a moment first, so the player sees where the run ended.
    if (!good) {
      setOver(true);
      sfx('wrong'); buzz([90, 60, 160]);
      timer.current = window.setTimeout(() => onFail({ q, miss, got: i, of: round.length, score }), STILL);
      return;
    }
    const s = streak + 1, m = multOf(s), big = points >= 50;
    setStreak(s);
    setScore((x) => x + points * m * (last ? 2 : 1)); // the last answer counts double
    sfx(big ? 'right' : 'mark', big ? m : s);
    if (MULT_AT.includes(s)) sfx('up', m);
    buzz(big ? 35 : 8);
  };
  const next = () => {
    if (over) return;
    if (last) { onDone({ round, results, score, ms: performance.now() - began.current }); return; }
    sfx('next');
    setI(i + 1);
    window.scrollTo(0, 0);
  };

  // ---- the last answers have a heartbeat; it gets quicker, and stops for the verdict of the run ----
  const left = round.length - i;
  const pulse = over || results.length >= round.length || round.length < 4 ? 0 : left === 1 ? 3 : left === 2 ? 2 : left === 3 ? 1 : 0;
  useEffect(() => {
    if (!pulse) return;
    const t = window.setInterval(() => { if (!document.hidden) sfx('beat', pulse); }, [0, 1250, 1000, 780][pulse]);
    return () => clearInterval(t);
  }, [pulse]);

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
    <main className={`rp-play${over ? ' is-over' : ''}`} {...(over ? { inert: '' } : {})}>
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
        <p className="rp-where">{last && round.length > 1 ? <b>Last one. Double points.</b> : best.far > 0 && best.far < round.length && i === best.far ? <b>Further than ever.</b>
          : at >= 0 ? <>Model question <b>{at + 1}</b> of {models.length}</> : <>Answer <b>{i + 1}</b> of {round.length}</>}</p>
        <div className="rp-tally">
          {mult > 1 || (to && to - streak <= 2) ? <span className={`rp-streak x${mult}`}>{to && to - streak <= 2 ? <small>{to - streak} to ×{mult + 1}</small> : null}{mult > 1 ? <em key={mult}>×{mult}</em> : null}</span> : null}
          <span className="rp-score" aria-label={`Score ${score}`}><b key={score}>{score}</b></span>
        </div>
      </div>
      <Round key={q.id} q={q} last={last} cleared={cleared} onCall={call} onOutcome={(o) => setResults((r) => [...r, o])} onNext={next} />
    </main>
  );
}

/** Enter does the page's main thing, also when nothing is focused. */
function useEnter(go: () => void) {
  const f = useRef(go);
  f.current = go;
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.repeat && !(e.target as HTMLElement | null)?.closest?.('button, a')) { e.preventDefault(); f.current(); } };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
}

/** Only a clean run gets here, so the score is no longer the question: the time is. `was` = the record before it. */
function Done({ play, was, onAgain, topic }: { play: Play; was: Rec; onAgain: () => void; topic?: TopicGame }) {
  const { round, results, score, ms } = play;
  const models = clearedOf(topic, round, results);
  const faster = was.time > 0 && ms < was.time;
  useEffect(() => { if (topic) saveStars(topic.lessonId, 100); sfx('win'); buzz([30, 50, 30, 50, 90]); }, [topic]);
  useEnter(onAgain);
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${window.location.origin}/games/red-pen`;
    const text = `I marked ${round.length} answers on Red Pen without one mistake, in ${clock(ms)}. Can you beat me?`;
    try {
      if (navigator.share) { await navigator.share({ title: 'Red Pen · IOE Edition', text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch { /* cancelled */ }
  };
  return (
    <main className="rp-page is-done">
      <div className="rp-top"><Back /></div>
      <section className="rp-win">
        <Stars n={3} big />
        <h1>{was.clean ? (faster ? 'Faster than ever' : 'Clean again') : 'Not one mistake'}</h1>
        <p className="rp-far">{was.clean ? (faster ? `${clock(was.time - ms)} off your best time.` : `Your best time is ${clock(was.time)}.`) : was.runs ? `It took you ${was.runs + 1} runs.` : 'On your very first run.'}</p>
        <dl className="rp-stats">
          <div><dt>Time</dt><dd>{clock(ms)}</dd></div>
          <div><dt>Answers right</dt><dd>{round.length}<small>/{round.length}</small></dd></div>
          <div><dt>Score</dt><dd>{score}</dd></div>
        </dl>
        <div className="rp-done-btns">
          <button type="button" className="rp-cta" onClick={onAgain}>Beat {clock(was.time ? Math.min(was.time, ms) : ms)}</button>
          <button type="button" className="rp-ghost" onClick={share}>{copied ? 'Link copied' : 'Challenge a friend'}</button>
        </div>
      </section>
      {models ? (
        <section className="rp-list">
          <h2>Model questions cleared <b>{models.filter((c) => c.cleared).length} of {models.length}</b></h2>
          <ul>{models.map((c) => <li key={c.m.id}><PenTick /><div><p>{c.m.q}</p></div></li>)}</ul>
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
