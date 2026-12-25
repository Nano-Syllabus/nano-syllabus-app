// /app/admin: Overview (what stands out, in words, then the numbers) and Videos (how much of each is really watched and
// where people stop; ?video=<lesson>:<part> opens one). 2026-12-22, user: "to know what part we can improve in the
// videos", then "things are hard to see and i am not viewing insight level of things".
// The numbers come from lib/stats.ts; teachers' and admins' own visits are never counted.

import { useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronRight, Clock, CreditCard, Eye, LogOut, Moon, Pause, Play, RotateCcw, SkipForward, TrendingDown, TrendingUp, UserX, Video as VideoIcon } from 'lucide-react';
import { ErrorBox } from '../components/bits';
import { useQuery } from '../lib/api';
import { isModel, LECTURE, questionText } from '../lib/parts';

type Totals = { visitors: number; courseViews: number; opens: number; viewers: number; minutes: number; covered: number; finished: number; signups: number; courseVisitors: number; buyVisitors: number; buyers: number; loggedIn: number; loggedInNew: number; freeViewers: number; learning: number; sales: number; salesPaisa: number };
type Day = { day: string; visitors: number; opens: number; minutes: number; signups: number };
type CourseRow = { slug: string; title: string; views: number; visitors: number; viewers: number; opens: number; minutes: number; covered: number; buy: number; sales: number };
type VideoRow = { lessonId: number; part: string; title: string; topic: string; question: string; course: string; opens: number; plays: number; viewers: number; minutes: number; total: number; covered: number; finished: number; replays: number };
type Overview = { days: number; since: string | null; now: Totals; before: Totals | null; series: Day[]; courses: CourseRow[]; videos: VideoRow[]; pages: { page: string; views: number; visitors: number }[]; hours: number[];
  students: { total: number; never: number; quiet: number; active: number; waiting: number }; stuck: { lessonId: number; title: string; topic: string; course: string; started: number; finished: number }[] };
type Part = { id: string; title: string; model?: boolean; seconds?: number };
type VideoDetail = {
  lessonId: number; part: string; title: string; topic: string; course: string; parts: Part[] | null; bucket: number; total: number; opens: number; plays: number; viewers: number; phones: number;
  minutes: number; covered: number; finished: number; watched: number[]; back: number[]; skip: number[]; pause: number[]; left: number[];
};

const RANGES = [{ d: 1, label: 'Today' }, { d: 7, label: '7 days' }, { d: 30, label: '30 days' }, { d: 90, label: '90 days' }];
/** Fewer plays than this say little about a video. */
const ENOUGH = 5;

