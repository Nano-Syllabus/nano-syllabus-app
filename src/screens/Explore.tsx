// /courses, "Find your courses" (redesigned 2026-12-08 from the user's mock):
// hero with one big search, a filter card (university/board, level, availability)
// that filters instantly, program cards, and a "Can't find your course?" WhatsApp band.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePickable } from '../components/CoursePicker';
import { SoonDialog } from '../components/SoonDialog';
import { usePrograms, type Program } from '../data/curriculum';
import { useAuth } from '../lib/auth';
import { WHATSAPP_URL } from '../lib/contact';
import { coursesSeo } from '../lib/pages';
import { useSeo } from '../lib/seo';
import { Enter, Rise } from '../ui/motion';

/* ── Filter vocabulary ──
   Programs carry short codes (university "TU"/"IOE", level "Bachelor"). The filter
   always lists the boards and levels NanoSyllabus serves, so a learner sees "0"
   rather than wondering whether SEE exists; anything new in the data is added. */
const UNI_LABEL: Record<string, string> = { TU: 'Tribhuvan University', IOE: 'Tribhuvan University', NEB: 'NEB (Grade 10–12)' };
const uniOf = (p: Program) => UNI_LABEL[p.university] ?? p.university;
const BASE_UNIS = ['Tribhuvan University', 'NEB (Grade 10–12)'];
const BASE_LEVELS = ['Bachelor', 'Grade 11 & 12', 'SEE'];

