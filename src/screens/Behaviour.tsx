// /app/admin?tab=behaviour (2026-12-25, user: "how many minute they watch, bounce rate, number of visit per day, how much
// they switch video, do they complete the full video, most watched videos, what time most student study … katti jana
// online xan? peak online time … aru important metric that i donot know"). Visits are counted by lib/stats.ts.
import { Fragment, useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ErrorBox } from '../components/bits';
import { api, getCached, setCached, useQuery } from '../lib/api';
import { LECTURE } from '../lib/parts';
import { Bars, card, Loading, mins, num, Panel, pct, people, Table, td, Tile, usePeriod, useStats, videoName } from './Stats';

type Habits = {
  days: number; since: string | null; visits: number; visitors: number; bounced: number; stayMin: number; pagesPer: number; phones: number; perDay: { day: string; n: number }[];
  peak: number; peakAt: string | null; onlineHour: number[]; learners: number; minutes: number; minutesEach: number; minutesDay: number; videosDay: number; opens: number; finished: number;
  switched: number; switchAfter: number; grid: number[][]; today: number; week: number; month: number; joined: number; joinedPlay: number; firstPlay: number; couldReturn: number; returned: number;
  sources: { source: string; visits: number; visitors: number; bounced: number; played: number; joined: number }[];
};
type Online = { name: string; page: string; title: string; phone: boolean; since: string };

const TZ = 'Asia/Kathmandu';
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const hourName = (h: number) => `${h % 12 || 12} ${h % 24 < 12 ? 'am' : 'pm'}`;
const dayName = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const moment = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
const top = (v: number[]) => v.reduce((best, x, i) => (x > v[best] ? i : best), 0);

export function BehaviourTab() {
  const { days, picker } = usePeriod();
  const { data: d, error } = useQuery<Habits>(`admin:stats:habits:${days}`, `/api/admin/stats/habits?days=${days}`);
  if (error) return <ErrorBox message={error.message} retry={() => location.reload()} />;
  return (
    <section className="grid min-w-0 gap-6">
      <OnlineNow />
      {picker}
      {d ? <Numbers d={d} days={days} /> : <Loading />}
    </section>
  );
}

const ONLINE = 'admin:online';
/** Asked again every 30 seconds while the page is in view. */
function OnlineNow() {
  const { data, error } = useQuery<{ online: Online[] }>(ONLINE, '/api/admin/stats/online');
  useEffect(() => {
    const again = () => { if (document.visibilityState === 'visible') void api<{ online: Online[] }>('/api/admin/stats/online').then((v) => setCached(ONLINE, v)).catch(() => {}); };
    if (getCached(ONLINE)) again(); // painted from the cache: it may be minutes old
    const t = setInterval(again, 30_000);
    document.addEventListener('visibilitychange', again);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', again); };
  }, []);
  if (error) return null;
  const list = data?.online;
  const known = list?.filter((o) => o.name) ?? [];
  const guests = (list?.length ?? 0) - known.length;
  return (
    <div className={card + ' flex flex-wrap items-start gap-x-8 gap-y-4 p-5 max-sm:p-4'} aria-live="polite">
      <div className="min-w-[130px]">
        <span className="flex items-center gap-2 text-[15px] font-medium text-text-secondary"><span aria-hidden className={'h-2.5 w-2.5 rounded-full ' + (list?.length ? 'bg-success' : 'bg-border-strong')} /> Online now</span>
        <b className="mt-1 block text-4xl font-semibold tabular-nums text-text-primary">{list ? num(list.length) : '–'}</b>
      </div>
      <div className="min-w-[220px] flex-1 self-center">
        {list && !list.length && <p className="m-0 text-[15px] text-text-secondary">Nobody is on the site right now.</p>}
        {known.length > 0 && (
          <ul className="m-0 grid list-none gap-x-8 gap-y-2 p-0 lg:grid-cols-2">
            {known.slice(0, 12).map((o, i) => <li key={i} className="min-w-0 truncate text-[15px] text-text-secondary"><b className="font-semibold text-text-primary">{o.name}</b> {doing(o)}</li>)}
          </ul>
        )}
        {(guests > 0 || known.length > 12) && <p className={'mb-0 text-[15px] text-text-secondary ' + (known.length ? 'mt-2' : 'mt-0')}>{[known.length > 12 && `${known.length - 12} more students`, guests > 0 && `${known.length ? 'and ' : ''}${people(guests)} not signed in`].filter(Boolean).join(', ')}</p>}
      </div>
    </div>
  );
}

function doing(o: Online) {
  const kind = o.page.split(':')[0];
  if (kind === 'watch') return o.title ? `is watching “${o.title}”` : 'is watching a lesson';
  if (kind === 'course') return `is looking at ${o.title || 'a course'}`;
  if (kind === 'buy' || kind === 'buy-semester') return `is on the payment page${o.title ? ` of ${o.title}` : ''}`;
  if (kind === 'games') return 'is playing a game';
  if (kind === 'topics') return 'is choosing a topic';
  return 'is on the site';
}

