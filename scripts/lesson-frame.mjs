// Dev only: serves the lesson frame's own build (vite.frame.config.ts) and rebuilds it when its source changes.
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { build } from 'vite';

const OUT = 'build/frame';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };

// Served from memory: a rebuild empties the folder first, and a lesson opened in that moment would get a 404.
const files = (globalThis.__nsLessonFrame ??= new Map());

const serve = (req, res, next) => {
  const path = normalize((req.url ?? '/').split('?')[0]);
  const body = files.get(path);
  if (!body) {
    // The lesson's own files (public, read only) are asked for by the sealed frame too: skip Astro's check for them.
    if (req.method === 'GET' && path.startsWith('/content/')) delete req.headers['sec-fetch-site'];
    return next();
  }
  res.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
  res.end(body);
};

const plugin = {
  name: 'ns-lesson-frame',
  enforce: 'post',
  async configureServer(server) {
    const make = async () => {
      await build({ configFile: 'vite.frame.config.ts', logLevel: 'warn' });
      files.set('/lesson-frame.html', readFileSync(join(OUT, 'lesson-frame.html')));
      for (const f of readdirSync(join(OUT, 'assets'))) files.set(`/assets/${f}`, readFileSync(join(OUT, 'assets', f)));
    };
    await make();
    server.watcher.on('change', (f) => {
      if (/\/src\/(frame\/|styles\.css$)/.test(f)) void make().catch((e) => console.error(e));
    });
    // First in line: Astro's dev server refuses requests from a sealed frame (its origin is "null"), and
    // these files are public anyway. Everything else still goes through its check.
    return () => server.middlewares.stack.unshift({ route: '', handle: serve });
  },
};

export function lessonFrame() {
  return {
    name: 'lesson-frame',
    hooks: {
      'astro:config:setup': ({ command, updateConfig }) => {
        if (command === 'dev') updateConfig({ vite: { plugins: [plugin] } });
      },
    },
  };
}
