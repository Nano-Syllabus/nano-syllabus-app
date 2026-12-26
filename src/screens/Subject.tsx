// /app/courses/:slug/:subject, the Figma subject path (160:4045, dark
// 160:4402): the subject card on the left; on the right the unit header and
// a winding path of lessons, the current one marked by the mascot, with a
// floating search over topics and video segments. Lessons are the subject's real lessons.
import { UnitHeading } from './CoursePlaylist';
import { Link, useParams } from 'react-router-dom';
import { ErrorBox, NotFound } from '../components/bits';
import { Skeleton, SkeletonRows } from '../ui/Skeleton';
import { SegmentSearch } from '../components/SegmentSearch';
import { useQuery } from '../lib/api';
import { useAuth } from '../lib/auth';
import { SITE, useSeo } from '../lib/seo';
import type { CourseDetail, LessonSummary, SubjectDetail } from '../lib/types';
import { subjectIcon } from './Topics';
import { bestStars } from '../game/stars';

// Horizontal offsets of the path's stops, as drawn in the frame.
const ZIG = [0, 45, 101, 154, 101, 45];

// A topic's milestone (2026-12-14, user: "stars on the milestones … bronze silver gold"): 3 stars in the colour of the
// medal earned: 1 = bronze, 2 = silver, 3 = gold. Stars = the topic's best Red Pen play (40/70/90%); a finished
// lecture alone is bronze.
const MEDAL = ['', 'Bronze', 'Silver', 'Gold'];
const MEDAL_FILL = ['', '#c9773a', '#9aa6b8', '#f5b301'];
const MEDAL_EDGE = ['', '#9a5523', '#6f7b8e', '#c78a00'];
function MilestoneStars({ stars }: { stars: number }) {
  const n = Math.max(0, Math.min(3, stars));
  return (
    <span className="flex items-end gap-[3px]" role="img" aria-label={n ? `${MEDAL[n]}: ${n} of 3 stars` : 'No stars yet'} title={n ? `${MEDAL[n]} · ${n} of 3 stars` : 'Play Red Pen to earn stars'}>
      {[0, 1, 2].map((i) => (
        <svg key={i} viewBox="0 0 24 24" className={i === 1 ? 'h-[23px] w-[23px] -translate-y-[3px]' : 'h-[19px] w-[19px]'} aria-hidden>
          <path
            d="M12 2.6l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5L2.5 9.4l6.6-.8z"
            fill={i < n ? MEDAL_FILL[n] : 'currentColor'}
            stroke={i < n ? MEDAL_EDGE[n] : 'none'}
            strokeWidth="1.2"
            className={i < n ? '' : 'text-[#dedede] dark:text-white/15'}
          />
        </svg>
      ))}
    </span>
  );
}

export function Stop({ l, i, current, open, href, actions }: { l: LessonSummary; i: number; current: boolean; open: boolean; href: string; actions?: React.ReactNode }) {
  const filled = Math.max(bestStars(l.id)?.stars ?? 0, l.completed ? 1 : 0);
  return <PathStop title={l.title} i={i} filled={filled} done={l.completed} current={current} open={open} href={href} actions={actions} />;
}

/**
 * Under a topic on the path (2026-12-13, user's mock-up "Topics · C Programming"): "Lectures" and, when the studio
 * made one, "Play Red Pen" (the topic's own game). Both follow the lecture's access: locked → the buy link.
 */
