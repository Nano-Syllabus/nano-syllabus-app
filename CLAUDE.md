# nano-syllabus-client

The Nano Syllabus web app (github.com/Nano-Syllabus/nano-syllabus-app): a Vite + React 18 SPA plus a pre-rendered landing page. It is **live on https://nanosyllabus.com**, served by `nano-syllabus-server`. The whole system (VPS, Cloudflare, content pipeline) is described in `../CLAUDE.md`.

## Commands

```bash
npm install
npm run dev        # http://localhost:5173, proxies /api, /media, /content to the Go server on :8090
npm run build      # tsc → vite build (app + landing) → scripts/prerender-landing.mjs → dist/
npm run typecheck
```

To deploy (only when the user says so), run `../nano-syllabus-server/deploy/deploy.sh`. It builds this repo too.

---

## What's done so far

### 1. The app (2026-11-03): commit d66d343
A plain course SaaS with no tenants, communities or tiers. Every page is its own lazy-loaded chunk. The app uses plain CSS (`src/styles.css`) and no web fonts, and its only libraries are React and react-router 6, the same stack as `brilliant-sample`, so lessons move across unchanged.

| Page | Route | File |
|---|---|---|
| Landing | `/` | pre-rendered `dist/landing.html` (see §2); `src/pages/Landing.tsx` is the in-app fallback |
| Course browse | `/courses` | `src/pages/Courses.tsx` |
| Course detail | `/courses/:slug` | `src/pages/CourseDetail.tsx` |
| Sign in / sign up | `/login`, `/signup` | `src/pages/AuthPage.tsx` |
| App home | `/app` | `src/pages/AppHome.tsx` |
| Checkout (eSewa / Khalti) | `/app/checkout/:slug` | `src/pages/Checkout.tsx` |
| Payment result | `/app/payment/result` | `src/pages/PaymentResult.tsx` |
| Subject (lesson list) | `/app/courses/:slug/:subject` | `src/pages/Subject.tsx` |
| Lesson player | `/app/watch/:id` | `src/pages/Watch.tsx` |

- **Auth** (`src/lib/auth.tsx`): uses the server's cookie session. `/app/*` routes are wrapped in `authed()`.
- **Data** (`src/lib/api.ts`): cache-first.
  1. A page paints from the data the server embedded, from memory, or from this tab's sessionStorage.
  2. It revalidates once per page load.
  3. A write patches only the keys it changes.
  4. Signing in or out clears the cache.
- **SEO** (`src/lib/seo.ts`, `index.html` markers):
  - The server fills `<!--seo:start/end-->`, `<!--ssr-->` and `<!--data-->` on first load.
  - `useSeo` keeps the tags right during in-app navigation.
  - Signed-in pages are `noindex`, and course pages carry `Course` JSON-LD.
- **Runtime config** (`src/lib/config.ts`): reads `window.__NS_CONFIG__` (site name, description, content URL, lesson API), so one build serves any environment.
- **Builds are pre-compressed**: every asset gets `.br` and `.gz` twins (the `precompress()` plugin in `vite.config.ts`).

### 2. Lessons load at runtime (2026-11-03)
Lessons are **not in this repo**. They come from `nano-syllabus-content` releases.
- `Watch.tsx` plays three kinds:
  - **video**: resumes where the learner stopped and saves progress;
  - **article**: pre-rendered HTML plus its CSS, and reaching the end marks it complete;
  - **interactive**: an ES module imported at runtime.
- **Lesson API 1** (`src/content/host.ts`):
  - Before the import, the app puts its own React on `globalThis.__NS_HOST__`.
  - The module's default export gets `{ lesson, onComplete, onProgress }`.
  - Bump `LESSON_API` together with the content repo's `HOST_API` and the server's `content.HostAPI`.
- While the learner is on one lesson, the next lesson's data and code are prefetched.
- `src/content/registry.ts` still supports lessons compiled into the app (`contentRef`, `src/content/demo/`), but releases are the normal path.

