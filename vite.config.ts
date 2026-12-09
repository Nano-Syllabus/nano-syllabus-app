import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv, type Plugin } from 'vite';

// The Go server (nano-syllabus-server) serves the API, media and, in
// production, this build. In dev, Vite proxies to it.
// NS_SERVER=https://live.nanosyllabus.com runs this UI against live data;
// changeOrigin sends the target's Host header, which Cloudflare needs.
// It can also be set in .env.local (gitignored); the shell variable wins.
const TARGET = (loadEnv('development', process.cwd(), 'NS_').NS_SERVER ?? 'http://localhost:8090').replace(/\/+$/, '');
const SERVER = { target: TARGET, changeOrigin: true };

// Dev only: make localhost behave like the app host (live.nanosyllabus.com)
// with this checkout's UI. "/" is the live landing page rendered from source
// (signed-in visitors go to /app/topics, as on live), and every app page gets
// the server's window.__NS_CONFIG__ (Google sign-in, email codes …).
function liveHost(): Plugin {
  let cfg: string | undefined;
  const config = async () =>
    (cfg ??= await fetch(TARGET + '/api/config').then((r) => (r.ok ? r.text() : '{}')).catch(() => '{}'));
  return {
    name: 'live-host',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = (req.url ?? '/').split('?')[0];
        if (req.method !== 'GET') return next();
        if (path === '/landing-live.html') {
          res.writeHead(301, { Location: '/' }).end();
          return;
        }
        if (path !== '/') return next();
        try {
          const me = await fetch(TARGET + '/api/auth/me', { headers: { cookie: req.headers.cookie ?? '' } });
          if (me.ok && (await me.json()).user) {
            res.writeHead(302, { Location: '/app/topics', 'Cache-Control': 'no-store' }).end();
            return;
          }
          const { renderLive } = await server.ssrLoadModule('/src/landing/render.tsx');
          const shell = await server.transformIndexHtml('/landing-live.html', readFileSync('landing-live.html', 'utf8'));
          res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
          res.end(shell.replace('<!--landing-live-->', renderLive()));
        } catch (e) {
          next(e);
        }
      });
    },
    async transformIndexHtml(html, ctx) {
      if (!ctx.path.endsWith('index.html')) return html;
      return html.replace('<head>', `<head><script>window.__NS_CONFIG__=${await config()}</script>`);
    },
  };
}

// Write .br and .gz next to every text asset at build time, so the server
// sends pre-compressed files and spends no CPU compressing per request.
function precompress(): Plugin {
  return {
    name: 'precompress',
    apply: 'build',
    closeBundle() {
      const walk = (dir: string): string[] =>
        readdirSync(dir).flatMap((f) => {
          const p = join(dir, f);
          return statSync(p).isDirectory() ? walk(p) : [p];
        });
      for (const file of walk('dist')) {
        if (!/\.(js|css|svg|json|txt|webmanifest)$/.test(file)) continue;
        const buf = readFileSync(file);
        if (buf.length < 1024) continue;
        writeFileSync(file + '.br', brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }));
        writeFileSync(file + '.gz', gzipSync(buf, { level: 9 }));
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), precompress(), liveHost()],
  server: {
    port: 5173,
    // Lessons run in <iframe sandbox="allow-scripts" src="/lesson-frame.html">, whose origin is "null". Since
    // Vite 5.4.12 the dev server only answers localhost origins, so the frame's module scripts were refused and
    // every lesson (and the program page's preview thumbnail) stayed blank in dev. Allow "null" as well.
    cors: { origin: [/^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/, 'null'] },
    proxy: {
      '/api': SERVER,
      '/media': SERVER,
      '/content': SERVER,
      '/sitemap.xml': SERVER,
      '/robots.txt': SERVER,
      '^/em(/|$)': SERVER,
    },
  },
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    rollupOptions: {
      // landing.html is nanosyllabus.com's landing page, landing-live.html is
      // live.nanosyllabus.com's (both pre-rendered, no bundle).
      input: { app: 'index.html', landing: 'landing.html', landingLive: 'landing-live.html', frame: 'lesson-frame.html' },
      output: {
        // React + router change rarely: one long-cached vendor chunk.
        manualChunks: { vendor: ['react', 'react-dom', 'react-router-dom'] },
      },
    },
  },
});