export function TopicActions({ l, current, open, href }: { l: LessonSummary; current: boolean; open: boolean; href: string }) {
  const pill = 'inline-flex h-[30px] items-center gap-[6px] whitespace-nowrap rounded-full border px-[12px] text-[12.5px] font-medium leading-none transition hover:-translate-y-px max-sm:h-[44px] max-sm:px-[18px] max-sm:text-[18px]';
  const idle = 'border-border bg-card text-text-secondary hover:border-border';
  return (
    <span className="mt-[6px] flex flex-wrap gap-[6px] max-sm:gap-[10px]">
      <Link to={href} className={pill + ' ' + (current ? 'border-brand-line bg-card text-brand-text' : idle)} aria-label={`Lectures: ${l.title}${open ? '' : ', locked'}`}>
        <svg width="9" height="10" viewBox="0 0 9 11" aria-hidden className="max-sm:h-[12px] max-sm:w-[11px]"><path d="M0 0v11l9-5.5z" fill="currentColor" /></svg>
        Lectures
      </Link>
      {l.hasGame ? (
        <Link to={open ? `/games/red-pen?lesson=${l.id}` : href} className={pill + ' ' + (current ? 'border-[#f3b4b4] bg-card text-destructive dark:border-[#ff8a8a]/40' : idle)} aria-label={`Play Red Pen: ${l.title}${open ? '' : ', locked'}`}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="max-sm:h-[17px] max-sm:w-[17px]"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
          Play Red Pen
        </Link>
      ) : null}
    </span>
  );
}

/** One stop on the winding path. `external` links leave the SPA (e.g. /em/). */
export function PathStop({ title, i, filled, done, current, open, href, external, note, soon, actions }: { title: string; i: number; filled: number; done: boolean; current: boolean; open: boolean; href: string | null; external?: boolean; note?: string; soon?: boolean; actions?: React.ReactNode }) {
  const x = ZIG[i % ZIG.length];
  const label = (
    <span className="flex min-w-0 flex-col gap-[5px]">
      <MilestoneStars stars={filled} />
      <span className={'text-sm font-semibold leading-5 ' + (soon ? 'text-text-muted' : current ? 'text-brand-text' : done ? 'text-text-primary' : 'text-text-secondary')}>
        {title}
        {note ? <span className="ml-1.5 align-middle text-[11px] font-medium text-success">· {note}</span> : null}
        {!open && !soon ? <span className="ml-1.5 align-middle text-[11px] font-medium text-text-muted">· Locked</span> : null}
      </span>
      {soon ? <span className="w-max rounded-full bg-bg-secondary px-2 py-[1px] text-[11px] font-medium text-text-muted">Coming soon</span> : null}
    </span>
  );
  const node = (
    <>
      {current ? (
        <img src="/app/node-active.webp" width={123} height={101} alt="" className="h-[101px] w-[123px] shrink-0 transition group-hover:scale-105" />
      ) : (
        <span className="flex h-[101px] w-[123px] shrink-0 items-end justify-center pb-[2px]">
          <img
            src="/app/node-idle.webp"
            width={93}
            height={56}
            alt=""
            className={'h-[56px] w-[93px] transition ' + (soon ? 'opacity-45 grayscale dark:opacity-30' : 'group-hover:scale-105 ' + (done ? '[filter:sepia(1)_saturate(6)_hue-rotate(195deg)_brightness(0.95)]' : 'dark:opacity-60'))}
          />
        </span>
      )}
    </>
  );
  const body = (
    <>
      {node}
      {label}
    </>
  );
  const props = {
    className: 'group flex w-max max-w-full items-center gap-[21px] max-sm:gap-3' + (href ? '' : ' cursor-default'),
    'aria-current': current ? ('step' as const) : undefined,
    'aria-label': `${title}${soon ? ', coming soon' : done ? ', done' : current ? ', up next' : ''}${open || soon ? '' : ', locked'}`,
  };
  // With actions (Lectures · Play Red Pen) only those buttons are clickable; the stop itself is not a link.
  if (actions && href && !external) {
    return (
      <li className="relative pl-[min(var(--zig),22vw)] max-sm:pl-[calc(var(--zig)*0.5)]" style={{ '--zig': `${x}px` } as React.CSSProperties}>
        {/* only the buttons open things (user 2026-12-14): the node and the title are not links */}
        <div className="flex w-max max-w-full cursor-default items-center gap-[21px]" aria-current={props['aria-current']}>
          <span className="shrink-0" aria-hidden>{node}</span>
          <span className="flex min-w-0 flex-col">
            <span className="min-w-0" aria-label={props['aria-label']}>{label}</span>
            {actions}
          </span>
        </div>
      </li>
    );
  }
  return (
    <li className="relative pl-[min(var(--zig),22vw)] max-sm:pl-[calc(var(--zig)*0.5)]" style={{ '--zig': `${x}px` } as React.CSSProperties}>
      {!href ? <div {...props}>{body}</div> : external ? <a href={href} {...props}>{body}</a> : <Link to={href} {...props}>{body}</Link>}
    </li>
  );
}

