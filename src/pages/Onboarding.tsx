// /onboarding: the first screen of a new account (user, 2026-12-13: "ask the semester
// to get started easy"). Two quick picks, then straight to that semester:
//   1. What do you study?   (open programmes)
//   2. Which semester are you in?   (skipped for a programme with one group, e.g. licence)
// The programme is saved on the account (PUT /api/me/program); the semester becomes the
// You page's current semester and is starred on Topics so it sits first. "Skip for now"
// keeps the old behaviour (defaults, no questions). Existing accounts never see this.
import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { SITE, useSeo } from '../lib/seo';
import type { User } from '../lib/types';
import type { Program } from '../data/curriculum';
import { CoursePicker, rememberSemester } from '../components/CoursePicker';
import { APP_START, completeProfile } from './AuthPage';

const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : APP_START);

export default function Onboarding() {
  const { user, ready, setUser } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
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

  return (
    <div className="flex min-h-[calc(100dvh/var(--z,1))] items-start justify-center bg-white px-4 py-10 text-[#16171b] dark:bg-[#121214] dark:text-white sm:items-center">
      <div className="w-full max-w-[440px]">
        <Link to="/" reloadDocument aria-label={`${SITE} home`} className="relative mx-auto block h-[30px] w-[220px]">
          <img src="/brand-logo.svg" width={184} height={47} alt={SITE} className="absolute left-0 top-[-13px] h-[56.5px] w-[220px] max-w-none dark:brightness-0 dark:invert" />
        </Link>
        <div className="mt-8"><CoursePicker busy={busy} onPick={(p, no) => void finish(p, no)} eyebrow={(step) => `Let’s get you started · Step ${step} of 2`} /></div>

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
