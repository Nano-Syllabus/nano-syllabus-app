// What the demo lesson draws at any moment. Every scene is a plain function of the clock `t` (seconds into the
// narration), so playing, seeking and pausing all show the same picture. Blue = sideways, coral = upward, lime = the
// flight itself, in every scene.
import type { ReactNode } from 'react';
import { CHAPTERS, clamp, cue, flight, GRAV, go, line, mix, range, run, side, spot, U, up } from './timeline';
import { Arrow, Ball, BLUE, CORAL, Landing, LIME, TINT, Trail, WHITE, X, Y, type Geo } from './World';

/** What the viewer has done at the places where the lesson waits. */
export type Play = {
  guess: number | null;
  angle: number; // the arrow being turned, and the kick being aimed
  equal: boolean;
  shot: { deg: number; s: number } | null; // the ball in the air now
  shots: number[]; // angles kicked so far
  hits: number[];
};
type P = { t: number; g: Geo; play: Play; waiting: string | null };

const T = ({ x, y, size = 34, fill = WHITE, o = 1, anchor = 'start', cls = 'dl-t', children }: { x: number; y: number; size?: number; fill?: string; o?: number; anchor?: string; cls?: string; children: ReactNode }) =>
  o <= 0 ? null : <text x={x} y={y} fontSize={size} fill={fill} opacity={o} textAnchor={anchor as 'start'} className={cls}>{children}</text>;
const V = ({ children }: { children: ReactNode }) => <tspan className="dl-v">{children}</tspan>;

/** The one sentence at the top of the picture. */
function Head({ g, o, children }: { g: Geo; o: number; children: ReactNode }) {
  return <T x={g.W / 2} y={(g.tall ? 92 : 98) + (1 - o) * 14} size={g.tall ? 46 : 52} anchor="middle" cls="dl-d" o={o}>{children}</T>;
}
const during = (t: number, a: number, b: number, f = 0.35) => Math.min(go(t, a, f), 1 - go(t, b - f, f));

/* 1 ── three kicks ─────────────────────────────────────────────────────── */
export const KICKOFF = cue('watch', 'watch') + 0.25;
function Hook({ t, g, play }: P) {
  const s = Math.max(0, t - KICKOFF);
  const show = [cue('three', 'kicks'), cue('three', 'ball'), cue('three', 'speed')];
  const alone = go(t, cue('same', 'thirty'), 0.5);
  const len = g.tall ? 190 : 230;
  const [x0, y0] = [X(g, 0), g.gy];
  const flying = s > 0;
  return (
    <>
      <Head g={g} o={during(t, line('three').from, line('angle').from)}>Same ball. Same speed.</Head>
      <Head g={g} o={during(t, line('angle').from, line('watch').from + 0.4)}>Only the angle changes</Head>
      {play.guess != null && <Head g={g} o={during(t, line('watch').from + 0.5, line('wins').from)}>You picked {play.guess}°</Head>}
      <Head g={g} o={during(t, line('wins').from, line('same').from)}>{play.guess == null ? '45° goes the furthest' : play.guess === 45 ? 'You got it: 45°' : `Not ${play.guess}°. It is 45°`}</Head>
      <Head g={g} o={during(t, line('same').from, line('why').from)}>30° and 60°: the same spot</Head>
      <Head g={g} o={go(t, line('why').from, 0.4)}>Why?</Head>
      {[60, 45, 30].map((deg) => {
        const i = [30, 45, 60].indexOf(deg), k = go(t, show[i] - 0.1, 0.45), a = (deg * Math.PI) / 180;
        const o = deg === 45 ? 1 - alone * 0.75 : 1;
        const end = flight(deg), [bx, by] = spot(deg, Math.min(s, end));
        const tag = go(t, line('angle').from + i * 0.28, 0.4) * (1 - go(t, KICKOFF, 0.4));
        return (
          <g key={deg} opacity={o}>
            <g opacity={1 - go(t, KICKOFF, 0.4)}><Arrow x1={x0} y1={y0 - 17} x2={x0 + Math.cos(a) * len * k} y2={y0 - 17 - Math.sin(a) * len * k} color={TINT[deg]} /></g>
            <T x={x0 + Math.cos(a) * (len + 46)} y={y0 - 6 - Math.sin(a) * (len + 40)} size={42} fill={TINT[deg]} anchor="middle" cls="dl-n" o={tag}>{deg}°</T>
            <Trail g={g} deg={deg} s={s} color={TINT[deg]} />
            {flying && <Ball x={X(g, bx)} y={Y(g, by)} spin={Math.min(s, end) * 260} />}
            {(deg !== 60 || !flying) && <Landing g={g} deg={deg} k={go(s, end, 0.8)} color={deg === 45 ? LIME : WHITE} />}
          </g>
        );
      })}
      {!flying && <Ball x={x0} y={y0} />}
      {alone > 0 && <g opacity={alone}><circle cx={X(g, range(30))} cy={g.gy - 17} r={44 + Math.sin(t * 5) * 6} fill="none" stroke={WHITE} strokeWidth="5" /></g>}
    </>
  );
}