/** The subject card on the left of the path (frame 160:4045). */
export function SubjectCard({ hero, title, pct, summary, total, exercises, exerciseWord = 'Exercise', topics, unlock, children }: { hero: string; title: string; pct: number; summary: string; total: number; exercises?: number; exerciseWord?: string; topics?: number; unlock: string | null; children?: React.ReactNode }) {
  return (
    <section className="rounded-[20px] border-[0.75px] border-border bg-card px-6 pb-7 pt-4 md:sticky md:top-[85px] max-sm:mx-[7px] max-sm:grid max-sm:min-h-[118px] max-sm:grid-cols-[81.3px_minmax(0,1fr)] max-sm:content-start max-sm:gap-x-[17.76px] max-sm:gap-y-[8.09px] max-sm:rounded-[20px] max-sm:border-[0.514px] max-sm:pb-[8.2px] max-sm:pl-[21.7px] max-sm:pr-[9.3px] max-sm:pt-[12.5px]">
      <img src={hero} width={119} height={104} alt="" className={'h-[88px] w-[100px] object-contain object-left max-sm:row-span-2 max-sm:h-[71px] max-sm:w-[81.3px] max-sm:opacity-80 ' + (hero.includes('ic-') ? 'mix-blend-multiply dark:mix-blend-screen dark:invert dark:hue-rotate-180' : '')} />
      <div className="mt-3 flex items-baseline justify-between gap-4 max-sm:col-start-2 max-sm:mt-0">
        <h1 className="ns-title min-w-0 !text-[22px] max-sm:!text-[18px]">{title}</h1>
        <span className="shrink-0 text-lg font-semibold text-brand-text max-sm:hidden">{pct}%</span>
      </div>
      {summary ? <p className="mb-0 mt-2 max-w-[414px] text-[15px] leading-6 text-text-secondary max-sm:col-start-2 max-sm:mt-0 max-sm:text-[13px] max-sm:leading-[18px]">{summary}</p> : null}
      <span className="hidden text-center text-[11.5px] font-semibold leading-[19.1px] text-brand-text max-sm:col-start-1 max-sm:row-start-3 max-sm:block max-sm:self-center">{pct}% complete</span>
      <div className="mt-[15px] inline-flex h-[38px] max-w-full items-center whitespace-nowrap rounded-full bg-bg-secondary px-3 text-xs text-text-primary max-sm:col-start-2 max-sm:row-start-3 max-sm:mt-0 max-sm:h-[30px] max-sm:w-max max-sm:px-[10px] max-sm:text-[11.5px] max-[24rem]:col-span-2 max-[24rem]:col-start-1 max-[24rem]:row-start-4">
        <span className="flex items-center gap-[6px] max-sm:gap-[4.48px]">
          <span className="flex h-[23px] w-[21px] items-center justify-center rounded-full bg-brand dark:bg-white max-sm:h-[12.4px] max-sm:w-[11.5px]">
            <svg width="9" height="11" viewBox="0 0 9 11" aria-hidden className="max-sm:h-[6px] max-sm:w-[5px]"><path d="M0 0v11l9-5.5z" className="fill-white dark:fill-[#141414]" /></svg>
          </span>
          {total} {total === 1 ? 'Lesson' : 'Lessons'}
        </span>
        <span className="mx-[6px] h-7 w-px bg-[#d7daed] dark:bg-white/20 max-sm:mx-[5px] max-sm:h-[15.5px] max-sm:w-[0.48px]" />
        <span className="flex items-center gap-[6px] max-sm:gap-[4.48px]">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden className="text-text-primary max-sm:h-[12.4px] max-sm:w-[11.5px]"><path fill="currentColor" d="M2 9h3V7h2v10H5v-2H2zm20 0h-3V7h-2v10h2v-2h3zM9 11h6v2H9z" /></svg>
          {topics !== undefined ? `${topics} ${topics === 1 ? 'Topic' : 'Topics'}` : `${exercises ?? 0} ${exercises === 1 ? exerciseWord : exerciseWord + 's'}`}
        </span>
      </div>
      {unlock ? (
        <Link to={unlock} className="ns-btn mt-6 w-full max-sm:col-span-2 max-sm:mt-1">
          Unlock the full subject
        </Link>
      ) : null}
      {children}
    </section>
  );
}

