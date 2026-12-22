// The demo lesson's player. The narration is the clock: everything on screen is drawn from the second it is at, so
// play, pause, seek and speed can never drift from the voice. At four places the lesson waits for the viewer.
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointer } from 'react';
import { Link } from 'react-router-dom';
import { boardOrigin, isHit, KICKOFF, Scenes, TARGET, type Play } from './Scenes';
import { Overlay } from './Overlay';
import { play as sound, wake, type Sound } from './sound';
import { CHAPTERS, cue, flight, line, LINES, range, SRC, STOPS, TOTAL, written, type StopId } from './timeline';
import { TALL, WIDE, World, X, type Geo } from './World';

const FRESH: Play = { guess: null, angle: 28, equal: false, shot: null, shots: [], hits: [] };
const SPEEDS = [1, 1.25, 1.5, 0.75];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Sounds that belong to a moment of the narration. */
const CUES: [number, Sound][] = [
  [KICKOFF, 'kick'], ...[30, 45, 60].map((d): [number, Sound] => [KICKOFF + flight(d), 'land']),
  ...(['kicks', 'ball', 'speed'] as const).map((w): [number, Sound] => [cue('three', w), 'tick']),
  [line('secret').from + 0.4, 'kick'], [cue('above', 'shadow') - 0.3, 'kick'], [cue('side', 'shadow') - 0.2, 'kick'], [line('both').from + 0.3, 'kick'],
  [cue('up1', 'ten') + 0.2, 'kick'], [cue('down', 'ground') + 0.1, 'land'],
  [line('ans1').to + 0.05, 'yes'], [line('ans2').to + 0.05, 'yes'], [line('recap').from, 'kick'], [line('recap').to, 'land'],
];

type IconName = 'play' | 'pause' | 'again' | 'sound' | 'mute' | 'full' | 'cc' | 'list';
const ICON: Record<IconName, string> = {
  play: 'M8 5.5v13l11-6.5z', pause: 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z',
  again: 'M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z',
  sound: 'M4 9v6h4l5 4V5L8 9zM15.5 8.5a5 5 0 0 1 0 7l1.2 1.2a6.7 6.7 0 0 0 0-9.4z', mute: 'M4 9v6h4l5 4V5L8 9zM20.5 9.6l-1.1-1.1-2 2-2-2-1.1 1.1 2 2-2 2 1.1 1.1 2-2 2 2 1.1-1.1-2-2z',
  full: 'M5 5h5v2H7v3H5zM14 5h5v5h-2V7h-3zM5 14h2v3h3v2H5zM17 14h2v5h-5v-2h3z',
  cc: 'M4 5h16v14H4zM6 7v10h12V7zM7.5 10h4v1.5H9v1h2.5V14h-4zM12.7 10h4v1.5h-2.5v1h2.5V14h-4z', list: 'M5 6h14v2H5zM5 11h14v2H5zM5 16h9v2H5z',
};
const Icon = ({ n }: { n: IconName }) => <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={ICON[n]} /></svg>;

