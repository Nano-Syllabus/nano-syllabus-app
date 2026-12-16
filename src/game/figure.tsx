// Figures in Red Pen rounds (2026-12-14, user: "figure based questions, flowchart based, anything… very flexible").
// A round may carry one figure, made by the studio's game agent:
//   { type: 'flow', nodes: [{ id, text, shape }], edges: [{ from, to, label? }] }  drawn here (shapes, arrows, loops)
//   { type: 'svg', svg: '<svg …>' }  the agent's own diagram (circuit, graph, block diagram), shown as an <img>
//                                     (an SVG in an <img> never runs scripts); tap areas sit on top in its viewBox units
//   { type: 'table', head?: [...], rows: [[...]] }   { type: 'code', code: '…' }
// In a "tap" round the learner taps a flow box or an svg area; `pick`, `wrong` and `reveal` colour them.
import type { CSSProperties } from 'react';

export type FlowShape = 'start' | 'end' | 'process' | 'decision' | 'io';
export type Figure =
  | { type: 'flow'; nodes: { id: string; text: string; shape?: FlowShape }[]; edges: { from: string; to: string; label?: string }[] }
  | { type: 'svg'; svg: string }
  | { type: 'table'; head?: string[]; rows: string[][] }
  | { type: 'code'; code: string };
export type Area = { x: number; y: number; w: number; h: number };
export type Tap = { pick: number | null; wrong: number; reveal: boolean; onPick?: (k: number) => void };

