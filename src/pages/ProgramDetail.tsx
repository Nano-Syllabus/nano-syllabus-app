import { Fragment, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ErrorBox, NotFound } from '../components/bits';
import { PROGRAMS, type CurriculumSubject, type Program } from '../data/curriculum';
import { api, useQueries, useQuery } from '../lib/api';
import { PHONE, PHONE_INTL, WHATSAPP_URL } from '../lib/contact';
import { useAuth } from '../lib/auth';
import { plural } from '../lib/format';
import { SITE, useSeo } from '../lib/seo';
import type { CourseCard, CourseDetail, User } from '../lib/types';

/** Figma 737:1120 (program page). Price per subject, shown on the hero card and in the overview. */
const PRICE_PER_SUBJECT = 800;
const P = '/app/program';

const FEATURES = [
  { icon: `${P}/feat-syllabus.svg`, w: 37, h: 39, lines: ['Full Syllabus', 'Covered'] },
  { icon: `${P}/feat-derivation.svg`, w: 33, h: 39, lines: ['Derivations', 'Explained'] },
  { icon: `${P}/feat-language.svg`, w: 42, h: 39, lines: ['Nepali', 'Translation'] },
  { icon: `${P}/feat-video.svg`, w: 41, h: 39, lines: ['Videos for', 'Every Topic'] },
  { icon: `${P}/feat-questions.svg`, w: 39, h: 39, lines: ['Old Questions', 'Solved'] },
];

