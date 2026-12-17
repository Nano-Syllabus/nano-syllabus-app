// The course page as a video playlist (2026-12-17, user's design "Topic list as a video playlist", then simplified:
// "too many buttons, too much info"): Unit header → ONE card per topic: the Lecture, each model question, and the
// Mock up exam (its Red Pen game, with the trophy it earns) as rows you click. Each row opens the player at that
// segment (`?part=`). Per-segment progress isn't tracked, so only the topic says Done.
import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { LessonSummary } from '../lib/types';
import { bestStars } from '../game/stars';

const TIER = [
  { name: 'Not played', fill: '#D3D5DB' },
  { name: 'Bronze', fill: '#B5723A' },
  { name: 'Silver', fill: '#8E95A3' },
  { name: 'Gold', fill: '#E0A91B' },
];
const isModel = (p: { title: string; model?: boolean }) => p.model === true || /^(model (question|answer)|past (paper|question))/i.test(p.title.trim());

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

/** A single line that scrolls sideways when it doesn't fit (paused on hover; wraps with reduced motion). */
function Marquee({ text, className }: { text: string; className: string }) {
  const box = useRef<HTMLSpanElement>(null), inner = useRef<HTMLSpanElement>(null);
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    const measure = () => { const b = box.current, i = inner.current; if (b && i) setShift(Math.max(0, i.scrollWidth - b.clientWidth)); };
    measure();
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [text]);
  return (
    <span ref={box} className={'block overflow-hidden ' + className} title={text}>
      <span ref={inner} className={'inline-block whitespace-nowrap ' + (shift > 4 ? 'ns-marquee' : '')} style={shift > 4 ? ({ '--mq-shift': `-${shift}px`, '--mq-time': `${Math.max(5, shift / 28)}s` } as React.CSSProperties) : undefined}>{text}</span>
    </span>
  );
}

/** A video's picture; hidden if it can't load (the coloured block under it shows instead). */
function Pic({ src, className }: { src: string; className: string }) {
  const [broken, setBroken] = useState(false);
  return broken ? null : <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} className={className} />;
}

const SHOW_QUESTIONS = 3;
const bare = (t: string) => /^(model (question|answer)|past (paper|question))\s*\d*\s*$/i.test(t.trim());
const mins = (s: number) => (s >= 60 ? `${Math.round(s / 60)} min` : '');

function Play({ open, pic }: { open: boolean; pic: boolean }) {
  return (
    <span className={'relative flex items-center justify-center ' + (pic ? 'h-6 w-6 rounded-full bg-black/55 text-white' : 'text-[#6B6F7B] dark:text-[#a3a3a3]')}>
      {open ? <svg width={pic ? 10 : 13} height={pic ? 10 : 13} viewBox="0 0 10 10" fill="currentColor"><path d="M2 1v8l7-4z" /></svg> : <Lock />}
    </span>
  );
}

/** One video of a topic: its picture, a small label, and its title. The whole row opens it. */
function Row({ to, poster, label, children, open, tone, up }: { to: string; poster?: string; label: string; children: React.ReactNode; open: boolean; tone: string; up?: boolean }) {
  return (
    <li>
      <Link to={to} aria-current={up ? 'step' : undefined} className={'group flex min-h-[64px] items-center gap-[14px] rounded-[12px] px-[10px] py-2 transition ' + (up ? 'bg-[#F1F2FD] dark:bg-[#3F51E0]/15' : 'hover:bg-[#F6F7F9] dark:hover:bg-white/[0.04]')}>
        <span aria-hidden className={'relative flex h-[52px] w-[92px] shrink-0 items-center justify-center overflow-hidden rounded-[8px] max-sm:h-[44px] max-sm:w-[76px] ' + (poster ? 'bg-[#E9EAEE] ring-1 ring-[#E1E3E8] dark:ring-white/10' : tone)}>
          {poster ? <Pic src={poster} className="absolute inset-0 h-full w-full object-cover transition group-hover:brightness-105" /> : null}
          <Play open={open} pic={Boolean(poster)} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className="text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[#5B5F6B] dark:text-[#a3a3a3]">{label}</span>
          {children}
        </span>
        {up ? <span className="shrink-0 rounded-full bg-[#3F51E0] px-2 py-[2px] text-[12px] font-semibold text-white max-sm:hidden">Up next</span> : null}
      </Link>
    </li>
  );
}

/** A topic (2026-12-17, user: "too many buttons, too much info … make it logically correct"): ONE card.
 *  Header = number, title, how many videos, and its state (Done / Up next / Locked). Inside, every video is a row
 *  you click (no Watch buttons, nothing to open): the Lecture (one video, its segments as chapters), then each
 *  model question (label + the question in red), then the Mock up exam with the trophy it earns. Per-video
 *  progress isn't tracked, so nothing claims a single video was watched. */
