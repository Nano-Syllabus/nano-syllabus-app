// The Worker in front of nanosyllabus.com's PAGES. Only the page addresses below go through it: the API,
// payments, sign-in callbacks, lesson files, /assets/ and /lesson-frame.html still go straight to the VPS,
// so nothing there changes and they never count as Worker requests.
//
// Rolling back = removing the routes: the Go server answers every one of these pages by itself too.
import { bindings, defineConfig, triggers } from 'cf/config';

const HOST = 'nanosyllabus.com';
const PAGES = [
  '/', // the bare address; "/?utm_…" goes to the VPS, which sends the same page (routes can't match a query)
  '/courses*', '/programs/*', '/games*', '/demo*', '/preview/*',
  '/login*', '/signup*', '/forgot*', '/onboarding*', '/app', '/app/*',
];

export default defineConfig(({ mode }) => ({
  worker: {
    name: 'nano-syllabus-web',
    compatibilityDate: '2026-12-01',
    env: {
      // Where the API lives. In production a request from this Worker to its own zone goes to the VPS.
      ORIGIN: bindings.text(mode === 'production' && !process.env.NS_LOCAL ? `https://${HOST}` : process.env.NS_SERVER ?? 'http://localhost:8090'),
    },
    workersDev: false, // one address only: no copy of the site on workers.dev
    previewUrls: false,
    observability: { enabled: true },
    // /app/*.svg|webp|png are files in public/app, and the Worker has them as static assets.
    triggers: PAGES.map((p) => triggers.fetch({ pattern: HOST + p, zone: HOST })),
  },
}));
