// The lesson frame: the sealed page every interactive lesson from a content
// release or a teacher runs in. The server sends it with
// `Content-Security-Policy: sandbox allow-scripts; connect-src 'none'; …`
// (nano-syllabus-server internal/httpapi/frame.go) and the lesson page loads
// it in <iframe sandbox="allow-scripts">, so lesson code gets an opaque
// origin: no cookies, storage, network or access to the page around it.
//
// Lesson frame protocol 1 (the same as nano-syllabus-toolkit
// engine/frame/frame.jsx, which runs `ns preview`; keep them in step):
//   frame → page  hello · shown · height {value} · progress {value 0..1} · tick {at, total, playing, asking} (once a second, seconds of the video) · complete · error {message}
//                 layout {full: bool} (the lesson asks for the whole screen) · exit {back?: bool} (the lesson's close button; a video played alone ended, or was skipped back out of) · dock {height} (a docked video's height) · ready (the player is drawn, at the video asked for) · fullscreen {on: bool} (the video's full-screen button; the page takes the real screen)
//   page → frame  init {moduleUrl, cssUrls, lesson, theme?} · theme {theme}  · fullscreen {on: bool} (the screen was given back, or the phone was turned sideways) · turned {on: bool} (the page shows the frame turned a quarter)
// Every message is { ns: 1, type, … }.
//
// Lessons import React from globalThis.__NS_HOST__ (lesson API 1), which
// this page provides with its own copy.

import * as React from 'react';
import * as ReactDOM from 'react-dom';
import * as ReactDOMClient from 'react-dom/client';
import * as jsxRuntime from 'react/jsx-runtime';
import { Component, type ComponentType, type ReactNode } from 'react';
import '../styles.css';
import './frame.css';
import { SLIDE_CSS } from './slide';
import { atVolume, touchControls } from './touch';

globalThis.__NS_HOST__ = {
  api: 1,
  modules: { react: React, 'react/jsx-runtime': jsxRuntime, 'react-dom': ReactDOM, 'react-dom/client': ReactDOMClient },
};

// Leaving the page pauses the lesson (2026-12-14, user on iPhone: "if i go out of app the sound is coming and
// sometimes not"). Every <audio>/<video> the lesson plays is remembered (the player makes them with `new Audio()`,
// outside the DOM). When the page is hidden (app switch, lock screen, another tab) and one is playing, the frame
// presses the player's own Space (its play/pause key), so the player's state stays true, then stops anything still
// playing. Lessons already built work as they are; nothing resumes by itself.
const media = new Set<HTMLMediaElement>();
let seeking = false; // on the way to the segment picked in the course's search: nothing is heard yet
const play = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
  media.add(this);
  if (seeking) this.muted = true;
  atVolume(this);
  return play.call(this);
};
// A clip that stopped coming (2026-12-25, user: "segment 1 loading mai stuck", while segment 2 played). The player asks
// for it again with load(), but at the same address, and the browser and Cloudflare both make a second request for an
// address wait for the first one, the stuck one. Asked for under another address, it is really fetched again.
let again = 0;
const load = HTMLMediaElement.prototype.load;
HTMLMediaElement.prototype.load = function (this: HTMLMediaElement) {
  const src = this.getAttribute('src');
  if (src && !/^(blob|data):/.test(src)) this.src = `${src.replace(/[?&]again=\d+$/, '')}${src.includes('?') && !/\?again=\d+$/.test(src) ? '&' : '?'}again=${++again}`;
  return load.call(this);
};
// The player drops a clip by taking its src away, which by itself leaves the download open (the length probes of a whole
// lesson piled up). load() with no src lets go of it.
HTMLMediaElement.prototype.removeAttribute = function (this: HTMLMediaElement, name: string) {
  Element.prototype.removeAttribute.call(this, name);
  if (name === 'src') { media.delete(this); load.call(this); }
};
const sounding = () => [...media].filter((m) => !m.paused && !m.ended);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden' || !sounding().length) return;
  window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
  window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
  for (const m of sounding()) m.pause(); // at once: iOS freezes a hidden page within moments
});

