// Account settings (Figma 569:1514 Account, 564:729 Premium, 564:1060 Payment
// history), reached from the top bar's menu. One chunk, four routes:
//   /app/account                   Account (name, email, study details, password)
//   /app/account/premium           Premium (purchased, locked, offers)
//   /app/account/premium/history   Payment history
//   /app/account/preferences       Preferences (theme, answer language, course)
//
// Real: name (+ saving it), email, current semester, theme, answer language,
// which subjects are unlocked or locked and their list prices, the semester
// combo offer, log out.
// Not on the server yet, so shown as "coming soon" or left out for real
// accounts: purchase dates / expiry / order IDs / providers / receipts, refunds,
// a second email, changing the password while signed in, deleting the account.
// Add ?demo=1 to any of these URLs to see them filled with the Figma sample
// data (MOCK_* below).
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { semName, subjectIcon, useStudy } from '../lib/semester';
import { SITE, useSeo } from '../lib/seo';
import type { CourseDetail, User } from '../lib/types';
import { subjectCourse, type Semester } from '../data/curriculum';
import { getTheme, onTheme, setTheme, type Theme } from '../ui/theme';
import { COMBO_PER_SUBJECT } from './Topics';

export type AccountTab = 'account' | 'premium' | 'history' | 'preferences';

const SUPPORT = 'mailto:contact@nanosyllabus.com';
const npr = (n: number) => `NPR ${n.toLocaleString('en-IN')}`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDate = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

// ---- shared bits ---------------------------------------------------------------

/** Keeps ?demo=1 on links inside the account pages. */
function useDemo() {
  const { search } = useLocation();
  const demo = new URLSearchParams(search).has('demo');
  return { demo, q: demo ? '?demo=1' : '' };
}

