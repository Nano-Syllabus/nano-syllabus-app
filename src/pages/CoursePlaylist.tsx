// The course page as a video playlist (2026-12-17, user's design "Topic list as a video playlist", then simplified:
// "too many buttons, too much info"): Unit header → ONE card per topic: the Lecture, each model question, and the
// Mock up exam (its Red Pen game, with the trophy it earns) as rows you click. Each row opens that
// video alone (`?part=`, lib/parts.ts). Per-segment progress isn't tracked, so only the topic says Done.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { LessonSummary } from '../lib/types';
import { bestStars } from '../game/stars';
import { isModel, LECTURE, questionText } from '../lib/parts';

const TIER = [
  { name: 'Not played', fill: '#D3D5DB' },
  { name: 'Bronze', fill: '#B5723A' },
  { name: 'Silver', fill: '#8E95A3' },
  { name: 'Gold', fill: '#E0A91B' },
];

function Trophy({ tier, dim }: { tier: number; dim?: boolean }) {
  const t = TIER[tier];
  return (
    <svg role="img" aria-label={tier ? `${t.name} trophy` : 'No trophy yet'} width="34" height="34" viewBox="0 0 24 24" fill={t.fill} stroke={t.fill} strokeWidth="1.8" strokeLinecap="round" className={'shrink-0 ' + (dim ? 'opacity-50' : '')}>
      <title>{tier ? `${t.name}: best Mock up exam` : 'Play the Mock up exam to earn a trophy'}</title>
      <path d="M7 3h10v5a5 5 0 01-10 0V3z" />
      <path d="M7 5H4v1a3 3 0 003 3M17 5h3v1a3 3 0 01-3 3" fill="none" />
      <path d="M11 13h2v4h-2zM8 17h8v3H8z" />
    </svg>
  );
}

function Lock() {
  return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /></svg>;
}

/** A video's picture; hidden if it can't load (the coloured block under it shows instead). */
function Pic({ src, className }: { src: string; className: string }) {
  const [broken, setBroken] = useState(false);
  return broken ? null : <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} className={className} />;
}

// One colour per kind of thing, on every card (2026-12-20, user: "arrange all things in terms of color"):
// blue = the Lecture, purple = model questions (as on the slides), gold = the Mock up exam. Green stays for Done.
// The titles themselves are plain text cut with "…": no red questions, no sideways scrolling (user, the same day).
const bare = (t: string) => /^(model (question|answer)|past (paper|question))\s*\d*\s*$/i.test(t.trim());
const mins = (s: number) => (s >= 60 ? `${Math.round(s / 60)} min` : '');

function Play({ open, pic }: { open: boolean; pic: boolean }) {
  return (
    <span className={'relative flex items-center justify-center ' + (pic ? 'h-6 w-6 rounded-full bg-black/55 text-white' : 'text-[#6B6F7B] dark:text-[#a3a3a3]')}>
      {open ? <svg width={pic ? 10 : 13} height={pic ? 10 : 13} viewBox="0 0 10 10" fill="currentColor"><path d="M2 1v8l7-4z" /></svg> : <Lock />}
    </span>
  );
}

/** A video's picture with its play sign (or a lock). */
function Thumb({ poster, open, className, tone }: { poster?: string; open: boolean; className: string; tone: string }) {
  return (
    <span aria-hidden className={'relative flex shrink-0 items-center justify-center overflow-hidden rounded-[8px] ' + className + ' ' + (poster ? 'bg-[#E9EAEE] ring-1 ring-[#E1E3E8] dark:ring-white/10' : tone)}>
      {poster ? <Pic src={poster} className="absolute inset-0 h-full w-full object-cover transition group-hover:brightness-105" /> : null}
      <Play open={open} pic={Boolean(poster)} />
    </span>
  );
}

const ROW = 'flex min-h-[68px] items-center gap-[14px] rounded-[12px] px-[10px] py-2 transition ';
const ROW_PIC = 'h-[56px] w-[100px] max-sm:h-[46px] max-sm:w-[82px]';
const LABEL = 'text-[11.5px] font-semibold uppercase leading-[18px] tracking-[0.05em] ';
const ROW_TITLE = 'text-[14.5px] font-medium leading-[1.4] text-[#111318] dark:text-[#e5e5e5]';

/** The model questions as one row of the list, a stack (2026-12-20): one question on top, the others' cards behind its
 *  picture; › brings up the next. The row plays that question, "Play all" the whole playlist (QuestionPlaylist.tsx). */