// Controls that never faded on phones (2026-12-15): the player keeps its bar up while the pointer rests on it, and a
// phone goes on calling the last touched button "hovered". A finger never hovers.
if (matchMedia('(hover: none)').matches) {
  const matches = Element.prototype.matches;
  Element.prototype.matches = function (this: Element, q: string) { return q === ':hover' ? false : matches.call(this, q); };
}

// The frame turned a quarter by the page (an iPhone held upright, in full screen): a browser may send the click of a
// tap to another spot than the finger's. The element under the finger gets it here, and the browser's own is dropped.
let turned = false;
let touch: { el: Element; x: number; y: number; at: number } | null = null;
let pressed = 0;
const NATIVE = 'select, input, textarea, a[href]';
addEventListener('pointerdown', (e) => {
  touch = turned && e.pointerType === 'touch' && e.isPrimary && e.target instanceof Element && !e.target.closest(NATIVE) ? { el: e.target, x: e.clientX, y: e.clientY, at: Date.now() } : null;
}, true);
addEventListener('pointercancel', () => { touch = null; }, true);
addEventListener('pointerup', (e) => {
  const t = touch;
  touch = null;
  if (!t || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 12 || Date.now() - t.at > 700) return;
  pressed = Date.now();
  // after the player's own pointerup handlers; a button drawn again meanwhile is found again at the same place
  const el = t.el.isConnected ? t.el : document.elementFromPoint(t.x, t.y);
  setTimeout(() => el?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, clientX: t.x, clientY: t.y, detail: 1 })), 0);
}, true);
addEventListener('click', (e) => {
  if (!e.isTrusted || Date.now() - pressed > 600 || (e.target instanceof Element && e.target.closest(NATIVE))) return;
  e.stopImmediatePropagation();
  e.preventDefault();
}, true);

// Opened with the phone already sideways (2026-12-24): the page says so before the player is there to hear it, and the
// video stayed small with its controls below the screen. It is said again once the player is up.
let sideways = false;
const untilPlayer = new MutationObserver(() => {
  const scene = document.querySelector('.scene');
  if (!scene) return;
  untilPlayer.disconnect();
  setTimeout(() => {
    if (sideways && !document.querySelector('.scene.full')) window.dispatchEvent(new MessageEvent('message', { source: window.parent, data: { ns: 1, type: 'fullscreen', on: true } }));
  }, 100);
});
untilPlayer.observe(document.documentElement, { subtree: true, childList: true });

touchControls(media); // after the turned frame's own taps, which it then sees like any other

// A video's name in the player's list; a model question's is its question (players since 2026-12-15).
const NAME = ':is(.pl-title, .pl-marquee)';

/**
 * Start at the segment picked in the course page's search (2026-12-15, user: "directly start from that segment").
 * Players built since then start there by themselves (lesson.part). Lessons already live have an older player: it is
 * moved by its own controls, the playlist for a model question and the progress bar for a segment of the video. The
 * picture is hidden and silent meanwhile, at most 6 s; if the segment is not found the lesson plays from its start.
 */
