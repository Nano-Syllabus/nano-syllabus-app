// /app/courses/:slug, a whole course as the Figma subject path (160:4045,
// dark 160:4402): the subject card on the left; on the right every unit as a
// "Unit N" header with its topics as a video playlist (CoursePlaylist.tsx; was the winding path), the next lesson marked
// by the mascot, and the floating search over topics and video segments. Units without lessons say so.
import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ErrorBox, NotFound } from '../components/bits';
import { useQueries, useQuery } from '../lib/api';
import { useAuth } from '../lib/auth';
import { SITE, useSeo } from '../lib/seo';
import type { CourseDetail, LessonSummary, SubjectDetail } from '../lib/types';
import { isModel, prepLessons, seenVideos } from '../lib/parts';
import { SegmentSearch } from '../components/SegmentSearch';
import { SubjectCard } from './Subject';
import { UnitHeading, SoonGroup, TopicGroup } from './CoursePlaylist';
import { subjectIcon } from './Topics';
import { courseSubject, usePrograms } from '../data/curriculum';

const unitTitle = (t: string) => t.replace(/^Unit \d+\s*·\s*/, '');

/** "Ohm's law, air gaps, B-H curve." → ["Ohm's law", "Air gaps", "B-H curve"] */
function descTopics(d: string): string[] {
  return d
    .replace(/\.\s*$/, '')
    .replace(/\s+and the model answers.*$/i, '')
    .split(/,\s*/)
    .map((t) => t.trim())
    .filter((t) => t.length > 1 && t.length < 80)
    .map((t) => t[0].toUpperCase() + t.slice(1));
}

export default function CoursePath() {
  const { slug = '' } = useParams();
  return <PlainCoursePath key={slug} />;
}

