import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ErrorBox, NotFound } from '../components/bits';
import { PROGRAMS, type CurriculumSubject, type Program } from '../data/curriculum';
import { api, useQueries, useQuery } from '../lib/api';
import { PHONE, PHONE_INTL, WHATSAPP_URL } from '../lib/contact';
import { useAuth } from '../lib/auth';
import { plural } from '../lib/format';
import { SITE, useSeo } from '../lib/seo';
import type { CourseCard, CourseDetail, User } from '../lib/types';
import { subjectIcon } from './Topics';

/** Figma 737:1120 (program page). Price per subject, shown on the hero card and in the overview. */
const PRICE_PER_SUBJECT = 800;
const P = '/app/program';

/** Tile / book tints, in the frame's order (blue, green, orange, red, purple). */

const LEARNING_FEATURES = [
  {
    icon: '/app/course-detail-feature-video.svg',
    title: 'Video Lectures',
    description: 'Complete syllabus coverage with easy-to-understand lessons.',
  },
  {
    icon: '/app/course-detail-feature-assessment.svg',
    title: 'Practice and Assessment',
    description: 'Chapter-wise practice questions and mock tests.',
  },
  {
    icon: '/app/course-detail-feature-progress.svg',
    title: 'Progress Tracking',
    description: 'Track your performance and monitor your progress.',
  },
  {
    icon: '/app/course-detail-feature-materials.svg',
    title: 'Study Materials',
    description: 'Well-organized lessons based on the syllabus.',
  },
];

const displayName = (program: Program) => (program.slug === 'csit' ? 'Bsc.CSIT' : program.short);

/** Per-subject numbers for "Course content". Unknown = undefined, shown as "—". */
type Stats = { lectures?: number; minutes?: number; exercises?: number };

const add = (a: number | undefined, b: number | undefined) => (a === undefined ? b : b === undefined ? a : a + b);
const sum = (list: Stats[]): Stats =>
  list.reduce<Stats>((t, s) => ({ lectures: add(t.lectures, s.lectures), minutes: add(t.minutes, s.minutes), exercises: add(t.exercises, s.exercises) }), {});

const num = (n: number | undefined) => (n === undefined ? '—' : n.toLocaleString('en-IN'));
const hm = (min: number | undefined) => (min === undefined ? '—' : `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`);
const hours = (min: number | undefined) => (min === undefined ? '—' : `${Math.round(min / 60)}h`);

function summary(s: Stats) {
  return [
    s.lectures !== undefined && plural(s.lectures, 'lecture'),
    s.minutes !== undefined && hm(s.minutes),
    s.exercises !== undefined && plural(s.exercises, 'exercise'),
  ].filter(Boolean).join(' · ');
}

/** An icon on its tinted rounded square (the frame's stat tiles and subject books). */
function Tinted({ bg, icon, w, h, iw, ih }: { bg: string; icon: string; w: number; h: number; iw: number; ih: number }) {
  return (
    <span className="relative flex shrink-0 items-center justify-center" style={{ width: w, height: h }}>
      <img src={bg} width={w} height={h} alt="" aria-hidden className="absolute inset-0 h-full w-full" />
      <img src={icon} width={iw} height={ih} alt="" aria-hidden className="relative" />
    </span>
  );
}

/** The demo lesson's own first slide (posterUrl, made by the studio's Publish), behind the hero card's text; a dark
 *  wash keeps the text readable. Nothing until the lesson has one (2026-12-07, user: "the thumbnail of same video"). */
/** The card shows the very video it opens (2026-12-07, user): its poster when the studio made one, else the real
 *  player paused on the first slide (the sealed lesson frame in still mode, `?still=first.0.0` = first video,
 *  first beat), laid out at 1280×720 and scaled to fit the card. Nothing is laid over it but the play button (user 2026-12-07: no number, title or shade). */
function DemoThumb({ lesson }: { lesson?: number }) {
  const { data } = useQuery<{ posterUrl?: string; moduleUrl?: string; cssUrls?: string[]; title?: string; id?: number }>(lesson ? `lesson:${lesson}` : null, lesson ? `/api/lessons/${lesson}` : '');
  if (!data) return null;
  if (data.posterUrl) return <><img src={data.posterUrl} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" /></>;
  if (!data.moduleUrl) return null;
  return <><StillFrame moduleUrl={data.moduleUrl} cssUrls={data.cssUrls ?? []} id={data.id ?? lesson!} title={data.title ?? ''} /></>;
}

