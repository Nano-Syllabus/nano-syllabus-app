// /courses, "Explore Courses": public program discovery with search, filters,
// sorting, and a detail page before sign-in. Catalogue courses without program
// lists (the free tasters) sit under "Free to try".
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { filterOptions, linkedCourses, matchesUniversity, subjectCourse, usePrograms, type Program } from '../data/curriculum';
import { useQuery } from '../lib/api';
import { SITE, useSeo } from '../lib/seo';
import type { CourseCard } from '../lib/types';

const ChipIcon = () => (
  <svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden>
    <defs>
      <linearGradient id="ex-chip" x1="8" y1="8" x2="56" y2="56">
        <stop stopColor="#38a6ff" />
        <stop offset="1" stopColor="#7b5cff" />
      </linearGradient>
    </defs>
    <g stroke="url(#ex-chip)" strokeWidth="3.2" strokeLinecap="round">
      <rect x="16" y="16" width="32" height="32" rx="5" />
      <rect x="24" y="24" width="16" height="16" rx="2.5" />
      <path d="M24 16V6M32 16V6M40 16V6M24 58V48M32 58V48M40 58V48M16 24H6M16 32H6M16 40H6M58 24H48M58 32H48M58 40H48" />
    </g>
  </svg>
);
const CodeIcon = () => (
  <svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden>
    <defs>
      <linearGradient id="ex-code" x1="8" y1="10" x2="56" y2="54">
        <stop stopColor="#8ee86b" />
        <stop offset="1" stopColor="#24b37a" />
      </linearGradient>
    </defs>
    <g stroke="url(#ex-code)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="11" y="12" width="42" height="29" rx="4" />
      <path d="M5 49h54l-4 5H9zM27 21l-5 5.5 5 5.5M37 21l5 5.5-5 5.5" />
    </g>
  </svg>
);
const BookIcon = () => (
  <svg width="56" height="56" viewBox="0 0 64 64" fill="none" aria-hidden>
    <defs>
      <linearGradient id="ex-book" x1="8" y1="10" x2="56" y2="54">
        <stop stopColor="#ffb648" />
        <stop offset="1" stopColor="#ff6a3d" />
      </linearGradient>
    </defs>
    <path d="M8 14s6-4 13-4 11 4 11 4 4-4 11-4 13 4 13 4v38s-6-3-13-3-11 3-11 3-4-3-11-3-13 3-13 3zM32 14v38" stroke="url(#ex-book)" strokeWidth="3.2" strokeLinejoin="round" />
  </svg>
);

const Bank = () => (
  <img src="/explore-landmark-card-desktop.svg" alt="" aria-hidden="true" width="11.2377" height="11.2377" className="shrink-0 max-sm:hidden" />
);

const programLogoStyles: Record<string, { background: string; color: string; desktop: string; mobile: string }> = {
  bct: { background: '#e6f1fb', color: '#0d4d8d', desktop: 'text-[23.872px]', mobile: 'max-sm:text-[20.906px]' },
  bsccsit: { background: '#eaf3de', color: '#27500a', desktop: 'text-[17px]', mobile: 'max-sm:text-[13px]' },
  bei: { background: '#eeedfe', color: '#3c34a8', desktop: 'text-[23.872px]', mobile: 'max-sm:text-[20.741px]' },
  bca: { background: '#faeeda', color: '#633806', desktop: 'text-[23.872px]', mobile: 'max-sm:text-[20.741px]' },
  bit: { background: '#fcebeb', color: '#791f1f', desktop: 'text-[23.872px]', mobile: 'max-sm:text-[20.741px]' },
  bim: { background: '#e6f1fb', color: '#0d4d8d', desktop: 'text-[23.872px]', mobile: 'max-sm:text-[20.741px]' },
};

