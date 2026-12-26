// How the site looks on phones (2026-12-26, user). Headless; no window opens, no sound.
//
//   node scripts/mobile-check.mjs                    every page on every phone, then the player
//   node scripts/mobile-check.mjs courses,player     only these pages (names below)
//   node scripts/mobile-check.mjs player iphone      only phones whose name contains this
//
// Pictures: mobile-screenshots/<page>-<phone>.png. Problems it can measure (sideways scroll, things cut off at the
// side, small buttons) are printed; the rest needs eyes. It starts `npm run dev` on live public data when nothing runs
// on :5173. Signed-in pages use a made-up learner that exists only in the test browser: every write is refused here, so
// nothing reaches the live site.
// NS_LESSON='{"id":211,"moduleUrl":"…","cssUrls":["…"]}' plays another lesson than the free one.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium, devices, webkit } from 'playwright';

const SITE = process.env.NS_SITE ?? 'http://localhost:5173';
const DATA = 'https://nanosyllabus.com';
const OUT = 'mobile-screenshots';
const known = (...names) => names.find((n) => devices[n]) ?? names.at(-1);
const PHONES = [
  { name: 'small-320', engine: chromium, ...devices[known('Galaxy S9+')], viewport: { width: 320, height: 640 }, screen: { width: 320, height: 640 } },
  { name: 'iphone', engine: webkit, ...devices[known('iPhone 17', 'iPhone 16', 'iPhone 15')] },
  { name: 'iphone-large', engine: webkit, ...devices[known('iPhone 17 Pro Max', 'iPhone 16 Pro Max', 'iPhone 15 Pro Max')] },
  { name: 'pixel', engine: chromium, ...devices[known('Pixel 10', 'Pixel 9', 'Pixel 8', 'Pixel 7')] },
  { name: 'galaxy', engine: chromium, ...devices[known('Galaxy S25', 'Galaxy S24', 'Galaxy S9+')] },
];

const up = () => fetch(`${SITE}/courses`).then((r) => r.ok, () => false);
let dev;
if (!(await up())) {
  dev = spawn('npm', ['run', 'dev'], { env: { ...process.env, NS_SERVER: DATA }, stdio: 'ignore', detached: true });
  for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 1000));
}

// Public data, asked for once, however many phones look at it.
const asked = new Map();
const answer = (path) => asked.get(path) ?? asked.set(path, fetch(DATA + path).then(async (r) => ({ status: r.status, contentType: r.headers.get('content-type') ?? undefined, body: Buffer.from(await r.arrayBuffer()) }))).get(path);
const live = async (path) => JSON.parse((await answer(path)).body);
const { courses } = await live('/api/courses');
const { programs } = await live('/api/programs');
const program = programs.find((p) => !p.soon) ?? programs[0];
const details = await Promise.all(courses.map((c) => live(`/api/courses/${c.slug}`)));
const course = details.find((c) => c.subjects.some((s) => s.topics?.some((t) => t.preview))) ?? details[0];
const paid = courses.find((c) => c.pricePaisa > 0) ?? course; // a free one has no payment page
const own = process.env.NS_LESSON ? JSON.parse(process.env.NS_LESSON) : null;
const lesson = own?.id ?? course.subjects.flatMap((s) => s.topics ?? []).find((t) => t.preview)?.lesson;

const PAGES = {
  landing: '/', courses: '/courses', course: `/courses/${course.slug}`, program: `/programs/${program.slug}`, games: '/games', 'red-pen': '/games/red-pen', demo: '/demo',
  login: '/login', signup: '/signup', forgot: '/forgot',
  topics: `/app/topics/${program.slug}`, 'course-path': `/app/courses/${course.slug}`, subject: `/app/courses/${course.slug}/${course.subjects[0].slug}`,
  premium: `/app/premium/${paid.slug}`, checkout: `/app/checkout/${paid.slug}`, you: '/app/you', account: '/app/account', 'account-premium': '/app/account/premium', preferences: '/app/account/preferences', rewards: '/app/rewards',
};
const SIGNED_OUT = new Set(['landing', 'courses', 'course', 'program', 'games', 'demo', 'login', 'signup', 'forgot']);
const LEARNER = { id: 1, email: 'learner@example.com', name: 'Test Learner', role: 'student', onboarded: true, languagePref: 'EN', program: program.slug };
const HOME = { courses: courses.slice(0, 3).map((c) => ({ ...c, done: 1 })), streak: 3, completedToday: 1, completedTotal: 7, next: [], continue: null };

