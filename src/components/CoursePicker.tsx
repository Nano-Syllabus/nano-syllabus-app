// "What do you study?" (level) → "Which programme?" → "Which semester are you in?": the picker shared by /onboarding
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

// Level first (2026-12-17, user: "make this page as level, example +2, bachelor also"): +2 and Bachelor are always
// offered; any other level a programme names (Master, Diploma …) follows. A level with no open programme yet says so.
const plusTwo = (l: string) => /\+\s*2|class\s*1[12]|higher secondary|\bneb\b/i.test(l);
const levelOf = (p: Program) => (plusTwo(p.level || '') ? '+2' : p.level || 'Other');
const LEVEL_NOTE: Record<string, string> = { '+2': 'Class 11 and 12', Bachelor: 'University degree', Master: 'Postgraduate', Diploma: 'Diploma' };

/** Level → programme → semester; `onPick(programme, semester no)` once all are known (one-group programmes skip the semester). */
export function CoursePicker({ busy, onPick, titleId, eyebrow }: { busy: boolean; onPick: (p: Program, no: number | null) => void; titleId?: string; eyebrow?: (step: number, of: number) => string }) {
  const programs = useOpenPrograms();
  const [level, setLevel] = useState<string | null>(null);
  const [program, setProgram] = useState<Program | null>(null);
  const levels = programs == null ? null : [...new Set(['+2', 'Bachelor', ...programs.map(levelOf)])];
  const inLevel = (l: string) => (programs ?? []).filter((p) => levelOf(p) === l);
  const pickProgram = (p: Program) => {
    // a licence / entrance programme has one group ("Subjects"): nothing to ask
    if (p.semesters.length <= 1) return void onPick(p, p.semesters[0]?.no ?? null);
    setProgram(p);
  };
  const step = program ? 3 : level ? 2 : 1;
  const yearly = program?.semesters.every((s) => /^class|^year/i.test(s.part) && !/part/i.test(s.part));
  const title = program ? (yearly ? 'Which year are you in?' : 'Which semester are you in?') : level ? 'Which programme?' : 'What do you study?';
  const sub = program ? 'We’ll open your syllabus there. You can change it any time.' : level ? `Pick your ${level === '+2' ? '+2 stream' : level.toLowerCase() + ' programme'}.` : 'Pick your level and we’ll show your exact syllabus.';
  const back = 'cursor-pointer rounded-full bg-[#eef1fb] px-3 py-1 text-[13px] font-semibold text-[#142c7d] transition hover:bg-[#e2e7fa] disabled:opacity-50 dark:bg-white/10 dark:text-[#8ea4ff]';
  return (
    <>
      <p className="text-center text-xs font-semibold uppercase tracking-[.12em] text-[#69738e] dark:text-[#a6a6af]">{eyebrow ? eyebrow(step, 3) : `Step ${step} of 3`}</p>
      <h1 id={titleId} className="mt-2 text-center text-[22px] font-semibold leading-tight">{title}</h1>
      <p className="mt-1 text-center text-sm text-[#595959] dark:text-[#a6a6af]">{sub}</p>
      {level ? (
        // What's chosen so far, each a way back (the programme stays in view while picking the semester).
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2" aria-label="Your choices">
          <button type="button" className={back} disabled={busy} onClick={() => { setProgram(null); setLevel(null); }} aria-label={`Level: ${level}. Change`}>{level} <span aria-hidden>✕</span></button>
          {program ? <button type="button" className={back} disabled={busy} onClick={() => setProgram(null)} aria-label={`Programme: ${program.short}. Change`} title={program.name}>{program.short} <span aria-hidden>✕</span></button> : null}
        </div>
      ) : null}
      <div className="mt-6">
        {levels == null ? (
          <div aria-busy className="grid grid-cols-2 gap-3">{[0, 1].map((k) => <div key={k} className="h-[64px] animate-pulse rounded-[14px] bg-black/5 dark:bg-white/5" />)}</div>
        ) : !level ? (
          <ul className="grid grid-cols-2 gap-3" aria-label="Levels">
            {levels.map((l) => {
              const n = inLevel(l).length;
              return (
                <li key={l} className="h-full">
                  <button type="button" className={`${card} ${idle} h-full flex-col !items-start !gap-0`} disabled={busy || !n} onClick={() => { const only = inLevel(l); setLevel(l); if (only.length === 1) pickProgram(only[0]); }}>
                    <span className="font-semibold">{l}</span>
                    <span className="text-[12px] text-[#69738e] dark:text-[#a6a6af]">{n ? `${n} ${n === 1 ? 'programme' : 'programmes'}` : `${LEVEL_NOTE[l] ? LEVEL_NOTE[l] + ' · ' : ''}Coming soon`}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : !program ? (
          <ul className="space-y-3" aria-label="Programmes">
            {inLevel(level).map((p) => (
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
        ) : (
          <ul className="grid grid-cols-2 gap-3" aria-label={yearly ? 'Years' : 'Semesters'}>
            {program.semesters.map((s) => (
              <li key={s.no}>
                <button type="button" className={`${card} ${idle} flex-col !items-start !gap-0`} disabled={busy} onClick={() => onPick(program, s.no)}>
                  <span className="font-semibold">{s.part === 'Subjects' ? 'Subjects' : yearly ? s.part : `Semester ${s.no}`}</span>
                  <span className="text-[12px] text-[#69738e] dark:text-[#a6a6af]">{!yearly && s.part !== 'Subjects' ? `${s.part.replace(' · ', ', ')} · ` : ''}{s.subjects.length ? `${s.subjects.length} ${s.subjects.length === 1 ? 'subject' : 'subjects'}` : 'Coming soon'}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