const mobileCourseCopy: Record<string, { title: string; subtitle: string }> = {
  bct: { title: 'BCT', subtitle: 'Bachelor of Computer Engineering' },
  bsccsit: { title: 'Bsc.CSIT', subtitle: 'Bachelor of Science in Computer Science and Information Technology' },
  bei: { title: 'BEI', subtitle: 'Bachelor of Electronics and Information Engineering' },
  bca: { title: 'BCA', subtitle: 'Bachelor of Computer Applications' },
};

const mobileCourseKey = (title: string) => title.toLowerCase().replace(/[^a-z]/g, '');

function ProgramLogo({ title, icon, className }: { title: string; icon: React.ReactNode; className: string }) {
  const style = programLogoStyles[mobileCourseKey(title)];
  if (style) {
    return (
      <span
        className={'flex shrink-0 items-center justify-center rounded-[13.397px] max-sm:rounded-[11.733px] ' + className}
        style={{ backgroundColor: style.background, color: style.color }}
      >
        <span className={'whitespace-nowrap text-center font-semibold tracking-[0.01em] ' + style.desktop + ' ' + style.mobile}>{title}</span>
      </span>
    );
  }
  return (
    <span className={'relative flex shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-[#d6e5ff] bg-[#edf4ff] [&_svg]:h-12 [&_svg]:w-12 ' + className}>
      {icon}
    </span>
  );
}

const Radio = ({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: React.ReactNode }) => (
  <label className="flex cursor-pointer items-center gap-2 py-[3px] text-[12px] leading-[18px] text-[#0b1748] dark:text-[#d9d9d9] lg:h-[31.75px] lg:gap-[14.204px] lg:py-0 lg:text-[14px] lg:leading-[20px]">
    <input type="radio" name={name} checked={checked} onChange={onChange} className="peer sr-only" />
    <span className={'flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full border border-[#b9c9e8] transition peer-checked:border-[#1768e8] peer-focus-visible:ring-2 peer-focus-visible:ring-[#3b82f6]/50 dark:border-[#4a4a4a] lg:h-[20.053px] lg:w-[20.053px] ' + (checked ? 'lg:border-0' : 'lg:border-[1.671px] lg:border-[#c4d0ea]')}>
      {checked ? <img src="/explore-radio-selected.svg" alt="" aria-hidden="true" width="20.0526" height="20.0526" className="hidden lg:block" /> : null}
      <span className={'h-[7px] w-[7px] rounded-full bg-[#1768e8] transition lg:hidden ' + (checked ? 'scale-100' : 'scale-0')} />
    </span>
    {children}
  </label>
);

