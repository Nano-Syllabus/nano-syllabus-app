// Astro + Preact + Tailwind on Cloudflare Workers (2026-12-22, user).
//
//   src/pages/*.astro     the documents: public pages are rendered on the Worker, the app shell and landing
//                         are also prerendered so the Go server can go on serving dist/ (scripts/assemble.mjs)
//   src/screens/*.tsx     the screens themselves (Preact through its React-compatible layer)
//   vite.frame.config.ts  the sealed lesson frame, built apart because lessons need the real React
import { loadEnv } from 'vite';
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import preact from '@astrojs/preact';
import tailwindcss from '@tailwindcss/vite';
import { lessonFrame } from './scripts/lesson-frame.mjs';

// NS_SERVER=https://nanosyllabus.com runs this UI against live data (shell variable or .env.local).
process.env.NS_SERVER ??= loadEnv('development', process.cwd(), 'NS_').NS_SERVER ?? 'http://localhost:8090';

export default defineConfig({
  site: 'https://nanosyllabus.com',
  output: 'server',
  adapter: cloudflare({ imageService: 'passthrough' }),
  session: false, // sessions are the Go server's HttpOnly cookie
  trailingSlash: 'never',
  integrations: [preact({ compat: true }), lessonFrame()],
  build: { format: 'file', assets: 'assets', inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
  server: { port: 5173 },
  vite: {
    plugins: [tailwindcss()],
    define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)) },
    build: {
      target: 'es2020',
      cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'],
      assetsInlineLimit: 0,
    },
    server: {
      // Lessons run in a sandboxed iframe whose origin is "null": the dev server must answer it.
      cors: { origin: [/^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/, 'null'] },
    },
  },
});