/* 2 ── two shadows ─────────────────────────────────────────────────────── */
const A2 = 55;
function Two({ t, g }: P) {
  const F = flight(A2), n = 8, step = F / n;
  const [above, sideL, both] = [line('above'), line('side'), line('both')];
  const s1 = run(t, line('secret').from + 0.4, line('secret').to) * F;
  const s2 = run(t, cue('above', 'shadow') - 0.3, above.to - 0.2) * F;
  const s3 = run(t, cue('side', 'shadow') - 0.2, cue('side', 'back') + 0.3) * F;
  const s4 = run(t, both.from + 0.3, both.to) * F;
  const s = t < above.from ? s1 : t < sideL.from ? s2 : t < both.from ? s3 : s4;
  const [x, y] = spot(A2, s), px = X(g, x), py = Y(g, y);
  const wall = X(g, range(A2) + 3);
  const top = go(t, above.from + 0.2, 0.7), left = go(t, sideL.from + 0.2, 0.7);
  const topOn = top * (1 - go(t, sideL.from, 0.5) * 0.65), sideOn = left;
  const vy = up(A2) - GRAV * s, arrows = go(t, both.from + 0.2, 0.5);
  const u = g.tall ? 8 : 9.5;
  return (
    <>
      <Head g={g} o={during(t, line('secret').from, above.from)}>One ball. Two motions.</Head>
      <Head g={g} o={during(t, above.from, sideL.from)}>From above: <tspan fill={BLUE}>equal steps</tspan></Head>
      <Head g={g} o={during(t, sideL.from, both.from)}>From the side: <tspan fill={CORAL}>up, stop, down</tspan></Head>
      <Head g={g} o={go(t, both.from, 0.4)}><tspan fill={BLUE}>Sideways</tspan> + <tspan fill={CORAL}>up and down</tspan></Head>
      {/* the light from above and its shadow */}
      <g opacity={topOn}>
        <path d={`M${px - 26} ${g.gy * 0.15} L${px + 26} ${g.gy * 0.15} L${px + 60} ${g.gy} L${px - 60} ${g.gy} Z`} fill="#fff" opacity={t < sideL.from ? 0.13 : 0} />
        <path d={`M${px} ${py} V${g.gy}`} stroke={BLUE} strokeWidth="4" strokeDasharray="4 12" strokeLinecap="round" />
        {Array.from({ length: n + 1 }, (_, i) => i * step).filter((q) => q <= (t < sideL.from ? s2 : F) + 0.001).map((q, i) => {
          const sx = X(g, spot(A2, q)[0]);
          return <g key={i}><ellipse cx={sx} cy={g.gy + 4} rx="17" ry="7" fill={BLUE} />{i > 0 && <path d={`M${X(g, spot(A2, q - step)[0]) + 22} ${g.gy + 30} H${sx - 22}`} stroke={BLUE} strokeWidth="4" opacity=".7" />}</g>;
        })}
        <ellipse cx={px} cy={g.gy + 4} rx="22" ry="9" fill="#fff" />
      </g>
      {/* the light from the side and its shadow on the wall */}
      <g opacity={sideOn}>
        <rect x={wall} y={Y(g, 16.5)} width="40" height={g.gy - Y(g, 16.5)} rx="5" fill="#273c7a" stroke="#6f8bd6" strokeWidth="3" />
        <path d={`M${px} ${py - 17} H${wall}`} stroke={CORAL} strokeWidth="4" strokeDasharray="4 12" strokeLinecap="round" />
        {Array.from({ length: n + 1 }, (_, i) => i * step).filter((q) => q <= (t < both.from ? s3 : F) + 0.001).map((q, i) => {
          const falling = q > F / 2 + 0.01;
          return <ellipse key={i} cx={wall + (falling ? 30 : 10)} cy={Y(g, spot(A2, q)[1]) - 17} rx="8" ry="13" fill={CORAL} opacity={falling ? 0.6 : 1} />;
        })}
        <ellipse cx={wall + 20} cy={py - 17} rx="12" ry="20" fill="#fff" />
      </g>
      <Trail g={g} deg={A2} s={s} color={LIME} />
      <Ball x={px} y={py} spin={s * 260} />
      <Arrow x1={px} y1={py - 17} x2={px + side(A2) * u * arrows} y2={py - 17} color={BLUE} o={arrows} />
      <Arrow x1={px} y1={py - 17} x2={px} y2={py - 17 - vy * u * arrows} color={CORAL} o={arrows} />
    </>
  );
}

