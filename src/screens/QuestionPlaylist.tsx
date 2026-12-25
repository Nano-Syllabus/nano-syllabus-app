// A model question as a video site plays a playlist (2026-12-20, user: "playlist format for the model questions … like
// the youtube"): the video in the page, and beside it (under it on a phone) every model question of the unit, in order.
// Last Minute Prep (`prep`, the same day) lists the whole subject's questions, unit by unit.
// The Concept Video (`topicOnly`) has its topic's list: itself, then the topic's model questions.
// When one ends the next starts by itself; after the last one the page closes.
import { Fragment, useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LessonBody, type OnSave } from '../content/LessonBody';
import { prefetchLesson } from '../content/host';
import { prefetch } from '../lib/api';
import { VideoLength } from '../components/VideoLength';
import { isModel, LECTURE, questionText, seenVideos, videoSeconds, type PrepLesson } from '../lib/parts';
import type { Lesson, LessonSummary } from '../lib/types';
import { courseSubject, usePrograms } from '../data/curriculum';
import { useAuth } from '../lib/auth';
import { subjectIcon } from './Topics';

type Item = { key: string; lesson: LessonSummary; part: string; title: string; poster?: string; seconds: number; open: boolean; seen: boolean; href: string; unit?: string };
const bare = (t: string) => /^(model (question|answer)|past (paper|question))\s*\d*\s*$/i.test(t.trim());

