// Makes the demo lesson's narration (src/demo/script.json → public/voice/voice-<hash>.mp3 + src/demo/voice.json).
// Not under /demo…: the Worker answers /demo*, and it can't send part of a file, so seeking would fail (2026-12-22).
// Free and local: the toolkit's Kokoro voice (Apache-2.0), which also reports when each word is said, so the drawings
// land on the exact word. Run it only after changing the script: `node scripts/demo-voice.mjs`. Needs ffmpeg and the
// voice in ~/.cache/nano-syllabus/kokoro (the studio's Generate audio installs it).
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

const TK = process.env.TOOLKIT ?? '../nano-syllabus-toolkit';
const { phonemeWordTimes } = await import(new URL(`../${TK}/engine/lib/studio/align.mjs`, import.meta.url));
const K = join(homedir(), '.cache/nano-syllabus/kokoro');
const script = JSON.parse(readFileSync('src/demo/script.json', 'utf8'));
const tmp = mkdtempSync(join(tmpdir(), 'demo-voice-'));
const py = spawn(join(K, '.venv/bin/python'), [join(TK, 'engine/lib/studio/kokoro_worker.py'), join(K, 'models/kokoro-v1.0-timestamped.onnx'), join(K, 'models/voices-v1.0.bin')], { stdio: ['pipe', 'pipe', 'inherit'] });
const answers = createInterface({ input: py.stdout })[Symbol.asyncIterator]();
const answer = async () => { const a = JSON.parse((await answers.next()).value); if (!a.ok) throw new Error(a.error); return a; };
await answer();

const RATE = 24000;
const parts = [];
let at = 0;
const silence = (s) => { const n = Math.round(s * RATE); parts.push(Buffer.alloc(n * 2)); at += n / RATE; };
const chapters = [];
silence(0.4);
for (const c of script.chapters) {
  const start = at;
  const lines = [];
  for (const l of c.lines) {
    const wav = join(tmp, 'l.wav');
    py.stdin.write(JSON.stringify({ text: l.say, wav, voice: script.voice, lang: 'en-us', speed: script.speed }) + '\n');
    const { t } = await answer();
    const pcm = readFileSync(wav).subarray(44);
    const from = at;
    parts.push(pcm);
    at += pcm.length / 2 / RATE;
    const words = phonemeWordTimes(l.say, t).map((ms) => +(from + ms / 1000).toFixed(2));
    if (words.length !== l.say.split(/\s+/).length) throw new Error(`${l.id}: ${words.length} times for ${l.say.split(/\s+/).length} words`);
    lines.push({ id: l.id, from: +from.toFixed(2), to: +at.toFixed(2), words });
    silence(l.gap);
  }
  chapters.push({ id: c.id, from: +start.toFixed(2), to: +at.toFixed(2), lines });
}
py.stdin.end();
writeFileSync(join(tmp, 'all.pcm'), Buffer.concat(parts));
const mp3 = join(tmp, 'all.mp3');
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 's16le', '-ar', String(RATE), '-ac', '1', '-i', join(tmp, 'all.pcm'), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '44100', '-b:a', '64k', mp3]);
const data = readFileSync(mp3);
const name = `voice-${createHash('sha256').update(data).digest('hex').slice(0, 8)}.mp3`;
for (const f of readdirSync('public/voice')) if (/^voice-.*\.mp3$/.test(f)) rmSync(join('public/voice', f));
writeFileSync(join('public/voice', name), data);
writeFileSync('src/demo/voice.json', JSON.stringify({ src: `/voice/${name}`, total: +at.toFixed(2), chapters }) + '\n');
rmSync(tmp, { recursive: true });
console.log(name, `${(data.length / 1e6).toFixed(2)} MB`, `${at.toFixed(1)} s`);
