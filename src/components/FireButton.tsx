// "Last Minute Prep" (2026-12-20, user: "this button should go on fire"): a hot button with flames licking up from
// behind it and sparks rising. Drawn and moved with CSS only (src/ui/ui.css, .fire-*); still for reduced motion.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

const FLAME = 'M20 60C6 60 0 49 3 38 5 30 11 27 12 17 18 22 19 27 19 31 23 24 23 12 18 0 32 9 39 24 38 41 38 52 32 60 20 60Z';
// [left %, width, height, delay s, seconds]
const FLAMES: [number, number, number, number, number][] = [[1, 30, 30, 0, 1.1], [11, 36, 42, 0.35, 1.3], [23, 32, 34, 0.7, 1], [34, 40, 50, 0.15, 1.4], [47, 34, 38, 0.55, 1.15], [58, 40, 48, 0.9, 1.35], [71, 32, 35, 0.25, 1.05], [81, 36, 43, 0.6, 1.25], [91, 26, 28, 0.1, 1]];
const SPARKS: [number, number, number][] = [[14, 0.2, 2.1], [32, 1.1, 2.6], [50, 0.6, 2.3], [66, 1.6, 2.5], [84, 0.9, 2.2]];

export function FireButton({ to, label, children }: { to: string; label: string; children: ReactNode }) {
  return (
    <Link to={to} aria-label={label} className="fire-btn group">
      <span aria-hidden className="fire-flames">
        {FLAMES.map(([x, w, h, d, t]) => (
          <svg key={x} viewBox="0 0 40 60" preserveAspectRatio="none" style={{ left: `${x}%`, width: w, height: h, animationDelay: `-${d}s`, animationDuration: `${t}s` }}>
            <path d={FLAME} fill="#FF4B1F" /><path d={FLAME} fill="#FF9A1F" transform="translate(6 18) scale(.7)" /><path d={FLAME} fill="#FFE14A" transform="translate(12 36) scale(.4)" />
          </svg>
        ))}
        {SPARKS.map(([x, d, t]) => <i key={x} style={{ left: `${x}%`, animationDelay: `-${d}s`, animationDuration: `${t}s` }} />)}
      </span>
      <span className="fire-face">
        <svg aria-hidden width="16" height="21" viewBox="0 0 40 60" className="shrink-0"><path d={FLAME} fill="#FFE14A" /><path d={FLAME} fill="#fff" transform="translate(11 32) scale(.45)" /></svg>
        <span className="truncate">{children}</span>
      </span>
    </Link>
  );
}
