import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

/** Each page fades and rises in (2026-12-07, user: "hard transition between pages"): keyed on the path, so a new
 *  page mounts with a short CSS animation (ui.css .ns-page). No animation library; reduced motion turns it off. */
export function PageFade({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <div key={pathname} className="ns-page">
      {children}
    </div>
  );
}
