// "What do you study?" → "Which semester are you in?": the programme + semester picker shared by /onboarding
// (new accounts) and the Topics popup for a signed-in learner who has no programme yet (2026-12-17, user:
// "if not course selected ask doing pop up and set it"). Saving is the caller's job (`onPick`).
import { useState } from 'react';
import { useQuery } from '../lib/api';
import { PROGRAMS, type Program } from '../data/curriculum';

const card = 'flex w-full cursor-pointer items-center gap-3 rounded-[14px] border bg-white px-4 py-[14px] text-left shadow-[0_4px_10px_rgba(0,0,0,0.06)] transition hover:border-[#142c7d] disabled:cursor-default disabled:opacity-50 dark:bg-[#18181a]';
const idle = 'border-[rgba(0,0,0,0.15)] dark:border-white/15';

// Same keys as src/lib/semester.ts (You page) and Topics.tsx (starred semesters).
const SEM_KEY = 'ns-you-semester';
const STAR_KEY = 'ns-starred-semesters';
export function rememberSemester(program: string, no: number) {
  try {
    localStorage.setItem(SEM_KEY, String(no));
    const stars: string[] = JSON.parse(localStorage.getItem(STAR_KEY) || '[]');
    const key = `${program}-${no}`;
    if (!stars.includes(key)) localStorage.setItem(STAR_KEY, JSON.stringify([key, ...stars]));
  } catch { /* private mode */ }
}

/** The open programmes from the site, or the built-in list when the site can't be read. null = loading. */
export function useOpenPrograms(): Program[] | null {
  const { data, error } = useQuery<{ programs: Program[] }>('programs', '/api/programs');
  return (data?.programs?.filter((p) => p?.slug && Array.isArray(p.semesters)) ?? (error ? PROGRAMS : null))?.filter((p) => !p.soon) ?? null;
}

/** Two steps; `onPick(programme, semester no)` once both are known (one-group programmes skip the semester). */
export function CoursePicker({ busy, onPick, titleId, eyebrow }: { busy: boolean; onPick: (p: Program, no: number | null) => void; titleId?: string; eyebrow?: (step: number) => string }) {
  const programs = useOpenPrograms();
  const [program, setProgram] = useState<Program | null>(null);
  const pickProgram = (p: Program) => {
    // a licence / entrance programme has one group ("Subjects"): nothing to ask
    if (p.semesters.length <= 1) return void onPick(p, p.semesters[0]?.no ?? null);
    setProgram(p);
  };
  const step = program ? 2 : 1;
  return (
    <>
      <p className="text-center text-xs font-semibold uppercase tracking-[.12em] text-[#69738e] dark:text-[#a6a6af]">{eyebrow ? eyebrow(step) : `Step ${step} of 2`}</p>
      <h1 id={titleId} className="mt-2 text-center text-[22px] font-semibold leading-tight">{program ? 'Which semester are you in?' : 'What do you study?'}</h1>
      <p className="mt-1 text-center text-sm text-[#595959] dark:text-[#a6a6af]">
        {program ? <>We&apos;ll open <b className="font-semibold text-[#16171b] dark:text-white">{program.short}</b> at your semester. You can change it any time.</> : 'Pick your programme and we’ll show your exact syllabus.'}
      </p>
      <div className="mt-6">
        {!program ? (
          programs == null ? (
            <div aria-busy className="space-y-3">{[0, 1, 2].map((k) => <div key={k} className="h-[64px] animate-pulse rounded-[14px] bg-black/5 dark:bg-white/5" />)}</div>
          ) : (
            <ul className="space-y-3" aria-label="Programmes">
              {programs.map((p) => (
                <li key={p.slug}>
                  <button type="button" className={`${card} ${idle}`} disabled={busy} onClick={() => pickProgram(p)}>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-[#eef1fb] text-sm font-bold text-[#142c7d] dark:bg-white/10 dark:text-[#8ea4ff]">{p.short.slice(0, 4)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{p.short}</span>
                      <span className="block truncate text-[13px] text-[#69738e] dark:text-[#a6a6af]">{p.name}{p.place || p.university ? ` · ${p.place || p.university}` : ''}</span>
                    </span>
                    <span aria-hidden="true" className="text-[#9aa3b8]">→</span>
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : (
          <>
            <ul className="grid grid-cols-2 gap-3" aria-label="Semesters">
              {program.semesters.map((s) => (
                <li key={s.no}>
                  <button type="button" className={`${card} ${idle} flex-col !items-start !gap-0`} disabled={busy} onClick={() => onPick(program, s.no)}>
                    <span className="font-semibold">{s.part === 'Subjects' ? 'Subjects' : `Semester ${s.no}`}</span>
                    <span className="text-[12px] text-[#69738e] dark:text-[#a6a6af]">{s.part !== 'Subjects' ? `${s.part} · ` : ''}{s.subjects.length} subjects</span>
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="mt-4 cursor-pointer text-sm font-semibold text-[#142c7d] dark:text-[#8ea4ff]" disabled={busy} onClick={() => setProgram(null)}>← Change programme</button>
          </>
        )}
      </div>
    </>
  );
}