function PlainCoursePath() {
  const { slug = '' } = useParams();
  const { user } = useAuth();
  const programs = usePrograms();
  const { data: c, error } = useQuery<CourseDetail>(`course:${slug}`, `/api/courses/${encodeURIComponent(slug)}`);
  const withLessons = (c?.subjects ?? []).filter((s) => s.lessonCount > 0);
  const details = useQueries<SubjectDetail>(
    withLessons.map((s) => [`subject:${slug}/${s.slug}`, `/api/courses/${encodeURIComponent(slug)}/subjects/${encodeURIComponent(s.slug)}`]),
  );
  useSeo({ title: `${c?.title ?? 'Course'} · ${SITE}`, noindex: true });
  const ready = Boolean(c) && !details.some((d) => !d);
  // Units without lessons come first in some courses; bring the next lesson
  // into view instead of leaving it below the fold. When it is in the first
  // unit the page stays at the top, with the course card in view (Figma 412:1750).
  useEffect(() => {
    if (!ready) return;
    const el = document.querySelector('[aria-current="step"]');
    if (!el || el.closest('[data-unit]')?.getAttribute('data-unit') === '0') return;
    if (el.getBoundingClientRect().bottom > window.innerHeight - 220) el.scrollIntoView({ block: 'center' });
  }, [ready]);

  if (error?.status === 404) return <NotFound />;
  if (error) return <main className="mx-auto w-[min(1030px,100%-32px)] py-16"><ErrorBox message={error.message} retry={() => location.reload()} /></main>;
  if (!c || details.some((d) => !d)) {
    return (
      <div className="mx-auto grid w-[min(1168px,100%-32px)] gap-8 py-16 md:grid-cols-[290px_1fr]">
        <div className="h-[332px] animate-pulse rounded-[26px] bg-[#f5f6f8] dark:bg-white/5" />
        <div className="h-[72px] animate-pulse rounded-[21px] bg-[#f5f6f8] dark:bg-white/5" />
      </div>
    );
  }

  const lessonsOf = new Map(details.map((d) => [d!.slug, d!.lessons]));
  const all: LessonSummary[] = c.subjects.flatMap((s) => lessonsOf.get(s.slug) ?? []);
  const has = c.owned || user?.role === 'admin' || c.pricePaisa === 0;
  const canOpen = (l: LessonSummary) => has || l.isPreview;
  const total = all.length;
  const done = all.filter((l) => l.completed).length;
  const pct = total ? Math.round((100 * done) / total) : 0;
  const exercises = all.filter((l) => l.hasGame).length; // the Mock up exams
  const current = all.find((l) => !l.completed && canOpen(l)) ?? null;
  const premium = `/app/premium/${slug}`;
  // Last Minute Prep starts at the first model question not watched yet on this device.
  const asked = prepLessons(c, details as SubjectDetail[]).flatMap((l) => (l.parts ?? []).filter(isModel).map((m) => ({ l, part: m.id })));
  const playable = asked.filter((x) => canOpen(x.l));
  const prep = playable.find((x) => !x.l.completed && !(user && seenVideos(user.id, x.l.id).has(x.part))) ?? playable[0];
  // The same icon as this course's tile on Topics: the studio's choice for the programme subject, else the guess from its title.
  const tile = courseSubject(c, programs, user?.program);
  const hero = subjectIcon(tile?.subject.title ?? c.title, tile?.index ?? 0, tile?.subject.icon);

  return (
    <div className="max-sm:min-h-[calc(100dvh-48px)] max-sm:bg-[linear-gradient(96.05deg,#fff_16.48%,#fbfcff_61.8%,#e8e1ff_139.37%)] max-sm:dark:bg-none">
    <div className="mx-auto grid w-[min(1168px,100%-32px)] items-start gap-x-8 gap-y-6 pb-28 pt-5 md:grid-cols-[290px_minmax(0,1fr)] max-sm:gap-y-[15px] max-sm:pb-10 max-sm:pt-[14px]">
      <Link
        to="/app/topics"
        aria-label="Back to topics"
        title="Back to topics"
        className="-mb-2 flex h-10 w-10 items-center justify-center rounded-full border border-[#e4e9f5] bg-white text-[#18251e] shadow-[0_4px_12px_rgba(0,0,0,0.04)] transition hover:-translate-x-0.5 hover:border-[#7b8bff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#456dff] md:col-span-2 max-sm:mb-0 max-sm:h-8 max-sm:w-8 dark:border-white/15 dark:bg-[#1b1b1b] dark:text-[#dae7e0]"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="max-sm:h-4 max-sm:w-4">
          <path d="M19 12H5M11 6l-6 6 6 6" />
        </svg>
      </Link>
      <SubjectCard hero={hero} title={c.title} pct={pct} summary={c.tagline || c.description} total={total} exercises={exercises} exerciseWord="Mock exam" unlock={has ? null : premium}>
        {/* The page's one main action (2026-12-20, user): every model question of the subject, one after another. A
            subject without any keeps Start. */}
        {prep ? (
          <div className="mt-6 max-sm:col-span-2 max-sm:mt-3">
            <Link to={`/app/watch/${prep.l.id}?part=${encodeURIComponent(prep.part)}&prep=1`} aria-label={`Last Minute Prep: all ${asked.length} model questions of ${c.title}`} className="flex h-11 items-center justify-center rounded-full border-[1.5px] border-[#3F51E0] px-4 text-[15px] font-semibold text-[#3F51E0] transition hover:bg-[#F1F2FD] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3F51E0] dark:border-[#8ea4ff] dark:text-[#b4c1ff] dark:hover:bg-white/8"><span aria-hidden className="mr-2">🔥</span>Last Minute Prep</Link>
            <p className="mb-0 mt-2.5 text-center text-[12.5px] text-[#5B5F6B] dark:text-[#a3a3a3] max-sm:mb-1">{asked.length === 1 ? '1 model question' : `All ${asked.length} model questions, one by one`}</p>
          </div>
        ) : current ? (
          <div className="mt-6 max-sm:col-span-2 max-sm:mt-2">
            <p className="mb-2 truncate text-[12.5px] text-[#5B5F6B] dark:text-[#a3a3a3] max-sm:hidden">Up next: <span className="font-medium text-[#111318] dark:text-white">{current.topic ? `${current.topic} ` : ''}{current.title}</span></p>
            <Link to={`/app/watch/${current.id}`} aria-label={`${done ? 'Continue' : 'Start'} with ${current.title}`} className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#3F51E0] px-4 text-sm font-semibold text-white shadow-[0_4px_0_#2c3bb0] transition hover:brightness-105 max-sm:h-10">
              <svg aria-hidden width="10" height="10" viewBox="0 0 10 10" fill="currentColor"><path d="M2 1v8l7-4z" /></svg>
              <span className="truncate">{done ? 'Continue' : 'Start'}<span className="sm:hidden"> · {current.topic ?? current.title}</span></span>
            </Link>
          </div>
        ) : null}
      </SubjectCard>

      {/* The playlist (2026-12-17, user's design "Topic list as a video playlist"). */}
      <section className="@container relative min-w-0">
        {total ? <SegmentSearch lessons={all} current={current} canOpen={canOpen} premium={premium} /> : null}
        {c.subjects.map((s, ui) => {
          const lessons = lessonsOf.get(s.slug) ?? [];
          // Every syllabus topic is a stop: its lesson(s), or a greyed "Coming soon"
          // stop. Lessons that name no topic follow in their own order.
          const stops: ({ lesson: LessonSummary } | { soon: string; key: string })[] = [];
          for (const t of s.topics ?? []) {
            const of = lessons.filter((l) => l.topic === t.id);
            if (of.length) of.forEach((l) => stops.push({ lesson: l }));
            else stops.push({ soon: t.title, key: `t-${t.id}` });
          }
          const known = new Set((s.topics ?? []).map((t) => t.id));
          lessons.filter((l) => !l.topic || !known.has(l.topic)).forEach((l) => stops.push({ lesson: l }));
          // No topics or lessons yet: the unit's description lists its syllabus
          // topics, so show those as greyed stops on the path.
          if (!stops.length) descTopics(s.description).forEach((t, k) => stops.push({ soon: t, key: `d-${k}` }));
          return (
            <div key={s.slug} data-unit={ui} className={ui ? 'mt-10' : 'mt-5'}>
              <UnitHeading no={ui + 1} title={unitTitle(s.title)} />
              {stops.length ? (
                stops.map((x, i) =>
                  'lesson' in x ? (
                    <TopicGroup key={x.lesson.id} l={x.lesson} first={i === 0} current={current?.id === x.lesson.id} open={canOpen(x.lesson)} href={canOpen(x.lesson) ? `/app/watch/${x.lesson.id}` : premium} />
                  ) : (
                    <SoonGroup key={x.key} title={x.soon} first={i === 0} />
                  ),
                )
              ) : (
                <p className="mt-4 text-center text-sm text-[#858582] dark:text-[#8a8a8a]">Lessons for this unit are coming soon.</p>
              )}
            </div>
          );
        })}
      </section>
    </div>
    </div>
  );
}