### 3. Landing page from nano_sylabus (2026-11-04): commit 0254c1a
The user wanted nanosyllabus.com to look like the old `nano_sylabus` landing, and chose a pixel-exact port of the landing only.
- `src/landing/MainLandingView.tsx` is a line-for-line port of `nano_sylabus/components/main-landing-view.tsx` (ce600de). Only the Next.js parts changed: next/link and next/image became `<a>` and `<img>`, next/font became `@font-face`, and the CSS module became `.lp-original`.
- `src/landing/landing.css`:
  - It is the **only place Tailwind 4 is used** (`@import "tailwindcss" source(none); @source "./MainLandingView.tsx";`).
  - It carries nano_sylabus's radius scale (`rounded-lg` = 16px) and the base layer from globals.css (press feedback, selection).
  - It has next/font's exact `@font-face` rules, including the metric-matched Arial fallbacks (`"dmSans Fallback"`, `"manrope Fallback"`). The fallbacks draw the ↗ and ▶ glyphs, so keep them.
- `src/landing/fonts/` holds the DM Sans, Manrope and Inter woff2 files. `public/` holds `nanologo.png`, `nanologo-76.png`, `demo-video/nanosyllabus-promo.mp4` and its poster (replaced the old demo video 2026-12-07).
- `landing.html` is the second Vite entry. Its head has the old site's metadata (title, description, canonical, OG/Twitter).
- `scripts/prerender-landing.mjs` does the rest:
  - it runs an SSR build of `src/landing/render.tsx` (`renderToStaticMarkup`);
  - it injects the result into `<!--landing-->` and adds font preloads;
  - it writes `dist/landing.html` (~23 kB, **no JavaScript**) with .br/.gz twins.
- A pixel diff against `next dev` came out at 0.015%; only the logo resample differed.
- `src/App.tsx`: the index route hard-loads `/` (`window.location.assign('/')`) when the user navigates there inside the app, so the static landing always serves it.

### 4. Landing copy from the user's outline (2026-11-04): commit a25b9f5
The landing has now **diverged from nano_sylabus** on purpose:
- The hero reads "Turn any syllabus into short **interactive video lessons.**"
- The "How it works" section, its `steps` data and its nav link are removed. The nav shows Courses and FAQ.
- The Courses section has a greyed **"Browse all courses · Coming soon"** beside the heading. It is a `<span>` with no link, no hover and the default cursor. "More programs will be added as we grow." sits under the cards.
- The comparison table is headed "Why NanoSyllabus". The FAQ and the final "Start free" call to action stay.

Don't re-port from nano_sylabus without merging these changes back in.

### 5. Sandboxed lessons (2026-11-04): uncommitted
- `lesson-frame.html` + `src/frame/main.tsx` (the third Vite entry) is the page every interactive lesson runs in. `src/content/LessonBody.tsx` plays video, reading and interactive lessons for both Watch and the review preview, using `<iframe sandbox="allow-scripts" src="/lesson-frame.html">`.
- Protocol 1 messages are `{ns:1, type}`: hello, init, shown, height, progress, complete, error. The frame sizes itself to its content.
- The toolkit's `engine/frame/frame.jsx` is the same protocol for `ns preview`. **Keep the two in step.**
- `src/content/host.ts` no longer imports lessons into the page, and it sanitises readings (removes scripts, frames, event handlers and javascript: URLs) on top of the build-time escaping.
- Lessons compiled into the app (`contentRef`) still render in-page.

### 6. Teacher pages (2026-11-04): mostly removed
**2026-12-22 (user: "teach is not making sense in our app"): the Teach page and its menu links are gone** (live had 0 teachers, only admins). Studio link, keys and runner commands = Admin → Studio (`?tab=studio`, `src/screens/StudioKeys.tsx`); Team adds admins only; the push preview is `/app/admin/preview/:id`. The old `/teach` and `/app/teach…` addresses redirect, because the studio, the toolkit and the server's `previewUrl` still name them: keep the redirects. The server's `/api/teach/*` and the `teacher` role stay, the studio needs them. The table below is history.
| Route | File | What |
|---|---|---|
| ~~`/app/teacher/guide`~~ | removed 2026-11-19 (user: "we don't need a guide") | `/teach`, `/app/teach/guide`, `/app/teacher/guide` redirect to `/app/teach`; nav/menu/footer links gone |
| `/app/teach` | `src/pages/Teach.tsx` | redesigned 2026-11-19: hero + counts, 3-step setup that ticks itself off (key → runner → studio), teacher keys, course tiles, pushes timeline with filters |
| `/app/teach/preview/:id` | `src/pages/TeachPreview.tsx` | a push played in the real player; approving is on the Review page |
| `/app/admin` | `src/pages/Admin.tsx` | redesigned 2026-11-19: count tiles = tabs (`?tab=payments|all|versions|teachers`), payments with thumbnail + screenshot viewer + filters, version timeline, team cards |