/** Tile / book tints, in the frame's order (blue, green, orange, red, purple). */
const TINTS = ['blue', 'green', 'orange', 'red', 'purple'] as const;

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
  // Demo lessons (2026-12-06): the studio picks them per subject; each linked course says which topics are previews.
  const courseSlugs = [...new Set((program?.semesters ?? []).flatMap((x) => x.subjects.flatMap((y) => (y.course ? [y.course] : []))))];
  const details = useQueries<CourseDetail>(courseSlugs.map((c) => [`course:${c}`, `/api/courses/${encodeURIComponent(c)}`]));
  const [openDemo, setOpenDemo] = useState<string | null>(null);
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
    if (loading) return <div className="min-h-[100dvh] animate-pulse bg-[#fefefe]" />;
    return <NotFound />;
  }

  const lessons = new Map(catalogue?.courses?.map((c) => [c.slug, c.lessonCount]) ?? []);
  const statsOf = (s: CurriculumSubject): Stats => ({
    lectures: s.lectures ?? (s.course ? lessons.get(s.course) : undefined),
    minutes: s.minutes,
    exercises: s.exercises,
  });
  const semesters = program.semesters.map((semester) => {
    const rows = semester.subjects.map((subject) => ({ subject, stats: statsOf(subject) }));
    return { semester, rows, stats: sum(rows.map((r) => r.stats)) };
  });
  const total = sum(semesters.map((s) => s.stats));
  const subjectCount = semesters.reduce((n, s) => n + s.rows.length, 0);
  const firstSubject = program.semesters[0]?.subjects[0];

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
      navigate(signupPath);
      return;
    }
    void continueToProgram();
  }

  const detailOf = new Map(courseSlugs.map((c, i) => [c, details[i]]));
  const watchHref = (lesson: number) => (user ? `/app/watch/${lesson}` : `/signup?next=${encodeURIComponent(`/app/watch/${lesson}`)}`);
  /** A subject's demo lessons, under their units (units without one are left out). */
  const demosOf = (s: CurriculumSubject) =>
    (s.course ? detailOf.get(s.course)?.subjects ?? [] : [])
      .map((u) => ({ unit: u.title, topics: (u.topics ?? []).filter((t) => t.preview && t.lesson) }))
      .filter((u) => u.topics.length);
  const firstDemo = program.semesters.flatMap((x) => x.subjects).map((s) => ({ s, d: demosOf(s)[0]?.topics[0] })).find((x) => x.d);
  const previewHref = firstDemo?.d?.lesson
    ? watchHref(firstDemo.d.lesson)
    : user
      ? '/courses/dc-motor-taster'
      : `/signup?next=${encodeURIComponent('/courses/dc-motor-taster')}`;

  return (
    <main className="min-h-[100dvh] bg-[#fefefe] font-sans text-[#0b1230]">
      <header className="h-[83px] border-b border-[#dedede] bg-[#f1f1f1] max-sm:h-[49px]">
        <div className="mx-auto flex h-full w-[min(1170px,calc(100%-32px))] items-center justify-between max-sm:w-[calc(100%-24px)]">
          <Link to={user ? '/app/topics' : '/'} aria-label={`${SITE} home`} className="flex items-center">
            <img src="/brand-logo.svg" width={184} height={47} alt="" className="h-auto w-[260px] max-sm:w-[150px]" />
          </Link>
          <Link
            to={user ? learningPath : loginPath}
            className="flex h-[55px] w-[210px] cursor-pointer items-center justify-center gap-[14px] rounded-[10px] bg-[#141415] pr-[14px] text-base font-semibold text-white transition hover:bg-black max-sm:h-[32px] max-sm:w-auto max-sm:gap-[7px] max-sm:rounded-[6px] max-sm:px-[12px] max-sm:text-[12px]"
          >
            Continue learning
            <img src="/app/course-detail-header-arrow.svg" width={11} height={11} alt="" aria-hidden className="shrink-0" />
          </Link>
        </div>
      </header>

      {/* Hero: the blue band is 447px; the card hangs below it. */}
      <section className="relative">
        <div aria-hidden className="absolute inset-x-0 top-0 h-[447px] bg-[#166cdb] max-lg:h-[420px] max-sm:h-[330px]" />
        <div className="relative mx-auto flex w-[min(1128px,calc(100%-32px))] min-[1400px]:w-[min(1251px,calc(100%-32px))] items-start justify-between gap-8 pt-[52px] max-lg:flex-col max-lg:items-center max-sm:gap-6 max-sm:pt-[32px]">
          <div className="w-[646px] max-w-full pt-[31px] text-white max-lg:pt-0 max-lg:text-center max-sm:w-full">
            <h1 className="m-0 font-clash text-[68.573px] font-semibold leading-[66.361px] max-sm:text-[38px] max-sm:leading-[40px]">
              NanoSyllabus
              <br />
              <span className="text-[#d5ff32]">{title}</span> Course
            </h1>
            <p className="mb-0 mt-[53px] max-w-[487px] text-[24px] leading-[32px] tracking-[-0.24px] text-[#e3e3e3] max-lg:mx-auto max-sm:mt-[16px] max-sm:text-[15px] max-sm:leading-[22px]">
              It's for students aiming for higher marks, studying difficult science subjects, struggling with revision or preparing independently.
            </p>
          </div>

          <div className="w-[520px] min-[1400px]:w-[600px] max-w-full shrink-0 overflow-hidden rounded-[28px] bg-white shadow-[2px_3px_2px_rgba(0,0,0,0.25)] max-sm:rounded-[20px]">
            <div className="relative h-[330px] bg-[linear-gradient(160deg,#2b7ad6_0%,#0a56be_100%)] px-[40px] pt-[54px] text-white max-sm:h-[230px] max-sm:px-[24px] max-sm:pt-[28px]">
              <p className="m-0 text-[29.5px] font-bold leading-none max-sm:text-[22px]">{firstDemo?.d?.id ?? '1.1'}</p>
              <div className="mt-[22px] h-[1.8px] bg-white/40 max-sm:mt-[16px]" />
              <p className="m-0 mt-[24px] truncate text-[21.5px] leading-tight max-sm:mt-[14px] max-sm:text-[16px]">{firstDemo?.d ? `${firstDemo.s.title} · ${firstDemo.d.title}` : (firstSubject?.title ?? program.name)}</p>
              <Link
                to={previewHref}
                aria-label="Preview this chapter"
                className="absolute left-1/2 top-[173px] flex h-[55px] w-[55px] -translate-x-1/2 items-center justify-center transition hover:scale-105 max-sm:top-[118px] max-sm:h-[46px] max-sm:w-[46px]"
              >
                <img src={`${P}/play-circle.svg`} width={55} height={55} alt="" aria-hidden className="absolute inset-0 h-full w-full" />
                <img src={`${P}/play-arrow.svg`} width={17} height={20} alt="" aria-hidden className="relative ml-[4px] h-[20px] w-[17px] max-sm:h-[16px] max-sm:w-[14px]" />
              </Link>
              <p className="absolute inset-x-0 bottom-[8px] m-0 text-center text-[18.8px] font-medium text-[#ddd9d9] max-sm:text-[14px]">Preview this chapter</p>
            </div>
            <p className="m-0 px-[32px] pb-[20px] pt-[18px] text-[19px] min-[1400px]:text-[22px] font-semibold leading-tight text-black max-sm:px-[20px] max-sm:text-[15px]">
              Semester-wise · Topic-wise · Nepali &amp; English
            </p>
            <div className="flex items-center bg-[#f5f9ff] py-[24px] pl-[42px] pr-[80px] max-sm:py-[16px] max-sm:pl-[20px] max-sm:pr-[20px]">
              <span aria-hidden className="h-[13.4px] w-[13.4px] shrink-0 rounded-full bg-[#1a6bf2]" />
              <span className="ml-[22px] min-w-0 flex-1 max-sm:ml-[14px]">
                <span className="block text-[20px] font-semibold leading-tight text-black max-sm:text-[15px]">Per subject</span>
                <span className="block text-[16.8px] leading-tight text-[#6b7690] max-sm:text-[13px]">Pick any one subject</span>
              </span>
              <span className="text-[21.5px] font-medium text-black max-sm:text-[16px]">NPR {PRICE_PER_SUBJECT.toLocaleString('en-IN')}</span>
            </div>
            <div className="px-[32px] pb-[29px] pt-[22px] max-sm:px-[20px] max-sm:pb-[20px] max-sm:pt-[16px]">
              <button
                type="button"
                onClick={start}
                disabled={busy}
                className="flex h-[71px] w-full cursor-pointer items-center justify-center rounded-full bg-[#1a6bf2] text-[20.8px] font-semibold text-white transition hover:bg-[#0f5ce0] disabled:opacity-60 max-sm:h-[52px] max-sm:text-[16px]"
              >
                {busy ? 'Opening…' : user ? 'Start learning' : 'Sign up to start'}
              </button>
              {actionError ? <p role="alert" className="mb-0 mt-2 text-center text-sm text-[#c53030]">{actionError}</p> : null}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-[13px] w-[min(1128px,calc(100%-32px))] max-lg:mt-[48px]">
        <h2 className="m-0 font-clash text-[53.052px] font-medium leading-[62.336px] text-[#0b1230] max-sm:text-center max-sm:text-[26px] max-sm:leading-[34px]">Why Choose NanoSyllabus?</h2>
        <ul className="m-0 mt-[56px] flex list-none flex-wrap gap-[27px] p-0 max-xl:justify-center max-sm:mt-[20px] max-sm:gap-[10px]">
          {FEATURES.map((f) => (
            <li key={f.lines[0]} className="flex h-[68px] items-center gap-[20px] rounded-[20px] px-[20px] max-sm:h-[52px] max-sm:w-[calc(50%-5px)] max-sm:gap-[10px] max-sm:px-[8px]">
              <img src={f.icon} width={f.w} height={f.h} alt="" aria-hidden className="shrink-0 max-sm:h-[28px] max-sm:w-auto" />
              <span className="text-[18px] leading-[24px] text-black max-sm:text-[13px] max-sm:leading-[17px]">
                {f.lines.map((line) => <span key={line} className="block whitespace-nowrap">{line}</span>)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto mt-[66px] w-[min(1124px,calc(100%-32px))] max-sm:mt-[40px]">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="m-0 font-clash text-[35px] font-medium leading-tight text-black max-sm:text-[22px]">Course content</h2>
          {semesters.length ? (
            <button
              type="button"
              onClick={() => setOpen(allOpen ? [] : semesters.map((s) => s.semester.no))}
              className="cursor-pointer whitespace-nowrap text-[16px] font-semibold text-[#1a6bf2] hover:underline max-sm:text-[13px]"
            >
              {allOpen ? 'Collapse all semesters' : 'Expand all semesters'}
            </button>
          ) : null}
        </div>

        <ul className="m-0 mt-[39px] grid list-none grid-cols-5 gap-[21px] p-0 max-lg:grid-cols-3 max-sm:mt-[20px] max-sm:grid-cols-2 max-sm:gap-[10px]">
          {tiles.map((t) => (
            <li key={t.label} className="flex h-[70px] items-center gap-[13px] rounded-[16px] border border-[#e8ecf4] bg-white px-[14px] max-sm:h-[60px] max-sm:gap-[10px] max-sm:px-[10px]">
              <Tinted bg={`${P}/stat-${t.icon}-bg.svg`} icon={`${P}/stat-${t.icon}.svg`} w={45} h={40} iw={t.iw} ih={t.ih} />
              <span className="min-w-0">
                <span className="block text-[18px] font-semibold leading-[22px] text-black">{t.value}</span>
                <span className="block text-[12.5px] leading-[16px] text-[#6b7690]">{t.label}</span>
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-[22px] overflow-hidden border border-[#e8ecf4] bg-white max-sm:rounded-[12px]">
          <div className="flex h-[55px] items-center justify-between bg-[#eef2fb] px-[27px] max-sm:h-[46px] max-sm:px-[16px]">
            <span className="text-[16px] font-semibold text-black">Semesters</span>
            <span className="text-[13.5px] text-[#6b7690]">{plural(semesters.length, 'semester')}</span>
          </div>
          {semesters.length ? semesters.map(({ semester, rows, stats }, index) => {
            const isOpen = openList.includes(semester.no);
            const line = summary(stats);
            return (
              <div key={semester.no} className="border-t border-[#edf0f6]">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggle(semester.no)}
                  className={'flex h-[71px] w-full cursor-pointer items-center gap-[18px] px-[31px] text-left transition hover:bg-[#f5f8ff] max-sm:h-auto max-sm:min-h-[62px] max-sm:gap-[12px] max-sm:px-[16px] max-sm:py-[10px] ' + (isOpen ? 'bg-[#f5f8ff]' : '')}
                >
                  <span className={'flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-[15px] font-semibold ' + (isOpen ? 'bg-[#1a6bf2] text-white' : 'bg-[#e8eeff] text-[#1a6bf2]')}>{index + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-semibold leading-[20px] text-black">Semester {semester.no}</span>
                    <span className="block text-[13px] leading-[18px] text-[#6b7690]">
                      {plural(rows.length, 'subject')}
                      {line ? <span className="sm:hidden"> · {line}</span> : null}
                    </span>
                  </span>
                  {line ? <span className="whitespace-nowrap text-[14px] text-[#6b7690] max-sm:hidden">{line}</span> : null}
                  <img src={`${P}/chevron-${isOpen ? 'up' : 'down'}.svg`} width={12} height={6} alt="" aria-hidden className="ml-[6px] shrink-0" />
                </button>
                {isOpen ? (
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="h-[38px] bg-[#fafbff] text-[12.5px] text-[#8a94ad] max-sm:text-[11px]">
                        <th scope="col" className="pl-[84px] font-normal max-sm:pl-[16px]">Subject</th>
                        <th scope="col" className="w-[90px] text-center font-normal max-sm:w-[56px]">Lectures</th>
                        <th scope="col" className="w-[110px] text-center font-normal max-sm:w-[62px]">Video hours</th>
                        <th scope="col" className="w-[127px] pr-[27px] text-right font-normal max-sm:w-[64px] max-sm:pr-[16px]">Exercises</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(({ subject, stats: s }, i) => {
                        const demos = demosOf(subject);
                        const count = demos.reduce((n, u) => n + u.topics.length, 0);
                        const id = `${semester.no}:${subject.code}:${subject.title}`;
                        const shown = openDemo === id;
                        return (
                          <Fragment key={id}>
                            <tr className="h-[63px] border-t border-[#f0f2f7] text-[14.5px] text-black max-sm:h-[56px] max-sm:text-[13px]">
                              <th scope="row" className="pl-[84px] font-normal max-sm:pl-[16px]">
                                <span className="flex items-center gap-[17px] max-sm:gap-[10px]">
                                  <Tinted bg={`${P}/book-${TINTS[i % TINTS.length]}-bg.svg`} icon={`${P}/book-${TINTS[i % TINTS.length]}.svg`} w={42} h={38} iw={16} ih={14} />
                                  <span className="min-w-0">
                                    <span className="block text-[16px] max-sm:text-[13px]">{subject.title}</span>
                                    {count ? (
                                      <button
                                        type="button"
                                        aria-expanded={shown}
                                        onClick={() => setOpenDemo(shown ? null : id)}
                                        className="mt-[2px] inline-flex cursor-pointer items-center gap-[6px] whitespace-nowrap rounded-full bg-[#eaf1ff] px-[10px] py-[2px] text-[12.5px] font-medium text-[#1a6bf2] transition hover:bg-[#dce8ff] max-sm:text-[11.5px]"
                                      >
                                        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M2 1.2v7.6L8.6 5z" fill="currentColor" /></svg>
                                        {plural(count, 'free demo')}
                                        <img src={`${P}/chevron-${shown ? 'up' : 'down'}.svg`} width={9} height={5} alt="" aria-hidden />
                                      </button>
                                    ) : null}
                                  </span>
                                </span>
                              </th>
                              <td className="text-center">{num(s.lectures)}</td>
                              <td className="text-center">{hm(s.minutes)}</td>
                              <td className="pr-[27px] text-right max-sm:pr-[16px]">{num(s.exercises)}</td>
                            </tr>
                            {shown ? (
                              <tr className="border-t border-[#f0f2f7] bg-[#fafcff]">
                                <td colSpan={4} className="py-[10px] pl-[84px] pr-[27px] max-sm:pl-[16px] max-sm:pr-[16px]">
                                  {demos.map((u, k) => (
                                    <details key={u.unit} open={k === 0} className="group border-b border-[#eef1f7] last:border-0">
                                      <summary className="flex cursor-pointer list-none items-center gap-[10px] py-[10px] text-[14px] font-semibold text-[#0b1230] max-sm:text-[13px] [&::-webkit-details-marker]:hidden">
                                        <img src={`${P}/chevron-down.svg`} width={10} height={5} alt="" aria-hidden className="shrink-0 transition group-open:rotate-180" />
                                        <span className="min-w-0 flex-1">{u.unit}</span>
                                        <span className="shrink-0 text-[12.5px] font-normal text-[#6b7690]">{plural(u.topics.length, 'demo')}</span>
                                      </summary>
                                      <ul className="m-0 list-none pb-[8px] pl-[20px] max-sm:pl-[12px]">
                                        {u.topics.map((t) => (
                                          <li key={t.id}>
                                            <Link to={watchHref(t.lesson!)} className="flex items-center gap-[12px] rounded-[10px] px-[10px] py-[8px] text-[14px] text-[#0b1230] transition hover:bg-[#eef3ff] max-sm:text-[13px]">
                                              <span className="flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full bg-[#1a6bf2] text-white">
                                                <svg width="10" height="11" viewBox="0 0 10 10" aria-hidden><path d="M2.5 1.2v7.6L8.6 5z" fill="currentColor" /></svg>
                                              </span>
                                              <span className="shrink-0 font-mono text-[12.5px] text-[#6b7690]">{t.id}</span>
                                              <span className="min-w-0 flex-1">{t.title}</span>
                                              <span className="shrink-0 text-[12.5px] font-medium text-[#1a6bf2] max-sm:hidden">Watch free</span>
                                            </Link>
                                          </li>
                                        ))}
                                      </ul>
                                    </details>
                                  ))}
                                </td>
                              </tr>
                            ) : null}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                ) : null}
              </div>
            );
          }) : (
            <p className="m-0 border-t border-[#edf0f6] px-[27px] py-[22px] text-[14px] text-[#6b7690]">Subjects are being prepared.</p>
          )}
        </div>
      </section>

      <section className="mx-auto mt-[36px] min-h-[528px] w-[min(1128px,100%-32px)] pt-[53px] max-sm:mt-[24px] max-sm:min-h-[565px] max-sm:w-full max-sm:bg-white max-sm:px-[17px] max-sm:pb-[35px] max-sm:pt-[20px]">
        <div>
          <h2 className="m-0 font-clash text-[35.3px] font-medium leading-[55px] max-sm:text-center max-sm:text-[20px] max-sm:leading-[28.9px]">Course Overview</h2>
          <p className="mb-0 mt-[11px] text-[15.8px] font-medium leading-[24px] text-[#5a6485] max-sm:mx-auto max-sm:mt-[5.6px] max-sm:max-w-[287px] max-sm:text-center max-sm:text-[8.384px] max-sm:leading-[11.64px] max-sm:tracking-[-0.14px] max-sm:text-[#6d7797]">Get the complete preparation package for {program.name}.</p>
        </div>
        <div className="mt-[30px] grid grid-cols-[547px_minmax(0,1fr)] gap-[18px] max-lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] max-sm:mt-[13px] max-sm:grid-cols-1 max-sm:gap-[29px]">
          <div className="min-h-[296px] rounded-[18px] bg-gradient-to-r from-[#f5f6ff] to-[#f8fbfa] px-[32px] py-[29px] max-sm:min-h-[184px] max-sm:rounded-[11.5px] max-sm:px-[19.7px] max-sm:pb-[10.4px] max-sm:pt-[18.1px]">
            <h3 className="m-0 mt-[12px] font-clash text-[24.7px] leading-[30px] max-sm:mt-[7.1px] max-sm:text-[15.355px] max-sm:leading-[18.1px]">NanoSyllabus</h3>
            <div className="mt-[18px] h-px w-[333px] bg-[#eef0fa] max-sm:mt-[11.5px] max-sm:h-[0.55px] max-sm:w-[207px]" />
            <dl className="mt-[20px] grid grid-cols-[176px_minmax(0,1fr)] gap-y-[22px] text-[15.8px] font-medium leading-[23.8px] max-sm:mt-[12.6px] max-sm:grid-cols-[120px_minmax(0,1fr)] max-sm:gap-y-[13.7px] max-sm:text-[9.871px] max-sm:leading-[13.16px] max-sm:tracking-[-0.22px]">
              <dt className="text-[#5a6485]">Course Fee</dt>
              <dd>NPR {PRICE_PER_SUBJECT.toLocaleString('en-IN')}/subject</dd>
              <dt className="text-[#5a6485]">Course Validity</dt>
              <dd>6 month</dd>
              <dt className="text-[#5a6485]">Who Should Join?</dt>
              <dd>{title} Students</dd>
            </dl>
          </div>
          <div className="grid grid-cols-2 gap-[16px] max-sm:mr-[8px] max-sm:grid-cols-1 max-sm:gap-[9.5px]">
            {LEARNING_FEATURES.map((feature) => (
              <article key={feature.title} className="min-h-[146px] rounded-[18px] border border-[#edf0fa] px-[25px] py-[19px] max-sm:grid max-sm:h-auto max-sm:min-h-[52px] max-sm:grid-cols-[25px_minmax(0,1fr)] max-sm:content-start max-sm:gap-x-[10px] max-sm:rounded-[11.1px] max-sm:border-[0.794px] max-sm:pb-[5.3px] max-sm:pl-[14.8px] max-sm:pr-[12.7px] max-sm:pt-[11.1px]">
                <img src={feature.icon} width={28} height={27} alt="" aria-hidden className="max-sm:row-span-2 max-sm:h-[24px] max-sm:w-[25px]" />
                <h3 className="mt-[9px] text-[14px] font-semibold leading-[20px] max-sm:mt-0 max-sm:text-[12px] max-sm:leading-[11.64px] max-sm:tracking-[-0.21px]">{feature.title}</h3>
                <p className="mb-0 mt-[6px] text-[12px] leading-[18px] text-[#5a6485] max-sm:mt-[5px] max-sm:text-[10px] max-sm:leading-[11.64px] max-sm:tracking-[-0.16px] max-sm:text-[#6d7797]">{feature.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto mt-[17px] grid w-[min(1128px,100%-32px)] grid-cols-2 gap-[77px] rounded-[23px] border border-[#e1e8f0] bg-white p-[46px] shadow-[0_11px_27px_-10px_rgba(16,24,40,0.05)] max-sm:mt-0 max-sm:w-full max-sm:grid-cols-1 max-sm:gap-[61.2px] max-sm:rounded-none max-sm:border-[0.765px] max-sm:p-[36.7px] max-sm:shadow-[0_9.18px_21.4px_-7.65px_rgba(0,0,0,0.05)]">
        <div>
          <h2 className="text-[14px] font-bold leading-5 tracking-[0.04em] text-[#3049ed] max-sm:text-center max-sm:text-[14px] max-sm:leading-[16.8px] max-sm:tracking-[1.07px]">CONTACTS</h2>
          <ul className="mt-[23px] space-y-[24px] text-[18px] leading-7 text-[#1c1e1a] max-sm:mt-[18.36px] max-sm:space-y-[18.36px] max-sm:text-[12px] max-sm:leading-[21.4px]">
            <li className="flex items-center gap-[15px] max-sm:items-start max-sm:gap-[12.2px]"><img src="/app/course-detail-phone.svg" width={19} height={19} alt="" aria-hidden className="shrink-0 max-sm:mt-[3px] max-sm:h-[15.3px] max-sm:w-[15.3px]" /><a href={`tel:+977${PHONE}`} aria-label={`Call ${PHONE_INTL}`}>{PHONE}</a></li>
            <li className="flex items-center gap-[15px] max-sm:items-start max-sm:gap-[12.2px]"><img src="/app/course-detail-mail.svg" width={19} height={19} alt="" aria-hidden className="shrink-0 max-sm:mt-[3px] max-sm:h-[15.3px] max-sm:w-[15.3px]" /><a href="mailto:nanosyllabus@gmail.com">nanosyllabus@gmail.com</a></li>
            <li className="flex items-center gap-[15px] max-sm:items-start max-sm:gap-[12.2px]"><img src="/app/course-detail-map-pin.svg" width={19} height={19} alt="" aria-hidden className="shrink-0 max-sm:mt-[3px] max-sm:h-[15.3px] max-sm:w-[15.3px]" />Kathmandu, Nepal</li>
          </ul>
        </div>
        <div>
          <h2 className="text-[14px] font-bold leading-5 tracking-[0.04em] text-[#3049ed] max-sm:text-center max-sm:text-[14px] max-sm:leading-[16.8px] max-sm:tracking-[1.07px]">PAYMENT DETAILS</h2>
          <ul className="mt-[23px] space-y-[24px] text-[18px] leading-7 text-[#1c1e1a] max-sm:mt-[18.36px] max-sm:space-y-[18.36px] max-sm:text-[12px] max-sm:leading-[21.4px]">
            <li className="flex items-start gap-[15px] max-sm:gap-[12.2px]"><img src="/app/course-detail-shield-check.svg" width={19} height={19} alt="" aria-hidden className="mt-1 shrink-0 max-sm:mt-[3px] max-sm:h-[15.3px] max-sm:w-[15.3px]" />Pay securely with eSewa or Khalti; verified instantly</li>
            <li className="flex items-center gap-[15px] max-sm:items-start max-sm:gap-[12.2px]"><img src="/app/course-detail-wallet.svg" width={19} height={19} alt="" aria-hidden className="shrink-0 max-sm:mt-[3px] max-sm:h-[15.3px] max-sm:w-[15.3px]" />Fonepay also accepted</li>
            <li className="flex items-center gap-[15px] max-sm:items-start max-sm:gap-[12.2px]"><img src="/app/course-detail-info.svg" width={19} height={19} alt="" aria-hidden className="shrink-0 max-sm:mt-[3px] max-sm:h-[15.3px] max-sm:w-[15.3px]" />Once paid, non-refundable</li>
          </ul>
        </div>
      </section>

      <footer className="mx-auto mt-[97px] flex w-[min(1149px,100%-32px)] flex-wrap items-center justify-between gap-4 border-t border-[#e5e8df] pb-[32px] pt-[33px] max-sm:mt-0 max-sm:w-full max-sm:flex-nowrap max-sm:border-t-[0.741px] max-sm:pb-[15px] max-sm:pl-[24px] max-sm:pr-[22px] max-sm:pt-[23.7px]">
        <Link to="/" className="flex items-center">
          <img src="/app/course-detail-footer-logo.svg" width={138} height={22} alt="Nano Syllabus" className="h-[22px] w-[138px] max-sm:h-[16.5px] max-sm:w-[103.7px]" />
        </Link>
        <p className="mb-0 text-[12px] text-[#5b5e55] max-sm:hidden">Small challenges. Shared ambition.</p>
        <div className="flex items-center gap-[15px] max-sm:gap-[9.9px]" aria-label="Social media">
          <a href={WHATSAPP_URL} target="_blank" rel="noopener" aria-label="WhatsApp" className="flex h-[22px] w-[22px] items-center justify-center max-sm:h-[13.6px] max-sm:w-[13.6px]">
            <span className="h-[20px] w-[20px] [mask-image:url('/app/course-detail-social-whatsapp-mask.svg')] [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain] max-sm:h-[13.6px] max-sm:w-[13.6px]">
              <img src="/app/course-detail-social-whatsapp.svg" alt="" aria-hidden className="h-full w-full" />
            </span>
          </a>
          <img src="/app/course-detail-social-facebook.svg" width={24} height={24} alt="" aria-hidden className="max-sm:h-[14.85px] max-sm:w-[14.85px]" />
          <img src="/app/course-detail-social-instagram.svg" width={20} height={20} alt="" aria-hidden className="max-sm:h-[12.4px] max-sm:w-[12.4px]" />
          <img src="/app/course-detail-social-tiktok.svg" width={22} height={22} alt="" aria-hidden className="max-sm:h-[13.6px] max-sm:w-[13.6px]" />
          <img src="/app/course-detail-social-linkedin.svg" width={22} height={22} alt="" aria-hidden className="max-sm:h-[13.6px] max-sm:w-[13.6px]" />
        </div>
      </footer>
    </main>
  );
}