export default function Player({ start }: { start: { to: string; label: string } }) {
  const root = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [t, setT] = useState(0);
  const [on, setOn] = useState(false); // meant to be playing
  const [begun, setBegun] = useState(false);
  const [waiting, setWaiting] = useState<StopId | null>(null);
  const [lesson, setLesson] = useState<Play>(FRESH);
  const [check, setCheck] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [speed, setSpeed] = useState(1);
  const [muted, setMuted] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [list, setList] = useState(false);
  const [canFull, setCanFull] = useState(false);
  const [tall, setTall] = useState<boolean | null>(null); // unknown on the server: both are sent, CSS shows one
  // What the frame loop reads: always the newest values, without restarting it.
  const live = useRef({ t: 0, done: new Set<StopId>(), waiting: null as StopId | null, muted: false, silent: false, busy: false });
  live.current.muted = muted;
  const ended = t >= TOTAL - 0.05;

  useEffect(() => setCanFull(document.fullscreenEnabled === true), []);
  useEffect(() => {
    const m = matchMedia('(max-aspect-ratio: 1/1)'), set = () => setTall(m.matches);
    set();
    m.addEventListener('change', set);
    return () => m.removeEventListener('change', set);
  }, []);
  const say = useCallback((s: Sound) => { if (!live.current.muted) sound(s); }, []);

  const halt = useCallback((id: StopId | null) => {
    audio.current?.pause();
    setOn(false);
    live.current.waiting = id;
    setWaiting(id);
    if (id) {
      setNote('');
      setList(false);
      setLesson((p) => ({ ...p, ...(id === 'equal' ? { angle: 28, equal: false } : id === 'game' ? { angle: 20, shot: null, shots: [], hits: [] } : {}) }));
    }
  }, []);

  const start_ = useCallback(() => {
    wake();
    setBegun(true);
    setOn(true);
    setList(false);
    const a = audio.current;
    if (!a || live.current.silent) return;
    if (Math.abs(a.currentTime - live.current.t) > 0.3) a.currentTime = live.current.t;
    // The lesson still runs, with its captions, when the sound can't be played.
    a.play().catch((e: Error) => { if (e.name !== 'AbortError') live.current.silent = true; });
  }, []);

  const seek = useCallback((to: number) => {
    const x = Math.min(TOTAL, Math.max(0, to));
    live.current.t = x;
    live.current.waiting = null;
    live.current.busy = false;
    setWaiting(null);
    setLesson((p) => ({ ...p, shot: null }));
    setT(x);
    if (audio.current && !live.current.silent) audio.current.currentTime = x;
  }, []);

  /** The viewer has answered (or skipped): carry on after a breath. */
  const carryOn = useCallback((id: StopId, after = 0) => {
    live.current.done.add(id);
    const next = () => {
      if (live.current.waiting !== id) return;
      live.current.waiting = null;
      setWaiting(null);
      start_();
    };
    if (after) window.setTimeout(next, after);
    else next();
  }, [start_]);

  const again = () => {
    live.current.done.clear();
    setLesson(FRESH);
    setCheck(null);
    seek(0);
    start_();
  };
  const toggle = useCallback(() => {
    if (live.current.waiting) return;
    if (on) halt(null);
    else if (live.current.t >= TOTAL - 0.05) again();
    else start_();
  }, [on, halt, start_]); // eslint-disable-line react-hooks/exhaustive-deps

  // The clock. The audio's own time moves in steps, so between them it is carried by the screen's clock.
  useEffect(() => {
    if (!on) return;
    let id = 0, last = performance.now(), heard = audio.current?.currentTime ?? 0;
    const frame = (now: number) => {
      const s = live.current, a = audio.current, dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      let x = s.t;
      if (s.silent || !a) x += dt * speed;
      else if (!a.paused && a.readyState > 2) {
        const h = a.currentTime;
        x += dt * speed;
        if (h !== heard && Math.abs(x - h) > 0.06) x = Math.abs(x - h) > 0.4 ? h : x + (h - x) * 0.2;
        heard = h;
      }
      const stop = STOPS.find((p) => !s.done.has(p.id) && s.t < p.at && x >= p.at);
      if (stop) x = stop.at;
      for (const [at, k] of CUES) if (s.t < at && x >= at) say(k);
      s.t = Math.min(TOTAL, x);
      setT(s.t);
      if (stop) return halt(stop.id);
      if (s.t >= TOTAL) return halt(null);
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [on, speed, halt, say]);
  useEffect(() => { if (audio.current) audio.current.playbackRate = speed; }, [speed, begun]);

  // Leaving the tab pauses: nobody wants to come back to the middle of it.
  useEffect(() => {
    const away = () => { if (document.hidden && on) halt(null); };
    document.addEventListener('visibilitychange', away);
    return () => document.removeEventListener('visibilitychange', away);
  }, [on, halt]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || el.closest('input')) return;
      if (e.key === ' ' && !el.closest('button, a')) { e.preventDefault(); toggle(); }
      else if (e.key === 'ArrowLeft' && begun) seek(live.current.t - 5);
      else if (e.key === 'ArrowRight' && begun) seek(live.current.t + 5);
      else if (e.key === 'm') setMuted((v) => !v);
      else if (e.key === 'c') setCaptions((v) => !v);
      else if (e.key === 'f') full();
      else if (e.key === 'Escape') setList(false);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [toggle, seek, begun]);

  const full = () => {
    if (!document.fullscreenEnabled) return;
    void (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen())?.catch(() => {});
  };

  /* ── turning the arrow and aiming, on the picture itself ── */
  const turn = (deg: number) => setLesson((p) => ({ ...p, angle: Math.round(Math.min(85, Math.max(5, deg))) }));
  const point = (e: RPointer<SVGSVGElement>) => {
    const el = e.currentTarget, m = el.getScreenCTM();
    if (!m || (waiting !== 'equal' && waiting !== 'game') || lesson.shot || lesson.equal) return;
    if (e.type === 'pointerdown') el.setPointerCapture(e.pointerId);
    else if (!el.hasPointerCapture(e.pointerId)) return;
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const g = el.dataset.tall ? TALL : WIDE, b = boardOrigin(g);
    const [ox, oy] = waiting === 'equal' ? [b.x, b.y] : [X(g, 0), g.gy - 17];
    if (Math.hypot(q.x - ox, oy - q.y) > 40) turn((Math.atan2(oy - q.y, q.x - ox) * 180) / Math.PI);
  };
  // Held on 45° (a degree either way) for a moment = found it.
  useEffect(() => {
    if (waiting !== 'equal' || lesson.equal || Math.abs(lesson.angle - 45) > 1) return;
    const id = window.setTimeout(() => {
      setLesson((p) => ({ ...p, angle: 45, equal: true }));
      say('yes');
      carryOn('equal', 900);
    }, 500);
    return () => clearTimeout(id);
  }, [waiting, lesson.angle, lesson.equal, carryOn, say]);

  const kick = () => {
    if (lesson.shot || waiting !== 'game') return;
    wake();
    say('kick');
    setNote('');
    const deg = lesson.angle, end = flight(deg);
    let last = performance.now(), s = 0;
    live.current.busy = true;
    const frame = (now: number) => {
      if (!live.current.busy) return;
      s = Math.min(end, s + Math.min(0.05, (now - last) / 1000) * 1.7);
      last = now;
      if (s < end) {
        setLesson((p) => ({ ...p, shot: { deg, s } }));
        requestAnimationFrame(frame);
        return;
      }
      live.current.busy = false;
      const miss = range(deg) - TARGET, ok = isHit(deg);
      const first = lesson.hits[0], both = ok && first != null && Math.abs(deg - first) > 10;
      setLesson((p) => ({ ...p, shot: both ? { deg, s: end } : null, shots: [...p.shots, deg], hits: ok && (first == null || both) ? [...p.hits, deg] : p.hits }));
      say(ok ? 'yes' : 'land');
      if (both) { setNote(`${first}° and ${deg}°. Both hit!`); carryOn('game', 1500); }
      else if (ok) setNote(first == null ? `Hit at ${deg}°! Now find the other angle.` : 'Hit again, but use a very different angle.');
      else {
        const by = `${Math.abs(miss).toFixed(1)} m too ${miss < 0 ? 'short' : 'far'}`;
        setNote(first != null ? `${by}. Hint: the two angles add up to 90°.` : lesson.shots.length >= 2 ? `${by}. Hint: remember the first three kicks.` : by);
      }
    };
    requestAnimationFrame(frame);
  };

  const now = CHAPTERS.find((c) => t < c.to) ?? CHAPTERS[CHAPTERS.length - 1];
  const said = useMemo(() => LINES.filter((l) => l.from - 0.15 <= t).pop(), [t]);
  const reading = said && t < said.to + 1.2 ? said : null;
  const text = (g: Geo) => (
    <svg data-tall={g.tall || undefined} className={g.tall ? 'dl-pic dl-tall' : 'dl-pic dl-wide'} viewBox={`0 0 ${g.W} ${g.H}`} role="img" aria-label={`${now.title}. ${reading?.words.map(written).join(' ') ?? ''}`}
      onPointerDown={(e) => { if (waiting === 'equal' || waiting === 'game') point(e); else if (begun) toggle(); }} onPointerMove={point} data-aim={waiting === 'equal' || waiting === 'game' || undefined}>
      <World g={g} marks={now.id === 'hook' || now.id === 'play'} />
      <Scenes t={begun ? t : line('watch').from + 0.42} g={g} play={lesson} waiting={waiting} />
    </svg>
  );

  const ask = waiting === 'guess' ? (
    <div className="dl-ask">
      <p><b>Which kick goes the furthest?</b></p>
      <div className="dl-picks">{[30, 45, 60].map((d) => <button key={d} type="button" className="dl-pick" onClick={() => { wake(); setLesson((p) => ({ ...p, guess: d })); say('tick'); carryOn('guess', 250); }}>{d}°</button>)}</div>
      <button type="button" className="dl-skip" onClick={() => carryOn('guess')}>Just show me</button>
    </div>
  ) : waiting === 'equal' || waiting === 'game' ? (
    <div className="dl-ask">
      <p aria-live="polite"><b>{waiting === 'equal' ? (lesson.equal ? 'Equal at 45°!' : 'Drag the arrow until both parts are equal') : note || 'Drag to aim, then kick'}</b></p>
      <div className="dl-aim">
        <input type="range" min="5" max="85" value={lesson.angle} disabled={!!lesson.shot || lesson.equal} aria-label="Angle of the kick" aria-valuetext={`${lesson.angle} degrees`} onInput={(e) => turn(+(e.target as HTMLInputElement).value)} />
        <output>{lesson.angle}°</output>
        {waiting === 'game' && <button type="button" className="ns-btn" disabled={!!lesson.shot} onClick={kick}>Kick</button>}
      </div>
      <button type="button" className="dl-skip" onClick={() => { live.current.busy = false; carryOn(waiting); }}>Skip</button>
    </div>
  ) : waiting === 'check' ? (
    <div className="dl-ask">
      <p aria-live="polite"><b>{check == null ? 'How far at 60°?' : check === 1 ? 'Correct!' : 'Not quite. Think of the turned rectangle.'}</b></p>
      <div className="dl-picks">{['17.3 m', '34.6 m', '69.3 m'].map((a, i) => (
        <button key={a} type="button" className="dl-pick" data-is={check === i ? (i === 1 ? 'yes' : 'no') : undefined} disabled={check === 1} onClick={() => { setCheck(i); say(i === 1 ? 'yes' : 'no'); if (i === 1) carryOn('check', 900); }}>{a}</button>
      ))}</div>
      <button type="button" className="dl-skip" onClick={() => carryOn('check')}>Show me</button>
    </div>
  ) : null;

  return (
    <div className="dl" ref={root}>
      <audio ref={audio} src={SRC} preload="auto" muted={muted} onError={() => { live.current.silent = true; }} />
      <div className="dl-stage">
        {tall !== true && text(WIDE)}
        {tall !== false && text(TALL)}
        <Overlay t={t} />
        {!begun && (
          <button type="button" className="dl-cover" onClick={start_}>
            <span className="dl-cover-t">Which kick goes the furthest?</span>
            <span className="dl-go"><Icon n="play" />Play the lesson</span>
            <span className="dl-cover-s">3 minutes, with sound. You kick too.</span>
          </button>
        )}
        {begun && ended && (
          <div className="dl-cover dl-end">
            <span className="dl-cover-t">Now imagine your whole syllabus like this</span>
            <span className="dl-end-b">
              <Link to={start.to} className="ns-btn ns-btn-lg">{start.label}</Link>
              <button type="button" className="dl-pick" onClick={again}>Watch again</button>
            </span>
          </div>
        )}
      </div>
      <div className="dl-dock">
        {ask ?? (captions && begun && reading && !ended ? (
          <p className="dl-cap">{reading.words.map((w, i) => <span key={i} data-said={reading.at[i] <= t + 0.05 || undefined}>{written(w)} </span>)}</p>
        ) : null)}
      </div>
      <div className="dl-bar">
        <div className="dl-track" onPointerDown={(e) => {
          const el = e.currentTarget, r = el.getBoundingClientRect(), to = (x: number) => seek(((x - r.left) / r.width) * TOTAL);
          setBegun(true);
          el.setPointerCapture(e.pointerId);
          to(e.clientX);
          el.onpointermove = (m) => to(m.clientX);
          el.onpointerup = el.onpointercancel = () => { el.onpointermove = el.onpointerup = el.onpointercancel = null; };
        }} role="slider" tabIndex={0} aria-label="Lesson time" aria-valuemin={0} aria-valuemax={Math.round(TOTAL)} aria-valuenow={Math.round(t)} aria-valuetext={`${clock(t)}, ${now.title}`}>
          {CHAPTERS.map((c) => (
            <span key={c.id} style={{ flexGrow: c.to - c.from }}><i style={{ transform: `scaleX(${Math.min(1, Math.max(0, (t - c.from) / (c.to - c.from)))})` }} /></span>
          ))}
        </div>
        <div className="dl-keys">
          <button type="button" onClick={begun ? toggle : start_} disabled={!!waiting} aria-label={ended ? 'Watch again' : on ? 'Pause' : 'Play'}><Icon n={ended ? 'again' : on ? 'pause' : 'play'} /></button>
          <span className="dl-time">{clock(t)} / {clock(TOTAL)}</span>
          <button type="button" className="dl-now" onClick={() => setList((v) => !v)} aria-expanded={list} aria-controls="dl-list"><Icon n="list" /><span>{now.title}</span></button>
          <span className="dl-gap" />
          <button type="button" onClick={() => setCaptions((v) => !v)} aria-pressed={captions} aria-label="Captions" data-off={!captions || undefined}><Icon n="cc" /></button>
          <button type="button" onClick={() => setSpeed((s) => SPEEDS[(SPEEDS.indexOf(s) + 1) % SPEEDS.length])} aria-label={`Speed ${speed}`} className="dl-speed">{speed}×</button>
          <button type="button" onClick={() => setMuted((v) => !v)} aria-label={muted ? 'Turn sound on' : 'Turn sound off'}><Icon n={muted ? 'mute' : 'sound'} /></button>
          {canFull && <button type="button" onClick={full} aria-label="Full screen"><Icon n="full" /></button>}
        </div>
        {list && (
          <ol className="dl-list" id="dl-list">
            {CHAPTERS.map((c) => <li key={c.id}><button type="button" aria-current={c === now || undefined} onClick={() => { seek(c.from + (c.from ? 0.36 : 0)); start_(); }}><span>{c.title}</span><time>{clock(c.from)}</time></button></li>)}
          </ol>
        )}
      </div>
    </div>
  );
}
