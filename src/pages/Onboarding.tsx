// /onboarding: the first screen of a new account (user, 2026-12-13: "ask the semester
// to get started easy"). Two quick picks, then straight to that semester:
//   1. What do you study?   (open programmes)
//   2. Which semester are you in?   (skipped for a programme with one group, e.g. licence)
// The programme is saved on the account (PUT /api/me/program); the semester becomes the
// You page's current semester and is starred on Topics so it sits first. "Skip for now"
// keeps the old behaviour (defaults, no questions). Existing accounts never see this.
import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api, useQuery } from '../lib/api';
import { useAuth } from '../lib/auth';
import { SITE, useSeo } from '../lib/seo';
import type { User } from '../lib/types';
import { PROGRAMS, type Program } from '../data/curriculum';
import { APP_START, completeProfile } from './AuthPage';

const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : APP_START);
// Same keys as src/lib/semester.ts (You page) and Topics.tsx (starred semesters).
const SEM_KEY = 'ns-you-semester';
const STAR_KEY = 'ns-starred-semesters';

function rememberSemester(program: string, no: number) {
  try {
    localStorage.setItem(SEM_KEY, String(no));
    const stars: string[] = JSON.parse(localStorage.getItem(STAR_KEY) || '[]');
    const key = `${program}-${no}`;
    if (!stars.includes(key)) localStorage.setItem(STAR_KEY, JSON.stringify([key, ...stars]));
  } catch { /* private mode */ }
}

const card = 'flex w-full cursor-pointer items-center gap-3 rounded-[14px] border bg-white px-4 py-[14px] text-left shadow-[0_4px_10px_rgba(0,0,0,0.06)] transition hover:border-[#142c7d] disabled:cursor-default disabled:opacity-50 dark:bg-[#18181a]';
const idle = 'border-[rgba(0,0,0,0.15)] dark:border-white/15';

export default function Onboarding() {
  const { user, ready, setUser } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const { data, error: listError } = useQuery<{ programs: Program[] }>('programs', '/api/programs');
  const programs = (data?.programs?.filter((p) => p?.slug && Array.isArray(p.semesters)) ?? (listError ? PROGRAMS : null))?.filter((p) => !p.soon) ?? null;
  const [program, setProgram] = useState<Program | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useSeo({ title: `Welcome · ${SITE}`, noindex: true });

  if (!user && ready) return <Navigate to="/login?next=/onboarding" replace />;
  if (user && user.onboarded !== false && !busy) return <Navigate to={next} replace />;

  // Where to go after: a page they were heading to (a lesson link) wins; else their semester.
  const finish = async (p: Program | null, no: number | null) => {
    if (!user) return;
    setBusy(true);
    setError('');
    try {
      let u: User = await completeProfile(user, setUser);
      if (p) {
        u = (await api<{ user: User }>('/api/me/program', { method: 'PUT', body: { program: p.slug } })).user;
        if (no != null) rememberSemester(p.slug, no);
        setUser(u);
      }
      navigate(p && next === APP_START ? `/app/topics/${p.slug}` : next, { replace: true });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const pickProgram = (p: Program) => {
    // a licence / entrance programme has one group ("Subjects"): nothing to ask
    if (p.semesters.length <= 1) return void finish(p, p.semesters[0]?.no ?? null);
    setProgram(p);
  };

  const step = program ? 2 : 1;
  return (
    <div className="flex min-h-[calc(100dvh/var(--z,1))] items-start justify-center bg-white px-4 py-10 text-[#16171b] dark:bg-[#121214] dark:text-white sm:items-center">
      <div className="w-full max-w-[440px]">
        <Link to="/" reloadDocument aria-label={`${SITE} home`} className="relative mx-auto block h-[30px] w-[220px]">
          <img src="/brand-logo.svg" width={184} height={47} alt={SITE} className="absolute left-0 top-[-13px] h-[56.5px] w-[220px] max-w-none dark:brightness-0 dark:invert" />
        </Link>
        <p className="mt-8 text-center text-xs font-semibold uppercase tracking-[.12em] text-[#69738e] dark:text-[#a6a6af]">Let&apos;s get you started · Step {step} of 2</p>
        <h1 className="mt-2 text-center text-[22px] font-semibold leading-tight">{program ? 'Which semester are you in?' : 'What do you study?'}</h1>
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
                    <button type="button" className={`${card} ${idle} flex-col !items-start !gap-0`} disabled={busy} onClick={() => void finish(program, s.no)}>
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

        {error ? <p role="alert" className="mt-4 text-center text-sm text-[#c53030]">{error}</p> : null}
        {busy ? <p className="mt-4 text-center text-sm text-[#69738e]" role="status">Setting up your account…</p> : null}
        <p className="mt-8 text-center">
          <button type="button" className="cursor-pointer text-sm text-[#69738e] underline-offset-4 hover:underline disabled:opacity-50 dark:text-[#a6a6af]" disabled={busy} onClick={() => void finish(null, null)}>
            Skip for now
          </button>
        </p>
      </div>
    </div>
  );
}
