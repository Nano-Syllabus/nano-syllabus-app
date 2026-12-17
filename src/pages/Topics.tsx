// /app/topics/:program shows the live curriculum semester by semester. Subjects
// keep their catalogue access state and progress while the layout adapts to
// desktop and mobile. The visual spec is Figma 437:434 (desktop) and 456:493
// (mobile).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { api, useQueries, useQuery } from '../lib/api';
import { useAuth } from '../lib/auth';
import { comboOf, comboPath } from '../lib/combo';
import { SITE, useSeo } from '../lib/seo';
import type { CourseCard, CourseDetail, User } from '../lib/types';
import { subjectCourse, usePrograms, type Semester } from '../data/curriculum';
import { rupees } from './Premium';
import { CoursePicker, rememberSemester } from '../components/CoursePicker';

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

/** Desktop (437:434) and mobile (456:493) ship separately drawn assets. */
const Pair = ({ desktop, mobile, className, desktopSize, mobileSize }: { desktop: string; mobile: string; className?: string; desktopSize: string; mobileSize: string }) => (
  <>
    <img src={desktop} alt="" className={`${desktopSize} shrink-0 max-sm:hidden ${className ?? ''}`} />
    <img src={mobile} alt="" className={`hidden ${mobileSize} shrink-0 max-sm:block ${className ?? ''}`} />
  </>
);

/**
 * FLIP: when a star moves a semester, rows glide from where they were to their
 * new place, and the page follows the row that was starred so it stays in view.
 */
function useReorderAnimation(trigger: unknown) {
  const list = useRef<HTMLDivElement>(null);
  const before = useRef<{ tops: Map<string, number>; moved: number } | null>(null);
  const rows = () => Array.from(list.current?.querySelectorAll<HTMLElement>(':scope > section[data-sem]') ?? []);
  const capture = (moved: number) => {
    before.current = { tops: new Map(rows().map((el) => [el.dataset.sem!, el.getBoundingClientRect().top])), moved };
  };
  useLayoutEffect(() => {
    const prev = before.current;
    before.current = null;
    if (!prev) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let target: HTMLElement | undefined;
    for (const el of rows()) {
      const from = prev.tops.get(el.dataset.sem!);
      if (el.dataset.sem === String(prev.moved)) target = el;
      if (from === undefined || still) continue;
      const dy = from - el.getBoundingClientRect().top;
      if (Math.abs(dy) < 1) continue;
      el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }], {
        duration: 420,
        easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      });
    }
    if (target) {
      const r = target.getBoundingClientRect();
      if (r.top < 60 || r.bottom > window.innerHeight)
        window.scrollBy({ top: r.top - 80, behavior: still ? 'auto' : 'smooth' });
    }
  }, [trigger]);
  return { list, capture };
}

const Star = ({ on }: { on: boolean }) => (
  <Pair
    desktop={on ? '/app/star-filled-desktop.svg' : '/app/star-outline-desktop.svg'}
    mobile={on ? '/app/star-filled.svg' : '/app/star-outline.svg'}
    desktopSize="h-[22.392px] w-[22.392px]"
    mobileSize="h-[13.807px] w-[13.807px]"
    className={on ? '' : 'dark:invert'}
  />
);

const Lock = () => (
  <Pair
    desktop="/app/padlock-desktop.svg"
    mobile="/app/padlock.svg"
    desktopSize="h-[49.286px] w-[40.234px]"
    mobileSize="h-[26.522px] w-[20.223px]"
    className="dark:invert"
  />
);

type TileState = 'open' | 'locked' | 'soon';
type TileProps = { title: string; icon: string; state: TileState; to: string; pct: number; started: boolean; hint?: string };

