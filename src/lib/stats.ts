// What visitors open and how they watch, for the admin's Stats page (2026-12-22, user). Sends a page view per address
// and, for a video, one running summary: which 5-second steps were played, gone back to, skipped or paused at. The
// visitor is a random id this browser made up. A failure here is never seen and never slows a page.
import { LECTURE } from './parts';

const KEY = 'ns-visitor';
export const STEP = 5; // seconds; store.StatBucket on the server
const on = typeof window !== 'undefined' && !import.meta.env.DEV; // the dev server can run on live data

function uuid(): string {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

let me = '';
function visitor(): string {
  if (me) return me;
  try {
    me = localStorage.getItem(KEY) ?? '';
    if (!me) localStorage.setItem(KEY, (me = uuid()));
  } catch {
    me ||= uuid(); // storage blocked: a new visitor every load
  }
  return me;
}

function post(path: string, body: unknown) {
  if (!on) return;
  // A beacon is made for a page that is being left.
  try {
    if (navigator.sendBeacon?.(path, new Blob([JSON.stringify(body)], { type: 'application/json' }))) return;
  } catch { /* refused: send it the plain way */ }
  void fetch(path, { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});
}

const phone = () => matchMedia('(pointer: coarse) and (max-width: 600px), (pointer: coarse) and (max-height: 520px)').matches;

/** Where this visit came from: a link's utm_source, else the site before ours. */
function cameFrom(): string {
  const utm = new URLSearchParams(location.search).get('utm_source');
  if (utm) return utm.slice(0, 60);
  try { return document.referrer ? new URL(document.referrer).hostname : ''; } catch { return ''; }
}

let last = '';
export function countPage(path: string) {
  if (path === last) return;
  if (!last) stillHere();
  last = path;
  post('/api/stats/view', { path, visitor: visitor(), phone: phone(), from: cameFrom() });
}

/** An open, visible page says so once a minute and as it is left: who is online, and how long a visit lasts
 *  (2026-12-25, user). The landing page has its own copy (COUNT_SCRIPT in LiveLanding.tsx). */
function stillHere() {
  if (!on) return;
  const say = () => post('/api/stats/here', { visitor: visitor(), phone: phone() });
  setInterval(() => { if (document.visibilityState === 'visible') say(); }, 60_000);
  document.addEventListener('visibilitychange', say);
}

export type Watching = {
  /** Where the video is now, about once a second. `asking`: it waits on a question, which is not a pause. */
  tick: (at: number, total: number, playing: boolean, asking?: boolean) => void;
  done: () => void;
  stop: () => void;
};

export function countWatching(lesson: number, part: string = LECTURE): Watching {
  const s = {
    id: uuid(), lesson, part, visitor: visitor(), phone: phone(),
    seconds: 0, total: 0, at: 0, done: false, heat: [] as number[], back: [] as number[], skip: [] as number[], pause: [] as number[],
  };
  const add = (list: number[], at: number) => {
    const i = Math.floor(at / STEP);
    while (list.length <= i) list.push(0);
    list[i]++;
  };
  let step = -1; // the step being played
  let was = false; // playing at the last tick
  let ticked = 0;
  let sent = 0;
  let changed = true;
  const flush = () => {
    if (!changed) return;
    changed = false;
    sent = Date.now();
    post('/api/stats/watch', s);
  };
  const hidden = () => { if (document.visibilityState === 'hidden') { was = false; flush(); } };
  document.addEventListener('visibilitychange', hidden);
  addEventListener('pagehide', flush);
  flush(); // opened
  return {
    tick(at, total, playing, asking = false) {
      if (!(total > 0) || !(at >= 0)) return;
      const now = Date.now();
      const real = Math.min(3, ticked ? (now - ticked) / 1000 : 0);
      ticked = now;
      at = Math.min(at, total);
      const moved = at - s.at;
      const started = s.heat.length > 0;
      // Moved further than playing could (the speed goes up to 2x): the learner jumped.
      if (started && moved < -2) add(s.back, at);
      else if (started && moved > real * 2.5 + 3) add(s.skip, s.at);
      if (was && !playing && !asking && document.visibilityState === 'visible' && at < total - 2) add(s.pause, at);
      if (playing) {
        if (was) s.seconds += real;
        const i = Math.floor(Math.min(at, total - 0.01) / STEP);
        if (i !== step || moved < -2) add(s.heat, i * STEP);
        step = i;
        if (at >= total * 0.95) s.done = true;
      }
      if (playing || moved) changed = true;
      was = playing;
      s.total = total;
      s.at = at;
      if (changed && now - sent > 15_000) flush();
    },
    done() {
      if (!s.done) changed = true;
      s.done = true;
      flush();
    },
    stop() {
      flush();
      document.removeEventListener('visibilitychange', hidden);
      removeEventListener('pagehide', flush);
    },
  };
}
