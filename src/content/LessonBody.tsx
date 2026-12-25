// The three ways a lesson plays, shared by the lesson page (Watch) and the
// review preview of a teacher's submission (TeachPreview).
//
// Interactive lessons from content releases and teachers always run in the
// sealed lesson frame (/lesson-frame.html, see src/frame/main.tsx): an
// <iframe sandbox="allow-scripts"> with an opaque origin and no network, so
// lesson code can never touch the learner's account. Lessons compiled into
// this app (contentRef) are our own code and render in the page.

import { keepAwake } from '../lib/awake';
import { IosSteps, isIOS, isStandalone } from '../components/InstallApp';
import { Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { loadArticle } from './host';
import { getTheme, onTheme } from '../ui/theme';
import { interactives } from './registry';
import { countWatching, type Watching } from '../lib/stats';

export type PlayableLesson = {
  id: number;
  title: string;
  kind: 'video' | 'interactive' | 'article';
  durationSeconds: number;
  completed?: boolean;
  positionSeconds?: number;
  videoUrl?: string;
  posterUrl?: string;
  contentRef?: string;
  moduleUrl?: string;
  htmlUrl?: string;
  cssUrls?: string[];
  /** Open the player at this segment (its first slide's id), from the course page's search. */
  part?: string;
  /** Which of the topic's model questions `part` is (from 0), and how many it has: older players name them differently. */
  partAt?: number;
  partOf?: number;
  partTitle?: string;
  /** Only this video of the topic: no list of the others, and its end goes back to the page (`onExit`). */
  solo?: boolean;
  /** Count this viewing for the admin's Stats (the learner's pages; not a teacher's review preview). */
  counted?: boolean;
  /** The video sits in the page, beside the page's own playlist, instead of covering it. */
  dock?: boolean;
  /** Its first slide: shown in the docked video's place until the video itself is there. */
  cover?: string;
};

export type OnSave = (position: number, done: boolean) => void;

/** App-side lesson loaders (mascot screen, skeletons). Off for a test (2026-12-07, user): the lesson
 *  player draws its own loader, and two mascots showed. Set to true to bring them all back. */
export const APP_LOADERS = false;
const skeleton = (style: CSSProperties) => (APP_LOADERS ? <div className="skeleton" style={style} /> : null);

// `loader`: the page's own loading screen, shown in place of the frame's skeleton while an
// interactive lesson starts, so the learner sees one loader, not two in a row.
export function LessonBody({ lesson, onSave, onEnded, onExit, onVideoReady, onVideoError, onVideoRetry, loader }: { lesson: PlayableLesson; onSave: OnSave; onEnded?: () => void; onExit?: (back?: boolean) => void; onVideoReady?: () => void; onVideoError?: () => void; onVideoRetry?: () => void; loader?: ReactNode }) {
  if (lesson.kind === 'video') return <Player key={lesson.id} lesson={lesson} onSave={onSave} onEnded={onEnded} onVideoReady={onVideoReady} onVideoError={onVideoError} onVideoRetry={onVideoRetry} />;
  if (lesson.kind === 'article') return <Article key={lesson.id} lesson={lesson} onSave={onSave} />;
  return <Interactive key={lesson.dock ? `${lesson.id}:${lesson.part}` : lesson.id} lesson={lesson} onSave={onSave} onExit={onExit} loader={loader} />;
}

export function Unavailable({ message = "This lesson isn't available in this version of the app yet.", retry }: { message?: string; retry?: () => void }) {
  return (
    <div className="locked">
      <div className="stack">
        <p className="muted">{message}</p>
        {retry && <button className="btn" onClick={retry}>Try again</button>}
      </div>
    </div>
  );
}

/** The viewing being counted (lib/stats.ts), or null. A new one for each video opened. */
function useCounted(lesson: PlayableLesson) {
  const watching = useRef<Watching | null>(null);
  useEffect(() => {
    if (!lesson.counted) return;
    const w = (watching.current = countWatching(lesson.id, lesson.part));
    return () => {
      w.stop();
      watching.current = null;
    };
  }, [lesson.id, lesson.part, lesson.counted]);
  return watching;
}

function Player({ lesson, onSave, onEnded, onVideoReady, onVideoError, onVideoRetry }: { lesson: PlayableLesson; onSave: OnSave; onEnded?: () => void; onVideoReady?: () => void; onVideoError?: () => void; onVideoRetry?: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const watching = useCounted(lesson);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Resume where the learner left off (unless they had finished it).
  useEffect(() => {
    const v = ref.current;
    if (!v || lesson.completed || !lesson.positionSeconds) return;
    const seek = () => {
      if (lesson.positionSeconds! < v.duration - 5) v.currentTime = lesson.positionSeconds!;
    };
    if (v.readyState >= 1) seek();
    else v.addEventListener('loadedmetadata', seek, { once: true });
  }, [lesson.id, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  // Save on leaving the page too.
  useEffect(() => {
    const v = ref.current;
    return () => {
      if (v && v.currentTime > 0) onSave(v.currentTime, v.duration > 0 && v.currentTime / v.duration > 0.9);
    };
  }, [onSave]);

  if (failed) {
    return (
      <div className="player flex flex-col items-center justify-center gap-3 bg-bg-secondary p-6 text-center text-text-primary">
        <p className="font-semibold">This video couldn't load. Check your connection and try again.</p>
        <button
          type="button"
          className="ns-btn ns-btn-sm"
          onClick={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
            onVideoRetry?.();
          }}
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="player">
      <video
        key={attempt}
        ref={ref}
        src={lesson.videoUrl}
        poster={lesson.posterUrl || undefined}
        controls
        playsInline
        preload="metadata"
        autoPlay
        onLoadedData={onVideoReady}
        onError={() => {
          setFailed(true);
          onVideoError?.();
        }}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          watching.current?.tick(v.currentTime, v.duration, !v.paused);
          if (v.duration && v.currentTime / v.duration > 0.9 && !lesson.completed) onSave(v.currentTime, true);
          else onSave(v.currentTime, false);
        }}
        onPause={(e) => {
          watching.current?.tick(e.currentTarget.currentTime, e.currentTarget.duration, false);
          onSave(e.currentTarget.currentTime, false);
        }}
        onEnded={(e) => {
          watching.current?.done();
          onSave(e.currentTarget.duration, true);
          onEnded?.();
        }}
      />
    </div>
  );
}

function Interactive({ lesson, onSave, onExit, loader }: { lesson: PlayableLesson; onSave: OnSave; onExit?: (back?: boolean) => void; loader?: ReactNode }) {
  if (lesson.moduleUrl) return <SandboxedLesson lesson={lesson} onSave={onSave} onExit={onExit} loader={loader} />;
  const Built = lesson.contentRef ? interactives[lesson.contentRef] : undefined;
  if (!Built) return <Unavailable />;
  return (
    <Suspense fallback={skeleton({ aspectRatio: '16 / 9' })}>
      <Built
        onComplete={() => onSave(lesson.durationSeconds, true)}
        onProgress={(f) => onSave(f * (lesson.durationSeconds || 100), false)}
      />
    </Suspense>
  );
}

// A video's full-screen button, like a phone's video app: the real screen, on its
// side. The frame can't take these itself (the sandbox grants it nothing), so it
// asks and the page does it, within the tap that was just made in the frame.
// Resolves to true when the phone itself turned sideways. An iPhone has neither
// call (and some Android browsers refuse the lock): then the page turns the frame
// instead, see `turned` in SandboxedLesson.
async function takeScreen(el: HTMLElement | null, on: boolean): Promise<boolean> {
  const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
  // Older iPad Safari (before 16.4) has only the webkit-prefixed calls.
  type WebkitEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
  type WebkitDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | void };
  const doc = document as WebkitDoc;
  if (on) {
    const e = el as WebkitEl | null;
    try {
      await (e?.requestFullscreen ? e.requestFullscreen({ navigationUI: 'hide' }) : e?.webkitRequestFullscreen?.());
      if (!orientation?.lock) return false;
      await orientation.lock('landscape');
      return true;
    } catch {
      return false;
    }
  } else {
    try { orientation?.unlock?.(); } catch { /* not locked */ }
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else if (doc.webkitFullscreenElement) void Promise.resolve(doc.webkitExitFullscreen?.()).catch(() => {});
    return false;
  }
}

// A phone held upright. Tablets and desktop windows keep the video as it is.
const UPRIGHT_PHONE = '(orientation: portrait) and (pointer: coarse) and (max-width: 600px)';
const SIDEWAYS_PHONE = '(orientation: landscape) and (pointer: coarse) and (max-height: 520px)';

// Clicking quickly through a playlist (2026-12-25, user: "xito xito switch garda crash hunxa"): only the video stopped at
// is loaded. The first one starts at once; one opened within RUSH of the last waits SETTLE, and is never loaded if the
// learner has already gone on.
const RUSH = 700;
const SETTLE = 300;
let lastOpened = -Infinity;
/** How long a lesson may take to appear before it is fetched again by itself; after the last one the learner is told. */
const PATIENCE = [9000, 12000, 20000];

let lastDock = { width: 0, height: 0 }; // how high the docked video before this one was

/** An interactive lesson in the sealed lesson frame (lesson frame protocol 1). */
function SandboxedLesson({ lesson, onSave, onExit, loader }: { lesson: PlayableLesson; onSave: OnSave; onExit?: (back?: boolean) => void; loader?: ReactNode }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const watching = useCounted(lesson);
  const box = useRef<HTMLDivElement>(null);
  // Full screen on a phone that would not turn itself: the whole frame is turned
  // a quarter while the phone is upright, as a video app does, and goes back once
  // the phone is held sideways. Turning the frame from outside keeps every size
  // the player measures inside it true (a rotation inside the player would not).
  const [wantsSide, setWantsSide] = useState(false);
  // iPhone Safari keeps its own bars around any page (only the installed app has none): say so once a day.
  const [tip, setTip] = useState(false);
  const [steps, setSteps] = useState(false);
  const [upright, setUpright] = useState(() => matchMedia(UPRIGHT_PHONE).matches);
  const turned = wantsSide && upright;
  const wantsSideNow = useRef(false);
  wantsSideNow.current = wantsSide;
  const fullAsk = useRef(0);
  useEffect(() => {
    const mq = matchMedia(UPRIGHT_PHONE);
    const onChange = () => setUpright(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const [height, setHeight] = useState(0);
  // `layout {full}`: the lesson is a whole player (the topic player) and asks
  // for the screen, as the Electrical Machines app has it. `exit`: its close.
  // Starts full: a topic player covers the page from the first frame, so the Watch
  // template never shows behind its loading (user, 2026-11-22). A lesson that never
  // asks for the screen drops back inline once it is shown.
  const [asksFull, setFull] = useState(true);
  // Docked, the video covers the page only in its own full screen.
  const [sideways, setSideways] = useState(false); // a phone turned by hand
  const docked = !!lesson.dock && !wantsSide && !sideways;
  const full = asksFull && !docked;
  // The next video starts at the last one's height, so the page under it never jumps.
  const [dockHeight, setDockHeight] = useState(() => (lastDock.width === innerWidth ? lastDock.height : 0));
  const [ready, setReady] = useState(false); // the player is drawn, at the video that was asked for
  const askedLayout = useRef(false);
  const exit = useRef(onExit);
  exit.current = onExit;
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const tries = useRef(0); // times it was fetched again by itself
  const [settled, setSettled] = useState(() => !lesson.dock || performance.now() - lastOpened > RUSH);
  useEffect(() => {
    lastOpened = performance.now();
    if (settled) return;
    const t = window.setTimeout(() => setSettled(true), SETTLE);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useRef(onSave);
  save.current = onSave;

  useEffect(() => {
    if (!settled) return;
    setShown(false);
    setReady(false);
    let late = 0;
    setError(null);
    setFull(true);
    askedLayout.current = false;
    let inline = 0;
    let lastAt = Infinity;
    const awake = keepAwake();
    const abs = (u: string) => new URL(u, location.href).href;
    // A request that got lost holds everything after it: a new frame asks again, and keeps what already came.
    let here = false; // the lesson is on the page
    let retry = 0;
    const failed = (message: string) => {
      clearTimeout(timeout);
      if (!here && tries.current < PATIENCE.length - 1) {
        tries.current++;
        clearTimeout(retry);
        retry = window.setTimeout(() => setAttempt((n) => n + 1), 500);
        return;
      }
      setFull(false);
      setWantsSide(false);
      setError(message);
    };
    const timeout = window.setTimeout(() => failed('Check your connection, then try again.'), PATIENCE[tries.current]);
    const onMessage = (e: MessageEvent) => {
      const win = frame.current?.contentWindow;
      if (!win || e.source !== win) return;
      const m = e.data;
      if (!m || m.ns !== 1) return;
      switch (m.type) {
        case 'hello':
          win.postMessage(
            {
              ns: 1,
              type: 'init',
              moduleUrl: abs(lesson.moduleUrl!),
              cssUrls: (lesson.cssUrls ?? []).map(abs),
              lesson: { id: lesson.id, title: lesson.title, durationSeconds: lesson.durationSeconds, ...(lesson.part ? { part: lesson.part, partTitle: lesson.partTitle, partAt: lesson.partAt, partOf: lesson.partOf } : {}), ...(lesson.solo ? { solo: true } : {}), ...(lesson.dock ? { dock: true } : {}) },
              theme: getTheme(),
            },
            '*',
          );
          break;
        case 'shown':
          clearTimeout(timeout);
          here = true;
          setShown(true);
          // The player asks for the screen from an effect, just after it is shown.
          late = window.setTimeout(() => setReady(true), 8000); // whatever happens, the cover goes
          inline = window.setTimeout(() => { if (!askedLayout.current) setFull(false); }, 400);
          break;
        case 'height':
          setHeight(Math.max(0, Math.min(6000, Number(m.value) || 0)));
          break;
        case 'progress':
          save.current(Math.max(0, Math.min(1, Number(m.value) || 0)) * (lesson.durationSeconds || 100), false);
          break;
        case 'tick':
          watching.current?.tick(Number(m.at), Number(m.total), m.playing === true, m.asking === true);
          // a muted video has no sound playing, but its place moves
          if (m.playing === true || Number(m.at) > lastAt) awake.playing();
          lastAt = Number(m.at);
          break;
        case 'complete':
          watching.current?.done();
          save.current(lesson.durationSeconds, true);
          break;
        case 'layout':
          askedLayout.current = true;
          setFull(m.full === true);
          break;
        case 'exit':
          exit.current?.(m.back === true);
          break;
        case 'dock':
          setDockHeight((lastDock = { width: innerWidth, height: Math.max(0, Math.min(3000, Number(m.height) || 0)) }).height);
          break;
        case 'ready':
          setReady(true);
          break;
        case 'fullscreen': {
          const ask = ++fullAsk.current;
          if (m.on !== true) {
            setSideways(false);
            setWantsSide(false);
            setTip(false);
            void takeScreen(null, false);
            break;
          }
          if (isIOS() && !isStandalone()) {
            let last = 0;
            try { last = Number(localStorage.getItem('ns-fs-tip')) || 0; } catch { /* private mode */ }
            if (Date.now() - last > 24 * 3600 * 1000) {
              try { localStorage.setItem('ns-fs-tip', String(Date.now())); } catch { /* private mode */ }
              setTip(true);
            }
          }
          void takeScreen(box.current, true).then((phoneTurned) => {
            if (ask !== fullAsk.current) return; // closed again meanwhile
            // A granted lock turns the phone a moment later; only then is it left alone.
            window.setTimeout(() => { if (ask === fullAsk.current) setWantsSide(true); }, phoneTurned ? 700 : 0);
          });
          break;
        }
        case 'error':
          failed(String(m.message ?? 'This lesson hit a problem.'));
          break;
      }
    };
    window.addEventListener('message', onMessage);
    // The sidebar's theme toggle reaches the lesson too.
    const offTheme = onTheme((theme) => frame.current?.contentWindow?.postMessage({ ns: 1, type: 'theme', theme }, '*'));
    return () => {
      clearTimeout(timeout);
      clearTimeout(retry);
      clearTimeout(inline);
      clearTimeout(late);
      awake.stop();
      window.removeEventListener('message', onMessage);
      offTheme();
    };
  }, [lesson.id, lesson.moduleUrl, lesson.cssUrls, lesson.title, lesson.durationSeconds, attempt, settled]);

  // The screen given back (Back gesture, Esc): the video leaves full screen too.
  // Closing the lesson gives it back as well.
  useEffect(() => {
    const onChange = () => {
      const d = document as Document & { webkitFullscreenElement?: Element | null };
      if (document.fullscreenElement || d.webkitFullscreenElement) return;
      fullAsk.current++;
      setWantsSide(false);
      frame.current?.contentWindow?.postMessage({ ns: 1, type: 'fullscreen', on: false }, '*');
    };
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('webkitfullscreenchange', onChange);
      void takeScreen(null, false);
    };
  }, []);

  useEffect(() => { frame.current?.contentWindow?.postMessage({ ns: 1, type: 'turned', on: turned }, '*'); }, [turned, shown]);

  // Turning the phone by hand is the full-screen button, as in a video app (2026-12-15): sideways, the video takes the
  // whole screen with its controls over the picture; upright again, it goes back. The browser's own bars go only with a
  // tap on the button (a page may not take the real screen without one).
  useEffect(() => {
    if (!asksFull || !shown) return;
    const mq = matchMedia(SIDEWAYS_PHONE);
    const tell = (on: boolean) => { setSideways(on); frame.current?.contentWindow?.postMessage({ ns: 1, type: 'fullscreen', on }, '*'); };
    const realScreen = () => !!(document.fullscreenElement || (document as Document & { webkitFullscreenElement?: Element | null }).webkitFullscreenElement);
    const onTurn = () => {
      if (mq.matches) tell(true);
      else if (!realScreen() && !wantsSideNow.current) tell(false);
    };
    if (mq.matches) tell(true);
    mq.addEventListener('change', onTurn);
    return () => mq.removeEventListener('change', onTurn);
  }, [asksFull, shown]);

  // No page scroll behind a full-screen lesson.
  useEffect(() => {
    if (!full && !turned) return;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = prev;
    };
  }, [full, turned]);

  // An iPhone never hides its clock and battery for a page, only for a real <video> or a phone turned sideways
  // (no Fullscreen API there). The strip takes the page's colour, so behind a turned lesson the page goes black.
  useEffect(() => {
    if (!turned) return;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const els = [document.documentElement, document.body];
    const was = { theme: meta?.content, bg: els.map((e) => e.style.backgroundColor) };
    if (meta) meta.content = '#000000';
    for (const e of els) e.style.backgroundColor = '#000';
    return () => {
      if (meta && was.theme != null) meta.content = was.theme;
      els.forEach((e, i) => { e.style.backgroundColor = was.bg[i]; });
    };
  }, [turned]);

  return (
    <div ref={box} className={`lesson-frame${docked ? ' lesson-frame-docked' : ''}${full || turned ? ' lesson-frame-full' : ''}${turned ? ' lesson-frame-turned' : ''}`}>
      {error && <Unavailable message={`This lesson didn't load. ${error}`} retry={() => { tries.current = 0; setAttempt((n) => n + 1); }} />}
      {APP_LOADERS && !shown && !error && (loader ?? (full ? (
        <div className="lesson-loading" role="status" aria-label="Loading the lesson">
          {onExit ? <button type="button" className="lesson-loading-close" aria-label="Close lesson" onClick={() => exit.current?.()}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden><path d="M2 2l12 12M14 2 2 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </button> : null}
          <div className="skeleton lesson-loading-stage" />
        </div>
      ) : <div className="skeleton" style={{ aspectRatio: '16 / 9' }} />))}
      {tip && (turned || full) ? (
        <div className={`lesson-tip${turned ? ' lesson-tip-turned' : ''}`} role="status">
          <span>For the real full screen, add Nano Syllabus to your Home Screen</span>
          <button type="button" onClick={() => {
            // leave full screen first: the steps read upright, the way the phone is then held
            fullAsk.current++;
            setTip(false);
            setWantsSide(false);
            void takeScreen(null, false);
            frame.current?.contentWindow?.postMessage({ ns: 1, type: 'fullscreen', on: false }, '*');
            setSteps(true);
          }}>How</button>
          <button type="button" aria-label="Close" onClick={() => setTip(false)}>×</button>
        </div>
      ) : null}
      {docked && !error ? (
        <div aria-hidden className={`lesson-cover${ready ? ' is-gone' : ''}`}>
          {lesson.cover ? <img src={lesson.cover} alt="" /> : <span />}
          <b><i />Loading video…</b>
        </div>
      ) : null}
      {steps ? <IosSteps onClose={() => setSteps(false)} /> : null}
      {settled ? <iframe
        key={attempt}
        ref={frame}
        src="/lesson-frame.html"
        sandbox="allow-scripts"
        allow="autoplay"
        title={lesson.title}
        loading="eager"
        style={{ width: '100%', ...(docked ? (dockHeight ? { height: dockHeight } : { aspectRatio: '16 / 10' }) : { height: shown ? (full ? '100%' : height) : 0 }), border: 0, display: 'block', colorScheme: 'normal' }}
      /> : <div style={dockHeight ? { height: dockHeight } : { aspectRatio: '16 / 10' }} />}
    </div>
  );
}

// A reading: pre-rendered HTML (Markdown + math). Reaching the end of it
// counts as finishing it.
function Article({ lesson, onSave }: { lesson: PlayableLesson; onSave: OnSave }) {
  const [html, setHtml] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const end = useRef<HTMLDivElement>(null);
  const watching = useCounted(lesson);
  useEffect(() => {
    if (!lesson.htmlUrl) return;
    let live = true;
    setFailed(false);
    loadArticle(lesson.htmlUrl, lesson.cssUrls).then(
      (h) => live && setHtml(h),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [lesson.htmlUrl, lesson.cssUrls, attempt]);
  useEffect(() => {
    const el = end.current;
    if (!el || !html || lesson.completed) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        watching.current?.done();
        onSave(lesson.durationSeconds, true);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [html, lesson.completed, lesson.durationSeconds, onSave]);

  if (!lesson.htmlUrl) return <Unavailable />;
  if (failed) return <Unavailable message="This reading didn't load. Check your connection." retry={() => setAttempt((n) => n + 1)} />;
  if (html == null) return skeleton({ height: 320 });
  return (
    <div className="card">
      <article className="nk-article" dangerouslySetInnerHTML={{ __html: html }} />
      <div ref={end} aria-hidden style={{ height: 1 }} />
    </div>
  );
}
