// Fingers on the video, as in a phone's video app (2026-12-24, user: "youtube jasto, 10 second forward, 10 second
// backward with double tap, up down slide ma volume up down"). It works on the player from outside, so every lesson
// already live has it:
//   - two taps on the left or right side of the picture: 10 s back or ahead, and 10 s more for each further tap;
//   - in full screen, a finger sliding up or down the picture: the volume. (Not in the page: there it scrolls.)
// One tap still plays and pauses; at the sides it waits a moment, to see whether a second one comes.
const STEP = 10; // seconds
const TWICE = 280; // ms: a second tap within this is a double tap
const SLOP = 14; // px a finger moves before it is a slide

const NOT_PICTURE = '.scene-ask, .scene-bar, .scene-menu, .stage3d, .annot-pad, button, a, input, select';
/** The picture under the finger, or null: a question, a button or a 3D model keeps its own touches. */
const pictureOf = (t: EventTarget | null) => (t instanceof Element && !t.closest(NOT_PICTURE) ? t.closest<HTMLElement>('.scene-stage') : null);

let note: HTMLElement | null = null;
let noteGone = 0;
/** A short word over the picture. Styled here: the player switches off every stylesheet that is not its own. */
function say(text: string, x = '50%') {
  if (!note) {
    note = document.createElement('div');
    note.className = 'ns-touch-note';
    note.setAttribute('role', 'status');
    note.style.cssText = 'position:fixed;top:50%;transform:translate(-50%,-50%);z-index:90;padding:10px 18px;border-radius:999px;background:rgba(16,20,32,.82);color:#fff;font:600 15px/1.3 Inter,system-ui,sans-serif;text-align:center;pointer-events:none;transition:opacity .2s';
    document.body.append(note);
  }
  note.textContent = text;
  note.style.left = x;
  note.style.opacity = '1';
  clearTimeout(noteGone);
  noteGone = window.setTimeout(() => { if (note) note.style.opacity = '0'; }, 700);
}

/** Press the player's own progress bar at a second of the video: it goes there, and plays on only if it was playing. */
function goTo(bar: HTMLElement, second: number, total: number) {
  const box = bar.getBoundingClientRect();
  const x = box.left + (second / total) * box.width;
  const press = (type: string) => {
    const e = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, clientY: box.top + box.height / 2 });
    Object.defineProperty(e, 'clientX', { value: x }); // not rounded: a pixel is 1-2 s on a phone
    bar.dispatchEvent(e);
  };
  const capture = Element.prototype.setPointerCapture;
  Element.prototype.setPointerCapture = () => {}; // refuses a pointer that is not a real one
  try { press('pointerdown'); } finally { Element.prototype.setPointerCapture = capture; }
  setTimeout(() => { press('pointerup'); bar.dispatchEvent(new PointerEvent('pointerout', { bubbles: true })); }, 40);
}

let last = { to: 0, at: 0, moved: 0 }; // the last skip, so quick taps add up
function skip(side: 1 | -1) {
  const bar = document.querySelector<HTMLElement>('.scene-progress');
  const total = Number(bar?.getAttribute('aria-valuemax'));
  const knob = parseFloat(bar?.querySelector<HTMLElement>('.sp-knob')?.style.left ?? '');
  if (!bar || !(total > 0) || !(knob >= 0) || document.querySelector('.scene-screen.asking')) return;
  const more = Date.now() - last.at < 900 && Math.sign(last.moved) === side;
  const from = more ? last.to : (knob / 100) * total;
  const to = Math.max(0, Math.min(total - 0.5, from + side * STEP));
  last = { to, at: Date.now(), moved: (more ? last.moved : 0) + side * STEP };
  goTo(bar, to, total);
  say(side > 0 ? `${last.moved} seconds ⏩` : `⏪ ${-last.moved} seconds`, side > 0 ? '78%' : '22%');
}

let volume = 1;
/** A sound that starts plays at the volume the finger chose. */
export const atVolume = (m: HTMLMediaElement) => { if (volume !== 1) m.volume = volume; };
/** An iPhone keeps the volume to its own buttons: a page's change is ignored there. */
const canSetVolume = (() => { try { const a = new Audio(); a.volume = 0.5; return a.volume === 0.5; } catch { return false; } })();

export function touchControls(media: Set<HTMLMediaElement>) {
  type Finger = { id: number; x: number; y: number; from: number; stage: HTMLElement; sliding: boolean; off: boolean };
  let finger: Finger | null = null;
  let touched = 0; // when a finger last pressed the picture: a mouse's clicks are left alone
  let slid = 0;
  let waiting: { timer: number; side: number } | null = null;
  let skipping = { side: 0, until: 0 }; // after a double tap, each further tap skips again
  const passed = new WeakSet<Event>();

  addEventListener('pointerdown', (e) => {
    const stage = e.pointerType === 'touch' ? pictureOf(e.target) : null;
    if (!stage) { finger = null; return; }
    if (!e.isPrimary) { if (finger) finger.off = true; return; }
    touched = Date.now();
    finger = { id: e.pointerId, x: e.clientX, y: e.clientY, from: volume, stage, sliding: false, off: !stage.closest('.scene.full') };
  }, true);
  addEventListener('pointermove', (e) => {
    const f = finger;
    if (!f || f.off || e.pointerId !== f.id) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y;
    if (!f.sliding) {
      if (Math.hypot(dx, dy) < SLOP) return;
      if (Math.abs(dy) < Math.abs(dx) * 1.5) { f.off = true; return; }
      f.sliding = true;
      f.y = e.clientY; // from here, so it does not jump
    }
    slid = Date.now();
    if (!canSetVolume) return say('Use the phone’s volume buttons');
    volume = Math.max(0, Math.min(1, f.from - (e.clientY - f.y) / (f.stage.clientHeight * 0.7)));
    for (const m of media) m.volume = volume;
    say(`Volume ${Math.round(volume * 100)}%`);
  }, true);
  const lift = () => { finger = null; };
  addEventListener('pointerup', lift, true);
  addEventListener('pointercancel', lift, true);

  addEventListener('click', (e) => {
    if (passed.has(e) || Date.now() - touched > 1000) return;
    const stage = pictureOf(e.target);
    if (!stage) return;
    const drop = () => { e.stopImmediatePropagation(); e.preventDefault(); };
    if (Date.now() - slid < 400) return drop();
    const box = stage.getBoundingClientRect(), at = (e.clientX - box.left) / box.width;
    const side = at < 0.4 ? -1 : at > 0.6 ? 1 : 0;
    const again = waiting && waiting.side === side ? waiting : null;
    if (side && (again || (skipping.side === side && Date.now() < skipping.until))) {
      if (again) clearTimeout(again.timer);
      waiting = null;
      skipping = { side, until: Date.now() + 700 };
      drop();
      return skip(side);
    }
    // A sound the browser refused waits for this very tap, and the middle has no double tap: both act at once.
    if (!side || document.querySelector('.scene-tap')) return;
    drop();
    if (waiting) clearTimeout(waiting.timer);
    const el = e.target as Element;
    const { clientX, clientY } = e;
    waiting = {
      side,
      timer: window.setTimeout(() => {
        waiting = null;
        const click = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, clientX, clientY, detail: 1 });
        passed.add(click);
        (el.isConnected ? el : document.querySelector('.scene-stage'))?.dispatchEvent(click);
      }, TWICE),
    };
  }, true);
}
