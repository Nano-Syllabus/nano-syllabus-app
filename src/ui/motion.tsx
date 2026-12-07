import { LazyMotion, MotionConfig } from 'framer-motion';
import type { ReactNode } from 'react';

/** Smooth page elements (2026-12-07, user: "framer motion to have the smooth animation … course detail and explore").
 *  The animation code loads on its own after the page (LazyMotion), and people who ask for reduced motion get none. */
const features = () => import('./motion-features').then((r) => r.default);

export function MotionRoot({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={features} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}

const EASE = [0.2, 0.7, 0.2, 1] as const;
/** A block that rises in once when scrolled into view. */
export const rise = {
  initial: { opacity: 0, y: 22 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '0px 0px -60px 0px' },
  transition: { duration: 0.55, ease: EASE },
};
/** The i-th card of a list: the same, a little after the one before it. */
export const item = (i: number) => ({ ...rise, transition: { ...rise.transition, delay: Math.min(i, 8) * 0.06 } });
/** Above the fold: plays as the page opens. */
export const enter = (i = 0) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, ease: EASE, delay: 0.05 + i * 0.08 } });
