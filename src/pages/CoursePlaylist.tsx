// The course page as a video playlist (2026-12-17, user's design "Topic list as a video playlist"):
// Unit header → one group per topic (trophy = the topic's Red Pen medal, "Mock up exam" = its Red Pen game)
// → two playlist cards: "Lecture" (ONE video, the concept segments as its chapters) and "Model questions". A card opens to its videos;
// each row opens the player at that segment (`?part=`). Per-segment progress isn't tracked, so a row says
// Watched when its topic is done, and the first row of the next topic says Up next.
import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { LessonSummary } from '../lib/types';
import { bestStars } from '../game/stars';

const BLUE = '#3F51E0';
const TIER = [
  { name: 'Not played', fill: '#D3D5DB' },
  { name: 'Bronze', fill: '#B5723A' },
  { name: 'Silver', fill: '#8E95A3' },
  { name: 'Gold', fill: '#E0A91B' },
];
const isModel = (p: { title: string; model?: boolean }) => p.model === true || /^(model (question|answer)|past (paper|question))/i.test(p.title.trim());

type Video = { key: string; title: string; model: boolean; href: string; chapters?: string[]; poster?: string };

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

const pill = 'inline-flex h-11 shrink-0 items-center gap-2 rounded-full border bg-white px-4 text-sm font-medium transition hover:-translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 dark:bg-transparent';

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

/** The lesson's picture (its first slide, made when the studio publishes it); until it has one, a title card:
 *  the topic number and title on the slide colours (2026-12-17, user: "i don't see thumbnail please make it visible"). */
function Thumb({ poster, tone, className, label, title, children }: { poster?: string; tone: string; className: string; label?: string; title?: string; children?: React.ReactNode }) {
  const [broken, setBroken] = useState(false);
  const pic = poster && !broken;
  return (
    <span aria-hidden className={'relative flex overflow-hidden ' + (pic ? 'items-center justify-center bg-[#E9EAEE] ' : tone + ' ') + className}>
      {pic ? <img src={poster} alt="" loading="lazy" onError={() => setBroken(true)} className="absolute inset-0 h-full w-full object-cover" /> : null}
      {!pic && title ? (
        <span className="flex h-full w-full flex-col justify-between p-[7px] text-left">
          <span className="flex items-center justify-between">
            {label ? <span className="rounded-[4px] bg-white/20 px-[5px] py-px text-[9.5px] font-bold leading-[14px] tracking-wide text-white">{label}</span> : <span />}
            <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-white/25"><svg width="8" height="8" viewBox="0 0 10 10" fill="#fff"><path d="M2 1v8l7-4z" /></svg></span>
          </span>
          <span className="line-clamp-2 font-clash text-[11.5px] font-medium leading-[13px] text-white">{title}</span>
        </span>
      ) : (
        <span className={'relative flex h-full w-full items-center justify-center'}>
          <span className={'flex items-center justify-center ' + (pic ? 'h-8 w-8 rounded-full bg-black/55' : '')}>
            <svg width="16" height="16" viewBox="0 0 10 10" fill="#fff"><path d="M2 1v8l7-4z" /></svg>
          </span>
        </span>
      )}
      {children}
    </span>
  );
}

/** The topic's concept lecture: ONE video, its segments as chapters (2026-12-17, user: "make this as single … as
 *  System software Lecture"). No playlist, nothing to open. */
