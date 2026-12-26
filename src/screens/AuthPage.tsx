// Sign in, sign up and password reset, drawn from the Figma login frame
// (file ydSXztHD5h1CdcrtWolYgE, node 340:8545): the NS logo, two icon inputs,
// a navy button, "or", Google (sign-in only), and a one-line switch to the other form.
// Sign-up is by email only, and the emailed code comes first (2026-12-25, user: "only keep the email thing on the
// signup and need to verify email using otp before proceeding"). The code works for a day, so the page remembers
// which address is waiting for one.
// Sign-up asks only for email and password (the frame has no name field);
// the name defaults to the email's first part and can be changed later.
// When the server emails codes (config.emailCodes), sign-up asks for the
// 6-digit code before the account exists, and /forgot resets a password.
import { useEffect, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { SITE, useSeo } from '../lib/seo';
import { config } from '../lib/config';
import { safeNext } from '../lib/next';
import type { User } from '../lib/types';
import { SKETCHES } from '../landing/sketches';

const nameFromEmail = (email: string) => {
  const local = email.split('@')[0].replace(/[._\-+0-9]+/g, ' ').trim();
  return local ? local.replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 60) : 'Learner';
};

/** Accounts are ready to learn straight away: the old onboarding step (name +
 *  answer language) is filled in quietly with defaults. */
export async function completeProfile(u: User, setUser: (u: User) => void) {
  if (u.onboarded !== false) return u;
  const { user } = await api<{ user: User }>('/api/me/profile', {
    method: 'PUT',
    body: { name: u.name?.trim() || nameFromEmail(u.email), languagePref: u.languagePref || 'EN' },
  });
  setUser(user);
  return user;
}

const WAIT_KEY = 'ns-signup-wait';
const DAY = 24 * 3600 * 1000; // as long as the server keeps a sign-up code (store.CodeTTL)
/** The address a sign-up code was sent to in the last day, or ''. */
function waitingEmail(): string {
  try {
    const w = JSON.parse(localStorage.getItem(WAIT_KEY) ?? 'null') as { email?: unknown; at?: unknown } | null;
    return w && typeof w.email === 'string' && Date.now() - Number(w.at) < DAY ? w.email : '';
  } catch { return ''; }
}
function setWaiting(email: string) {
  try {
    if (email) localStorage.setItem(WAIT_KEY, JSON.stringify({ email, at: Date.now() }));
    else localStorage.removeItem(WAIT_KEY);
  } catch { /* private mode */ }
}

function useCooldown() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return [left, () => setLeft(60)] as const;
}

const ic = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const MailIcon = () => (<svg {...ic}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>);
const LockIcon = () => (<svg {...ic} width={16} height={16}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>);
const KeyIcon = () => (<svg {...ic} width={16} height={16}><circle cx="8" cy="15" r="4" /><path d="m10.8 12.2 8.2-8.2M17 6l2 2M15 8l2 2" /></svg>);
const EyeIcon = ({ off }: { off: boolean }) => (
  <svg {...ic} width={24} height={24} strokeWidth={1.4}>
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="M4 4l16 16" />}
  </svg>
);

function FInput({ icon, invalid, right, ...rest }: InputHTMLAttributes<HTMLInputElement> & { icon: ReactNode; invalid?: boolean; right?: ReactNode }) {
  return (
    <label
      className={
        'flex h-[52px] w-full items-center gap-2 rounded-[12px] border bg-card px-4 text-text-secondary transition focus-within:border-brand focus-within:ring-2 focus-within:ring-blue-600/15 ' +
        (invalid ? 'border-[#c53030]' : 'border-border')
      }
    >
      <span className="flex w-[18px] shrink-0 justify-center">{icon}</span>
      <input
        {...rest}
        aria-invalid={invalid || undefined}
        className="h-full min-w-0 flex-1 bg-transparent font-sans text-base text-text-primary !outline-none placeholder:text-text-secondary"
      />
      {right}
    </label>
  );
}

function PrimaryButton({ children, disabled }: { children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="submit"
      disabled={disabled}
      className="ns-btn ns-btn-lg w-full"
    >
      {children}
    </button>
  );
}