export const num = (n: number) => Math.round(n).toLocaleString('en-IN');
export const pct = (f: number) => `${Math.round(f * 100)}%`;
export const mins = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${Math.round(m % 60)} min` : m > 0 && m < 1 ? '<1 min' : `${Math.round(m)} min`);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const dayName = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const videoName = (v: { part: string; title: string; question: string }) => (v.part === LECTURE ? v.title : questionText(v.question) || 'Model question');

export const card = 'rounded-[20px] border border-border bg-card';
const th = 'px-3 py-3 text-left text-[13px] font-semibold text-text-secondary whitespace-nowrap';
export const td = 'px-3 py-3.5 text-[15px] tabular-nums text-text-primary whitespace-nowrap';
export const people = (n: number) => `${num(n)} ${n === 1 ? 'person' : 'people'}`;
export const students = (n: number) => `${num(n)} ${n === 1 ? 'student' : 'students'}`;

export function useStats(days: number) {
  return useQuery<Overview>(`admin:stats:${days}`, `/api/admin/stats?days=${days}`);
}

export function usePeriod() {
  const [params, setParams] = useSearchParams();
  const days = RANGES.find((r) => String(r.d) === params.get('days'))?.d ?? 30;
  const set = (k: string, v: string | null) => setParams((p) => { const q = new URLSearchParams(p); if (v === null) q.delete(k); else q.set(k, v); return q; });
  const picker = (
    <div role="group" aria-label="Period" className="flex w-fit gap-1 rounded-full bg-bg-secondary p-1">
      {RANGES.map((r) => (
        <button key={r.d} type="button" aria-pressed={days === r.d} onClick={() => set('days', String(r.d))}
          className={'whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-semibold transition ' + (days === r.d ? 'bg-card text-text-primary shadow-sm' : 'text-text-secondary hover:text-text-primary')}>
          {r.label}
        </button>
      ))}
    </div>
  );
  return { days, params, set, picker };
}

/* ── Overview ────────────────────────────────────────────────────────── */

type Insight = { icon: ReactNode; title: string; text: string; to?: string; act?: string; bad?: boolean };

/** What the numbers say, in words, the most useful first. Only what enough people back up. */
function insights(d: Overview): Insight[] {
  const out: Insight[] = [];
  const { now, before, students: st } = d;
  const worst = weakest(d.videos)[0];
  if (worst) out.push({ bad: true, icon: <VideoIcon size={20} />, title: `People watch only ${pct(worst.covered)} of “${videoName(worst)}”`, text: `${pct(worst.finished)} of ${num(worst.plays)} plays reach the end. Fixing this video helps the most.`, to: `?tab=videos&video=${worst.lessonId}:${worst.part}&days=${d.days}`, act: 'See where they stop' });
  if (now.courseVisitors >= 10 && now.viewers / now.courseVisitors < 0.5) out.push({ bad: true, icon: <Eye size={20} />, title: `Only ${pct(now.viewers / now.courseVisitors)} of the people who open a course watch a video`, text: `${people(now.courseVisitors)} opened a course page, ${num(now.viewers)} watched something. Make the free lesson easier to find on that page.`, to: '/courses', act: 'Open the course pages' });
  if (now.buyVisitors >= 5 && now.buyers / now.buyVisitors < 0.3) out.push({ bad: true, icon: <CreditCard size={20} />, title: `${people(now.buyVisitors)} opened the payment page, ${now.buyers ? num(now.buyers) : 'nobody'} paid`, text: 'They wanted the course and stopped at paying. Check the price and how clear the steps are.', to: '?tab=payments', act: 'See payments' });
  if (st.never >= 2 && st.never / st.total >= 0.2) out.push({ bad: true, icon: <UserX size={20} />, title: `${num(st.never)} of ${students(st.total)} never opened a lesson`, text: 'They made an account and left. Write to them with a link to one good first lesson.', to: '?tab=students&show=never', act: 'See who' });
  const stuck = d.stuck.find((t) => t.finished / t.started < 0.4);
  if (stuck) out.push({ bad: true, icon: <LogOut size={20} />, title: `${stuck.finished ? `Only ${num(stuck.finished)}` : 'None'} of ${students(stuck.started)} finished “${stuck.title}”`, text: `${stuck.course}${stuck.topic ? ` · ${stuck.topic}` : ''}. A topic counts as finished when all its videos are watched. Counted since the site opened.`, to: `?tab=videos&video=${stuck.lessonId}:${LECTURE}&days=${d.days}`, act: 'See the video' });
  if (st.quiet >= 2) out.push({ bad: true, icon: <Moon size={20} />, title: `${students(st.quiet)} stopped learning`, text: 'They studied before, but not in the last two weeks. A new lesson is a good reason to write to them.', to: '?tab=students&show=quiet', act: 'See who' });
  const change = before?.visitors ? (now.visitors - before.visitors) / before.visitors : 0;
  if (before && before.visitors >= 10 && Math.abs(change) >= 0.2) out.push({ bad: change < 0, icon: change > 0 ? <TrendingUp size={20} /> : <TrendingDown size={20} />, title: `${pct(Math.abs(change))} ${change > 0 ? 'more' : 'fewer'} visitors than before`, text: `${num(now.visitors)} now, ${num(before.visitors)} in the ${d.days === 1 ? 'day' : `${d.days} days`} before.` });
  const top = [...d.courses].sort((a, b) => b.minutes - a.minutes)[0];
  const all = d.courses.reduce((n, c) => n + c.minutes, 0);
  if (top && all >= 30 && top.minutes / all >= 0.5 && d.courses.filter((c) => c.minutes > 0).length > 1) out.push({ icon: <TrendingUp size={20} />, title: `${top.title} is ${pct(top.minutes / all)} of all watching`, text: 'This is what students come for. New videos here reach the most people.' });
  const opens = d.hours.reduce((n, h) => n + h, 0);
  if (opens >= 30) {
    const two = d.hours.map((h, i) => h + d.hours[(i + 1) % 24]);
    const at = peak(two);
    const hour = (h: number) => `${h % 12 || 12} ${h % 24 < 12 ? 'am' : 'pm'}`;
    if (two[at] / opens >= 0.15) out.push({ icon: <Clock size={20} />, title: `Most studying happens from ${hour(at)} to ${hour(at + 2)}`, text: `${pct(two[at] / opens)} of videos are opened then. Post and send messages a little before.` });
  }
  return out.slice(0, 6);
}

const weakest = (videos: VideoRow[]) => videos.filter((v) => v.plays >= ENOUGH && v.covered < 0.7).sort((a, b) => a.covered - b.covered);

/** `review`: how many subjects wait for a review; null while loading. */
export function OverviewTab({ review }: { review: number | null }) {
  const { days, picker } = usePeriod();
  const { data, error } = useStats(days);
  if (error) return <ErrorBox message={error.message} retry={() => location.reload()} />;
  if (!data) return <>{picker}<Loading /></>;
  const { now, before, students: st } = data;
  const found = insights(data);

  return (
    <section className="grid min-w-0 gap-6">
      {(st.waiting > 0 || !!review) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {st.waiting > 0 && <Todo to="?tab=payments" n={st.waiting} text={st.waiting === 1 ? 'payment to check' : 'payments to check'} note="A student is waiting for access." />}
          {!!review && <Todo to="?tab=review" n={review} text={review === 1 ? 'subject to review' : 'subjects to review'} note="New lessons and subjects go live when you approve them." />}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-xl font-semibold text-text-primary">What stands out</h2>
        {picker}
      </div>
      {found.length ? (
        <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
          {found.map((f) => (
            <li key={f.title} className={card + ' flex gap-4 p-5'}>
              <span className={'grid h-10 w-10 flex-none place-items-center rounded-full ' + (f.bad ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300' : 'bg-brand-soft text-brand-text')}>{f.icon}</span>
              <span className="grid min-w-0 content-start gap-1.5">
                <b className="text-[17px] font-semibold leading-6 text-text-primary">{f.title}</b>
                <span className="text-[15px] leading-6 text-text-secondary">{f.text}</span>
                {f.to && <Link to={f.to} className="mt-1 inline-flex w-fit items-center gap-1 text-[15px] font-semibold text-brand-text">{f.act} <ArrowRight size={16} /></Link>}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={card + ' m-0 p-5 text-[15px] text-text-secondary'}>Nothing stands out yet. As more people visit and watch, this is where you see what to fix first.</p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Visitors" value={num(now.visitors)} note={`${num(now.courseViews)} course page views`} now={now.visitors} before={before?.visitors} />
        <Tile label="Students learning" value={num(now.learning)} note={`${num(now.signups)} new ${now.signups === 1 ? 'account' : 'accounts'}`} now={now.learning} before={before?.learning} />
        <Tile label="Average watched" value={now.opens ? pct(now.covered) : '–'} note={`${num(now.opens)} videos opened`} now={now.covered} before={before?.covered} />
        <Tile label="Sales" value={`Rs. ${num(now.salesPaisa / 100)}`} note={`${num(now.sales)} ${now.sales === 1 ? 'payment' : 'payments'}`} now={now.salesPaisa} before={before?.salesPaisa} />
      </div>
      <Since d={data} />

      <Funnel now={now} />
      {days > 1 && <Daily series={data.series} />}

      <Panel title="Courses" note="From seeing the course to buying it.">
        <Table head={['Course', 'Visitors', 'Watched a video', 'Average watched', 'Time watched', 'Opened payment', 'Bought']} empty={!data.courses.length && 'No course yet.'}>
          {data.courses.map((c) => (
            <tr key={c.slug} className="border-t border-border">
              <td className={td + ' min-w-[190px] !whitespace-normal font-semibold'}>{c.title}</td>
              <td className={td}>{num(c.visitors)}</td>
              <td className={td}>{num(c.viewers)}</td>
              <td className={td}>{c.covered ? pct(c.covered) : '–'}</td>
              <td className={td}>{mins(c.minutes)}</td>
              <td className={td}>{num(c.buy)}</td>
              <td className={td}>{num(c.sales)}</td>
            </tr>
          ))}
        </Table>
      </Panel>

      <Panel title="Most visited pages">
        <Table head={['Page', 'Views', 'Visitors']} empty={!data.pages.length && 'No visit counted yet.'}>
          {data.pages.slice(0, 10).map((p) => (
            <tr key={p.page} className="border-t border-border">
              <td className={td + ' font-semibold'}>{pageLabel(p.page, data.courses)}</td>
              <td className={td}>{num(p.views)}</td>
              <td className={td}>{num(p.visitors)}</td>
            </tr>
          ))}
        </Table>
      </Panel>
    </section>
  );
}

function Todo({ to, n, text, note }: { to: string; n: number; text: string; note: string }) {
  return (
    <Link to={to} className="flex items-center gap-4 rounded-[20px] border border-brand bg-brand-soft p-5 no-underline transition hover:-translate-y-0.5">
      <b className="text-4xl font-semibold tabular-nums text-brand-text">{num(n)}</b>
      <span className="grid min-w-0 flex-1"><b className="text-[17px] font-semibold text-text-primary">{text}</b><span className="text-sm text-text-secondary">{note}</span></span>
      <ArrowRight size={20} className="flex-none text-brand-text" />
    </Link>
  );
}

function Since({ d }: { d: Overview }) {
  return (
    <p className="-mt-2 mb-0 text-sm text-text-secondary">
      {d.since ? `Visits and watching are counted since ${dayName(d.since)}.` : 'Visits and watching have not been counted yet: they fill in as people come. Accounts, finished lessons and sales go back to the start.'}
      {' '}Your team’s own visits are left out.{d.before ? ' Arrows compare with the same number of days before.' : ''}
    </p>
  );
}

/** The whole way from a visit to a sale (2026-12-23, user). Each step counts who did it in the period, so a returning
 *  student is in "Logged in" without being in "Signed up"; that is why every share is of the visitors. */
function Funnel({ now }: { now: Totals }) {
  const steps = [
    { label: 'Visited the site', n: now.visitors },
    { label: 'Opened a course page', n: now.courseVisitors },
    { label: 'Signed up', n: now.signups, note: 'New accounts' },
    { label: 'Logged in', n: now.loggedIn, note: now.loggedIn ? `${num(now.loggedInNew)} new, ${num(now.loggedIn - now.loggedInNew)} came back` : '' },
    { label: 'Watched a free lesson', n: now.freeViewers, note: 'Or opened the demo lesson' },
    { label: 'Opened the payment page', n: now.buyVisitors },
    { label: 'Bought a course', n: now.buyers },
  ];
  const max = Math.max(...steps.map((s) => s.n));
  if (!max) return null;
  // Centred bands as wide as their count, joined by slopes: the shape is the numbers, so a step more people did than
  // the one before it (someone logging in without opening a course page) is a little wider, never hidden.
  const width = (n: number) => (n ? Math.max(3, (n / max) * 100) : 0);
  const slope = (from: number, to: number) => `polygon(${50 - from / 2}% 0, ${50 + from / 2}% 0, ${50 + to / 2}% 100%, ${50 - to / 2}% 100%)`;
  const row = 'grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_68px] gap-x-2 sm:grid-cols-[210px_minmax(0,1fr)_130px] sm:gap-x-6';
  return (
    <Panel title="From visitor to buyer" note="How many people did each step in this period.">
      <ol className="m-0 grid list-none p-0">
        {steps.map((s, i) => (
          <li key={s.label}>
            <div className={row + ' min-h-[48px]'}>
              <span className="self-center py-1 text-[15px] font-medium leading-5 text-text-primary">{s.label}{s.note && <span className="block text-[13px] font-normal text-text-secondary">{s.note}</span>}</span>
              <span aria-hidden className="grid justify-items-center">
                {s.n ? <span className="h-full bg-brand" style={{ width: `${width(s.n)}%` }} /> : <span className="h-0.5 w-6 self-center rounded-full bg-text-secondary opacity-40" />}
              </span>
              <span className="self-center text-right text-[13px] leading-5 text-text-secondary">
                <b className="block text-[19px] font-semibold leading-6 tabular-nums text-text-primary">{num(s.n)}</b>
                {i > 0 && now.visitors > 0 && s.n <= now.visitors && <>{s.n && s.n / now.visitors < 0.005 ? '<1%' : pct(s.n / now.visitors)}<span className="max-sm:sr-only"> of visitors</span></>}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div aria-hidden className={row}>
                <span className="col-start-2 h-6 bg-brand opacity-20" style={{ clipPath: slope(width(s.n), width(steps[i + 1].n)) }} />
              </div>
            )}
          </li>
        ))}
      </ol>
      <p className="mb-0 mt-3 text-[13px] text-text-secondary sm:hidden">Percentages are of all visitors.</p>
    </Panel>
  );
}

const PAGES: Record<string, string> = { home: 'Landing page', courses: 'All courses', topics: 'My topics', signup: 'Sign up', login: 'Sign in', games: 'Games', demo: 'Demo lesson', 'buy-semester': 'Payment · whole semester' };
function pageLabel(page: string, courses: CourseRow[]) {
  const [kind, slug] = page.split(':');
  if (!slug) return PAGES[kind] ?? page;
  const name = courses.find((c) => c.slug === slug)?.title ?? slug;
  return kind === 'program' ? `Programme · ${slug.toUpperCase()}` : kind === 'buy' ? `Payment · ${name}` : `Course · ${name}`;
}

/* ── Videos ──────────────────────────────────────────────────────────── */

export function VideosTab() {
  const { days, params, set, picker } = usePeriod();
  const { data, error } = useStats(days);
  const video = /^(\d+):([\w.-]+)$/.exec(params.get('video') ?? '');
  const open = (v: { lessonId: number; part: string }) => { set('video', `${v.lessonId}:${v.part}`); window.scrollTo(0, 0); };
  if (video) return <section className="grid min-w-0 gap-6"><Video lesson={Number(video[1])} part={video[2]} days={days} back={() => set('video', null)} picker={picker} /></section>;
  if (error) return <ErrorBox message={error.message} retry={() => location.reload()} />;
  if (!data) return <>{picker}<Loading /></>;
  const { now, before } = data;
  const weak = weakest(data.videos).slice(0, 4);
  return (
    <section className="grid min-w-0 gap-6">
      {picker}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Videos opened" value={num(now.opens)} note={`by ${people(now.viewers)}`} now={now.opens} before={before?.opens} />
        <Tile label="Time watched" value={mins(now.minutes)} now={now.minutes} before={before?.minutes} />
        <Tile label="Average watched" value={now.opens ? pct(now.covered) : '–'} note="of each video" now={now.covered} before={before?.covered} />
        <Tile label="Watched to the end" value={now.opens ? pct(now.finished) : '–'} note="of videos started" now={now.finished} before={before?.finished} />
      </div>
      <Since d={data} />

      <Panel title="Improve these first" note={`The videos people watch least of, with at least ${ENOUGH} plays.`}>
        {weak.length ? (
          <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
            {weak.map((v) => (
              <li key={`${v.lessonId}:${v.part}`}>
                <button type="button" onClick={() => open(v)} className="grid h-full w-full content-start gap-1.5 rounded-[14px] border border-border bg-bg-secondary p-4 text-left transition hover:border-border-strong">
                  <b className="line-clamp-2 text-base font-semibold text-text-primary">{videoName(v)}</b>
                  <span className="text-[15px] text-text-secondary">People watch {pct(v.covered)} of it; {pct(v.finished)} reach the end.</span>
                  <span className="inline-flex items-center gap-1 text-[15px] font-semibold text-brand-text">See where they stop <ChevronRight size={16} /></span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-[15px] text-text-secondary">{data.videos.some((v) => v.plays >= ENOUGH) ? 'No video is falling behind: people watch at least 70% of each.' : 'Not enough plays yet to judge a video.'}</p>
        )}
      </Panel>

      <Panel title="All videos" note="Click a video to see its attention, second by second.">
        <Videos rows={data.videos} open={open} />
      </Panel>

      {data.stuck.length > 0 && (
        <Panel title="Topics students start but don’t finish" note="From saved progress, since the site opened. Finished means every video of the topic was watched.">
          <Table head={['Topic', 'Started', 'Finished', 'Share']}>
            {data.stuck.map((t) => (
              <tr key={t.lessonId} className="cursor-pointer border-t border-border transition hover:bg-bg-secondary" onClick={() => open({ lessonId: t.lessonId, part: LECTURE })}>
                <td className={td + ' min-w-[230px] !whitespace-normal'}><button type="button" className="text-left font-semibold">{t.title}</button><span className="block text-[13px] text-text-secondary">{[t.course, t.topic].filter(Boolean).join(' · ')}</span></td>
                <td className={td}>{num(t.started)}</td>
                <td className={td}>{num(t.finished)}</td>
                <td className={td}><Share f={t.finished / t.started} /></td>
              </tr>
            ))}
          </Table>
        </Panel>
      )}
    </section>
  );
}

const Share = ({ f }: { f: number }) => (
  <span className="flex items-center gap-2.5">
    <span className="h-2 w-20 overflow-hidden rounded-full bg-bg-tertiary"><span className="block h-full rounded-full bg-brand" style={{ width: pct(f) }} /></span>
    {pct(f)}
  </span>
);

type Sort = 'opens' | 'covered' | 'finished' | 'replays' | 'minutes';
function Videos({ rows, open }: { rows: VideoRow[]; open: (v: VideoRow) => void }) {
  const [sort, setSort] = useState<{ by: Sort; up: boolean }>({ by: 'opens', up: false });
  const [all, setAll] = useState(false);
  const sorted = useMemo(() => {
    // Watched, finished and gone back mean nothing for a video nobody played: those stay last.
    const need = sort.by === 'covered' || sort.by === 'finished' || sort.by === 'replays';
    return [...rows].sort((a, b) => (need ? Number(!a.plays) - Number(!b.plays) : 0) || (sort.up ? 1 : -1) * (a[sort.by] - b[sort.by]));
  }, [rows, sort]);
  const col = (by: Sort, label: string) => (
    <button type="button" onClick={() => setSort((s) => ({ by, up: s.by === by ? !s.up : by === 'covered' || by === 'finished' }))} className="inline-flex items-center gap-1 font-semibold hover:text-text-primary" aria-label={`Sort by ${label}`}>
      {label}
      {sort.by === by && (sort.up ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
    </button>
  );
  return (
    <>
      <Table head={['Video', col('opens', 'Opened'), 'People', col('covered', 'Average watched'), col('finished', 'To the end'), col('replays', 'Went back'), col('minutes', 'Time watched')]} empty={!rows.length && 'No video opened in this period.'}>
        {(all ? sorted : sorted.slice(0, 12)).map((v) => (
          <tr key={`${v.lessonId}:${v.part}`} className="cursor-pointer border-t border-border transition hover:bg-bg-secondary" onClick={() => open(v)}>
            <td className={td + ' min-w-[230px] max-w-[380px] !whitespace-normal'}>
              <button type="button" className="line-clamp-2 text-left text-[15px] font-semibold text-text-primary">{videoName(v)}</button>
              <span className="mt-0.5 block text-[13px] text-text-secondary">{[v.course, v.topic, v.part === LECTURE ? '' : 'Model question', v.total ? clock(v.total) : ''].filter(Boolean).join(' · ')}</span>
            </td>
            <td className={td}>{num(v.opens)}</td>
            <td className={td}>{num(v.viewers)}</td>
            <td className={td}>
              {v.plays ? (
                <Share f={v.covered} />
              ) : '–'}
            </td>
            <td className={td}>{v.plays ? pct(v.finished) : '–'}</td>
            <td className={td}>{v.plays ? `${v.replays.toFixed(1)}×` : '–'}</td>
            <td className={td}>{mins(v.minutes)}</td>
          </tr>
        ))}
      </Table>
      {sorted.length > 12 && <button type="button" onClick={() => setAll(!all)} className="ns-btn ns-btn-outline ns-btn-sm mt-3">{all ? 'Show fewer' : `Show all ${sorted.length}`}</button>}
    </>
  );
}

const METRICS = [
  { id: 'opens', label: 'Videos opened', text: num },
  { id: 'visitors', label: 'Visitors', text: num },
  { id: 'minutes', label: 'Time watched', text: mins },
  { id: 'signups', label: 'New accounts', text: num },
] as const;

function Daily({ series }: { series: Day[] }) {
  const [id, setId] = useState<(typeof METRICS)[number]['id']>('opens');
  const m = METRICS.find((x) => x.id === id)!;
  const max = Math.max(1, ...series.map((d) => d[id]));
  return (
    <Panel title="Day by day" side={(
      <select aria-label="What to show" value={id} onChange={(e) => setId(e.currentTarget.value as typeof id)} className="h-9 rounded-[12px] border border-border bg-card px-3 text-sm text-text-primary">
        {METRICS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
      </select>
    )}>
      <Bars values={series.map((d) => d[id])} max={max} height={160} top={m.text(max)} label={`${m.label}, day by day`}
        tip={(i) => <><b>{m.text(series[i][id])}</b><br />{dayName(series[i].day)}</>} />
      <div className="mt-2 flex justify-between text-[13px] text-text-secondary"><span>{dayName(series[0].day)}</span><span>Today</span></div>
    </Panel>
  );
}

/* ── one video ───────────────────────────────────────────────────────── */

type Segment = { title: string; from: number; to: number };

/** The video's chapters with the time each one starts, fitted to the length the player reports. */
function segmentsOf(d: VideoDetail): Segment[] {
  const parts = (d.parts ?? []).filter((p) => (d.part === LECTURE ? !isModel(p) : p.id === d.part));
  const sum = parts.reduce((n, p) => n + (p.seconds ?? 0), 0);
  if (!d.total || !parts.length || parts.some((p) => !p.seconds)) return d.total ? [{ title: 'Whole video', from: 0, to: d.total }] : [];
  let at = 0;
  return parts.map((p) => {
    const from = at;
    at += (p.seconds! / sum) * d.total;
    return { title: isModel(p) ? questionText(p.title) : p.title, from, to: at };
  });
}

const peak = (v: number[]) => v.reduce((best, x, i) => (x > v[best] ? i : best), 0);

function findings(d: VideoDetail, segs: Segment[]) {
  const out: { icon: ReactNode; title: string; text: string }[] = [];
  const at = (i: number) => segs.find((s) => i * d.bucket < s.to - 0.01) ?? segs[segs.length - 1];
  const where = (i: number) => `${clock(i * d.bucket)}, in “${at(i)?.title ?? 'the video'}”`;
  // The steepest loss over 15 seconds.
  let drop = 0, dropAt = 0;
  for (let i = 0; i + 3 < d.watched.length; i++) {
    const lost = (d.watched[i] - d.watched[i + 3]) / d.plays;
    if (lost > drop) [drop, dropAt] = [lost, i];
  }
  if (drop >= 0.1) {
    out.push({ icon: <LogOut size={16} />, title: `${pct(drop)} stop within 15 seconds of ${clock(dropAt * d.bucket)}`,
      text: dropAt * d.bucket < 15 ? 'They leave right at the start. Open with the exam question or the result, and cut the introduction.' : `It happens at ${where(dropAt)}. Watch that part: it may be too slow, too long, or missing a step.` });
  }
  const often = (n: number) => n >= Math.max(3, d.plays * 0.15);
  const b = peak(d.back), p = peak(d.pause), s = peak(d.skip);
  if (often(d.back[b])) out.push({ icon: <RotateCcw size={16} />, title: `Watched again ${d.back[b]} times from ${clock(b * d.bucket)}`, text: `People go back to ${where(b)}. It is probably hard to follow: explain it slower or add a picture.` });
  if (often(d.pause[p])) out.push({ icon: <Pause size={16} />, title: `Paused ${d.pause[p]} times at ${clock(p * d.bucket)}`, text: `At ${where(p)}. People may be copying notes or need more time: hold the slide longer.` });
  if (often(d.skip[s])) out.push({ icon: <SkipForward size={16} />, title: `Skipped ${d.skip[s]} times from ${clock(s * d.bucket)}`, text: `People jump ahead at ${where(s)}. It may repeat something they know: shorten it.` });
  return out;
}

function Video({ lesson, part, days, back, picker }: { lesson: number; part: string; days: number; back: () => void; picker: ReactNode }) {
  const { data: d, error } = useQuery<VideoDetail>(`admin:stats:video:${lesson}:${part}:${days}`, `/api/admin/stats/lessons/${lesson}?part=${encodeURIComponent(part)}&days=${days}`);
  const segs = useMemo(() => (d ? segmentsOf(d) : []), [d]);
  const goBack = <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" onClick={back} className="inline-flex w-fit items-center gap-1.5 text-[15px] font-semibold text-brand-text"><ArrowLeft size={18} /> All videos</button>{picker}</div>;
  if (error) return <>{goBack}<ErrorBox message={error.message} retry={() => location.reload()} /></>;
  if (!d) return <>{goBack}<Loading /></>;
  const question = d.parts?.find((p) => p.id === d.part)?.title ?? '';
  const found = d.plays >= ENOUGH ? findings(d, segs) : [];
  const sum = (v: number[], s: Segment) => v.reduce((n, x, i) => (i * d.bucket >= s.from - d.bucket / 2 && i * d.bucket < s.to - d.bucket / 2 ? n + x : n), 0);
  const share = (at: number) => (d.plays ? (d.watched[Math.max(0, Math.min(d.watched.length - 1, Math.round(at / d.bucket)))] ?? 0) / d.plays : 0);

  return (
    <>
      {goBack}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-[760px]">
          <h2 className="m-0 text-2xl font-semibold leading-snug text-text-primary">{videoName({ part: d.part, title: d.title, question })}</h2>
          <p className="mb-0 mt-1 text-[15px] text-text-secondary">{[d.course, d.topic, d.part === LECTURE ? 'Lecture' : 'Model question', d.total ? clock(d.total) : ''].filter(Boolean).join(' · ')}</p>
        </div>
        <Link to={`/app/watch/${d.lessonId}?part=${encodeURIComponent(d.part)}`} className="ns-btn ns-btn-outline ns-btn-sm"><Play size={14} /> Watch it</Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Opened" value={num(d.opens)} note={`by ${num(d.viewers)} ${d.viewers === 1 ? 'person' : 'people'}`} />
        <Tile label="Average watched" value={d.plays ? pct(d.covered) : '–'} note="of the video" />
        <Tile label="Watched to the end" value={d.plays ? pct(d.finished) : '–'} />
        <Tile label="On a phone" value={d.opens ? pct(d.phones / d.opens) : '–'} note={`${mins(d.minutes)} watched`} />
      </div>
      {!d.plays ? (
        <Panel title="Attention"><p className="m-0 text-[15px] text-text-secondary">{d.opens ? 'Opened, but not played in this period.' : 'Not opened in this period.'}</p></Panel>
      ) : (
        <>
          <Panel title="What to improve">
            {found.length ? (
              <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
                {found.map((f) => (
                  <li key={f.title} className="flex gap-3 rounded-[14px] border border-border bg-bg-secondary p-4">
                    <span className="mt-0.5 flex-none text-brand-text">{f.icon}</span>
                    <span><b className="block text-base font-semibold text-text-primary">{f.title}</b><span className="mt-1 block text-[15px] leading-6 text-text-secondary">{f.text}</span></span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-[15px] text-text-secondary">{d.plays < ENOUGH ? `Only ${d.plays} ${d.plays === 1 ? 'play' : 'plays'} so far. Suggestions appear from ${ENOUGH}.` : 'No weak spot stands out: people leave, pause and go back evenly.'}</p>
            )}
          </Panel>
          <Panel title="Attention" note="How many of the people who started are watching at each moment.">
            <Attention d={d} segs={segs} />
          </Panel>
          <Panel title="Chapters">
            <Table head={['Chapter', 'Starts', 'Watching at start', 'Watching at end', 'Left here', 'Went back', 'Paused', 'Skipped']}>
              {segs.map((s, i) => (
                <tr key={i} className="border-t border-border">
                  <td className={td + ' min-w-[200px] max-w-[340px] !whitespace-normal font-semibold'}>{s.title}</td>
                  <td className={td}>{clock(s.from)}</td>
                  <td className={td}>{pct(share(s.from))}</td>
                  <td className={td}>{pct(share(s.to - d.bucket))}</td>
                  <td className={td}>{sum(d.left, s)}</td>
                  <td className={td}>{sum(d.back, s)}</td>
                  <td className={td}>{sum(d.pause, s)}</td>
                  <td className={td}>{sum(d.skip, s)}</td>
                </tr>
              ))}
            </Table>
          </Panel>
        </>
      )}
    </>
  );
}

/** Who is still watching, and under it on the same time line, where people went back to and where they left. */
function Attention({ d, segs }: { d: VideoDetail; segs: Segment[] }) {
  const n = d.watched.length;
  const [at, setAt] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * 100 : 0);
  const y = (i: number) => 100 - (d.watched[i] / d.plays) * 100;
  const line = d.watched.map((_, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)},${y(i).toFixed(2)}`).join('');
  const move = (e: PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    setAt(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))));
  };
  const seg = at === null ? null : segs.find((s) => at * d.bucket < s.to - 0.01) ?? segs[segs.length - 1];
  const marks = segs.slice(1).map((s) => (s.from / d.total) * 100);
  const strip = (label: string, v: number[]) => {
    const max = Math.max(1, ...v);
    return (
      <div className="mt-4">
        <div className="mb-1 flex justify-between text-[13px] text-text-secondary"><span>{label}</span><span>most: {Math.max(0, ...v)}</span></div>
        <div className="flex h-10 items-end gap-px border-b border-border" aria-hidden>
          {v.map((k, i) => <span key={i} className="flex-1 rounded-t-[3px] bg-brand transition-opacity" style={{ height: k ? `${Math.max(8, (k / max) * 100)}%` : 0, opacity: at === null || at === i ? 1 : 0.35 }} />)}
        </div>
      </div>
    );
  };
  return (
    <div className="flex gap-2">
      <div className="flex h-[200px] w-9 flex-none flex-col justify-between text-right text-[13px] tabular-nums text-text-secondary" aria-hidden><span>100%</span><span>50%</span><span>0%</span></div>
      <div className="min-w-0 flex-1">
        <div ref={box} className="relative touch-pan-y" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)}>
          <div className="relative h-[200px]" role="img" aria-label={`Attention: ${pct(d.watched[0] / d.plays)} watching at the start, ${pct(d.watched[n - 1] / d.plays)} at the end. The chapters table has the numbers.`}>
            {[0, 50, 100].map((g) => <span key={g} className="absolute inset-x-0 border-t border-border" style={{ top: `${g}%` }} />)}
            {marks.map((m, i) => <span key={i} className="absolute inset-y-0 border-l border-dashed border-text-muted opacity-40" style={{ left: `${m}%` }} />)}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
              <path d={`${line}L100,100L0,100Z`} fill="var(--brand)" opacity=".1" />
              <path d={line} fill="none" stroke="var(--brand)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
            {at !== null && <>
              <span className="pointer-events-none absolute inset-y-0 border-l border-text-muted" style={{ left: `${x(at)}%` }} />
              <span className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand ring-2 ring-card" style={{ left: `${x(at)}%`, top: `${y(at)}%` }} />
            </>}
          </div>
          {strip('Went back to here', d.back)}
          {strip('Stopped watching here', d.left)}
          {at !== null && (
            <Tip left={x(at)}>
              <b>{pct(d.watched[at] / d.plays)} watching</b> at {clock(at * d.bucket)}<br />
              {seg && <span className="line-clamp-2">{seg.title}</span>}
              Went back {d.back[at]} · paused {d.pause[at]} · left {d.left[at]}
            </Tip>
          )}
        </div>
        <div className="mt-2 flex justify-between text-[13px] tabular-nums text-text-secondary"><span>0:00</span><span>{clock(d.total / 2)}</span><span>{clock(d.total)}</span></div>
      </div>
    </div>
  );
}

