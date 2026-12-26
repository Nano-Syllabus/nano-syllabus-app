import { Link, Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../lib/auth';

export function ErrorBox({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="alert alert-error row">
      <span>{message}</span>
      {retry && <button className="btn" onClick={retry}>Try again</button>}
    </div>
  );
}

/** Signed-in pages. Waits for the server only when we have no remembered user. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!user && !ready) return <div className="wrap page" aria-busy />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  // New accounts finish onboarding (name + answer language) first.
  if (user.onboarded === false) return <Navigate to={`/onboarding?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return <>{children}</>;
}

export function NotFound() {
  return (
    <main className="wrap page narrow stack">
      <h1 className="ns-title">Page not found</h1>
      <p className="muted">It has moved, or the address is wrong.</p>
      <p><Link to="/courses" className="ns-btn">Browse courses</Link></p>
    </main>
  );
}