async function open(browser, phone, signedIn) {
  const { engine, name, defaultBrowserType, ...look } = phone;
  const context = await browser.newContext(look);
  await context.route(/\/api\//, async (route) => {
    const req = route.request(), { pathname: path, search } = new URL(req.url());
    if (req.method() !== 'GET') return route.fulfill({ status: 204 });
    if (path === '/api/auth/me') return route.fulfill({ json: { user: signedIn ? LEARNER : null } });
    if (path === '/api/me/home') return route.fulfill({ json: HOME });
    if (path === '/api/payments/manual') return route.fulfill({ json: { remark: 'NS-TEST-0001', payment: null } });
    if (own && path === `/api/lessons/${own.id}`) return route.fulfill({ json: { ...(await live(path)), ...own, locked: false } });
    return answer(path + search).then((a) => route.fulfill(a), () => route.abort());
  });
  await context.addInitScript((user) => {
    // silent, also inside the lesson frame
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { this.muted = true; return play.call(this); };
    try { if (user) localStorage.setItem('ns-user', JSON.stringify(user)); } catch { /* the sealed frame has no storage */ }
  }, signedIn ? LEARNER : null);
  return context;
}

/** What a script can see: the page wider than the phone, things past its edge, buttons too small for a finger. */
const measure = () => {
  const W = document.documentElement.clientWidth, out = [];
  if (document.documentElement.scrollWidth > W + 1) out.push(`scrolls sideways (${document.documentElement.scrollWidth} px on ${W})`);
  const name = (el) => `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 32)}"`;
  const clipped = (el) => { for (let p = el.parentElement; p; p = p.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) return true; return false; };
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    if ((r.right > W + 2 || r.left < -2) && !el.children.length && !clipped(el)) out.push(`past the edge: ${name(el)}`);
    // a small drawing may have a bigger invisible area to press (::before)
    const more = getComputedStyle(el, '::before'), grow = more.position === 'absolute' && getComputedStyle(el).overflow === 'visible' ? -2 * Math.min(0, parseFloat(more.top) || 0) : 0;
    if (el.matches('button, [role=button], select, a.ns-btn') && (r.height + grow < 28 || r.width + grow < 24)) out.push(`small button ${Math.round(r.width)}×${Math.round(r.height)}: ${name(el)}`);
  }
  return [...new Set(out)].slice(0, 12);
};

const problems = [];
async function shootPage(browser, phone, page) {
  const context = await open(browser, phone, !SIGNED_OUT.has(page));
  try {
    const tab = await context.newPage();
    tab.on('pageerror', (e) => problems.push(`${page} · ${phone.name}: error: ${e.message.slice(0, 140)}`));
    await tab.goto(SITE + PAGES[page], { waitUntil: 'load', timeout: 45000 });
    await tab.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
    await tab.waitForFunction(() => !document.querySelector('.skeleton'), null, { timeout: 15000 }).catch(() => problems.push(`${page} · ${phone.name}: still loading after 15 s`));
    await tab.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); }); // lazy pictures
    await tab.waitForTimeout(700);
    for (const p of await tab.evaluate(measure)) problems.push(`${page} · ${phone.name}: ${p}`);
    await tab.screenshot({ path: `${OUT}/${page}-${phone.name}.png`, fullPage: true });
  } finally { await context.close(); }
}