function LectureCard({ l, href, open, done, next, chapters, poster }: { l: LessonSummary; href: string; open: boolean; done: boolean; next: boolean; chapters: string[]; poster?: string }) {
  return (
    <article className={'overflow-hidden rounded-[20px] border bg-white dark:bg-[#141414] ' + (next ? 'border-[#C9CFF6] dark:border-[#3F51E0]/60' : 'border-[#E1E3E8] dark:border-white/12')} aria-current={next ? 'step' : undefined}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-[18px] py-4">
        <Link to={href} className="group flex min-w-0 flex-[1_1_300px] items-center gap-4 text-left" aria-label={`Watch ${l.title} lecture${open ? '' : ', locked'}`}>
          <Thumb poster={poster} tone="bg-[linear-gradient(135deg,#3F51E0,#6C7BF0)]" label={l.topic} title={l.title} className="h-[64px] w-[104px] shrink-0 rounded-[10px] transition group-hover:brightness-110">
            {!open ? <span className="absolute left-[6px] top-[6px] text-white"><Lock /></span> : null}
          </Thumb>
          <span className="flex min-w-0 flex-col gap-[4px]">
            <span className="text-[17px] font-semibold leading-[1.3] text-[#111318] dark:text-white">{l.title} Lecture</span>
            <span className="text-[12.5px] font-medium text-[#5B5F6B] dark:text-[#a3a3a3]">
              <span className="text-[#3F51E0] dark:text-[#8ea4ff]">Concept video</span>
              {chapters.length > 1 ? ` · ${chapters.length} chapters` : ''}
              {done ? <span className="text-[#1F7A45] dark:text-[#4ade80]"> · Watched</span> : null}
            </span>
            {chapters.length > 1 ? <span className="line-clamp-2 text-[12.5px] leading-[1.45] text-[#5B5F6B] dark:text-[#a3a3a3]">{chapters.join(' · ')}</span> : null}
          </span>
        </Link>
        <div className="flex items-center gap-2">
          {next ? <span className="rounded-full bg-[#3F51E0] px-2 py-[2px] text-[12px] font-semibold text-white">Up next</span> : null}
          <Link to={href} className={pill + ' border-[#C9CFF6] text-[#3F51E0] focus-visible:outline-[#3F51E0] dark:border-[#8ea4ff]/40 dark:text-[#8ea4ff]'} tabIndex={-1} aria-hidden>
            {open ? <svg aria-hidden width="10" height="10" viewBox="0 0 10 10" fill="currentColor"><path d="M2 1v8l7-4z" /></svg> : <Lock />}
            Watch
          </Link>
        </div>
      </div>
    </article>
  );
}