function Card({ title, subtitle, place, chips, icon, to, soon }: { title: string; subtitle: string; place: string; chips: string[]; icon: React.ReactNode; to?: string; soon?: boolean }) {
  const mobileCopy = mobileCourseCopy[mobileCourseKey(title)];
  const displayTitle = mobileCopy?.title ?? title;
  const displaySubtitle = mobileCopy?.subtitle ?? subtitle;
  const hasProgramLogo = !!programLogoStyles[mobileCourseKey(displayTitle)];
  const inner = (
    <>
      <ProgramLogo title={displayTitle} icon={icon} className={(hasProgramLogo ? 'h-[80.566px] w-[80.566px]' : 'h-[60px] w-[60px]') + ' max-sm:hidden'} />
      <span className="min-w-0 flex-1 max-sm:hidden">
        <span className="block font-clash text-[18.345px] font-medium leading-[23.395px] text-[#070d43] dark:text-white">{displayTitle}</span>
        <span className="mt-[5px] block line-clamp-2 text-[14px] leading-[20px] text-[#3c507d] dark:text-[#d4d4d4]">{displaySubtitle}</span>
        <span className="mt-[5px] flex min-w-0 items-center justify-between gap-2 text-[12px] leading-[16px] text-[#4a5b8a] dark:text-[#a3a3a3]">
          <span className="flex min-w-0 items-center gap-1 truncate">
            <Bank />
            <span className="truncate">{place === 'IOE, Tribhuvan University' ? 'IOE, Pulchowk' : place}</span>
          </span>
          {chips.length ? (
            <span className="shrink-0 rounded-full bg-[#edf0f7] px-[8px] py-[3px] text-[12px] leading-[16px] text-[#2c4171] dark:bg-[#232b3b] dark:text-[#d4dcef]">
              {chips[chips.length - 1]}
            </span>
          ) : null}
        </span>
      </span>
      <span className="hidden w-full items-start gap-[12px] max-sm:flex">
        <ProgramLogo title={displayTitle} icon={icon} className={(hasProgramLogo ? 'h-[70.559px] w-[70.559px]' : 'h-[62px] w-[62px]')} />
        <span className="min-w-0 flex-1 pt-[3px]">
          <span className="block font-clash text-[16.033px] font-medium leading-[20.445px] text-[#070d43]">
            {displayTitle}
          </span>
          <span className="mt-[6px] block text-[13px] leading-[18px] tracking-[-0.241px] text-[#3c507d]">
            {displaySubtitle}
          </span>
          <span className="mt-[6px] flex min-w-0 items-center justify-between gap-1">
            <span className="flex min-w-0 items-center gap-[4px] truncate text-[11px] leading-[16px] text-[#52648f]">
              <img src="/explore-landmark.svg" alt="" aria-hidden="true" width="11.3433" height="11.3433" />
              <span className="truncate">{place === 'IOE, Tribhuvan University' ? 'IOE, Pulchowk' : place}</span>
            </span>
            {chips.length ? (
              <span className="shrink-0 rounded-[10px] bg-[#edf0f7] px-[8px] py-[3px] text-[11px] leading-[14px] text-[#3c507d]">
                {chips[chips.length - 1]}
              </span>
            ) : null}
          </span>
        </span>
      </span>
      {soon ? (
        <>
          <span className="absolute right-5 top-5 rounded-full border border-[#e4e6eb] bg-[#f6f7f9] px-3 py-1 text-xs font-semibold text-[#6d7470] dark:border-[#2c2c2c] dark:bg-[#1c1c1c] dark:text-[#a3a3a3] max-sm:hidden">Coming soon</span>
          <span className="absolute right-[12px] top-[13px] hidden h-6 items-center rounded-full bg-[#f0f3fa] px-2 text-[8px] font-medium text-[#6175a0] max-sm:flex">Soon</span>
        </>
      ) : (
        <>
          <span className="absolute right-[17.23px] top-[18.8px] flex h-[33.421px] w-[33.421px] items-center justify-center rounded-full bg-[#f0f3fa] transition group-hover:bg-[#1768e8] max-sm:hidden">
            <img src="/explore-arrow-right-desktop.svg" alt="" aria-hidden="true" width="17.5461" height="17.5461" />
          </span>
          <span className="relative z-10 ml-auto hidden h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[16px] bg-[#f0f3fa] max-sm:flex">
            <img src="/explore-arrow-right.svg" alt="" aria-hidden="true" width="15.8133" height="15.8133" />
          </span>
        </>
      )}
    </>
  );
  const cls = 'group relative flex h-[142.875px] min-h-[142.875px] items-start gap-[19.217px] rounded-[22.559px] border border-[#e0e8f9] bg-white pb-[11.697px] pl-[19.217px] pr-[18.382px] pt-[20.053px] shadow-[0_4.178px_11.697px_rgba(80,124,208,0.04)] transition dark:border-[#242424] dark:bg-[#111111] max-sm:h-auto max-sm:min-h-0 max-sm:items-center max-sm:gap-[14px] max-sm:overflow-hidden max-sm:rounded-[20px] max-sm:px-[14px] max-sm:py-[14px] ';
  if (soon || !to) return <div className={cls + 'opacity-60'} aria-label={`${title}: coming soon`}>{inner}</div>;
  return (
    <Link to={to} className={cls + 'hover:border-[#c9d6f5] hover:shadow-[0_10px_30px_rgba(59,130,246,0.10)] dark:hover:border-[#2f3b55]'}>
      {inner}
    </Link>
  );
}

const placeOf = (p: Program) => p.place || (p.university === 'IOE' ? 'IOE, Tribhuvan University' : p.university);

