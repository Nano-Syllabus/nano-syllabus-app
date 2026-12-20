import { useCallback, useEffect, useRef, useState } from 'react';
import { lessonOrigin } from '../lib/lessonOrigin';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ErrorBox, NotFound } from '../components/bits';
import { prefetchLesson } from '../content/host';
import { APP_LOADERS, LessonBody } from '../content/LessonBody';
import { api, prefetch, refreshLater, setCached, useQueries, useQuery } from '../lib/api';
import { useAuth } from '../lib/auth';
import { duration } from '../lib/format';
import { finishedVideo, isModel, LECTURE, prepLessons } from '../lib/parts';
import { QuestionPlaylist } from './QuestionPlaylist';
import { SITE, useSeo } from '../lib/seo';
import type { CourseDetail, Lesson, SubjectDetail } from '../lib/types';
import { Bolt, Sparkles, usePoints } from '../ui/TopNav';

type LessonLoadingHint = { lessonTitle: string; topic?: string; durationSeconds: number };

function isLessonLoadingHint(value: unknown): value is LessonLoadingHint {
  return (
    typeof value === 'object' &&
    value !== null &&
    'lessonTitle' in value &&
    typeof value.lessonTitle === 'string' &&
    'durationSeconds' in value &&
    typeof value.durationSeconds === 'number' &&
    (!('topic' in value) || value.topic === undefined || typeof value.topic === 'string')
  );
}

function LessonLoadingScreen({ title, topic, durationSeconds }: { title?: string; topic?: string; durationSeconds?: number }) {
  const unit = topic?.match(/^(\d+)/)?.[1];
  const minutes = durationSeconds ? Math.max(1, Math.round(durationSeconds / 60)) : null;
  const details = [unit ? `Unit ${unit}` : null, topic, minutes ? `~${minutes} min` : null].filter(Boolean).join(' · ');

  return (
    <div role="status" aria-live="polite" className="fixed inset-0 z-[100] flex flex-col bg-[#f7f7f7] px-9 pb-[34px] pt-[62px] max-sm:px-3 max-sm:py-3">
      <div className="flex flex-1 items-center justify-center rounded-[24px] border border-[#e6e6e6] bg-white shadow-[0_6px_24px_rgba(0,0,0,0.04)]">
        <div className="flex flex-col items-center px-5 text-center">
          <div className="flex items-center justify-center gap-9 max-sm:gap-6">
            {topic ? (
              <span className="flex h-[56px] w-[56px] items-center justify-center rounded-full border border-[#d9e0ff] bg-[#f5f7ff] text-[18px] font-semibold text-[#456dff] max-sm:h-12 max-sm:w-12 max-sm:text-base">
                {topic}
              </span>
            ) : null}
            <img src="/landing/mascot.png" width={76} height={76} alt="" className="h-[112px] w-[112px] object-contain max-sm:h-[88px] max-sm:w-[88px]" />
          </div>
          {details ? <p className="mt-7 text-sm font-medium text-[#686868]">{details}</p> : null}
          <h1 className="mt-2 text-[22px] font-semibold leading-7 text-[#171717] max-sm:text-lg">{title || 'Getting your lesson ready'}</h1>
        </div>
      </div>
    </div>
  );
}

