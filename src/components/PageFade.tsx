import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

/** Each page fades and rises in (2026-12-07, user: "hard transition between pages"): keyed on the path, so a new
 *  page mounts with a short CSS animation (ui.css .ns-page). No animation library; reduced motion turns it off. */
export function PageFade({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    // From one lesson to the next it is the same page: only the video and the marked row change (2026-12-24, user: "it
    // should be smooth while changing why flickering"). Built anew, the whole page went and faded in again.
    <div key={pathname.replace(/^\/(app\/watch|preview)\/.*/, '/$1')} className="ns-page">
      {children}
    </div>
  );
}