function QuestionStack({ questions, open, toPart, title }: { questions: NonNullable<LessonSummary['parts']>; open: boolean; toPart: (id: string) => string; title: string }) {
  const [at, setAt] = useState(0);
  const n = questions.length;
  const i = at % n;
  const p = questions[i];
  const name = bare(p.title) ? title : questionText(p.title);
  const playAll = (className: string) => (
    <Link to={toPart(questions[0].id)} aria-label={`Play all the model questions of ${title}${open ? '' : ', locked'}`} className={'items-center gap-[5px] whitespace-nowrap rounded-[8px] text-[13px] font-semibold text-[#7030A0] transition hover:bg-[#ECDFF5] dark:text-[#d3b3ef] dark:hover:bg-[#7030A0]/30 ' + className}>
      {open ? <svg aria-hidden width="11" height="11" viewBox="0 0 10 10" fill="currentColor"><path d="M2 1v8l7-4z" /></svg> : <Lock />} Play all
    </Link>
  );
  return (
    <div className={ROW + 'hover:bg-[#FAF6FC] dark:hover:bg-[#7030A0]/10'}>
      <div className="min-w-0 flex-1">
        <Link key={p.id} to={toPart(p.id)} title={name} className="group flex min-h-[60px] items-center gap-[14px] rounded-[8px] motion-safe:animate-[fade-in_.2s_ease-out]">
          <span className="relative isolate shrink-0">
            {n > 1 ? (
              <>
                <span aria-hidden className="absolute inset-x-[5px] -bottom-[4px] -z-10 h-5 rounded-[8px] border border-[#C9A9E0] bg-[#EBDDF5] dark:border-[#7030A0]/70 dark:bg-[#3a2350]" />
                {n > 2 ? <span aria-hidden className="absolute inset-x-[10px] -bottom-[8px] -z-20 h-5 rounded-[8px] border border-[#C9A9E0] bg-[#DFCBEE] dark:border-[#7030A0]/60 dark:bg-[#2e1b40]" /> : null}
              </>
            ) : null}
            <Thumb poster={p.poster} open={open} className={ROW_PIC} tone="bg-[#E8D8F3] dark:bg-[#3a2350] [&>span]:text-[#7030A0]" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
            <span aria-live="polite" className={LABEL + 'text-[#7030A0] dark:text-[#d3b3ef]'}>Model question {n > 1 ? `${i + 1} of ${n}` : ''}</span>
            <span className={'line-clamp-2 ' + ROW_TITLE}>{name}</span>
          </span>
        </Link>
        {n > 1 ? playAll('ml-[90px] mt-1 inline-flex px-[6px] py-1 sm:hidden') : null}
      </div>
      {n > 1 ? (
        <>
          {playAll('flex px-2 py-1 max-sm:hidden')}
          <button type="button" onClick={() => setAt(i + 1)} aria-label={`Next model question of ${title}`} title="Next question" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F1E6F8] text-[#7030A0] transition hover:bg-[#E3CFF1] dark:bg-[#7030A0]/35 dark:text-[#d3b3ef] dark:hover:bg-[#7030A0]/55">
            <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
          </button>
        </>
      ) : null}
    </div>
  );
}

/** A topic: ONE card, the same on phone and desktop (2026-12-20, user: close to the 2026-12-17 list, with the playlist
 *  kept and the solving moved to the top right). Header = number, title, counts and state, with the Mock up exam on the
 *  right; under it plain rows: the Lecture, then the model questions as a stack. */
