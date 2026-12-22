/** Red Pen game sounds: made with Web Audio on the fly (no files to download), off with the speaker button. */

export type Sfx = 'tap' | 'mark' | 'right' | 'wrong' | 'next' | 'win' | 'lose' | 'hold' | 'up' | 'beat';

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

/** A pen scratching paper: a short burst of filtered noise. */
function scratch(c: AudioContext, at: number) {
  const n = Math.floor(c.sampleRate * 0.09);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / n);
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = buf; f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 0.8; g.gain.value = 0.22;
  src.connect(f).connect(g).connect(master!);
  src.start(at);
}

/** Play a game sound. `level`: "right" / "up" = the multiplier; "beat" = 1–3, how close the end is; "mark" = the streak. */
export function sfx(kind: Sfx, level = 1) {
  if (!soundOn()) return;
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.005;
  switch (kind) {
    // the breath before a verdict: one low, soft thump, then nothing
    case 'hold': note(c, 74, t, 0.2, 'sine', 0.8, 46); break;
    // a heartbeat near the end of a run
    case 'beat': note(c, 58, t, 0.14, 'sine', 0.3 + 0.12 * level, 42); note(c, 52, t + 0.17, 0.16, 'sine', 0.2 + 0.1 * level, 38); break;
    // the multiplier goes up
    case 'up': [0, 4, 7, 12].forEach((n, k) => note(c, 392 * 2 ** ((n + 2 * level) / 12), t + 0.12 + k * 0.05, 0.16, 'triangle', 0.4)); break;
    case 'tap': note(c, 660, t, 0.06, 'triangle', 0.35); break;
    // a pen stroke on paper, and a note that climbs with the streak
    case 'mark': { scratch(c, t); const up = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][Math.min(9, Math.max(0, level - 1))]; note(c, 523.25 * 2 ** (up / 12), t + 0.03, 0.16, 'triangle', 0.34); break; }
    case 'next': note(c, 520, t, 0.07, 'triangle', 0.3); note(c, 780, t + 0.06, 0.09, 'triangle', 0.3); break;
    case 'right': {
      const up = [1, 1.122, 1.26][Math.min(2, Math.max(0, level - 1))];
      note(c, 98, t, 0.22, 'sine', 0.9, 55); // the weight under a verdict
      [523.25, 659.25, 783.99].forEach((f, k) => note(c, f * up, t + k * 0.07, 0.22, 'triangle', 0.5));
      if (level >= 3) note(c, 1046.5 * up, t + 0.21, 0.3, 'sine', 0.35);
      break;
    }
    case 'wrong': note(c, 220, t, 0.18, 'sawtooth', 0.22, 150); note(c, 155, t + 0.14, 0.26, 'sawtooth', 0.2, 110); break;
    case 'win': [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, k) => note(c, f, t + k * 0.09, k === 4 ? 0.5 : 0.2, 'triangle', 0.5)); break;
    case 'lose': [392, 349.23, 293.66].forEach((f, k) => note(c, f, t + k * 0.14, 0.24, 'triangle', 0.35)); break;
  }
}

/** A touch of vibration, where the phone has it. */
export const buzz = (ms: number | number[]) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };
