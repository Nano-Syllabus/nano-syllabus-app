// Account settings (Figma 569:1514, 564:729, 632:967, 610:2309), reached from the top bar's menu (Settings):
//   /app/account                        Account (name, email, study details, password)
//   /app/account/premium                Premium (bought and locked subjects)
//   /app/account/premium/invoices/:id   One receipt (to print or save as PDF)
//   /app/account/preferences            Preferences (colours, motion)
//
// Only what is real is shown (2026-12-25). Gone with it: "Add another email", the password form that could not save,
// payment history and the invoice list (the same list as Premium, with empty dates), settings nothing reads (teacher,
// voice, board, sounds, reminders) and the ?demo=1 sample. Bring one back when the server has it.
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Skeleton } from '../ui/Skeleton';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { forgetSemester, semName, subjectIcon, useStudy } from '../lib/semester';
import { CoursePicker } from '../components/CoursePicker';
import { SITE, useSeo } from '../lib/seo';
import type { CourseDetail, User } from '../lib/types';
import { subjectCourse, usePrograms, type Semester } from '../data/curriculum';
import { getThemeMode, setThemeMode, type ThemeMode } from '../ui/theme';
import { setPref, usePrefs } from '../lib/prefs';
import { comboOf, comboPath } from '../lib/combo';

export type AccountTab = 'account' | 'premium' | 'invoice' | 'preferences';

const SUPPORT = 'mailto:contact@nanosyllabus.com';
const npr = (n: number) => `Rs. ${n.toLocaleString('en-IN')}`;

// ---- shared bits ---------------------------------------------------------------

function Sidebar({ tab }: { tab: AccountTab }) {
  const items: [AccountTab, string, string][] = [
    ['account', 'Account', '/app/account'],
    ['premium', 'Premium', '/app/account/premium'],
    ['preferences', 'Preferences', '/app/account/preferences'],
  ];
  return (
    <nav
      aria-label="Account"
      className="flex w-[296.268px] shrink-0 flex-col gap-[7.11px] self-start rounded-[20px] border-[1.185px] border-solid border-border p-[16.591px] max-md:w-full max-md:flex-row max-md:gap-1 max-md:overflow-x-auto max-md:rounded-full max-md:p-1 max-sm:gap-0 max-sm:rounded-[12px] max-sm:border-[0.75px] max-sm:bg-card max-sm:p-[5px]"
    >
      {items.map(([id, label, to]) => {
        const on = tab === id;
        return (
          <NavLink
            key={id}
            to={to}
            end
            aria-current={on ? 'page' : undefined}
            className={
              'rounded-[12px] px-[21.331px] py-[14.221px] text-[17.776px] transition max-md:shrink-0 max-md:rounded-full max-md:px-4 max-md:py-2 max-md:text-[15px] max-sm:flex-1 max-sm:rounded-[12px] max-sm:px-1 max-sm:py-[9px] max-sm:text-center max-sm:text-[12.66px] ' +
              (on
                ? 'bg-brand-soft font-semibold text-text-primary'
                : 'text-text-muted hover:bg-bg-secondary hover:text-text-primary')
            }
          >
            {label}
          </NavLink>
        );
      })}
    </nav>
  );
}

const H1 = ({ children, big }: { children: ReactNode; big?: boolean }) => (
  <h1
    className={
      'ns-title max-sm:hidden' + (big ? ' pb-0.5' : '')
    }
  >
    {children}
  </h1>
);

const sectionTitle = 'm-0 text-[20px] font-semibold leading-[normal] text-text-primary max-sm:text-[16.3px]';
const divided = 'flex flex-col gap-[16px] border-t border-solid border-border pt-[27px] max-sm:gap-[11px] max-sm:border-t-[0.75px] max-sm:pt-[21px]';
const input =
  'h-[52px] w-full rounded-[12px] border border-solid border-border bg-card px-[18px] text-[16px] text-text-primary outline-none transition placeholder:text-text-muted focus:border-brand max-sm:h-[44px] max-sm:rounded-[12px] max-sm:border-[0.75px] max-sm:px-[15px] max-sm:text-[13.6px]';