export function QuestionPlaylist({ l, part, lessons, prep, topicOnly, owned, unit, back, userId, onSave, to }: {
  l: Lesson; part: string; lessons: (LessonSummary | PrepLesson)[]; prep?: boolean; topicOnly?: boolean; owned: boolean; unit: string; back: string; userId?: string | number; onSave: OnSave;
  to: (lesson: number, part: string, open: boolean) => string;
}) {
  const navigate = useNavigate();
  // the Concept Video, from its start or from one of its chapters (the course page's search)
  const lecture = part === LECTURE || !!l.parts?.some((p) => p.id === part && !isModel(p));
  const items = useMemo<Item[]>(() => (prep && lessons.length ? lessons : lessons.length ? [...lessons].sort((a, b) => (a.topic ?? '').localeCompare(b.topic ?? '', undefined, { numeric: true })) : [l]).flatMap((x) => {
    const open = x.id === l.id || owned || x.isPreview;
    const seen = userId != null ? seenVideos(userId, x.id) : new Set<string>();
    const concept: Item[] = topicOnly && x.parts?.some((p) => !isModel(p)) ? [{
      key: `${x.id}:${LECTURE}`, lesson: x, part: LECTURE, title: 'Deep Dive into Concept', poster: x.parts.find((p) => !isModel(p))?.poster, seconds: videoSeconds(x.parts, LECTURE), open, seen: x.completed || seen.has(LECTURE), href: to(x.id, LECTURE, open),
    }] : [];
    return concept.concat((x.parts ?? []).filter(isModel).map((p, i) => ({
      key: `${x.id}:${p.id}`, lesson: x, part: p.id, title: bare(p.title) ? `${x.title}: model question ${i + 1}` : questionText(p.title),
      poster: p.poster, seconds: p.seconds ?? 0, open, seen: x.completed || seen.has(p.id), href: to(x.id, p.id, open), unit: 'unit' in x ? x.unit : undefined,
    })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [lessons, l, owned, userId, part, prep, topicOnly]);
  const at = items.findIndex((x) => x.lesson.id === l.id && x.part === (lecture ? LECTURE : part));
  const now = items[at];
  const next = items.slice(at + 1).find((x) => x.open);
  const prev = items.slice(0, Math.max(0, at)).reverse().find((x) => x.open);

  // The next question's lesson is ready before this one ends.
  const nextLesson = next && next.lesson.id !== l.id ? next.lesson.id : null;
  useEffect(() => {
    if (nextLesson) void prefetch<Lesson>(`lesson:${nextLesson}`, `/api/lessons/${nextLesson}`).then((x) => x && !x.locked && prefetchLesson(x));
  }, [nextLesson]);

  // A row the pointer rests on (or a finger presses): its lesson is asked for before the press ends. Not every row it
  // passes over on the way (2026-12-25): on a long list that was dozens of requests at once.
  const resting = useRef(0);
  useEffect(() => () => clearTimeout(resting.current), []);
  const rest = (x: Item, touch: boolean) => { clearTimeout(resting.current); if (touch) warm(x); else resting.current = window.setTimeout(() => warm(x), 120); };
  const warm = (x: Item) => { if (x.open && x.lesson.id !== l.id) void prefetch<Lesson>(`lesson:${x.lesson.id}`, `/api/lessons/${x.lesson.id}`).then((y) => y && !y.locked && prefetchLesson(y)); };

  // The playing row is in sight inside the list; the page itself never moves for it.
  const list = useRef<HTMLOListElement>(null);
  const placed = useRef(false);
  useEffect(() => {
    const ol = list.current, row = ol?.querySelector<HTMLElement>('[aria-current]');
    if (!ol || !row) return;
    const a = ol.getBoundingClientRect(), b = row.getBoundingClientRect();
    const zoom = ol.offsetHeight ? a.height / ol.offsetHeight : 1;
    // Already in sight (the row just pressed): the list stays where it is. Else it glides there; only the first time it jumps.
    if (placed.current && b.top >= a.top && b.bottom <= a.bottom) return;
    ol.scrollTo({ top: ol.scrollTop + (b.top - a.top) / zoom - 70, behavior: placed.current ? 'smooth' : 'auto' });
    placed.current = true;
  }, [at, items.length]);
  useEffect(() => { window.scrollTo(0, 0); }, [l.id, part]);

  const title = lecture ? l.title : now?.title ?? l.title;
  const asked = (l.parts ?? []).filter(isModel);
  const topic = [l.topic ?? now?.lesson.topic, l.title].filter(Boolean).join(' ');
  // The subject stands where a video site has the channel, with the icon it has on Topics.
  const programs = usePrograms();
  const { user } = useAuth();
  const tile = courseSubject(l.course, programs, user?.program);
  const icon = subjectIcon(tile?.subject.title ?? l.course.title, tile?.index ?? 0, tile?.subject.icon);
  return (
    <div className="min-h-[calc(100dvh/var(--z,1))] bg-bg-primary text-text-primary">
      <header className="flex h-[60px] items-center gap-3 px-6 max-sm:h-[52px] max-sm:px-3">
        <Link to={back} aria-label="Back to the topics" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-text-primary transition hover:bg-bg-secondary">
          <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
        </Link>
        <span className="min-w-0 truncate text-[15px] font-semibold">{l.course.title}</span>
      </header>
      {/* The video is never taller than the window, and the list is as tall as the window lets it be. */}
      <div className="mx-auto grid max-w-[1760px] gap-6 px-6 pb-10 max-lg:gap-4 max-sm:px-0 lg:grid-cols-[minmax(0,1fr)_400px]">
        <main className="min-w-0">
          <div className="mx-auto overflow-hidden rounded-[12px] border border-border bg-white max-sm:rounded-none max-sm:border-x-0" style={{ maxWidth: 'max(320px, calc((100dvh / var(--z, 1) - 250px) * 16 / 9))' }}>
            <LessonBody
              key={lecture ? `${l.id}:lecture` : 'question'}
              lesson={lecture ? { ...l, counted: true, solo: true, dock: true, cover: now?.poster, ...(part === LECTURE ? {} : { part, partTitle: l.parts?.find((x) => x.id === part)?.title }) } : { ...l, counted: true, solo: true, dock: true, cover: now?.poster, part, partTitle: l.parts?.find((x) => x.id === part)?.title, partAt: asked.findIndex((x) => x.id === part), partOf: asked.length }}
              onSave={onSave}
              onExit={(wentBack) => {
                const go = wentBack ? prev : next;
                navigate(go ? go.href : back, { replace: true });
              }}
            />
          </div>
          <div className="max-sm:px-4">
            {/* As on a video site (2026-12-25, user): the video's title, then the subject like its channel. */}
            <h1 className="m-0 mt-3 text-[20px] font-semibold leading-7 text-text-primary [overflow-wrap:anywhere] max-sm:text-[17px] max-sm:leading-6">{title}</h1>
            <div className="mt-3 flex items-center gap-3">
              <Link to={back} className="group flex min-w-0 items-center gap-3 text-text-primary no-underline">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-bg-secondary"><img src={icon} alt="" width={26} height={26} className="h-[26px] w-[26px] object-contain" /></span>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold leading-5 group-hover:underline">{l.course.title}</span>
                  <span className="block truncate text-[13px] leading-[18px] text-text-secondary">{topic}</span>
                </span>
              </Link>
              {!lecture && !topicOnly && l.parts?.some((p) => !isModel(p)) ? <Link to={to(l.id, LECTURE, true)} className="ns-btn ns-btn-outline ns-btn-sm ml-auto shrink-0">Watch the lecture</Link> : null}
            </div>
          </div>
        </main>
        <aside aria-label={prep ? 'Last Minute Prep playlist' : topicOnly ? 'Videos of this topic' : 'Model questions playlist'} className="min-w-0 max-sm:px-3">
          <div className="flex max-h-[calc(100dvh/var(--z,1)-84px)] flex-col overflow-hidden rounded-[12px] border border-border max-lg:max-h-none">
            <div className="border-b border-border bg-bg-secondary px-4 py-3">
              <h2 className="m-0 text-[17px] font-bold leading-6 text-[#7030A0] dark:text-[#d3b3ef]">{prep ? 'Last Minute Prep' : topicOnly ? topic : 'Model questions'}</h2>
              <p className="mb-0 mt-[2px] flex gap-2 text-[13px] text-text-secondary">
                <span className="truncate">{prep ? 'All model questions' : topicOnly ? 'Deep Dive into Concept and model questions' : unit}</span>
                <span className="shrink-0" aria-live="polite">{at + 1} / {items.length}</span>
              </p>
            </div>
            <ol ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-2">
              {items.map((x, i) => {
                const on = i === at;
                const row = (
                  <span className={'flex items-center gap-2 py-[6px] pl-2 pr-3 transition ' + (on ? 'bg-[#EFE3F7] dark:bg-[#7030A0]/35' : 'hover:bg-bg-secondary')}>
                    <span aria-hidden className="flex w-6 shrink-0 justify-center text-[12px] font-medium text-text-secondary">
                      {on ? <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" className="text-[#7030A0] dark:text-[#d3b3ef]"><path d="M2 1v8l7-4z" /></svg> : i + 1}
                    </span>
                    <span aria-hidden className="relative h-[63px] w-[112px] shrink-0 overflow-hidden rounded-[8px] bg-bg-secondary ring-1 ring-[#E1E3E8] dark:ring-white/10">
                      {x.poster ? <img src={x.poster} alt="" loading="lazy" decoding="async" onError={(e) => { e.currentTarget.hidden = true; }} className={'h-full w-full object-cover ' + (x.open ? '' : 'opacity-50')} /> : null}
                      {!x.open ? (
                        <span className="absolute inset-0 flex items-center justify-center text-text-primary"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /></svg></span>
                      ) : x.seen ? (
                        <span className="absolute left-1 top-1 rounded-[4px] bg-black/75 px-[5px] text-[10.5px] font-semibold leading-[16px] text-white">Watched</span>
                      ) : null}
                      <VideoLength seconds={x.seconds} small />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-[14px] font-semibold leading-[1.35]">{x.title}</span>
                      <span className="mt-[2px] block truncate text-[12.5px] text-text-secondary">{[x.lesson.topic, x.lesson.title].filter(Boolean).join(' ')}</span>
                    </span>
                    {x.open ? null : <span className="sr-only">Locked</span>}
                    {x.open && x.seen ? <span className="sr-only">Watched</span> : null}
                  </span>
                );
                return (
                  <Fragment key={x.key}>
                    {prep && x.unit && x.unit !== items[i - 1]?.unit ? <li className="px-4 pb-1 pt-3 text-[12.5px] font-bold leading-[18px] text-[#7030A0] first:pt-1 dark:text-[#d3b3ef]">{x.unit}</li> : null}
                    <li aria-current={on ? 'true' : undefined}>{on ? row : <Link to={x.href} className="block" onPointerEnter={(e) => rest(x, e.pointerType !== 'mouse')} onPointerLeave={() => clearTimeout(resting.current)} onFocus={() => warm(x)}>{row}</Link>}</li>
                  </Fragment>
                );
              })}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
