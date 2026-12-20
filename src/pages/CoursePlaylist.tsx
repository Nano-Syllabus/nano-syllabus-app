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
// blue = the Concept Video, purple = model questions (as on the slides), gold = the Mock up exam. Green stays for Done.
// The titles themselves are plain text cut with "…": no red questions, no sideways scrolling (user, the same day).
const bare = (t: string) => /^(model (question|answer)|past (paper|question))\s*\d*\s*$/i.test(t.trim());
const mins = (s: number) => (s >= 60 ? `${Math.round(s / 60)} min` : '');

function BigPlay({ open }: { open: boolean }) {
  return (
    <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white transition group-hover:scale-110 max-sm:h-8 max-sm:w-8">
      {open ? <svg width="14" height="14" viewBox="0 0 10 10" fill="currentColor"><path d="M2.6 1v8l7-4z" /></svg> : <Lock />}
    </span>
  );
}

const TILE = 'group block min-w-0 rounded-[12px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#456dff]';
// every picture sits at the bottom of the same box, which leaves the room above it for the stack's back card
const TILE_PIC = 'relative isolate block aspect-[5/3]';
const TILE_TITLE = 'mt-[3px] line-clamp-2 text-[14.5px] font-medium leading-[1.4] text-[#111318] dark:text-[#e5e5e5]';

/** The model questions as a pile of cards: the first question's slide on top, the second one's behind it (it fans out
 *  under the pointer), and how many there are. Opens the playlist at the first one (QuestionPlaylist.tsx). */
function QuestionPile({ questions, open, to, title }: { questions: NonNullable<LessonSummary['parts']>; open: boolean; to: string; title: string }) {
  const n = questions.length;
  const [top, back] = questions;
  const name = bare(top.title) ? title : questionText(top.title);
  const card = 'absolute bottom-0 left-0 aspect-video overflow-hidden rounded-[12px] border border-[#C39BDD] bg-white shadow-[0_2px_8px_rgba(112,48,160,0.18)] dark:border-[#9A6BC0] dark:bg-[#2a1a3a] ';
  return (
    <Link to={to} title={name} aria-label={`Model questions of ${title}: ${n} ${n === 1 ? 'question' : 'questions'}${open ? '' : ', locked'}`} className={TILE}>
      <span className={TILE_PIC}>
        {back ? (
          <span aria-hidden className={card + '-z-10 w-[92%] translate-x-[8.5%] -translate-y-[9%] transition-transform duration-200 motion-safe:group-hover:-translate-y-[13%] motion-safe:group-hover:rotate-3'}>
            {back.poster ? <Pic src={back.poster} className="h-full w-full object-cover" /> : null}
          </span>
        ) : null}
        <span aria-hidden className={card + 'flex items-center justify-center ' + (back ? 'w-[92%]' : 'w-full')}>
          {top.poster ? <Pic src={top.poster} className="absolute inset-0 h-full w-full object-cover" /> : null}
          <BigPlay open={open} />
          <span className="absolute bottom-[6px] right-[6px] rounded-[6px] bg-[#7030A0] px-2 text-[12px] font-semibold leading-[20px] text-white">{n} {n === 1 ? 'question' : 'questions'}</span>
        </span>
      </span>
      <span className="mt-2 block text-[13.5px] font-semibold leading-[20px] text-[#7030A0] dark:text-[#d3b3ef]">Model questions</span>
      <span className={TILE_TITLE}>{name}</span>
    </Link>
  );
}

/** A topic: ONE card (2026-12-20, the user's pick of the mockups, "Picture row"): the Concept Video, the model questions
 *  as a pile, and the Mock up exam as three pictures side by side. Phones: the two videos, then the exam as a row. */