const bigButton = (on: boolean) =>
  'flex h-[52px] w-full items-center justify-center rounded-full text-center text-[15px] transition max-sm:h-[44px] max-sm:text-[13.14px] ' +
  (on ? 'cursor-pointer bg-brand font-semibold text-white hover:bg-blue-700' : 'cursor-default bg-bg-secondary font-medium text-[#9aa3ba] dark:text-white/40');

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-[8px] max-sm:gap-[4px]">
      <span className="text-[14px] font-medium leading-[normal] text-text-primary max-sm:text-[12.24px] max-sm:font-normal">{label}</span>
      {children}
    </label>
  );
}

function Note({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'ok' | 'error' }) {
  const c = tone === 'ok' ? 'bg-success/10 text-success' : tone === 'error' ? 'bg-destructive/10 text-destructive' : 'bg-bg-secondary text-[#3d4a6b] dark:text-white/70';
  return <p role="status" className={'m-0 rounded-[12px] px-4 py-3 text-[14px] leading-5 ' + c}>{children}</p>;
}

/** Bottom link rows (Log out, Contact support…). */
function LinkRow({ children, onClick, href, to, danger, arrow = '/app/account/logout-arrow.svg', arrowSize = 'h-[16px] w-[16px]', text = 'text-[15px]', pad = 'px-[4px] pb-[16px] pt-[17px]' }: {
  children: ReactNode; onClick?: () => void; href?: string; to?: string; danger?: boolean; arrow?: string | null; arrowSize?: string; text?: string; pad?: string;
}) {
  const cls = `flex w-full cursor-pointer items-center justify-between border-t border-solid border-border text-left max-sm:border-t-[0.75px] font-medium transition hover:bg-bg-secondary ${pad} ${text} ` + (danger ? 'text-destructive' : 'text-text-primary');
  const inner = (
    <>
      {children}
      {arrow && !danger ? <img src={arrow} alt="" className={arrowSize + ' dark:invert'} /> : null}
    </>
  );
  if (to) return <Link to={to} className={cls}>{inner}</Link>;
  if (href) return <a href={href} className={cls}>{inner}</a>;
  return <button type="button" onClick={onClick} className={cls}>{inner}</button>;
}

// ---- Account (569:1514) ---------------------------------------------------------

function splitName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return [parts[0] ?? '', ''];
  return [parts.slice(0, -1).join(' '), parts[parts.length - 1]];
}

/** Change course (2026-12-24, user: "setting ma change course ko option"): the same two questions as a new account,
 *  +2 or Bachelor and then the programme. Only what Topics shows changes; purchases and progress stay. */