The sidebar shows Teach (teachers and admins only) and Admin. Shared bits are in `src/components/teach.tsx`. Types: `Role`, `Submission` and the rest in `src/lib/types.ts`; `User.role` comes from `/api/auth/me`.

### 7. Two landing builds (2026-11-04): uncommitted
`MainLandingView` takes `variant`: `waitlist` (nanosyllabus.com, "Join Waitlist" → book a call) or `live` (live.nanosyllabus.com, "Sign in" → `/login`, closing "Start free" → `/signup`). `scripts/prerender-landing.mjs` writes `dist/landing.html` and `dist/landing-live.html` (the live one is `noindex`). Everything else on the two pages is identical.

### 8. Signed-in look = nano_sylabus (2026-11-04): uncommitted, NOT deployed yet
The user wanted the sign-in, onboarding and dashboard to look like the old app ("same look, new app's pages").
- `src/ui/ui.css` (imported by `main.tsx`):
  - Tailwind 4 with nano_sylabus's tokens, fonts and type utilities (Outfit for headings, Inter for body, Poppins for the sidebar, DM Mono for eyebrows);
  - `[data-theme]` light/dark, stored in localStorage `ns-theme-v2` and applied before first paint by a script in `index.html`;
  - `styles.css` is imported **as a lower layer** (`legacy`), so Tailwind classes win.
- **Renamed legacy classes** that collided with Tailwind's (`.container` is now `.wrap`, `.grid` is now `.card-grid`). Don't reintroduce legacy class names that match Tailwind utilities.
- `src/ui/kit.tsx` has Button, Field, Input, Logo, ThemeToggle and AuthShell. `src/ui/AppShell.tsx` is the sidebar shell. `src/ui/hub.tsx` has the hub classes and the lime banner.
- `/login` and `/signup` follow the old forms (password strength bar). New accounts go to `/onboarding` (name + EN/RN answer language, `PUT /api/me/profile`), then `/app`.
- `/app` is the **Micro-Topics Hub**: banner, Course progress, Streak, Today's goal (/3), Lessons done, and "Available lessons" (the first unfinished lesson per subject). A learner with no course gets the "Your learning space: Choose your course" dialog.
- `/app/courses` is "My Courses" (old "My Subjects" style). Every signed-in page renders inside the shell (`Layout`). Signed-out pages keep the public header.
- The lesson frame gets the theme in `init` and `theme` messages. `styles.css` tokens use the old palette, so lessons match.

### 9. Red Pen, played line by line (2026-12-16)
User: "how it is played should be entirely removed … line by line thing, tick or cross". The player is the examiner.
- **Only ✓ or ✗ since 2026-12-25** (user: "dragging dropping currently not working … right wrong click type of questions can only work", "persist the right or wrong"). `src/game/marking.ts` turns every kind in a game file into lines to mark, so files need no remake: choice = one proposed answer ("Is this answer right?"), order = two steps swapped ("Find the step out of place"), tap = one part of the figure marked ("Is the right/wrong part marked?"). Swipe, keypad, word tiles, option lists and `ways.ts` are gone; don't bring them back.
- `src/game/Round.tsx` is one round: the whole answer is shown and the pen goes down it (buttons, ← →); the wrong line is circled and the pen **goes on to the last line**. Lines after the mistake may carry it on, so crossing one out costs nothing. At the end those lines turn grey with "may change once the mistake is fixed".
- "Caught" = the wrong line crossed with no good line crossed before it. Stars and percent (`stars.ts`) are unchanged; best score has a new key (`ns-redpen-best-v2`).
- `src/game/pen.tsx`: the hand-drawn marks and `DemoSheet` (intro + `/games`). All styling is `src/game/red-pen.css` (lecture.css and site.css are gone).
- Game files from the studio are the same format; live games need no remake.