/* 3 ── split the speed ─────────────────────────────────────────────────── */
export function boardOrigin(g: Geo) { return g.tall ? { x: 190, y: 860, k: 25 } : { x: 330, y: 742, k: 27 }; }
function Split({ t, g, play, waiting }: P) {
  const { x: ox, y: oy, k } = boardOrigin(g);
  const tr = line('trade');
  const swing = mix(mix(40, 72, go(t, tr.from + 0.2, 1.8)), 28, go(t, line('try').from - 0.2, 1));
  const deg = waiting === 'equal' || (play.equal && t >= line('try').to) ? play.angle : t > line('try').to + 0.3 ? 45 : swing;
  const grow = go(t, line('kick').from + 0.2, 0.8), flat = go(t, cue('flat', 'sideways'), 0.6), rise = go(t, cue('up', 'upward'), 0.6);
  const [vx, vy] = [side(deg), up(deg)], tx = ox + vx * k * grow, ty = oy - vy * k * grow;
  const same = Math.abs(vx - vy) < 0.3;
  const bars = go(t, tr.from - 0.1, 0.5);
  const bx = g.tall ? 90 : 1080, by = g.tall ? 190 : 330, bw = g.tall ? 720 : 400, gap = g.tall ? 96 : 130;
  const r = g.tall ? 80 : 92, a = (deg * Math.PI) / 180;
  const bar = (i: number, name: string, v: number, color: string) => (
    <g key={name} transform={`translate(${bx} ${by + i * gap})`}>
      <T x={0} y={0} size={32} fill={color} cls="dl-b">{name}</T>
      <T x={bw} y={0} size={34} anchor="end" cls="dl-n">{v.toFixed(1)} m/s</T>
      <rect y="16" width={bw} height="18" rx="9" fill="#fff" opacity=".14" />
      <rect y="16" width={(bw * v) / U} height="18" rx="9" fill={same ? LIME : color} />
    </g>
  );
  return (
    <>
      <Head g={g} o={during(t, line('kick').from, tr.from)}>One kick, two parts</Head>
      {!g.tall && <Head g={g} o={during(t, tr.from, line('try').from)}>Gain one, lose the other</Head>}
      {waiting !== 'equal' && <Head g={g} o={go(t, line('equal').from, 0.4)}>45°: both parts equal</Head>}
      <path d={`M${ox - 60} ${oy} H${ox + U * k + 60}`} stroke="#fff" strokeWidth="3" opacity=".35" />
      <path d={`M${ox + U * k} ${oy} A${U * k} ${U * k} 0 0 0 ${ox} ${oy - U * k}`} fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="3 13" strokeLinecap="round" opacity={0.4 * bars} />
      <Arrow x1={ox} y1={oy} x2={mix(ox, tx, flat)} y2={oy} color={same && bars ? LIME : BLUE} w={11} />
      <Arrow x1={tx} y1={oy} x2={tx} y2={mix(oy, ty, rise)} color={same && bars ? LIME : CORAL} w={11} />
      <Arrow x1={ox} y1={oy} x2={tx} y2={ty} color={WHITE} w={11} />
      <path d={`M${ox + r} ${oy} A${r} ${r} 0 0 0 ${ox + Math.cos(a) * r} ${oy - Math.sin(a) * r}`} fill="none" stroke={WHITE} strokeWidth="5" opacity={grow} />
      <T x={ox + Math.cos(a / 2) * (r + 46)} y={oy - Math.sin(a / 2) * (r + 40) + 12} size={36} anchor="middle" cls="dl-n" o={grow}>{bars || waiting ? `${Math.round(deg)}°` : 'θ'}</T>
      <T x={(ox + tx) / 2 - Math.sin(a) * 60} y={(oy + ty) / 2 - Math.cos(a) * 34} size={38} anchor="end" o={grow} cls="dl-b"><V>u</V> = 20 m/s</T>
      <T x={(ox + tx) / 2} y={oy + 54} size={40} fill={BLUE} anchor="middle" cls="dl-b" o={go(t, cue('flat', 'cos'), 0.4)}><V>u</V> cos θ</T>
      <T x={tx + 30} y={(oy + ty) / 2 + 12} size={40} fill={CORAL} cls="dl-b" o={go(t, cue('up', 'sine'), 0.4)}><V>u</V> sin θ</T>
      {waiting === 'equal' && <circle cx={tx} cy={ty} r="32" fill={LIME} opacity=".28" className="dl-pulse" />}
      {bars > 0 && <g opacity={bars}>{bar(0, 'Sideways', vx, BLUE)}{bar(1, 'Upward', vy, CORAL)}</g>}
    </>
  );
}