export default function Watch() {
  const { id = '' } = useParams();
  const routeLocation = useLocation();
  const navigate = useNavigate();
  const picked = new URLSearchParams(routeLocation.search).get('part') ?? undefined;
  const prep = new URLSearchParams(routeLocation.search).has('prep'); // Last Minute Prep: the whole subject's model questions
  // Signed out: only demo (preview) lessons play; everything else asks to sign up, and no progress is saved.
  const { user } = useAuth();
  const guest = !user;
  const signup = (to: string) => `/signup?next=${encodeURIComponent(to)}`;
  const watchTo = (lid: number, open = true) => (!guest ? `/app/watch/${lid}` : open ? `/preview/${lid}` : signup(`/app/watch/${lid}`));
  const hint = isLessonLoadingHint(routeLocation.state) ? routeLocation.state : null;
  const [videoReadyId, setVideoReadyId] = useState<number | null>(null);
  const [videoErrorId, setVideoErrorId] = useState<number | null>(null);
  const key = `lesson:${id}`;
  const { data: l, error } = useQuery<Lesson>(key, `/api/lessons/${encodeURIComponent(id)}`);
  // Opened without saying which video (a free preview, the demo): the Concept Video, with the topic's videos beside it,
  // not the player's own old list (2026-12-20, user: "show right videos in playlist").
  const part = picked ?? (l?.parts?.some((p) => isModel(p)) && l.parts.some((p) => !isModel(p)) ? LECTURE : undefined);
  const subjectKey = l ? `subject:${l.course.slug}/${l.subject.slug}` : null;
  const { data: subject } = useQuery<SubjectDetail>(
    subjectKey,
    l ? `/api/courses/${encodeURIComponent(l.course.slug)}/subjects/${encodeURIComponent(l.subject.slug)}` : '',
  );
  // The same keys as the course page, so nothing is fetched again when it was opened from there.
  const prepSlug = prep ? l?.course.slug : undefined;
  const { data: course } = useQuery<CourseDetail>(prepSlug ? `course:${prepSlug}` : null, prepSlug ? `/api/courses/${encodeURIComponent(prepSlug)}` : '');
  const units = useQueries<SubjectDetail>(
    (prepSlug && course ? course.subjects : []).filter((s) => s.lessonCount > 0).map((s) => [`subject:${prepSlug}/${s.slug}`, `/api/courses/${encodeURIComponent(prepSlug!)}/subjects/${encodeURIComponent(s.slug)}`]),
  );
  const prepList = prep && course && units.every(Boolean) ? prepLessons(course, units as SubjectDetail[]) : null;
  useSeo({ title: `${l?.title ?? 'Lesson'} · ${SITE}`, noindex: true });

  // Warm the next lesson (its data and its code) so "Next" opens instantly.
  useEffect(() => {
    if (!l?.nextId) return;
    void prefetch<Lesson>(`lesson:${l.nextId}`, `/api/lessons/${l.nextId}`).then((next) => next && !next.locked && prefetchLesson(next));
  }, [l?.nextId]);

  const lastSaved = useRef(0);
  const save = useCallback(
    (position: number, completed: boolean) => {
      if (!l || l.locked || guest) return;
      const pos = Math.floor(position);
      if (!completed && Math.abs(pos - lastSaved.current) < 10) return; // at most every 10s of watching
      lastSaved.current = pos;
      void api(`/api/lessons/${l.id}/progress`, { method: 'PUT', body: { positionSeconds: pos, completed } })
        .then(() => {
          // Patch what we already show instead of refetching it.
          setCached<Lesson>(key, (prev) => (prev ? { ...prev, positionSeconds: pos, completed: prev.completed || completed } : prev!));
          if (subjectKey) {
            setCached<SubjectDetail>(subjectKey, (prev) =>
              prev ? { ...prev, lessons: prev.lessons.map((x) => (x.id === l.id ? { ...x, positionSeconds: pos, completed: x.completed || completed } : x)) } : prev!,
            );
          }
          refreshLater('home', `course:${l.course.slug}`); // keep painting it; revalidate when it is opened
        })
        .catch(() => {});
    },
    [l, key, subjectKey, guest],
  );

  // One video opened alone: its end completes the topic only when the topic's other videos were watched too.
  const solo = !!part && !!l?.parts?.length;
  const saveSolo = useCallback(
    (position: number, completed: boolean) => save(position, completed && !!user && !!l?.parts && !!part && finishedVideo(user.id, l.id, l.parts, part)),
    [save, user, l, part],
  );

  if (error?.status === 404) return <NotFound />;
  if (error) return <main className="wrap page"><ErrorBox message={error.message} retry={() => window.location.reload()} /></main>;
  if (!l) return APP_LOADERS ? <LessonLoadingScreen title={hint?.lessonTitle} topic={hint?.topic} durationSeconds={hint?.durationSeconds} /> : null;

  const lessons = subject?.lessons ?? [];
  const index = lessons.findIndex((x) => x.id === l.id);
  const back = lessonOrigin() ?? (guest ? `/courses/${l.course.slug}` : `/app/courses/${l.course.slug}`);

  // The Concept Video has the topic's own list beside it: itself and its model questions (2026-12-20, user: "i want it
  // back"). `list=topic` keeps that list while going through it.
  // A model question plays in the page with the unit's model questions beside it, like a video site's playlist.
  if (solo && !l.locked && (part === LECTURE || l.parts?.some((p) => p.id === part))) {
    const topic = !l.parts!.some((p) => p.id === part && isModel(p)) || new URLSearchParams(routeLocation.search).get('list') === 'topic';
    const q = (p: string) => `?part=${encodeURIComponent(p)}${p === LECTURE ? '' : topic ? '&list=topic' : prep ? '&prep=1' : ''}`;
    return <QuestionPlaylist l={l} part={part!} lessons={topic ? lessons.filter((x) => x.id === l.id) : prepList ?? subject?.lessons ?? []} prep={prep && !topic} topicOnly={topic} owned={!!subject?.owned} unit={l.subject.title} back={back} userId={user?.id} onSave={saveSolo}
      to={(lid, p, open) => (open ? `${watchTo(lid)}${q(p)}` : guest ? signup(`/app/watch/${lid}${q(p)}`) : `/app/premium/${l.course.slug}`)} />;
  }

  const kindLabel = (k: string) => (k === 'interactive' ? 'Interactive' : k === 'article' ? 'Reading' : 'Video');

  // The Figma lesson player (frame 160:4400): a slim top bar with close,
  // breadcrumb, a segment per lesson, points; the lesson in a bordered panel;
  // the subject's lessons as cards on the right.
  return (
    <div className="min-h-[calc(100dvh/var(--z,1))] bg-white text-[#16171b] dark:bg-[#121214] dark:text-white">
      <header className="flex h-[60px] items-center gap-3 px-[6px] pr-4">
        <Link to={back} aria-label="Close lesson" className="flex h-[48px] w-[37px] shrink-0 items-center justify-center rounded-lg bg-[#f2f3f5] text-[#3a3a3a] transition hover:bg-[#e8e9ec] dark:bg-white/10 dark:text-white">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden><path d="M2 2l12 12M14 2 2 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        </Link>
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-sm font-semibold">
          <Link to={guest ? `/courses/${l.course.slug}` : '/app/topics'} className="max-w-[110px] truncate text-[#2a2a2a] dark:text-[#d0d0d6] max-md:hidden">{l.course.title}</Link>
          <span className="text-[#888] max-md:hidden">›</span>
          <Link to={back} className="max-w-[110px] truncate text-[#2a2a2a] dark:text-[#d0d0d6] max-sm:hidden">{l.subject.title}</Link>
          <span className="text-[#888] max-sm:hidden">›</span>
          <span className="truncate text-[#1c8a4a] dark:text-[#4ade80]">{l.title}</span>
        </nav>
        <div className="ml-3 flex min-w-[80px] flex-1 items-center gap-[6px] max-sm:hidden" aria-label={index >= 0 ? `Lesson ${index + 1} of ${lessons.length}` : undefined}>
          {lessons.map((x) => (
            <span key={x.id} className="relative h-[9px] max-w-[226px] flex-1 overflow-hidden rounded-full bg-[#eef0f2] dark:bg-white/10">
              <span
                className="absolute inset-y-0 left-0 rounded-full bg-[#1c8a4a] dark:bg-[#4ade80]"
                style={{ width: x.completed ? '100%' : x.id === l.id ? `${x.durationSeconds ? Math.max(4, Math.min(100, (100 * x.positionSeconds) / x.durationSeconds)) : 4}%` : '0%' }}
              />
            </span>
          ))}
        </div>
        <span className="ml-auto shrink-0">{guest ? <Link to={signup(`/app/watch/${l.id}`)} className="rounded-full bg-[#0657b8] px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110">Sign up free</Link> : <WatchStats />}</span>
      </header>
      <div className="grid gap-5 px-[14px] pb-10 pt-[24px] lg:grid-cols-[minmax(0,1fr)_304px]">
        <div className="min-w-0">
          <div className="overflow-hidden rounded-[4px] border border-[#dfe1e4] bg-white dark:border-white/10 dark:bg-[#17171a]">
            {l.locked ? (
              <div className="flex aspect-video flex-col items-center justify-center gap-3 p-6 text-center">
                <h2 className="text-xl font-semibold">This lesson is part of {l.course.title}</h2>
                <p className="text-sm text-[#69738e]">Unlock the course once to open every lesson.</p>
                <Link className="mt-2 rounded-full bg-[#456dff] px-6 py-3 text-sm font-semibold text-white shadow-[0_3px_0_#2e4ec3]" to={guest ? signup(`/app/watch/${l.id}`) : `/app/premium/${l.course.slug}`}>{guest ? 'Sign up to watch' : 'Unlock the course'}</Link>
              </div>
            ) : (
              <LessonBody
                lesson={part ? { ...l, solo, ...(part === LECTURE ? {} : { part, partTitle: l.parts?.find((x) => x.id === part)?.title }) } : l}
                onSave={solo ? saveSolo : save}
                onEnded={() => l.nextId && !guest && navigate(`/app/watch/${l.nextId}`)}
                onExit={() => navigate(back)}
                onVideoReady={() => setVideoReadyId(l.id)}
                onVideoError={() => setVideoErrorId(l.id)}
                onVideoRetry={() => {
                  setVideoReadyId(null);
                  setVideoErrorId(null);
                }}
                loader={APP_LOADERS && <LessonLoadingScreen title={l.title} topic={l.topic} durationSeconds={l.durationSeconds} />}
              />
            )}
          </div>
          <h1 className="sr-only">{l.title}</h1>
          {/* Key points + Next lecture (Figma 412:615 / 412:637), as in the topic player. */}
          <section aria-label="Key points" className="mt-3 flex min-h-[157px] items-end justify-between gap-6 rounded-[10px] bg-[#f8f8f6] pb-[19px] pl-[14px] pr-[15px] pt-[17px] shadow-[1px_-2px_4px_rgba(20,98,184,0.1),-1px_4px_4px_rgba(20,98,184,0.1)] dark:bg-white/[0.04] dark:shadow-none max-sm:min-h-0 max-sm:flex-col max-sm:items-stretch">
            <KeyPoints points={l.keyPoints ?? []} />
            {l.nextId ? (
              <Link to={watchTo(l.nextId, !!lessons.find((x) => x.id === l.nextId)?.isPreview)} className="flex h-[52px] w-[211px] shrink-0 items-center justify-center gap-[10.585px] rounded-[18px] bg-[#0657b8] text-base font-semibold text-white shadow-[0_10.585px_19.541px_rgba(56,94,255,0.19)] transition hover:brightness-110 max-sm:w-full">
                Next lecture
                <svg width="16.284" height="16.284" viewBox="0 0 18.6129 18.2842" fill="none" aria-hidden><path d="M1 9.14209H16.2664M10.1598 1.00001L17.2842 9.14209L10.1598 17.2842" strokeWidth="2" strokeLinecap="round" stroke="white" /></svg>
              </Link>
            ) : null}
          </section>
        </div>
        <aside className="min-w-0">
          <h2 className="text-[15px] font-semibold leading-[26px]">{l.subject.title}</h2>
          {subject ? (
            <ol className="mt-[10px] space-y-[13px]">
              {lessons.map((x, i) => {
                const open = subject.owned || x.isPreview;
                const current = x.id === l.id;
                const card = (
                  <span className={'flex gap-[11px] rounded-[10px] p-[6px] transition ' + (current ? 'border-l-[3px] border-[#2563eb] bg-[#f3f4f6] dark:bg-white/[0.06]' : 'hover:bg-[#f7f7f8] dark:hover:bg-white/[0.04]')}>
                    <span className="relative flex h-[68px] w-[122px] shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-[#e5e7eb] bg-[#9aa3b2] dark:border-white/10">
                      {x.kind === 'video' && l.posterUrl && current ? <img src={l.posterUrl} alt="" className="absolute inset-0 h-full w-full object-cover" /> : null}
                      <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden className="relative"><path d="M0 0v18l16-9z" fill="#fff" /></svg>
                      {x.durationSeconds ? <span className="absolute bottom-[4px] right-[4px] rounded-[4px] bg-[#1f2937] px-[5px] text-[11px] font-semibold leading-[18px] text-white">{duration(x.durationSeconds)}</span> : null}
                      {!open ? <span className="absolute left-1 top-1 text-xs" aria-label="Locked">🔒</span> : null}
                    </span>
                    <span className="min-w-0 pt-[5px]">
                      <span className="block text-xs font-semibold text-[#4b5563] dark:text-[#a6a6af]">{i + 1}/{lessons.length}</span>
                      <span className="mt-[3px] block text-sm font-semibold leading-5">{x.title}</span>
                      <span className="mt-[3px] block text-xs leading-5 text-[#6b7280]">{kindLabel(x.kind)} · {current ? 'Now playing' : x.completed ? 'Done' : open ? 'Click to watch' : 'Locked'}</span>
                    </span>
                  </span>
                );
                return (
                  <li key={x.id}>
                    {!current && (open || guest) ? <Link to={watchTo(x.id, x.isPreview)} className="block">{card}</Link> : <div aria-current={current ? 'true' : undefined}>{card}</div>}
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="mt-3 h-[240px] animate-pulse rounded-lg bg-[#f2f3f5] dark:bg-white/5" />
          )}
        </aside>
      </div>
      {APP_LOADERS && !l.locked && l.kind === 'video' && videoReadyId !== l.id && videoErrorId !== l.id ? (
        <LessonLoadingScreen title={l.title} topic={l.topic} durationSeconds={l.durationSeconds} />
      ) : null}
    </div>
  );
}

/** Key points under the lesson; until lessons carry them the panel keeps its place. */
function KeyPoints({ points }: { points: { at: number | string; text: string }[] }) {
  const at = (v: number | string) => (typeof v === 'number' ? `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}` : v);
  return (
    <div className="min-w-0 self-start">
      <h2 className="flex items-center gap-[6px] text-lg font-semibold text-black dark:text-white">
        <svg width="33" height="33" viewBox="0 0 33 33" fill="none" aria-hidden><path d="M13.2866 23.375H19.712M16.5 4.125V5.5M25.2505 7.7495L24.2784 8.72162M28.875 16.5H27.5M5.5 16.5H4.125M8.72162 8.72162L7.7495 7.7495M11.638 21.362C10.6767 20.4004 10.0221 19.1754 9.75697 17.8419C9.49184 16.5083 9.6281 15.1261 10.1485 13.8699C10.6689 12.6138 11.5501 11.5402 12.6806 10.7848C13.8112 10.0294 15.1403 9.62628 16.5 9.62628C17.8597 9.62628 19.1888 10.0294 20.3194 10.7848C21.4499 11.5402 22.3311 12.6138 22.8515 13.8699C23.3719 15.1261 23.5082 16.5083 23.243 17.8419C22.9779 19.1754 22.3233 20.4004 21.362 21.362L20.6085 22.1141C20.1775 22.5448 19.8356 23.0563 19.6025 23.6192C19.3694 24.1822 19.2496 24.7856 19.25 25.3949V26.125C19.25 26.8543 18.9603 27.5538 18.4445 28.0695C17.9288 28.5853 17.2293 28.875 16.5 28.875C15.7707 28.875 15.0712 28.5853 14.5555 28.0695C14.0397 27.5538 13.75 26.8543 13.75 26.125V25.3949C13.75 24.1642 13.2605 22.9831 12.3915 22.1141L11.638 21.362Z" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" stroke="#1764BA" /></svg>
        Key Points
      </h2>
      {points.length ? (
        <ol className="mt-[11px] flex flex-col gap-2">
          {points.map((p, k) => (
            <li key={k} className="flex items-start gap-[10px]">
              <span className={'h-[21.43px] w-[40.47px] shrink-0 rounded-[7.14px] pl-[7px] pt-[3px] text-xs font-medium ' + (k === 0 ? 'bg-[#e2eefd] text-[#2046ed]' : 'bg-[#f1efe8] text-[#66666e]')}>{at(p.at)}</span>
              <span className="text-base font-medium text-[#686868] dark:text-[#b8b8b8]">{p.text}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-[11px] text-base font-medium text-[#9a9a96]">Key points for this lesson are on the way.</p>
      )}
    </div>
  );
}

function WatchStats() {
  const { points } = usePoints();
  return (
    <span className="flex items-center gap-[7px] text-[17px] font-semibold text-[#6b7280] dark:text-[#a6a6af]">
      {points}
      <Sparkles className="h-[18px] w-[18px] text-[#22c55e]" />
      <Bolt className="text-[#fbbf24]" />
    </span>
  );
}