export function FigureView({ fig, areas, tap }: { fig: Figure; areas?: Area[]; tap?: Tap }) {
  if (fig.type === 'flow') return <Flow fig={fig} tap={tap} />;
  if (fig.type === 'svg') return <SvgFig svg={fig.svg} areas={areas} tap={tap} />;
  if (fig.type === 'table') {
    return (
      <div className="rp-fig rp-fig-table">
        <table>
          {fig.head?.length ? <thead><tr>{fig.head.map((h, k) => <th key={k}>{h}</th>)}</tr></thead> : null}
          <tbody>{fig.rows.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
    );
  }
  return <pre className="rp-fig rp-fig-code">{fig.code}</pre>;
}

const cls = (k: number, tap?: Tap) =>
  !tap ? '' : tap.reveal ? (k === tap.wrong ? ' is-wrong' : k === tap.pick ? ' is-miss' : '') : k === tap.pick ? ' is-picked' : '';

/** The agent's SVG as an image; tap areas (viewBox units) as buttons over it. */
function SvgFig({ svg, areas, tap }: { svg: string; areas?: Area[]; tap?: Tap }) {
  const vb = /viewBox\s*=\s*["']\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(svg);
  const [vx, vy, vw, vh] = vb ? vb.slice(1).map(Number) : [0, 0, 0, 0];
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return (
    <div className="rp-fig rp-fig-svg">
      <div className="rp-svgbox">
        <img src={src} alt="" draggable={false} />
        {tap && areas && vw > 0 && vh > 0
          ? areas.map((a, k) => (
              <button
                key={k}
                type="button"
                className={'rp-area' + cls(k, tap)}
                disabled={tap.reveal || !tap.onPick}
                aria-label={`Part ${k + 1}`}
                style={{ left: `${((a.x - vx) / vw) * 100}%`, top: `${((a.y - vy) / vh) * 100}%`, width: `${(a.w / vw) * 100}%`, height: `${(a.h / vh) * 100}%` } as CSSProperties}
                onClick={() => tap.onPick?.(k)}
              />
            ))
          : null}
      </div>
    </div>
  );
}

// ---- flowcharts: ranks by longest path (loops ignored), boxes centred per rank, loops routed on the right ----
const W = 190, GAP_X = 28, GAP_Y = 46, LINE = 17, PAD = 12;

function wrap(t: string, max: number) {
  const out: string[] = [];
  let cur = '';
  for (const w of t.split(/\s+/)) {
    if (cur && (cur + ' ' + w).length > max) { out.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) out.push(cur);
  return out.slice(0, 5);
}

function layout(fig: Extract<Figure, { type: 'flow' }>) {
  const ids = fig.nodes.map((n) => n.id);
  const at = new Map(ids.map((id, k) => [id, k]));
  const out = ids.map(() => [] as number[]);
  const edges = fig.edges.map((e) => ({ ...e, a: at.get(e.from) ?? -1, b: at.get(e.to) ?? -1 })).filter((e) => e.a >= 0 && e.b >= 0 && e.a !== e.b);
  edges.forEach((e) => out[e.a].push(e.b));
  // DFS from the start (first node, or the "start" shape) marks back edges = loops
  const start = Math.max(0, fig.nodes.findIndex((n) => n.shape === 'start'));
  const state = ids.map(() => 0);
  const back = new Set<string>();
  const visit = (u: number) => {
    state[u] = 1;
    for (const v of out[u]) { if (state[v] === 1) back.add(`${u}>${v}`); else if (!state[v]) visit(v); }
    state[u] = 2;
  };
  visit(start);
  ids.forEach((_, k) => { if (!state[k]) visit(k); });
  // longest path rank over the forward edges
  const rank = ids.map(() => 0);
  for (let pass = 0; pass < ids.length; pass++) {
    let moved = false;
    for (const e of edges) if (!back.has(`${e.a}>${e.b}`) && rank[e.b] < rank[e.a] + 1) { rank[e.b] = rank[e.a] + 1; moved = true; }
    if (!moved) break;
  }
  const lines = fig.nodes.map((n) => wrap(n.text, n.shape === 'decision' ? 16 : 22));
  const hOf = (k: number) => Math.max(fig.nodes[k].shape === 'decision' ? 74 : 44, lines[k].length * LINE + (fig.nodes[k].shape === 'decision' ? 36 : 18));
  const ranks: number[][] = [];
  ids.forEach((_, k) => (ranks[rank[k]] ??= []).push(k));
  const widest = Math.max(...ranks.map((r) => r?.length ?? 0));
  const width = widest * W + (widest - 1) * GAP_X + PAD * 2;
  const pos: { x: number; y: number; h: number }[] = [];
  let y = PAD;
  ranks.forEach((r) => {
    if (!r) return;
    const rowH = Math.max(...r.map(hOf));
    const rowW = r.length * W + (r.length - 1) * GAP_X;
    r.forEach((k, j) => { pos[k] = { x: (width - rowW) / 2 + j * (W + GAP_X), y: y + (rowH - hOf(k)) / 2, h: hOf(k) }; });
    y += rowH + GAP_Y;
  });
  const loops = edges.filter((e) => back.has(`${e.a}>${e.b}`) || rank[e.b] <= rank[e.a]).length;
  // a loop's label stands to the right of its line
  const label = Math.max(0, ...edges.filter((e) => e.label && (back.has(`${e.a}>${e.b}`) || rank[e.b] <= rank[e.a])).map((e) => e.label!.length * 8 + 6));
  return { edges, back, rank, pos, lines, width: width + loops * 22 + label, height: y - GAP_Y + PAD, inner: width };
}

function Flow({ fig, tap }: { fig: Extract<Figure, { type: 'flow' }>; tap?: Tap }) {
  const L = layout(fig);
  let loop = 0;
  return (
    <div className="rp-fig rp-fig-flow">
      <svg viewBox={`0 0 ${L.width} ${L.height}`} width={L.width} style={{ maxWidth: '100%', height: 'auto' }} role="img" aria-label="Flowchart">
        <defs>
          <marker id="rp-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#6d7066" /></marker>
        </defs>
        {L.edges.map((e, k) => {
          const a = L.pos[e.a], b = L.pos[e.b];
          const ax = a.x + W / 2, bx = b.x + W / 2;
          if (L.back.has(`${e.a}>${e.b}`) || L.rank[e.b] <= L.rank[e.a]) {
            const x = L.inner - PAD + 10 + loop++ * 22;
            const ya = a.y + a.h / 2, yb = b.y + b.h / 2;
            const d = `M${a.x + W} ${ya} H${x} V${yb} H${b.x + W + 2}`;
            return (
              <g key={k}>
                <path d={d} fill="none" stroke="#6d7066" strokeWidth="1.6" markerEnd="url(#rp-arr)" />
                {e.label ? <text x={x + 6} y={ya - 8} className="rp-flow-lab">{e.label}</text> : null}
              </g>
            );
          }
          const y1 = a.y + a.h, y2 = b.y - 2;
          const sx = fig.nodes[e.a].shape === 'decision' && Math.abs(ax - bx) > 4 ? (bx > ax ? a.x + W : a.x) : ax;
          const sy = sx !== ax ? a.y + a.h / 2 : y1;
          const d = sx !== ax ? `M${sx} ${sy} H${bx} V${y2}` : Math.abs(ax - bx) < 1 ? `M${ax} ${y1} V${y2}` : `M${ax} ${y1} V${(y1 + y2) / 2} H${bx} V${y2}`;
          return (
            <g key={k}>
              <path d={d} fill="none" stroke="#6d7066" strokeWidth="1.6" markerEnd="url(#rp-arr)" />
              {e.label ? <text x={(sx !== ax ? (sx + bx) / 2 : ax + 6)} y={sx !== ax ? sy - 6 : y1 + 15} textAnchor={sx !== ax ? 'middle' : 'start'} className="rp-flow-lab">{e.label}</text> : null}
            </g>
          );
        })}
        {fig.nodes.map((n, k) => {
          const p = L.pos[k];
          const s = n.shape ?? 'process';
          const c = cls(k, tap);
          const shape =
            s === 'decision' ? <polygon points={`${W / 2},0 ${W},${p.h / 2} ${W / 2},${p.h} 0,${p.h / 2}`} />
            : s === 'io' ? <polygon points={`16,0 ${W},0 ${W - 16},${p.h} 0,${p.h}`} />
            : <rect width={W} height={p.h} rx={s === 'start' || s === 'end' ? p.h / 2 : 8} />;
          const body = (
            <>
              {shape}
              <text x={W / 2} y={p.h / 2 - ((L.lines[k].length - 1) * LINE) / 2} textAnchor="middle" dominantBaseline="central">
                {L.lines[k].map((t, j) => <tspan key={j} x={W / 2} dy={j ? LINE : 0}>{t}</tspan>)}
              </text>
            </>
          );
          return tap?.onPick && !tap.reveal ? (
            <g key={k} className={'rp-node is-tap' + c} transform={`translate(${p.x} ${p.y})`} role="button" tabIndex={0} aria-label={n.text} onClick={() => tap.onPick?.(k)} onKeyDown={(ev) => { if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); tap.onPick?.(k); } }}>{body}</g>
          ) : (
            <g key={k} className={'rp-node' + c} transform={`translate(${p.x} ${p.y})`}>{body}</g>
          );
        })}
      </svg>
    </div>
  );
}