/* 4 ── time of flight ──────────────────────────────────────────────────── */
function Time({ t, g }: P) {
  const rise = run(t, cue('up1', 'ten') + 0.2, cue('up1', 'stopped') + 0.2), fall = run(t, line('down').from, cue('down', 'ground') + 0.1);
  const s = rise + fall; // seconds of flight: 30° gives one up and one down
  const [x, y] = spot(30, s), px = X(g, x), py = Y(g, y), vy = 10 - GRAV * s;
  const eq = go(t, line('t').from, 0.5);
  const cards = [
    { at: cue('up1', 'ten') - 0.1, top: 'Start', v: 10 },
    { at: cue('up1', 'stopped'), top: 'After 1 s', v: 0 },
    { at: cue('down', 'ground'), top: 'After 2 s', v: -10 },
  ];
  const cw = g.tall ? 250 : 270, cx = (g.W - cw * 3 - 40) / 2, cy = g.tall ? 160 : 150;
  return (
    <>
      <Head g={g} o={during(t, line('q').from, line('g').from)}>Only the <tspan fill={CORAL}>upward part</tspan> decides</Head>
      <Head g={g} o={during(t, line('g').from, line('t').from)}>Gravity: <tspan fill={CORAL}>−10 m/s</tspan> every second</Head>
      <g opacity={1 - eq}>
        {cards.map((c, i) => {
          const k = go(t, c.at, 0.45);
          return k > 0 && (
            <g key={i} transform={`translate(${cx + i * (cw + 20)} ${cy + (1 - k) * 20})`} opacity={k}>
              <rect width={cw} height="150" rx="20" fill="#0a1433" opacity=".78" stroke="#ff8fa3" strokeOpacity=".5" strokeWidth="2.5" />
              <T x={24} y={46} size={28} fill="#c5d3f5">{c.top}</T>
              <T x={24} y={112} size={50} cls="dl-n">{Math.abs(c.v)}<tspan fontSize="28" dx="8">m/s</tspan></T>
              {c.v ? <Arrow x1={cw - 42} y1={c.v > 0 ? 116 : 40} x2={cw - 42} y2={c.v > 0 ? 40 : 116} color={CORAL} w={8} /> : <circle cx={cw - 42} cy="78" r="9" fill={CORAL} />}
            </g>
          );
        })}
      </g>
      {[0, 0.5, 1, 1.5, 2].filter((q) => q < s - 0.02).map((q) => <Ball key={q} x={X(g, spot(30, q)[0])} y={Y(g, spot(30, q)[1])} o={0.35} />)}
      <Trail g={g} deg={30} s={s} color={LIME} />
      <Arrow x1={px} y1={py - 17} x2={px} y2={py - 17 - vy * (g.tall ? 11 : 13)} color={CORAL} />
      <Ball x={px} y={py} spin={s * 260} />
      {s > 0 && <T x={px + 34} y={py - 40} size={34} cls="dl-n" o={1 - go(t, line('t').from, 0.4)}>{s.toFixed(1)} s</T>}
      {eq > 0 && s >= 1 && (
        <g opacity={eq}>
          <T x={X(g, range(30) * 0.2)} y={Y(g, 6)} size={32} fill={CORAL} anchor="middle" cls="dl-b">up <V>u</V> sin θ / <V>g</V></T>
          <T x={X(g, range(30) * 0.82)} y={Y(g, 6)} size={32} fill={CORAL} anchor="middle" cls="dl-b">down <V>u</V> sin θ / <V>g</V></T>
        </g>
      )}
    </>
  );
}

