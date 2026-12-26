import { Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { Layout } from './components/Layout';
import { PageFade } from './components/PageFade';
import { NotFound, RequireAuth } from './components/bits';
import { lazyPage } from './lib/lazyPage';
import { noteOrigin } from './lib/lessonOrigin';
import { countPage } from './lib/stats';

// Every page is its own chunk, fetched on first visit.
const CourseDetail = lazyPage(() => import('./screens/CourseDetail'));
const ProgramDetail = lazyPage(() => import('./screens/ProgramDetail'));
const AuthPage = lazyPage(() => import('./screens/AuthPage'));
const Checkout = lazyPage(() => import('./screens/Checkout'));
const PaymentResult = lazyPage(() => import('./screens/PaymentResult'));
const Subject = lazyPage(() => import('./screens/Subject'));
const CoursePath = lazyPage(() => import('./screens/CoursePath'));
const Watch = lazyPage(() => import('./screens/Watch'));
const Demo = lazyPage(() => import('./screens/Demo'));
const TeachPreview = lazyPage(() => import('./screens/TeachPreview'));
const Admin = lazyPage(() => import('./screens/Admin'));
const Onboarding = lazyPage(() => import('./screens/Onboarding'));
const Topics = lazyPage(() => import('./screens/Topics'));
const Explore = lazyPage(() => import('./screens/Explore'));
const ComingSoon = lazyPage(() => import('./screens/ComingSoon'));
const Premium = lazyPage(() => import('./screens/Premium'));
const You = lazyPage(() => import('./screens/You'));
const Account = lazyPage(() => import('./screens/Account'));
const Rewards = lazyPage(() => import('./screens/Rewards'));
const Games = lazyPage(() => import('./screens/Games'));
const RedPen = lazyPage(() => import('./screens/RedPen'));

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => noteOrigin(pathname + search), [pathname, search]);
  useEffect(() => countPage(pathname), [pathname]);
  // Block body on purpose: Chromium now returns a Promise from scrollTo, and
  // React would treat that as the effect's cleanup function and crash.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

const authed = (el: JSX.Element) => <RequireAuth>{el}</RequireAuth>;

// "/" is the landing page, a document of its own (src/pages/index.astro) without this app. So reaching it from
// inside the app is a full page load.
function Home() {
  useEffect(() => window.location.assign('/'), []);
  return null;
}

/** The chunk an address needs, so it can be loaded before the first render (main.tsx) or on the server. */
const FIRST: [RegExp, { preload: () => Promise<void> }][] = [
  [/^\/courses$/, Explore],
  [/^\/courses\/[^/]+$/, CourseDetail],
  [/^\/programs\/[^/]+$/, ProgramDetail],
  [/^\/games$/, Games],
  [/^\/demo$/, Demo],
  [/^\/games\/red-pen$/, RedPen],
  [/^\/(login|signup|forgot)$/, AuthPage],
  [/^\/onboarding$/, Onboarding],
  [/^\/(preview|app\/watch)\/[^/]+$/, Watch],
  [/^\/app\/topics(\/[^/]+)?$/, Topics],
  [/^\/app\/courses\/[^/]+$/, CoursePath],
  [/^\/app\/courses\/[^/]+\/(?!learn$)[^/]+$/, Subject],
  [/^\/app\/you$/, You],
  [/^\/app\/account(\/|$)/, Account],
  [/^\/app\/premium\//, Premium],
  [/^\/app\/checkout\//, Checkout],
];
export async function preloadPage(pathname: string) {
  const path = pathname.replace(/(.)\/+$/, '$1');
  await FIRST.find(([re]) => re.test(path))?.[1].preload();
}

export function App() {
  return (
    <>
      <ScrollToTop />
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
            <Route path="app/account/premium/history" element={<Navigate to="/app/account/premium" replace />} />
            <Route path="app/account/premium/invoices" element={<Navigate to="/app/account/premium" replace />} />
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
            {/* The Teach page is gone (2026-12-22, user). The studio and its messages still name these addresses. */}
            {['teach', 'app/teach', 'app/teacher', 'app/teach/guide', 'app/teacher/guide'].map((p) => <Route key={p} path={p} element={<Navigate to="/app/admin?tab=studio" replace />} />)}
            <Route path="app/teach/preview/:id" element={<ToPreview />} />
            <Route path="app/admin/preview/:id" element={authed(<TeachPreview />)} />
            <Route path="app/admin" element={authed(<Admin />)} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}

function ToPreview() {
  const { id } = useParams();
  return <Navigate to={`/app/admin/preview/${id}`} replace />;
}

// The old /learn link (the Spark lab app, removed 2026-11-05) opens the course path.
function ToCourse() {
  const { slug = '' } = useParams();
  return <Navigate to={`/app/courses/${slug}`} replace />;
}