function Tile({ title, icon, state, to, pct, started, hint }: TileProps) {
  const unavailable = state !== 'open';
  const body = unavailable ? (
    <span className="flex h-full flex-col items-center pt-[46px] text-[#858582] max-sm:pt-[31px] dark:text-[#858b88]">
      <Lock />
      <span className="mt-[12px] line-clamp-2 px-1 text-center text-[10.781px] font-medium leading-[17.249px] tracking-[0.1078px] text-[#5f605d] max-sm:mt-[4px] max-sm:px-1 max-sm:text-[7.85px] max-sm:leading-[11.214px] dark:text-[#a1aaa5]">
        {title}
      </span>
    </span>
  ) : (
    <span
      className={
        'relative flex h-full flex-col items-center px-2 max-sm:px-1 ' +
        (started ? 'pt-[18px] max-sm:pt-[9.8px]' : 'pt-[19px] max-sm:pt-[16px]')
      }
    >
      <img
        src={icon}
        alt=""
        className={
          'object-contain mix-blend-multiply dark:hue-rotate-180 dark:invert dark:mix-blend-screen ' +
          (started
            ? 'max-h-[72px] max-w-[69px] max-sm:max-h-[45.1px] max-sm:max-w-[43.822px]'
            : 'max-h-[66px] max-w-[112px] max-sm:max-h-[36px] max-sm:max-w-[50px]')
        }
      />
      <span
        className={
          'line-clamp-2 text-center font-semibold text-[#18251e] dark:text-[#dae7e0] ' +
          (started
            ? 'mt-[1px] text-[14.346px] leading-[20px] max-sm:mt-[2px] max-sm:text-[7.461px] max-sm:leading-[10.659px]'
            : 'mt-[8px] text-[15.093px] leading-[20px] max-sm:mt-[6px] max-sm:text-[7.85px] max-sm:leading-[11.214px]')
        }
      >
        {title}
      </span>
      {started ? (
        <span className="absolute inset-x-[18px] bottom-[21px] h-[3.609px] overflow-hidden rounded-full bg-[#e0e8e7] max-sm:inset-x-[8.71px] max-sm:bottom-[6px] max-sm:h-[1.942px] dark:bg-white/15">
          <span className="block h-full rounded-full bg-[#456dff]" style={{ width: `${Math.max(pct, 4)}%` }} />
        </span>
      ) : null}
    </span>
  );
  const card =
    'relative block w-[161.708px] shrink-0 border-solid bg-white transition max-sm:h-[88.76px] max-sm:w-[81.282px] max-sm:rounded-[9.916px] max-sm:border dark:bg-[#1b1b1b] ' +
    (started
      ? 'h-[166px] rounded-[18.971px] border-[1.074px] border-[#456dff] shadow-[0_5.684px_12.631px_rgba(69,109,255,0.13)] dark:border-[#7b8bff]'
      : unavailable
        ? 'h-[164.942px] rounded-[19.067px] border-[1.078px] border-[#e2ede5] shadow-[0_6.356px_15.889px_rgba(26,107,57,0.06)] dark:border-white/15'
        : 'h-[164.942px] rounded-[19.067px] border-[0.794px] border-[#e2ede5] shadow-[0_6.356px_15.889px_rgba(141,141,232,0.20)] dark:border-white/15');
  if (state === 'soon')
    return (
      <div
        role="group"
        className="flex w-[161.708px] shrink-0 flex-col max-sm:w-[81.282px]"
        title={hint}
        aria-label={`${title}: coming soon`}
      >
        <span className={card}>{body}</span>
      </div>
    );
  return (
    <Link
      to={to}
      title={hint}
      className="group flex w-[161.708px] shrink-0 flex-col max-sm:w-[81.282px]"
      aria-label={state === 'locked' ? `${title}: unlock` : title}
    >
      <span className={card + ' group-hover:-translate-y-0.5 group-hover:shadow-[0_8px_22px_rgba(0,0,0,0.10)]'}>{body}</span>
    </Link>
  );
}

