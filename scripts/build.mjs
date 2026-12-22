// npm run build: type check, lesson frame and site at the same time (they don't depend on each other), then dist/.
import { spawn } from 'node:child_process';

const run = (name, args) =>
  new Promise((resolve, reject) => {
    let out = '';
    const p = spawn('npm', ['run', '-s', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => {
      console.log(`\n── ${name} ${code ? 'FAILED' : 'ok'}\n${out.trim()}`);
      code ? reject(new Error(`${name} failed`)) : resolve();
    });
  });

const done = await Promise.allSettled([run('types', ['typecheck']), run('lesson frame', ['build:frame']), run('site', ['build:site'])]);
if (done.some((r) => r.status === 'rejected')) process.exit(1);
await import('./assemble.mjs');