/* ── pieces ──────────────────────────────────────────────────────────── */

function Tip({ left, children }: { left: number; children: ReactNode }) {
  return (
    <div className="pointer-events-none absolute top-2 z-10 w-max max-w-[196px] rounded-[12px] border border-border bg-card px-3 py-2 text-xs leading-5 text-text-secondary shadow-lg [&_b]:text-sm [&_b]:text-text-primary"
      style={left > 50 ? { right: `min(calc(${100 - left}% + 10px), calc(100% - 196px))` } : { left: `min(calc(${left}% + 10px), calc(100% - 196px))` }}>
      {children}
    </div>
  );
}

export function Bars({ values, max, height, top, label, tip }: { values: number[]; max: number; height: number; top: string; label: string; tip: (i: number) => ReactNode }) {
  const [at, setAt] = useState<number | null>(null);
  return (
    <div className="relative" onPointerLeave={() => setAt(null)}>
      <span className="absolute left-0 top-0 text-[13px] tabular-nums text-text-secondary">{top}</span>
      <div role="img" aria-label={label} className="flex items-stretch border-b border-border pt-5" style={{ height }}>
        {values.map((v, i) => (
          <span key={i} className="flex min-w-0 flex-1 items-end justify-center px-px" onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}>
            <span className="w-full max-w-[28px] rounded-t-[4px] bg-brand transition-opacity" style={{ height: v ? `max(3px, ${(v / max) * 100}%)` : 0, opacity: at === null || at === i ? 1 : 0.4 }} />
          </span>
        ))}
      </div>
      {at !== null && <Tip left={((at + 0.5) / values.length) * 100}>{tip(at)}</Tip>}
    </div>
  );
}