/** A clipped subject rail with swipe scrolling and the Figma arrow controls. */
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

  const arrow =
    'absolute top-1/2 z-10 h-[61px] w-[61px] -translate-y-1/2 cursor-pointer rounded-full transition hover:brightness-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#456dff] max-sm:h-[21.868px] max-sm:w-[21.868px]';
  return (
    <div className="relative mt-[30px] max-sm:mt-[15px]">
      <div className="flex h-[248px] items-center overflow-hidden rounded-[29.816px] border border-[#e4e9f5] bg-[#f5f8fe] max-sm:h-[122px] max-sm:rounded-[16.53px] dark:border-white/[0.07] dark:bg-[#1c1c1c]">
        <div
          ref={rail}
          role="region"
          aria-label={`${label} subjects`}
          tabIndex={0}
          className="mx-auto h-[234px] w-[calc(100%_-_128px)] overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-sm:h-[110px] max-sm:w-[calc(100%_-_26px)]"
        >
          <div className="flex h-full w-max min-w-full items-center gap-x-[40px] px-[13px] max-sm:gap-x-[20.684px] max-sm:px-[2px]">
            {children}
          </div>
        </div>
      </div>
      {canScrollLeft ? (
        <button
          type="button"
          aria-label={`Scroll ${label} subjects left`}
          onClick={() => rail.current?.scrollBy({ left: -rail.current.clientWidth * 0.75, behavior: 'smooth' })}
          className={arrow + ' left-[8px] max-sm:left-[-12px]'}
        >
          <img src="/app/tray-arrow-desktop.svg" alt="" className="h-full w-full rotate-180 max-sm:hidden dark:invert" />
          <img src="/app/tray-arrow.svg" alt="" className="hidden h-full w-full rotate-180 max-sm:block dark:invert" />
        </button>
      ) : null}
      {canScrollRight ? (
        <button
          type="button"
          aria-label={`Scroll ${label} subjects right`}
          onClick={() => rail.current?.scrollBy({ left: rail.current.clientWidth * 0.75, behavior: 'smooth' })}
          className={arrow + ' right-[8px] max-sm:right-[-12px]'}
        >
          <img src="/app/tray-arrow-desktop.svg" alt="" className="h-full w-full max-sm:hidden dark:invert" />
          <img src="/app/tray-arrow.svg" alt="" className="hidden h-full w-full max-sm:block dark:invert" />
        </button>
      ) : null}
    </div>
  );
}

/** Shown when the semester has a combo: buy its locked subjects together, the cheapest one is free. */
function UnlockPill({ program, sem, save }: { program: string; sem: number; save: number }) {
  return (
    <Link
      to={`/app/premium/${comboPath(program, sem)}`}
      className="flex h-[40px] w-auto items-center whitespace-nowrap px-[14px] justify-center gap-[7.765px] rounded-full border-[1.5px] border-solid border-[#7e6ef6] bg-white text-[14px] font-semibold leading-[20px] text-black transition hover:bg-[#f6f4ff] max-sm:h-[16.96px] max-sm:w-auto max-sm:gap-[2px] max-sm:border-[1px] max-sm:px-[6px] max-sm:text-[8px] max-sm:leading-none dark:bg-[#141414] dark:text-white"
      aria-label={`Unlock the whole semester, one subject free: save Rs ${rupees(save)}`}
    >
      <Pair desktop="/app/lightning-desktop.svg" mobile="/app/lightning.svg" desktopSize="h-[23.295px] w-[15.53px]" mobileSize="h-[9.877px] w-[6.585px]" />
      1 subject free
    </Link>
  );
}

const hasAccess = (c: CourseDetail, admin: boolean) => c.owned || admin || c.pricePaisa === 0;

/** A whole course opens as its unit path (CoursePath). */
const courseHref = (c: CourseDetail) => `/app/courses/${c.slug}`;

