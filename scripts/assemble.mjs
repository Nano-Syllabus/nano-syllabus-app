// After the builds: puts together dist/, the folder the Go server serves (deploy.sh and CI upload it).
//   index.html         the app shell with the markers the server fills (<!--seo:start--> … <!--data-->)
//   landing-live.html  the landing page, for "/"
//   landing.html       the waitlist landing (LANDING_HOST only)
//   lesson-frame.html  the sealed lesson frame, with the real React
// Text files get .br and .gz twins, so the server never compresses them per request.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const SITE = '.cloudflare/output/v1/workers/default/assets';
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
cpSync(SITE, 'dist', { recursive: true });
cpSync('build/frame', 'dist', { recursive: true });
renameSync('dist/shell.html', 'dist/index.html');
for (const f of ['_headers', '_redirects', '.assetsignore']) rmSync(join('dist', f), { force: true });

const shell = readFileSync('dist/index.html', 'utf8');
for (const m of ['<!--seo:start-->', '<!--seo:end-->', '<!--ssr-->', '<!--data-->'])
  if (shell.split(m).length !== 2) throw new Error(`dist/index.html must hold ${m} exactly once`);
for (const f of ['landing-live.html', 'landing.html', 'lesson-frame.html']) if (!existsSync(join('dist', f))) throw new Error(`dist/${f} is missing`);

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
for (const file of walk('dist')) {
  // index.html is a template the server fills, so a compressed copy of it would be wrong.
  if (!/\.(js|css|svg|json|txt|webmanifest|html)$/.test(file) || file === join('dist', 'index.html')) continue;
  const buf = readFileSync(file);
  if (buf.length < 1024) continue;
  writeFileSync(file + '.br', brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }));
  writeFileSync(file + '.gz', gzipSync(buf, { level: 9 }));
}
console.log('dist/ is ready for the Go server');