function Or() {
  return (
    <div className="flex items-center text-[13px] text-text-secondary">
      <span className="h-px flex-1 bg-border" />
      <span className="px-3">or</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

function Google({ next, label }: { next: string; label: string }) {
  const [going, setGoing] = useState(false);
  return (
    <a
      href={`/api/auth/google/start?next=${encodeURIComponent(next)}`}
      onClick={() => setGoing(true)}
      className="ns-btn ns-btn-outline ns-btn-lg w-full"
    >
      <img src="/app/google.webp" width={21} height={21} alt="" />
      <span className="ml-1">{going ? 'Redirecting...' : label}</span>
    </a>
  );
}

// One drawing per corner, from the landing's set: atom, triangle, leaf, monitor.
const CORNERS = [
  { d: SKETCHES[0].d[0], at: 'left-[9%] top-[14%] -rotate-6' },
  { d: SKETCHES[1].d[0], at: 'right-[9%] top-[14%] rotate-6' },
  { d: SKETCHES[3].d[2], at: 'bottom-[14%] left-[12%] rotate-3' },
  { d: SKETCHES[6].d[0], at: 'bottom-[14%] right-[12%] -rotate-6' },
];

/** A white card on the site's soft background (2026-12-22, user: "make this a bit … good looking as well"). */
function Shell({ children, heading, sub }: { children: ReactNode; heading: string; sub?: string }) {
  return (
    <div className="relative isolate flex min-h-[calc(100dvh/var(--z,1))] items-center justify-center overflow-hidden bg-bg-secondary px-4 py-10 text-text-primary">
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[720px] w-[1000px] max-w-[170%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(220,250,114,.5),transparent)] dark:opacity-15" />
      {CORNERS.map((c) => (
        <svg key={c.at} viewBox="0 0 200 200" aria-hidden="true" className={`ns-sketch pointer-events-none absolute -z-10 w-[clamp(110px,10vw,150px)] max-lg:hidden ${c.at}`} dangerouslySetInnerHTML={{ __html: c.d }} />
      ))}
      <div className="w-full max-w-[420px] rounded-[20px] border border-border bg-card p-9 shadow-[0_24px_60px_-28px_rgba(16,24,40,.28)] max-sm:p-6">
        <Link to="/" reloadDocument aria-label={`${SITE} home`} className="relative mx-auto block h-[28px] w-[210px]">
          <img src="/brand-logo.svg" width={184} height={47} alt={SITE} className="absolute left-0 top-[-13px] h-[54px] w-[210px] max-w-none dark:brightness-0 dark:invert" />
        </Link>
        <div className="mt-7 text-center">
          <h1 className="ns-title">{heading}</h1>
          {sub ? <p className="mt-2 text-[15px] leading-6 text-text-secondary [overflow-wrap:anywhere]">{sub}</p> : null}
        </div>
        <div className="mt-7">{children}</div>
      </div>
    </div>
  );
}

const Err = ({ msg }: { msg: string }) => (msg ? <p role="alert" className="text-sm text-destructive">{msg}</p> : null);
const linkCls = 'font-semibold text-brand-text';

export default function AuthPage({ mode }: { mode: 'login' | 'signup' | 'forgot' }) {
  const { user, login, signup, verifySignup, startReset, finishReset, setUser } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const isSignup = mode === 'signup';
  const isForgot = mode === 'forgot';
  useSeo({ title: `${isSignup ? 'Create account' : isForgot ? 'Reset password' : 'Sign in'} · ${SITE}`, noindex: true });

  const [email, setEmail] = useState(() => (isSignup ? waitingEmail() : isForgot ? user?.email ?? '' : ''));
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState(params.get('error') ?? '');
  const [loading, setLoading] = useState(false);
  const [codeSent, setCodeSent] = useState(() => isSignup && config.emailCodes && !!waitingEmail());
  const [code, setCode] = useState('');
  const [cooldown, startCooldown] = useCooldown();

  // A signed-in learner may reset their password too (Settings → Change password).
  if (user && !loading && !isForgot) {
    return <Navigate to={user.onboarded === false ? `/onboarding?next=${encodeURIComponent(next)}` : next} replace />;
  }

  // A brand-new account answers two quick questions first (programme, semester): /onboarding.
  async function arrive(u: User) {
    setUser(u);
    navigate(u.onboarded === false ? `/onboarding?next=${encodeURIComponent(next)}` : next, { replace: true });
  }

  async function run(fn: () => Promise<void>) {
    setError('');
    setLoading(true);
    try {
      await fn();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      if (isSignup) {
        const u = await signup(nameFromEmail(email), email, password);
        if (!u) {
          setWaiting(email);
          setCodeSent(true);
          setCode('');
          startCooldown();
          return;
        }
        await arrive(u);
      } else {
        await arrive(await login(email, password));
      }
    });
  };

  const carry = params.get('next') ? `?next=${encodeURIComponent(next)}` : '';
  const codeInput = (
    <FInput
      icon={<KeyIcon />}
      value={code}
      onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9]{6}"
      placeholder="6-digit code"
      aria-label="6-digit code"
      invalid={Boolean(error)}
      autoFocus
      required
    />
  );
  const resendRow = (onResend: () => void) => (
    <div className="flex items-center justify-between text-sm text-text-secondary">
      <button type="button" className="cursor-pointer disabled:cursor-default disabled:opacity-60" disabled={cooldown > 0 || loading} onClick={onResend}>
        {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
      </button>
      <button type="button" className={linkCls + ' cursor-pointer'} onClick={() => { setWaiting(''); setCodeSent(false); setError(''); }}>
        Change email
      </button>
    </div>
  );

  if (isSignup && codeSent) {
    return (
      <Shell heading="Check your email" sub={`We sent a 6-digit code to ${email}. It works for 1 day.`}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void run(async () => { const u = await verifySignup(email, code); setWaiting(''); await arrive(u); }); }}>
          {codeInput}
          <Err msg={error} />
          <div className="pt-2"><PrimaryButton disabled={loading || code.length !== 6}>{loading ? 'Checking...' : 'Verify and create account'}</PrimaryButton></div>
          <div className="pt-2">{resendRow(() => {
            // Opened again later: the password isn't here any more, so the form asks for it.
            if (!password) { setCodeSent(false); setError('Enter your password again and we will send a new code.'); return; }
            void run(async () => { await signup(nameFromEmail(email), email, password); setWaiting(email); startCooldown(); });
          })}</div>
        </form>
      </Shell>
    );
  }

  if (isForgot) {
    const sendCode = () => run(async () => { await startReset(email); setCodeSent(true); setCode(''); startCooldown(); });
    if (!codeSent) {
      return (
        <Shell heading="Reset your password" sub="We'll email you a 6-digit code.">
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void sendCode(); }}>
            <FInput icon={<MailIcon />} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" autoComplete="email" invalid={Boolean(error)} autoFocus required />
            <Err msg={error} />
            <div className="pt-2"><PrimaryButton disabled={loading}>{loading ? 'Sending...' : 'Send code'}</PrimaryButton></div>
          </form>
          {user ? (
            <p className="mt-5 text-center text-[15px]"><Link to={next} className={linkCls}>Back</Link></p>
          ) : (
            <p className="mt-5 text-center text-[15px] text-text-secondary">Remembered it? <Link to={`/login${carry}`} className={linkCls}>Sign in</Link></p>
          )}
        </Shell>
      );
    }
    return (
      <Shell heading="Check your email" sub={`We sent a 6-digit code to ${email}.`}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (password !== password2) return setError('Passwords do not match.');
            void run(async () => arrive(await finishReset(email, code, password)));
          }}
        >
          {codeInput}
          <FInput icon={<LockIcon />} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="New password" aria-label="New password" autoComplete="new-password" minLength={8} required />
          <FInput icon={<LockIcon />} type="password" value={password2} onChange={(e) => setPassword2(e.target.value)} placeholder="Confirm new password" aria-label="Confirm new password" autoComplete="new-password" required />
          <Err msg={error} />
          <div className="pt-2"><PrimaryButton disabled={loading || code.length !== 6}>{loading ? 'Saving...' : 'Set new password'}</PrimaryButton></div>
          <div className="pt-2">{resendRow(() => void sendCode())}</div>
        </form>
      </Shell>
    );
  }

  return (
    <Shell heading={isSignup ? 'Create your account' : 'Welcome back'} sub={isSignup ? 'Free to start. It takes less than a minute.' : 'Sign in to keep learning.'}>
      <form onSubmit={onSubmit}>
        <div className="space-y-3">
          <FInput icon={<MailIcon />} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" autoComplete="email" invalid={Boolean(error)} required />
          <FInput
            icon={<LockIcon />}
            type={show ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            aria-label="Password"
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            minLength={isSignup ? 8 : undefined}
            invalid={Boolean(error)}
            required
            right={
              <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} className="-mr-1 flex h-8 w-8 cursor-pointer items-center justify-center text-text-muted">
                <EyeIcon off={!show} />
              </button>
            }
          />
        </div>
        {error ? <div className="mt-3"><Err msg={error} /></div> : null}
        {!isSignup && config.emailCodes ? (
          <div className="mt-2 text-right">
            <Link to={`/forgot${carry}`} className="text-sm text-text-secondary hover:text-brand-text">Forgot password?</Link>
          </div>
        ) : null}
        <div className="mt-5">
          <PrimaryButton disabled={loading}>{loading ? (isSignup ? 'Creating account...' : 'Signing in...') : isSignup ? 'Sign up' : 'Sign in'}</PrimaryButton>
        </div>
      </form>
      {config.googleAuth && !isSignup ? (
        <>
          <div className="mt-5"><Or /></div>
          <div className="mt-5"><Google next={next} label="Continue with Google" /></div>
        </>
      ) : null}
      <p className="mt-5 text-center text-[15px] text-text-secondary">
        {isSignup ? 'Existing user?' : 'New user?'}{' '}
        <Link to={`${isSignup ? '/login' : '/signup'}${carry}`} className={linkCls + ' ml-1'}>
          {isSignup ? 'Sign in' : 'Sign up'}
        </Link>
      </p>
    </Shell>
  );
}
