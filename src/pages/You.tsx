// /app/you: the learner's own page (Figma 537:664). Semester card, Learning
// overview chart, Subject progress, Continue learning and Activity log.
//
// Real data: the learner's programme and semesters (/api/programs), per-subject
// lesson progress and access (/api/courses/:slug), the continue lesson
// (/api/me/home + /api/lessons/:id).
// Mock data (the server has no endpoint for it yet; everything mock is in the
// MOCK_* constants below): the chart's daily activity, the "Activities
// completed" total, days of access left per subject, and the activity log.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '../lib/api';
import { semName, subjectIcon, useStudy } from '../lib/semester';
import { SITE, useSeo } from '../lib/seo';
import type { Home, SubjectDetail } from '../lib/types';
import { subjectCourse, type CurriculumSubject, type Semester } from '../data/curriculum';

// ---------------------------------------------------------------------------
// MOCK data. Replace each with an API field once the server records it.

/** Activities per half-day point, Sun → Sat (13 points). Values from the Figma chart. */
const MOCK_WEEK = {
  activities: [21, 35, 28, 12, 32, 48, 36, 14, 40, 30, 42, 22, 40],
  progress: [16, 26, 35, 12, 34, 44, 28, 22, 36, 26, 30, 14, 32],
  total: 120,
};
const MOCK_MONTH = {
  activities: [18, 26, 31, 22, 38, 29, 44, 35, 27, 41, 33, 46, 39],
  progress: [12, 15, 19, 17, 22, 24, 27, 26, 29, 31, 33, 36, 40],
  total: 482,
};
/** Days of access left: no expiry is stored yet, so a stable number per subject code. */
function mockDaysLeft(code: string) {
  let h = 0;
  for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return 5 + (h % 120);
}
type Activity = { icon: 'check' | 'target' | 'bolt' | 'clock-purple' | 'clock-red'; title: string; sub: string; time: string };
const MOCK_ACTIVITY: { day: string; items: Activity[] }[] = [
  {
    day: 'TODAY',
    items: [
      { icon: 'check', title: 'Completed Topic 1.1 System software', sub: 'Computer Programming', time: '2:14 PM' },
      { icon: 'target', title: 'Solved 5 problems', sub: 'Mathematics I', time: '11:40 AM' },
      { icon: 'bolt', title: 'Reached a 3 day streak', sub: 'Keep it going', time: '9:05 AM' },
    ],
  },
  {
    day: 'YESTERDAY',
    items: [
      { icon: 'check', title: 'Completed Topic 1.2 Programming basics', sub: 'Computer Programming', time: '6:30 PM' },
      { icon: 'clock-purple', title: 'Studied for 42 minutes', sub: 'Physics', time: '4:10 PM' },
      { icon: 'clock-red', title: 'Communication Skills access ended', sub: 'Renew to keep your progress', time: '12:00 AM' },
    ],
  },
];
// ---------------------------------------------------------------------------

