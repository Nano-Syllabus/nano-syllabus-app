import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ErrorBox, NotFound } from '../components/bits';
import { PROGRAMS, type CurriculumSubject, type Program } from '../data/curriculum';
import { api, useQueries, useQuery } from '../lib/api';
import { PHONE, PHONE_INTL } from '../lib/contact';
import { useAuth } from '../lib/auth';
import { plural } from '../lib/format';
import { SITE, useSeo } from '../lib/seo';
import { isModel, LECTURE, videoSeconds } from '../lib/parts';
import type { CourseCard, CourseDetail, Lesson, User } from '../lib/types';
import { VideoLength } from '../components/VideoLength';
import { subjectIcon } from './Topics';
import { SiteFooter, SiteHeader } from '../components/SiteChrome';

/** Access length sold with a subject (hero card copy). */
const ACCESS_MONTHS = 6;
const P = '/app/program';

/** Tile / book tints, in the frame's order (blue, green, orange, red, purple). */


const displayName = (program: Program) => (program.slug === 'csit' ? 'Bsc.CSIT' : program.short);

/** Per-subject numbers for "Course content". Unknown = undefined, shown as "—". */
type Stats = { lectures?: number; minutes?: number; exercises?: number };

const add = (a: number | undefined, b: number | undefined) => (a === undefined ? b : b === undefined ? a : a + b);
const sum = (list: Stats[]): Stats =>
  list.reduce<Stats>((t, s) => ({ lectures: add(t.lectures, s.lectures), minutes: add(t.minutes, s.minutes), exercises: add(t.exercises, s.exercises) }), {});

const num = (n: number | undefined) => (n === undefined ? '—' : n.toLocaleString('en-IN'));
const hours = (min: number | undefined) => (min === undefined ? '—' : `${Math.round(min / 60)}h`);


/** The demo lesson's own first slide (posterUrl, made by the studio's Publish), behind the hero card's text; a dark
 *  wash keeps the text readable. Nothing until the lesson has one (2026-12-07, user: "the thumbnail of same video"). */
/** The card shows the very video it opens (2026-12-07, user): its poster when the studio made one, else the real
 *  player paused on the first slide (the sealed lesson frame in still mode, `?still=first.0.0` = first video,
 *  first beat), laid out at 1280×720 and scaled to fit the card. Nothing is laid over it but the play button (user 2026-12-07: no number, title or shade). */
/** Its length, bottom right: the Concept Video's, which is what the card opens. */
function DemoLength({ lesson }: { lesson?: number }) {
  const { data } = useQuery<Pick<Lesson, 'parts' | 'durationSeconds'>>(lesson ? `lesson:${lesson}` : null, lesson ? `/api/lessons/${lesson}` : '');
  return data ? <span className="pointer-events-none"><VideoLength seconds={data.parts?.length ? videoSeconds(data.parts, data.parts.some((p) => isModel(p)) ? LECTURE : undefined) : data.durationSeconds} /></span> : null;
}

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

