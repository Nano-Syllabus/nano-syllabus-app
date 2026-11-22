// /app/topics/:program shows the live curriculum semester by semester. Subjects
// keep their catalogue access state and progress while the layout adapts to
// desktop and mobile.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { api, useQueries, useQuery } from '../lib/api';
import { useAuth } from '../lib/auth';
import { SITE, useSeo } from '../lib/seo';
import type { CourseCard, CourseDetail, User } from '../lib/types';
import { Bolt } from '../ui/TopNav';
import { subjectCourse, usePrograms, type Semester } from '../data/curriculum';

const ICONS: [RegExp, string][] = [
  [/physic|motor|machine|magnet|field|wave|electromag|antenna|propagation|microwave/i, 'ic-physics'],
  [/program|code|software|web|java|python|graphics|intelligence|network|ict/i, 'ic-code'],
  [/discrete|statistic|probab|numeric|algebra|sigma/i, 'ic-sigma'],
  [/math|calculus|geometry/i, 'ic-math'],
  [/logic|digital|circuit|gate|electronic|filter|signal|instrument|control|communication|wireless/i, 'ic-logic'],
  [/object|oop|design|system/i, 'ic-oop'],
  [/micro|processor|chip|computer|architecture|transformer|generator|embedded|robot/i, 'ic-chip'],
];
const ROTATE = ['ic-physics', 'ic-code', 'ic-math', 'ic-logic', 'ic-oop', 'ic-chip', 'ic-sigma'];

/** `icon` = what the studio chose (Edit subject → Icon): a stock name or an SVG data URL; else guessed from the title. */
export function subjectIcon(title: string, i: number, icon?: string) {
  if (icon && /^ic-[a-z]+$/.test(icon)) return `/app/${icon}.webp`;
  if (icon && icon.startsWith('data:image/svg+xml;base64,')) return icon;
  for (const [re, name] of ICONS) if (re.test(title)) return `/app/${name}.webp`;
  return `/app/${ROTATE[i % ROTATE.length]}.webp`;
}

