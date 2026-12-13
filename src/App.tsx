import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { Layout } from './components/Layout';
import { PageFade } from './components/PageFade';
import { MotionRoot } from './ui/motion';
import { NotFound, RequireAuth } from './components/bits';
import Landing from './pages/Landing';
import { noteOrigin } from './lib/lessonOrigin';

// The landing page ships in the main bundle (first paint for most visitors);
// every other page is its own chunk, fetched on first visit.
const CourseDetail = lazy(() => import('./pages/CourseDetail'));
const ProgramDetail = lazy(() => import('./pages/ProgramDetail'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const Checkout = lazy(() => import('./pages/Checkout'));
const PaymentResult = lazy(() => import('./pages/PaymentResult'));
const Subject = lazy(() => import('./pages/Subject'));
const CoursePath = lazy(() => import('./pages/CoursePath'));
const Watch = lazy(() => import('./pages/Watch'));
const Demo = lazy(() => import('./pages/Demo'));
const Teach = lazy(() => import('./pages/Teach'));
const TeachPreview = lazy(() => import('./pages/TeachPreview'));
const Admin = lazy(() => import('./pages/Admin'));
const Onboarding = lazy(() => import('./pages/Onboarding'));
const Topics = lazy(() => import('./pages/Topics'));
const Explore = lazy(() => import('./pages/Explore'));
const ComingSoon = lazy(() => import('./pages/ComingSoon'));
const Premium = lazy(() => import('./pages/Premium'));
const You = lazy(() => import('./pages/You'));
const Account = lazy(() => import('./pages/Account'));
const Rewards = lazy(() => import('./pages/Rewards'));
const Games = lazy(() => import('./pages/Games'));
const RedPen = lazy(() => import('./pages/RedPen'));

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => noteOrigin(pathname + search), [pathname, search]);
  // Block body on purpose: Chromium now returns a Promise from scrollTo, and
  // React would treat that as the effect's cleanup function and crash.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

const authed = (el: JSX.Element) => <RequireAuth>{el}</RequireAuth>;

// The server answers "/" with the pre-rendered landing page (landing.html), not
// this app. So reaching "/" from inside the app is a full page load. Only when
// the app itself was loaded at "/" (vite dev, or a build without landing.html)
// does it show its own Landing.
const BOOTED_AT_HOME = window.location.pathname === '/';
function Home() {
  if (BOOTED_AT_HOME) return <Landing />;
  window.location.assign('/');
  return null;
}

export function App() {
  return (
    <>
      <ScrollToTop />
      <MotionRoot>
      <Suspense fallback={<div className="wrap page" />}>
        <Routes>
          {/* Full-screen, as in nano_sylabus: no sidebar or header. */}
          <Route path="login" element={<PageFade><AuthPage key="login" mode="login" /></PageFade>} />
          <Route path="signup" element={<PageFade><AuthPage key="signup" mode="signup" /></PageFade>} />
          <Route path="forgot" element={<PageFade><AuthPage key="forgot" mode="forgot" /></PageFade>} />
          <Route path="onboarding" element={<PageFade><Onboarding /></PageFade>} />
          <Route path="programs/:slug" element={<PageFade><ProgramDetail /></PageFade>} />
          {/* A demo lesson for anyone, signed in or not (2026-12-06, user) */}
          <Route path="preview/:id" element={<PageFade><Watch /></PageFade>} />
          <Route path="demo" element={<Demo />} />
          {/* Red Pen: full screen, public (the landing and shared links send anyone straight in). */}
          <Route path="games/red-pen" element={<RedPen />} />
          <Route path="courses/:slug" element={<PageFade><CourseDetail /></PageFade>} />
          {/* Outside Layout: "/" is the static landing (a full page load), so nothing of the app's own header
              and footer flashes on the way there (2026-12-07, user). */}
          <Route index element={<Home />} />
          <Route element={<Layout />}>
            <Route path="courses" element={<Explore />} />
            <Route path="games" element={<Games />} />
            <Route path="app/games" element={<Navigate to="/games" replace />} />
            <Route path="app" element={authed(<ComingSoon key="home" title="Home" />)} />
            <Route path="app/you" element={authed(<You />)} />
            <Route path="app/account" element={authed(<Account tab="account" />)} />
            <Route path="app/account/premium" element={authed(<Account tab="premium" />)} />
            <Route path="app/account/premium/history" element={authed(<Account tab="history" />)} />
            <Route path="app/account/premium/invoices" element={authed(<Account tab="invoices" />)} />
            <Route path="app/account/premium/invoices/:id" element={authed(<Account tab="invoice" />)} />
            <Route path="app/account/preferences" element={authed(<Account tab="preferences" />)} />
            <Route path="app/rewards" element={authed(<Rewards />)} />
            <Route path="app/explore" element={<Navigate to="/courses" replace />} />
            <Route path="app/topics" element={authed(<Topics />)} />
            <Route path="app/topics/:program" element={authed(<Topics />)} />
            <Route path="app/premium/:slug" element={authed(<Premium />)} />
            <Route path="app/premium/semester/:program/:semester" element={authed(<Premium />)} />
            <Route path="app/courses" element={<Navigate to="/app/topics" replace />} />
            <Route path="app/courses/:slug" element={authed(<CoursePath />)} />
            <Route path="app/courses/:slug/learn" element={<ToCourse />} />
            <Route path="app/checkout/:slug" element={authed(<Checkout />)} />
            <Route path="app/checkout/semester/:program/:semester" element={authed(<Checkout />)} />
            <Route path="app/payment/result" element={authed(<PaymentResult />)} />
            <Route path="app/courses/:slug/:subject" element={authed(<Subject />)} />
            <Route path="app/watch/:id" element={authed(<Watch />)} />
            <Route path="teach" element={<Navigate to="/app/teach" replace />} />
            <Route path="app/teacher" element={<Navigate to="/app/teach" replace />} />
            <Route path="app/teach/guide" element={<Navigate to="/app/teach" replace />} />
            <Route path="app/teacher/guide" element={<Navigate to="/app/teach" replace />} />
            <Route path="app/teach" element={authed(<Teach />)} />
            <Route path="app/teach/preview/:id" element={authed(<TeachPreview />)} />
            <Route path="app/admin" element={authed(<Admin />)} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
      </MotionRoot>
    </>
  );
}

// The old /learn link (the Spark lab app, removed 2026-11-05) opens the course path.
function ToCourse() {
  const { slug = '' } = useParams();
  return <Navigate to={`/app/courses/${slug}`} replace />;
}