export function Tile({ label, value, note, now, before }: { label: string; value: string; note?: string; now?: number; before?: number }) {
  const change = before && now !== undefined ? (now - before) / before : null;
  return (
    <div className={card + ' grid content-start gap-1 p-5 max-sm:p-4'}>
      <span className="text-[15px] font-medium text-text-secondary">{label}</span>
      <b className="text-[28px] font-semibold leading-9 text-text-primary max-sm:text-2xl">{value}</b>
      <span className="text-[13px] text-text-secondary">
        {change !== null && Math.abs(change) >= 0.01 ? (
          <span className={'mr-1.5 inline-flex items-center gap-0.5 font-semibold ' + (change > 0 ? 'text-success' : 'text-destructive')}>
            {change > 0 ? <ArrowUp size={12} aria-label="up" /> : <ArrowDown size={12} aria-label="down" />}{pct(Math.abs(change))}
          </span>
        ) : null}
        {note}
      </span>
    </div>
  );
}

export function Panel({ title, note, side, children }: { title: string; note?: string; side?: ReactNode; children: ReactNode }) {
  return (
    <section className={card + ' min-w-0 p-5 max-sm:p-4'}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="m-0 text-lg font-semibold text-text-primary">{title}</h2>{note && <p className="mb-0 mt-0.5 text-[15px] text-text-secondary">{note}</p>}</div>
        {side}
      </div>
      {children}
    </section>
  );
}

export function Table({ head, empty, children }: { head: ReactNode[]; empty?: string | false; children: ReactNode }) {
  if (empty) return <p className="m-0 text-[15px] text-text-secondary">{empty}</p>;
  return (
    <div className="-mx-2 overflow-x-auto">
      <table className="w-full border-collapse">
        <thead><tr>{head.map((h, i) => <th key={i} scope="col" className={th}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Loading() {
  return <div className="grid gap-3" aria-busy="true">{[96, 200, 240].map((h) => <div key={h} className="animate-pulse rounded-[20px] bg-border" style={{ height: h }} />)}</div>;
}
