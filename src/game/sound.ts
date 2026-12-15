/** Red Pen game sounds: made with Web Audio on the fly (no files to download), off with the speaker button. */

export type Sfx = 'tap' | 'flag' | 'right' | 'wrong' | 'tick' | 'tock' | 'next' | 'win' | 'lose';

const KEY = 'ns-redpen-sound';
let ctx: AudioContext | null = null;
let master: GainNode | null = null;

export function soundOn(): boolean {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}
export function setSoundOn(on: boolean) {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* private mode */ }
  if (on) sfx('tap');
}

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** One note: a shaped oscillator with a quick attack and a soft tail. */
function note(c: AudioContext, freq: number, at: number, dur: number, type: OscillatorType = 'sine', vol = 1, slideTo?: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(master!);
  o.start(at);
  o.stop(at + dur + 0.02);
}

/** Play a game sound. `level` raises the "right" chime with the combo (1–3). */
export function sfx(kind: Sfx, level = 1) {
  if (!soundOn()) return;
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.005;
  switch (kind) {
    case 'tap': note(c, 660, t, 0.06, 'triangle', 0.35); break;
    case 'flag': note(c, 320, t, 0.09, 'square', 0.18, 520); break;
    case 'next': note(c, 520, t, 0.07, 'triangle', 0.3); note(c, 780, t + 0.06, 0.09, 'triangle', 0.3); break;
    case 'tick': note(c, 1200, t, 0.04, 'square', 0.12); break;
    case 'tock': note(c, 900, t, 0.05, 'square', 0.16); break;
    case 'right': {
      const up = [1, 1.122, 1.26][Math.min(2, Math.max(0, level - 1))];
      [523.25, 659.25, 783.99].forEach((f, k) => note(c, f * up, t + k * 0.07, 0.22, 'triangle', 0.5));
      if (level >= 3) note(c, 1046.5 * up, t + 0.21, 0.3, 'sine', 0.35);
      break;
    }
    case 'wrong': note(c, 220, t, 0.18, 'sawtooth', 0.22, 150); note(c, 155, t + 0.14, 0.26, 'sawtooth', 0.2, 110); break;
    case 'win': [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, k) => note(c, f, t + k * 0.09, k === 4 ? 0.5 : 0.2, 'triangle', 0.5)); break;
    case 'lose': [392, 349.23, 293.66].forEach((f, k) => note(c, f, t + k * 0.14, 0.24, 'triangle', 0.35)); break;
  }
}