export function TopicGroup({ l, current, open, href, first }: { l: LessonSummary; current: boolean; open: boolean; href: string; first: boolean }) {
  const tier = Math.max(0, Math.min(3, bestStars(l.id)?.stars ?? 0));
  const toPart = (id: string) => (open ? `${href}?part=${encodeURIComponent(id)}` : href);
  const parts = l.parts ?? [];
  const chapters = parts.filter((p) => !isModel(p)).map((p) => p.title);
  const lecture = chapters.length > 0 || !parts.length;
  const questions = parts.filter((p) => isModel(p));
  const lecturePoster = parts.find((p) => !isModel(p) && p.poster)?.poster ?? l.posterUrl;
  const count = (lecture ? 1 : 0) + questions.length;
  const meta = [`${count} ${count === 1 ? 'video' : 'videos'}`, mins(l.durationSeconds)].filter(Boolean).join(' · ');
  const exam = [l.gameMinutes ? `${l.gameMinutes} min` : '', tier ? `Best: ${TIER[tier].name}` : ''].filter(Boolean).join(' · ');
  return (
    <section
      className={'rounded-[20px] border bg-white dark:bg-[#141414] ' + (current ? 'border-[#AEB6F2] shadow-[0_6px_20px_rgba(63,81,224,0.10)] dark:border-[#3F51E0]/70' : 'border-[#E1E3E8] dark:border-white/12') + (first ? ' mt-3' : ' mt-4')}
      aria-label={`${l.topic ? l.topic + ' ' : ''}${l.title}`}
    >
      <header className="flex items-start gap-3 px-[18px] pb-2 pt-4 max-sm:pr-3">
        <div className="min-w-0 flex-1">
          <h3 className="m-0 font-clash text-[17px] font-medium leading-[1.35] text-[#111318] dark:text-white">
            {l.topic ? <span className="mr-2 inline-block rounded-[6px] bg-[#EEF0FD] px-[7px] align-[2px] font-sans text-[12px] font-bold leading-[20px] text-[#3F51E0] dark:bg-[#3F51E0]/20 dark:text-[#8ea4ff]">{l.topic}</span> : null}
            {l.title}
          </h3>
          <p className="m-0 mt-[3px] flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[#5B5F6B] dark:text-[#a3a3a3]">
            {meta}
            {l.completed ? (
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#E8F5EE] px-[9px] py-[2px] text-[12px] font-semibold text-[#1F7A45] dark:bg-[#4ade80]/10 dark:text-[#4ade80]">
                <svg aria-hidden width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L20 7" /></svg>
                Done
              </span>
            ) : !open ? (
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#F1F2F4] px-[9px] py-[2px] text-[12px] font-medium dark:bg-white/[0.06]"><Lock /> Locked</span>
            ) : null}
          </p>
        </div>
        {l.hasGame ? (
          <Link to={open ? `/games/red-pen?lesson=${l.id}` : href} title="Mark an answer like an examiner" className="group flex shrink-0 items-center gap-2 rounded-[12px] bg-[#FDF8EA] py-[6px] pl-[10px] pr-3 transition hover:bg-[#FAEFCF] dark:bg-[#E0A91B]/10 dark:hover:bg-[#E0A91B]/20" aria-label={`Mock up exam: ${l.title}${l.gameMinutes ? `, about ${l.gameMinutes} minutes` : ''}${tier ? `, best ${TIER[tier].name}` : ''}${open ? '' : ', locked'}`}>
            <span aria-hidden className="flex shrink-0 [&_svg]:h-6 [&_svg]:w-6"><Trophy tier={tier} /></span>
            <span className="flex flex-col">
              <span className="whitespace-nowrap text-[13px] font-semibold leading-[18px] text-[#8A5A00] dark:text-[#f2c94c]">Mock up exam</span>
              {exam ? <span className="whitespace-nowrap text-[12px] leading-4 text-[#5B5F6B] dark:text-[#a3a3a3]">{exam}</span> : null}
            </span>
            {open ? <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-[#8A5A00] transition group-hover:translate-x-0.5 max-sm:hidden dark:text-[#f2c94c]"><path d="M9 6l6 6-6 6" /></svg> : <span className="text-[#6B6F7B]"><Lock /></span>}
          </Link>
        ) : null}
      </header>
      <div className="flex flex-col gap-[2px] px-2 pb-2">
        {lecture ? (
          <Link to={questions.length ? toPart(LECTURE) : href} aria-current={current ? 'step' : undefined} className={'group ' + ROW + (current ? 'bg-[#F1F2FD] dark:bg-[#3F51E0]/15' : 'hover:bg-[#F6F7F9] dark:hover:bg-white/[0.04]')}>
            <Thumb poster={lecturePoster} open={open} className={ROW_PIC} tone="bg-[linear-gradient(135deg,#3F51E0,#6C7BF0)] [&>span]:text-white" />
            <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
              <span className={LABEL + 'text-[#3F51E0] dark:text-[#8ea4ff]'}>{chapters.length > 1 ? `Lecture · ${chapters.length} chapters` : 'Lecture'}</span>
              <span className={'line-clamp-2 ' + ROW_TITLE}>{chapters.length > 1 ? chapters.join(' · ') : l.title}</span>
            </span>
            {current ? <span className="shrink-0 rounded-full bg-[#3F51E0] px-2 py-[2px] text-[12px] font-semibold text-white max-sm:hidden">Up next</span> : null}
          </Link>
        ) : null}
        {questions.length ? <QuestionStack questions={questions} open={open} toPart={toPart} title={l.title} /> : null}
      </div>
    </section>
  );
}

/** A syllabus topic with no lesson yet. */
export function SoonGroup({ title, first }: { title: string; first: boolean }) {
  return (
    <section className={'flex flex-wrap items-center justify-between gap-3 px-1 ' + (first ? 'mt-4' : 'mt-5')} aria-label={`${title}, coming soon`}>
      <div className="flex min-w-0 items-center gap-3">
        <Trophy tier={0} dim />
        <h3 className="min-w-0 font-clash text-[18px] font-medium leading-[1.35] text-[#A3A6AE] dark:text-[#6b6b6b]">{title}</h3>
      </div>
      <span className="rounded-full bg-[#F1F2F4] px-3 py-1 text-[12px] font-medium text-[#8A8A8A] dark:bg-white/[0.06] dark:text-[#7a7a7a]">Coming soon</span>
    </section>
  );
}

/** "Unit N" header with the unit's counts: one line where it fits (2026-12-20). */
export function PlaylistUnitHeader({ no, title, topics, done }: { no: number; title: string; topics: number; done: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[16px] border border-[#AEB6F2] border-b-[4px] border-b-[#7C8BEA] bg-white px-4 py-3 dark:border-[#3F51E0]/60 dark:bg-[#141414]">
      <span className="shrink-0 rounded-full bg-[#3F51E0] px-[10px] text-[12.5px] font-semibold leading-[24px] text-white">Unit {no}</span>
      <h2 className="m-0 min-w-0 flex-1 basis-[220px] font-clash text-[17px] font-medium leading-[1.3] text-[#111318] dark:text-white">{title}</h2>
      <span className="text-[13px] text-[#5B5F6B] dark:text-[#a3a3a3]">{done ? `${done} of ${topics} topics done` : `${topics} ${topics === 1 ? 'topic' : 'topics'}`}</span>
    </div>
  );
}