/* 5 ── the rectangle ───────────────────────────────────────────────────── */
function Box({ x, y, w, h, color, o = 1, fill = 0.22, turn = 0 }: { x: number; y: number; w: number; h: number; color: string; o?: number; fill?: number; turn?: number }) {
  return o <= 0 ? null : <rect x={x} y={y - h} width={w} height={h} rx="6" fill={color} fillOpacity={fill} stroke={color} strokeWidth="6" strokeLinejoin="round" opacity={o} transform={turn ? `rotate(${turn} ${x + w / 2} ${y - h / 2})` : undefined} />;
}
function Range({ t, g }: P) {
  const k = g.tall ? 19.5 : 26, area = line('area'), th = line('thirty'), sx = line('sixty'), tu = line('turn'), sq = line('square'), fo = line('formula');
  const oy = g.tall ? 800 : 690, ox = g.tall ? 110 : 330, ox2 = g.tall ? 560 : 960;
  const draw = go(t, cue('area', 'area') - 0.9, 0.9);
  const wob = mix(mix(40, 15, go(t, cue('area', 'bigger') - 0.5, 0.7)), 40, go(t, cue('area', 'longer') - 0.5, 0.9));
  const one = mix(wob, 30, go(t, th.from - 0.2, 0.6));
  const [w1, h1] = [side(one) * k, up(one) * k];
  const two = go(t, sx.from, 0.5);
  const turn = go(t, cue('turn', 'turn') + 0.1, 1.1), slide = go(t, cue('turn', 'same') - 0.2, 0.9);
  const [w2, h2] = [side(60) * k, up(60) * k];
  // turned about its middle, then slid so it lies exactly on the first one
  const mx = mix(ox2 + w2 / 2, ox + side(30) * k / 2, slide), my = mix(oy - h2 / 2, oy - up(30) * k / 2, slide);
  const last = go(t, sq.from, 0.6), out = 1 - go(t, fo.from, 0.4);
  const cxs = g.tall ? 250 : 420; // the square's corner
  const sqDeg = mix(30, 45, go(t, cue('square', 'square') - 0.7, 0.9));
  const info = (x: number, y: number, deg: number, color: string, o: number) => (
    <g opacity={o}>
      <T x={x} y={y} size={36} fill={color} cls="dl-n" anchor="middle">Area {(side(deg) * up(deg)).toFixed(0)}</T>
      <T x={x} y={y + 46} size={36} cls="dl-n" anchor="middle">→ {range(deg).toFixed(1)} m</T>
    </g>
  );
  return (
    <>
      <Head g={g} o={during(t, area.from, th.from)}>Bigger area = longer kick</Head>
      <Head g={g} o={during(t, th.from, tu.from)}>{two > 0.5 ? <><tspan fill={CORAL}>60°</tspan> is tall</> : <><tspan fill={BLUE}>30°</tspan> is wide</>}</Head>
      <Head g={g} o={during(t, tu.from, sq.from)}>Same rectangle, same distance</Head>
      <Head g={g} o={during(t, sq.from, fo.from)}>The biggest one is a <tspan fill={LIME}>square</tspan></Head>
      <g opacity={(1 - last) * draw}>
        <Box x={ox} y={oy} w={w1 * draw} h={h1 * draw} color={t < th.from ? LIME : BLUE} />
        <T x={ox + w1 / 2} y={oy + 50} size={34} fill={BLUE} anchor="middle" cls="dl-b" o={1 - slide}><V>u</V> cos θ</T>
        <T x={ox - 18} y={oy - h1 / 2 + 12} size={34} fill={CORAL} anchor="end" cls="dl-b" o={(g.tall ? 0 : 1) * (1 - slide)}><V>u</V> sin θ</T>
        <g>{t < sx.from && info(g.tall ? 640 : 1180, oy - 200, one, t < th.from ? LIME : BLUE, 1)}</g>
        {two > 0 && <>
          {info(ox + side(30) * k / 2, oy + 104, 30, BLUE, 1 - slide)}
          {info(ox2 + w2 / 2, oy + 104, 60, CORAL, two * (1 - slide))}
          <rect x={mx - w2 / 2} y={my - h2 / 2} width={w2} height={h2} rx="6" fill={CORAL} fillOpacity={0.22} stroke={CORAL} strokeWidth="6" strokeDasharray={slide > 0.98 ? '22 16' : undefined} transform={`rotate(${90 * turn} ${mx} ${my})`} opacity={two} />
          {slide > 0 && info(ox + side(30) * k / 2 + (g.tall ? 340 : 620), oy - 130, 30, WHITE, slide)}
        </>}
      </g>
      {last > 0 && out > 0 && (
        <g opacity={last * out}>
          <path d={`M${cxs + U * k} ${oy} A${U * k} ${U * k} 0 0 0 ${cxs} ${oy - U * k}`} fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="3 13" strokeLinecap="round" opacity=".5" />
          <Box x={cxs} y={oy} w={side(30) * k} h={up(30) * k} color={BLUE} fill={0} o={0.6} />
          <Box x={cxs} y={oy} w={side(60) * k} h={up(60) * k} color={CORAL} fill={0} o={0.6} />
          <Box x={cxs} y={oy} w={side(sqDeg) * k} h={up(sqDeg) * k} color={LIME} fill={0.3} />
          <T x={cxs + (side(sqDeg) * k) / 2} y={oy - (up(sqDeg) * k) / 2 + 14} size={44} fill={LIME} anchor="middle" cls="dl-n">{Math.round(sqDeg)}°</T>
          {info(g.tall ? 450 : cxs + 740, g.tall ? oy + 90 : oy - 170, sqDeg, LIME, 1)}
        </g>
      )}
    </>
  );
}