const STILL_W = 1280;
const STILL_H = 720;
function StillFrame({ moduleUrl, cssUrls, id, title }: { moduleUrl: string; cssUrls: string[]; id: number; title: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(0);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(Math.min(el.clientWidth / STILL_W, el.clientHeight / STILL_H));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const abs = (u: string) => new URL(u, location.href).href;
    const onMessage = (e: MessageEvent) => {
      const win = frame.current?.contentWindow;
      if (!win || e.source !== win || e.data?.ns !== 1) return;
      if (e.data.type === 'hello') win.postMessage({ ns: 1, type: 'init', moduleUrl: abs(moduleUrl), cssUrls: cssUrls.map(abs), lesson: { id, title }, theme: 'light' }, '*');
      // The player lays the slide out after it mounts; give it a moment before showing it.
      else if (e.data.type === 'shown') window.setTimeout(() => setShown(true), 700);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [moduleUrl, cssUrls, id, title]);
  return (
    <span ref={box} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden bg-white">
      {scale > 0 && (
        <iframe
          ref={frame}
          src="/lesson-frame.html?still=first.0.0"
          sandbox="allow-scripts"
          tabIndex={-1}
          title=""
          loading="lazy"
          className="absolute left-1/2 top-1/2 border-0 transition-opacity duration-300"
          style={{ width: STILL_W, height: STILL_H, transform: `translate(-50%, -50%) scale(${scale})`, opacity: shown ? 1 : 0 }}
        />
      )}
    </span>
  );
}

export default function ProgramDetail() {
  const { slug = '' } = useParams();
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const { data, error, loading } = useQuery<{ programs: Program[] }>('programs', '/api/programs');
  const { data: catalogue } = useQuery<{ courses: CourseCard[] }>('courses', '/api/courses');
  const [open, setOpen] = useState<number[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const programs = data?.programs?.filter((program) => program?.slug && Array.isArray(program.semesters));
  const program = (programs?.length ? programs : PROGRAMS).find((item) => item.slug === slug);
  const title = program ? displayName(program) : '';
  const [heroPick] = useState(() => Math.random());
  // Demo lessons (2026-12-06): the studio picks them per subject; each linked course says which topics are previews.
  const courseSlugs = [...new Set((program?.semesters ?? []).flatMap((x) => x.subjects.flatMap((y) => (y.course ? [y.course] : []))))];
  const details = useQueries<CourseDetail>(courseSlugs.map((c) => [`course:${c}`, `/api/courses/${encodeURIComponent(c)}`]));
  const pagePath = `/programs/${slug}`;
  const learningPath = `/app/topics/${slug}`;
  const loginPath = `/login?next=${encodeURIComponent(learningPath)}`;

  useSeo({
    title: program ? `${title} Course · ${SITE}` : `Course · ${SITE}`,
    description: program?.name,
    path: pagePath,
  });

  if (!program) {
    if (error) return <main className="wrap page"><ErrorBox message={error.message} retry={() => location.reload()} /></main>;
    if (loading) return <div className="min-h-[100dvh] animate-pulse bg-[#fefefe]" />;
    return <NotFound />;
  }

  // Real numbers from the published lessons (2026-12-07, user): lectures, measured video length, and the
  // exercises the app counts on its subject card. Hand-written curriculum numbers only fill a gap.
  const cards = new Map(catalogue?.courses?.map((c) => [c.slug, c]) ?? []);
  const statsOf = (s: CurriculumSubject): Stats => {
    const c = s.course ? cards.get(s.course) : undefined;
    return {
      lectures: c?.lessonCount ?? s.lectures,
      minutes: c?.durationSeconds ? Math.round(c.durationSeconds / 60) : s.minutes,
      exercises: c?.exerciseCount ?? s.exercises,
    };
  };
  // Only semesters that have at least one subject are shown (and counted).
  const semesters = program.semesters.filter((semester) => semester.subjects.length > 0).map((semester) => {
    const rows = semester.subjects.map((subject) => ({ subject, stats: statsOf(subject) }));
    return { semester, rows, stats: sum(rows.map((r) => r.stats)) };
  });
  const total = sum(semesters.map((s) => s.stats));
  const subjectCount = semesters.reduce((n, s) => n + s.rows.length, 0);
  const firstSubject = semesters[0]?.rows[0]?.subject;

  // Semester 1 starts open, as in the frame.
  const openList = open ?? (semesters[0] ? [semesters[0].semester.no] : []);
  const allOpen = semesters.length > 0 && semesters.every((s) => openList.includes(s.semester.no));
  const toggle = (no: number) => setOpen(openList.includes(no) ? openList.filter((n) => n !== no) : [...openList, no]);

  const tiles = [
    { icon: 'semesters', iw: 17, ih: 16, value: num(semesters.length), label: 'Semesters' },
    { icon: 'subjects', iw: 17, ih: 15, value: num(subjectCount), label: 'Subjects' },
    { icon: 'lectures', iw: 18, ih: 13, value: num(total.lectures), label: 'Lectures' },
    { icon: 'hours', iw: 18, ih: 17, value: hours(total.minutes), label: 'Video hours' },
    { icon: 'exercises', iw: 15, ih: 16, value: num(total.exercises), label: 'Exercises' },
  ] as const;

  async function continueToProgram() {
    if (!user) {
      navigate(loginPath);
      return;
    }

    setBusy(true);
    setActionError('');
    try {
      const result = await api<{ user: User }>('/api/me/program', {
        method: 'PUT',
        body: { program: slug },
      });
      setUser(result.user);
      navigate(`/app/topics/${slug}`);
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function start() {
    if (!user) {
      navigate(loginPath);
      return;
    }
    void continueToProgram();
  }

  const detailOf = new Map(courseSlugs.map((c, i) => [c, details[i]]));
  const watchHref = (lesson: number) => (user ? `/app/watch/${lesson}` : `/preview/${lesson}`); // demos play signed out too
  /** A subject's demo lesson (the studio keeps one per subject). */
  const demoOf = (s: CurriculumSubject) =>
    (s.course ? detailOf.get(s.course)?.subjects ?? [] : []).flatMap((u) => u.topics ?? []).find((t) => t.preview && t.lesson);
  // The hero plays one of the subjects' demo lessons, picked at random once per visit (2026-12-06, user).
  const allDemos = program.semesters.flatMap((x) => x.subjects).map((s) => ({ s, d: demoOf(s) })).filter((x) => x.d);
  const firstDemo = allDemos.length ? allDemos[Math.floor(heroPick * allDemos.length)] : undefined;
  // The card shows the demo video itself, so its own number/title/caption step aside.
  const thumb = !!firstDemo?.d?.lesson;
  const previewHref = firstDemo?.d?.lesson
    ? watchHref(firstDemo.d.lesson)
    : '/demo';

  // One width, one type scale, one rhythm (2026-12-07, user: "bolder or bigger in some places").
  // Section titles 32/24px Clash; body 16px; secondary 14px #5a6485; labels 13px.
  const W = 'mx-auto w-[min(1216px,calc(100%-32px))]'; // the landing's nav width (live-landing.css .ll-nav-in)
  const H2 = 'm-0 font-clash text-[40px] font-medium leading-[48px] text-black max-sm:text-[28px] max-sm:leading-[34px]';
  const EYEBROW = 'm-0 text-[13px] font-bold uppercase leading-5 tracking-[0.08em] text-[#3049ed]';
  const ITEM = 'flex items-start gap-[12px]';
  const ICON = 'mt-[3px] h-[18px] w-[18px] shrink-0';

  return (
    <main className="min-h-[100dvh] bg-[#fefefe] font-sans text-[#0b1230]">
      <header className="h-[83px] border-b border-[#dedede] bg-[#f1f1f1] max-sm:h-[49px]">
        <div className={`${W} flex h-full items-center justify-between`}>
          <Link to={user ? '/app/topics' : '/'} reloadDocument={!user} aria-label={`${SITE} home`} className="flex items-center">
            <img src="/brand-logo.svg" width={184} height={47} alt="" className="h-auto w-[260px] max-sm:w-[150px]" />
          </Link>
        </div>
      </header>

      {/* Hero: the blue band is 447px; the card hangs below it. */}
      <section className="relative">
        <div aria-hidden className="absolute inset-x-0 top-0 h-[447px] bg-[#166cdb] max-lg:h-[420px] max-sm:h-[330px]" />
        <div className={`${W} relative flex items-start justify-between gap-8 pt-[52px] max-lg:flex-col max-lg:items-center max-sm:gap-6 max-sm:pt-[32px]`}>
          <div className="w-[646px] max-w-full pt-[31px] text-white max-lg:pt-0 max-lg:text-center max-sm:w-full">
            <h1 className="m-0 font-clash text-[65px] font-semibold leading-[72px] max-sm:text-[38px] max-sm:leading-[40px]">
              NanoSyllabus
              <br />
              <span className="text-[#d5ff32]">{title}</span> Course
            </h1>
            <p className="mb-0 mt-[28px] max-w-[487px] text-[18px] font-medium leading-[32px] text-[#e3e3e3] max-lg:mx-auto max-sm:mt-[16px] max-sm:text-[15px] max-sm:leading-[22px]">
              It's for students aiming for higher marks, studying difficult science subjects, struggling with revision or preparing independently.
            </p>
          </div>

          <div className="w-[520px] max-w-full shrink-0 overflow-hidden rounded-[28px] bg-white shadow-[2px_3px_2px_rgba(0,0,0,0.25)] max-sm:rounded-[20px]">
            <div className="relative h-[300px] bg-[linear-gradient(160deg,#2b7ad6_0%,#0a56be_100%)] px-[36px] pt-[44px] text-white max-sm:h-[230px] max-sm:px-[24px] max-sm:pt-[28px]">
              <DemoThumb lesson={firstDemo?.d?.lesson} />
              {thumb ? null : (
                <>
                <p className="relative m-0 text-[26px] font-bold leading-none max-sm:text-[22px]">{firstDemo?.d?.id ?? '1.1'}</p>
                <div className="relative mt-[20px] h-[1.5px] bg-white/40 max-sm:mt-[16px]" />
                <p className="relative m-0 mt-[20px] truncate text-[18px] leading-tight max-sm:mt-[14px] max-sm:text-[16px]">{firstDemo?.d ? `${firstDemo.s.title} · ${firstDemo.d.title}` : (firstSubject?.title ?? program.name)}</p>
                </>
              )}
              {thumb ? (
                <Link
                  to={previewHref}
                  aria-label="Preview this chapter"
                  className="absolute inset-0 flex items-center justify-center"
                >
                  <span className="flex h-[64px] w-[64px] items-center justify-center rounded-full bg-black/65 shadow-[0_4px_16px_rgba(0,0,0,0.25)] transition hover:scale-105 hover:bg-[#1a6bf2] max-sm:h-[54px] max-sm:w-[54px]">
                    <svg width="22" height="24" viewBox="0 0 22 24" aria-hidden className="ml-[4px]"><path d="M2 1.5v21L20.5 12z" fill="#fff" /></svg>
                  </span>
                </Link>
              ) : (
                <Link
                  to={previewHref}
                  aria-label="Preview this chapter"
                  className="absolute left-1/2 top-[150px] flex h-[55px] w-[55px] -translate-x-1/2 items-center justify-center transition hover:scale-105 max-sm:top-[118px] max-sm:h-[46px] max-sm:w-[46px]"
                >
                  <img src={`${P}/play-circle.svg`} width={55} height={55} alt="" aria-hidden className="absolute inset-0 h-full w-full" />
                  <img src={`${P}/play-arrow.svg`} width={17} height={20} alt="" aria-hidden className="relative ml-[4px] h-[20px] w-[17px] max-sm:h-[16px] max-sm:w-[14px]" />
                </Link>
              )}
              {thumb ? null : <p className="absolute inset-x-0 bottom-[14px] m-0 text-center text-[16px] font-medium text-[#ddd9d9] max-sm:text-[14px]">Preview this chapter</p>}
            </div>
            <p className="m-0 px-[32px] pb-[18px] pt-[18px] text-[17px] font-semibold leading-tight text-black max-sm:px-[20px] max-sm:text-[15px]">
              Semester-wise · Topic-wise · Nepali &amp; English
            </p>
            <div className="flex items-center bg-[#f5f9ff] py-[18px] pl-[32px] pr-[32px] max-sm:py-[16px] max-sm:pl-[20px] max-sm:pr-[20px]">
              <span aria-hidden className="h-[12px] w-[12px] shrink-0 rounded-full bg-[#1a6bf2]" />
              <span className="ml-[18px] min-w-0 flex-1 max-sm:ml-[14px]">
                <span className="block text-[17px] font-semibold leading-tight text-black max-sm:text-[15px]">Per subject</span>
                <span className="mt-[2px] block text-[14px] leading-tight text-[#6b7690] max-sm:text-[13px]">Pick any one subject</span>
              </span>
              <span className="text-[18px] font-semibold text-black max-sm:text-[16px]">NPR {PRICE_PER_SUBJECT.toLocaleString('en-IN')}</span>
            </div>
            <div className="px-[32px] pb-[26px] pt-[20px] max-sm:px-[20px] max-sm:pb-[20px] max-sm:pt-[16px]">
              <button
                type="button"
                onClick={start}
                disabled={busy}
                className="flex h-[55px] w-full cursor-pointer items-center justify-center rounded-full bg-[#1a6bf2] font-clash text-[16px] font-semibold text-white transition hover:bg-[#0f5ce0] disabled:opacity-60 max-sm:h-[52px] max-sm:text-[16px]"
              >
                {busy ? 'Opening…' : user ? 'Start learning' : 'Log in to start'}
              </button>
              {actionError ? <p role="alert" className="mb-0 mt-2 text-center text-sm text-[#c53030]">{actionError}</p> : null}
            </div>
          </div>
        </div>
      </section>

      <section className={`${W} mt-[72px] max-sm:mt-[48px]`}>
        <div className="flex items-center justify-between gap-4">
          <h2 className={H2}>Course content</h2>
          {semesters.length ? (
            <button
              type="button"
              onClick={() => setOpen(allOpen ? [] : semesters.map((s) => s.semester.no))}
              className="cursor-pointer whitespace-nowrap text-[14px] font-semibold text-[#1a6bf2] hover:underline max-sm:text-[13px]"
            >
              {allOpen ? 'Collapse all semesters' : 'Expand all semesters'}
            </button>
          ) : null}
        </div>

        <ul className="m-0 mt-[24px] grid list-none grid-cols-5 gap-[16px] p-0 max-lg:grid-cols-3 max-sm:mt-[20px] max-sm:grid-cols-2 max-sm:gap-[10px]">
          {tiles.map((t) => (
            <li key={t.label} className="flex h-[72px] items-center gap-[12px] rounded-[16px] border border-[#e8ecf4] bg-white px-[14px] max-sm:h-[62px] max-sm:gap-[10px] max-sm:px-[10px]">
              <Tinted bg={`${P}/stat-${t.icon}-bg.svg`} icon={`${P}/stat-${t.icon}.svg`} w={45} h={40} iw={t.iw} ih={t.ih} />
              <span className="min-w-0">
                <span className="block text-[18px] font-semibold leading-[22px] text-black">{t.value}</span>
                <span className="block text-[13px] leading-[18px] text-[#5a6485]">{t.label}</span>
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-[16px] overflow-hidden rounded-[16px] border border-[#e8ecf4] bg-white max-sm:mt-[10px]">
          <div className="flex h-[52px] items-center justify-between bg-[#eef2fb] px-[24px] max-sm:px-[16px]">
            <span className="text-[16px] font-semibold text-black">Semesters</span>
            <span className="text-[14px] text-[#5a6485]">{plural(semesters.length, 'semester')}</span>
          </div>
          {semesters.length ? semesters.map(({ semester, rows, stats }) => {
            const isOpen = openList.includes(semester.no);
            const line = summary(stats);
            return (
              <div key={semester.no} className="border-t border-[#edf0f6]">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggle(semester.no)}
                  className={'flex min-h-[68px] w-full cursor-pointer items-center gap-[16px] px-[24px] py-[12px] text-left transition hover:bg-[#f5f8ff] max-sm:gap-[12px] max-sm:px-[16px] ' + (isOpen ? 'bg-[#f5f8ff]' : '')}
                >
                  <span className={'flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-[15px] font-semibold ' + (isOpen ? 'bg-[#1a6bf2] text-white' : 'bg-[#e8eeff] text-[#1a6bf2]')}>{semester.no}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-semibold leading-[22px] text-black">Semester {semester.no}</span>
                    <span className="block text-[13px] leading-[18px] text-[#5a6485]">
                      {plural(rows.length, 'subject')}
                      {line ? <span className="sm:hidden"> · {line}</span> : null}
                    </span>
                  </span>
                  {line ? <span className="whitespace-nowrap text-[14px] text-[#5a6485] max-sm:hidden">{line}</span> : null}
                  <img src={`${P}/chevron-${isOpen ? 'up' : 'down'}.svg`} width={12} height={6} alt="" aria-hidden className="ml-[6px] shrink-0" />
                </button>
                {isOpen ? (
                  <ul className="m-0 list-none p-0">
                    {rows.map(({ subject, stats: s }, i) => {
                      const demo = demoOf(subject);
                      const facts = summary(s);
                      return (
                        <li key={`${subject.code}:${subject.title}`} className="flex min-h-[72px] items-center gap-[14px] border-t border-[#f0f2f7] py-[12px] pl-[74px] pr-[24px] max-sm:gap-[10px] max-sm:pl-[16px] max-sm:pr-[16px]">
                          <img src={subjectIcon(subject.title, i, subject.icon)} width={40} height={40} alt="" aria-hidden className="h-[40px] w-[40px] shrink-0 rounded-[10px] object-contain max-sm:h-[34px] max-sm:w-[34px]" />
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15px] font-medium leading-[20px] text-black max-sm:text-[14px]">{subject.title}</span>
                            <span className="mt-[2px] block text-[13px] leading-[18px] text-[#5a6485]">{facts || 'Coming soon'}</span>
                          </span>
                          {demo ? (
                            <Link
                              to={watchHref(demo.lesson!)}
                              title={`Free preview: ${demo.id} ${demo.title}`}
                              className="inline-flex shrink-0 items-center gap-[6px] whitespace-nowrap rounded-full border border-[#1a6bf2] px-[12px] py-[4px] text-[13px] font-semibold text-[#1a6bf2] transition hover:bg-[#1a6bf2] hover:text-white max-sm:px-[10px] max-sm:py-[2px] max-sm:text-[12px]"
                            >
                              <svg width="10" height="11" viewBox="0 0 10 10" aria-hidden><path d="M2 1.2v7.6L8.6 5z" fill="currentColor" /></svg>
                              Preview
                            </Link>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            );
          }) : (
            <p className="m-0 border-t border-[#edf0f6] px-[24px] py-[20px] text-[14px] text-[#5a6485]">Subjects are being prepared.</p>
          )}
        </div>
      </section>

      <section className={`${W} mt-[72px] max-sm:mt-[48px]`}>
        <h2 className={H2}>Course Overview</h2>
        <p className="mb-0 mt-[8px] text-[16px] leading-[24px] text-[#5a6485] max-sm:text-[14px] max-sm:leading-[21px]">Get the complete preparation package for {program.name}.</p>
        <div className="mt-[24px] grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-[16px] max-md:grid-cols-1 max-sm:mt-[20px]">
          <div className="rounded-[16px] bg-gradient-to-r from-[#f5f6ff] to-[#f8fbfa] p-[28px] max-sm:p-[20px]">
            <h3 className="m-0 font-clash text-[22px] font-medium leading-[28px] max-sm:text-[20px]">NanoSyllabus</h3>
            <div className="mt-[16px] h-px bg-[#e4e8f5]" />
            <dl className="m-0 mt-[16px] grid grid-cols-[160px_minmax(0,1fr)] gap-y-[14px] text-[16px] leading-[24px] max-sm:grid-cols-[140px_minmax(0,1fr)] max-sm:text-[15px]">
              <dt className="text-[#5a6485]">Course Fee</dt>
              <dd className="m-0 font-medium">NPR {PRICE_PER_SUBJECT.toLocaleString('en-IN')}/subject</dd>
              <dt className="text-[#5a6485]">Course Validity</dt>
              <dd className="m-0 font-medium">6 months</dd>
              <dt className="text-[#5a6485]">Who Should Join?</dt>
              <dd className="m-0 font-medium">{title} Students</dd>
            </dl>
          </div>
          <div className="grid grid-cols-2 gap-[16px] max-sm:grid-cols-1 max-sm:gap-[10px]">
            {LEARNING_FEATURES.map((feature) => (
              <article key={feature.title} className="rounded-[16px] border border-[#e8ecf4] bg-white p-[20px] max-sm:grid max-sm:grid-cols-[28px_minmax(0,1fr)] max-sm:gap-x-[12px] max-sm:p-[16px]">
                <img src={feature.icon} width={28} height={27} alt="" aria-hidden className="max-sm:row-span-2" />
                <h3 className="m-0 mt-[12px] text-[16px] font-semibold leading-[22px] max-sm:mt-0 max-sm:text-[15px]">{feature.title}</h3>
                <p className="mb-0 mt-[4px] text-[14px] leading-[20px] text-[#5a6485] max-sm:text-[13px]">{feature.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className={`${W} mt-[72px] grid grid-cols-2 gap-[48px] rounded-[16px] border border-[#e8ecf4] bg-white p-[32px] max-sm:mt-[48px] max-sm:grid-cols-1 max-sm:gap-[32px] max-sm:p-[20px]`}>
        <div>
          <h2 className={EYEBROW}>Contacts</h2>
          <ul className="m-0 mt-[16px] list-none space-y-[14px] p-0 text-[16px] leading-[24px] text-[#1c1e1a] max-sm:text-[15px]">
            <li className={ITEM}><img src="/app/course-detail-phone.svg" width={18} height={18} alt="" aria-hidden className={ICON} /><a href={`tel:+977${PHONE}`} aria-label={`Call ${PHONE_INTL}`}>{PHONE}</a></li>
            <li className={ITEM}><img src="/app/course-detail-mail.svg" width={18} height={18} alt="" aria-hidden className={ICON} /><a href="mailto:nanosyllabus@gmail.com">nanosyllabus@gmail.com</a></li>
            <li className={ITEM}><img src="/app/course-detail-map-pin.svg" width={18} height={18} alt="" aria-hidden className={ICON} />Kathmandu, Nepal</li>
          </ul>
        </div>
        <div>
          <h2 className={EYEBROW}>Payment details</h2>
          <ul className="m-0 mt-[16px] list-none space-y-[14px] p-0 text-[16px] leading-[24px] text-[#1c1e1a] max-sm:text-[15px]">
            <li className={ITEM}><img src="/app/course-detail-shield-check.svg" width={18} height={18} alt="" aria-hidden className={ICON} />Pay securely with eSewa or Khalti; verified instantly</li>
            <li className={ITEM}><img src="/app/course-detail-wallet.svg" width={18} height={18} alt="" aria-hidden className={ICON} />Fonepay also accepted</li>
            <li className={ITEM}><img src="/app/course-detail-info.svg" width={18} height={18} alt="" aria-hidden className={ICON} />Once paid, non-refundable</li>
          </ul>
        </div>
      </section>

      <footer className={`${W} mt-[72px] flex items-center justify-between gap-4 border-t border-[#e5e8df] py-[28px] max-sm:mt-[48px] max-sm:py-[20px]`}>
        <Link to="/" reloadDocument className="flex items-center">
          <img src="/app/course-detail-footer-logo.svg" width={138} height={22} alt="Nano Syllabus" className="h-[22px] w-[138px] max-sm:h-[18px] max-sm:w-[113px]" />
        </Link>
        <p className="m-0 text-[13px] text-[#5b5e55] max-md:hidden">Small challenges. Shared ambition.</p>
        <div className="flex items-center gap-[16px] max-sm:gap-[12px]" aria-label="Social media">
          <a href={WHATSAPP_URL} target="_blank" rel="noopener" aria-label="WhatsApp" className="flex h-[20px] w-[20px] items-center justify-center max-sm:h-[16px] max-sm:w-[16px]">
            <span className="h-full w-full [mask-image:url('/app/course-detail-social-whatsapp-mask.svg')] [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]">
              <img src="/app/course-detail-social-whatsapp.svg" alt="" aria-hidden className="h-full w-full" />
            </span>
          </a>
          <img src="/app/course-detail-social-facebook.svg" width={20} height={20} alt="" aria-hidden className="max-sm:h-[16px] max-sm:w-[16px]" />
          <img src="/app/course-detail-social-instagram.svg" width={20} height={20} alt="" aria-hidden className="max-sm:h-[16px] max-sm:w-[16px]" />
          <img src="/app/course-detail-social-tiktok.svg" width={20} height={20} alt="" aria-hidden className="max-sm:h-[16px] max-sm:w-[16px]" />
          <img src="/app/course-detail-social-linkedin.svg" width={20} height={20} alt="" aria-hidden className="max-sm:h-[16px] max-sm:w-[16px]" />
        </div>
      </footer>
    </main>
  );
}