/** The lesson player: in the page, further on, full screen with the phone upright, a question, and the phone held sideways. */
async function shootPlayer(browser, phone) {
  const shot = async (tab, what) => {
    await tab.frameLocator('iframe').locator('.scene-load').waitFor({ state: 'hidden', timeout: 12000 }).catch(() => {});
    await tab.waitForTimeout(500);
    await tab.screenshot({ path: `${OUT}/player-${what}-${phone.name}.png` });
  };
  /** Plays into the video's first question. */
  const question = async (tab, frame, what) => {
    const share = await frame.locator('.sp-ask').first().evaluate((el) => (el.getBoundingClientRect().left - el.closest('.scene-progress').getBoundingClientRect().left) / el.closest('.scene-progress').clientWidth).catch(() => null);
    if (share == null) return;
    await seek(frame, tab, Math.max(0, share - 0.004));
    await frame.locator('.scene-screen.asking .scene-opt').first().waitFor({ timeout: 20000 }).catch(() => problems.push(`player · ${phone.name}: no question came (${what})`));
    await shot(tab, what);
  };
  const start = async (look) => {
    const context = await open(browser, look, true);
    const tab = await context.newPage();
    await tab.goto(`${SITE}/app/watch/${lesson}`, { timeout: 45000 });
    const frame = tab.frameLocator('iframe');
    await frame.locator('.scene-cam .ink').first().waitFor({ timeout: 40000 });
    await tab.waitForTimeout(2500);
    const tap = frame.locator('.scene-tap');
    if (await tap.isVisible()) await tap.click();
    await tab.waitForTimeout(1500);
    return { context, tab, frame };
  };
  const seek = async (frame, tab, share) => {
    const bar = frame.locator('.scene-progress');
    const box = await bar.evaluate((el) => ({ w: el.clientWidth, h: el.clientHeight }));
    await bar.click({ position: { x: box.w * share, y: box.h / 2 }, force: true });
    await tab.waitForTimeout(3500);
  };
  const upright = async () => {
    const { context, tab, frame } = await start(phone);
    try {
      await shot(tab, '1-page');
      const picture = await frame.locator('.scene-stage').evaluate((el) => {
        const s = el.closest('.scene-screen').getBoundingClientRect(), cam = el.querySelector('.scene-cam').getBoundingClientRect();
        // a figure's maths stands inside its figure (Safari once drew it elsewhere)
        const svg = el.querySelector('.scene-svg')?.getBoundingClientRect();
        const strays = svg ? [...el.querySelectorAll('.scene-svg foreignObject .katex')].map((k) => k.getBoundingClientRect()).filter((r) => r.width && (r.left < svg.left - 12 || r.right > svg.right + 12 || r.top < svg.top - 12 || r.bottom > svg.bottom + 12)).length : 0;
        return { ratio: s.width / s.height, used: cam.width / s.width, strays, select: getComputedStyle(el).webkitUserSelect };
      });
      if (Math.abs(picture.ratio - 16 / 9) > 0.03) problems.push(`player · ${phone.name}: the picture is ${picture.ratio.toFixed(2)}, not 16:9`);
      if (picture.used < 0.75) problems.push(`player · ${phone.name}: the slide uses ${Math.round(picture.used * 100)}% of the width`);
      if (picture.strays) problems.push(`player · ${phone.name}: ${picture.strays} labels outside their figure`);
      if (picture.select !== 'none') problems.push(`player · ${phone.name}: the slide's words can be selected`);
      await seek(frame, tab, 0.3);
      await shot(tab, '2-later');
      await question(tab, frame, '6-question');
      await seek(frame, tab, 0.3);
      await frame.locator('.sb-row > :last-child').last().click({ force: true });
      await tab.waitForTimeout(3000);
      await shot(tab, '3-full-upright');
    } finally { await context.close(); }
  };
  const sideways = async () => {
    const { width, height } = phone.viewport;
    const { context, tab, frame } = await start({ ...phone, viewport: { width: Math.max(width, height), height: Math.min(width, height) }, screen: undefined });
    try {
      await shot(tab, '4-sideways');
      await seek(frame, tab, 0.55);
      await shot(tab, '5-sideways-later');
      await question(tab, frame, '7-question-sideways');
    } finally { await context.close(); }
  };
  await Promise.all([upright(), sideways()]);
}

const [only, who] = process.argv.slice(2);
const wanted = only && only !== 'all' ? only.split(',') : [...Object.keys(PAGES), 'player'];
mkdirSync(OUT, { recursive: true });
const jobs = PHONES.filter((p) => !who || p.name.includes(who)).flatMap((phone) => wanted.map((page) => ({ phone, page })));
const open_ = new Map();
const browserOf = (engine) => open_.get(engine) ?? open_.set(engine, engine.launch({ headless: true, args: engine === chromium ? ['--mute-audio'] : [] })).get(engine);
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let job; (job = jobs.shift()); ) {
    const { phone, page } = job;
    try {
      const browser = await browserOf(phone.engine);
      await (page === 'player' ? shootPlayer(browser, phone) : shootPage(browser, phone, page));
    } catch (e) {
      // a browser that died is opened again, and the page tried once more
      if (/has been closed/.test(e.message) && !job.again) { open_.delete(phone.engine); jobs.push({ ...job, again: true }); continue; }
      problems.push(`${page} · ${phone.name}: NOT CHECKED: ${e.message.split('\n')[0]}`); }
  }
}));
for (const b of open_.values()) await (await b.catch(() => null))?.close();
if (dev) try { process.kill(-dev.pid); } catch { /* it had already ended */ }
console.log(problems.length ? problems.sort().join('\n') : 'Nothing measured wrong. Now look at the pictures.');
process.exit(problems.length ? 1 : 0);