/* 6 ── the game ────────────────────────────────────────────────────────── */
export const TARGET = range(30);
export const isHit = (deg: number) => Math.abs(range(deg) - TARGET) <= 1;
function Game({ t, g, play, waiting }: P) {
  const tx = X(g, TARGET), deg = play.angle, a = (deg * Math.PI) / 180, len = g.tall ? 170 : 200;
  const after = t > line('ninety').from - 0.2;
  const shot = play.shot, [bx, by] = shot ? spot(shot.deg, shot.s) : [0, 0];
  return (
    <>
      <Head g={g} o={during(t, line('go').from, line('ninety').from)}>{waiting === 'game' && play.hits.length === 1 ? 'Again, from another angle' : 'Hit the target. Twice.'}</Head>
      <Head g={g} o={go(t, line('ninety').from, 0.4)}>30° + 60° = 90°</Head>
      <g>
        <ellipse cx={tx} cy={g.gy + 3} rx={g.s * 1.5} ry={g.s * 0.34} fill={LIME} opacity=".25" />
        <ellipse cx={tx} cy={g.gy + 3} rx={g.s} ry={g.s * 0.23} fill={LIME} />
        <path d={`M${tx} ${g.gy} V${g.gy - 120}`} stroke={WHITE} strokeWidth="6" strokeLinecap="round" />
        <path d={`M${tx} ${g.gy - 120} L${tx + 62} ${g.gy - 98} L${tx} ${g.gy - 74} Z`} fill={LIME} />
      </g>
      {!after && play.shots.slice(-6).map((d, i) => <Trail key={i} g={g} deg={d} s={9} color={isHit(d) ? LIME : WHITE} o={isHit(d) ? 0.9 : 0.28} w={4} dash={isHit(d) ? undefined : '3 13'} />)}
      {after && [30, 60].map((d) => <Trail key={d} g={g} deg={d} s={(t - line('ninety').from + 0.2) * 2} color={d < 45 ? BLUE : CORAL} />)}
      {waiting === 'game' && !shot && <>
        <Arrow x1={X(g, 0)} y1={g.gy - 17} x2={X(g, 0) + Math.cos(a) * len} y2={g.gy - 17 - Math.sin(a) * len} color={LIME} w={10} />
        <T x={X(g, 0) + Math.cos(a) * (len + 56)} y={g.gy - Math.sin(a) * (len + 46)} size={44} fill={LIME} anchor="middle" cls="dl-n">{deg}°</T>
      </>}
      {shot && <Trail g={g} deg={shot.deg} s={shot.s} color={LIME} />}
      <Ball x={X(g, bx)} y={Y(g, by)} spin={(shot?.s ?? 0) * 260} />
    </>
  );
}

