// The place the demo lesson happens in: a night pitch under the mountains, and the things that fly over it.
// Two layouts of the same scene: wide (16:9) and tall (phones held upright).
import { memo } from 'react';
import { flight, range, spot } from './timeline';

export type Geo = { tall: boolean; W: number; H: number; x0: number; gy: number; s: number };
export const WIDE: Geo = { tall: false, W: 1600, H: 900, x0: 170, gy: 742, s: 30 };
export const TALL: Geo = { tall: true, W: 900, H: 1100, x0: 72, gy: 900, s: 18.8 };

export const BLUE = '#7db0ff';
export const CORAL = '#ff8fa3';
export const LIME = '#dcfa72';
export const WHITE = '#f4f7ff';
export const TINT: Record<number, string> = { 30: BLUE, 45: LIME, 60: CORAL };

export const X = (g: Geo, m: number) => g.x0 + m * g.s;
export const Y = (g: Geo, m: number) => g.gy - m * g.s;

const STARS = Array.from({ length: 70 }, (_, i) => {
  const r = (n: number) => { const x = Math.sin(i * 91.7 + n * 47.3) * 43758.5; return x - Math.floor(x); };
  return [r(1), r(2) ** 1.4 * 0.62, 0.8 + r(3) * 1.7, 0.25 + r(4) * 0.6] as const;
});
// Peaks as shares of the width and of the height above the ground: [x, y, snow]. Snow caps sit on the tallest.
const FAR: [number, number][] = [[-0.05, 0.12], [0.06, 0.25], [0.12, 0.2], [0.24, 0.43], [0.3, 0.33], [0.36, 0.38], [0.47, 0.24], [0.56, 0.35], [0.64, 0.53], [0.71, 0.4], [0.77, 0.44], [0.88, 0.25], [0.95, 0.31], [1.05, 0.14]];
const NEAR: [number, number][] = [[-0.05, 0.1], [0.08, 0.17], [0.2, 0.09], [0.34, 0.2], [0.48, 0.1], [0.62, 0.17], [0.78, 0.1], [0.92, 0.21], [1.05, 0.11]];