const card = 'border-solid border-[#e1e6f0] bg-white dark:border-white/10 dark:bg-[#1b1b1b]';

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
        <circle cx="49.5515" cy="49.5515" r={r} fill="none" stroke="#DCE4FB" strokeWidth="8.57622" className="dark:stroke-white/10" />
        {pct > 0 ? (
          <circle
            cx="49.5515"
            cy="49.5515"
            r={r}
            fill="none"
            stroke="#3D5AFE"
            strokeWidth="8.57622"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - Math.min(pct, 100) / 100)}
          />
        ) : null}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[22.121px] font-medium text-[#0b3d2e] max-sm:text-[10px] dark:text-[#dae7e0]">{pct}%</span>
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
        className="flex cursor-pointer items-center gap-[8.848px] whitespace-nowrap rounded-[26.545px] border-[0.885px] border-solid border-[#cfe0f0] bg-white px-[21.236px] py-[11.503px] text-center text-[12px] text-[#0b3d2e] transition hover:bg-[#f7faff] max-sm:gap-[5px] max-sm:rounded-[16px] max-sm:border-[0.5px] max-sm:px-[12px] max-sm:py-[7px] max-sm:text-[11px] dark:border-white/15 dark:bg-[#1b1b1b] dark:text-[#dae7e0]"
      >
        Change semester
        <img src="/app/you/chevron.svg" alt="" className={'h-[17.697px] w-[17.697px] transition max-sm:h-[10.5px] max-sm:w-[10.5px] dark:invert ' + (open ? '' : '-scale-y-100')} />
      </button>
      {open ? (
        <ul role="listbox" aria-label="Semester" className="absolute right-0 top-[calc(100%+8px)] max-h-[320px] w-[220px] overflow-auto rounded-[16px] border border-[#e1e6f0] bg-white py-1.5 shadow-[0_12px_32px_rgba(15,30,74,0.12)] dark:border-white/10 dark:bg-[#1f1f1f]">
          {semesters.map((s) => (
            <li key={s.no} role="option" aria-selected={s.no === value}>
              <button
                type="button"
                onClick={() => { onChange(s.no); setOpen(false); }}
                className={
                  'flex w-full cursor-pointer flex-col px-4 py-2 text-left transition hover:bg-[#f1f6ff] dark:hover:bg-white/5 ' +
                  (s.no === value ? 'bg-[#f1f6ff] dark:bg-white/5' : '')
                }
              >
                <span className="text-[14px] font-medium text-[#0f1e4a] dark:text-white">{semName(s)}</span>
                <span className="text-[12px] text-[#6b7280]">{s.part}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}


// ---- learning overview -------------------------------------------------------

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Chart geometry: desktop (Figma 537:664) and the phone chart (Figma 607:820, its 296x93 scaled up to read). */
function chartMetrics(W: number) {
  if (W < 480) {
    return {
      H: 134, top: 22, unit: 2.1, axisX: 20, axisFS: 10, axisDy: 3.5,
      left: 34, right: 12, gridX0: 24, gridX1: W - 6, guideY0: 14, guideY1: 110,
      lw: 2.4, dotR: 4, dotW: 2, tipY: 0, tipH: 14, tipR: 5, tipFS: 8, tipTextY: 9.8, tipMin: 72, charW: 4.2,
      dayY: 129, dash: '1.2 2.4', guideW: 1,
    };
  }
  return {
    H: 203.835, top: 40.03, unit: 3.18492, axisX: 35.1, axisFS: 12.74, axisDy: 4.4,
    left: 54.6, right: Math.max(18, W * 0.0482), gridX0: Math.max(44, W * 0.0675), gridX1: W - W * 0.0241, guideY0: 25.48, guideY1: 167.43,
    lw: 3.71162, dotR: 6.36985, dotW: 3.18492, tipY: 7.17, tipH: 20, tipR: 7.4321, tipFS: 8.889, tipTextY: 20.2, tipMin: 95.5555, charW: 5.1,
    dayY: 196.5, dash: '1.77446 3.54891', guideW: 1.36497,
  };
}

/** The Figma curves: horizontal tangents at every point, control points 44% of a step in. */
function curve(xs: number[], ys: number[]) {
  let d = `M${xs[0]} ${ys[0]}`;
  for (let i = 1; i < xs.length; i++) {
    const k = (xs[i] - xs[i - 1]) * 0.44;
    d += ` C${xs[i - 1] + k} ${ys[i - 1]} ${xs[i] - k} ${ys[i]} ${xs[i]} ${ys[i]}`;
  }
  return d;
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(755.316);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function Chart({ range }: { range: 'week' | 'month' }) {
  const data = range === 'week' ? MOCK_WEEK : MOCK_MONTH;
  const labels = useMemo(() => {
    if (range === 'week') return DAYS;
    const now = Date.now();
    return Array.from({ length: 7 }, (_, i) => new Date(now - (6 - i) * 5 * 86400000).toLocaleDateString('en', { month: 'short', day: 'numeric' }));
  }, [range]);
  const today = range === 'week' ? new Date().getDay() * 2 : 12;
  const [sel, setSel] = useState(today);
  useEffect(() => setSel(today), [today]);
  const [box, W] = useWidth<HTMLDivElement>();
  const m = chartMetrics(W);
  const yOf = (v: number) => m.top + (50 - Math.max(0, Math.min(55, v))) * m.unit;
  const { left, right, gridX0, gridX1 } = m;
  const step = (W - left - right) / 12;
  const xs = data.activities.map((_, i) => left + i * step);
  const pick = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    const i = Math.round((clientX - r.left - left) / step);
    setSel(Math.max(0, Math.min(12, i)));
  };
  const x = xs[sel];
  const label = sel % 2 === 0 ? labels[sel / 2] : `${labels[(sel - 1) / 2]}–${labels[(sel + 1) / 2]}`;
  const tip = `${label} · ${data.activities[sel]} activities`;
  const tipW = Math.max(m.tipMin, tip.length * m.charW + 14);
  const tipX = Math.max(2, Math.min(W - tipW - 2, x - tipW / 2));
  return (
    <div
      ref={box}
      className="relative h-[203.835px] w-[calc(100%-42.7px)] max-sm:h-[134px] max-sm:w-[calc(100%-16px)]"
      onPointerMove={(e) => pick(e.clientX)}
      onPointerLeave={() => setSel(today)}
    >
      <svg width={W} height={m.H} className="block overflow-visible" role="img" aria-label={`Learning activity this ${range}`}>
        <defs>
          <linearGradient id="you-activity" x1="0" y1={yOf(50)} x2="0" y2={yOf(10)} gradientUnits="userSpaceOnUse">
            <stop stopColor="#E5605F" />
            <stop offset="1" stopColor="#8E5BAE" />
          </linearGradient>
        </defs>
        {[50, 40, 30, 20, 10].map((v) => (
          <g key={v}>
            <line x1={gridX0} x2={gridX1} y1={yOf(v)} y2={yOf(v)} stroke="#EDEFF4" strokeWidth="0.909978" className="dark:stroke-white/10" />
            <text x={m.axisX} y={yOf(v) + m.axisDy} textAnchor="end" fontSize={m.axisFS} fill="#9CA3AF">{v}</text>
          </g>
        ))}
        <line x1={x} x2={x} y1={m.guideY0} y2={m.guideY1} stroke="#C9D2E8" strokeWidth={m.guideW} strokeDasharray={m.dash} />
        <path d={curve(xs, data.progress.map(yOf))} fill="none" stroke="#A5D0FA" strokeWidth={m.lw} strokeLinecap="round" />
        <path d={curve(xs, data.activities.map(yOf))} fill="none" stroke="url(#you-activity)" strokeWidth={m.lw} strokeLinecap="round" />
        <circle cx={x} cy={yOf(data.activities[sel])} r={m.dotR} fill="white" stroke="#8E5BAE" strokeWidth={m.dotW} />
        <circle cx={x} cy={yOf(data.progress[sel])} r={m.dotR} fill="white" stroke="#6FB1F2" strokeWidth={m.dotW} />
        <rect x={tipX} y={m.tipY} width={tipW} height={m.tipH} rx={m.tipR} fill="#0F1E4A" />
        <text x={tipX + tipW / 2} y={m.tipTextY} textAnchor="middle" fontSize={m.tipFS} fill="white">{tip}</text>
        {labels.map((d, i) => (
          <text key={d + i} x={xs[i * 2]} y={m.dayY} textAnchor="middle" fontSize={m.axisFS} fill={i * 2 === sel || (sel % 2 === 1 && i * 2 === sel - 1) ? '#0F1E4A' : '#9CA3AF'} className={i * 2 === sel ? 'dark:fill-white' : ''}>
            {d}
          </text>
        ))}
      </svg>
    </div>
  );
}

function LearningOverview({ semesterPct }: { semesterPct: number }) {
  const [range, setRange] = useState<'week' | 'month'>('week');
  const total = range === 'week' ? MOCK_WEEK.total : MOCK_MONTH.total;
  const tab = (r: 'week' | 'month', label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={range === r}
      onClick={() => setRange(r)}
      className={
        'flex cursor-pointer items-center justify-center rounded-[16.702px] px-[14.847px] pb-[7.423px] pt-[6.495px] text-center text-[13.919px] transition max-sm:rounded-[8px] max-sm:px-[9px] max-sm:pb-[4px] max-sm:pt-[3.5px] max-sm:text-[11px] ' +
        (range === r ? 'bg-white font-medium text-[#0f1e4a] drop-shadow-[0px_0.928px_0.928px_rgba(0,0,0,0.06)] dark:bg-[#2a2a2a] dark:text-white' : 'text-[#6b7280] hover:text-[#0f1e4a] dark:hover:text-white')
      }
    >
      {label}
    </button>
  );
  return (
    <section className={card + ' flex w-full flex-col items-center gap-[5.567px] overflow-hidden rounded-[24.126px] border-[0.928px] max-sm:gap-[2.5px] max-sm:rounded-[11px] max-sm:border-[0.5px]'}>
      <div className="flex w-full flex-wrap items-start justify-between gap-y-[14.847px] px-[25.981px] pb-[3.712px] pt-[22.27px] max-sm:items-center max-sm:px-[12px] max-sm:pb-[2px] max-sm:pt-[10px]">
        <h2 className="m-0 pb-[2.784px] pt-[1.856px] text-[21.342px] font-medium text-[#0f1e4a] max-sm:p-0 max-sm:text-[14px] dark:text-white">Learning overview</h2>
        <div role="tablist" aria-label="Range" className="flex rounded-[20.414px] bg-[#f0f2f8] p-[3.712px] max-sm:rounded-[9.5px] max-sm:p-[2px] dark:bg-white/5">
          {tab('week', 'Week')}
          {tab('month', 'Month')}
        </div>
      </div>
      <Chart range={range} />
      <div className="flex w-full border-t-[0.928px] border-solid border-[#e8e8e3] max-sm:border-t-[0.5px] dark:border-white/10">
        <div className="flex h-[59px] w-[410px] max-w-full items-center justify-center gap-[7.423px] border-r-[0.928px] border-solid border-[#e8e8e3] px-[9.279px] max-sm:h-[34px] max-sm:w-[51.5%] max-sm:gap-[4px] max-sm:border-r-[0.5px] max-sm:px-[4px] dark:border-white/10">
          <span className="h-[11.135px] w-[11.135px] shrink-0 rounded-[5.567px] max-sm:h-[6px] max-sm:w-[6px] bg-gradient-to-b from-[#e5605f] to-[#8e5bae]" />
          <span className="pb-[1.856px] pt-[0.928px] text-[14.847px] text-[#6b7280] max-sm:p-0 max-sm:text-[11px]">Activities completed</span>
          <span className="pb-[1.856px] pt-[0.928px] text-[14.847px] font-medium text-[#0f1e4a] max-sm:p-0 max-sm:text-[11px] dark:text-white">{total}</span>
        </div>
        <div className="flex h-[59px] flex-1 items-center justify-center gap-[7.423px] max-sm:h-[34px] max-sm:gap-[4px] max-sm:px-[4px]">
          <span className="h-[11.135px] w-[11.135px] shrink-0 rounded-[5.567px] max-sm:h-[6px] max-sm:w-[6px] bg-[#a5d0fa]" />
          <span className="pb-[1.856px] pt-[0.928px] text-[14.847px] text-[#6b7280] max-sm:p-0 max-sm:text-[11px]">Semester progress</span>
          <span className="pb-[1.856px] pt-[0.928px] text-[14.847px] font-medium text-[#0f1e4a] max-sm:p-0 max-sm:text-[11px] dark:text-white">{semesterPct}%</span>
        </div>
      </div>
    </section>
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
  days: number;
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
      <>
        {`${r.done} of ${r.total} topics · `}
        <span className={r.days <= 7 ? 'text-[#b93434]' : ''}>{r.days} days left</span>
      </>
    );
  const muted = r.pct === 0 && r.state !== 'complete';
  const body = (
    <>
      <span className="flex h-[42.295px] w-[42.295px] shrink-0 items-center justify-center rounded-[11.953px] bg-[#e6eeff] max-sm:h-[24px] max-sm:w-[24px] max-sm:rounded-[6.5px] dark:bg-[#26304d]">
        <span className="contents max-sm:flex max-sm:[zoom:0.55]"><SubjectIcon name={r.icon} /></span>
      </span>
      <span className="flex w-[220.67px] shrink-0 flex-col gap-[2.758px] pb-[2.758px] max-sm:w-auto max-sm:min-w-0 max-sm:flex-1 max-sm:gap-[1.5px] max-sm:pb-0">
        <span className={'py-[1.839px] text-[16.55px] font-medium max-sm:py-0 max-sm:text-[12.5px] max-sm:leading-[15px] ' + (muted ? 'text-[#4b5563] dark:text-white/70' : 'text-[#0f1e4a] dark:text-white')}>{r.title}</span>
        <span className="text-[12.872px] text-[#6b7280] max-sm:text-[10px] max-sm:leading-[12px]">{meta}</span>
      </span>
      <span className="relative h-[9.195px] min-w-[55.167px] flex-1 overflow-hidden rounded-[4.597px] bg-[#eceff8] max-sm:h-[4.5px] max-sm:w-[64px] max-sm:min-w-0 max-sm:flex-none max-sm:rounded-[2.25px] dark:bg-white/10">
        {r.pct > 0 ? <span className="absolute inset-y-0 left-0 rounded-[4.597px] bg-[#5b73fd] max-sm:rounded-[2.25px]" style={{ width: `${r.pct}%` }} /> : null}
      </span>
      <span
        className={
          'shrink-0 py-[1.839px] text-right text-[15px] font-medium max-sm:w-[30px] max-sm:py-0 max-sm:text-[10px] ' +
          (r.state === 'complete' ? 'text-[#0f9d58]' : muted ? 'text-[#6b7280]' : 'text-[#0f1e4a] dark:text-white')
        }
      >
        {r.pct}%
      </span>
      {!r.current && r.state !== 'complete' && r.state !== 'soon' ? (
        <span className="flex h-[34.939px] w-[34.939px] shrink-0 items-center justify-center rounded-[17.47px] border-[0.919px] border-solid border-[#d5daea] transition group-hover:border-[#3d5afe] max-sm:h-[19px] max-sm:w-[19px] max-sm:border-[0.5px] dark:border-white/15">
          <img src="/app/you/row-arrow.svg" alt="" className="h-[16.55px] w-[16.55px] -scale-y-100 max-sm:h-[9px] max-sm:w-[9px] dark:invert" />
        </span>
      ) : null}
    </>
  );
  const row =
    'group flex w-full items-center gap-[16.55px] border-t-[0.919px] border-solid border-[#eef0f6] px-[25.745px] py-[14.711px] max-sm:gap-[8.5px] max-sm:border-t-[0.5px] max-sm:px-[13.5px] max-sm:py-[8px] dark:border-white/[0.06] ' +
    (r.current ? 'bg-[#f6f8ff] dark:bg-white/[0.04]' : '');
  if (!r.to) return <div className={row}>{body}</div>;
  return (
    <Link to={r.to} className={row + ' transition hover:bg-[#f6f8ff] dark:hover:bg-white/[0.04]'}>
      {body}
    </Link>
  );
}

function SubjectProgress({ name, rows, loading }: { name: string; rows: Row[]; loading: boolean }) {
  const [byExpiry, setByExpiry] = useState(false);
  const rank = (r: Row) => (r.state === 'open' ? r.days : r.state === 'locked' ? 1000 : r.state === 'complete' ? 2000 : 3000);
  const shown = byExpiry ? [...rows].sort((a, b) => rank(a) - rank(b)) : rows;
  return (
    <section className={card + ' flex w-full flex-col overflow-hidden rounded-[23.906px] border-[0.919px] max-sm:rounded-[12.5px] max-sm:border-[0.5px]'}>
      <div className="flex w-full items-center justify-between px-[25.745px] pb-[14.711px] pt-[22.067px] max-sm:px-[13.5px] max-sm:pb-[8px] max-sm:pt-[12px]">
        <div className="flex flex-col gap-[1.839px]">
          <h2 className="m-0 pb-[2.758px] pt-[1.839px] text-[21.148px] font-medium text-[#0f1e4a] max-sm:p-0 max-sm:text-[15px] dark:text-white">Subject progress</h2>
          <p className="m-0 pb-[1.839px] pt-[0.919px] text-[13.792px] text-[#6b7280] max-sm:text-[11px]">
            {name} · {rows.length} subject{rows.length === 1 ? '' : 's'}
          </p>
        </div>
        <button
          type="button"
          aria-pressed={byExpiry}
          onClick={() => setByExpiry((v) => !v)}
          className="flex cursor-pointer items-center gap-[3.678px] px-[5.517px] py-[0.919px] text-center text-[13.792px] font-medium text-[#3d5afe] hover:underline max-sm:text-[11px]"
        >
          {byExpiry ? 'Curriculum order' : 'Sort by expiry'}
          <span className="h-[16.55px] w-[16.55px] max-sm:hidden" aria-hidden />
        </button>
      </div>
      {loading ? (
        <div aria-busy className="h-[360px] animate-pulse border-t-[0.919px] border-[#eef0f6] bg-[#f6f8ff] dark:border-white/[0.06] dark:bg-white/5" />
      ) : (
        <div className="flex w-full flex-col">
          {shown.map((r) => <SubjectRow key={r.key} r={r} />)}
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
  if (!home) return <div aria-busy className={card + ' h-[321px] animate-pulse rounded-[20.505px] border-[0.789px]'} />;
  const title = c?.title ?? n?.title;
  if (!id || !title) {
    return (
      <section className={card + ' flex flex-col rounded-[20.505px] border-[0.789px] p-[15.773px] max-sm:rounded-[13px] max-sm:border-[0.5px] max-sm:p-[10px]'}>
        <div className="relative h-[154.574px] overflow-hidden rounded-[14.196px] bg-[#1565c0] px-[18.93px] pt-[20.5px] max-sm:h-[118px] max-sm:rounded-[9px] max-sm:px-[13.5px] max-sm:pt-[14.5px]">
          <span className="absolute right-[-39.16px] top-[-47.32px] h-[157.728px] w-[157.728px] rounded-full bg-white/[0.08] max-sm:right-[-24.5px] max-sm:top-[-30.5px] max-sm:h-[102px] max-sm:w-[102px]" />
          <p className="m-0 text-[11.83px] font-medium text-[#bbdefb] max-sm:text-[10px]">Topic</p>
          <p className="m-0 text-[31.546px] font-medium leading-[33.123px] text-white max-sm:text-[22.5px] max-sm:leading-[23.6px]">Start</p>
        </div>
        <div className="flex flex-col gap-px px-[4.732px] pb-[3.155px] pt-[16.561px] max-sm:px-[3px] max-sm:pb-[2px] max-sm:pt-[10.5px]">
          <p className="m-0 text-[11.041px] font-medium text-[#6b7280] max-sm:text-[11px]">Continue learning</p>
          <h3 className="m-0 pb-[14.196px] pt-[5.52px] text-[18.139px] font-medium text-[#0f1e4a] max-sm:pb-[9px] max-sm:pt-[3.5px] max-sm:text-[15px] dark:text-white">Pick your first topic</h3>
          <Link to="/app/topics" className="flex w-full items-center justify-center rounded-[22.082px] bg-[#3d5afe] pb-[12.618px] pt-[11.83px] text-[10.489px] text-white transition hover:bg-[#2f4ae6] max-sm:rounded-[14px] max-sm:pb-[8.5px] max-sm:pt-[8px] max-sm:text-[12px]">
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
    <section className={card + ' isolate flex min-h-[321px] w-full flex-col rounded-[20.505px] border-[0.789px] p-[15.773px] max-sm:min-h-0 max-sm:rounded-[13px] max-sm:border-[0.5px] max-sm:p-[10px]'}>
      <div className="relative z-[2] h-[154.574px] w-full overflow-hidden rounded-[14.196px] bg-[#1565c0] max-sm:h-[118px] max-sm:rounded-[9px]">
        <span className="absolute right-[-39.16px] top-[-47.32px] h-[157.728px] w-[157.728px] rounded-[78.864px] bg-white/[0.08] max-sm:right-[-24.5px] max-sm:top-[-30.5px] max-sm:h-[102px] max-sm:w-[102px]" />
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
        <Link to={href} aria-label={`Play ${title}`} className="absolute bottom-[17.35px] right-[17.62px] h-[42.587px] w-[42.587px] rounded-full transition hover:scale-105 max-sm:bottom-[11px] max-sm:right-[12px] max-sm:h-[27.5px] max-sm:w-[27.5px]">
          <img src="/app/you/continue-arrow.svg" alt="" className="h-full w-full" />
        </Link>
        <span className="absolute bottom-0 left-0 right-[0.27px] h-[3.943px] bg-white/25">
          <span className="absolute inset-y-0 left-0 bg-white" style={{ width: `${Math.max(pct, 3)}%` }} />
        </span>
      </div>
      <div className="relative z-[1] flex w-full flex-col gap-px px-[4.732px] pb-[3.155px] pt-[16.561px] max-sm:px-[3px] max-sm:pb-[2px] max-sm:pt-[10.5px]">
        <p className="m-0 text-[11.041px] font-medium text-[#6b7280] max-sm:text-[11px]">Continue learning</p>
        <h3 className="m-0 pb-[2.366px] pt-[5.52px] text-[18.139px] font-medium text-[#0f1e4a] max-sm:pb-[1.5px] max-sm:pt-[3.5px] max-sm:text-[15px] dark:text-white">{course.title}</h3>
        <p className="m-0 pb-[14.196px] pt-[0.789px] text-[12.618px] text-[#6b7280] max-sm:pb-[9px] max-sm:pt-[0.5px] max-sm:text-[11px]">{topic ? `${topic} · ${unit.title}` : unit.title}</p>
        <Link to={href} className="flex w-full items-center justify-center rounded-[22.082px] bg-[#3d5afe] pb-[12.618px] pt-[11.83px] text-center text-[10.489px] text-white transition hover:bg-[#2f4ae6] max-sm:rounded-[14px] max-sm:pb-[8.5px] max-sm:pt-[8px] max-sm:text-[12px]">
          Continue
        </Link>
      </div>
    </section>
  );
}

// ---- activity log ------------------------------------------------------------

const ACT_ICON: Record<Activity['icon'], { bg: string; glyph: string; box: string }> = {
  check: { bg: 'blue', glyph: 'check', box: 'left-[11.71px] top-[13.05px] h-[8.211px] w-[10.903px]' },
  target: { bg: 'green', glyph: 'target', box: 'left-[11.04px] top-[11.04px] h-[12.249px] w-[12.249px]' },
  bolt: { bg: 'amber', glyph: 'bolt', box: 'left-[11.71px] top-[10.37px] h-[13.595px] w-[10.23px]' },
  'clock-purple': { bg: 'purple', glyph: 'clock-purple', box: 'left-[11.04px] top-[11.04px] h-[12.249px] w-[12.249px]' },
  'clock-red': { bg: 'red', glyph: 'clock-red', box: 'left-[11.04px] top-[11.04px] h-[12.249px] w-[12.249px]' },
};

function ActivityIcon({ icon }: { icon: Activity['icon'] }) {
  const a = ACT_ICON[icon];
  return (
    <span className="relative h-[34.323px] w-[34.323px] shrink-0">
      <img src={`/app/you/act-bg-${a.bg}.svg`} alt="" className="absolute inset-0 h-full w-full" />
      <img src={`/app/you/act-${a.glyph}.svg`} alt="" className={'absolute ' + a.box} />
    </span>
  );
}

function ActivityLog() {
  return (
    <section className={card + ' w-full overflow-hidden rounded-[23.219px] border-[0.929px] lg:min-h-[531.1px] px-[25.04px] pb-[30px] pt-[29.9px] max-sm:rounded-[15.5px] max-sm:border-[0.6px] max-sm:px-[19.5px] max-sm:pb-[20px] max-sm:pt-[19px]'}>
      <div className="flex items-start justify-between">
        <h2 className="m-0 text-[24.228px] font-normal text-[#14214f] max-sm:text-[16px] dark:text-white">Activity log</h2>
        <button type="button" disabled title="Coming soon" className="mt-[7.6px] text-[14.133px] text-[#3f5bff] max-sm:mt-[3px] max-sm:text-[11px]">View all</button>
      </div>
      {MOCK_ACTIVITY.map((g, gi) => (
        <div key={g.day}>
          <p className={'m-0 text-[12.114px] font-bold text-[#8a94ad] max-sm:text-[9.5px] ' + (gi === 0 ? 'mt-[20.4px] max-sm:mt-[14px]' : 'mt-[26px] max-sm:mt-[16px]')}>{g.day}</p>
          <ul className={'m-0 flex list-none flex-col p-0 max-sm:mt-[12px] max-sm:gap-[11.5px] ' + (gi === 0 ? 'mt-[17.9px] gap-[15.143px]' : 'mt-[13.5px] gap-[17.162px]')}>
            {g.items.map((it) => (
              <li key={it.title} className="flex items-start justify-between gap-2">
                <span className="flex min-w-0 items-center gap-[12.114px] max-sm:gap-[9px]">
                  <span className="contents max-sm:flex max-sm:shrink-0 max-sm:[zoom:0.76]"><ActivityIcon icon={it.icon} /></span>
                  <span className="flex min-w-0 flex-col">
                    <span className="max-w-[190px] text-[14.133px] leading-[19.08px] text-[#14214f] max-sm:max-w-none max-sm:text-[12px] max-sm:leading-[15px] dark:text-white">{it.title}</span>
                    <span className="mt-[1.6px] text-[12.114px] text-[#6b7690] max-sm:mt-[1px] max-sm:text-[10px]">{it.sub}</span>
                  </span>
                </span>
                <span className="shrink-0 whitespace-nowrap text-[12.114px] text-[#6b7690] max-sm:text-[10px]">{it.time}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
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
      days: mockDaysLeft(x.code),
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
      <section className="relative flex items-center gap-[26.545px] rounded-[26.545px] border-[0.885px] border-solid border-[#d7e6f3] bg-[#f1f6ff] px-[42.473px] py-[24.776px] max-sm:gap-[11px] max-sm:rounded-[11px] max-sm:border-[0.5px] max-sm:px-[16px] max-sm:py-[10px] dark:border-white/10 dark:bg-[#18202e]">
        {/* The circles are clipped on their own layer, so the semester menu can drop below the card. */}
        <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
          <span className="absolute right-[-53.09px] top-[-106.18px] h-[336.242px] w-[336.242px] rounded-full bg-[#dee7fd] max-sm:right-[-22px] max-sm:top-[-44px] max-sm:h-[139px] max-sm:w-[139px] dark:bg-white/[0.04]" />
          <span className="absolute right-[212.36px] top-[35.39px] h-[265.455px] w-[265.455px] rounded-full bg-[rgba(106,170,251,0.1)] max-sm:right-[88px] max-sm:top-[15px] max-sm:h-[110px] max-sm:w-[110px]" />
        </span>
        <span className="relative"><Ring pct={semPct} /></span>
        <div className="relative flex min-w-0 flex-1 flex-col gap-[5.3px] max-sm:gap-[2px]">
          <h1 className="m-0 font-clash text-[38px] font-medium leading-[40.88px] tracking-[-0.3716px] text-[#0b3d2e] max-sm:truncate max-sm:text-[16px] max-sm:leading-[18px] max-sm:tracking-[-0.15px] dark:text-[#dae7e0]">{name}</h1>
          <p className="m-0 py-[1.77px] text-[16px] text-[#3d5afe] max-sm:py-0 max-sm:text-[11px] dark:text-[#8fa2ff]">
            {loading ? ' ' : `${semDone} of ${semTotal} topics completed`}
          </p>
        </div>
        {semesters.length > 1 && sem ? <SemesterPicker semesters={semesters} value={sem.no} onChange={choose} /> : null}
      </section>

      {/* On phones the two columns dissolve (display: contents) so the cards
          take the Figma 607:820 order: overview, continue, subjects, activity. */}
      <div className="mt-[30.35px] flex flex-col gap-[17px] lg:grid lg:grid-cols-[minmax(0,798fr)_348.269px] lg:items-start lg:gap-[23px] max-sm:mt-[12px] max-sm:gap-[12px]">
        <div className="flex min-w-0 flex-col gap-[17.697px] max-sm:contents">
          <div className="min-w-0 max-sm:order-1"><LearningOverview semesterPct={semPct} /></div>
          <div className="min-w-0 max-sm:order-3"><SubjectProgress name={name} rows={rows} loading={loading} /></div>
        </div>
        <div className="flex min-w-0 flex-col gap-[17px] max-sm:contents sm:max-lg:grid sm:max-lg:grid-cols-2 sm:max-lg:items-start">
          <div className="min-w-0 max-sm:order-2"><ContinueCard home={home} /></div>
          <div className="min-w-0 max-sm:order-4"><ActivityLog /></div>
        </div>
      </div>
    </div>
  );
}