function Sidebar({ tab }: { tab: AccountTab }) {
  const { q } = useDemo();
  const items: [AccountTab, string, string][] = [
    ['account', 'Account', '/app/account'],
    ['premium', 'Premium', '/app/account/premium'],
    ['preferences', 'Preferences', '/app/account/preferences'],
  ];
  return (
    <nav
      aria-label="Account"
      className="flex w-[296.268px] shrink-0 flex-col gap-[7.11px] self-start rounded-[23.701px] border-[1.185px] border-solid border-[#e4e9fb] p-[16.591px] max-md:w-full max-md:flex-row max-md:gap-1 max-md:overflow-x-auto max-md:rounded-full max-md:p-1 dark:border-white/10"
    >
      {items.map(([id, label, to]) => {
        const on = tab === id || (id === 'premium' && tab === 'history');
        return (
          <NavLink
            key={id}
            to={to + q}
            end
            aria-current={on ? 'page' : undefined}
            className={
              'rounded-[14.221px] px-[21.331px] py-[14.221px] text-[17.776px] transition max-md:shrink-0 max-md:rounded-full max-md:px-4 max-md:py-2 max-md:text-[15px] ' +
              (on
                ? 'bg-[#e9ecf4] font-semibold text-[#14214f] dark:bg-white/10 dark:text-white'
                : 'text-[#6b7690] hover:bg-[#f4f6fb] hover:text-[#14214f] dark:hover:bg-white/5 dark:hover:text-white')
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
      'm-0 font-clash font-medium leading-normal text-black dark:text-white ' +
      (big ? 'pb-[2.174px] text-[32.611px] tracking-[-0.6522px] max-sm:text-[28px]' : 'text-[30px] tracking-[-0.6px] max-sm:text-[26px]')
    }
  >
    {children}
  </h1>
);

const sectionTitle = 'm-0 text-[20px] font-semibold leading-normal text-black dark:text-white';
const divided = 'flex flex-col gap-[16px] border-t border-solid border-[#e4e9fb] pt-[27px] dark:border-white/10';
const input =
  'h-[52px] w-full rounded-[14px] border border-solid border-[#d9dff0] bg-white px-[18px] text-[16px] text-black outline-none transition placeholder:text-[#a3acc4] focus:border-[#4d6bff] dark:border-white/15 dark:bg-[#1b1b1b] dark:text-white';
const bigButton = (on: boolean) =>
  'flex h-[52px] w-full items-center justify-center rounded-[99px] text-center text-[15px] transition ' +
  (on ? 'cursor-pointer bg-black font-semibold text-white hover:bg-[#222] dark:bg-white dark:text-black' : 'cursor-default bg-[#f0f2f8] font-medium text-[#9aa3ba] dark:bg-white/5 dark:text-white/40');

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-[8px]">
      <span className="text-[14px] font-medium leading-normal text-black dark:text-white">{label}</span>
      {children}
    </label>
  );
}

function Note({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'ok' | 'error' }) {
  const c = tone === 'ok' ? 'bg-[#e5f6ec] text-[#17713f]' : tone === 'error' ? 'bg-[#fdecec] text-[#b42318]' : 'bg-[#f3f6ff] text-[#3d4a6b] dark:bg-white/5 dark:text-white/70';
  return <p role="status" className={'m-0 rounded-[12px] px-4 py-3 text-[14px] leading-5 ' + c}>{children}</p>;
}

/** Bottom link rows (Log out, Contact support…). */
function LinkRow({ children, onClick, href, to, danger, arrow = '/app/account/logout-arrow.svg', arrowSize = 'h-[16px] w-[16px]', text = 'text-[15px]', pad = 'px-[4px] pb-[16px] pt-[17px]' }: {
  children: ReactNode; onClick?: () => void; href?: string; to?: string; danger?: boolean; arrow?: string | null; arrowSize?: string; text?: string; pad?: string;
}) {
  const cls = `flex w-full cursor-pointer items-center justify-between border-t border-solid border-[#e4e9fb] text-left font-medium transition hover:bg-[#f8f9fd] dark:border-white/10 dark:hover:bg-white/5 ${pad} ${text} ` + (danger ? 'text-[#c93b3b]' : 'text-[#050505] dark:text-white');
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

function AccountPage() {
  const { user, setUser, logout } = useAuth();
  const { demo } = useDemo();
  const study = useStudy();
  const [first0, last0] = splitName(demo ? 'Simrika Duwal' : user?.name ?? '');
  const [first, setFirst] = useState(first0);
  const [last, setLast] = useState(last0);
  useEffect(() => { setFirst(first0); setLast(last0); }, [first0, last0]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const changed = first.trim() !== first0 || last.trim() !== last0;
  const canSave = changed && first.trim().length > 0 && !saving && !demo;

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

  const [emailNote, setEmailNote] = useState(false);
  const [semOpen, setSemOpen] = useState(false);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [pwNote, setPwNote] = useState<string | null>(null);
  const pwReady = pw.length > 0 && pw2.length > 0;
  const updatePw = (e: FormEvent) => {
    e.preventDefault();
    if (!pwReady) return;
    if (pw !== pw2) return setPwNote('The two passwords do not match.');
    setPwNote('reset');
  };

  const semLabel = demo ? 'Semester 6' : study.semester ? semName(study.semester) : '—';

  return (
    <div className="flex w-full max-w-[640px] flex-col gap-[21px]">
      <H1>Account</H1>

      <form onSubmit={save} className="flex flex-col gap-[16px]">
        <h2 className={sectionTitle}>Personal info</h2>
        <Field label="First name">
          <input className={input} value={first} onChange={(e) => setFirst(e.target.value)} autoComplete="given-name" maxLength={60} />
        </Field>
        <Field label="Last name">
          <input className={input} value={last} onChange={(e) => setLast(e.target.value)} autoComplete="family-name" maxLength={60} />
        </Field>
        {msg ? <Note tone={msg.tone}>{msg.text}</Note> : null}
        <button type="submit" disabled={!canSave} className={bigButton(canSave)}>
          {saving ? 'Saving…' : 'Update personal info'}
        </button>
      </form>

      <section className={divided}>
        <h2 className={sectionTitle}>Email address</h2>
        <div className="flex h-[68px] items-center justify-between gap-3 rounded-[14px] border border-solid border-[#d9dff0] px-[18px] dark:border-white/15">
          <span className="min-w-0 truncate text-[16px] font-medium text-black dark:text-white">{demo ? 'duwalsimrika10@gmail.com' : user?.email}</span>
          <span className="flex shrink-0 items-start gap-[5.916px]">
            <span className="rounded-[73.211px] bg-[#e5f6ec] px-[7.395px] py-[2.958px] text-[8.504px] font-bold tracking-[0.4252px] text-[#17713f]">VERIFIED</span>
            <span className="rounded-[73.211px] bg-[#e8eeff] px-[7.395px] py-[2.958px] text-[8.504px] font-bold tracking-[0.4252px] text-[#3f5bff]">PRIMARY</span>
          </span>
        </div>
        {emailNote ? <Note>Adding a second email is coming soon. For now you can sign in with this one.</Note> : null}
        <button type="button" onClick={() => setEmailNote(true)} className={bigButton(true)}>
          Add another email
        </button>
      </section>

      <section className={divided}>
        <h2 className={sectionTitle}>Study details</h2>
        <div className="rounded-[14px] border border-solid border-[#d9dff0] dark:border-white/15">
          <div className="flex h-[66px] items-center justify-between px-[18px]">
            <span className="flex flex-col gap-[2px]">
              <span className="text-[13px] text-[#6b7690]">Current semester</span>
              <span className="text-[16px] font-medium text-black dark:text-white">{semLabel}</span>
            </span>
            {study.semesters.length > 1 ? (
              <button type="button" aria-expanded={semOpen} onClick={() => setSemOpen((o) => !o)} className="cursor-pointer text-[14px] font-medium text-[#4d6bff] hover:underline">
                {semOpen ? 'Done' : 'Change'}
              </button>
            ) : null}
          </div>
          {semOpen ? (
            <ul role="listbox" aria-label="Current semester" className="m-0 grid list-none grid-cols-2 gap-2 border-t border-[#eef1f8] p-3 sm:grid-cols-4 dark:border-white/10">
              {study.semesters.map((s) => {
                const on = s.no === study.semester?.no;
                return (
                  <li key={s.no} role="option" aria-selected={on}>
                    <button
                      type="button"
                      onClick={() => { study.choose(s.no); setSemOpen(false); }}
                      className={
                        'w-full cursor-pointer rounded-[10px] border px-3 py-2 text-left text-[14px] transition ' +
                        (on ? 'border-[#4d6bff] bg-[#f3f6ff] font-medium text-[#14214f]' : 'border-[#e4e9fb] text-[#3d4a6b] hover:border-[#c9d3ff] dark:border-white/10 dark:text-white/80')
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

      <form onSubmit={updatePw} className={divided}>
        <h2 className={sectionTitle}>Password</h2>
        <Field label="New password">
          <input className={input} type="password" value={pw} onChange={(e) => { setPw(e.target.value); setPwNote(null); }} placeholder="Enter new password" autoComplete="new-password" />
        </Field>
        <Field label="Confirm new password">
          <input className={input} type="password" value={pw2} onChange={(e) => { setPw2(e.target.value); setPwNote(null); }} placeholder="Re-enter new password" autoComplete="new-password" />
        </Field>
        {pwNote === 'reset' ? (
          <Note>
            Changing your password here is coming soon. For now,{' '}
            <Link to="/forgot" className="font-medium text-[#4d6bff] underline">reset it by email</Link>: we send a code to {user?.email}.
          </Note>
        ) : pwNote ? (
          <Note tone="error">{pwNote}</Note>
        ) : null}
        <button type="submit" disabled={!pwReady} className={bigButton(pwReady)}>
          Update password
        </button>
      </form>

      <div className="flex flex-col pt-[4px]">
        <LinkRow onClick={() => void logout().then(() => window.location.assign('/'))}>Log out</LinkRow>
        <LinkRow href={`${SUPPORT}?subject=${encodeURIComponent('Deactivate or delete my account')}`} danger>
          Deactivate or delete your account
        </LinkRow>
      </div>
    </div>
  );
}

// ---- Premium data -------------------------------------------------------------

type Icon = 'code' | 'sigma' | 'atom' | 'bolt' | 'flask';
type Bought = {
  key: string;
  title: string;
  icon: Icon;
  amount: number;
  /** Figma sample only: the server does not record these per learner yet. */
  bought?: Date;
  validUntil?: string;
  left?: string;
  warn?: boolean;
  provider?: string;
  order?: string;
  status: 'paid' | 'refunded';
  topics: number;
};

const MOCK_BOUGHT: Bought[] = [
  { key: 'cp', title: 'Computer Programming', icon: 'code', amount: 800, bought: new Date(2026, 8, 12), validUntil: '15 Mar 2027', left: '2month 3days left', provider: 'eSewa', order: 'NS-10231', status: 'paid', topics: 14 },
  { key: 'm1', title: 'Mathematics I', icon: 'sigma', amount: 800, bought: new Date(2026, 8, 12), validUntil: '10 Feb 2027', left: '28 days left', provider: 'eSewa', order: 'NS-10232', status: 'paid', topics: 12 },
  { key: 'ph', title: 'Physics', icon: 'atom', amount: 800, bought: new Date(2026, 9, 2), validUntil: '20 Dec 2026', left: '26 days left', warn: true, provider: 'Khalti', order: 'NS-10417', status: 'paid', topics: 15 },
];
type LockedSubject = { key: string; title: string; topics: number; price: number; slug: string };
type LockedSem = { sem: Semester; subjects: LockedSubject[] };
const MOCK_LOCKED: LockedSem[] = [
  { sem: { no: 1, part: '', subjects: [] }, subjects: [
    { key: 'bee', title: 'Basic Electrical Engineering', topics: 12, price: 800, slug: '' },
    { key: 'ch', title: 'Chemistry', topics: 10, price: 800, slug: '' },
  ] },
  ...[2, 3, 4].map((no) => ({ sem: { no, part: '', subjects: [] }, subjects: Array.from({ length: 5 }, (_, i) => ({ key: `s${no}-${i}`, title: `Subject ${i + 1}`, topics: 10, price: 800, slug: '' })) })),
];
type Offer = { key: string; title: string; sub: string; tag: string; applies: string; to: string };
const MOCK_TIHAR: Offer = { key: 'tihar', title: '20% off any subject', sub: 'Valid until 30 Dec 2026', tag: 'Tihar Offer', applies: 'Basic Electrical Engineering, Chemistry', to: '' };

/** Colours of the purchased/payment icon tiles (564:757, 564:771, 564:785). */
const TILE: Record<Icon, { bg: string; src: string }> = {
  code: { bg: 'bg-[#e8eeff]', src: '/app/account/buy-code.svg' },
  sigma: { bg: 'bg-[#e3f5ea]', src: '/app/account/buy-sigma.svg' },
  atom: { bg: 'bg-[#fff1db]', src: '/app/account/buy-atom.svg' },
  bolt: { bg: 'bg-[#e8eeff]', src: '/app/you/subj-bolt.svg' },
  flask: { bg: 'bg-[#e8eeff]', src: '/app/you/subj-flask.svg' },
};
const Tile = ({ icon }: { icon: Icon }) => (
  <span className={'flex h-[52.178px] w-[52.178px] shrink-0 items-center justify-center rounded-[14.132px] max-sm:h-[44px] max-sm:w-[44px] ' + TILE[icon].bg}>
    <img src={TILE[icon].src} alt="" className="h-[23.915px] w-[23.915px]" />
  </span>
);

const hasAccess = (c: CourseDetail, admin: boolean) => c.owned || admin || c.pricePaisa === 0;
const lessonsIn = (c: CourseDetail) => c.subjects.reduce((n, s) => n + s.lessonCount, 0);

/** Everything the Premium and Payment history pages show, real or (with ?demo=1) the Figma sample. */
function usePremium() {
  const { demo } = useDemo();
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
        return { key: c.slug, title, icon: subjectIcon(title, i) as Icon, amount: c.pricePaisa / 100, status: 'paid' as const, topics: lessonsIn(c) };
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
    const unlocked = programSubjects.filter((x) => {
      const c = subjectCourse(x, study.courses);
      return c && hasAccess(c, admin);
    }).length;
    // The real offer: a whole semester at COMBO_PER_SUBJECT a subject (Topics' "16% off all").
    const combo = locked.find((s) => s.subjects.length > 1);
    const offers: Offer[] = combo
      ? [{
          key: 'semester',
          title: 'Unlock whole semester together',
          sub: (() => {
            const save = combo.subjects.reduce((n, s) => n + s.price, 0) - combo.subjects.length * COMBO_PER_SUBJECT;
            return save > 0 ? `Save ${npr(save)} in ${semName(combo.sem)}` : `${npr(COMBO_PER_SUBJECT)} a subject`;
          })(),
          tag: 'Semester',
          applies: 'All semesters',
          to: `/app/premium/${combo.subjects[0].slug}?semester=${combo.sem.no}&subjects=${combo.subjects.length}`,
        }]
      : [];
    if (demo) {
      return {
        demo,
        loading: false,
        bought: MOCK_BOUGHT,
        locked: MOCK_LOCKED,
        offers: [MOCK_TIHAR, { key: 'semester', title: 'Unlock whole semester together', sub: 'Save NPR 400 in it', tag: 'Semester', applies: 'All semester', to: '' }],
        unlocked: 3,
        total: 40,
      };
    }
    return { demo, loading: study.loading, bought, locked, offers, unlocked, total: programSubjects.length };
  }, [demo, study.semesters, study.courses, study.loading, admin]);
}

function Stats({ items }: { items: [string, string][] }) {
  return (
    <div className="flex items-start gap-[26.089px] rounded-[23.915px] border-[1.087px] border-solid border-[#dde5ff] bg-[#f3f6ff] px-[31.524px] py-[27.176px] max-sm:gap-3 max-sm:px-[18px] max-sm:py-[18px] dark:border-white/10 dark:bg-[#18202e]">
      {items.map(([label, value]) => (
        <div key={label} className="flex min-w-0 flex-1 flex-col gap-[6.522px]">
          <span className="text-[14.675px] text-[#6b7690] max-sm:text-[12px]">{label}</span>
          <span className="text-[24px] font-semibold tracking-[-0.3044px] text-black max-sm:text-[17px] dark:text-white">{value}</span>
        </div>
      ))}
    </div>
  );
}

const Card = ({ children }: { children: ReactNode }) => (
  <section className="flex w-full flex-col overflow-hidden rounded-[23.915px] border-[1.087px] border-solid border-[#e4e9fb] bg-white p-[1.087px] dark:border-white/10 dark:bg-[#1b1b1b]">{children}</section>
);
const CardHead = ({ title, sub }: { title: string; sub?: string }) => (
  <div className="flex flex-col gap-[3.261px] px-[23.915px] pb-[17.393px] pt-[21.741px] max-sm:px-[18px]">
    <h2 className="m-0 text-[19.567px] font-semibold leading-normal text-[#040404] dark:text-white">{title}</h2>
    {sub ? <p className="m-0 text-[15.219px] text-[#6b7690]">{sub}</p> : null}
  </div>
);
const row = 'flex items-center border-t-[1.087px] border-solid border-[#eef1f8] dark:border-white/[0.06]';

// ---- Premium (564:729) ---------------------------------------------------------

function PremiumPage() {
  const p = usePremium();
  const { q } = useDemo();
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [all, setAll] = useState(false);
  useEffect(() => {
    if (p.locked[0]) setOpen(new Set([p.locked[0].sem.no]));
  }, [p.locked[0]?.sem.no]); // eslint-disable-line react-hooks/exhaustive-deps
  const spent = p.bought.reduce((n, b) => n + b.amount, 0);
  const shownLocked = all ? p.locked : p.locked.slice(0, 4);
  const toggle = (no: number) => setOpen((s) => { const n = new Set(s); if (n.has(no)) n.delete(no); else n.add(no); return n; });

  return (
    <div className="flex w-full max-w-[696px] flex-col gap-[23.915px]">
      <H1 big>Premium</H1>
      <Stats items={[['Total spent', p.loading ? '…' : npr(spent)], ['Subjects unlocked', p.loading ? '…' : `${p.unlocked} of ${p.total}`], ['Offers available', p.loading ? '…' : String(p.offers.length)]]} />

      <Card>
        <CardHead title="Purchased" sub={p.bought.length ? `${p.bought.length} subject${p.bought.length === 1 ? '' : 's'} · Total ${npr(spent)}` : undefined} />
        {p.loading ? (
          <div aria-busy className={row + ' h-[88px] animate-pulse bg-[#fbfcff] dark:bg-white/5'} />
        ) : p.bought.length ? (
          p.bought.map((b) => (
            <div key={b.key} className={row + ' gap-[17.393px] px-[23.915px] pb-[17.393px] pt-[18.48px] max-sm:gap-3 max-sm:px-[18px]'}>
              <Tile icon={b.icon} />
              <div className="flex min-w-0 flex-1 flex-col gap-[3.261px]">
                <span className="text-[17.393px] font-medium text-black max-sm:text-[15px] dark:text-white">{b.title}</span>
                <span className="text-[14.675px] text-[#6b7690] max-sm:text-[12.5px]">
                  {b.bought ? `Bought ${fmtDate(b.bought)} · Valid until ${b.validUntil}` : `${b.topics} topics · Unlocked`}
                </span>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-[4.348px]">
                <span className="text-[17.393px] font-medium text-black max-sm:text-[15px] dark:text-white">{npr(b.amount)}</span>
                <span className="flex items-center gap-[6.522px]">
                  <span className={'h-[8.696px] w-[8.696px] rounded-[4.348px] ' + (b.warn ? 'bg-[#d18a00]' : 'bg-[#1e9a5a]')} />
                  <span className={'text-[14.132px] max-sm:text-[12px] ' + (b.warn ? 'text-[#8a5a00]' : 'text-[#6b7690]')}>{b.left ?? 'Active'}</span>
                </span>
              </div>
            </div>
          ))
        ) : (
          <div className={row + ' justify-between gap-4 px-[23.915px] py-[20px] max-sm:px-[18px]'}>
            <span className="text-[15px] text-[#6b7690]">You haven't bought a subject yet.</span>
            <Link to="/app/topics" className="shrink-0 text-[15px] font-medium text-[#4d6bff] hover:underline">Browse topics</Link>
          </div>
        )}
      </Card>

      <Card>
        <CardHead title="Locked" sub="Grouped by semester. Tap a semester to see its subjects" />
        {p.loading ? (
          <div aria-busy className={row + ' h-[80px] animate-pulse bg-[#fbfcff] dark:bg-white/5'} />
        ) : p.locked.length === 0 ? (
          <div className={row + ' px-[23.915px] py-[20px] text-[15px] text-[#6b7690] max-sm:px-[18px]'}>Nothing locked: every subject with lessons is open to you.</div>
        ) : (
          shownLocked.map(({ sem, subjects }) => {
            const isOpen = open.has(sem.no);
            const sum = subjects.length * COMBO_PER_SUBJECT;
            return (
              <div key={sem.no} className="flex flex-col border-t-[1.087px] border-solid border-[#eef1f8] pt-[1.087px] dark:border-white/[0.06]">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggle(sem.no)}
                  className="flex w-full cursor-pointer items-center gap-[15.219px] px-[23.915px] py-[17.393px] text-left transition hover:bg-[#fbfcff] max-sm:px-[18px] dark:hover:bg-white/5"
                >
                  <span className="flex h-[43.482px] w-[43.482px] shrink-0 items-center justify-center rounded-[13.045px] bg-[#eef0f6] dark:bg-white/10">
                    <img src={isOpen ? '/app/account/lock-var4.svg' : '/app/account/lock.svg'} alt="" className="h-[21.741px] w-[21.741px]" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-[2.174px]">
                    <span className="text-[17.393px] font-medium text-black max-sm:text-[15px] dark:text-white">{semName(sem)}</span>
                    <span className="text-[14.675px] text-[#6b7690] max-sm:text-[12.5px]">{subjects.length} subject{subjects.length === 1 ? '' : 's'} locked</span>
                  </span>
                  <img src="/app/account/chevron-sem.svg" alt="" className={'h-[19.567px] w-[19.567px] transition dark:invert ' + (isOpen ? 'rotate-180' : '')} />
                </button>
                {isOpen ? (
                  <div className="flex flex-col">
                    {subjects.map((s) => (
                      <div key={s.key} className="flex items-center gap-[15.219px] border-t-[1.087px] border-solid border-[#eef1f8] bg-[#fbfcff] pb-[15.219px] pl-[43.482px] pr-[23.915px] pt-[16.306px] max-sm:gap-2.5 max-sm:pl-[18px] max-sm:pr-[18px] dark:border-white/[0.06] dark:bg-white/[0.03]">
                        <span className="flex min-w-0 flex-1 flex-col gap-[2.174px]">
                          <span className="text-[16.849px] font-medium text-black max-sm:text-[14.5px] dark:text-white">{s.title}</span>
                          <span className="text-[14.132px] text-[#6b7690] max-sm:text-[12px]">{s.topics} topics</span>
                        </span>
                        <span className="shrink-0 text-[16.306px] font-medium text-black max-sm:text-[14px] dark:text-white">{npr(s.price)}</span>
                        <Link
                          to={s.slug ? `/app/premium/${s.slug}` : '#'}
                          className="shrink-0 rounded-[107.617px] border-[1.087px] border-solid border-[#c9d3ff] bg-white px-[18.48px] py-[8.696px] text-[15.219px] font-medium text-[#4d6bff] transition hover:bg-[#f3f6ff] max-sm:px-3 max-sm:py-1.5 max-sm:text-[13px] dark:bg-transparent"
                        >
                          Unlock
                        </Link>
                      </div>
                    ))}
                    {subjects.length > 1 ? (
                      <div className="flex items-center justify-between gap-3 border-t-[1.087px] border-solid border-[#eef1f8] bg-[#fbfcff] pb-[17.393px] pl-[43.482px] pr-[23.915px] pt-[16.306px] max-sm:flex-col max-sm:items-stretch max-sm:pl-[18px] max-sm:pr-[18px] dark:border-white/[0.06] dark:bg-white/[0.03]">
                        <span className="text-[14.675px] text-[#6b7690]">Unlock all {subjects.length} together</span>
                        <Link
                          to={subjects[0].slug ? `/app/premium/${subjects[0].slug}?semester=${sem.no}&subjects=${subjects.length}` : '#'}
                          className="shrink-0 rounded-[107.617px] bg-[#3f5bff] px-[19.567px] py-[9.783px] text-center text-[15.219px] font-semibold text-white transition hover:bg-[#2f4ae6]"
                        >
                          Unlock semester · {npr(p.demo ? 1400 : sum)}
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
            className="flex w-full cursor-pointer items-center justify-center border-t-[1.087px] border-solid border-[#eef1f8] px-[17.393px] pb-[17.393px] pt-[18.48px] text-[15.762px] font-medium text-[#4d6bff] hover:underline dark:border-white/[0.06]"
          >
            {all ? 'Show fewer semesters' : 'View all semesters'}
          </button>
        ) : p.demo ? (
          <span className="flex w-full items-center justify-center border-t-[1.087px] border-solid border-[#eef1f8] px-[17.393px] pb-[17.393px] pt-[18.48px] text-[15.762px] font-medium text-[#4d6bff]">View all semesters</span>
        ) : null}
      </Card>

      {p.offers.length ? (
        <Card>
          <CardHead title="Offers you can apply" sub="Applied at checkout when you unlock a subject" />
          {p.offers.map((o) => (
            <div key={o.key} className={row + ' gap-[17.393px] px-[23.915px] pb-[19.567px] pt-[20.654px] max-sm:flex-wrap max-sm:gap-3 max-sm:px-[18px]'}>
              <span className="flex h-[52.178px] w-[52.178px] shrink-0 items-center justify-center rounded-[14.132px] bg-[#e8eeff] max-sm:h-[44px] max-sm:w-[44px]">
                <img src="/app/account/offer.svg" alt="" className="h-[23.915px] w-[23.915px]" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-[5.435px]">
                <span className="text-[17.393px] font-medium text-black max-sm:text-[15px] dark:text-white">{o.title}</span>
                <span className="text-[14.675px] text-[#6b7690] max-sm:text-[12.5px]">{o.sub}</span>
                <span className="flex flex-wrap items-center gap-[8.207px] pt-[2.174px]">
                  <span className="rounded-[7.102px] border-[0.888px] border-dashed border-[#aebbff] bg-[#f5f7ff] px-[8px] py-[3.551px] text-[8px] font-semibold leading-none tracking-[0.6658px] text-[#3f5bff] dark:bg-transparent">{o.tag}</span>
                  <span className="text-[14.132px] text-[#6b7690] max-sm:text-[12px]">Applies to: {o.applies}</span>
                </span>
              </div>
              <Link to={o.to || '#'} className="shrink-0 rounded-[88.126px] bg-[#3f5bff] px-[17.803px] py-[8.902px] text-[12.462px] font-medium text-white transition hover:bg-[#2f4ae6] max-sm:ml-auto">
                Apply
              </Link>
            </div>
          ))}
        </Card>
      ) : null}

      <div className="flex flex-col pt-[4.348px]">
        <LinkRow to={`/app/account/premium/history${q}`} arrow="/app/account/chevron-right.svg" arrowSize="h-[17.393px] w-[17.393px]" text="text-[16.306px]" pad="px-[4.348px] pb-[17.393px] pt-[18.48px]">
          View payment history
        </LinkRow>
        <LinkRow href={`${SUPPORT}?subject=${encodeURIComponent('Help with a payment')}`} arrow="/app/account/chevron-right.svg" arrowSize="h-[17.393px] w-[17.393px]" text="text-[16.306px]" pad="px-[4.348px] pb-[17.393px] pt-[18.48px]">
          Contact support
        </LinkRow>
      </div>
    </div>
  );
}

// ---- Payment history (564:1060) ------------------------------------------------

function HistoryPage() {
  const p = usePremium();
  const { q } = useDemo();
  const [filter, setFilter] = useState<'all' | 'paid' | 'refunded'>('all');
  const list = p.bought.filter((b) => filter === 'all' || b.status === filter);
  const paid = p.bought.filter((b) => b.status === 'paid');
  const spent = paid.reduce((n, b) => n + b.amount, 0);
  const dated = p.bought.filter((b) => b.bought).sort((a, b) => b.bought!.getTime() - a.bought!.getTime());
  // Month groups when the dates are known (sample data); one group otherwise.
  const groups: [string, Bought[]][] = [];
  for (const b of [...list].sort((a, c) => (a.bought?.getTime() ?? 0) - (c.bought?.getTime() ?? 0))) {
    const name = b.bought ? b.bought.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : 'Unlocked subjects';
    const g = groups.find(([n]) => n === name);
    if (g) g[1].push(b);
    else groups.push([name, [b]]);
  }
  const tab = (id: typeof filter, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={filter === id}
      onClick={() => setFilter(id)}
      className={
        'cursor-pointer rounded-[107.817px] px-[19.603px] py-[8.712px] text-[15.247px] transition max-sm:px-4 max-sm:text-[14px] ' +
        (filter === id ? 'bg-white font-semibold text-[#14214f] drop-shadow-[0px_1.089px_1.634px_rgba(20,33,79,0.15)] dark:bg-[#2a2a2a] dark:text-white' : 'font-medium text-[#6b7690] hover:text-[#14214f] dark:hover:text-white')
      }
    >
      {label}
    </button>
  );
  return (
    <div className="flex w-full max-w-[697px] flex-col gap-[23.959px] pt-[25px] max-md:pt-0">
      <Link to={`/app/account/premium${q}`} className="flex w-fit items-center gap-[6.534px] text-[15.247px] text-[#6b7690] hover:text-[#14214f] dark:hover:text-white">
        <img src="/app/account/back.svg" alt="" className="h-[17.425px] w-[17.425px]" />
        Premium
      </Link>
      <H1 big>Payment history</H1>
      <Stats items={[['Total spent', p.loading ? '…' : npr(spent)], ['Payments', p.loading ? '…' : String(paid.length)], ['Last payment', dated[0]?.bought ? fmtDate(dated[0].bought) : '—']]} />
      <div role="tablist" aria-label="Filter payments" className="flex w-fit items-start gap-[2.178px] rounded-[107.817px] bg-[#eef1f8] p-[4.356px] dark:bg-white/5">
        {tab('all', 'All')}
        {tab('paid', 'Paid')}
        {tab('refunded', 'Refunded')}
      </div>
      {p.loading ? (
        <div aria-busy className="h-[160px] animate-pulse rounded-[23.959px] bg-[#f5f7fc] dark:bg-white/5" />
      ) : groups.length === 0 ? (
        <p className="m-0 rounded-[23.959px] border-[1.089px] border-solid border-[#e4e9fb] px-[23.959px] py-[24px] text-[15px] text-[#6b7690] dark:border-white/10">
          {filter === 'refunded' ? 'No refunded payments.' : 'No payments yet. Subjects you unlock show up here.'}
        </p>
      ) : (
        groups.map(([name, items]) => (
          <section key={name} className="flex w-full flex-col overflow-hidden rounded-[23.959px] border-[1.089px] border-solid border-[#e4e9fb] bg-white p-[1.089px] dark:border-white/10 dark:bg-[#1b1b1b]">
            <h2 className="m-0 px-[23.959px] pb-[15.247px] pt-[19.603px] text-[16.336px] font-semibold leading-normal text-black max-sm:px-[18px] dark:text-white">{name}</h2>
            {items.map((b) => (
              <div key={b.key} className="flex items-center gap-[17.425px] border-t-[1.089px] border-solid border-[#eef1f8] px-[23.959px] pb-[17.425px] pt-[18.514px] max-sm:flex-wrap max-sm:gap-3 max-sm:px-[18px] dark:border-white/[0.06]">
                <Tile icon={b.icon} />
                <div className="flex min-w-0 flex-1 flex-col gap-[3.267px]">
                  <span className="text-[17.425px] font-medium text-black max-sm:text-[15px] dark:text-white">{b.title}</span>
                  <span className="text-[14.702px] text-[#6b7690] max-sm:text-[12.5px]">
                    {b.bought ? `${fmtDate(b.bought)} · ${b.provider} · Order #${b.order}` : `${b.topics} topics · payment details coming soon`}
                  </span>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-[6.534px]">
                  <span className="text-[16px] font-medium text-black dark:text-white">{npr(b.amount)}</span>
                  <span className={'rounded-[90.931px] px-[9.185px] py-[2.755px] text-[11.022px] font-semibold ' + (b.status === 'paid' ? 'bg-[#e5f6ec] text-[#17713f]' : 'bg-[#fdecec] text-[#b42318]')}>
                    {b.status === 'paid' ? 'Paid' : 'Refunded'}
                  </span>
                </div>
                <button
                  type="button"
                  disabled
                  title="Receipts are coming soon"
                  className="flex shrink-0 cursor-not-allowed items-center gap-[6.534px] rounded-[107.817px] border-[1.089px] border-solid border-[#c9d3ff] px-[16.336px] py-[9.802px] text-[15.247px] font-medium text-[#4d6bff] max-sm:ml-auto max-sm:px-3 max-sm:py-1.5 max-sm:text-[13px]"
                >
                  <img src="/app/account/download.svg" alt="" className="h-[16.336px] w-[16.336px]" />
                  Receipt
                </button>
              </div>
            ))}
          </section>
        ))
      )}
    </div>
  );
}

// ---- Preferences (no Figma frame: built from the Account page's parts) ----------

function PreferencesPage() {
  const { user, setUser } = useAuth();
  const study = useStudy();
  const navigate = useNavigate();
  const [theme, setLocal] = useState<Theme>(getTheme);
  useEffect(() => onTheme(setLocal), []);
  const [lang, setLang] = useState<'EN' | 'RN'>(user?.languagePref ?? 'EN');
  const [msg, setMsg] = useState<string | null>(null);
  const saveLang = async (l: 'EN' | 'RN') => {
    if (!user || l === lang) return;
    setLang(l);
    setMsg(null);
    try {
      const r = await api<{ user: User }>('/api/me/profile', { method: 'PUT', body: { name: user.name, languagePref: l } });
      setUser(r.user);
      setMsg('Saved.');
    } catch {
      setLang(user.languagePref ?? 'EN');
      setMsg('Could not save. Try again.');
    }
  };
  const seg = (on: boolean) =>
    'flex-1 cursor-pointer rounded-[99px] px-4 py-2.5 text-[15px] transition ' +
    (on ? 'bg-white font-semibold text-[#14214f] drop-shadow-[0px_1.089px_1.634px_rgba(20,33,79,0.15)] dark:bg-[#2a2a2a] dark:text-white' : 'font-medium text-[#6b7690] hover:text-[#14214f] dark:hover:text-white');
  return (
    <div className="flex w-full max-w-[640px] flex-col gap-[21px]">
      <H1>Preferences</H1>
      <section className="flex flex-col gap-[16px]">
        <h2 className={sectionTitle}>Appearance</h2>
        <div role="radiogroup" aria-label="Theme" className="flex rounded-[99px] bg-[#eef1f8] p-[4.356px] dark:bg-white/5">
          {(['light', 'dark'] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={theme === t} onClick={() => setTheme(t)} className={seg(theme === t) + ' capitalize'}>
              {t}
            </button>
          ))}
        </div>
      </section>
      <section className={divided}>
        <h2 className={sectionTitle}>Answer language</h2>
        <p className="m-0 -mt-2 text-[14px] text-[#6b7690]">The language lessons explain answers in.</p>
        <div role="radiogroup" aria-label="Answer language" className="flex rounded-[99px] bg-[#eef1f8] p-[4.356px] dark:bg-white/5">
          {([['EN', 'English'], ['RN', 'Romanized Nepali']] as const).map(([id, label]) => (
            <button key={id} type="button" role="radio" aria-checked={lang === id} onClick={() => void saveLang(id)} className={seg(lang === id)}>
              {label}
            </button>
          ))}
        </div>
        {msg ? <Note tone={msg === 'Saved.' ? 'ok' : 'error'}>{msg}</Note> : null}
      </section>
      <section className={divided}>
        <h2 className={sectionTitle}>Course</h2>
        <div className="flex h-[68px] items-center justify-between gap-3 rounded-[14px] border border-solid border-[#d9dff0] px-[18px] dark:border-white/15">
          <span className="flex min-w-0 flex-col gap-[2px]">
            <span className="text-[13px] text-[#6b7690]">Programme</span>
            <span className="truncate text-[16px] font-medium text-black dark:text-white">{study.program ? `${study.program.short} · ${study.program.university}` : '—'}</span>
          </span>
          <button type="button" onClick={() => navigate('/courses')} className="shrink-0 cursor-pointer text-[14px] font-medium text-[#4d6bff] hover:underline">Change</button>
        </div>
      </section>
    </div>
  );
}

// ---- page ---------------------------------------------------------------------

const TITLES: Record<AccountTab, string> = { account: 'Account', premium: 'Premium', history: 'Payment history', preferences: 'Preferences' };

export default function Account({ tab }: { tab: AccountTab }) {
  useSeo({ title: `${TITLES[tab]} · ${SITE}`, noindex: true });
  return (
    <div className="mx-auto flex w-[min(1192px,100%-32px)] items-start gap-[142px] pb-20 pt-[35px] max-xl:gap-[64px] max-lg:gap-[40px] max-md:flex-col max-md:gap-[24px] max-sm:pt-[16px]">
      <Sidebar tab={tab} />
      <div className="flex w-full min-w-0 flex-1">
        {tab === 'account' ? <AccountPage /> : tab === 'premium' ? <PremiumPage /> : tab === 'history' ? <HistoryPage /> : <PreferencesPage />}
      </div>
    </div>
  );
}