export default function Subject() {
  const { slug = '', subject = '' } = useParams();
  const { user } = useAuth();
  const { data: s, error } = useQuery<SubjectDetail>(
    `subject:${slug}/${subject}`,
    `/api/courses/${encodeURIComponent(slug)}/subjects/${encodeURIComponent(subject)}`,
  );
  const { data: course } = useQuery<CourseDetail>(`course:${slug}`, `/api/courses/${encodeURIComponent(slug)}`);
  useSeo({ title: `${s?.title ?? 'Subject'} · ${SITE}`, noindex: true });
  if (error?.status === 404) return <NotFound />;
  if (error) return <main className="mx-auto w-[min(1168px,100%-32px)] py-16"><ErrorBox message={error.message} retry={() => location.reload()} /></main>;
  if (!s) {
    return (
      <div key="loading" aria-busy className="mx-auto grid w-[min(1168px,100%-32px)] gap-x-[62px] gap-y-10 pb-28 pt-8 md:grid-cols-[360px_minmax(0,1fr)]">
        <Skeleton className="h-[332px] rounded-[20px] max-sm:h-[190px]" />
        <div className="grid gap-3"><Skeleton className="h-[56px] rounded-[20px]" /><SkeletonRows n={3} className="h-[230px] rounded-[20px]" /></div>
      </div>
    );
  }

  const has = s.owned || user?.role === 'admin';
  const canOpen = (l: LessonSummary) => has || l.isPreview;
  const total = s.lessons.length;
  const done = s.lessons.filter((l) => l.completed).length;
  const pct = total ? Math.round((100 * done) / total) : 0;
  const exercises = s.lessons.filter((l) => l.kind === 'interactive').length;
  const current = s.lessons.find((l) => !l.completed && canOpen(l)) ?? null;
  const unitNo = Math.max(1, (course?.subjects.findIndex((x) => x.slug === s.slug) ?? 0) + 1);
  const summary = s.description || s.lessons.slice(0, 3).map((l) => l.title).join(', ');
  const premium = `/app/premium/${slug}`;
  const icon = subjectIcon(s.title, unitNo - 1);
  const hero = icon.includes('ic-physics') ? '/app/subject-hero.webp' : icon;

  return (
    <div className="mx-auto grid w-[min(1168px,100%-32px)] items-start gap-x-[62px] gap-y-10 pb-28 pt-8 max-md:pt-8 md:grid-cols-[360px_minmax(0,1fr)]">
      <SubjectCard hero={hero} title={s.title} pct={pct} summary={summary} total={total} exercises={exercises} unlock={!has && course && course.pricePaisa > 0 ? premium : null} />

      <section className="relative min-w-0">
        {total ? <SegmentSearch lessons={s.lessons} current={current} canOpen={canOpen} premium={premium} /> : null}
        <UnitHeading no={unitNo} title={s.title.replace(/^Unit \d+\s*·\s*/, '')} />
        {total === 0 ? (
          <p className="mt-16 text-center text-sm text-text-muted">Lessons for this subject are on the way.</p>
        ) : (
          <ol className="mt-[92px] space-y-[64px] max-md:mt-12 max-md:space-y-10 pl-[42px] max-sm:pl-0">
            {s.lessons.map((l, i) => (
              <Stop key={l.id} l={l} i={i} current={current?.id === l.id} open={canOpen(l)} href={canOpen(l) ? `/app/watch/${l.id}` : premium} />
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