export default function Explore() {
  useSeo({ title: `Explore courses · ${SITE}`, description: 'Pick your program and study it semester by semester with short interactive video lessons.', path: '/courses' });
  const PROGRAMS = usePrograms();
  const { data } = useQuery<{ courses: CourseCard[] }>('courses', '/api/courses');
  const [q, setQ] = useState('');
  // Every programme shows until a filter is applied (2026-11-18: more than IOE Bachelor now).
  const [uni, setUni] = useState<string | null>('IOE');
  const [level, setLevel] = useState<string | null>('Bachelor');
  const [applied, setApplied] = useState<{ uni: string | null; level: string | null }>({ uni: null, level: null });
  const { universities: UNIVERSITIES, levels } = useMemo(() => filterOptions(PROGRAMS), [PROGRAMS]);
  const LEVELS = levels.filter((item) => item.id !== 'License');
  const [sort, setSort] = useState<'popular' | 'name'>('popular');
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const search = useRef<HTMLInputElement>(null);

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

  const programs = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = PROGRAMS.filter(
      (p) =>
        (!applied.uni || matchesUniversity(p, applied.uni, UNIVERSITIES.filter((u) => u !== 'Other Universities'))) &&
        (!applied.level || p.level === applied.level) &&
        (!term || `${p.short} ${p.name} ${p.university}`.toLowerCase().includes(term)),
    );
    return list.sort((a, b) => (sort === 'name' ? a.short.localeCompare(b.short) : Number(!!a.soon) - Number(!!b.soon)));
  }, [q, applied, sort, PROGRAMS, UNIVERSITIES]);
  const pageSize = 6;
  const pageCount = Math.max(1, Math.ceil(programs.length / pageSize));
  const pageItems: Array<number | 'ellipsis'> =
    pageCount <= 7
      ? Array.from({ length: pageCount }, (_, index) => index + 1)
      : page <= 3
        ? [1, 2, 3, 'ellipsis', pageCount]
        : page >= pageCount - 2
          ? [1, 'ellipsis', pageCount - 2, pageCount - 1, pageCount]
          : [1, 'ellipsis', page - 1, page, page + 1, 'ellipsis', pageCount];
  const visiblePrograms = programs.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [q, applied, sort]);

  // Catalogue courses no program lists, e.g. the free taster.
  const extra = useMemo(() => {
    const all = new Map((data?.courses ?? []).map((c) => [c.slug, c]));
    const linked = new Set([...PROGRAMS.flatMap(linkedCourses), ...PROGRAMS.flatMap((p) => p.semesters.flatMap((sem) => sem.subjects.map((x) => subjectCourse(x, all)?.slug ?? '')))]);
    const term = q.trim().toLowerCase();
    return (data?.courses ?? []).filter((c) => !linked.has(c.slug) && (!term || `${c.title} ${c.tagline}`.toLowerCase().includes(term)));
  }, [data, q, PROGRAMS]);

  const reset = () => {
    setUni(null);
    setLevel(null);
    setApplied({ uni: null, level: null });
  };

  const renderFilters = () => (
    <>
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-[13px] font-semibold leading-[18px] text-[#0b1748] dark:text-white lg:gap-[10.026px] lg:text-[16px] lg:leading-[24px]">
          <img src="/explore-landmark-desktop.svg" alt="" aria-hidden="true" width="20.8882" height="20.8882" className="hidden lg:block" />
          University
        </h2>
        <button type="button" onClick={reset} className="flex cursor-pointer items-center gap-[5px] text-[10px] text-[#52658b] hover:text-[#0f1713] dark:text-[#bdbdbd] dark:hover:text-white lg:gap-[9.191px] lg:text-[14px] lg:leading-[20px]">
          <img src="/explore-refresh.svg" alt="" aria-hidden="true" width="17.5461" height="17.5461" />
          Reset
        </button>
      </div>
      <div className="mt-2 lg:mt-[16.711px]">
        {UNIVERSITIES.map((u) => (
          <Radio key={u} name="university" checked={uni === u} onChange={() => setUni(u)}>{u}</Radio>
        ))}
      </div>
      <hr className="my-[10px] border-[#e4eafb] dark:border-[#242424] lg:my-0 lg:mt-[16.711px]" />
      <h2 className="flex items-center gap-2 text-[13px] font-semibold leading-[18px] text-[#0b1748] dark:text-white lg:mt-[16.711px] lg:gap-[10.026px] lg:text-[16px] lg:leading-[24px]">
        <img src="/explore-level.svg" alt="" aria-hidden="true" width="20.8882" height="20.0526" className="hidden lg:block" />
        Level
      </h2>
      <div className="mt-2 lg:mt-[8.355px]">
        {LEVELS.map((l) => (
          <Radio key={l.id} name="level" checked={level === l.id} onChange={() => setLevel(l.id)}>{l.label}</Radio>
        ))}
      </div>
      <button
        type="button"
        onClick={() => {
          setApplied({ uni, level });
          setFiltersOpen(false);
        }}
        className="mt-3 flex h-[31px] w-full cursor-pointer items-center justify-center gap-1 rounded-full border border-[#1768e8] text-[10px] font-semibold text-[#1768e8] transition hover:bg-[#3b82f6]/10 dark:text-white lg:mt-[16.711px] lg:h-[40.105px] lg:gap-[8.355px] lg:rounded-[20.888px] lg:text-[14px] lg:leading-[20px]"
      >
        <img src="/explore-filter-desktop.svg" alt="" aria-hidden="true" width="17.5461" height="17.5461" className="hidden lg:block" />
        <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden className="lg:hidden"><path d="M2 3h14l-5.5 6.5V15l-3-1.5v-4z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>
        Apply Filters
      </button>
    </>
  );

  return (
    <div className="relative isolate min-h-screen bg-white bg-[linear-gradient(121.763deg,#fff_13.28%,#fbfcff_68.747%,#e8e1ff_108.91%)] dark:bg-none dark:bg-[#121214] max-sm:bg-none">
      <div aria-hidden className="pointer-events-none absolute -left-40 top-40 -z-10 hidden h-[520px] w-[520px] rounded-full bg-[#1d3a8a]/25 blur-[120px] dark:block" />
      <div aria-hidden="true" className="pointer-events-none fixed bottom-0 left-0 z-0 hidden h-[102px] w-screen overflow-hidden max-sm:block">
        <img src="/explore-bottom-wave.svg" alt="" width="381" height="102" className="absolute bottom-0 left-1/2 max-w-none -translate-x-1/2" />
      </div>
      <img src="/explore-bottom-wave-desktop.svg" alt="" aria-hidden="true" width="1519" height="171.705" className="pointer-events-none fixed inset-x-0 bottom-0 z-0 hidden h-auto w-full max-w-none sm:block" />
      <div className="relative z-10 mx-auto w-[min(1397px,92vw)] px-[8.08%] pb-[76px] pt-[min(7.5vw,114px)] max-sm:mx-[20px] max-sm:w-[calc(100%-40px)] max-sm:px-0 max-sm:pb-24 max-sm:pt-[64px]">
        <h1 className="mb-0 font-clash text-[clamp(36px,3.3vw,50.132px)] font-medium leading-[1.117] tracking-[-0.45px] max-sm:text-[32px] max-sm:leading-[35.86px] max-sm:tracking-normal">
          <span className="text-[#070d43] dark:text-white">Explore</span> <span className="text-[#0866ff] dark:text-[#7da8ff]">Courses</span>
        </h1>

        <label className="mt-[15px] flex h-[55.145px] items-center gap-[18.382px] rounded-[28.408px] border border-[#e0e8f9] bg-white pl-[20.888px] pr-[15.875px] shadow-[0_4.178px_11.697px_rgba(80,124,208,0.04)] focus-within:border-[#3b82f6] dark:border-[#2a2a2a] dark:bg-[#0f0f0f] max-sm:mt-[16px] max-sm:h-[48px] max-sm:gap-[10px] max-sm:rounded-[16px] max-sm:pl-[16px] max-sm:pr-[14px]">
          <img src="/explore-search.svg" alt="" aria-hidden="true" width="19.5182" height="21.5679" className="hidden shrink-0 max-sm:block" />
          <img src="/explore-search-desktop.svg" alt="" aria-hidden="true" width="23.3947" height="23.3947" className="shrink-0 max-sm:hidden" />
          <input
            ref={search}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search for courses..."
            aria-label="Search for courses"
            className="min-w-0 flex-1 bg-transparent text-[14px] leading-[20px] text-[#4b5f8c] outline-none placeholder:text-[#4b5f8c] dark:text-white dark:placeholder:text-[#8a8a8a] max-sm:placeholder:text-[#5a6b94]"
          />
        </label>

        <div className="mt-[29.243px] grid items-start gap-[20.053px] lg:grid-cols-[22.8%_minmax(0,1fr)] max-sm:mt-[21px] max-sm:grid-cols-1 max-sm:gap-0">
          <aside className="rounded-[23.395px] border border-[#e0e8f9] bg-white pb-[17.546px] pl-[20.053px] pr-[17.546px] pt-[27.572px] shadow-[0_4.178px_11.697px_rgba(80,124,208,0.04)] dark:border-[#242424] dark:bg-[#111111] lg:sticky lg:top-[16px] max-sm:hidden">
            <div className="flex items-center justify-between lg:hidden">
              <button type="button" onClick={() => setFiltersOpen((o) => !o)} aria-expanded={filtersOpen} className="flex cursor-pointer items-center gap-2 font-semibold text-[#0f1713] dark:text-white">
                <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden><path d="M2 3h14l-5.5 6.5V15l-3-1.5v-4z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>
                Filters
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden className={'transition ' + (filtersOpen ? 'rotate-180' : '')}><path d="m3 5 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
              </button>
              <span className="text-sm text-[#6d7470] dark:text-[#a3a3a3]">{[applied.uni, applied.level].filter(Boolean).join(' · ') || 'All'}</span>
            </div>
            <div className={(filtersOpen ? 'mt-5 block' : 'hidden') + ' lg:mt-0 lg:block'}>
              {renderFilters()}
            </div>
          </aside>

          <section aria-live="polite">
            <div className="flex h-[36.763px] items-center justify-between gap-4 max-sm:h-[31px]">
              <p className="text-[16.511px] font-medium text-[#070d43] dark:text-white max-sm:text-[14px] max-sm:tracking-[-0.3012px]">
                <span className="font-semibold">{programs.length} {programs.length === 1 ? 'Course' : 'Courses'}</span>{' '}
                <span className="font-normal text-[#3c507d]">found</span>
              </p>
              <button
                type="button"
                onClick={() => setFiltersOpen((o) => !o)}
                aria-expanded={filtersOpen}
                aria-controls="explore-mobile-filters"
                className="hidden h-[36px] w-[103px] cursor-pointer items-center justify-center gap-[6px] rounded-[18px] border border-[#cfdaf0] bg-white text-[12px] font-medium text-[#070d43] max-sm:flex"
              >
                <img src="/explore-filter.svg" alt="" aria-hidden="true" width="15.1496" height="15.1496" />
                Filters
                <img src="/explore-chevron-down.svg" alt="" aria-hidden="true" width="13.5542" height="13.5542" className={filtersOpen ? 'rotate-180' : ''} />
              </button>
              <label className="relative max-sm:hidden">
                <span className="sr-only">Sort</span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as 'popular' | 'name')}
                  className="h-[36.763px] w-[114.467px] cursor-pointer appearance-none rounded-[19.217px] border border-[#cfdaf0] bg-white pl-[16px] pr-9 text-[14px] text-[#070d43] outline-none focus:border-[#3b82f6] dark:border-[#2a2a2a] dark:bg-[#0f0f0f] dark:text-white"
                >
                  <option value="popular">Popular</option>
                  <option value="name">Name A–Z</option>
                </select>
                <img src="/explore-chevron-down-desktop.svg" alt="" aria-hidden="true" width="15.0395" height="15.0395" className="pointer-events-none absolute right-[16px] top-1/2 -translate-y-1/2" />
              </label>
            </div>

            {filtersOpen ? (
              <div id="explore-mobile-filters" className="mt-[14px] hidden rounded-[16px] border border-[#e0e8f9] bg-white p-4 shadow-[0_3px_8px_rgba(80,124,208,0.04)] max-sm:block">
                {renderFilters()}
              </div>
            ) : null}

            {visiblePrograms.length ? (
              <div className="mt-[6.684px] grid grid-cols-2 gap-x-[10.862px] gap-y-[6.684px] max-sm:mt-[12px] max-sm:grid-cols-1 max-sm:gap-y-[12px]">
                {visiblePrograms.map((p) => (
                  <Card
                    key={p.slug}
                    title={p.slug === 'csit' ? 'Bsc.CSIT' : p.short}
                    subtitle={p.name}
                    place={placeOf(p)}
                    chips={p.years ? [`${p.years} ${p.years === 1 ? 'Year' : 'Years'}`] : []}
                    icon={p.icon === 'chip' ? <ChipIcon /> : <CodeIcon />}
                    to={p.soon ? undefined : `/programs/${p.slug}`}
                    soon={p.soon}
                  />
                ))}
              </div>
            ) : (
              <div className="mt-[6px] rounded-[18px] border border-dashed border-[#d6dad8] px-6 py-14 text-center dark:border-[#2c2c2c]">
                <p className="text-lg font-semibold text-[#0f1713] dark:text-white">Coming soon</p>
                <p className="mt-2 text-sm text-[#6d7470] dark:text-[#a3a3a3]">No programme matches these filters yet. Reset them to see every programme.</p>
              </div>
            )}

            {pageCount > 1 ? (
              <nav aria-label="Course pages" className="relative z-10 mt-[30px] flex items-center justify-center gap-[5px]">
                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={page === 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  className="flex h-[30px] w-[30px] items-center justify-center rounded-[8px] bg-white text-[#1b3562] disabled:text-[#c2cde0] dark:bg-[#111111]"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden><path d="m10 3-5 5 5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
                {pageItems.map((item, index) => item === 'ellipsis' ? (
                  <span key={`ellipsis-${index}`} className="px-[2px] text-[11px] text-[#0b1748]">...</span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    aria-label={`Page ${item}`}
                    aria-current={page === item ? 'page' : undefined}
                    onClick={() => setPage(item)}
                    className={'flex h-[30px] min-w-[30px] items-center justify-center rounded-[8px] px-[8px] text-[14px] ' + (page === item ? 'bg-[#1768e8] font-semibold text-white' : 'bg-white text-[#0b1748] dark:bg-[#111111]')}
                  >
                    {item}
                  </button>
                ))}
                <button
                  type="button"
                  aria-label="Next page"
                  disabled={page === pageCount}
                  onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                  className="flex h-[30px] w-[30px] items-center justify-center rounded-[8px] bg-white text-[#1b3562] disabled:text-[#c2cde0] dark:bg-[#111111]"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
              </nav>
            ) : null}

            {extra.length ? (
              <>
                <h2 className="mt-14 text-lg font-medium text-[#0f1713] dark:text-white">Free to try</h2>
                <div className="mt-5 grid gap-5 xl:grid-cols-2">
                  {extra.map((c) => (
                    <Card
                      key={c.slug}
                      title={c.title}
                      subtitle={c.tagline}
                      place={c.level || SITE}
                      chips={[c.pricePaisa ? 'Paid' : 'Free', `${c.lessonCount} ${c.lessonCount === 1 ? 'lesson' : 'lessons'}`]}
                      icon={<BookIcon />}
                      to={`/courses/${c.slug}`}
                    />
                  ))}
                </div>
              </>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
