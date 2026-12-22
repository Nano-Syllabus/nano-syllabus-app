// The demo lesson's small sounds (a kick, a landing, a pen, a chime), made with Web Audio: nothing to download.
let ctx: AudioContext | null = null;
export type Sound = 'kick' | 'land' | 'tick' | 'yes' | 'no';

/** Call from a click: browsers only allow sound after one. */
export function wake() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch { /* no Web Audio: the lesson plays without these */ }
}

export function play(kind: Sound) {
  if (!ctx || ctx.state !== 'running') return;
  const c = ctx, t = c.currentTime;
  const tone = (f: number, to: number, at: number, len: number, vol: number, type: OscillatorType = 'sine') => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t + at);
    o.frequency.exponentialRampToValueAtTime(to, t + at + len);
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(vol, t + at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
    o.connect(g).connect(c.destination);
    o.start(t + at);
    o.stop(t + at + len + 0.02);
  };
  if (kind === 'kick') { tone(170, 48, 0, 0.16, 0.4); tone(900, 300, 0, 0.03, 0.08, 'triangle'); }
  else if (kind === 'land') tone(120, 60, 0, 0.12, 0.22);
  else if (kind === 'tick') tone(1250, 1050, 0, 0.05, 0.05, 'triangle');
  else if (kind === 'yes') [659, 880, 1319].forEach((f, i) => tone(f, f, i * 0.08, 0.28, 0.1, 'triangle'));
  else tone(230, 170, 0, 0.18, 0.09, 'triangle');
}