/** One playlist card: stacked thumbnail with the count, title, Watch, and the list of videos. */
function PlaylistCard({ title, videos, done, next, open, initiallyOpen }: { title: string; videos: Video[]; done: boolean; next: boolean; open: boolean; initiallyOpen: boolean }) {
  const [shown, setShown] = useState(initiallyOpen);
  const model = videos.every((v) => v.model);
  const cover = videos.find((v) => v.poster)?.poster;
  return (
    <article className="overflow-hidden rounded-[20px] border border-[#E1E3E8] bg-white dark:border-white/12 dark:bg-[#141414]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-[18px] py-4">
        <button type="button" aria-expanded={shown} onClick={() => setShown(!shown)} className="flex min-w-0 flex-[1_1_300px] items-center gap-4 text-left">
          <span aria-hidden className="relative h-[70px] w-[104px] shrink-0">
            <span className="absolute left-3 right-3 top-0 h-5 rounded-[8px] bg-[#DDE1FB] dark:bg-[#3F51E0]/30" />
            <span className="absolute left-[6px] right-[6px] top-[5px] h-5 rounded-[9px] bg-[#BFC6F7] dark:bg-[#3F51E0]/55" />
            <span className={'absolute inset-x-0 bottom-0 top-[10px] flex items-center justify-center overflow-hidden rounded-[10px] ' + (cover ? 'bg-[#E9EAEE] ring-1 ring-[#E1E3E8] dark:ring-white/10' : model ? 'bg-[#B3261E]' : 'bg-[#3F51E0]')}>
              {cover ? <Pic src={cover} className="absolute inset-0 h-full w-full object-cover" /> : null}
              <span className={'relative flex items-center justify-center ' + (cover ? 'h-7 w-7 rounded-full bg-black/55' : '')}><svg width={cover ? 12 : 18} height={cover ? 12 : 18} viewBox="0 0 10 10" fill="#fff"><path d="M2 1v8l7-4z" /></svg></span>
              <span className="absolute bottom-[5px] right-[5px] flex items-center gap-1 rounded-[5px] bg-[#111318]/80 px-[6px] py-[2px] text-[11px] font-semibold text-white">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h10" /></svg>
                {videos.length}
              </span>
            </span>
          </span>
          <span className="flex min-w-0 flex-col gap-[5px]">
            <span className="text-[17px] font-semibold leading-[1.3] text-[#111318] dark:text-white">{title}</span>
            <span className="text-[12.5px] font-medium text-[#5B5F6B] dark:text-[#a3a3a3]">
              {videos.length} {videos.length === 1 ? 'video' : 'videos'}
              {done ? <span className="text-[#1F7A45] dark:text-[#4ade80]"> · Watched</span> : next ? <span className="text-[#3F51E0] dark:text-[#8ea4ff]"> · Up next</span> : null}
            </span>
          </span>
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <Link to={videos[0].href} className={pill + ' border-[#C9CFF6] text-[#3F51E0] focus-visible:outline-[#3F51E0] dark:border-[#8ea4ff]/40 dark:text-[#8ea4ff]'} aria-label={`Watch ${title}${open ? '' : ', locked'}`}>
            {open ? <svg aria-hidden width="10" height="10" viewBox="0 0 10 10" fill="currentColor"><path d="M2 1v8l7-4z" /></svg> : <Lock />}
            Watch
          </Link>
          <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? `Hide the videos of ${title}` : `Show the videos of ${title}`} aria-expanded={shown} className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F3F4F7] text-[#111318] transition hover:bg-[#E9EAEE] dark:bg-white/10 dark:text-white">
            <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={'transition-transform ' + (shown ? 'rotate-180' : '')}><path d="M6 9l6 6 6-6" /></svg>
          </button>
        </div>
      </div>
      {shown ? (
        <ol className="flex flex-col gap-[2px] border-t border-[#ECEDF1] px-2 pb-[10px] pt-2 dark:border-white/10">
          {videos.map((v, i) => {
            const up = next && i === 0;
            return (
              <li key={v.key}>
                <Link to={v.href} aria-label={v.model ? `Model question: ${v.title}` : undefined} aria-current={up ? 'step' : undefined} className={'group flex min-h-[68px] w-full items-center gap-[14px] rounded-[12px] px-[10px] py-2 text-left transition ' + (up ? 'bg-[#F1F2FD] dark:bg-[#3F51E0]/15' : 'hover:bg-[#F6F7F9] dark:hover:bg-white/[0.04]')}>
                  <span className="w-[22px] shrink-0 text-center text-[13px] font-medium text-[#5B5F6B] dark:text-[#8a8a8a]">{i + 1}</span>
                  <span aria-hidden className={'relative flex h-[52px] w-[92px] shrink-0 items-center justify-center overflow-hidden rounded-[8px] max-sm:h-[44px] max-sm:w-[72px] ' + (v.poster ? 'bg-[#E9EAEE] ring-1 ring-[#E1E3E8] dark:ring-white/10' : up || (!done && !v.model) ? 'bg-[#DDE1FB] dark:bg-[#3F51E0]/25' : 'bg-[#E9EAEE] dark:bg-white/10')}>
                    {v.poster ? <Pic src={v.poster} className="absolute inset-0 h-full w-full object-cover" /> : null}
                    <span className={'relative flex items-center justify-center ' + (v.poster ? 'h-6 w-6 rounded-full bg-black/55' : '')}>
                      {open ? <svg width={v.poster ? 10 : 14} height={v.poster ? 10 : 14} viewBox="0 0 10 10" fill={v.poster ? '#fff' : up ? BLUE : '#6B6F7B'}><path d="M2 1v8l7-4z" /></svg> : <span className={v.poster ? 'text-white' : 'text-[#6B6F7B]'}><Lock /></span>}
                    </span>
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                    {v.model ? (
                      // "Model question N", and under it the question itself in red, scrolling when long (2026-12-17, user:
                      // "the model question card … is not showing the question below that model question"). Lessons built
                      // before the studio named them carry only "Model Question N": the label alone, until republished.
                      <>
                        <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#5B5F6B] dark:text-[#a3a3a3]">Model question {i + 1}</span>
                        {/^(model (question|answer)|past (paper|question))\s*\d*\s*$/i.test(v.title.trim()) ? null : (
                          <Marquee text={v.title} className="text-[15px] font-medium leading-[1.35] text-[#B3261E] dark:text-[#ff8a8a]" />
                        )}
                      </>
                    ) : (
                    <>
                    <span className="text-[15px] font-medium leading-[1.35] text-[#111318] dark:text-[#e5e5e5]">{v.title}</span>
                    <span className={'text-[12.5px] font-medium ' + (v.model ? 'text-[#B3261E] dark:text-[#ff8a8a]' : 'text-[#3F51E0] dark:text-[#8ea4ff]')}>{v.model ? 'Model question' : 'Concept video'}{v.chapters?.length ? <span className="text-[#5B5F6B] dark:text-[#a3a3a3]"> · {v.chapters.length} chapters</span> : null}</span>
                    {v.chapters?.length ? <span className="line-clamp-2 text-[12.5px] leading-[1.45] text-[#5B5F6B] dark:text-[#a3a3a3]">{v.chapters.join(' · ')}</span> : null}
                    </>
                    )}
                  </span>
                  {done ? (
                    <span className="flex shrink-0 items-center gap-[5px] text-[12.5px] font-medium text-[#1F7A45] dark:text-[#4ade80]">
                      <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L20 7" /></svg>
                      <span className="max-sm:sr-only">Watched</span>
                    </span>
                  ) : up ? (
                    <span className="shrink-0 rounded-full bg-[#3F51E0] px-2 py-[2px] text-[12px] font-semibold text-white">Up next</span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ol>
      ) : null}
    </article>
  );
}

/** A topic: trophy + title + Mock up exam, then its Lecture and Model questions cards. */
export function TopicGroup({ l, current, open, href, first }: { l: LessonSummary; current: boolean; open: boolean; href: string; first: boolean }) {
  const best = bestStars(l.id)?.stars ?? 0;
  const tier = Math.max(0, Math.min(3, best));
  const toPart = (id: string) => (open ? `${href}?part=${encodeURIComponent(id)}` : href);
  const parts = l.parts ?? [];
  // The concept lecture is ONE video (2026-12-17, user: "make this concept lecture as one video"); its segments are its chapters.
  const chapters = parts.filter((p) => !isModel(p)).map((p) => p.title);
  const concept: Video[] = chapters.length || !parts.length ? [{ key: 'lecture', title: l.title, model: false, href, chapters: chapters.length > 1 ? chapters : undefined }] : [];
  const models: Video[] = parts.filter((p) => isModel(p)).map((p) => ({ key: p.id, title: p.title, model: true, href: toPart(p.id), poster: p.poster }));
  const lecturePoster = parts.find((p) => !isModel(p) && p.poster)?.poster ?? l.posterUrl;
  return (
    <section className={'flex flex-col gap-3 ' + (first ? 'mt-4' : 'mt-9')} aria-current={current ? 'step' : undefined}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-[10px] px-1">
        <div className="flex min-w-0 items-center gap-3">
          <Trophy tier={tier} />
          <h3 className="min-w-0 font-clash text-[18px] font-medium leading-[1.35] text-[#111318] dark:text-white">
            {l.title}
            {!open ? <span className="ml-2 align-middle text-[12px] font-medium text-[#858582]">· Locked</span> : null}
          </h3>
        </div>
        {l.hasGame ? (
          <Link to={open ? `/games/red-pen?lesson=${l.id}` : href} className={pill + ' border-[#EDC4C1] text-[#B3261E] focus-visible:outline-[#B3261E] dark:border-[#ff8a8a]/40 dark:text-[#ff8a8a]'} aria-label={`Mock up exam: ${l.title}${open ? '' : ', locked'}`}>
            <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20l4-1L19 8l-3-3L5 16l-1 4z" /></svg>
            Mock up exam
          </Link>
        ) : null}
      </div>
      {concept.length ? <LectureCard l={l} href={href} open={open} done={l.completed} next={current} chapters={chapters} poster={lecturePoster} /> : null}
      {models.length ? <PlaylistCard title="Model questions" videos={models} done={l.completed} next={false} open={open} initiallyOpen={false} /> : null}
    </section>
  );
}

/** A syllabus topic with no lesson yet. */
export function SoonGroup({ title, first }: { title: string; first: boolean }) {
  return (
    <section className={'flex flex-wrap items-center justify-between gap-3 px-1 ' + (first ? 'mt-4' : 'mt-9')} aria-label={`${title}, coming soon`}>
      <div className="flex min-w-0 items-center gap-3">
        <Trophy tier={0} dim />
        <h3 className="min-w-0 font-clash text-[18px] font-medium leading-[1.35] text-[#A3A6AE] dark:text-[#6b6b6b]">{title}</h3>
      </div>
      <span className="rounded-full bg-[#F1F2F4] px-3 py-1 text-[12px] font-medium text-[#8A8A8A] dark:bg-white/[0.06] dark:text-[#7a7a7a]">Coming soon</span>
    </section>
  );
}

/** "Unit N" header with the unit's counts. */
export function PlaylistUnitHeader({ no, title, topics, videos, done }: { no: number; title: string; topics: number; videos: number; done: number }) {
  return (
    <div className="rounded-[20px] border border-[#AEB6F2] border-b-[5px] border-b-[#7C8BEA] bg-white px-6 pb-[18px] pt-[18px] text-center dark:border-[#3F51E0]/60 dark:bg-[#141414]">
      <p className="text-[13px] font-semibold text-[#3F51E0] dark:text-[#8ea4ff]">Unit {no}</p>
      <h2 className="mt-[10px] font-clash text-base font-medium leading-[1.3] text-[#111318] dark:text-white">{title}</h2>
      <p className="mt-[10px] text-[13px] text-[#5B5F6B] dark:text-[#a3a3a3]">
        {topics} {topics === 1 ? 'topic' : 'topics'} · {videos} {videos === 1 ? 'video' : 'videos'}
        {topics && done ? ` · ${done} done` : ''}
      </p>
    </div>
  );
}