function Numbers({ d, days }: { d: Habits; days: number }) {
  // Days before counting began would make every average too small.
  const counted = d.since ? Math.max(1, d.perDay.filter((x) => x.day >= d.since!).length) : 1;
  const cells = d.grid.flat();
  const total = cells.reduce((a, b) => a + b, 0);
  const best = top(cells);
  const busy = top(d.onlineHour);
  return (
    <>
      <p className="-mb-2 -mt-2 text-sm text-text-secondary">{d.since ? `Visits are counted since ${dayName(d.since)}, watching since 22 Dec.` : 'Visits are counted from today on, so those numbers fill in as people come. Watching is counted since 22 Dec.'} Your team’s own visits are left out.</p>

      <Group title="Visits">
        <Tile label="Visits a day" value={d.visits ? (d.visits / counted).toFixed(d.visits / counted < 10 ? 1 : 0) : '–'} note={`${num(d.visits)} visits by ${people(d.visitors)}`} />
        <Tile label="Bounce rate" value={d.visits ? pct(d.bounced) : '–'} note="saw one page, played nothing, left" />
        <Tile label="Time on the site" value={d.visits && d.stayMin ? mins(d.stayMin) : '–'} note={d.visits ? `a typical visit, ${d.pagesPer.toFixed(1)} pages` : 'a typical visit'} />
        <Tile label="Most online at once" value={d.peak ? num(d.peak) : '–'} note={d.peakAt ? moment(d.peakAt) : 'no visit yet'} />
      </Group>

      <Group title="Watching">
        <Tile label="Watched per study day" value={d.learners ? mins(d.minutesDay) : '–'} note={`per student, ${d.learners ? d.videosDay.toFixed(1) : '0'} videos opened`} />
        <Tile label="Time per student" value={d.learners ? mins(d.minutesEach) : '–'} note={`the middle one of ${num(d.learners)}, whole period`} />
        <Tile label="Watched to the end" value={d.opens ? pct(d.finished) : '–'} note="of the videos they start" />
        <Tile label="Switched away" value={d.opens ? pct(d.switched) : '–'} note={d.switched ? `left early for another video, after ${Math.round(d.switchAfter)} s` : 'left early for another video'} />
      </Group>

      <Panel title="When they study" note={total >= 1 ? `Most watching is on ${WEEKDAYS[Math.floor(best / 24)]}s around ${hourName(best % 24)}. Post and write to them a little before.` : 'Minutes watched in each hour of the week, Nepal time.'}>
        {total >= 1 ? <Grid grid={d.grid} /> : <p className="m-0 text-[15px] text-text-secondary">Not enough watching in this period yet.</p>}
      </Panel>

      {d.visits > 0 && (
        <Panel title="Online through the day" note={d.onlineHour[busy] > 0 ? `Busiest from ${hourName(busy)} to ${hourName(busy + 1)}, Nepal time.` : 'Nepal time.'}>
          <Bars values={d.onlineHour} max={Math.max(...d.onlineHour, 0.001)} height={150} top="" label="People online on average, by hour of the day"
            tip={(i) => <><b>{d.onlineHour[i] >= 10 ? num(d.onlineHour[i]) : d.onlineHour[i].toFixed(1)} online</b> on average<br />{hourName(i)} to {hourName(i + 1)}</>} />
          <div className="mt-2 flex justify-between text-[13px] text-text-secondary"><span>12 am</span><span>6 am</span><span>12 pm</span><span>6 pm</span><span>12 am</span></div>
        </Panel>
      )}
      {days > 1 && d.visits > 0 && (
        <Panel title="Visits day by day">
          <Bars values={d.perDay.map((x) => x.n)} max={Math.max(1, ...d.perDay.map((x) => x.n))} height={150} top={num(Math.max(...d.perDay.map((x) => x.n)))} label="Visits on each day"
            tip={(i) => <><b>{num(d.perDay[i].n)} {d.perDay[i].n === 1 ? 'visit' : 'visits'}</b><br />{dayName(d.perDay[i].day)}</>} />
          <div className="mt-2 flex justify-between text-[13px] text-text-secondary"><span>{dayName(d.perDay[0].day)}</span><span>Today</span></div>
        </Panel>
      )}

      <MostWatched days={days} />

      <Panel title="Do they come back?" note="The best sign that students find it worth their time.">
        <ul className="m-0 grid list-none gap-x-8 gap-y-5 p-0 sm:grid-cols-2">
          <Fact value={`${num(d.today)} · ${num(d.week)} · ${num(d.month)}`} title="Students here today, in 7 days, in 30 days" text={d.month ? `${pct(d.today / d.month)} of the month’s students came today. Above 20% means it is a habit.` : 'Signed-in students only.'} />
          <Fact value={d.couldReturn ? pct(d.returned / d.couldReturn) : '–'} title="Came back on another day" text={d.couldReturn ? `${num(d.returned)} of the ${num(d.couldReturn)} students who joined in this period, before today.` : 'Nobody joined in this period before today.'} />
          <Fact value={d.joined ? pct(d.joinedPlay / d.joined) : '–'} title="Watched within a day of joining" text={d.joined ? `${num(d.joinedPlay)} of ${num(d.joined)} new accounts. The others signed up and never saw a lesson.` : 'No new account in this period.'} />
          <Fact value={d.joinedPlay ? mins(d.firstPlay) : '–'} title="From joining to the first video" text="The typical wait. The shorter it is, the more of them stay." />
        </ul>
      </Panel>

      <Panel title="Where visits come from" note="Which posts and groups are worth your time. A link with ?utm_source=name shows up here by that name.">
        <Table head={['From', 'Visits', 'People', 'Bounced', 'Played a video', 'New accounts']} empty={!d.sources.length && 'No visit counted yet.'}>
          {d.sources.map((s) => (
            <tr key={s.source} className="border-t border-border">
              <td className={td + ' font-semibold'}>{s.source || 'Direct, or an app that doesn’t say'}</td>
              <td className={td}>{num(s.visits)}</td><td className={td}>{num(s.visitors)}</td><td className={td}>{pct(s.bounced)}</td><td className={td}>{pct(s.played)}</td><td className={td}>{num(s.joined)}</td>
            </tr>
          ))}
        </Table>
        {d.visits > 0 && <p className="mb-0 mt-4 text-[15px] text-text-secondary">{pct(d.phones)} of visits are on a phone.</p>}
      </Panel>
    </>
  );
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <div><h2 className="m-0 mb-3 text-lg font-semibold text-text-primary">{title}</h2><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div></div>
);