export function TopicGroup({ l, current, open, href, first }: { l: LessonSummary; current: boolean; open: boolean; href: string; first: boolean }) {
  const tier = Math.max(0, Math.min(3, bestStars(l.id)?.stars ?? 0));
  const toPart = (id: string) => (open ? `${href}?part=${encodeURIComponent(id)}` : href);
  const parts = l.parts ?? [];
  const lecture = !parts.length || parts.some((p) => !isModel(p));
  const questions = parts.filter((p) => isModel(p));
  const lecturePoster = parts.find((p) => !isModel(p) && p.poster)?.poster ?? l.posterUrl;
  const count = (lecture ? 1 : 0) + questions.length;
  const meta = [`${count} ${count === 1 ? 'video' : 'videos'}`, mins(l.durationSeconds)].filter(Boolean).join(' · ');
  return (
    <section
      className={'rounded-[20px] border bg-white dark:bg-[#141414] ' + (current ? 'border-[#AEB6F2] shadow-[0_6px_20px_rgba(63,81,224,0.10)] dark:border-[#3F51E0]/70' : 'border-[#E1E3E8] dark:border-white/12') + (first ? ' mt-3' : ' mt-4')}
      aria-label={`${l.topic ? l.topic + ' ' : ''}${l.title}`}
    >
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pb-1 pt-3 max-sm:px-3">
        <h3 className="m-0 min-w-0 flex-1 basis-[200px] font-clash text-[17px] font-medium leading-[1.35] text-[#111318] dark:text-white">
          {l.topic ? <span className="mr-2 inline-block rounded-[6px] bg-[#EEF0FD] px-[7px] align-[2px] font-sans text-[12px] font-bold leading-[20px] text-[#3F51E0] dark:bg-[#3F51E0]/20 dark:text-[#8ea4ff]">{l.topic}</span> : null}
          {l.title}
        </h3>
        <span className="text-[13px] text-[#5B5F6B] dark:text-[#a3a3a3]">{meta}</span>
        {l.completed ? (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#E8F5EE] px-[10px] py-[3px] text-[12px] font-semibold text-[#1F7A45] dark:bg-[#4ade80]/10 dark:text-[#4ade80]">
            <svg aria-hidden width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L20 7" /></svg>
            Done
          </span>
        ) : !open ? (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#F1F2F4] px-[10px] py-[3px] text-[12px] font-medium text-[#5B5F6B] dark:bg-white/[0.06] dark:text-[#a3a3a3]"><Lock /> Locked</span>
        ) : null}
      </header>
      <div className="grid grid-cols-3 gap-[18px] px-4 pb-4 max-sm:grid-cols-2 max-sm:gap-x-[14px] max-sm:gap-y-3 max-sm:px-3 max-sm:pb-3">
        {lecture ? (
          <Link to={questions.length ? toPart(LECTURE) : href} aria-current={current ? 'step' : undefined} aria-label={`Concept Video: ${l.title}${open ? '' : ', locked'}`} className={TILE}>
            <span className={TILE_PIC}>
              <span aria-hidden className={'absolute inset-x-0 bottom-0 flex aspect-video items-center justify-center overflow-hidden rounded-[12px] border border-[#E1E3E8] transition group-hover:border-[#AEB6F2] dark:border-white/15 ' + (lecturePoster ? 'bg-[#E9EAEE]' : 'bg-[linear-gradient(135deg,#3F51E0,#6C7BF0)]')}>
                {lecturePoster ? <Pic src={lecturePoster} className="absolute inset-0 h-full w-full object-cover" /> : null}
                <BigPlay open={open} />
              </span>
            </span>
            <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] font-semibold leading-[20px] text-[#3F51E0] dark:text-[#8ea4ff]">
              Concept Video
              {current ? <span className="rounded-full bg-[#3F51E0] px-2 text-[11.5px] text-white">Up next</span> : null}
            </span>
          </Link>
        ) : null}
        {questions.length ? <QuestionPile questions={questions} open={open} to={toPart(questions[0].id)} title={l.title} /> : null}
        {l.hasGame ? (
          <Link to={open ? `/games/red-pen?lesson=${l.id}` : href} aria-label={`Mock up exam: ${l.title}${l.gameMinutes ? `, about ${l.gameMinutes} minutes` : ''}${tier ? `, best ${TIER[tier].name}` : ''}${open ? '' : ', locked'}`} className={TILE + ' max-sm:col-span-2 max-sm:flex max-sm:items-center max-sm:gap-3 max-sm:bg-[#FDF8EA] max-sm:px-3 max-sm:py-2 max-sm:dark:bg-[#E0A91B]/10'}>
            <span className={TILE_PIC + ' max-sm:aspect-auto max-sm:shrink-0'}>
              <span aria-hidden className="absolute inset-x-0 bottom-0 flex aspect-video items-center justify-center rounded-[12px] border border-[#F0DFA8] bg-[#FDF3D3] transition group-hover:bg-[#FAE9B5] max-sm:static max-sm:aspect-auto max-sm:border-0 max-sm:bg-transparent dark:border-[#E0A91B]/30 dark:bg-[#E0A91B]/10 dark:group-hover:bg-[#E0A91B]/20 max-sm:dark:bg-transparent [&_svg]:h-[52px] [&_svg]:w-[52px] max-sm:[&_svg]:h-[30px] max-sm:[&_svg]:w-[30px]">
                <Trophy tier={tier} />
              </span>
            </span>
            <span className="mt-2 block min-w-0 flex-1 max-sm:mt-0">
              <span className="flex items-center gap-[6px] text-[13.5px] font-semibold leading-[20px] text-[#8A5A00] dark:text-[#f2c94c]">Mock up exam{l.gameMinutes ? ` · ${l.gameMinutes} min` : ''}{open ? null : <Lock />}</span>
              <span className="mt-[2px] block text-[13px] leading-[18px] text-[#5B5F6B] dark:text-[#a3a3a3]">{tier ? `Best: ${TIER[tier].name}` : 'Mark an answer like an examiner'}</span>
            </span>
          </Link>
        ) : null}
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