async function startAtSegment(title: string, nth = -1, count = 0) {
  const plain = (s?: string | null) => (s ?? '').replace(/\s*[-–—(]?\s*\b(contd|cont'?d|continued|cont)\b\.?\)?\s*$/i, '').replace(/[$\s]+/g, ' ').trim().toLowerCase();
  const want = plain(title);
  // the site keeps a question's first 160 characters
  const is = (s?: string | null) => { const name = plain(s); return name === want || (want.length > 120 && name.startsWith(want)); };
  const text = (q: string) => document.querySelector(q)?.textContent;
  // The player's list is the concept video, then the model questions in the page's order. Its names can differ from the
  // page's (2026-12-20: "Model Question 2", or none, in older lessons), so a question is found by its place when the
  // two lists are as long.
  const list = () => [...document.querySelectorAll<HTMLElement>('.pl-item')];
  const placed = () => { const all = list(), at = all.length - count + nth; return nth >= 0 && (all.length === count + 1 || all.length === count) ? all[at] : undefined; };
  const here = () => { const p = placed(); return p ? p.classList.contains('on') : is(text('.scene-chap')) || is(text(`.pl-item.on ${NAME}`)); };
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const capture = Element.prototype.setPointerCapture;
  seeking = true;
  root.style.opacity = '0';
  try {
    for (const end = Date.now() + 6000; Date.now() < end && !here(); await wait(60)) {
      const item = placed() ?? list().find((b) => is(b.querySelector(NAME)?.textContent));
      if (item) { item.click(); await wait(150); continue; }
      const bar = document.querySelector<HTMLElement>('.scene-progress');
      const breaks = bar ? [...bar.querySelectorAll<HTMLElement>('.sp-chap')] : [];
      if (!bar || !breaks.length) continue; // the clip lengths are not in yet
      const box = bar.getBoundingClientRect();
      const point = (type: string, x: number) => {
        const e = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, clientY: box.top + box.height / 2 });
        Object.defineProperty(e, 'clientX', { value: x }); // not rounded to a whole pixel (a pixel is 1-2 s on a phone)
        bar.dispatchEvent(e);
      };
      for (const b of breaks) {
        const x = box.left + (parseFloat(b.style.left) / 100) * box.width + 0.02;
        point('pointermove', x); // the bar names the segment under the pointer
        await wait(40);
        const tip = bar.querySelector('.sp-tip')?.cloneNode(true) as HTMLElement | undefined;
        tip?.querySelector('small')?.remove();
        if (!is(tip?.textContent)) continue;
        Element.prototype.setPointerCapture = () => {}; // refuses a pointer that is not a real one
        point('pointerdown', x);
        await wait(40);
        point('pointerup', x);
        await wait(150);
        break;
      }
      bar.dispatchEvent(new PointerEvent('pointerout', { bubbles: true })); // takes the name bubble away
      if (!here()) break;
    }
  } finally {
    Element.prototype.setPointerCapture = capture;
    seeking = false;
    for (const m of media) m.muted = false;
    root.style.opacity = '';
  }
}

/**
 * One video of the topic alone (2026-12-20, user: "going inside video will open that video part only nothing else"):
 * the player's list of the topic's videos is hidden, and instead of playing on into the next one the lesson closes.
 * The list stays in the page, unseen: its marked row says which video plays, in every player already live.
 */
function playAlone() {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync('.playlist { display: none !important; } .content.wide.with-list { display: block !important; }');
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}
/**
 * The video inside the page, beside the page's own playlist (2026-12-20, user: "the playlist like the youtube"): no
 * close bar or margins, the picture as wide as the frame, and the page is told how high that makes it.
 */
function dock() {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    .player > .topbar { display: none !important; }
    .player, .card.card-video .scroll, .card.card-video .content.wide { padding: 0 !important; margin: 0 !important; max-width: none !important; width: 100% !important; overflow: hidden !important; }
    .card.card-video { width: 100% !important; max-width: none !important; margin: 0 !important; }
    .card.card-video .content.wide > .figure { width: 100% !important; margin: 0 !important; }
    .card.card-video .content.wide .scene:not(.full) { border-radius: 0 !important; }
    .card.card-video .content.wide .scene:not(.full) .scene-screen:not(.asking) { aspect-ratio: 16 / 9 !important; height: auto !important; }
    .card.card-video .content.wide .scene:not(.full) .scene-screen.asking { aspect-ratio: auto !important; height: auto !important; min-height: 56.25vw !important; }
  `);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  let told = 0;
  const tell = () => {
    const scene = document.querySelector('.scene');
    if (!scene || scene.classList.contains('full')) return;
    const h = Math.ceil(scene.getBoundingClientRect().height);
    if (h && h !== told) { told = h; send({ type: 'dock', height: h }); }
  };
  const size = new ResizeObserver(tell);
  let watched: Element | null = null;
  new MutationObserver(() => {
    const scene = document.querySelector('.scene');
    if (scene && scene !== watched) { size.disconnect(); size.observe(scene); watched = scene; }
    tell();
  }).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
}
let alone = false; // the topic has other videos, and this one was opened by itself
let left = false;
const playing = () => [...document.querySelectorAll('.pl-item')].findIndex((b) => b.classList.contains('on'));
/** The video ended (`done`) or was skipped back out of: nothing of the next one is seen or heard. */
function leaveAlone(done: boolean) {
  if (left) return;
  left = true;
  root.style.opacity = '0';
  seeking = true;
  for (const m of media) { m.muted = true; m.pause(); }
  if (done) send({ type: 'complete' });
  send({ type: 'exit', back: !done });
}
function watchAlone() {
  let own = -1;
  const look = () => {
    const now = playing();
    if (now < 0) return; // no list: one video in this topic, or the player's own last screen
    if (own < 0) { own = now; alone = true; }
    else if (now !== own) leaveAlone(now > own);
  };
  look();
  new MutationObserver(look).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
}

/**
 * Where the video is, once a second (2026-12-22, for the admin's Stats page). Read from the player's own progress bar,
 * so every lesson already live reports it too. A lesson without that bar reports nothing.
 */
function tellTime() {
  if (left || seeking) return;
  const bar = document.querySelector('.scene-progress');
  const total = Number(bar?.getAttribute('aria-valuemax'));
  const at = parseFloat(bar?.querySelector<HTMLElement>('.sp-knob')?.style.left ?? '');
  if (!(total > 0) || !(at >= 0)) return;
  send({ type: 'tick', at: (at / 100) * total, total, playing: sounding().length > 0, asking: !!document.querySelector('.scene-screen.asking') });
}

type Msg = { ns: 1; type: string; [k: string]: unknown };
// The frame's size changing a lot (the page turns it a quarter on an upright iPhone, or the phone itself turns)
// re-fits the slide (2026-12-14, user: "full screen mode is like clipping things"). The player re-frames on
// window `resize`, but the turn's own resize can land before the player has laid out its full-screen view, so the
// slide stayed laid out for the old shape: narrow and tiny. Repeat the resize once things have settled. A synthetic
// event reaches only listeners and never resizes anything, so it cannot loop.
let lastSize = `${innerWidth}x${innerHeight}`;
let nudges: number[] = [];
new ResizeObserver(() => {
  const size = `${innerWidth}x${innerHeight}`;
  if (size === lastSize) return;
  lastSize = size;
  nudges.forEach(clearTimeout);
  nudges = [150, 600].map((ms) => window.setTimeout(() => window.dispatchEvent(new Event('resize')), ms));
}).observe(document.documentElement);

const send = (msg: Omit<Msg, 'ns'>) => window.parent.postMessage({ ns: 1, ...msg }, '*');

class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    send({ type: 'error', message: String(error?.message ?? error) });
  }
  render() {
    if (this.state.error) return <div className="alert alert-error">This lesson hit a problem: {this.state.error.message}</div>;
    return this.props.children;
  }
}

// The lesson's own stylesheets always stay on (2026-12-07): the topic player switches off every stylesheet outside
// its folder, and since its code moved to lessons/chunks/ (2026-12-06) that included the lesson's own CSS one folder
// up, so every live lesson played unstyled. Lessons already built keep that player, hence the guard here.
const keepOn = new MutationObserver((list) => {
  for (const r of list) if (r.target instanceof HTMLLinkElement && r.target.disabled) r.target.disabled = false;
});
const loadCss = (href: string) =>
  new Promise<void>((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = link.onerror = () => resolve();
    document.head.appendChild(link);
    keepOn.observe(link, { attributes: true, attributeFilter: ['disabled'] });
  });

const root = document.getElementById('root')!;
let booted = false;

// Fixes for the players inside lessons already live (2026-12-15; newer players have the same rules in their own CSS).
// An adopted sheet, because the player switches off every <link> and <style> that is not its own.
const PLAYER_FIXES = `
/* A question on an upright phone: the picture grows to hold every option, instead of covering the controls and
   cutting the last options off. On a phone held sideways the question scrolls clear of the controls. */
@media (max-width: 600px) {
  .card.card-video .content.wide .scene:not(.full) .scene-screen.asking,
  .card.card-video .content.wide .scene.tall:not(.full) .scene-screen.asking { aspect-ratio: auto; height: auto !important; min-height: 56.25vw !important; }
}
@media (max-height: 520px) and (orientation: landscape) {
  .scene.full .scene-screen.asking .scene-ask { overflow-y: auto; padding-bottom: 76px; }
}
/* A phone is longer than 16:9: in full screen the picture keeps its 16:9 shape, with black at the sides (2026-12-24,
   user: "side margin add gara, ratio fix rakham"). It was stretched over the whole length. */
@media (max-height: 520px) and (orientation: landscape) {
  html:has(.scene.full), html:has(.scene.full) :is(body, .player, .card, .scroll, .content.wide, .figure) { background: #000 !important; }
  .scene.full { width: min(100vw, calc(100dvh * 16 / 9)) !important; height: min(100dvh, calc(100vw * 9 / 16)) !important; margin: auto !important; inset: 0 !important; }
}
/* "Loading the sound…" says "Loading video…" (2026-12-25, user) in players built before it was renamed. */
.scene-load:not(.scene-nosound) { font-size: 0 !important; gap: 0 !important; }
.scene-load:not(.scene-nosound)::after { content: "Loading video…"; margin-left: 10px; font-size: 14px; line-height: 20px; }
/* Sliding a finger over the picture is the volume there (touch.ts), not a scroll. */
.scene.full .scene-stage { touch-action: none; }
`;
try {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(PLAYER_FIXES + SLIDE_CSS);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
} catch { /* Safari before 16.4: the lesson plays as before */ }

const setTheme = (t: unknown) => {
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
};

window.addEventListener('message', async (e: MessageEvent<Msg>) => {
  if (e.source !== window.parent) return;
  const m = e.data;
  if (!m || m.ns !== 1) return;
  if (m.type === 'theme') return setTheme(m.theme);
  if (m.type === 'turned') { turned = m.on === true; return; }
  if (m.type === 'fullscreen') { if (e.isTrusted) sideways = m.on === true; return; }
  if (m.type !== 'init' || booted) return;
  booted = true;
  setTheme(m.theme);
  try {
    const moduleUrl = String(m.moduleUrl);
    // Relative asset URLs inside the lesson resolve against its own folder.
    const base = document.createElement('base');
    base.href = new URL('.', moduleUrl).href;
    document.head.prepend(base);
    await Promise.all(((m.cssUrls as string[]) ?? []).map(loadCss));
    const mod = await import(/* @vite-ignore */ moduleUrl);
    if (typeof mod.default !== 'function') throw new Error('this lesson has no component to show');
    const only = (m.lesson as { solo?: unknown } | undefined)?.solo === true;
    if (only) try { playAlone(); } catch { /* Safari before 16.4: the list stays */ }
    if ((m.lesson as { dock?: unknown } | undefined)?.dock === true) try { dock(); } catch { /* Safari before 16.4: the player keeps its own bar */ }
    const Lesson = mod.default as ComponentType<Record<string, unknown>>;
    ReactDOMClient.createRoot(root).render(
      <Boundary>
        <Lesson
          lesson={m.lesson}
          onComplete={() => (alone ? leaveAlone(true) : send({ type: 'complete' }))}
          onProgress={(f: number) => send({ type: 'progress', value: Math.max(0, Math.min(1, Number(f) || 0)) })}
          onLayout={(l: { full?: boolean }) => send({ type: 'layout', full: l?.full === true })}
          onExit={() => send({ type: 'exit' })}
        />
      </Boundary>,
    );
    requestAnimationFrame(() => send({ type: 'shown' }));
    const picked = (m.lesson as { partTitle?: unknown } | undefined)?.partTitle;
    const { partAt, partOf } = (m.lesson ?? {}) as { partAt?: number; partOf?: number };
    if (typeof picked === 'string' && picked) await startAtSegment(picked, partAt, partOf);
    if (only) watchAlone();
    setInterval(tellTime, 1000);
    // The player is drawn, at the right video: the page takes its cover away.
    for (const end = Date.now() + 5000; Date.now() < end && !document.querySelector('.scene-stage'); ) await new Promise((r) => setTimeout(r, 30));
    requestAnimationFrame(() => requestAnimationFrame(() => send({ type: 'ready' })));
  } catch (err) {
    const message = String((err as Error)?.message ?? err);
    send({ type: 'error', message });
    const div = document.createElement('div');
    div.className = 'alert alert-error';
    div.textContent = `This lesson did not load: ${message}`;
    root.replaceChildren(div);
  }
});

let last = 0;
new ResizeObserver(() => {
  const h = Math.ceil(root.getBoundingClientRect().height);
  if (h !== last) {
    last = h;
    send({ type: 'height', value: h });
  }
}).observe(root);

send({ type: 'hello' });