const STAR_KEY = 'ns-starred-semesters';
function useStars() {
  const [stars, setStars] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(STAR_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const toggle = (id: string) =>
    setStars((s) => {
      const next = s.includes(id) ? s.filter((x) => x !== id) : [...s, id];
      try {
        localStorage.setItem(STAR_KEY, JSON.stringify(next));
      } catch {
        /* private mode */
      }
      return next;
    });
  return [stars, toggle] as const;
}

const Star = ({ on }: { on: boolean }) => (
  <svg className="h-[22px] w-[22px] max-sm:h-[14px] max-sm:w-[14px]" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m12 2.6 2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.2l-5.8 3.2 1.2-6.5L2.6 9.4l6.5-.8z" fill={on ? '#ffc800' : 'none'} stroke={on ? '#ffc800' : 'currentColor'} strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);

const Lock = () => (
  <svg className="h-[49px] w-[40px] max-sm:h-[26px] max-sm:w-[22px]" width="40" height="45" viewBox="0 0 40 45" aria-hidden="true">
    <path d="M10 18v-6a10 10 0 0 1 20 0v6" fill="none" stroke="currentColor" strokeWidth="4.5" />
    <rect x="1" y="18" width="38" height="26" rx="5" fill="currentColor" />
    <circle cx="20" cy="29" r="3.4" fill="#fff" className="dark:fill-[#2a2a2a]" />
    <path d="M18.6 30.5h2.8l.8 6h-4.4z" fill="#fff" className="dark:fill-[#2a2a2a]" />
  </svg>
);

type TileState = 'open' | 'locked' | 'soon';
type TileProps = { title: string; icon: string; state: TileState; to: string; pct: number; started: boolean; hint?: string };

function Tile({ title, icon, state, to, pct, started, hint }: TileProps) {
  const unavailable = state !== 'open';
  const body = unavailable ? (
      <span className="flex h-full flex-col items-center pt-[25px] text-[#858585] dark:text-[#858b88] max-sm:justify-center max-sm:pt-1">
      <Lock />
        <span className="mt-[24px] line-clamp-2 px-1 text-center text-[11px] font-medium leading-[14px] max-sm:mt-1 max-sm:px-1 max-sm:text-[9px] max-sm:leading-[11px]">{title}</span>
    </span>
  ) : (
      <span className="relative flex h-full flex-col items-center px-2 pt-[17px] max-sm:px-1 max-sm:pt-[10px]">
        <img src={icon} alt="" className="max-h-[96px] max-w-[120px] object-contain mix-blend-multiply dark:mix-blend-screen dark:invert dark:hue-rotate-180 max-sm:max-h-[65px] max-sm:max-w-[82px]" />
        <span className="mt-[1px] line-clamp-2 text-center text-[14px] font-semibold leading-[20px] text-[#18251e] dark:text-[#dae7e0] max-sm:mt-[4px] max-sm:text-[10px] max-sm:leading-[12px]">{title}</span>
      {started ? (
          <span className="absolute inset-x-[12px] bottom-[14px] h-[4px] overflow-hidden rounded-full bg-[#e0e8e7] dark:bg-white/15 max-sm:inset-x-[10px] max-sm:bottom-[10px] max-sm:h-[3px]">
          <span className="block h-full rounded-full bg-[#456dff]" style={{ width: `${Math.max(pct, 4)}%` }} />
        </span>
      ) : null}
    </span>
  );
  const card =
      'relative block h-[165px] w-[162px] shrink-0 rounded-[19px] border bg-white transition dark:bg-[#1b1b1b] max-sm:h-[124px] max-sm:w-[116px] max-sm:rounded-[14px] ' +
    (started
        ? 'border-[#456dff] shadow-[0_5px_13px_rgba(69,109,255,0.13)] dark:border-[#7b8bff]'
        : 'border-[#e2ede5] shadow-[0_6px_16px_rgba(141,141,232,0.20)] dark:border-white/15');
    if (state === 'soon') return <div role="group" className="flex w-[162px] shrink-0 flex-col max-sm:w-[116px]" title={hint} aria-label={`${title}: coming soon`}><span className={card}>{body}</span></div>;
  return (
      <Link to={to} title={hint} className="group flex w-[162px] shrink-0 flex-col max-sm:w-[116px]" aria-label={state === 'locked' ? `${title}: unlock` : title}>
      <span className={card + ' group-hover:-translate-y-0.5 group-hover:shadow-[0_8px_22px_rgba(0,0,0,0.10)]'}>{body}</span>
    </Link>
  );
}

/** A clipped subject rail with swipe scrolling and visible arrow controls. */
function Tray({ children, label, count }: { children: React.ReactNode; label: string; count: number }) {
  const rail = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    const element = rail.current;
    if (!element) return;
    const update = () => {
      setCanScrollLeft(element.scrollLeft > 1);
      setCanScrollRight(element.scrollLeft + element.clientWidth < element.scrollWidth - 1);
    };
    update();
    element.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => {
      element.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [count]);

  return (
      <div className="relative mt-[16px] flex h-[248px] items-center overflow-hidden rounded-[30px] border border-[#e4e9f5] bg-[#f5f8fe] dark:border-white/[0.07] dark:bg-[#1c1c1c] max-sm:mt-[10px] max-sm:h-[154px] max-sm:rounded-[18px]">
        <div
          ref={rail}
          role="region"
          aria-label={`${label} subjects`}
          tabIndex={0}
          className="mx-auto h-[234px] w-[calc(100%-128px)] overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-sm:h-[130px] max-sm:w-[calc(100%-24px)]"
        >
          <div className="flex h-full w-max min-w-full items-center gap-x-[50px] px-[13px] max-sm:gap-x-[12px] max-sm:px-[2px]">
            {children}
          </div>
      </div>
        {canScrollLeft ? (
          <button
            type="button"
            aria-label={`Scroll ${label} subjects left`}
            onClick={() => rail.current?.scrollBy({ left: -rail.current.clientWidth * 0.75, behavior: 'smooth' })}
            className="absolute left-[5px] top-1/2 z-10 flex h-9 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-[#e6ebf4] bg-white/95 text-[#7b8189] shadow-[0_2px_8px_rgba(24,37,30,0.12)] transition hover:text-[#456dff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#456dff] sm:hidden"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="m15 5-7 7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ) : null}
        {canScrollRight ? (
          <>
            <button
              type="button"
              aria-label={`Scroll ${label} subjects right`}
              onClick={() => rail.current?.scrollBy({ left: rail.current.clientWidth * 0.75, behavior: 'smooth' })}
              className="absolute right-[5px] top-1/2 z-10 flex h-9 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-[#e6ebf4] bg-white/95 text-[#7b8189] shadow-[0_2px_8px_rgba(24,37,30,0.12)] transition hover:text-[#456dff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#456dff] sm:hidden"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="m9 5 7 7-7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button
              type="button"
              aria-label={`Scroll ${label} subjects right`}
              onClick={() => rail.current?.scrollBy({ left: rail.current.clientWidth * 0.75, behavior: 'smooth' })}
              className="absolute right-[10px] top-1/2 hidden h-[53px] w-[53px] -translate-y-1/2 items-center justify-center rounded-full border border-[#e6ebf4] bg-white text-[#7b8189] shadow-[0_2px_8px_rgba(24,37,30,0.12)] transition hover:text-[#456dff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#456dff] max-sm:hidden sm:flex"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="m9 5 7 7-7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </>
        ) : null}
    </div>
  );
}

/** Combo price: every subject in the semester at Rs 1,000. */
export const COMBO_PER_SUBJECT = 1000;

function UnlockPill({ slug, sem, count }: { slug: string; sem: number; count: number }) {
  return (
    <Link
      to={`/app/premium/${slug}?semester=${sem}&subjects=${count}`}
      className="flex h-[40px] items-center gap-[7px] rounded-full border-[1.5px] border-[#7966f5] bg-white px-[14px] text-[14px] font-semibold text-[#1a1a1a] shadow-[0_1px_4px_rgba(110,92,255,0.12)] transition hover:bg-[#f6f4ff] dark:bg-[#141414] dark:text-white max-sm:h-[18px] max-sm:gap-[2px] max-sm:px-[6px] max-sm:text-[8px]"
    >
      <Bolt className="h-[23px] w-[16px] text-[#ffc800] max-sm:h-[9px] max-sm:w-[6px]" />
      Unlock All
      <span className="font-medium text-[#6e5cff] dark:text-[#a99fff]">· Rs.{(count * COMBO_PER_SUBJECT).toLocaleString('en-IN')}</span>
    </Link>
  );
}

const hasAccess = (c: CourseDetail, admin: boolean) => c.owned || admin || c.pricePaisa === 0;

/** A whole course opens as its unit path (CoursePath). */
const courseHref = (c: CourseDetail) => `/app/courses/${c.slug}`;

function SemesterRow({ sem, courses, starred, onStar, first }: { sem: Semester; courses: Map<string, CourseDetail>; starred: boolean; onStar: () => void; first: boolean }) {
  const { user } = useAuth();
  const admin = user?.role === 'admin';
  const tiles = sem.subjects.map((x, i) => {
    const c = subjectCourse(x, courses);
    const lessons = c ? c.subjects.reduce((n, s) => n + s.lessonCount, 0) : 0;
    const done = c ? c.subjects.reduce((n, s) => n + s.done, 0) : 0;
    // A course in the catalogue always opens (its path says which units are coming soon).
    const state: TileState = !c ? 'soon' : hasAccess(c, admin) ? 'open' : 'locked';
    const to = !c ? '' : state === 'locked' ? `/app/premium/${c.slug}` : courseHref(c);
    const pct = lessons ? Math.round((100 * done) / lessons) : 0;
    return { x, i, state, to, pct, started: state === 'open' && done > 0, c };
  });
  const toUnlock = tiles.find((t) => t.state === 'locked')?.c;
  // A licence or entrance programme has no semesters: its one group is just "Subjects" (studio, 2026-11-18).
  const flat = sem.part === 'Subjects';
  const name = flat ? 'Subjects' : `Semester ${sem.no}`;
  return (
    <section className={first ? 'mt-[22px] max-sm:mt-[10px]' : 'mt-[20px]'}>
      <div className="flex min-h-[36px] items-center gap-[10px] pl-2 max-sm:min-h-[25px] max-sm:gap-[6px] max-sm:pl-1">
        <img src="/app/semester.webp" width={44} height={36} alt="" className="h-[36px] w-[44px] shrink-0 object-contain max-sm:h-[26px] max-sm:w-[28px]" />
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-[12px] gap-y-1">
          <h2 title={sem.part} className="font-clash text-[22px] font-medium leading-[30px] text-[#18251e] dark:font-sans dark:font-semibold dark:text-[#dae7e0] max-sm:text-[12px] max-sm:leading-4">{name}</h2>
          {toUnlock ? <UnlockPill slug={toUnlock.slug} sem={sem.no} count={sem.subjects.length} /> : null}
        </div>
        <button type="button" onClick={onStar} aria-pressed={starred} aria-label={`${starred ? 'Unstar' : 'Star'} ${name.toLowerCase()}`} className="mr-[40px] cursor-pointer text-[#555] dark:text-[#bbb] max-sm:mr-1">
          <Star on={starred} />
        </button>
      </div>
      <Tray label={name} count={sem.subjects.length}>
        {tiles.map((t) => (
          <Tile key={`${t.x.code}-${t.i}`} title={t.x.title} hint={t.x.code} icon={subjectIcon(t.x.title, t.i, t.x.icon)} state={t.state} to={t.to} pct={t.pct} started={t.started} />
        ))}
      </Tray>
    </section>
  );
}

export default function Topics() {
  const { program = '' } = useParams();
  const { user, setUser } = useAuth();
  const [search, setSearch] = useState('');
  const PROGRAMS = usePrograms();
  const open = (slug?: string) => PROGRAMS.find((x) => x.slug === slug && !x.soon);
  const p = open(program);
  useSeo({ title: `${p?.short ?? 'Topics'} · ${SITE}`, noindex: true });
  const { data } = useQuery<{ courses: CourseCard[] }>('courses', '/api/courses');
  const slugs = (data?.courses ?? []).map((c) => c.slug);
  const details = useQueries<CourseDetail>(slugs.map((s) => [`course:${s}`, `/api/courses/${encodeURIComponent(s)}`]));
  const [stars, toggleStar] = useStars();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [program]);
  const byslug = useMemo(() => new Map(details.filter((d): d is CourseDetail => Boolean(d)).map((d) => [d.slug, d])), [details]);
  // /app/topics: the learner's program, else the first open one. Explore
  // (/courses) is only before sign-in; nobody is sent there after login.
  const home = open(user?.program) ?? PROGRAMS.find((x) => !x.soon);
  // Opening a program makes it theirs, so Topics comes back to it.
  useEffect(() => {
    if (!p || !user || user.program === p.slug) return;
    setUser({ ...user, program: p.slug });
    api<{ user: User }>('/api/me/program', { method: 'PUT', body: { program: p.slug } })
      .then((r) => setUser(r.user))
      .catch(() => {});
  }, [p, user, setUser]);
  if (!p) return <Navigate to={home ? `/app/topics/${home.slug}` : '/courses'} replace />;
  const loading = !data || details.some((d) => !d);
  const query = search.trim().toLowerCase();
  const semesters = p.semesters
    .map((sem) => ({
      ...sem,
      subjects: sem.subjects.filter((subject) =>
        `${subject.title} ${subject.code}`.toLowerCase().includes(query),
      ),
    }))
    .filter((sem) => sem.subjects.length > 0);
  return (
      <div className="mx-auto w-[min(1184px,100%-32px)] pb-20 pt-[46px] max-sm:w-[calc(100%_-_64px)] max-sm:pb-[calc(96px_+_env(safe-area-inset-bottom))] max-sm:pt-5">
      <div className="flex min-h-[41px] items-center justify-between gap-3 max-sm:min-h-[25px]">
          <h1 title={p.name} className="min-w-0 font-clash text-[30px] font-medium leading-[37px] text-[#18251e] dark:font-sans dark:font-semibold dark:text-[#dae7e0] max-sm:text-[16px] max-sm:leading-5">{p.short}</h1>
          <label className="relative block w-[314px] shrink-0 max-sm:w-[136px]">
          <span className="sr-only">Search subjects</span>
            <svg className="absolute left-[16px] top-1/2 h-[23px] w-[23px] -translate-y-1/2 text-[#4b5f8c] max-sm:left-[7px] max-sm:h-[10px] max-sm:w-[10px]" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <circle cx="8.75" cy="8.75" r="5.75" stroke="currentColor" strokeWidth="1.5" />
            <path d="m13 13 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search subjects"
            className="h-[55px] w-full rounded-[28px] border border-[#d7ddeb] bg-white pl-[52px] pr-4 text-[14px] text-[#18251e] outline-none placeholder:text-[#4b5f8c] shadow-[0_4px_12px_rgba(0,0,0,0.04)] focus:border-[#7b8bff] dark:border-white/15 dark:bg-[#1b1b1b] dark:text-white max-sm:h-[25px] max-sm:rounded-[6px] max-sm:pl-[22px] max-sm:pr-2 max-sm:text-[8px]"
          />
        </label>
      </div>
      {loading ? (
        <div aria-busy className="mt-[22px] h-[184px] animate-pulse rounded-[22px] bg-[#f5f6f8] dark:bg-white/5 max-sm:mt-4 max-sm:h-[117px]" />
      ) : (
        semesters.length ? semesters.map((sem, index) => (
          <SemesterRow key={sem.no} sem={sem} courses={byslug} starred={stars.includes(`${p.slug}-${sem.no}`)} onStar={() => toggleStar(`${p.slug}-${sem.no}`)} first={index === 0} />
        )) : (
          <p className="mt-8 text-sm text-[#7d8681] dark:text-[#a1aaa5]" role="status">No subjects found.</p>
        )
      )}
    </div>
  );
}