function SemesterRow({ program, sem, courses, starred, onStar, first }: { program: string; sem: Semester; courses: Map<string, CourseDetail>; starred: boolean; onStar: () => void; first: boolean }) {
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
  const combo = comboOf(tiles.flatMap((t) => (t.state === 'locked' && t.c ? [t.c.pricePaisa] : [])));
  // A licence or entrance programme has no semesters: its one group is just "Subjects" (studio, 2026-11-18).
  const flat = sem.part === 'Subjects';
  const name = flat ? 'Subjects' : `Semester ${sem.no}`;
  return (
    <section data-sem={sem.no} className={first ? 'mt-[30px] max-sm:mt-[15px]' : 'mt-[30px] max-sm:mt-[15px]'}>
      <div className="flex h-[36px] items-center gap-[20px] pl-[11px] max-sm:h-[23px] max-sm:gap-[4.37px] max-sm:pl-[5px]">
        <img
          src="/app/semester-icon.svg"
          width={43.927}
          height={36.018}
          alt=""
          className="h-[36.018px] w-[43.927px] shrink-0 object-contain max-sm:hidden"
        />
        <img
          src="/app/semester-icon-mobile.svg"
          width={23.951}
          height={19.639}
          alt=""
          className="hidden h-[19.639px] w-[23.951px] shrink-0 object-contain max-sm:block"
        />
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-[37.7px] gap-y-1 max-sm:gap-x-[7.7px]">
          <h2
            title={sem.part}
            className="m-0 font-clash text-[22.392px] font-medium leading-[29.857px] text-[#18251e] max-sm:text-[12px] max-sm:leading-[15.73px] dark:font-sans dark:font-semibold dark:text-[#dae7e0]"
          >
            {name}
          </h2>
          {combo ? <UnlockPill program={program} sem={sem.no} save={combo.save} /> : null}
        </div>
        <button
          type="button"
          onClick={onStar}
          aria-pressed={starred}
          aria-label={`${starred ? 'Unstar' : 'Star'} ${name.toLowerCase()}`}
          className="mr-[54.9px] cursor-pointer max-sm:mr-[1px]"
        >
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
  const flip = useReorderAnimation(stars);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [program]);
  const byslug = useMemo(() => new Map(details.filter((d): d is CourseDetail => Boolean(d)).map((d) => [d.slug, d])), [details]);
  // /app/topics: the learner's program, else the first open one. Explore
  // (/courses) is only before sign-in; nobody is sent there after login.
  const home = open(user?.program) ?? PROGRAMS.find((x) => !x.soon);
  // Opening a program makes it theirs, so Topics comes back to it. No programme yet = they are asked first (popup).
  useEffect(() => {
    if (!p || !user || !user.program || user.program === p.slug) return;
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
  // Favourite semesters float to the top; within each group the curriculum order holds.
  const starKey = (no: number) => `${p.slug}-${no}`;
  const ordered = [
    ...semesters.filter((sem) => stars.includes(starKey(sem.no))),
    ...semesters.filter((sem) => !stars.includes(starKey(sem.no))),
  ];
  const onStar = (no: number) => {
    flip.capture(no);
    toggleStar(starKey(no));
  };
  return (
    <>
    <div className="min-h-[calc(100dvh/var(--z,1)_-_48px)] max-sm:bg-[linear-gradient(96.05deg,#fff_16.48%,#fbfcff_61.8%,#e8e1ff_139.37%)] dark:bg-none">
      <div className="relative left-[-2px] mx-auto w-[min(1184px,100%_-_32px)] px-[27px] pb-20 pt-[62.919px] pr-[26.125px] max-sm:left-0 max-sm:ml-[33px] max-sm:mr-0 max-sm:w-[calc(100%_-_59px)] max-sm:px-0 max-sm:pb-[calc(96px_+_env(safe-area-inset-bottom))] max-sm:pt-[21px]">
        <div className="flex h-[55px] items-center justify-between gap-3 max-sm:h-[24px]">
          <h1
            title={p.name}
            className="m-0 min-w-0 font-clash text-[29.857px] font-medium leading-[37.321px] text-[#18251e] max-sm:text-[16.64px] max-sm:leading-[24px] dark:font-sans dark:font-semibold dark:text-[#dae7e0]"
          >
            {p.short}
          </h1>
          <label className="relative block w-[314px] shrink-0 max-sm:w-[137.018px]">
            <span className="sr-only">Search subjects</span>
            <span className="pointer-events-none absolute left-[22.141px] top-1/2 flex -translate-y-1/2 max-sm:left-[7px] dark:invert">
              <Pair desktop="/app/search-desktop.svg" mobile="/app/search.svg" desktopSize="h-[23.395px] w-[23.395px]" mobileSize="h-[10.209px] w-[10.209px]" />
            </span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search subjects"
              className="h-[55px] w-full rounded-[28.408px] border-[1.253px] border-solid border-[#d7ddeb] bg-white pl-[63.918px] pr-[15.875px] text-[14px] leading-[20px] text-[#18251e] shadow-[0_4.178px_11.697px_rgba(0,0,0,0.04)] outline-none placeholder:text-[#4b5f8c] focus:border-[#7b8bff] max-sm:h-[24px] max-sm:rounded-[12.396px] max-sm:border max-sm:pl-[23px] max-sm:pr-2 max-sm:text-[8px] dark:border-white/15 dark:bg-[#1b1b1b] dark:text-white"
            />
          </label>
        </div>
        {loading ? (
          <div aria-busy className="mt-[30px] h-[248px] animate-pulse rounded-[29.816px] bg-[#f5f6f8] max-sm:mt-[15px] max-sm:h-[122px] max-sm:rounded-[16.53px] dark:bg-white/5" />
        ) : ordered.length ? (
          <div ref={flip.list}>
            {ordered.map((sem, index) => (
              <SemesterRow key={sem.no} program={p.slug} sem={sem} courses={byslug} starred={stars.includes(starKey(sem.no))} onStar={() => onStar(sem.no)} first={index === 0} />
            ))}
          </div>
        ) : (
          <p className="mt-8 text-sm text-[#7d8681] dark:text-[#a1aaa5]" role="status">No subjects found.</p>
        )}
      </div>
    </div>
    {user && !user.program ? <ChooseCourse /> : null}
    </>
  );
}

/**
 * A signed-in learner with no programme is asked for one before anything else (2026-12-17, user: landing "Start
 * learning" → sign in, "if not course selected ask doing pop up and set it"). It can't be dismissed: the choice is
 * what Topics shows. Saved on the account, like onboarding.
 */
function ChooseCourse() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const pick = async (p: { slug: string }, no: number | null) => {
    setBusy(true);
    setError('');
    try {
      const r = await api<{ user: User }>('/api/me/program', { method: 'PUT', body: { program: p.slug } });
      if (no != null) rememberSemester(p.slug, no);
      ref.current?.close();
      setUser(r.user);
      navigate(`/app/topics/${p.slug}`, { replace: true });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <dialog
      ref={ref}
      onCancel={(e) => e.preventDefault()}
      aria-labelledby="choose-course-title"
      className="m-auto max-h-[calc(90dvh/var(--z,1))] w-[calc(100%-2rem)] max-w-[480px] overflow-y-auto rounded-3xl border border-black/10 bg-white p-6 text-[#16171b] shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm dark:border-white/10 dark:bg-[#121214] dark:text-white sm:p-8"
    >
      <CoursePicker busy={busy} onPick={(p, no) => void pick(p, no)} titleId="choose-course-title" eyebrow={(step, of) => `Choose your course · Step ${step} of ${of}`} />
      {error ? <p role="alert" className="mt-4 text-center text-sm text-[#c53030]">{error}</p> : null}
      {busy ? <p className="mt-4 text-center text-sm text-[#69738e]" role="status">Saving your course…</p> : null}
    </dialog>
  );
}
