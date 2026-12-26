// /app/you: the learner's own page (Figma 537:664): semester card, Subject progress and Continue learning.
//
// Everything here is real: the programme and semesters (/api/programs), lessons done and access per subject
// (/api/courses/:slug), the lesson to go on with and the streak (/api/me/home). The Figma's activity chart, activity
// log and "days left" were sample numbers and are gone (2026-12-25): the server records none of them per learner.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '../lib/api';
import { semName, subjectIcon, useStudy } from '../lib/semester';
import { SITE, useSeo } from '../lib/seo';
import { Skeleton } from '../ui/Skeleton';
import type { Home, SubjectDetail } from '../lib/types';
import { subjectCourse, type CurriculumSubject, type Semester } from '../data/curriculum';

const card = 'border-solid border-border bg-card';

function SubjectIcon({ name }: { name: string }) {
  // The code glyph is a flipped instance in Figma (Component 1, -scale-y).
  if (name === 'code') return <img src="/app/you/subj-code.svg" alt="" className="h-[22.067px] w-[22.067px] -scale-y-100" />;
  const size = name === 'atom' ? 'h-[24px] w-[24px]' : 'h-[22px] w-[22px]';
  return <img src={`/app/you/subj-${name}.svg`} alt="" className={size} />;
}

// ---- semester card ---------------------------------------------------------

function Ring({ pct }: { pct: number }) {
  const r = 41.9282;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-[99.103px] w-[99.103px] shrink-0 max-sm:h-[42px] max-sm:w-[42px]">
      <svg viewBox="0 0 99.103 99.103" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="49.5515" cy="49.5515" r={r} fill="none" stroke="var(--brand-line)" strokeWidth="8.57622" className="dark:stroke-white/10" />
        {pct > 0 ? (
          <circle
            cx="49.5515"
            cy="49.5515"
            r={r}
            fill="none"
            stroke="var(--brand)"
            strokeWidth="8.57622"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - Math.min(pct, 100) / 100)}
          />
        ) : null}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[22.121px] font-medium text-text-primary max-sm:text-[10px]">{pct}%</span>
    </div>
  );
}

