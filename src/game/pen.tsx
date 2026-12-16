// The red pen's marks, drawn by hand, and the little answer that marks itself on the intro and the Games page.
import type { CSSProperties } from 'react';

export const PenTick = ({ className = '' }: { className?: string }) => (
  <svg className={`pen pen-tick ${className}`} viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M3.6 13.2c2 1.5 3.6 3.6 4.9 6.3C11 13 15 7.2 21 3.4" /></svg>
);
export const PenCross = ({ className = '' }: { className?: string }) => (
  <svg className={`pen pen-cross ${className}`} viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M5 4.6c5 4.2 9.6 9.2 14 14.8" /><path pathLength="1" d="M19.2 4.4C13.8 8.8 9 14 4.8 19.6" /></svg>
);
/** The loop round a wrong line; stretches to the line it sits in. */
export const PenRing = () => (
  <svg className="pen-ring" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M13 2 C 45 -2, 90 -3, 97 4 C 103 14, 102 34, 94 39 C 70 43, 20 43, 5 39 C -3 32, -3 10, 5 3 C 14 -1, 30 -2, 46 -1" /></svg>
);
export const Flame = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12.6 2c.5 3.4-1 5.2-2.6 7-1.3 1.4-1.7 2.4-1.6 3.7-1-.5-1.7-1.5-1.9-2.9C4.9 11.5 4 13.5 4 15.3 4 19.3 7.5 22 12 22s8-2.8 8-7.2c0-5.2-4.7-7.2-7.4-12.8z" /></svg>
);

export function Stars({ n, big }: { n: number; big?: boolean }) {
  return (
    <span className={`rp-stars${big ? ' is-big' : ''}`} role="img" aria-label={`${n} of 3 stars`}>
      {[0, 1, 2].map((k) => (
        <svg key={k} viewBox="0 0 24 24" className={k < n ? 'is-on' : ''} style={{ '--k': k } as CSSProperties} aria-hidden="true">
          <path d="M12 2.6l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5L2.5 9.4l6.6-.8z" />
        </svg>
      ))}
    </span>
  );
}

/** How the game is played, shown instead of explained: tick, tick, cross, corrected (loops). */
export function DemoSheet() {
  return (
    <div className="demo" aria-hidden="true">
      <p className="demo-q">3 Ω and 6 Ω in parallel. Find R.</p>
      <ul>
        <li><PenTick className="d1" /><span>1/R = 1/3 + 1/6</span></li>
        <li><PenTick className="d2" /><span>1/R = 3/6</span></li>
        <li className="demo-bad"><PenCross className="d3" /><span><s>R = 3/6 = 0.5 Ω</s><em>R = 6/3 = 2 Ω</em></span></li>
      </ul>
    </div>
  );
}