/** "Bachelor in Computer Engineering" → "Computer Engineering", "and" → "&". */
const titleOf = (p: Program) => p.name.replace(/^Bachelor(?:'s)? (?:in|of) /i, '').replace(/ and /g, ' & ');
const placeOf = (p: Program) => p.place || uniOf(p);
const liveSubjects = (p: Program) => p.semesters.reduce((n, s) => n + s.subjects.filter((x) => x.course).length, 0);

const TONES = [
  { bg: 'bg-brand-soft', fg: 'text-brand-text' },
  { bg: 'bg-bg-tertiary', fg: 'text-[#3f6212] dark:text-[#bef264]' },
  { bg: 'bg-[#f3ecff] dark:bg-[#8b5cf6]/15', fg: 'text-[#6d28d9] dark:text-[#c4b5fd]' },
  { bg: 'bg-[#fdf0e1] dark:bg-[#f59e0b]/15', fg: 'text-[#9a3412] dark:text-[#fcd34d]' },
];

const Arrow = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">
    <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function Option({ type = 'radio', name, checked, onChange, label, count }: { type?: 'radio' | 'checkbox'; name: string; checked: boolean; onChange: () => void; label: string; count?: number }) {
  return (
    <label
      className={
        'flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] leading-5 transition ' +
        (checked ? 'bg-brand-soft font-semibold text-text-primary' : 'text-text-primary hover:bg-bg-secondary')
      }
    >
      <input type={type} name={name} checked={checked} onChange={onChange} className="peer sr-only" />
      <span
        aria-hidden="true"
        className={
          'grid h-5 w-5 shrink-0 place-items-center border-2 transition peer-focus-visible:ring-2 peer-focus-visible:ring-[#1d57fd]/40 ' +
          (type === 'radio' ? 'rounded-full ' : 'rounded-md ') +
          (checked ? 'border-brand bg-brand' : 'border-border bg-card')
        }
      >
        {checked ? (
          type === 'radio' ? (
            <span className="h-2 w-2 rounded-full bg-white" />
          ) : (
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="m2.5 6.2 2.3 2.3 4.7-4.9" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          )
        ) : null}
      </span>
      <span className="min-w-0 flex-1">{label}</span>
      {count !== undefined ? <span className="text-[13px] font-normal tabular-nums text-text-muted">{count}</span> : null}
    </label>
  );
}

// Pagination (2026-12-09): six cards per page (three rows of two). The bar always shows the range
// ("Showing 1–2 of 2 courses"); page buttons appear and work once there is more than one page.
const PAGE_SIZE = 6;

/** 1 2 3 … 9 style page list around the current page. */
function pageList(page: number, pages: number): (number | '…')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const out: (number | '…')[] = [1];
  const lo = Math.max(2, page - 1);
  const hi = Math.min(pages - 1, page + 1);
  if (lo > 2) out.push('…');
  for (let i = lo; i <= hi; i++) out.push(i);
  if (hi < pages - 1) out.push('…');
  out.push(pages);
  return out;
}

function Pagination({ page, pages, total, onPage }: { page: number; pages: number; total: number; onPage: (p: number) => void }) {
  const from = (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(total, page * PAGE_SIZE);
  const btn = 'inline-flex h-10 min-w-10 items-center justify-center rounded-xl px-3 text-[15px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40';
  const arrow = (dir: 'prev' | 'next') => (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d={dir === 'prev' ? 'M10 3 5 8l5 5' : 'm6 3 5 5-5 5'} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
  return (
    <nav aria-label="Course pages" className="mt-8 flex items-center justify-between gap-4 max-sm:flex-col-reverse max-sm:gap-3">
      <p className="text-[15px] text-text-secondary max-sm:text-[14px]">
        Showing <strong className="font-semibold text-text-primary">{from}–{to}</strong> of {total} {total === 1 ? 'course' : 'courses'}
      </p>
      <div className="flex items-center gap-1.5 rounded-2xl border border-border bg-card p-1.5">
        <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page" className={`${btn} text-text-primary hover:bg-bg-secondary`}>
          {arrow('prev')}
        </button>
        {pageList(page, pages).map((n, i) =>
          n === '…' ? (
            <span key={`gap${i}`} className="px-1 text-text-muted" aria-hidden="true">…</span>
          ) : (
            <button
              key={n}
              type="button"
              onClick={() => onPage(n)}
              aria-current={n === page ? 'page' : undefined}
              aria-label={`Page ${n}`}
              className={`${btn} ${n === page ? 'bg-brand text-white shadow-[0_6px_16px_-8px_rgba(29,87,253,.8)]' : 'text-[#3f423b] hover:bg-bg-secondary dark:text-[#d4d4d4]'}`}
            >
              {n}
            </button>
          ),
        )}
        <button type="button" onClick={() => onPage(page + 1)} disabled={page >= pages} aria-label="Next page" className={`${btn} text-text-primary hover:bg-bg-secondary`}>
          {arrow('next')}
        </button>
      </div>
    </nav>
  );
}

// Compact card (2026-12-09, user): no "Available now" pill, code tile beside the title, tighter
// spacing. The whole card is the link (the footer link's ::after covers it), with a hover state.
// data-no-press: ui.css's press effect scales a link on :active, which shrank that ::after to the link
// mid-click, so a click on the title or code tile went nowhere (2026-12-09).
function ProgramCard({ p, tone, onNotify }: { p: Program; tone: (typeof TONES)[number]; onNotify: () => void }) {
  const n = liveSubjects(p);
  return (
    <article
      className={
        'group relative flex h-full flex-col rounded-[20px] border p-5 transition ' +
        (p.soon
          ? 'border-border bg-bg-secondary'
          : 'cursor-pointer border-border bg-card shadow-[0_1px_2px_rgba(16,24,40,.04)] hover:-translate-y-0.5 hover:border-brand-line hover:shadow-[0_18px_40px_-16px_rgba(29,87,253,.25)]')
      }
    >
      <div className="flex items-start gap-4">
        <span
          className={
            'grid h-14 min-w-14 shrink-0 place-items-center rounded-xl px-2 font-clash text-[18px] font-semibold tracking-[-0.01em] ' +
            (p.soon ? 'bg-bg-secondary text-text-muted' : `${tone.bg} ${tone.fg}`)
          }
        >
          {p.short}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className={'font-clash text-[20px] font-semibold leading-[1.2] transition-colors max-sm:text-[18px] ' + (p.soon ? 'text-text-primary' : 'text-text-primary group-hover:text-brand-text')}>
            {titleOf(p)}
          </h3>
          <p className="mt-1 text-[14px] text-text-secondary">
            {placeOf(p)}
            {p.years ? ` · ${p.years} ${p.years === 1 ? 'year' : 'years'}` : ''}
          </p>
        </div>
        {p.soon ? (
          <span className="shrink-0 rounded-full bg-bg-secondary px-2.5 py-1 text-[12px] font-semibold text-text-secondary">Coming soon</span>
        ) : null}
      </div>

      <div aria-hidden="true" className="min-h-4 flex-1" />
      <div className="mt-4 flex items-center justify-between gap-4 border-t border-border pt-3.5">
        <span className="text-[14px] text-text-secondary">
          {p.soon ? 'In production' : n ? `${n} ${n === 1 ? 'subject' : 'subjects'} ready` : 'Pick any subject'}
        </span>
        {p.soon ? (
          <button type="button" data-no-press onClick={onNotify} className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-brand-text after:absolute after:inset-0 after:rounded-[20px]">
            Notify me <Arrow />
          </button>
        ) : (
          <Link data-no-press to={`/programs/${p.slug}`} className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-brand-text after:absolute after:inset-0 after:rounded-[20px]">
            View course <span className="transition-transform group-hover:translate-x-0.5"><Arrow /></span>
          </Link>
        )}
      </div>
    </article>
  );
}

const ASKED = 'ns-asked-course';

export default function Explore() {
  const PROGRAMS = usePrograms();
  useSeo(coursesSeo(PROGRAMS));
  const [q, setQ] = useState('');
  const [uni, setUni] = useState<string | null>(null);
  const [level, setLevel] = useState<string | null>(null);
  const [liveOnly, setLiveOnly] = useState(false);
  const [sort, setSort] = useState<'popular' | 'name'>('popular');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const resultsRef = useRef<HTMLElement>(null);
  const search = useRef<HTMLInputElement>(null);

  // No course is open: nothing to search or filter, so the page asks what they study instead, once per visit.
  const closed = PROGRAMS.every((p) => p.soon);
  const [ask, setAsk] = useState<{ at: Program | null; known?: boolean } | null>(null);
  const none = usePickable()?.closed;
  const { user, ready } = useAuth();
  useEffect(() => {
    if (!none || !ready) return;
    try {
      if (sessionStorage.getItem(ASKED)) return;
      sessionStorage.setItem(ASKED, '1');
    } catch { /* private mode: ask */ }
    const mine = PROGRAMS.find((p) => p.slug === user?.program) ?? null;
    setAsk({ at: mine, known: !!mine });
  }, [none, ready]);

  // ⌘K / Ctrl+K jumps to the search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        search.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const unis = useMemo(() => [...new Set([...BASE_UNIS, ...PROGRAMS.map(uniOf)])], [PROGRAMS]);
  const levels = useMemo(() => [...new Set([...BASE_LEVELS, ...PROGRAMS.map((p) => p.level).filter(Boolean)])], [PROGRAMS]);

  const term = q.trim().toLowerCase();
  const matches = (p: Program, skip?: 'uni' | 'level') =>
    (skip === 'uni' || !uni || uniOf(p) === uni) &&
    (skip === 'level' || !level || p.level === level) &&
    (!liveOnly || !p.soon) &&
    (!term || `${p.short} ${p.name} ${uniOf(p)} ${p.place ?? ''}`.toLowerCase().includes(term) ||
      p.semesters.some((s) => s.subjects.some((x) => x.title.toLowerCase().includes(term))));

  const programs = useMemo(
    () =>
      PROGRAMS.filter((p) => matches(p)).sort((a, b) =>
        sort === 'name' ? a.short.localeCompare(b.short) : Number(!!a.soon) - Number(!!b.soon) || liveSubjects(b) - liveSubjects(a),
      ),
    [PROGRAMS, term, uni, level, liveOnly, sort],
  );
  // Back to page 1 whenever the search, filters or sort change; keep the page in range.
  useEffect(() => setPage(1), [term, uni, level, liveOnly, sort]);
  const pages = Math.max(1, Math.ceil(programs.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = programs.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const goTo = (p: number) => {
    setPage(Math.max(1, Math.min(pages, p)));
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  // Counts beside each option: what you'd get by picking it, with the other filters kept.
  const countUni = (u: string | null) => PROGRAMS.filter((p) => matches(p, 'uni') && (!u || uniOf(p) === u)).length;
  const countLevel = (l: string | null) => PROGRAMS.filter((p) => matches(p, 'level') && (!l || p.level === l)).length;
  const active = !!(uni || level || liveOnly);
  const reset = () => {
    setUni(null);
    setLevel(null);
    setLiveOnly(false);
  };

  const groupTitle = 'mb-2 mt-6 text-[12px] font-bold uppercase tracking-[0.14em] text-text-secondary';
  const filters = (
    <>
      <div className="flex items-center justify-between">
        <h2 className="font-clash text-[20px] font-semibold text-text-primary">Filters</h2>
        <button type="button" onClick={reset} disabled={!active} className="text-[15px] font-semibold text-brand-text disabled:cursor-default disabled:text-text-muted">
          Reset
        </button>
      </div>
      <fieldset>
        <legend className={groupTitle}>University / Board</legend>
        <Option name="uni" checked={!uni} onChange={() => setUni(null)} label="All" count={countUni(null)} />
        {unis.map((u) => (
          <Option key={u} name="uni" checked={uni === u} onChange={() => setUni(u)} label={u} count={countUni(u)} />
        ))}
      </fieldset>
      <hr className="mt-5 border-border" />
      <fieldset>
        <legend className={groupTitle}>Level</legend>
        <Option name="level" checked={!level} onChange={() => setLevel(null)} label="All levels" count={countLevel(null)} />
        {levels.map((l) => (
          <Option key={l} name="level" checked={level === l} onChange={() => setLevel(l)} label={l} count={countLevel(l)} />
        ))}
      </fieldset>
      <hr className="mt-5 border-border" />
      <fieldset>
        <legend className={groupTitle}>Availability</legend>
        <Option type="checkbox" name="live" checked={liveOnly} onChange={() => setLiveOnly((v) => !v)} label="Available now only" />
      </fieldset>
    </>
  );

  return (
    <div className="min-h-[calc(100vh/var(--z,1))] bg-bg-secondary">
      {/* ── Hero: heading + one big search ── */}
      <section className="relative isolate overflow-hidden border-b border-border bg-bg-secondary px-5 pb-20 pt-20 max-sm:pb-12 max-sm:pt-12">
        <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[-120px] -z-10 h-[420px] w-[900px] max-w-[140%] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(220,250,114,.45),transparent)] dark:opacity-20" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 opacity-60 [background-image:radial-gradient(#c9d3f5_1.2px,transparent_1.2px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_45%_60%_at_90%_20%,black,transparent)] dark:opacity-20"
        />
        <div className="mx-auto max-w-[860px] text-center">
          <Enter as="h1" className="font-clash text-[clamp(40px,6vw,76px)] font-semibold leading-[1.05] tracking-[-0.015em] text-text-primary">
            Find <span className="text-brand-text">your courses</span>
          </Enter>
          {closed ? (
            <Enter i={1}>
              <p className="mx-auto mt-5 max-w-[520px] text-[17px] leading-7 text-text-secondary max-sm:text-[16px]">New courses are being made right now. Tell us what you study, and start with a free lesson meanwhile.</p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <button type="button" onClick={() => setAsk({ at: null })} className="ns-btn ns-btn-lg">Find my course</button>
                <Link to="/demo" className="ns-btn ns-btn-outline ns-btn-lg">Watch a free lesson</Link>
              </div>
            </Enter>
          ) : (
          <Enter as="label" i={1}
            className="mx-auto mt-9 flex h-[60px] max-w-[680px] items-center gap-3 rounded-full border border-border bg-card pl-5 pr-2.5 shadow-[0_10px_30px_-12px_rgba(16,24,40,.15)] transition focus-within:border-brand focus-within:ring-4 focus-within:ring-[#1d57fd]/10 max-sm:mt-7 max-sm:h-14"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0 text-text-secondary">
              <circle cx="9" cy="9" r="6.5" stroke="currentColor" strokeWidth="1.8" />
              <path d="m14 14 3.5 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <input
              ref={search}
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search BEI, BCT, Computer Programming…"
              aria-label="Search courses"
              className="min-w-0 flex-1 bg-transparent text-[17px] text-text-primary outline-none placeholder:text-text-muted max-sm:text-[15px]"
            />
            <span className="shrink-0 rounded-xl border border-border bg-bg-secondary px-3 py-2 text-[14px] text-text-secondary tabular-nums">
              {programs.length} found
            </span>
          </Enter>
          )}
        </div>
      </section>

      {/* ── Filters + results ── */}
      <div className={'mx-auto grid w-[min(1168px,100%-32px)] items-start gap-8 py-14 max-sm:py-8 ' + (closed ? '' : 'lg:grid-cols-[300px_minmax(0,1fr)]')}>
        {!closed && <aside className="rounded-[20px] border border-border bg-card p-6 max-lg:hidden lg:sticky lg:top-6">
          {filters}
        </aside>}

        <section ref={resultsRef} aria-live="polite" aria-label="Courses" className="scroll-mt-24">
          {closed ? <h2 className="font-clash text-[22px] font-semibold text-text-primary">Coming soon</h2> : <div className="flex items-center justify-between gap-3">
            <p className="whitespace-nowrap text-[17px] text-text-secondary max-sm:text-[15px]">
              <strong className="font-semibold text-text-primary">
                {programs.length} {programs.length === 1 ? 'course' : 'courses'}
              </strong>{' '}
              found
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFiltersOpen((o) => !o)}
                aria-expanded={filtersOpen}
                aria-controls="courses-filters"
                className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-[15px] max-sm:px-3 max-sm:text-[14px] font-medium text-text-primary lg:hidden"
              >
                <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 3h14l-5.5 6.5V15l-3-1.5v-4z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
                Filters
                {active ? <span className="h-2 w-2 rounded-full bg-brand" aria-label="active" /> : null}
              </button>
              <label className="flex items-center gap-2 text-[15px] text-text-secondary">
                <span className="max-sm:sr-only">Sort by</span>
                <span className="relative">
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as 'popular' | 'name')}
                    className="h-11 cursor-pointer appearance-none rounded-full border border-border bg-card pl-4 pr-10 text-[15px] max-sm:pl-3 max-sm:pr-8 max-sm:text-[14px] font-semibold text-text-primary outline-none focus:border-brand"
                  >
                    <option value="popular">Popular</option>
                    <option value="name">Name A–Z</option>
                  </select>
                  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="pointer-events-none absolute right-3.5 max-sm:right-2.5 top-1/2 -translate-y-1/2 text-text-primary">
                    <path d="m3 5 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </label>
            </div>
          </div>}

          {filtersOpen && !closed ? (
            <div id="courses-filters" className="mt-4 rounded-[20px] border border-border bg-card p-5 lg:hidden">
              {filters}
            </div>
          ) : null}

          {programs.length ? (
            <>
              <div className="mt-5 grid gap-5 md:grid-cols-2">
                {shown.map((p, i) => (
                  <Rise key={p.slug} i={i} className="min-w-0">
                    <ProgramCard p={p} onNotify={() => setAsk({ at: p })} tone={TONES[PROGRAMS.indexOf(p) % TONES.length]} />
                  </Rise>
                ))}
              </div>
              {!closed && <Pagination page={current} pages={pages} total={programs.length} onPage={goTo} />}
            </>
          ) : (
            <div className="mt-5 rounded-[20px] border border-dashed border-border bg-white/60 px-6 py-16 text-center dark:bg-transparent">
              <p className="font-clash text-[22px] font-semibold text-text-primary">No courses match yet</p>
              <p className="mx-auto mt-2 max-w-[420px] text-[15px] text-text-secondary">
                We&apos;re adding programs level by level. Clear the filters, or message us and we&apos;ll tell you when yours is live.
              </p>
              <button
                type="button"
                onClick={() => {
                  reset();
                  setQ('');
                }}
                className="mt-6 inline-flex h-11 items-center rounded-full border border-border bg-card px-5 text-[15px] font-semibold text-text-primary"
              >
                Clear search and filters
              </button>
            </div>
          )}
        </section>
      </div>

      {/* ── Can't find your course? ── */}
      <div className="mx-auto w-[min(1168px,100%-32px)] pb-20 max-sm:pb-12">
        <Rise
          className="relative isolate flex items-center justify-between gap-8 overflow-hidden rounded-[20px] bg-[#0e1730] px-12 py-11 text-white max-md:flex-col max-md:items-start max-sm:px-6 max-sm:py-8"
        >
          <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-32 -z-10 h-[360px] w-[360px] rounded-full bg-[radial-gradient(closest-side,rgba(29,87,253,.45),transparent)]" />
          <div className="max-w-[640px]">
            <h2 className="font-clash text-[32px] font-semibold leading-tight max-sm:text-[24px]">Can&apos;t find your course?</h2>
            <p className="mt-3 text-[17px] leading-relaxed text-text-muted max-sm:text-[15px]">
              Tell us your program and semester. We&apos;ll let you know when it&apos;s live, and help you plan your studies until then.
            </p>
          </div>
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener"
            className="ns-btn ns-btn-lg shrink-0"
          >
            <img src="/landing/counselor/whatsapp.svg" width="18" height="18" alt="" />
            Message us on WhatsApp
          </a>
        </Rise>
      </div>
      {ask ? <SoonDialog start={ask.at} known={ask.known} onClose={() => setAsk(null)} /> : null}
    </div>
  );
}