### 12. Astro + Preact + Cloudflare, one design system (2026-12-22, branch `astro-edge`, pushed to `main`; client, server and Worker live)
User: "lets use this stack for the client app to make app blazingly fast … more secure … best SEO" and "make the ui very consistent across the whole app".
- **Stack:** Astro 7 + `@astrojs/cloudflare` + Preact (`react` is aliased to `preact/compat`), Tailwind 4, react-router-dom 7. `vite.config.ts`, `index.html` and `prerender-landing.mjs` are gone. React screens are in `src/screens/`; `src/pages/` holds Astro routes only.
- **`npm run build`** (`scripts/build.mjs`) runs types, the lesson frame and the site at once, then `scripts/assemble.mjs` writes `dist/` for the Go server. The lesson frame keeps **real React 18** (lesson API 1) and is built apart (`vite.frame.config.ts`).
- **Two ways to serve it. The Cloudflare Worker `nano-syllabus-web` is LIVE since 2026-12-22** (user logged in; free plan, 100,000 Worker requests a day). It answers the page addresses in `cloudflare.config.ts`, renders `/courses`, `/courses/:slug`, `/programs/:slug` and `/games` as real HTML, and edge-caches them for signed-out visitors (60 s fresh, 10 min stale). The Go server still answers `/api`, `/content`, `/assets`, `/em`, `/lesson-frame.html` and everything else, and can serve every page by itself.
- **Deploying the client = two steps, in this order, from ONE build** (`npm run build`, without `NS_LOCAL`/`NS_SERVER`): 1. `dist/` to the VPS (assets first); 2. `NODE_ENV=production npx cf deploy --prebuilt`. The VPS alone changes nothing on those pages, and CI only does step 1. The Worker's pages load `/assets/<hash>` from the VPS, so **never delete old assets there while the Worker points at them**: `deploy.sh` rsyncs with `--delete`, so always redeploy the Worker from the same build right after it.
- **Undo the Worker:** `npx cf workers delete nano-syllabus-web` (removes its routes; the Go server takes the pages back).
- **SEO words** live in `src/lib/pages.ts`; the Go server's copies are in `spa.go` / `programseo.go`. Keep them in step, and the app's address list in step with `appRoute` (unknown addresses are real 404s).
- **Security:** `src/server/security.ts` (Worker) and `internal/httpapi/security.go` (Go) send the same headers. Inline scripts run only by hash, so a new inline script must be a constant that is hashed; page data goes in `<script type="application/json">`. `src/lib/next.ts` `safeNext` guards every `?next=`.
- **Design system** (`src/ui/ui.css`): colours only by token (`text-text-primary/secondary/muted`, `bg-card`, `bg-bg-secondary`, `border-border`, `bg-brand`, `text-brand-text`, `bg-brand-soft`), never a new hex. Titles `.ns-title` (Clash Display), text Inter. Buttons `.ns-btn` / `.ns-btn-outline` (+ `-sm`, `-lg`), always round and blue; no black buttons. Cards 20px, inputs 12px, page width 1168px. The landing (`live-landing.css`) and Red Pen (`red-pen.css`) repeat the same values as their own variables. Purple still means "model question".