/** A semester's lectures, summed over its subjects (for the semester row's meta line). */
const semLectures = (rows: { stats: { lectures?: number } }[]) => rows.reduce((n, r) => n + (r.stats.lectures ?? 0), 0);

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
  const signupPath = `/signup?next=${encodeURIComponent(learningPath)}`;

  useSeo({
    title: program ? `${title} Course · ${SITE}` : `Course · ${SITE}`,
    description: program?.name,
    path: pagePath,
  });

  if (!program) {
    if (error) return <main className="wrap page"><ErrorBox message={error.message} retry={() => location.reload()} /></main>;
    if (loading) return <div className="min-h-[calc(100dvh/var(--z,1))] animate-pulse bg-[#fefefe]" />;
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
  const subjectCount = semesters.reduce((n, s) => n + s.rows.length, 0);

  // Semester 1 starts open, as in the frame.
  const openList = open ?? (semesters[0] ? [semesters[0].semester.no] : []);
  const allOpen = semesters.length > 0 && semesters.every((s) => openList.includes(s.semester.no));
  const toggle = (no: number) => setOpen(openList.includes(no) ? openList.filter((n) => n !== no) : [...openList, no]);

  // Hero and card numbers are per subject (2026-12-08, user: "45 lectures … are per subject, a program has many
  // subjects"): the average over the subjects that have published lessons, rounded; "about" once several differ.
  const heroName = program.name.replace(/^Bachelor(?:'s)? (?:in|of) /i, '').replace(/ and /g, ' & ');
  const measured = semesters.flatMap((x) => x.rows.map((r) => r.stats)).filter((x) => x.lectures !== undefined);
  const avg = (k: keyof Stats) => {
    const v = measured.map((x) => x[k]).filter((n): n is number => n !== undefined);
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : undefined;
  };
  const per = { lectures: avg('lectures'), minutes: avg('minutes'), exercises: avg('exercises') };
  // Averages over the measured subjects, so the tiles show them as approximate ("~45").
  const heroStats = [
    { value: num(per.lectures), label: 'Lectures per subject' },
    { value: hours(per.minutes), label: 'Video per subject' },
    { value: num(per.exercises), label: 'Exercises per subject' },
  ];
  // The card's checklist, price first; the numbers live in the hero tiles.
  const included = [
    'Free subjects ready to start',
    `Unlimited rewatching for ${ACCESS_MONTHS} months`,
    'Every topic, in syllabus order',
    'Past questions solved under each topic',
    'Progress tracking',
  ];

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
      navigate(signupPath); // the card's "Sign up for Free" (signed-out visitors)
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
  const previewHref = firstDemo?.d?.lesson
    ? watchHref(firstDemo.d.lesson)
    : '/demo';

  // One width, one type scale, one rhythm (2026-12-07, user: "bolder or bigger in some places").
  // Section titles 32/24px Clash; body 16px; secondary 14px #6b6e65; labels 13px.
  const W = 'mx-auto w-[min(1216px,calc(100%-32px))]'; // the landing's nav width (live-landing.css .ll-nav-in)
  const H2 = 'm-0 font-clash text-[36px] font-semibold leading-[1.15] text-[#0f1713] max-sm:text-[28px]';
  const ITEM = 'flex items-start gap-[12px]';
  const ICON = 'mt-[3px] h-[18px] w-[18px] shrink-0';

  return (
    <main className="min-h-[calc(100dvh/var(--z,1))] overflow-x-clip bg-[#fefefe] font-sans text-[#0b1230]">
      <SiteHeader />

      {/* Udemy-style layout (2026-12-08, user): one grid. Left column: the hero (on a full-width blue band) and then
          the page content; right column: the card, sticky while the page scrolls, so nothing on the left sits under it.
          Phones: one column, card between the hero and the content. */}
      <div className={`${W} grid lg:grid-cols-[minmax(0,1fr)_500px] lg:gap-x-12`}>
        <section className="relative isolate pb-[56px] pt-[92px] text-white before:absolute before:inset-y-0 before:-left-[100vw] before:-right-[100vw] before:-z-10 before:bg-[#3369d6] lg:col-start-1 lg:row-start-1 max-sm:pb-[36px] max-sm:pt-[36px]">
            <h1 className="m-0 font-clash text-[clamp(25px,3vw,39px)] font-semibold leading-[1.15] tracking-[-0.01em] text-white">
              {heroName},<br className="max-sm:hidden" /> covered <span className="text-[#d5ff32]">topic by topic.</span>
            </h1>
            <p className="mb-0 mt-6 max-w-[560px] text-[19px] leading-[1.6] text-[#e3e8f7] max-sm:mt-4 max-sm:text-[16px]">
              Every topic in your syllabus explained in short video lectures, with practice after each one. In Nepali and English.
            </p>
            <ul className="m-0 mt-9 grid list-none grid-cols-3 gap-3 p-0 max-sm:mt-7 max-sm:gap-2">
              {heroStats.map((t) => (
                <li key={t.label} className="rounded-2xl border border-white/20 bg-white/10 px-4 py-4 backdrop-blur-sm max-sm:px-3 max-sm:py-3">
                  <span className="block font-clash text-[30px] font-semibold leading-tight text-white max-sm:text-[22px]">
                    {/\d/.test(t.value) && <span aria-label="about" className="mr-0.5 font-medium text-white/70">~</span>}
                    {t.value}
                  </span>
                  <span className="mt-0.5 block text-[14px] leading-[18px] text-[#dbe4fb] max-sm:text-[12px] max-sm:leading-[16px]">{t.label}</span>
                </li>
              ))}
            </ul>
            <ul className="m-0 mt-6 flex list-none flex-wrap gap-2 p-0">
              {['Semester-wise', 'Topic-wise', 'Nepali & English'].map((c) => (
                <li key={c} className="rounded-full border border-white/30 bg-white/10 px-4 py-2 text-[14px] font-medium text-white max-sm:px-3 max-sm:py-1.5 max-sm:text-[13px]">{c}</li>
              ))}
            </ul>
        </section>

        <aside className="relative z-10 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:pt-[64px] max-lg:pt-8">
          {/* Pins 24px below the sticky 64px site header (SiteChrome), not under it. */}
          <div className="lg:sticky lg:top-[88px]">
          <div className="relative z-10 w-full overflow-hidden rounded-[28px] bg-[#111214] shadow-[0_30px_60px_-20px_rgba(16,24,40,.5)] max-lg:mx-auto max-lg:max-w-[560px] max-sm:rounded-[22px]">
            {/* Preview: the demo lesson's thumbnail (or a soft wash until it has one) with a play button. */}
            <div className="relative aspect-video overflow-hidden bg-[linear-gradient(160deg,#e3e9ff_0%,#eef4e4_100%)]">
              <DemoThumb lesson={firstDemo?.d?.lesson} />
              <Link to={previewHref} aria-label="Watch a free preview lesson" className="group absolute inset-0 flex items-center justify-center">
                <span className="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-[#1d57fd] shadow-[0_0_0_8px_rgba(29,87,253,.25),0_10px_30px_rgba(29,87,253,.45)] transition group-hover:scale-105 max-sm:h-[58px] max-sm:w-[58px]">
                  <svg width="20" height="22" viewBox="0 0 22 24" aria-hidden className="ml-[3px]"><path d="M2 1.5v21L20.5 12z" fill="#fff" /></svg>
                </span>
              </Link>
              <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-white px-3.5 py-1.5 text-[13px] font-semibold text-[#0f1713] shadow-sm">Free preview lesson</span>
              <DemoLength lesson={firstDemo?.d?.lesson} />
            </div>

            {/* Body: black, as asked; only this card's lower part. */}
            <div className="px-[22px] pb-[22px] pt-[24px] text-white max-sm:px-[16px] max-sm:pb-[18px]">
              <ul className="m-0 grid list-none gap-3 p-0">
                {included.map((line) => (
                  <li key={line} className="flex items-start gap-3 text-[15px] leading-[22px] text-[#d4d6d0]">
                    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden className="mt-[2px] shrink-0"><path d="m3.5 9.4 3.4 3.4 7.6-7.8" stroke="#6b93ff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    {line}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={start}
                disabled={busy}
                className="mt-6 flex h-[56px] w-full cursor-pointer items-center justify-center rounded-2xl bg-[#1d57fd] text-[17px] font-semibold text-white shadow-[0_12px_30px_-10px_rgba(29,87,253,.8)] transition hover:brightness-110 active:scale-[.99] disabled:opacity-60"
              >
                {busy ? 'Opening…' : user ? 'Start learning' : 'Sign up for Free'}
              </button>
              {actionError ? <p role="alert" className="mb-0 mt-2 text-center text-sm text-[#fca5a5]">{actionError}</p> : null}
            </div>
          </div>
          </div>
        </aside>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
      <section className="mt-[72px] max-sm:mt-[48px]">
        <div className="flex items-center justify-between gap-4 max-sm:flex-col max-sm:items-start max-sm:gap-3">
          <div>
            <h2 className={H2}>What&apos;s inside</h2>
          </div>
          {semesters.length ? (
            <button
              type="button"
              onClick={() => setOpen(allOpen ? [] : semesters.map((s) => s.semester.no))}
              className="cursor-pointer whitespace-nowrap text-[14px] font-semibold text-[#1d57fd] hover:underline max-sm:text-[13px]"
            >
              {allOpen ? 'Collapse all semesters' : 'Expand all semesters'}
            </button>
          ) : null}
        </div>

        <div className="mt-6 overflow-hidden rounded-[22px] border border-[#e6e8e1] bg-white max-sm:mt-5 max-sm:rounded-[16px]">
          <div className="flex h-[52px] items-center justify-between bg-[#f5f6f2] px-[24px] max-sm:px-[16px]">
            <span className="text-[16px] font-semibold text-[#0f1713]">Semesters</span>
            <span className="text-[14px] text-[#6b6e65]">{plural(semesters.length, 'semester')} · {plural(subjectCount, 'subject')}</span>
          </div>
          {semesters.length ? semesters.map(({ semester, rows }) => {
            const isOpen = openList.includes(semester.no);
            return (
              <div key={semester.no} className="border-t border-[#ecede8]">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggle(semester.no)}
                  className={'flex min-h-[68px] w-full cursor-pointer items-center gap-[16px] px-[24px] py-[12px] text-left transition hover:bg-[#f7f8fb] max-sm:gap-[12px] max-sm:px-[16px] ' + (isOpen ? 'bg-[#f7f8fb]' : '')}
                >
                  {/* No numbered circle (2026-12-13, user): the semester name sits at the left edge and its
                      subjects are indented under it, so the nesting reads at a glance. */}
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-semibold leading-[22px] text-[#0f1713]">Semester {semester.no}</span>
                    <span className="block text-[13px] leading-[18px] text-[#6b6e65]">
                      {[plural(rows.length, 'subject'), semLectures(rows) ? plural(semLectures(rows), 'lecture') : ''].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <img src={`${P}/chevron-down.svg`} width={12} height={6} alt="" aria-hidden className={'ml-[6px] shrink-0 transition-transform duration-200 ' + (isOpen ? 'rotate-180' : '')} />
                </button>
                {isOpen ? (
                  <ul className="m-0 list-none p-0">
                    {rows.map(({ subject, stats }, i) => {
                      const demo = demoOf(subject);
                      // Per-subject counts (2026-12-08, user): lectures and solved past questions.
                      const counts = [
                        stats.lectures ? plural(stats.lectures, 'lecture') : '',
                        stats.exercises ? `${plural(stats.exercises, 'past question')} solved` : '',
                      ].filter(Boolean);
                      return (
                        // 2026-12-13 (user: "make this the best UI"): icon in a soft tile · name · Preview right
                        // after the name (2026-12-09), and the counts as one quiet line UNDER the name, so they
                        // stay with their subject at any width (as pills on the right they wrapped away from it).
                        <li key={`${subject.code}:${subject.title}`} className="flex items-center gap-[14px] border-t border-[#ecede8] py-[14px] pl-[40px] pr-[24px] transition-colors hover:bg-[#fafbf8] max-sm:gap-[12px] max-sm:pl-[24px] max-sm:pr-[16px]">
                          <span className="grid h-[44px] w-[44px] shrink-0 place-items-center rounded-[12px] border border-[#eceee6] bg-[#f6f7f3] max-sm:h-[40px] max-sm:w-[40px]">
                            <img src={subjectIcon(subject.title, i, subject.icon)} width={26} height={26} alt="" aria-hidden className="h-[26px] w-[26px] object-contain max-sm:h-[24px] max-sm:w-[24px]" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-x-[10px] gap-y-1">
                              <span className="min-w-0 text-[16px] font-semibold leading-[22px] text-[#0f1713] max-sm:text-[15px]">{subject.title}</span>
                              {demo ? (
                                <Link
                                  to={watchHref(demo.lesson!)}
                                  title={`Free preview: ${demo.id} ${demo.title}`}
                                  className="inline-flex shrink-0 items-center gap-[5px] whitespace-nowrap rounded-full border border-[#1d57fd] px-[10px] py-[3px] text-[12px] font-semibold leading-[16px] text-[#1d57fd] transition hover:bg-[#1d57fd] hover:text-white"
                                >
                                  <svg width="9" height="10" viewBox="0 0 10 10" aria-hidden><path d="M2 1.2v7.6L8.6 5z" fill="currentColor" /></svg>
                                  Preview
                                </Link>
                              ) : null}
                            </span>
                            {counts.length ? (
                              <span className="mt-[3px] block text-[13px] leading-[18px] text-[#6b6e65]">{counts.join(' · ')}</span>
                            ) : null}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            );
          }) : (
            <p className="m-0 border-t border-[#ecede8] px-[24px] py-[20px] text-[14px] text-[#6b6e65]">Subjects are being prepared.</p>
          )}
        </div>
      </section>

      <section className="mt-[72px] rounded-[22px] border border-[#e6e8e1] bg-[#f7f8f4] p-8 max-sm:mt-[48px] max-sm:rounded-[16px] max-sm:p-5">
        <h2 className="m-0 font-clash text-[24px] font-semibold leading-tight text-[#0f1713] max-sm:text-[20px]">Questions before you enroll?</h2>
        <p className="mb-0 mt-1.5 text-[16px] leading-[24px] text-[#5b5e55] max-sm:text-[15px]">Talk to us. We reply on WhatsApp, phone or email.</p>
        <ul className="m-0 mt-5 flex list-none flex-wrap gap-x-8 gap-y-3 p-0 text-[16px] font-medium leading-[24px] text-[#0f1713] max-sm:text-[15px]">
          <li className={ITEM}><img src="/app/course-detail-phone.svg" width={18} height={18} alt="" aria-hidden className={ICON} /><a href={`tel:+977${PHONE}`} aria-label={`Call ${PHONE_INTL}`} className="hover:text-[#1d57fd]">{PHONE}</a></li>
          <li className={ITEM}><img src="/app/course-detail-mail.svg" width={18} height={18} alt="" aria-hidden className={ICON} /><a href="mailto:nanosyllabus@gmail.com" className="hover:text-[#1d57fd]">nanosyllabus@gmail.com</a></li>
          <li className={ITEM}><img src="/app/course-detail-map-pin.svg" width={18} height={18} alt="" aria-hidden className={ICON} />Kathmandu, Nepal</li>
        </ul>
      </section>
        </div>
      </div>

      <SiteFooter className="mt-[72px] max-sm:mt-[48px]" />
    </main>
  );
}