function ChangeCourse({ onClose }: { onClose: () => void }) {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const pick = async (p: { slug: string }) => {
    setBusy(true);
    setError('');
    try {
      const r = await api<{ user: User }>('/api/me/program', { method: 'PUT', body: { program: p.slug } });
      if (p.slug !== user?.program) forgetSemester();
      ref.current?.close();
      setUser(r.user);
      navigate(`/app/topics/${p.slug}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      aria-labelledby="change-course-title"
      className="m-auto max-h-[calc(90dvh/var(--z,1))] w-[calc(100%-2rem)] max-w-[480px] overflow-y-auto rounded-[20px] border border-border bg-card p-0 text-text-primary shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
    >
      <div tabIndex={-1} className="relative p-6 pt-12 outline-none sm:p-8 sm:pt-12">
        <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full text-[22px] text-text-secondary transition hover:bg-bg-secondary hover:text-text-primary">×</button>
        <CoursePicker busy={busy} onPick={(p) => void pick(p)} titleId="change-course-title" eyebrow={(step, of) => `Change course · Step ${step} of ${of}`} />
        {error ? <p role="alert" className="mt-4 text-center text-sm text-destructive">{error}</p> : null}
        {busy ? <p className="mt-4 text-center text-sm text-text-muted" role="status">Saving your course…</p> : null}
      </div>
    </dialog>
  );
}

const detailRow = 'flex min-h-[66px] w-full cursor-pointer items-center justify-between gap-3 border-solid border-border px-[18px] py-2 text-left transition hover:bg-bg-secondary max-sm:min-h-[55px] max-sm:px-[15px]';
const detailAct = 'shrink-0 text-[14px] font-medium text-brand-text max-sm:text-[12.24px] max-sm:font-normal';
const Detail = ({ label, value }: { label: string; value: string }) => (
  <span className="flex min-w-0 flex-col gap-[2px] max-sm:gap-[1px]">
    <span className="text-[13px] text-text-muted max-sm:text-[10.9px]">{label}</span>
    <span className="text-[16px] font-medium text-text-primary max-sm:text-[13.6px] max-sm:font-normal">{value}</span>
  </span>
);

function AccountPage() {
  const { user, setUser, logout } = useAuth();
  const study = useStudy();
  const [first0, last0] = splitName(user?.name ?? '');
  const [first, setFirst] = useState(first0);
  const [last, setLast] = useState(last0);
  useEffect(() => { setFirst(first0); setLast(last0); }, [first0, last0]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const changed = first.trim() !== first0 || last.trim() !== last0;
  const canSave = changed && first.trim().length > 0 && !saving;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSave || !user) return;
    setSaving(true);
    setMsg(null);
    try {
      const r = await api<{ user: User }>('/api/me/profile', {
        method: 'PUT',
        body: { name: `${first.trim()} ${last.trim()}`.trim(), languagePref: user.languagePref || 'EN' },
      });
      setUser(r.user);
      setMsg({ tone: 'ok', text: 'Saved.' });
    } catch (err) {
      setMsg({ tone: 'error', text: err instanceof Error ? err.message : 'Could not save. Try again.' });
    } finally {
      setSaving(false);
    }
  };

  const [semOpen, setSemOpen] = useState(false);
  const [courseOpen, setCourseOpen] = useState(false);
  const mine = usePrograms().find((p) => p.slug === user?.program); // as saved, also one that isn't open yet
  const semLabel = study.semester ? semName(study.semester) : '—';

  return (
    <div className="flex w-full max-w-[640px] flex-col gap-[21px] max-sm:gap-[13px]">
      <H1>Account</H1>

      <form onSubmit={save} className="flex flex-col gap-[16px] max-sm:gap-[11px]">
        <h2 className={sectionTitle}>Name</h2>
        <Field label="First name">
          <input className={input} value={first} onChange={(e) => setFirst(e.target.value)} autoComplete="given-name" maxLength={60} />
        </Field>
        <Field label="Last name">
          <input className={input} value={last} onChange={(e) => setLast(e.target.value)} autoComplete="family-name" maxLength={60} />
        </Field>
        {msg ? <Note tone={msg.tone}>{msg.text}</Note> : null}
        <button type="submit" disabled={!canSave} className={bigButton(canSave)}>
          {saving ? 'Saving…' : 'Save name'}
        </button>
      </form>

      <section className={divided}>
        <h2 className={sectionTitle}>Email</h2>
        <p className="m-0 break-words text-[16px] text-text-primary max-sm:text-[13.6px]">{user?.email}</p>
      </section>

      <section className={divided}>
        <h2 className={sectionTitle}>Study details</h2>
        <div className="overflow-hidden rounded-[12px] border border-solid border-border max-sm:border-[0.75px]">
          <button type="button" aria-haspopup="dialog" onClick={() => setCourseOpen(true)} className={detailRow}>
            <Detail label="Course" value={mine?.name ?? 'Not chosen yet'} />
            <span className={detailAct}>{mine ? 'Change' : 'Choose'}</span>
          </button>
          {courseOpen ? <ChangeCourse onClose={() => setCourseOpen(false)} /> : null}
          {study.semesters.length > 1 ? (
            <button type="button" aria-expanded={semOpen} onClick={() => setSemOpen((o) => !o)} className={detailRow + ' border-t'}>
              <Detail label="Current semester" value={semLabel} />
              <span className={detailAct}>{semOpen ? 'Close' : 'Change'}</span>
            </button>
          ) : null}
          {semOpen ? (
            <ul role="listbox" aria-label="Current semester" className="m-0 grid list-none grid-cols-2 gap-2 border-t border-border p-3 sm:grid-cols-4">
              {study.semesters.map((s) => {
                const on = s.no === study.semester?.no;
                return (
                  <li key={s.no} role="option" aria-selected={on}>
                    <button
                      type="button"
                      onClick={() => { study.choose(s.no); setSemOpen(false); }}
                      className={
                        'w-full cursor-pointer rounded-[12px] border px-3 py-2 text-left text-[14px] transition ' +
                        (on ? 'border-brand bg-bg-secondary font-medium text-text-primary' : 'border-border text-[#3d4a6b] hover:border-brand-line dark:text-white/80')
                      }
                    >
                      {semName(s)}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      </section>

      <div className="flex flex-col pt-[4px] max-sm:pt-0">
        <LinkRow to="/forgot?next=/app/account" text="text-[15px] max-sm:text-[13.6px] max-sm:font-normal" pad="px-[4px] pb-[16px] pt-[17px] max-sm:py-[13px]">Change password</LinkRow>
        <LinkRow onClick={() => void logout().then(() => window.location.assign('/'))} text="text-[15px] max-sm:text-[13.6px] max-sm:font-normal" pad="px-[4px] pb-[16px] pt-[17px] max-sm:py-[13px]">Log out</LinkRow>
        <LinkRow href={`${SUPPORT}?subject=${encodeURIComponent('Deactivate or delete my account')}`} danger text="text-[15px] max-sm:text-[13.6px] max-sm:font-normal" pad="px-[4px] pb-[16px] pt-[17px] max-sm:py-[13px]">
          Delete account
        </LinkRow>
      </div>
    </div>
  );
}

// ---- Premium data -------------------------------------------------------------

type Icon = 'code' | 'sigma' | 'atom' | 'bolt' | 'flask';
type Bought = { key: string; title: string; icon: Icon; amount: number };
type LockedSubject = { key: string; title: string; topics: number; price: number; slug: string };
type LockedSem = { sem: Semester; subjects: LockedSubject[] };
/** Colours of the purchased/payment icon tiles (564:757, 564:771, 564:785). */
const TILE: Record<Icon, { bg: string; src: string }> = {
  code: { bg: 'bg-brand-soft', src: '/app/account/buy-code.svg' },
  sigma: { bg: 'bg-[#e3f5ea]', src: '/app/account/buy-sigma.svg' },
  atom: { bg: 'bg-[#fff1db]', src: '/app/account/buy-atom.svg' },
  bolt: { bg: 'bg-brand-soft', src: '/app/you/subj-bolt.svg' },
  flask: { bg: 'bg-brand-soft', src: '/app/you/subj-flask.svg' },
};
const Tile = ({ icon }: { icon: Icon }) => (
  <span className={'flex h-[52.178px] w-[52.178px] shrink-0 items-center justify-center rounded-[12px] max-sm:h-[30px] max-sm:w-[30px] max-sm:rounded-[8px] ' + TILE[icon].bg}>
    <img src={TILE[icon].src} alt="" className="h-[23.915px] w-[23.915px] max-sm:h-[14px] max-sm:w-[14px]" />
  </span>
);

const hasAccess = (c: CourseDetail, admin: boolean) => c.owned || admin || c.pricePaisa === 0;
const lessonsIn = (c: CourseDetail) => c.subjects.reduce((n, s) => n + s.lessonCount, 0);

/** What the Premium page and a receipt show. */
function usePremium() {
  const study = useStudy();
  const admin = study.user?.role === 'admin';
  return useMemo(() => {
    const programSubjects = study.semesters.flatMap((s) => s.subjects);
    const titleOf = new Map<string, string>();
    for (const x of programSubjects) {
      const c = subjectCourse(x, study.courses);
      if (c && !titleOf.has(c.slug)) titleOf.set(c.slug, x.title);
    }
    // Bought = a paid course this learner owns (a purchase or an approved manual payment).
    const bought: Bought[] = [...study.courses.values()]
      .filter((c) => c.owned && c.pricePaisa > 0)
      .map((c, i) => {
        const title = titleOf.get(c.slug) ?? c.title;
        return { key: c.slug, title, icon: subjectIcon(title, i) as Icon, amount: c.pricePaisa / 100 };
      });
    const locked: LockedSem[] = study.semesters
      .map((sem) => ({
        sem,
        subjects: sem.subjects.flatMap((x, i) => {
          const c = subjectCourse(x, study.courses);
          if (!c || c.pricePaisa === 0 || hasAccess(c, admin)) return [];
          return [{ key: `${x.code}-${i}`, title: x.title, topics: lessonsIn(c), price: c.pricePaisa / 100, slug: c.slug }];
        }),
      }))
      .filter((s) => s.subjects.length > 0);
    return { program: study.program?.slug ?? '', loading: study.loading, bought, locked };
  }, [study.program, study.semesters, study.courses, study.loading, admin]);
}

const Card = ({ children }: { children: ReactNode }) => (
  <section className="flex w-full flex-col overflow-hidden rounded-[20px] border-[1.087px] border-solid border-border bg-card p-[1.087px] max-sm:rounded-[12px] max-sm:border-[0.6px] max-sm:p-0">{children}</section>
);
const CardHead = ({ title, sub }: { title: string; sub?: string }) => (
  <div className="flex flex-col gap-[3.261px] px-[23.915px] pb-[17.393px] pt-[21.741px] max-sm:gap-[1px] max-sm:px-[13px] max-sm:pb-[9px] max-sm:pt-[11px]">
    <h2 className="m-0 text-[19.567px] font-semibold leading-[normal] text-text-primary max-sm:text-[13.5px]">{title}</h2>
    {sub ? <p className="m-0 text-[15.219px] text-text-muted max-sm:text-[10.5px]">{sub}</p> : null}
  </div>
);
const row = 'flex items-center border-t-[1.087px] border-solid border-border max-sm:border-t-[0.6px]';

// ---- Premium (564:729) ---------------------------------------------------------

function PremiumPage() {
  const p = usePremium();
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [all, setAll] = useState(false);
  useEffect(() => {
    if (p.locked[0]) setOpen(new Set([p.locked[0].sem.no]));
  }, [p.locked[0]?.sem.no]); // eslint-disable-line react-hooks/exhaustive-deps
  const shownLocked = all ? p.locked : p.locked.slice(0, 4);
  const toggle = (no: number) => setOpen((s) => { const n = new Set(s); if (n.has(no)) n.delete(no); else n.add(no); return n; });

  return (
    <div className="flex w-full max-w-[696px] flex-col gap-[23.915px] max-sm:gap-[11px]">
      <H1 big>Premium</H1>
      <Card>
        <CardHead title="Bought" />
        {p.loading ? (
          <Skeleton className="mx-[23.915px] mb-[17px] h-[53px] rounded-[12px] max-sm:mx-[13px] max-sm:mb-[10px] max-sm:h-[34px]" />
        ) : p.bought.length ? (
          p.bought.map((b) => (
            <Link key={b.key} to={`/app/account/premium/invoices/${encodeURIComponent(b.key)}`} aria-label={`Receipt for ${b.title}`} className={row + ' gap-[17.393px] px-[23.915px] pb-[17.393px] pt-[18.48px] transition hover:bg-bg-secondary max-sm:gap-[10px] max-sm:px-[13px] max-sm:py-[10px]'}>
              <Tile icon={b.icon} />
              <span className="min-w-0 flex-1 text-[17.393px] font-medium text-text-primary max-sm:text-[12.5px] max-sm:font-normal">{b.title}</span>
              <span className="shrink-0 text-[17.393px] font-medium text-text-primary max-sm:text-[13px]">{npr(b.amount)}</span>
              <img src="/app/account/chevron-right.svg" alt="" className="h-[17.393px] w-[17.393px] dark:invert max-sm:h-[13px] max-sm:w-[13px]" />
            </Link>
          ))
        ) : (
          <p className={row + ' m-0 px-[23.915px] py-[20px] text-[15px] text-text-muted max-sm:px-[13px] max-sm:py-[12px] max-sm:text-[12px]'}>No subjects bought yet.</p>
        )}
      </Card>

      <Card>
        <CardHead title="Locked" />
        {p.loading ? (
          <Skeleton className="mx-[23.915px] mb-[17px] h-[53px] rounded-[12px] max-sm:mx-[13px] max-sm:mb-[10px] max-sm:h-[34px]" />
        ) : p.locked.length === 0 ? (
          <div className={row + ' px-[23.915px] py-[20px] text-[15px] text-text-muted max-sm:px-[13px] max-sm:py-[12px] max-sm:text-[12px]'}>Every subject with lessons is open to you.</div>
        ) : (
          shownLocked.map(({ sem, subjects }) => {
            const isOpen = open.has(sem.no);
            const combo = comboOf(subjects.map((s) => s.price));
            return (
              <div key={sem.no} className="flex flex-col border-t-[1.087px] border-solid border-border pt-[1.087px] max-sm:border-t-[0.6px] max-sm:pt-0">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggle(sem.no)}
                  className="flex w-full cursor-pointer items-center gap-[15.219px] px-[23.915px] py-[17.393px] text-left transition hover:bg-bg-secondary max-sm:gap-[9px] max-sm:px-[13px] max-sm:py-[9px]"
                >
                  <span className="flex h-[43.482px] w-[43.482px] shrink-0 items-center justify-center rounded-[12px] bg-brand-soft max-sm:h-[26px] max-sm:w-[26px] max-sm:rounded-[7.5px]">
                    <img src={isOpen ? '/app/account/lock-var4.svg' : '/app/account/lock.svg'} alt="" className="h-[21.741px] w-[21.741px] max-sm:h-[13px] max-sm:w-[13px]" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-[2.174px] max-sm:gap-[1px]">
                    <span className="text-[17.393px] font-medium text-text-primary max-sm:text-[13px] max-sm:font-normal">{semName(sem)}</span>
                    <span className="text-[14.675px] text-text-muted max-sm:text-[10.5px]">{subjects.length} subject{subjects.length === 1 ? '' : 's'} locked</span>
                  </span>
                  <img src="/app/account/chevron-sem.svg" alt="" className={'h-[19.567px] w-[19.567px] transition max-sm:h-[12px] max-sm:w-[12px] dark:invert ' + (isOpen ? 'rotate-180' : '')} />
                </button>
                {isOpen ? (
                  <div className="flex flex-col">
                    {subjects.map((s) => (
                      <div key={s.key} className="relative flex items-center gap-[15.219px] border-t-[1.087px] border-solid border-border bg-bg-secondary pb-[15.219px] pl-[43.482px] pr-[23.915px] pt-[16.306px] max-sm:gap-[10px] max-sm:border-t-[0.6px] max-sm:py-[9px] max-sm:pl-[24px] max-sm:pr-[13px]">
                        <span className="flex min-w-0 flex-1 flex-col gap-[2.174px] max-sm:gap-[1px]">
                          <span className="text-[16.849px] font-medium text-text-primary max-sm:text-[13px] max-sm:font-normal">{s.title}</span>
                          <span className="text-[14.132px] text-text-muted max-sm:text-[10.5px]">{s.topics} topics</span>
                        </span>
                        <span className="shrink-0 text-[16.306px] font-medium text-text-primary max-sm:text-[13px]">{npr(s.price)}</span>
                        <Link
                          to={`/app/premium/${s.slug}`}
                          data-no-press
                          aria-label={`Unlock ${s.title}`}
                          className="after:absolute after:inset-0 shrink-0 rounded-full border-[1.087px] border-solid border-brand-line bg-card px-[18.48px] py-[8.696px] text-[15.219px] font-medium text-brand-text transition hover:bg-bg-secondary max-sm:border-[0.6px] max-sm:px-[11px] max-sm:py-[4px] max-sm:text-[10.5px]"
                        >
                          Unlock
                        </Link>
                      </div>
                    ))}
                    {combo ? (
                      <div className="flex items-center justify-between gap-3 border-t-[1.087px] border-solid border-border bg-bg-secondary pb-[17.393px] pl-[43.482px] pr-[23.915px] pt-[16.306px] max-sm:gap-2 max-sm:border-t-[0.6px] max-sm:py-[9px] max-sm:pl-[24px] max-sm:pr-[13px]">
                        <span className="text-[14.675px] text-text-muted max-sm:text-[10.5px]">All {subjects.length} together, one free</span>
                        <Link
                          to={`/app/premium/${comboPath(p.program, sem.no)}`}
                          className="ns-btn ns-btn-sm shrink-0"
                        >
                          Unlock semester · {npr(combo.price)}
                        </Link>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })
        )}
        {p.locked.length > 4 ? (
          <button
            type="button"
            onClick={() => setAll((a) => !a)}
            className="flex w-full cursor-pointer items-center justify-center border-t-[1.087px] border-solid border-border px-[17.393px] pb-[17.393px] pt-[18.48px] text-[15.762px] font-medium text-brand-text max-sm:border-t-[0.6px] max-sm:py-[10px] max-sm:text-[12px] hover:underline"
          >
            {all ? 'Show fewer semesters' : 'View all semesters'}
          </button>
        ) : null}
      </Card>

      <div className="flex flex-col pt-[4.348px] max-sm:pt-[6px]">
        <LinkRow href={`${SUPPORT}?subject=${encodeURIComponent('Help with a payment')}`} arrow="/app/account/chevron-right.svg" arrowSize="h-[17.393px] w-[17.393px] max-sm:h-[13px] max-sm:w-[13px]" text="text-[16.306px] max-sm:text-[12.5px]" pad="px-[4.348px] pb-[17.393px] pt-[18.48px] max-sm:py-[11px]">
          Contact support
        </LinkRow>
      </div>
    </div>
  );
}

const BackLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="flex w-fit items-center gap-[6px] text-[14px] leading-[normal] text-text-muted hover:text-text-primary">
    <img src="/app/account/back-16.svg" alt="" className="h-[16px] w-[16px]" />
    {children}
  </Link>
);

// ---- One receipt (632:967) ------------------------------------------------------

function InvoicePage() {
  const p = usePremium();
  const { user } = useAuth();
  const { id = '' } = useParams();
  const b = p.bought.find((x) => x.key === id);
  const back = <BackLink to="/app/account/premium">Premium</BackLink>;
  if (p.loading) return <div className="mx-auto w-full max-w-[720px] pt-[79px]">{back}<Skeleton className="mt-[28px] h-[276px] rounded-[20px]" /></div>;
  if (!b) {
    return (
      <div className="mx-auto flex w-full max-w-[720px] flex-col gap-[20px] pt-[79px]">
        {back}
        <p className="m-0 rounded-[20px] border border-solid border-border px-[29px] py-[24px] text-[15px] leading-[normal] text-text-muted">We couldn't find that receipt.</p>
      </div>
    );
  }
  const fields: [string, string][] = [
    ['Paid by', [user?.name, user?.email].filter(Boolean).join(', ')],
    ['Amount', npr(b.amount)],
  ];
  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col pt-[79px] leading-[normal] max-sm:pt-[8px] print:pt-0">
      <span className="print:hidden">{back}</span>
      <h1 className="ns-title mt-[23px]">Receipt: {b.title}</h1>
      <section className="mt-[16px] flex flex-col overflow-hidden rounded-[20px] border border-solid border-border bg-card">
        <dl className="m-0 grid grid-cols-2 gap-x-[24px] gap-y-[20px] px-[29px] pb-[24px] pt-[30px] max-sm:grid-cols-1 max-sm:px-[18px]">
          {fields.map(([k, v]) => (
            <div key={k} className="flex min-w-0 flex-col gap-[5px]">
              <dt className="text-[13px] text-text-muted">{k}</dt>
              <dd className="m-0 break-words text-[15px] text-text-primary">{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <div className="mt-[20px] flex gap-[13px] max-sm:flex-col print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="ns-btn flex-1"
        >
          <img src="/app/account/download-white.svg" alt="" className="h-[16px] w-[16px]" />
          Print or save as PDF
        </button>
        <a
          href={`${SUPPORT}?subject=${encodeURIComponent(`Receipt: ${b.title}`)}`}
          className="ns-btn ns-btn-outline flex-1"
        >
          Contact support
        </a>
      </div>
    </div>
  );
}

// ---- Preferences (610:2309) ----------------------------------------------------
// Colours (ui/theme) and motion (applied to the whole site), both kept on this device.

/** A title with its control under it on phones, on its right on desktop (606:639). */
function PrefCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={'flex w-full rounded-[12px] border-[0.75px] border-solid border-border bg-card px-[15px] lg:min-h-[72px] lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:rounded-[20px] lg:border lg:px-[21px] lg:py-[17px] flex-col gap-[11px] pb-[13px] pt-[16px]'}>
      <span className="flex min-w-0 flex-col gap-[3px]">
        <span className="text-[13.6px] leading-[normal] text-text-primary lg:text-[16px] lg:font-medium">{title}</span>

      </span>
      {children}
    </div>
  );
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex h-[38px] w-full items-stretch rounded-full bg-bg-secondary p-[3.6px] lg:h-auto lg:w-auto lg:shrink-0 lg:gap-[2px] lg:p-[4px]">
      {options.map(([id, text]) => {
        const on = value === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(id)}
            className={
              'flex flex-1 cursor-pointer items-center justify-center rounded-full text-[12.2px] leading-[normal] transition lg:flex-none lg:px-[14px] lg:py-[8px] lg:text-[14px] ' +
              (on ? 'bg-card font-bold text-text-primary drop-shadow-[0px_1px_1.5px_rgba(20,33,79,0.12)] lg:font-semibold lg:drop-shadow-[0px_1px_1.5px_rgba(20,33,79,0.16)]' : 'text-text-muted lg:font-medium hover:text-text-primary')
            }
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}

function PreferencesPage() {
  const prefs = usePrefs();
  const [mode, setMode] = useState<ThemeMode>(getThemeMode);
  const pickMode = (m: ThemeMode) => { setMode(m); setThemeMode(m); };
  return (
    <div className="flex w-full max-w-[640px] flex-col gap-[12px]">
      <H1>Preferences</H1>
      <PrefCard title="Colours">
        <Segmented label="Color mode" value={mode} onChange={pickMode} options={[['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']]} />
      </PrefCard>
      <PrefCard title="Reduce motion">
        <Segmented label="Reduce motion" value={prefs.motion} onChange={(v) => setPref('motion', v)} options={[['on', 'On'], ['off', 'Off'], ['auto', 'Auto']]} />
      </PrefCard>
    </div>
  );
}

// ---- page ---------------------------------------------------------------------

const TITLES: Record<AccountTab, string> = { account: 'Account', premium: 'Premium', invoice: 'Receipt', preferences: 'Preferences' };

export default function Account({ tab }: { tab: AccountTab }) {
  useSeo({ title: `${TITLES[tab]} · ${SITE}`, noindex: true });
  // One invoice (632:967) has no sidebar: a centred 720px column.
  if (tab === 'invoice') return <div className="w-full px-4 pb-20"><InvoicePage /></div>;
  return (
    <div className="mx-auto flex w-[min(1168px,100%-32px)] items-start gap-[64px] leading-[normal] pb-20 pt-[35px] max-xl:gap-[64px] max-lg:gap-[40px] max-md:flex-col max-md:gap-[24px] max-sm:gap-[10px] max-sm:pb-12 max-sm:pt-[20px]">
      {/* Phones (Figma 610:3691, 607:1180): one "Settings" title over the tab bar. */}
      <h1 className="ns-title hidden max-sm:block">Settings</h1>
      <Sidebar tab={tab} />
      <div className="flex w-full min-w-0 flex-1">
        {tab === 'account' ? <AccountPage /> : tab === 'premium' ? <PremiumPage /> : <PreferencesPage />}
      </div>
    </div>
  );
}