### 13. Stats for admins (2026-12-22)
User: "all the stats … course views, lectured opened, attention … to know what part we can improve in the videos".
- **Admin redrawn the same day** (user: "things are hard to see and i am not viewing insight level of things"): `Admin.tsx` has a grouped menu (`?tab=`; a scrolling row on phones) instead of tiles, one title per page, 15px text. Every admin page follows that.
- **Overview** (default; `OverviewTab` in `src/screens/Stats.tsx`): what waits for an admin, "What stands out" (plain sentences from `insights()`, each with a minimum number of people so small numbers don't shout), 4 numbers, the funnel (visited → course page → signed up → logged in → free lesson or `/demo` → payment page → bought; each a count of people in the period, shares are of visitors; `page_views.user_id`, migration 018, 2026-12-23), day by day, courses, pages.
- **Videos** (`VideosTab`): all videos, weakest first, topics started but not finished; `&video=<lesson>:<part>` = one video: attention line, where people go back to and stop, chapters, advice (from 5 plays).
- **Students** (`src/screens/Students.tsx`, `GET /api/admin/students`, `/students/{id}/lessons`): Learning / Slowing down / Went quiet / Never started (`?show=`), what each opened, copy emails. The opened row has **Delete student** (2026-12-23; `DELETE /api/admin/students/{id}`, `store.DeleteStudent`): refused for anyone who has paid or has a payment waiting, because deleting a user also deletes their payments. Uses `lesson_progress`, so it has history from day one.
- **Counting** (`src/lib/stats.ts`): `countPage` per address (the landing has its own inline `COUNT_SCRIPT`), `countWatching` per video opened, sent every 15 s and on leaving (beacon). Only lessons with `counted: true` (Watch, QuestionPlaylist), never TeachPreview, never the dev server.
- **Position** comes from the lesson frame's `tick` message, read from the player's own bar (`.scene-progress` `aria-valuemax`, `.sp-knob`), so live lessons need no rebuild. If the toolkit's player renames those, attention stops being counted.
- **Server:** `internal/httpapi/stats.go`, `internal/store/stats.go`, migration `016_stats.sql`. Steps of 5 s: change `STEP` and `StatBucket` together. Teachers, admins and robots are left out. No address or device name is stored, only a random browser id.
- Testing it: a robot filter drops "Headless" browsers; launch with `--user-agent=…` (Playwright's `userAgent` option is not used for requests sent while a page closes).

### 14. No course open (2026-12-22)
**No semester or year is asked anywhere (2026-12-22, user: "i don't want semesters or year asked too while first login"):** the shared `CoursePicker` is level → programme, for /onboarding, the Topics popup and this dialog; "Notify me" goes straight to the result. Older notes here that mention a semester step are history. The semester on the You page starts from the lesson they are on.
User: "if course zero … show more navigable and intuitive way in the modal". When every programme is `soon`, `/courses` drops search, filters and counts and opens `src/components/SoonDialog.tsx` once per visit: level → programme → semester (the shared `CoursePicker`), then "Tell me on WhatsApp" (message already written) or a free lesson (`/demo`). "Notify me" on a coming programme opens it at the semesters, also when others are open. A signed-in learner's programme is kept, so they go straight to the last step. Signed-in learners land here too, because Topics sends them to `/courses` when no programme is open.
- `usePickable()` offers all programmes while none is open; before, /onboarding greyed out every choice and a new account could not get past it.
- `clearCache()` now makes pages on screen load again (`era` in `src/lib/api.ts`); it used to leave them on their placeholder after a Google sign-in.

### 15. The demo lesson (2026-12-22)
User: "this demo lesson should have the best content … demo lesson should be separate". `/demo` is now its own hand-made lesson (projectile motion, 3:10), not a studio lesson and not `/preview/188`; every "Demo lesson" link already goes to `/demo`. It works whether or not a course is open.
- `src/demo/`: `script.json` (what is said) → `node scripts/demo-voice.mjs` (free local Kokoro voice, needs the toolkit next door) → `public/voice/voice-<hash>.mp3` + `voice.json` (when each word is said). `timeline.ts` gives scenes the moment of a word (`cue('up','sine')`), so a new voice moves every drawing with it. `Scenes.tsx` / `World.tsx` are plain functions of the time `t`; `Overlay.tsx` = formulas and the exam sheet; `Player.tsx` = clock, four stops (guess, turn the arrow, hit the target twice, last check), captions, chapters, controls.
- Two pictures of every scene: wide (1600×900) and tall (900×1100, phones held upright). Check both.
- **Never put its audio under `/demo…`:** the Worker answers `/demo*` and can't send part of a file, so seeking breaks. `/voice/` goes to the VPS, which can.
- Physics used everywhere: u = 20 m/s, g = 10 m/s², no air. Blue = sideways, coral = upward, lime = the flight.
- The admin Videos stats don't cover it (it has no lesson id); page views of `/demo` are counted.

### 16. Red Pen: intensity and teaching (2026-12-22)
User: "revamp full red pen game flow … dopamine and intensity … without too much graphic and distraction", "it's not filling the knowledge gap", "since it's our game moat it should be on top". One wrong call still ends the game.
- **Rhythm** (`Round.tsx`): ticks land at once; a deciding call hangs in silence first (`HOLD`, same whether right or wrong); a right round moves on by itself after its explanation's reading time (`beatOf`; "Keep this open" stops it). No stamps, floating points or flame.
- **Stakes** (`RedPen.tsx`): ×2 to ×5 (`MULT_AT`), last answer double, heartbeat on the last three (`sfx('beat')`). A fail keeps up to 2 stars; the third needs a clean run. `record.ts` keeps best run, best time, runs.
- **The fail screen teaches** (`Failed`, `Corrected`): the whole answer put right, never a wrong line shown as right; the reason; the matching model-question video (by its text, else the lecture). "Go again" starts with the same question.
- **The round's job** ("Find the line that is wrong") is the headline of the sheet, above the question.
- **Look (2026-12-25**, user: "ui not the ux … 2026 modern kind of game, very light weight, total interactive and dopamine hitting"**):** an indigo room (as the Mock up exam picture) with a white sheet in it; the room's glow follows the multiplier (`--heat`), the ✓/✗ keys go down when pressed, lime = progress and the main button. CSS only, in `red-pen.css`. Green and red are only marks and the two keys. The flow did not change.

### Status
- The app and the landing are deployed and verified live through Cloudflare:
  - end-to-end checks passed 12/12 (sign-up, interactive lesson, KaTeX article, video, no 404s);
  - landing checks passed 12/12;
  - no sideways scroll at 390px or 1280px.
- **Unpushed:** `0254c1a` and `a25b9f5`. Sections 5 and 6, plus `.github/workflows/deploy.yml`, are **uncommitted but deployed**. Push only when the user says so.

## Not built yet
- Google OAuth sign-in.
- The admin dashboard (planned inside this client).
- A link from the landing into `/courses` (for now it is "Coming soon"). The landing is the waitlist on `nanosyllabus.com`, and the app is on `live.nanosyllabus.com`.
- brilliant-sample LessonPlayer journeys as interactive lessons (that work belongs in the content repo).

### Link previews, Behaviour, Emails (2026-12-25)
- **Previews of shared links** (user: "make this preview awesome"): a course link shows a picture drawn by the server from the course's own slides (`/og/courses/<slug>.jpg`, `courseCard` in `src/lib/pages.ts`). App addresses preview too (`/app/courses/…`, `/app/watch/…`, `/preview/…`, `/app/topics/…`): `src/server/share.ts`, in step with `appHead` in the server's `spa.go`. They stay `noindex`. Raise `CARD` with the server's `cardDesign` when the drawing changes: Discord and Facebook keep a picture as long as its address is the same.
- **Behaviour** (`?tab=behaviour`, `src/screens/Behaviour.tsx`): online now, visits a day, bounce, peak, minutes per student, switching, week × hour grid, coming back, where visits come from. A visit goes on while the page is heard from (`stillHere` in `lib/stats.ts`, once a minute; the landing's `COUNT_SCRIPT` has its own copy) and ends after 30 quiet minutes.
- **Emails** (`?tab=emails`, `src/screens/Emails.tsx`): programme or subject + which of its students, test, send, history. Without `NEWS_SMTP_HOST` on the server it opens Gmail with everyone in Bcc instead.

## Rules
- Never push or deploy without the user saying so in that turn. Commit only when asked.
- **Never put secrets in `public/`.** Everything in it is published. A Cloudflare private key once landed in `public/message.txt` and was caught before it was built.
- New lessons go in `nano-syllabus-content`, not here.
- After changing `src/styles.css`, run `node scripts/sync-host-css.mjs` in the content repo so the studio previews match.
- Check UI changes in a browser at 390px and 1280px.

### 10. Course page = video playlist (2026-12-17, uncommitted)
User's design "Topic list as a video playlist" (an HTML mock-up, chosen mapping "topic = group, 2 cards"). `/app/courses/:slug` (`CoursePath.tsx` + `CoursePlaylist.tsx`) no longer draws the winding path: per unit a header (topics · videos · done), then per topic a group = trophy (its Red Pen best: grey / bronze / silver / gold) + title + **Mock up exam** (= the topic's Red Pen game), and two playlist cards: **Lecture** (ONE video, the whole concept lecture; its segments are listed as its chapters; user: "make this concept lecture as one video") and **Model questions** (segments titled Model Question/answer, Past paper). A card opens to its videos; each row opens the player at that segment (`?part=`). Per-segment progress isn't tracked: rows say Watched when the topic is done; the next topic's Lecture card is open with its first row marked Up next. A part with `model: true` (or a "Model Question …" title, older builds) goes to Model questions; the search finds model questions by their question and by "model question", labelled "Model question · …". Columns 322 px + list (1002 px max). The page is no longer shrunk with `zoom: 0.71` on phones, so `SegmentSearch` lost its enlarged phone sizes (also on `/app/courses/:slug/:subject`, which keeps the path).
- **Later 2026-12-17:** the Lecture is one plain card "<topic> Lecture" (no playlist, no expand; user: "make this as single … System software Lecture"); model-question rows show only the question, red, scrolling sideways when long (`Marquee`, `.ns-marquee` in ui.css, paused on hover, wraps with reduced motion). Thumbnails use the lesson's `posterUrl` when it has one (studio lessons have none yet), else the coloured block.

### 11. Start learning → sign in → pick a programme (2026-12-17, uncommitted)
Landing "Start learning" and the bottom "Start now" go to `/login?next=/app/topics` (`SIGN_IN` in LiveLanding.tsx; other landing links still browse `/courses`). Topics shows an undismissable **Choose your course** popup (`ChooseCourse`) when the signed-in account has no `program`: the same programme → semester picker as /onboarding (`src/components/CoursePicker.tsx`, shared), saved with `PUT /api/me/program`, then `/app/topics/<slug>`. Opening a programme no longer silently becomes an account's programme when it has none.
- **Thumbnails (2026-12-17):** the Lecture card shows the lesson's poster (the studio now makes one for every published lesson: its first slide); until a lesson has one, a title card (topic number + title on the slide blue).
- **Simplified (2026-12-17, user: "too many buttons, too much info … make it logically correct"):** ONE card per topic (number + title, "N videos · M min", Done / Locked), its videos as plain rows you click: Lecture (· N chapters), Model question N (question in red), then Mock up exam with the trophy it earns. No Watch buttons, no expanding cards, no per-row "Watched" (per-video progress isn't tracked); >3 questions → "Show N more". The course card has the page's one main action: "Up next: …" + Continue/Start. Its second count is Mock exams (was "Exercises" = the lesson count again). Per-video thumbnails = `parts[].poster` (studio Publish makes them; live lessons back-filled 2026-12-17).
- **Picker = level → programme → semester (2026-12-17, user: "+2, bachelor also … don't keep skip"):** `CoursePicker` (onboarding AND the Topics popup) asks the level first: +2 and Bachelor always, plus any other level a programme names; a level with no open programme is "Coming soon" (disabled). Chips show what's chosen (Bachelor ✕, BEI ✕) and go back. Yearly groups (Class/Year) say "Which year". No "Skip for now" anywhere.

## Review = one decision per subject (2026-12-23)
`/app/admin?tab=review` shows one card per subject (`toReview` in `src/screens/Admin.tsx`): the publish request and every waiting push of that course together, with one Approve and publish / Reject. Approving sends the request first, then the pushes, oldest first. The preview page has no approve buttons of its own; it links back to Review. `Update history` is only a history.

### Phone video controls and Change course (2026-12-24)
User (Prashant): "ratio bigrirahx phone ma, side margin add gara", "screen off hunna khojxa", "youtube jasto 10 second … double tap, up down slide ma volume", "setting ma change course".
- **All in the lesson frame, not in the toolkit's player**, so lessons already live have them without a rebuild. Studio preview and share links use their own frame and do not.
- `src/frame/touch.ts`: two taps on the left/right 40% of the picture = 10 s back/ahead, further taps add up; it presses the player's own progress bar. A single tap there waits 280 ms; the middle acts at once. Sliding up/down = volume, **only in full screen** (in the page it scrolls). iPhones ignore a page's volume, so there it says to use the phone's buttons. Arrow keys still skip 5 s.
- 16:9 with black sides in full screen on phones: `PLAYER_FIXES` in `src/frame/main.tsx`. Desktop and tablets are unchanged.
- `src/lib/awake.ts`: the page (the sandbox may not) holds a screen wake lock while `tick` says the video moves, and for 60 s after.
- A lesson opened with the phone already sideways now starts full screen (`untilPlayer`).
- Account → Study details → **Course · Change**: the `CoursePicker` (level, then programme), `PUT /api/me/program`, then its Topics. Purchases and progress stay.

### From one question to the next without a flicker (2026-12-24)
User: "it should be smooth while changing why flickering bro?" (Last Minute Prep). Four causes, each gone:
- `PageFade` was keyed by the whole address, so every lesson built the page anew and faded it in. All lesson pages share one key now; state that belongs to one lesson must reset on `l.id`/`part`.
- `Watch` drew nothing until the next lesson's data came: it keeps the one before (`held`). Rows are fetched ahead on hover/touch.
- The docked frame forgot its height (`lastDock` keeps it) and was empty while loading (`.lesson-cover`, taken away by the frame's new `ready` message, or after 8 s).
- The playlist jumped to put the playing row at the top: now only when that row is out of sight, and it glides.

### Videos that got stuck, title row, sign-up by email (2026-12-25)
User (Prashant): fast switching in Last Minute Prep hangs, "This lesson didn't load", segment 1 stuck on loading, "youtube jasto banam".
- **Cause shown in a test:** asked again at the same address, a clip waits behind the request that is stuck. The frame (`src/frame/main.tsx`) adds `?again=N` to every reload and really closes a dropped clip, so live lessons have it without a rebuild; the toolkit's `Scene.jsx` does the same.
- **Switching** (`LessonBody.tsx`): opened within 700 ms of the last one, a docked video waits 300 ms, so videos flicked past are never fetched. A frame that says nothing is opened again by itself (9 s, 12 s, then the error at 20 s).
- **Title row** (`QuestionPlaylist.tsx`): YouTube's: a 20 px title, then the subject's icon, name and topic.
- **Sign-up is by email only** (`AuthPage.tsx`; Google stays on `/login`): the account is made after the 6-digit code, which lasts 1 day (server `CodeTTL`; reset codes 15 minutes). `ns-signup-wait` brings the code step back when the page is reopened.
- **A page is never "not found" because the server was silent** (2026-12-25; it happened to `/courses` just after a deploy, when no saved copy exists yet): the Worker asks the catalogue again after 2 s (`get` in `src/server/origin.ts`), then lets the Go server make the page (`pageFromOrigin`), then says 503.

### Ten UI rules (2026-12-25)
User (a list from a video on avoiding the AI-made look): 1 no coloured left borders · 2 delete extra text · 3 never nest modals · 4 plain copy · 5 critique it, then delete more · 6 badges are for exceptions · 7 no layout shift · 8 the full row is clickable · 9 study real apps · 10 one skeleton. **Every new screen follows them.**
- **One placeholder:** `src/ui/Skeleton.tsx`, the size of what it stands for. Give a loading page its own `key`, else Preact reuses its root and the browser counts a jump.
- **Asking again:** `src/ui/ConfirmButton.tsx` (the button turns into the question), never `confirm()` on top of a dialog. Payments: `PayDecision` in `Admin.tsx`, the same in the list and beside the screenshot.
- **Full rows:** the row's one link gets `after:absolute after:inset-0` and `data-no-press`; the row is `relative`. No hover effect on a row that opens nothing.
- **Only real data.** You lost its sample chart, activity log and "days left"; Settings lost buttons and switches nothing read (second email, voice, teacher, board, sounds, reminders), the invoice list and payment history (both redirect to Premium) and `?demo=1`. "Change password" opens `/forgot`, which signed-in learners may use now.
- **Badges:** Done is a tick, a watched video has a blue line, Locked and Coming soon keep a chip.
- The course page (`CourseDetail.tsx`) is title, price, one action, what's inside.

### The phone shows the computer's slide; mobile check (2026-12-26)
User (Prashant): "phone ko output lai real output bujhirahxan … player ko ratio fix, portrait and landscape both", "text select hunna khojdo raixa".
- **All in the lesson frame** (`src/frame/slide.ts`), so live lessons have it without a rebuild; studio previews and share links do not.
  - The player's one-column phone layout is never used: the frame answers its `WIDE` media query with yes, and the player's own camera scales the computer's slide down. If the toolkit rewrites that query, change the match here.
  - Safari (every iPhone browser, and Mac) draws positioned HTML inside an SVG in the wrong place (WebKit bug 23113), so KaTeX labels flew off their figures. The frame turns KaTeX's `top` into margins there. Any new HTML in a `foreignObject` must have no `position`, `transform` or `opacity`.
  - A slide is fitted again whenever its size or the picture's changes (`refit`). In full screen on a phone it ends above the controls. Words on the video can't be selected.
- **After any UI change, run `node scripts/mobile-check.mjs`, look at the pictures, and fix phone problems before saying it is done** (`/mobile-check`; for a small change one page and two phones are enough). iPhones run on WebKit: Chromium alone never showed the label bug. On Arch, WebKit needs Ubuntu 24.04's `libicu74` and `libxml2` files in `~/.cache/ms-playwright/webkit-*/minibrowser-wpe/sys/lib/`.
- A breakpoint below `max-sm` must be in rem (`max-[24rem]:`): one in px loses to `max-sm`.