/* 8 ── the end ─────────────────────────────────────────────────────────── */
function End({ t, g }: P) {
  const r = line('recap'), s = run(t, r.from, r.to) * flight(45), [x, y] = spot(45, s);
  const words = [['split', 'Split the speed'], ['find', 'Find the time'], ['multiply', 'Multiply']] as const;
  return (
    <>
      <Head g={g} o={go(t, cue('recap', 'that'), 0.4)}>That is projectile motion</Head>
      <Trail g={g} deg={45} s={s} color={LIME} />
      <Ball x={X(g, x)} y={Y(g, y)} spin={s * 260} />
      {words.map(([w, label], i) => {
        const k = go(t, cue('recap', w) - 0.1, 0.4), ww = g.tall ? 262 : 330, x0 = (g.W - ww * 3 - 40) / 2 + i * (ww + 20), y0 = g.tall ? 190 : 170;
        return k > 0 && (
          <g key={w} opacity={k} transform={`translate(${x0} ${y0 + (1 - k) * 18})`}>
            <rect width={ww} height="92" rx="46" fill="#0a1433" fillOpacity=".8" stroke={[BLUE, CORAL, LIME][i]} strokeWidth="3.5" />
            <T x={ww / 2} y={58} size={g.tall ? 29 : 34} anchor="middle" cls="dl-b">{label}</T>
          </g>
        );
      })}
    </>
  );
}

const SCENES: Record<string, (p: P) => ReactNode> = { hook: Hook, two: Two, split: Split, time: Time, range: Range, play: Game, end: End, exam: () => null };
/** How far the place behind is dimmed, so a drawing on the board reads clearly. */
const DIM: Record<string, number> = { split: 0.72, range: 0.8, exam: 0.62 };

export function Scenes(p: P) {
  const { t, g } = p;
  const i = Math.max(0, CHAPTERS.findIndex((c) => t < c.to)), c = CHAPTERS[t >= CHAPTERS[CHAPTERS.length - 1].to ? CHAPTERS.length - 1 : i];
  const last = c.id === 'end';
  const o = Math.min(c.id === 'hook' ? 1 : clamp((t - c.from) / 0.35), last ? 1 : clamp((c.to - t) / 0.35));
  return (
    <>
      <rect width={g.W} height={g.H} fill="#070d22" opacity={(DIM[c.id] ?? 0) * o} />
      <g opacity={o}>{SCENES[c.id](p)}</g>
    </>
  );
}