/** Everything that never moves; drawn once. */
export const World = memo(function World({ g, marks }: { g: Geo; marks: boolean }) {
  const { W, H, gy } = g;
  const id = g.tall ? 't' : 'w'; // both pictures are on the page at first; a hidden one's colours can't be used
  const pts = (list: [number, number][]) => list.map(([x, y]) => `${(x * W).toFixed(1)} ${(gy - y * gy).toFixed(1)}`);
  const ridge = (list: [number, number][]) => `M${pts(list).join(' L')} V${gy} H${-0.05 * W} Z`;
  const soft = NEAR.map(([x, y], i) => {
    const px = x * W, py = gy - y * gy;
    if (!i) return `M${px} ${py}`;
    const qx = NEAR[i - 1][0] * W, qy = gy - NEAR[i - 1][1] * gy, m = (px + qx) / 2;
    return `C${m} ${qy} ${m} ${py} ${px} ${py}`;
  }).join(' ');
  const cap = (i: number, d: number) => {
    const [x, y] = FAR[i], l = FAR[i - 1], r = FAR[i + 1];
    const at = (o: [number, number], k: number): [number, number] => [(x + (o[0] - x) * k) * W, gy - (y + (o[1] - y) * k) * gy];
    const [a, b] = [at(l, d), at(r, d)], top = [x * W, gy - y * gy], w = b[0] - a[0];
    return `M${top[0]} ${top[1]} L${b[0]} ${b[1]} L${a[0] + w * 0.7} ${Math.min(a[1], b[1]) - 14} L${a[0] + w * 0.5} ${Math.max(a[1], b[1]) + 4} L${a[0] + w * 0.28} ${Math.min(a[1], b[1]) - 10} L${a[0]} ${a[1]} Z`;
  };
  return (
    <>
      <defs>
        <linearGradient id={`dl-sky${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#070c1f" /><stop offset=".55" stopColor="#142457" /><stop offset=".85" stopColor="#35519f" /><stop offset="1" stopColor="#6d86c9" /></linearGradient>
        <linearGradient id={`dl-far${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3f5aa6" /><stop offset="1" stopColor="#23397c" /></linearGradient>
        <linearGradient id={`dl-near${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#172a5e" /><stop offset="1" stopColor="#101d44" /></linearGradient>
        <linearGradient id={`dl-ground${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1f5a43" /><stop offset=".25" stopColor="#123b35" /><stop offset="1" stopColor="#0a1c26" /></linearGradient>
        <radialGradient id={`dl-moon${id}`}><stop offset="0" stopColor="#fdf6d8" stopOpacity=".55" /><stop offset="1" stopColor="#fdf6d8" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width={W} height={gy + 2} fill={`url(#dl-sky${id})`} />
      {STARS.map(([x, y, r, o], i) => <circle key={i} cx={x * W} cy={y * gy} r={r} fill="#fff" opacity={o} />)}
      <circle cx={W * 0.86} cy={gy * 0.17} r={g.tall ? 110 : 150} fill={`url(#dl-moon${id})`} />
      <circle cx={W * 0.86} cy={gy * 0.17} r={g.tall ? 30 : 38} fill="#fdf6d8" />
      <path d={ridge(FAR)} fill={`url(#dl-far${id})`} />
      <g fill="#eaf0ff" opacity=".88"><path d={cap(3, 0.42)} /><path d={cap(8, 0.4)} /><path d={cap(5, 0.5)} /><path d={cap(1, 0.4)} /><path d={cap(12, 0.45)} /></g>
      <path d={`${soft} V${gy} H${-0.05 * W} Z`} fill={`url(#dl-near${id})`} />
      <rect y={gy} width={W} height={H - gy} fill={`url(#dl-ground${id})`} />
      <path d={`M0 ${gy} H${W}`} stroke="#7fd6a6" strokeWidth="3" opacity=".8" />
      {marks && [0, 10, 20, 30, 40].map((m) => (
        <g key={m} opacity=".85">
          <path d={`M${X(g, m)} ${gy} v14`} stroke="#d6e4ff" strokeWidth="3" />
          <text x={X(g, m)} y={gy + 48} textAnchor="middle" className="dl-t" fontSize="27" fill="#c5d3f5">{m ? `${m} m` : '0'}</text>
        </g>
      ))}
    </>
  );
});

export function Ball({ x, y, r = 17, spin = 0, o = 1 }: { x: number; y: number; r?: number; spin?: number; o?: number }) {
  return (
    <g transform={`translate(${x} ${y - r}) rotate(${spin})`} opacity={o}>
      <circle r={r * 2} fill="#fff" opacity=".13" />
      <circle r={r} fill="#fff" />
      <path d={`M0 ${-r * 0.42} L${r * 0.4} ${-r * 0.13} L${r * 0.25} ${r * 0.34} L${-r * 0.25} ${r * 0.34} L${-r * 0.4} ${-r * 0.13} Z`} fill="#1a2750" />
      <path d={`M0 ${-r * 0.42} V${-r} M${r * 0.4} ${-r * 0.13} L${r * 0.95} ${-r * 0.31} M${r * 0.25} ${r * 0.34} L${r * 0.59} ${r * 0.81} M${-r * 0.25} ${r * 0.34} L${-r * 0.59} ${r * 0.81} M${-r * 0.4} ${-r * 0.13} L${-r * 0.95} ${-r * 0.31}`} stroke="#1a2750" strokeWidth={r * 0.11} />
    </g>
  );
}

/** The path flown so far. */
export function Trail({ g, deg, s, color, o = 1, w = 6, dash }: { g: Geo; deg: number; s: number; color: string; o?: number; w?: number; dash?: string }) {
  if (s <= 0.01) return null;
  const n = 44, end = Math.min(s, flight(deg));
  let d = '';
  for (let i = 0; i <= n; i++) { const [x, y] = spot(deg, (end * i) / n); d += `${i ? 'L' : 'M'}${X(g, x).toFixed(1)} ${(Y(g, y) - 15).toFixed(1)}`; } // through the ball's middle
  return (
    <g fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" opacity={o}>
      {!dash && <path d={d} strokeWidth={w * 3} opacity=".16" />}
      <path d={d} strokeWidth={w} strokeDasharray={dash} />
    </g>
  );
}

/** A straight arrow from one point to another. */
export function Arrow({ x1, y1, x2, y2, color, w = 8, o = 1 }: { x1: number; y1: number; x2: number; y2: number; color: string; w?: number; o?: number }) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 3 || o <= 0) return null;
  const a = Math.atan2(y2 - y1, x2 - x1), h = Math.min(w * 3.2, len * 0.6);
  const p = (d: number, off: number) => `${x2 - Math.cos(a) * d + Math.sin(a) * off} ${y2 - Math.sin(a) * d - Math.cos(a) * off}`;
  return (
    <g opacity={o}>
      <path d={`M${x1} ${y1} L${p(h * 0.7, 0)}`} stroke={color} strokeWidth={w} strokeLinecap="round" />
      <path d={`M${x2} ${y2} L${p(h, h * 0.52)} L${p(h, -h * 0.52)} Z`} fill={color} stroke={color} strokeWidth={w * 0.4} strokeLinejoin="round" />
    </g>
  );
}

/** Where a ball came down, with how far that is. */
export function Landing({ g, deg, k, color, label = true, o = 1 }: { g: Geo; deg: number; k: number; color: string; label?: boolean; o?: number }) {
  if (k <= 0) return null;
  const x = X(g, range(deg)), nudge = g.tall ? (deg === 45 ? 11 : -34) : 0; // two landings close together on a phone
  return (
    <g opacity={o * Math.min(1, k * 2)}>
      <ellipse cx={x} cy={g.gy} rx={14 + 46 * k} ry={(14 + 46 * k) * 0.24} fill="none" stroke={color} strokeWidth="4" opacity={1 - k * 0.7} />
      <circle cx={x} cy={g.gy} r="9" fill={color} />
      {label && <text x={x + nudge} y={g.gy + 96} textAnchor="middle" className="dl-n" fontSize={g.tall ? 31 : 36} fill={color}>{range(deg).toFixed(1)} m</text>}
    </g>
  );
}