const Fact = ({ value, title, text }: { value: string; title: string; text: string }) => (
  <li><b className="block text-2xl font-semibold tabular-nums text-text-primary">{value}</b><span className="mt-1 block text-[15px] font-semibold text-text-primary">{title}</span><span className="block text-[15px] leading-6 text-text-secondary">{text}</span></li>
);

/** Weekday by hour; the darker, the more minutes were watched. */
function Grid({ grid }: { grid: number[][] }) {
  const max = Math.max(...grid.flat());
  return (
    <div>
      <div role="img" aria-label={`Minutes watched by weekday and hour. ${WEEKDAYS.map((w, i) => `${w}: ${mins(grid[i].reduce((a, b) => a + b, 0))}`).join(', ')}.`}
        className="grid gap-[3px] max-sm:gap-[2px]" style={{ gridTemplateColumns: '34px repeat(24, minmax(0, 1fr))' }}>
        {WEEK.map((w, i) => (
          <Fragment key={w}>
            <span className="self-center text-[13px] text-text-secondary">{w}</span>
            {grid[i].map((m, h) => (
              <span key={h} title={`${WEEKDAYS[i]} ${hourName(h)}: ${mins(m)}`} className="relative h-7 overflow-hidden rounded-[5px] bg-bg-secondary max-sm:rounded-[3px]">
                {m > 0 && <span className="absolute inset-0 bg-brand" style={{ opacity: 0.15 + 0.85 * Math.sqrt(m / max) }} />}
              </span>
            ))}
          </Fragment>
        ))}
        <span />
        {Array.from({ length: 24 }, (_, h) => <span key={h} className="whitespace-nowrap text-[12px] text-text-secondary">{h % 6 ? '' : hourName(h)}</span>)}
      </div>
    </div>
  );
}

function MostWatched({ days }: { days: number }) {
  const { data } = useStats(days);
  if (!data) return null;
  const rows = [...data.videos].filter((v) => v.minutes > 0).sort((a, b) => b.minutes - a.minutes).slice(0, 5);
  return (
    <Panel title="Most watched videos" side={<Link to={`?tab=videos&days=${days}`} className="text-[15px] font-semibold text-brand-text">All videos</Link>}>
      <Table head={['Video', 'Time watched', 'People', 'To the end']} empty={!rows.length && 'No video watched in this period.'}>
        {rows.map((v) => (
          <tr key={`${v.lessonId}:${v.part}`} className="border-t border-border">
            <td className={td + ' min-w-[220px] !whitespace-normal'}>
              <Link to={`?tab=videos&video=${v.lessonId}:${v.part}&days=${days}`} className="line-clamp-2 font-semibold text-text-primary">{videoName(v)}</Link>
              <span className="block text-[13px] text-text-secondary">{[v.course, v.topic, v.part === LECTURE ? '' : 'Model question'].filter(Boolean).join(' · ')}</span>
            </td>
            <td className={td}>{mins(v.minutes)}</td><td className={td}>{num(v.viewers)}</td><td className={td}>{v.plays ? pct(v.finished) : '–'}</td>
          </tr>
        ))}
      </Table>
    </Panel>
  );
}
