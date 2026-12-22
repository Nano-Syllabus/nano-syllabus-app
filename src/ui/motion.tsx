// Smooth page elements (2026-12-07, user: "smooth animation … course detail and explore"), in CSS since 2026-12-22:
// the same movement without an animation library. The server sends everything visible, so text shows before any
// JavaScript and search engines see it. Reduced motion turns it off (ui.css).
import { createElement, useEffect, useRef, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';

type Props = Omit<HTMLAttributes<HTMLElement>, 'style'> & {
  as?: 'div' | 'section' | 'h1' | 'label' | 'img';
  /** Place in a list: each starts a little after the one before it. */
  i?: number;
  style?: CSSProperties;
  children?: ReactNode;
  src?: string;
  width?: number;
  height?: number;
  alt?: string;
  fetchPriority?: 'high' | 'low';
};

/** Above the fold: plays as the page opens. */
export function Enter({ as = 'div', i = 0, className = '', style, ...rest }: Props) {
  return createElement(as, { ...rest, className: `ns-enter ${className}`, style: { ...style, animationDelay: `${50 + i * 80}ms` } });
}

/** Below the fold: rises in once when scrolled into view. Only hidden once we know it is off screen. */
export function Rise({ as = 'div', i = 0, className = '', style, ...rest }: Props) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window) || el.getBoundingClientRect().top < window.innerHeight) return;
    el.classList.add('ns-rise');
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        el.classList.add('is-in');
        io.disconnect();
      },
      { rootMargin: '0px 0px -60px 0px' },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      el.classList.remove('ns-rise', 'is-in');
    };
  }, []);
  return createElement(as, { ...rest, ref, className, style: { ...style, '--rise-delay': `${Math.min(i, 8) * 60}ms` } as CSSProperties });
}
