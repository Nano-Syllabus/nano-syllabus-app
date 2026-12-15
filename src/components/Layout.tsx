import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { SiteFooter, SiteHeader } from './SiteChrome';
import { TopNavShell } from '../ui/TopNav';
import { PageFade } from './PageFade';
import { InstallBanner } from './InstallApp';

// Signed in: the Figma top bar (Home · Topics · You) around every page,
// except the full-screen ones (lesson player, premium, payment), which draw
// their own header. Signed out: the shared site header and footer (SiteChrome).
const FULL_SCREEN = /^\/app\/(watch|premium|checkout)\//;

export function Layout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (user && user.onboarded !== false) {
    if (FULL_SCREEN.test(pathname)) return <PageFade><Outlet /></PageFade>;
    return (
      <TopNavShell>
        <InstallBanner />
        <PageFade>
          <Outlet />
        </PageFade>
      </TopNavShell>
    );
  }
  return <PublicLayout />;
}

function PublicLayout() {
  return (
    <>
      <SiteHeader />
      <PageFade>
        <Outlet />
      </PageFade>
      <SiteFooter />
    </>
  );
}