export function TopicGroup({ l, current, open, href, first }: { l: LessonSummary; current: boolean; open: boolean; href: string; first: boolean }) {
  const [all, setAll] = useState(false);
  const tier = Math.max(0, Math.min(3, bestStars(l.id)?.stars ?? 0));
  const toPart = (id: string) => (open ? `${href}?part=${encodeURIComponent(id)}` : href);
  const parts = l.parts ?? [];
  const chapters = parts.filter((p) => !isModel(p)).map((p) => p.title);
  const lecture = chapters.length > 0 || !parts.length;
  const questions = parts.filter((p) => isModel(p));
  const shown = all ? questions : questions.slice(0, SHOW_QUESTIONS);
  const lecturePoster = parts.find((p) => !isModel(p) && p.poster)?.poster ?? l.posterUrl;
  const count = (lecture ? 1 : 0) + questions.length;
  const meta = [`${count} ${count === 1 ? 'video' : 'videos'}`, mins(l.durationSeconds)].filter(Boolean).join(' · ');
  return (
    <section
      className={'overflow-hidden rounded-[20px] border bg-white dark:bg-[#141414] ' + (current ? 'border-[#AEB6F2] shadow-[0_6px_20px_rgba(63,81,224,0.10)] dark:border-[#3F51E0]/70' : 'border-[#E1E3E8] dark:border-white/12') + (first ? ' mt-4' : ' mt-5')}
      aria-label={`${l.topic ? l.topic + ' ' : ''}${l.title}`}
    >
      <header className="flex items-start gap-3 px-[18px] pb-2 pt-4">
        <div className="min-w-0 flex-1">
          <h3 className="font-clash text-[17px] font-medium leading-[1.35] text-[#111318] dark:text-white">
            {l.topic ? <span className="mr-2 inline-block rounded-[6px] bg-[#EEF0FD] px-[7px] align-[2px] font-sans text-[12px] font-bold leading-[20px] text-[#3F51E0] dark:bg-[#3F51E0]/20 dark:text-[#8ea4ff]">{l.topic}</span> : null}
            {l.title}
          </h3>
          <p className="mt-[3px] text-[12.5px] text-[#5B5F6B] dark:text-[#a3a3a3]">{meta}</p>
        </div>
        {l.completed ? (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#E8F5EE] px-[10px] py-[3px] text-[12px] font-semibold text-[#1F7A45] dark:bg-[#4ade80]/10 dark:text-[#4ade80]">
            <svg aria-hidden width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L20 7" /></svg>
            Done
          </span>
        ) : !open ? (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#F1F2F4] px-[10px] py-[3px] text-[12px] font-medium text-[#5B5F6B] dark:bg-white/[0.06] dark:text-[#a3a3a3]"><Lock /> Locked</span>
        ) : null}
      </header>
      <ol className="flex flex-col gap-[2px] px-2 pb-2">
        {lecture ? (
          <Row to={href} poster={lecturePoster} open={open} up={current} label={chapters.length > 1 ? `Lecture · ${chapters.length} chapters` : 'Lecture'} tone="bg-[linear-gradient(135deg,#3F51E0,#6C7BF0)] [&>span]:text-white">
            <span className="line-clamp-1 text-[14.5px] font-medium leading-[1.4] text-[#111318] dark:text-[#e5e5e5]">{chapters.length > 1 ? chapters.join(' · ') : `${l.title}`}</span>
          </Row>
        ) : null}
        {shown.map((p, i) => (
          <Row key={p.id} to={toPart(p.id)} poster={p.poster} open={open} label={`Model question ${i + 1}`} tone="bg-[#FBEDEC] dark:bg-[#B3261E]/20 [&>span]:text-[#B3261E]">
            {bare(p.title) ? null : <Marquee text={p.title} className="text-[14.5px] font-medium leading-[1.4] text-[#B3261E] dark:text-[#ff8a8a]" />}
          </Row>
        ))}
        {questions.length > SHOW_QUESTIONS ? (
          <li>
            <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="ml-[116px] py-1 text-[13px] font-semibold text-[#3F51E0] hover:underline max-sm:ml-[100px] dark:text-[#8ea4ff]">
              {all ? 'Show fewer questions' : `Show ${questions.length - SHOW_QUESTIONS} more ${questions.length - SHOW_QUESTIONS === 1 ? 'question' : 'questions'}`}
            </button>
          </li>
        ) : null}
        {l.hasGame ? (
          <li>
            <Link to={open ? `/games/red-pen?lesson=${l.id}` : href} className="group flex items-center gap-[14px] rounded-[12px] px-[10px] py-2 transition hover:bg-[#FDF4F3] dark:hover:bg-[#B3261E]/10" aria-label={`Mock up exam: ${l.title}${open ? '' : ', locked'}`}>
              <span aria-hidden className="flex h-[44px] w-[92px] shrink-0 items-center justify-center max-sm:w-[76px]"><Trophy tier={tier} /></span>
              <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
                <span className="text-[14.5px] font-semibold text-[#B3261E] dark:text-[#ff8a8a]">Mock up exam</span>
                <span className="text-[12.5px] text-[#5B5F6B] dark:text-[#a3a3a3]">{tier ? `Best: ${TIER[tier].name}` : 'Mark an answer like an examiner'}</span>
              </span>
              <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-[#B3261E] transition group-hover:translate-x-0.5 dark:text-[#ff8a8a]">{open ? <path d="M9 6l6 6-6 6" /> : null}</svg>
              {!open ? <span className="text-[#6B6F7B]"><Lock /></span> : null}
            </Link>
          </li>
        ) : null}
      </ol>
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

/** "Unit N" header with the unit's counts. */
export function PlaylistUnitHeader({ no, title, topics, done }: { no: number; title: string; topics: number; done: number }) {
  return (
    <div className="rounded-[20px] border border-[#AEB6F2] border-b-[5px] border-b-[#7C8BEA] bg-white px-6 pb-[18px] pt-[18px] text-center dark:border-[#3F51E0]/60 dark:bg-[#141414]">
      <p className="text-[13px] font-semibold text-[#3F51E0] dark:text-[#8ea4ff]">Unit {no}</p>
      <h2 className="mt-[10px] font-clash text-base font-medium leading-[1.3] text-[#111318] dark:text-white">{title}</h2>
      <p className="mt-[10px] text-[13px] text-[#5B5F6B] dark:text-[#a3a3a3]">
        {done ? `${done} of ${topics} topics done` : `${topics} ${topics === 1 ? 'topic' : 'topics'}`}
      </p>
    </div>
  );
}