function SemesterPicker({ semesters, value, onChange }: { semesters: Semester[]; value: number; onChange: (no: number) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="relative z-30 shrink-0" ref={box}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex cursor-pointer items-center gap-[8.848px] whitespace-nowrap rounded-[20px] border-[0.885px] border-solid border-border bg-card px-[21.236px] py-[11.503px] text-center text-[12px] text-text-primary transition hover:bg-bg-secondary max-sm:gap-[5px] max-sm:rounded-2xl max-sm:border-[0.5px] max-sm:px-[12px] max-sm:py-[7px] max-sm:text-[11px]"
      >
        Change semester
        <img src="/app/you/chevron.svg" alt="" className={'h-[17.697px] w-[17.697px] transition max-sm:h-[10.5px] max-sm:w-[10.5px] dark:invert ' + (open ? '' : '-scale-y-100')} />
      </button>
      {open ? (
        <ul role="listbox" aria-label="Semester" className="absolute right-0 top-[calc(100%+8px)] max-h-[320px] w-[220px] overflow-auto rounded-2xl border border-border bg-card py-1.5 shadow-[0_12px_32px_rgba(15,30,74,0.12)]">
          {semesters.map((s) => (
            <li key={s.no} role="option" aria-selected={s.no === value}>
              <button
                type="button"
                onClick={() => { onChange(s.no); setOpen(false); }}
                className={
                  'flex w-full cursor-pointer flex-col px-4 py-2 text-left transition hover:bg-brand-soft ' +
                  (s.no === value ? 'bg-brand-soft' : '')
                }
              >
                <span className="text-[14px] font-medium text-text-primary">{semName(s)}</span>
                <span className="text-[12px] text-text-muted">{s.part}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}


// ---- subject progress --------------------------------------------------------

type Row = {
  key: string;
  title: string;
  icon: string;
  done: number;
  total: number;
  pct: number;
  state: 'open' | 'complete' | 'locked' | 'soon';
  to: string;
  current: boolean;
};

function SubjectRow({ r }: { r: Row }) {
  const meta =
    r.state === 'soon' ? (
      'Coming soon'
    ) : r.state === 'complete' ? (
      `${r.total} of ${r.total} topics · Completed`
    ) : r.state === 'locked' ? (
      `${r.done} of ${r.total} topics · Locked`
    ) : (
      `${r.done} of ${r.total} topics`
    );
  const muted = r.pct === 0 && r.state !== 'complete';
  const body = (
    <>
      <span className="flex h-[42.295px] w-[42.295px] shrink-0 items-center justify-center rounded-[12px] bg-brand-soft max-sm:h-[24px] max-sm:w-[24px] max-sm:rounded-[6.5px]">
        <span className="contents max-sm:flex max-sm:[zoom:0.55]"><SubjectIcon name={r.icon} /></span>
      </span>
      <span className="flex w-[220.67px] shrink-0 flex-col gap-[2.758px] pb-[2.758px] max-sm:w-auto max-sm:min-w-0 max-sm:flex-1 max-sm:gap-[1.5px] max-sm:pb-0">
        <span className={'py-[1.839px] text-[16.55px] font-medium max-sm:py-0 max-sm:text-[12.5px] max-sm:leading-[15px] ' + (muted ? 'text-[#4b5563] dark:text-white/70' : 'text-text-primary')}>{r.title}</span>
        <span className="text-[12.872px] text-text-muted max-sm:text-[10px] max-sm:leading-[12px]">{meta}</span>
      </span>
      <span className="relative h-[9.195px] min-w-[55.167px] flex-1 overflow-hidden rounded-[4.597px] bg-brand-soft max-sm:h-[4.5px] max-sm:w-[64px] max-sm:min-w-0 max-sm:flex-none max-sm:rounded-[2.25px]">
        {r.pct > 0 ? <span className="absolute inset-y-0 left-0 rounded-[4.597px] bg-brand max-sm:rounded-[2.25px]" style={{ width: `${r.pct}%` }} /> : null}
      </span>
      <span
        className={
          'shrink-0 py-[1.839px] text-right text-[15px] font-medium max-sm:w-[30px] max-sm:py-0 max-sm:text-[10px] ' +
          (r.state === 'complete' ? 'text-success' : muted ? 'text-text-muted' : 'text-text-primary')
        }
      >
        {r.pct}%
      </span>
      {!r.current && r.state !== 'complete' && r.state !== 'soon' ? (
        <span className="flex h-[34.939px] w-[34.939px] shrink-0 items-center justify-center rounded-2xl border-[0.919px] border-solid border-border transition group-hover:border-brand max-sm:h-[19px] max-sm:w-[19px] max-sm:border-[0.5px]">
          <img src="/app/you/row-arrow.svg" alt="" className="h-[16.55px] w-[16.55px] -scale-y-100 max-sm:h-[9px] max-sm:w-[9px] dark:invert" />
        </span>
      ) : null}
    </>
  );
  const row =
    'group flex w-full items-center gap-[16.55px] border-t-[0.919px] border-solid border-border px-[25.745px] py-[14.711px] max-sm:gap-[8.5px] max-sm:border-t-[0.5px] max-sm:px-[13.5px] max-sm:py-[8px] ' +
    (r.current ? 'bg-bg-secondary' : '');
  if (!r.to) return <div className={row}>{body}</div>;
  return (
    <Link to={r.to} className={row + ' transition hover:bg-bg-secondary'}>
      {body}
    </Link>
  );
}

function SubjectProgress({ rows, loading }: { rows: Row[]; loading: boolean }) {
  return (
    <section className={card + ' flex w-full flex-col overflow-hidden rounded-[20px] border-[0.919px] max-sm:rounded-[12px] max-sm:border-[0.5px]'}>
      <div className="flex w-full items-center justify-between px-[25.745px] pb-[14.711px] pt-[22.067px] max-sm:px-[13.5px] max-sm:pb-[8px] max-sm:pt-[12px]">
        <div className="flex flex-col gap-[1.839px]">
          <h2 className="m-0 pb-[2.758px] pt-[1.839px] text-[21.148px] font-medium text-text-primary max-sm:p-0 max-sm:text-[15px]">Subject progress</h2>
        </div>
      </div>
      {loading ? (
        <div aria-busy className="flex flex-col">
          {Array.from({ length: rows.length || 5 }, (_, i) => (
            <div key={i} className="border-t-[0.919px] border-solid border-border px-[25.745px] py-[14.711px] max-sm:border-t-[0.5px] max-sm:px-[13.5px] max-sm:py-[8px]">
              <Skeleton className="h-[48px] max-sm:h-[29px]" />
            </div>
          ))}
        </div>
      ) : (
        <div className="flex w-full flex-col">
          {rows.map((r) => <SubjectRow key={r.key} r={r} />)}
        </div>
      )}
    </section>
  );
}

// ---- continue learning -------------------------------------------------------

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function ContinueCard({ home }: { home?: Home }) {
  const c = home?.continue;
  const n = home?.next?.[0];
  const id = c?.lessonId ?? n?.lessonId;
  const ref = c ?? n;
  // The unit's lesson list carries the syllabus topic ("1.1"); same cache key as the player.
  const { data: unitDetail } = useQuery<SubjectDetail>(
    ref ? `subject:${ref.course.slug}/${ref.subject.slug}` : null,
    ref ? `/api/courses/${encodeURIComponent(ref.course.slug)}/subjects/${encodeURIComponent(ref.subject.slug)}` : '',
  );
  if (!home) return <Skeleton className="h-[321px] rounded-[20px] max-sm:h-[237px] max-sm:rounded-[12px]" />;
  const title = c?.title ?? n?.title;
  if (!id || !title) {
    return (
      <section className={card + ' flex flex-col rounded-[20px] border-[0.789px] p-[15.773px] max-sm:rounded-[12px] max-sm:border-[0.5px] max-sm:p-[10px]'}>
        <div className="relative h-[154.574px] overflow-hidden rounded-[12px] bg-brand px-[18.93px] pt-[20.5px] max-sm:h-[118px] max-sm:rounded-[12px] max-sm:px-[13.5px] max-sm:pt-[14.5px]">
          <span className="absolute right-[-39.16px] top-[-47.32px] h-[157.728px] w-[157.728px] rounded-full bg-white/[0.08] max-sm:right-[-24.5px] max-sm:top-[-30.5px] max-sm:h-[102px] max-sm:w-[102px]" />
          <p className="m-0 text-[11.83px] font-medium text-[#bbdefb] max-sm:text-[10px]">Topic</p>
          <p className="m-0 text-[31.546px] font-medium leading-[33.123px] text-white max-sm:text-[22.5px] max-sm:leading-[23.6px]">Start</p>
        </div>
        <div className="flex flex-col gap-px px-[4.732px] pb-[3.155px] pt-[16.561px] max-sm:px-[3px] max-sm:pb-[2px] max-sm:pt-[10.5px]">
          <p className="m-0 text-[11.041px] font-medium text-text-muted max-sm:text-[11px]">Continue learning</p>
          <h3 className="m-0 pb-[14.196px] pt-[5.52px] text-[18.139px] font-medium text-text-primary max-sm:pb-[9px] max-sm:pt-[3.5px] max-sm:text-[15px]">Pick your first topic</h3>
          <Link to="/app/topics" className="ns-btn ns-btn-sm w-full">
            Browse topics
          </Link>
        </div>
      </section>
    );
  }
  const course = c?.course ?? n!.course;
  const unit = c?.subject ?? n!.subject;
  const duration = c?.durationSeconds ?? n?.durationSeconds ?? 0;
  const position = c?.positionSeconds ?? 0;
  const pct = duration ? Math.min(100, (100 * position) / duration) : 0;
  const topic = unitDetail?.lessons.find((l) => l.id === id)?.topic;
  const href = `/app/watch/${id}`;
  return (
    <section className={card + ' relative isolate flex min-h-[321px] w-full flex-col rounded-[20px] border-[0.789px] p-[15.773px] max-sm:min-h-0 max-sm:rounded-[12px] max-sm:border-[0.5px] max-sm:p-[10px]'}>
      <div className="relative z-[2] h-[154.574px] w-full overflow-hidden rounded-[12px] bg-brand max-sm:h-[118px] max-sm:rounded-[12px]">
        <span className="absolute right-[-39.16px] top-[-47.32px] h-[157.728px] w-[157.728px] rounded-full bg-white/[0.08] max-sm:right-[-24.5px] max-sm:top-[-30.5px] max-sm:h-[102px] max-sm:w-[102px]" />
        <div className="absolute left-[18.93px] right-[70px] top-[20.5px] flex flex-col max-sm:left-[13.5px] max-sm:right-[50px] max-sm:top-[14.5px]">
          <p className="m-0 pb-[1.577px] pt-[0.789px] text-[11.83px] font-medium text-[#bbdefb] max-sm:pb-[1px] max-sm:pt-[0.5px] max-sm:text-[10px]">Topic</p>
          <p className="m-0 text-[31.546px] font-medium leading-[33.123px] text-white max-sm:text-[22.5px] max-sm:leading-[23.6px]">{topic || 'Next'}</p>
          <p className="m-0 truncate pb-[1.577px] pt-[6.309px] text-[14.984px] text-white max-sm:pb-[1px] max-sm:pt-[4.5px] max-sm:text-[12px]">{title}</p>
        </div>
        {duration ? (
          <span className="absolute bottom-[14.98px] left-[18.93px] rounded-[6.309px] bg-black/45 px-[7.886px] pb-[3.943px] pt-[3.155px] text-[11.041px] text-white max-sm:bottom-[13px] max-sm:left-[13.5px] max-sm:rounded-[4px] max-sm:px-[5px] max-sm:pb-[2.5px] max-sm:pt-[2px] max-sm:text-[9px]">
            {clock(Math.max(0, duration - position))}
          </span>
        ) : null}
        <span aria-hidden className="absolute bottom-[17.35px] right-[17.62px] h-[42.587px] w-[42.587px] max-sm:bottom-[11px] max-sm:right-[12px] max-sm:h-[27.5px] max-sm:w-[27.5px]">
          <img src="/app/you/continue-arrow.svg" alt="" className="h-full w-full" />
        </span>
        <span className="absolute bottom-0 left-0 right-[0.27px] h-[3.943px] bg-white/25">
          <span className="absolute inset-y-0 left-0 bg-white" style={{ width: `${Math.max(pct, 3)}%` }} />
        </span>
      </div>
      <div className="flex w-full flex-col gap-px px-[4.732px] pb-[3.155px] pt-[16.561px] max-sm:px-[3px] max-sm:pb-[2px] max-sm:pt-[10.5px]">
        <p className="m-0 text-[11.041px] font-medium text-text-muted max-sm:text-[11px]">Continue learning</p>
        <h3 className="m-0 pb-[2.366px] pt-[5.52px] text-[18.139px] font-medium text-text-primary max-sm:pb-[1.5px] max-sm:pt-[3.5px] max-sm:text-[15px]">{course.title}</h3>
        <p className="m-0 pb-[14.196px] pt-[0.789px] text-[12.618px] text-text-muted max-sm:pb-[9px] max-sm:pt-[0.5px] max-sm:text-[11px]">{topic ? `${topic} · ${unit.title}` : unit.title}</p>
        <Link to={href} data-no-press aria-label={`Continue: ${title}`} className="ns-btn ns-btn-sm w-full after:absolute after:inset-0 after:z-[3]">
          Continue
        </Link>
      </div>
    </section>
  );
}

// ---- page --------------------------------------------------------------------

export default function You() {
  useSeo({ title: `You · ${SITE}`, noindex: true });
  const { user, semesters, semester: sem, choose, courses, loading, home, currentCourse } = useStudy();
  const admin = user?.role === 'admin';

  const rows: Row[] = (sem?.subjects ?? []).map((x: CurriculumSubject, i) => {
    const c = subjectCourse(x, courses);
    const total = c ? c.subjects.reduce((n, s) => n + s.lessonCount, 0) : 0;
    const done = c ? c.subjects.reduce((n, s) => n + s.done, 0) : 0;
    const pct = total ? Math.round((100 * done) / total) : 0;
    const access = c ? c.owned || admin || c.pricePaisa === 0 : false;
    const state: Row['state'] = !c || !total ? 'soon' : !access ? 'locked' : done >= total ? 'complete' : 'open';
    return {
      key: `${x.code}-${i}`,
      title: x.title,
      icon: subjectIcon(x.title, i),
      done,
      total,
      pct,
      state,
      to: !c ? '' : state === 'locked' ? `/app/premium/${c.slug}` : `/app/courses/${c.slug}`,
      current: Boolean(c && c.slug === currentCourse),
    };
  });
  const semDone = rows.reduce((n, r) => n + r.done, 0);
  const semTotal = rows.reduce((n, r) => n + r.total, 0);
  const semPct = semTotal ? Math.round((100 * semDone) / semTotal) : 0;
  const name = sem ? semName(sem) : 'Semester';

  return (
    <div className="mx-auto w-[min(1168px,100%-32px)] pb-16 pt-[31px] max-sm:pb-10 max-sm:pt-[14px]">
      {/* Mobile (Figma 607:820): one row, ring · name · button, on a 11px-radius card. */}
      <section className="relative flex items-center gap-[26.545px] rounded-[20px] border-[0.885px] border-solid border-border bg-brand-soft px-[42.473px] py-[24.776px] max-sm:gap-[11px] max-sm:rounded-[12px] max-sm:border-[0.5px] max-sm:px-[16px] max-sm:py-[10px] max-[24rem]:flex-wrap">
        {/* The circles are clipped on their own layer, so the semester menu can drop below the card. */}
        <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
          <span className="absolute right-[-53.09px] top-[-106.18px] h-[336.242px] w-[336.242px] rounded-full bg-brand-soft max-sm:right-[-22px] max-sm:top-[-44px] max-sm:h-[139px] max-sm:w-[139px]" />
          <span className="absolute right-[212.36px] top-[35.39px] h-[265.455px] w-[265.455px] rounded-full bg-[rgba(106,170,251,0.1)] max-sm:right-[88px] max-sm:top-[15px] max-sm:h-[110px] max-sm:w-[110px]" />
        </span>
        <span className="relative"><Ring pct={semPct} /></span>
        <div className="relative flex min-w-0 flex-1 flex-col gap-[5.3px] max-sm:gap-[2px] max-[24rem]:basis-[60%]">
          <h1 className="ns-title max-sm:truncate max-sm:!text-[18px]">{name}</h1>
          <p className="m-0 py-[1.77px] text-[16px] text-brand-text max-sm:py-0 max-sm:text-[11px]">
            {loading ? '\u00a0' : [`${semDone} of ${semTotal} topics`, (home?.streak ?? 0) > 1 ? `${home!.streak}-day streak` : ''].filter(Boolean).join(' · ')}
          </p>
        </div>
        {semesters.length > 1 && sem ? <SemesterPicker semesters={semesters} value={sem.no} onChange={choose} /> : null}
      </section>

      <div className="mt-[30.35px] flex flex-col gap-[17px] lg:grid lg:grid-cols-[minmax(0,798fr)_348.269px] lg:items-start lg:gap-[23px] max-sm:mt-[12px] max-sm:gap-[12px]">
        <div className="min-w-0 max-lg:order-2"><SubjectProgress rows={rows} loading={loading} /></div>
        <div className="min-w-0"><ContinueCard home={home} /></div>
      </div>
    </div>
  );
}
