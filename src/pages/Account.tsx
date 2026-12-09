// Account settings (Figma 569:1514 Account, 564:729 Premium, 564:1060 Payment
// history, 632:768 All invoices, 632:967 Invoice; phones 610:3691, 607:1180,
// 610:3339, 610:2309 Preferences), reached from the top bar's menu (Settings).
// One chunk, six routes:
//   /app/account                        Account (name, email, study details, password)
//   /app/account/premium                Premium (purchased, locked, offers)
//   /app/account/premium/history        Payment history
//   /app/account/premium/invoices       All invoices (search, filter, table)
//   /app/account/premium/invoices/:id   One invoice (Download PDF = print)
//   /app/account/preferences            Preferences (theme, motion, lessons, reminders)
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
import { Link, NavLink, useLocation, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { semName, subjectIcon, useStudy } from '../lib/semester';
import { SITE, useSeo } from '../lib/seo';
import type { CourseDetail, User } from '../lib/types';
import { subjectCourse, type Semester } from '../data/curriculum';
import { getThemeMode, setThemeMode, type ThemeMode } from '../ui/theme';
import { setPref, usePrefs } from '../lib/prefs';
import { COMBO_PER_SUBJECT } from './Topics';

export type AccountTab = 'account' | 'premium' | 'history' | 'invoices' | 'invoice' | 'preferences';

const SUPPORT = 'mailto:contact@nanosyllabus.com';
const npr = (n: number) => `Rs. ${n.toLocaleString('en-IN')}`;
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
      className="flex w-[296.268px] shrink-0 flex-col gap-[7.11px] self-start rounded-[23.701px] border-[1.185px] border-solid border-[#e4e9fb] p-[16.591px] max-md:w-full max-md:flex-row max-md:gap-1 max-md:overflow-x-auto max-md:rounded-full max-md:p-1 max-sm:gap-0 max-sm:rounded-[14px] max-sm:border-[0.75px] max-sm:bg-white max-sm:p-[5px] dark:border-white/10 max-sm:dark:bg-transparent"
    >
      {items.map(([id, label, to]) => {
        const on = tab === id || (id === 'premium' && (tab === 'history' || tab === 'invoices' || tab === 'invoice'));
        return (
          <NavLink
            key={id}
            to={to + q}
            end
            aria-current={on ? 'page' : undefined}
            className={
              'rounded-[14.221px] px-[21.331px] py-[14.221px] text-[17.776px] transition max-md:shrink-0 max-md:rounded-full max-md:px-4 max-md:py-2 max-md:text-[15px] max-sm:flex-1 max-sm:rounded-[10px] max-sm:px-1 max-sm:py-[9px] max-sm:text-center max-sm:text-[12.66px] ' +
              (on
                ? 'bg-[#e9ecf4] font-semibold text-[#14214f] max-sm:text-black dark:bg-white/10 dark:text-white'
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
      'm-0 font-clash font-medium leading-[normal] text-black max-sm:hidden dark:text-white ' +
      (big ? 'pb-[2.174px] text-[32.611px] tracking-[-0.6522px] max-sm:text-[28px]' : 'text-[30px] tracking-[-0.6px] max-sm:text-[26px]')
    }
  >
    {children}
  </h1>
);

const sectionTitle = 'm-0 text-[20px] font-semibold leading-[normal] text-black max-sm:text-[16.3px] dark:text-white';
const divided = 'flex flex-col gap-[16px] border-t border-solid border-[#e4e9fb] pt-[27px] max-sm:gap-[11px] max-sm:border-t-[0.75px] max-sm:pt-[21px] dark:border-white/10';
const input =
  'h-[52px] w-full rounded-[14px] border border-solid border-[#d9dff0] bg-white px-[18px] text-[16px] text-black outline-none transition placeholder:text-[#a3acc4] focus:border-[#4d6bff] max-sm:h-[44px] max-sm:rounded-[12px] max-sm:border-[0.75px] max-sm:px-[15px] max-sm:text-[13.6px] dark:border-white/15 dark:bg-[#1b1b1b] dark:text-white';
const bigButton = (on: boolean) =>
  'flex h-[52px] w-full items-center justify-center rounded-[99px] text-center text-[15px] transition max-sm:h-[44px] max-sm:text-[13.14px] ' +
  (on ? 'cursor-pointer bg-black font-semibold text-white hover:bg-[#222] dark:bg-white dark:text-black' : 'cursor-default bg-[#f0f2f8] font-medium text-[#9aa3ba] dark:bg-white/5 dark:text-white/40');

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-[8px] max-sm:gap-[4px]">
      <span className="text-[14px] font-medium leading-[normal] text-black max-sm:text-[12.24px] max-sm:font-normal dark:text-white">{label}</span>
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
  const cls = `flex w-full cursor-pointer items-center justify-between border-t border-solid border-[#e4e9fb] text-left max-sm:border-t-[0.75px] font-medium transition hover:bg-[#f8f9fd] dark:border-white/10 dark:hover:bg-white/5 ${pad} ${text} ` + (danger ? 'text-[#c93b3b]' : 'text-[#050505] dark:text-white');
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
    <div className="flex w-full max-w-[640px] flex-col gap-[21px] max-sm:gap-[13px]">
      <H1>Account</H1>

      <form onSubmit={save} className="flex flex-col gap-[16px] max-sm:gap-[11px]">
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
        <div className="flex h-[68px] items-center justify-between gap-3 rounded-[14px] border border-solid border-[#d9dff0] px-[18px] max-sm:flex-col max-sm:items-start max-sm:justify-center max-sm:gap-[6px] max-sm:rounded-[12px] max-sm:border-[0.75px] max-sm:px-[15px] dark:border-white/15">
          <span className="min-w-0 max-w-full truncate text-[16px] font-medium text-black max-sm:text-[13.6px] max-sm:font-normal dark:text-white">{demo ? 'duwalsimrika10@gmail.com' : user?.email}</span>
          <span className="flex shrink-0 items-start gap-[5.916px]">
            <span className="rounded-[73.211px] bg-[#e5f6ec] px-[7.395px] py-[2.958px] text-[8.504px] font-bold tracking-[0.4252px] text-[#17713f] max-sm:px-[8px] max-sm:text-[9.5px]">VERIFIED</span>
            <span className="rounded-[73.211px] bg-[#e8eeff] px-[7.395px] py-[2.958px] text-[8.504px] font-bold tracking-[0.4252px] text-[#3f5bff] max-sm:px-[8px] max-sm:text-[9.5px]">PRIMARY</span>
          </span>
        </div>
        {emailNote ? <Note>Adding a second email is coming soon. For now you can sign in with this one.</Note> : null}
        <button type="button" onClick={() => setEmailNote(true)} className={bigButton(true)}>
          Add another email
        </button>
      </section>

      <section className={divided}>
        <h2 className={sectionTitle}>Study details</h2>
        <div className="rounded-[14px] border border-solid border-[#d9dff0] max-sm:rounded-[12px] max-sm:border-[0.75px] dark:border-white/15">
          <div className="flex h-[66px] items-center justify-between px-[18px] max-sm:h-[55px] max-sm:px-[15px]">
            <span className="flex flex-col gap-[2px] max-sm:gap-[1px]">
              <span className="text-[13px] text-[#6b7690] max-sm:text-[10.9px]">Current semester</span>
              <span className="text-[16px] font-medium text-black max-sm:text-[13.6px] max-sm:font-normal dark:text-white">{semLabel}</span>
            </span>
            {study.semesters.length > 1 ? (
              <button type="button" aria-expanded={semOpen} onClick={() => setSemOpen((o) => !o)} className="cursor-pointer text-[14px] font-medium text-[#4d6bff] hover:underline max-sm:text-[12.24px] max-sm:font-normal">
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

      <div className="flex flex-col pt-[4px] max-sm:pt-0">
        <LinkRow onClick={() => void logout().then(() => window.location.assign('/'))} text="text-[15px] max-sm:text-[13.6px] max-sm:font-normal" pad="px-[4px] pb-[16px] pt-[17px] max-sm:py-[13px]">Log out</LinkRow>
        <LinkRow href={`${SUPPORT}?subject=${encodeURIComponent('Deactivate or delete my account')}`} danger text="text-[15px] max-sm:text-[13.6px] max-sm:font-normal" pad="px-[4px] pb-[16px] pt-[17px] max-sm:py-[13px]">
          <span className="max-sm:hidden">Deactivate or delete your account</span>
          <span className="sm:hidden">Delete account</span>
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
  /** Invoice number ("INV-309"); Figma sample only, like the dates. */
  invoice?: string;
  status: 'paid' | 'refunded';
  topics: number;
};

const MOCK_BOUGHT: Bought[] = [
  { key: 'cp', title: 'Computer Programming', icon: 'code', amount: 800, bought: new Date(2026, 8, 12), validUntil: '15 Mar 2027', left: '2month 3days left', provider: 'eSewa', order: 'NS-10231', invoice: 'INV-309', status: 'paid', topics: 14 },
  { key: 'm1', title: 'Mathematics I', icon: 'sigma', amount: 800, bought: new Date(2026, 8, 12), validUntil: '10 Feb 2027', left: '28 days left', provider: 'eSewa', order: 'NS-10232', invoice: 'INV-215', status: 'paid', topics: 12 },
  { key: 'ph', title: 'Physics', icon: 'atom', amount: 800, bought: new Date(2026, 9, 2), validUntil: '20 Dec 2026', left: '26 days left', warn: true, provider: 'Khalti', order: 'NS-10417', invoice: 'INV-261', status: 'paid', topics: 15 },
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
  <span className={'flex h-[52.178px] w-[52.178px] shrink-0 items-center justify-center rounded-[14.132px] max-sm:h-[30px] max-sm:w-[30px] max-sm:rounded-[8px] ' + TILE[icon].bg}>
    <img src={TILE[icon].src} alt="" className="h-[23.915px] w-[23.915px] max-sm:h-[14px] max-sm:w-[14px]" />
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
        offers: [MOCK_TIHAR, { key: 'semester', title: 'Unlock whole semester together', sub: 'Save Rs. 400 in it', tag: 'Semester', applies: 'All semester', to: '' }],
        unlocked: 3,
        total: 40,
      };
    }
    return { demo, loading: study.loading, bought, locked, offers, unlocked, total: programSubjects.length };
  }, [demo, study.semesters, study.courses, study.loading, admin]);
}

/** The blue stat strip; an item with a link (Invoices → All invoices) is clickable. */
function Stats({ items }: { items: [string, string, string?][] }) {
  return (
    <div className="flex items-start gap-[26.089px] rounded-[23.915px] border-[1.087px] border-solid border-[#dde5ff] bg-[#f3f6ff] px-[31.524px] py-[27.176px] max-sm:gap-3 max-sm:rounded-[13px] max-sm:border-[0.6px] max-sm:px-[16px] max-sm:py-[14px] dark:border-white/10 dark:bg-[#18202e]">
      {items.map(([label, value, to]) => {
        const inner = (
          <>
            <span className="text-[14.675px] text-[#6b7690] max-sm:text-[11px]">{label}</span>
            <span className="text-[24px] font-normal tracking-[-0.3044px] text-black max-sm:text-[14px] max-sm:font-semibold max-sm:tracking-normal dark:text-white">{value}</span>
          </>
        );
        const cls = 'flex min-w-0 flex-1 flex-col gap-[6.522px] max-sm:gap-[3px]';
        return to ? (
          <Link key={label} to={to} className={cls + ' rounded-[8px] transition hover:opacity-75'}>{inner}</Link>
        ) : (
          <div key={label} className={cls}>{inner}</div>
        );
      })}
    </div>
  );
}

const Card = ({ children }: { children: ReactNode }) => (
  <section className="flex w-full flex-col overflow-hidden rounded-[23.915px] border-[1.087px] border-solid border-[#e4e9fb] bg-white p-[1.087px] max-sm:rounded-[13px] max-sm:border-[0.6px] max-sm:p-0 dark:border-white/10 dark:bg-[#1b1b1b]">{children}</section>
);
const CardHead = ({ title, sub }: { title: string; sub?: string }) => (
  <div className="flex flex-col gap-[3.261px] px-[23.915px] pb-[17.393px] pt-[21.741px] max-sm:gap-[1px] max-sm:px-[13px] max-sm:pb-[9px] max-sm:pt-[11px]">
    <h2 className="m-0 text-[19.567px] font-semibold leading-[normal] text-[#040404] max-sm:text-[13.5px] dark:text-white">{title}</h2>
    {sub ? <p className="m-0 text-[15.219px] text-[#6b7690] max-sm:text-[10.5px]">{sub}</p> : null}
  </div>
);
const row = 'flex items-center border-t-[1.087px] border-solid border-[#eef1f8] max-sm:border-t-[0.6px] dark:border-white/[0.06]';

// ---- Premium (564:729) ---------------------------------------------------------

function PremiumPage() {
  const p = usePremium();
  const { q } = useDemo();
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
      <Stats items={[['Invoices', p.loading ? '…' : String(p.bought.length), `/app/account/premium/invoices${q}`], ['Subjects unlocked', p.loading ? '…' : `${p.unlocked} of ${p.total}`], ['Offers available', p.loading ? '…' : String(p.offers.length)]]} />

      <Card>
        <CardHead title="Purchased" sub={p.bought.length ? `${p.bought.length} subject${p.bought.length === 1 ? '' : 's'}` : undefined} />
        {p.loading ? (
          <div aria-busy className={row + ' h-[88px] animate-pulse bg-[#fbfcff] dark:bg-white/5'} />
        ) : p.bought.length ? (
          p.bought.map((b) => (
            <div key={b.key} className={row + ' gap-[17.393px] px-[23.915px] pb-[17.393px] pt-[18.48px] max-sm:gap-[10px] max-sm:px-[13px] max-sm:py-[10px]'}>
              <Tile icon={b.icon} />
              <div className="flex min-w-0 flex-1 flex-col gap-[3.261px] max-sm:gap-[1px]">
                <span className="text-[17.393px] font-medium text-black max-sm:text-[12.5px] max-sm:font-normal dark:text-white">{b.title}</span>
                <span className="text-[14.675px] text-[#6b7690] max-sm:text-[10.5px]">
                  {b.bought ? (
                    <>Bought {fmtDate(b.bought)}<span className="max-sm:hidden"> · Valid until {b.validUntil}</span></>
                  ) : `${b.topics} topics · Unlocked`}
                </span>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-[4.348px] max-sm:gap-[1px]">
                <Link to={`/app/account/premium/invoices/${encodeURIComponent(b.key)}${q}`} className="text-[17.393px] font-medium text-black hover:underline max-sm:text-[13px] dark:text-white">{b.invoice ?? npr(b.amount)}</Link>
                <span className="flex items-center gap-[6.522px] max-sm:gap-[4px]">
                  <span className={'h-[8.696px] w-[8.696px] rounded-[4.348px] max-sm:h-[5px] max-sm:w-[5px] ' + (b.warn ? 'bg-[#d18a00]' : 'bg-[#1e9a5a]')} />
                  <span className={'text-[14.132px] max-sm:text-[10.5px] ' + (b.warn ? 'text-[#8a5a00]' : 'text-[#6b7690]')}>{b.left ?? 'Active'}</span>
                </span>
              </div>
            </div>
          ))
        ) : (
          <div className={row + ' justify-between gap-4 px-[23.915px] py-[20px] max-sm:px-[13px] max-sm:py-[12px]'}>
            <span className="text-[15px] text-[#6b7690] max-sm:text-[12px]">You haven't bought a subject yet.</span>
            <Link to="/app/topics" className="shrink-0 text-[15px] font-medium text-[#4d6bff] hover:underline max-sm:text-[12px]">Browse topics</Link>
          </div>
        )}
      </Card>

      <Card>
        <CardHead title="Locked" sub="Grouped by semester. Tap a semester to see its subjects" />
        {p.loading ? (
          <div aria-busy className={row + ' h-[80px] animate-pulse bg-[#fbfcff] dark:bg-white/5'} />
        ) : p.locked.length === 0 ? (
          <div className={row + ' px-[23.915px] py-[20px] text-[15px] text-[#6b7690] max-sm:px-[13px] max-sm:py-[12px] max-sm:text-[12px]'}>Nothing locked: every subject with lessons is open to you.</div>
        ) : (
          shownLocked.map(({ sem, subjects }) => {
            const isOpen = open.has(sem.no);
            const sum = subjects.length * COMBO_PER_SUBJECT;
            return (
              <div key={sem.no} className="flex flex-col border-t-[1.087px] border-solid border-[#eef1f8] pt-[1.087px] max-sm:border-t-[0.6px] max-sm:pt-0 dark:border-white/[0.06]">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggle(sem.no)}
                  className="flex w-full cursor-pointer items-center gap-[15.219px] px-[23.915px] py-[17.393px] text-left transition hover:bg-[#fbfcff] max-sm:gap-[9px] max-sm:px-[13px] max-sm:py-[9px] dark:hover:bg-white/5"
                >
                  <span className="flex h-[43.482px] w-[43.482px] shrink-0 items-center justify-center rounded-[13.045px] bg-[#eef0f6] max-sm:h-[26px] max-sm:w-[26px] max-sm:rounded-[7.5px] dark:bg-white/10">
                    <img src={isOpen ? '/app/account/lock-var4.svg' : '/app/account/lock.svg'} alt="" className="h-[21.741px] w-[21.741px] max-sm:h-[13px] max-sm:w-[13px]" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-[2.174px] max-sm:gap-[1px]">
                    <span className="text-[17.393px] font-medium text-black max-sm:text-[13px] max-sm:font-normal dark:text-white">{semName(sem)}</span>
                    <span className="text-[14.675px] text-[#6b7690] max-sm:text-[10.5px]">{subjects.length} subject{subjects.length === 1 ? '' : 's'} locked</span>
                  </span>
                  <img src="/app/account/chevron-sem.svg" alt="" className={'h-[19.567px] w-[19.567px] transition max-sm:h-[12px] max-sm:w-[12px] dark:invert ' + (isOpen ? 'rotate-180' : '')} />
                </button>
                {isOpen ? (
                  <div className="flex flex-col">
                    {subjects.map((s) => (
                      <div key={s.key} className="flex items-center gap-[15.219px] border-t-[1.087px] border-solid border-[#eef1f8] bg-[#fbfcff] pb-[15.219px] pl-[43.482px] pr-[23.915px] pt-[16.306px] max-sm:gap-[10px] max-sm:border-t-[0.6px] max-sm:py-[9px] max-sm:pl-[24px] max-sm:pr-[13px] dark:border-white/[0.06] dark:bg-white/[0.03]">
                        <span className="flex min-w-0 flex-1 flex-col gap-[2.174px] max-sm:gap-[1px]">
                          <span className="text-[16.849px] font-medium text-black max-sm:text-[13px] max-sm:font-normal dark:text-white">{s.title}</span>
                          <span className="text-[14.132px] text-[#6b7690] max-sm:text-[10.5px]">{s.topics} topics</span>
                        </span>
                        <span className="shrink-0 text-[16.306px] font-medium text-black max-sm:text-[13px] dark:text-white">{npr(s.price)}</span>
                        <Link
                          to={s.slug ? `/app/premium/${s.slug}` : '#'}
                          className="shrink-0 rounded-[107.617px] border-[1.087px] border-solid border-[#c9d3ff] bg-white px-[18.48px] py-[8.696px] text-[15.219px] font-medium text-[#4d6bff] transition hover:bg-[#f3f6ff] max-sm:border-[0.6px] max-sm:px-[11px] max-sm:py-[4px] max-sm:text-[10.5px] dark:bg-transparent"
                        >
                          Unlock
                        </Link>
                      </div>
                    ))}
                    {subjects.length > 1 ? (
                      <div className="flex items-center justify-between gap-3 border-t-[1.087px] border-solid border-[#eef1f8] bg-[#fbfcff] pb-[17.393px] pl-[43.482px] pr-[23.915px] pt-[16.306px] max-sm:gap-2 max-sm:border-t-[0.6px] max-sm:py-[9px] max-sm:pl-[24px] max-sm:pr-[13px] dark:border-white/[0.06] dark:bg-white/[0.03]">
                        <span className="text-[14.675px] text-[#6b7690] max-sm:text-[10.5px]">Unlock all {subjects.length} together</span>
                        <Link
                          to={subjects[0].slug ? `/app/premium/${subjects[0].slug}?semester=${sem.no}&subjects=${subjects.length}` : '#'}
                          className="shrink-0 rounded-[107.617px] bg-[#3f5bff] px-[19.567px] py-[9.783px] text-center text-[15.219px] font-semibold text-white transition hover:bg-[#2f4ae6] max-sm:px-[12px] max-sm:py-[5.5px] max-sm:text-[10.5px]"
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
            className="flex w-full cursor-pointer items-center justify-center border-t-[1.087px] border-solid border-[#eef1f8] px-[17.393px] pb-[17.393px] pt-[18.48px] text-[15.762px] font-medium text-[#4d6bff] max-sm:border-t-[0.6px] max-sm:py-[10px] max-sm:text-[12px] hover:underline dark:border-white/[0.06]"
          >
            {all ? 'Show fewer semesters' : 'View all semesters'}
          </button>
        ) : p.demo ? (
          <span className="flex w-full items-center justify-center border-t-[1.087px] border-solid border-[#eef1f8] px-[17.393px] pb-[17.393px] pt-[18.48px] text-[15.762px] font-medium text-[#4d6bff] max-sm:border-t-[0.6px] max-sm:py-[10px] max-sm:text-[12px]">View all semesters</span>
        ) : null}
      </Card>

      {p.offers.length ? (
        <Card>
          <CardHead title="Offers you can apply" sub="Applied at checkout when you unlock a subject" />
          {p.offers.map((o) => (
            <div key={o.key} className={row + ' gap-[17.393px] px-[23.915px] pb-[19.567px] pt-[20.654px] max-sm:gap-[10px] max-sm:px-[13px] max-sm:py-[11px]'}>
              <span className="flex h-[52.178px] w-[52.178px] shrink-0 items-center justify-center rounded-[14.132px] bg-[#e8eeff] max-sm:h-[30px] max-sm:w-[30px] max-sm:rounded-[8px]">
                <img src="/app/account/offer.svg" alt="" className="h-[23.915px] w-[23.915px] max-sm:h-[14px] max-sm:w-[14px]" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-[5.435px] max-sm:gap-[1.5px]">
                <span className="text-[17.393px] font-medium text-black max-sm:text-[13px] max-sm:font-normal dark:text-white">{o.title}</span>
                <span className="text-[14.675px] text-[#6b7690] max-sm:text-[10px]">{o.sub}</span>
                <span className="flex flex-wrap items-center gap-[8.207px] pt-[2.174px] max-sm:gap-[5px] max-sm:pt-[1px]">
                  <span className="rounded-[7.102px] border-[0.888px] border-dashed border-[#aebbff] bg-[#f5f7ff] px-[8px] py-[3.551px] text-[8px] font-semibold leading-none tracking-[0.6658px] text-[#3f5bff] max-sm:rounded-[4px] max-sm:border-[0.5px] max-sm:px-[5px] max-sm:py-[2px] max-sm:text-[7px] max-sm:tracking-[0.3px] dark:bg-transparent">{o.tag}</span>
                  <span className="text-[14.132px] text-[#6b7690] max-sm:text-[9.5px]">Applies to: {o.applies}</span>
                </span>
              </div>
              <Link to={o.to || '#'} className="shrink-0 rounded-[88.126px] bg-[#3f5bff] px-[17.803px] py-[8.902px] text-[12.462px] font-medium text-white transition hover:bg-[#2f4ae6] max-sm:px-[12px] max-sm:py-[5px] max-sm:text-[10px]">
                Apply
              </Link>
            </div>
          ))}
        </Card>
      ) : null}

      <div className="flex flex-col pt-[4.348px] max-sm:pt-[6px]">
        <LinkRow to={`/app/account/premium/history${q}`} arrow="/app/account/chevron-right.svg" arrowSize="h-[17.393px] w-[17.393px] max-sm:h-[13px] max-sm:w-[13px]" text="text-[16.306px] max-sm:text-[12.5px]" pad="px-[4.348px] pb-[17.393px] pt-[18.48px] max-sm:py-[11px]">
          View payment history
        </LinkRow>
        <LinkRow href={`${SUPPORT}?subject=${encodeURIComponent('Help with a payment')}`} arrow="/app/account/chevron-right.svg" arrowSize="h-[17.393px] w-[17.393px] max-sm:h-[13px] max-sm:w-[13px]" text="text-[16.306px] max-sm:text-[12.5px]" pad="px-[4.348px] pb-[17.393px] pt-[18.48px] max-sm:py-[11px]">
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
  const refunded = p.bought.some((b) => b.status === 'refunded');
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
        'cursor-pointer rounded-[107.817px] px-[19.603px] py-[8.712px] text-[15.247px] transition max-sm:flex-1 max-sm:px-1 max-sm:py-0 max-sm:text-[12.24px] ' +
        (filter === id ? 'bg-white font-semibold text-[#14214f] max-sm:font-bold max-sm:text-black drop-shadow-[0px_1.089px_1.634px_rgba(20,33,79,0.15)] dark:bg-[#2a2a2a] dark:text-white' : 'font-medium text-[#6b7690] hover:text-[#14214f] dark:hover:text-white')
      }
    >
      {label}
    </button>
  );
  return (
    <div className="flex w-full max-w-[697px] flex-col gap-[23.959px] pt-[25px] max-md:pt-0 max-sm:gap-[11px]">
      <Link to={`/app/account/premium${q}`} className="flex w-fit items-center gap-[6.534px] max-sm:hidden text-[15.247px] text-[#6b7690] hover:text-[#14214f] dark:hover:text-white">
        <img src="/app/account/back.svg" alt="" className="h-[17.425px] w-[17.425px]" />
        Premium
      </Link>
      <H1 big>Payment history</H1>
      <h2 className="m-0 hidden pt-[4px] text-[19.94px] font-semibold leading-[normal] text-black max-sm:block dark:text-white">Payment history</h2>
      <Stats items={[['Invoices', p.loading ? '…' : String(p.bought.length), `/app/account/premium/invoices${q}`], ['Status', p.loading ? '…' : !p.bought.length ? '—' : refunded ? 'Refunds' : 'All paid'], ['Last payment', dated[0]?.bought ? fmtDate(dated[0].bought) : '—']]} />
      <div role="tablist" aria-label="Filter payments" className="flex w-fit items-start gap-[2.178px] rounded-[107.817px] bg-[#eef1f8] p-[4.356px] max-sm:h-[36px] max-sm:w-full max-sm:items-stretch max-sm:gap-0 max-sm:p-[3px] dark:bg-white/5">
        {tab('all', 'All')}
        {tab('paid', 'Paid')}
        {tab('refunded', 'Refunded')}
      </div>
      {p.loading ? (
        <div aria-busy className="h-[160px] animate-pulse rounded-[23.959px] bg-[#f5f7fc] dark:bg-white/5" />
      ) : groups.length === 0 ? (
        <p className="m-0 rounded-[23.959px] border-[1.089px] border-solid border-[#e4e9fb] px-[23.959px] py-[24px] text-[15px] text-[#6b7690] max-sm:rounded-[14px] max-sm:border-[0.75px] max-sm:px-[15px] max-sm:py-[16px] max-sm:text-[12.5px] dark:border-white/10">
          {filter === 'refunded' ? 'No refunded payments.' : 'No payments yet. Subjects you unlock show up here.'}
        </p>
      ) : (
        groups.map(([name, items]) => (
          <section key={name} className="flex w-full flex-col overflow-hidden rounded-[23.959px] border-[1.089px] border-solid border-[#e4e9fb] bg-white p-[1.089px] max-sm:rounded-[14px] max-sm:border-[0.75px] max-sm:p-0 dark:border-white/10 dark:bg-[#1b1b1b]">
            <h2 className="m-0 px-[23.959px] pb-[15.247px] pt-[19.603px] text-[16.336px] font-semibold leading-[normal] text-black max-sm:px-[15px] max-sm:pb-[10px] max-sm:pt-[15px] max-sm:text-[12.7px] dark:text-white">{name}</h2>
            {items.map((b) => (
              <div key={b.key} className="flex items-center gap-[17.425px] border-t-[1.089px] border-solid border-[#eef1f8] px-[23.959px] pb-[17.425px] pt-[18.514px] max-sm:gap-[11px] max-sm:border-t-[0.75px] max-sm:px-[15px] max-sm:py-[12px] dark:border-white/[0.06]">
                <Tile icon={b.icon} />
                <div className="flex min-w-0 flex-1 flex-col gap-[3.267px] max-sm:gap-[2px]">
                  <span className="text-[17.425px] font-medium text-black max-sm:text-[13.14px] max-sm:font-normal dark:text-white">{b.title}</span>
                  <span className="text-[14.702px] text-[#6b7690] max-sm:text-[10.9px]">
                    {b.bought ? (
                      <>
                        <span className="max-sm:hidden">{`${fmtDate(b.bought)} · ${b.provider} · Order #${b.order}`}</span>
                        <span className="sm:hidden">{`${b.bought.getDate()} ${MONTHS[b.bought.getMonth()]} · ${b.provider}`}</span>
                      </>
                    ) : `${b.topics} topics · payment details coming soon`}
                  </span>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-[6.534px] max-sm:gap-[3px]">
                  <span className="hidden text-[12.7px] font-normal text-black max-sm:block dark:text-white">{npr(b.amount)}</span>
                  <StatusBadge status={b.status} />
                </div>
                <ViewInvoice to={`/app/account/premium/invoices/${encodeURIComponent(b.key)}${q}`} label="View Invoice" className="max-sm:hidden" />
              </div>
            ))}
          </section>
        ))
      )}
    </div>
  );
}

const StatusBadge = ({ status, big }: { status: Bought['status']; big?: boolean }) => (
  <span
    className={
      'shrink-0 rounded-[90.931px] leading-[normal] ' +
      (big ? 'px-[13px] py-[5px] text-[13px] font-bold ' : 'px-[9.185px] py-[3.5px] text-[11.5px] font-semibold max-sm:px-[7px] max-sm:py-[1.5px] max-sm:text-[9.97px] max-sm:font-bold ') +
      (status === 'paid' ? 'bg-[#e5f6ec] text-[#17713f]' : 'bg-[#fdecec] text-[#b42318]')
    }
  >
    {status === 'paid' ? 'Paid' : 'Refunded'}
  </span>
);

/** Outlined "View Invoice →" / "View →" pill (564:1060, 632:848). */
const ViewInvoice = ({ to, label, className = '' }: { to: string; label: string; className?: string }) => (
  <Link
    to={to}
    className={'flex shrink-0 items-center gap-[6.534px] rounded-[107.817px] border-[1.089px] border-solid border-[#c9d3ff] px-[16.336px] py-[9.802px] text-[15.247px] font-medium leading-[normal] text-[#4d6bff] transition hover:bg-[#f3f6ff] dark:hover:bg-white/5 ' + className}
  >
    {label}
    <img src="/app/account/view-arrow.svg" alt="" className="h-[15px] w-[15px]" />
  </Link>
);

const BackLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="flex w-fit items-center gap-[6px] text-[14px] leading-[normal] text-[#6b7690] hover:text-[#14214f] dark:hover:text-white">
    <img src="/app/account/back-16.svg" alt="" className="h-[16px] w-[16px]" />
    {children}
  </Link>
);

// ---- All invoices (632:768) ----------------------------------------------------

function InvoicesPage() {
  const p = usePremium();
  const { q } = useDemo();
  const [filter, setFilter] = useState<'all' | 'paid' | 'refunded'>('all');
  const [query, setQuery] = useState('');
  const years = [...new Set(p.bought.map((b) => b.bought?.getFullYear()).filter((y): y is number => !!y))].sort((a, b) => b - a);
  const [year, setYear] = useState<number | 'all'>('all');
  useEffect(() => {
    if (years.length && year === 'all') setYear(years[0]);
  }, [years.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const needle = query.trim().toLowerCase();
  const list = p.bought
    .filter((b) => filter === 'all' || b.status === filter)
    .filter((b) => year === 'all' || !b.bought || b.bought.getFullYear() === year)
    .filter((b) => !needle || b.title.toLowerCase().includes(needle) || (b.invoice ?? '').toLowerCase().includes(needle))
    .sort((a, b) => (b.bought?.getTime() ?? 0) - (a.bought?.getTime() ?? 0));
  const tab = (id: typeof filter, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={filter === id}
      onClick={() => setFilter(id)}
      className={
        'cursor-pointer rounded-[107.817px] px-[16px] py-[8px] text-[14px] leading-[normal] transition max-sm:flex-1 ' +
        (filter === id ? 'bg-white font-semibold text-black drop-shadow-[0px_1.089px_1.634px_rgba(20,33,79,0.15)] dark:bg-[#2a2a2a] dark:text-white' : 'text-[#6b7690] hover:text-[#14214f] dark:hover:text-white')
      }
    >
      {label}
    </button>
  );
  const cols = 'grid grid-cols-[132px_118px_122px_1fr_auto] items-center px-[24px] max-sm:grid-cols-[1fr_auto] max-sm:px-[15px]';
  return (
    <div className="flex w-full max-w-[640px] flex-col pt-[25px] max-md:pt-0">
      <BackLink to={`/app/account/premium/history${q}`}>Payment history</BackLink>
      <h1 className="m-0 mt-[22px] text-[30px] font-semibold leading-[normal] text-black max-sm:mt-[10px] max-sm:text-[22px] dark:text-white">All invoices</h1>
      <label className="mt-[14px] flex h-[52px] w-full items-center gap-[12px] rounded-[99px] border border-solid border-[#e4e9fb] bg-white px-[20px] dark:border-white/10 dark:bg-[#1b1b1b]">
        <img src="/app/search-desktop.svg" alt="" className="h-[18px] w-[18px]" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by invoice ID or subject"
          className="min-w-0 flex-1 bg-transparent text-[15px] leading-[normal] text-black outline-none placeholder:text-[#a3acc4] dark:text-white"
        />
      </label>
      <div className="mt-[20px] flex items-center justify-between gap-3">
        <div role="tablist" aria-label="Filter invoices" className="flex w-fit items-center gap-[2px] rounded-[107.817px] bg-[#eef1f8] p-[4px] dark:bg-white/5">
          {tab('all', 'All')}
          {tab('paid', 'Paid')}
          {tab('refunded', 'Refunded')}
        </div>
        {years.length ? (
          <label className="relative flex h-[37px] items-center rounded-[99px] border border-solid border-[#e4e9fb] bg-white pl-[17px] pr-[36px] dark:border-white/10 dark:bg-[#1b1b1b]">
            <select
              aria-label="Year"
              value={String(year)}
              onChange={(e) => setYear(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="cursor-pointer appearance-none bg-transparent text-[14px] leading-[normal] text-black outline-none dark:text-white"
            >
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
              <option value="all">All years</option>
            </select>
            <img src="/app/account/chevron-down-16.svg" alt="" className="pointer-events-none absolute right-[14px] h-[16px] w-[16px] dark:invert" />
          </label>
        ) : null}
      </div>
      <section className="mt-[20px] flex w-full flex-col overflow-hidden rounded-[20px] border border-solid border-[#e4e9fb] bg-white dark:border-white/10 dark:bg-[#1b1b1b]">
        <div className={cols + ' h-[43px] bg-[#f8f9fd] text-[12.5px] leading-[normal] text-[#6b7690] dark:bg-white/5'}>
          <span>Invoice</span>
          <span className="max-sm:hidden">Subject</span>
          <span className="max-sm:hidden">Date</span>
          <span className="max-sm:hidden">Status</span>
          <span />
        </div>
        {p.loading ? (
          <div aria-busy className="h-[69px] animate-pulse border-t border-solid border-[#eef1f8] bg-[#fbfcff] dark:border-white/[0.06] dark:bg-white/5" />
        ) : (
          list.map((b) => (
            <div key={b.key} className={cols + ' min-h-[69px] border-t border-solid border-[#eef1f8] py-[12px] leading-[normal] dark:border-white/[0.06]'}>
              <span className="text-[14.5px] font-medium text-black dark:text-white">
                {b.invoice ?? '—'}
                <span className="hidden text-[13px] font-normal text-[#6b7690] max-sm:block">{b.title}</span>
              </span>
              <span className="pr-3 text-[15px] text-black max-sm:hidden dark:text-white">{b.title}</span>
              <span className="text-[14px] text-[#6b7690] max-sm:hidden">{b.bought ? fmtDate(b.bought) : '—'}</span>
              <span className="max-sm:hidden"><StatusBadge status={b.status} /></span>
              <ViewInvoice to={`/app/account/premium/invoices/${encodeURIComponent(b.key)}${q}`} label="View" />
            </div>
          ))
        )}
        <p className="m-0 border-t border-solid border-[#eef1f8] py-[16px] text-center text-[13.5px] leading-[normal] text-[#6b7690] dark:border-white/[0.06]">
          {p.loading ? 'Loading invoices…' : p.bought.length === 0 ? 'No invoices yet. Subjects you unlock show up here.' : `Showing ${list.length} of ${p.bought.length} invoice${p.bought.length === 1 ? '' : 's'}`}
        </p>
      </section>
    </div>
  );
}

// ---- One invoice (632:967) -----------------------------------------------------

function InvoicePage() {
  const p = usePremium();
  const { q, demo } = useDemo();
  const { user } = useAuth();
  const { id = '' } = useParams();
  const b = p.bought.find((x) => x.key === id);
  const back = <BackLink to={`/app/account/premium/history${q}`}>Payment history</BackLink>;
  if (p.loading) return <div className="mx-auto w-full max-w-[720px] pt-[79px]">{back}<div aria-busy className="mt-[28px] h-[276px] animate-pulse rounded-[20px] bg-[#f5f7fc] dark:bg-white/5" /></div>;
  if (!b) {
    return (
      <div className="mx-auto flex w-full max-w-[720px] flex-col gap-[20px] pt-[79px]">
        {back}
        <p className="m-0 rounded-[20px] border border-solid border-[#e4e9fb] px-[29px] py-[24px] text-[15px] leading-[normal] text-[#6b7690] dark:border-white/10">We couldn't find that invoice.</p>
      </div>
    );
  }
  const billed = demo ? 'Simrika Duwal, duwalsimrika10@gmail.com' : [user?.name, user?.email].filter(Boolean).join(', ');
  const fields: [string, string][] = [
    ['Date', b.bought ? fmtDate(b.bought) : '—'],
    ['Payment method', b.provider ?? '—'],
    ['Order number', b.order ? `#${b.order}` : '—'],
    ['Billed to', billed || '—'],
  ];
  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col pt-[79px] leading-[normal] max-sm:pt-[8px] print:pt-0">
      <span className="print:hidden">{back}</span>
      <div className="mt-[23px] flex items-center justify-between gap-4">
        <h1 className="m-0 text-[30px] font-semibold text-black max-sm:text-[22px] dark:text-white">Invoice {b.invoice ?? b.title}</h1>
        <StatusBadge status={b.status} big />
      </div>
      <section className="mt-[16px] flex flex-col overflow-hidden rounded-[20px] border border-solid border-[#e4e9fb] bg-white dark:border-white/10 dark:bg-[#1b1b1b]">
        <dl className="m-0 grid grid-cols-2 gap-x-[24px] gap-y-[20px] px-[29px] pb-[24px] pt-[30px] max-sm:grid-cols-1 max-sm:px-[18px]">
          {fields.map(([k, v]) => (
            <div key={k} className="flex min-w-0 flex-col gap-[5px]">
              <dt className="text-[13px] text-[#6b7690]">{k}</dt>
              <dd className="m-0 break-words text-[15px] text-black dark:text-white">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="flex h-[46px] items-center bg-[#f8f9fd] px-[29px] text-[13px] text-[#6b7690] max-sm:px-[18px] dark:bg-white/5">Item</div>
        <div className="flex min-w-0 flex-col gap-[3px] px-[29px] pb-[20px] pt-[23px] max-sm:px-[18px]">
          <span className="text-[16px] text-black dark:text-white">{b.title}</span>
          <span className="text-[13.5px] text-[#6b7690]">Subject access{b.validUntil ? ` · Valid until ${b.validUntil}` : ''}</span>
        </div>
      </section>
      <div className="mt-[20px] flex gap-[13px] max-sm:flex-col print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="flex h-[52px] flex-1 cursor-pointer items-center justify-center gap-[8px] rounded-[99px] bg-[#4d6bff] text-[15px] font-bold text-white transition hover:bg-[#3f5bff]"
        >
          <img src="/app/account/download-white.svg" alt="" className="h-[16px] w-[16px]" />
          Download PDF
        </button>
        <a
          href={`${SUPPORT}?subject=${encodeURIComponent(`Invoice ${b.invoice ?? b.title}`)}`}
          className="flex h-[52px] flex-1 items-center justify-center rounded-[99px] border border-solid border-[#c9d3ff] bg-white text-[15px] font-bold text-[#4d6bff] transition hover:bg-[#f3f6ff] dark:bg-transparent"
        >
          Contact support
        </a>
      </div>
    </div>
  );
}

// ---- Preferences (610:2309) ----------------------------------------------------
// Real: colour mode (ui/theme), voice = answer language (server), reduce motion
// (applied site-wide). Teacher, board, sound and the reminders are kept on this
// device (lib/prefs) until lessons and the server use them.

/** Card with a title, a hint and the control under it on phones (beside it for a
 *  switch); on desktop (606:639) every control sits on the right of the row. */
function PrefCard({ title, hint, children, inline }: { title: string; hint: string; children: ReactNode; inline?: boolean }) {
  return (
    <div className={'flex w-full rounded-[14px] border-[0.75px] border-solid border-[#e4e9fb] bg-white px-[15px] lg:min-h-[72px] lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:rounded-[18px] lg:border lg:px-[21px] lg:py-[17px] dark:border-white/10 dark:bg-[#1b1b1b] ' + (inline ? 'min-h-[59px] items-center justify-between gap-3 py-[12px]' : 'flex-col gap-[11px] pb-[13px] pt-[16px]')}>
      <span className="flex min-w-0 flex-col gap-[3px]">
        <span className="text-[13.6px] leading-[normal] text-[#090909] lg:text-[16px] lg:font-medium lg:text-black dark:text-white">{title}</span>
        <span className="text-[11.3px] leading-[normal] text-[#6b7690] lg:text-[13.5px]">{hint}</span>
      </span>
      {children}
    </div>
  );
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex h-[38px] w-full items-stretch rounded-[99px] bg-[#eef1f8] p-[3.6px] lg:h-auto lg:w-auto lg:shrink-0 lg:gap-[2px] lg:p-[4px] dark:bg-white/5">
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
              'flex flex-1 cursor-pointer items-center justify-center rounded-[99px] text-[12.2px] leading-[normal] transition lg:flex-none lg:px-[14px] lg:py-[8px] lg:text-[14px] ' +
              (on ? 'bg-white font-bold text-black drop-shadow-[0px_1px_1.5px_rgba(20,33,79,0.12)] lg:font-semibold lg:drop-shadow-[0px_1px_1.5px_rgba(20,33,79,0.16)] dark:bg-[#2a2a2a] dark:text-white' : 'text-[#6b7690] lg:font-medium hover:text-[#14214f] dark:hover:text-white')
            }
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}

function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={'relative h-[24.5px] w-[41.6px] shrink-0 lg:h-[28px] lg:w-[48px] cursor-pointer rounded-full transition ' + (on ? 'bg-[#4d6bff]' : 'bg-[#d5daea] dark:bg-white/20')}
    >
      <span className={'absolute top-[2.7px] h-[19.1px] w-[19.1px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.2)] transition-[left] lg:top-[3px] lg:h-[22px] lg:w-[22px] lg:shadow-[0px_1px_3px_0px_rgba(20,33,79,0.25)] ' + (on ? 'left-[19.8px] lg:left-[23px]' : 'left-[2.7px] lg:left-[3px]')} />
    </button>
  );
}

const prefHead = 'm-0 text-[16.26px] font-semibold leading-[normal] text-black lg:pb-[4px] lg:text-[22px] dark:text-white';
/** One group of settings; on desktop the groups after the first get a rule above (606:673). */
const prefGroup = 'flex flex-col gap-[12px] lg:border-0 lg:border-t lg:border-solid lg:border-[#e4e9fb] lg:pt-[31px] lg:first-of-type:border-t-0 lg:first-of-type:pt-0 dark:lg:border-white/10';

function PreferencesPage() {
  const { user, setUser } = useAuth();
  const prefs = usePrefs();
  const [mode, setMode] = useState<ThemeMode>(getThemeMode);
  const [lang, setLang] = useState<'EN' | 'RN'>(user?.languagePref ?? 'EN');
  const [msg, setMsg] = useState<string | null>(null);
  const pickMode = (m: ThemeMode) => { setMode(m); setThemeMode(m); };
  const saveLang = async (l: 'EN' | 'RN') => {
    if (!user || l === lang) return;
    setLang(l);
    setMsg(null);
    try {
      const r = await api<{ user: User }>('/api/me/profile', { method: 'PUT', body: { name: user.name, languagePref: l } });
      setUser(r.user);
    } catch {
      setLang(user.languagePref ?? 'EN');
      setMsg('Could not save the voice. Try again.');
    }
  };
  return (
    <div className="flex w-full max-w-[640px] flex-col gap-[12px] lg:gap-[30px]">
      <H1>Preferences</H1>
      <section className={prefGroup}>
      <h2 className={prefHead}>Appearance</h2>
      <PrefCard title="Color mode" hint="Choose how Nano Syllabus looks">
        <Segmented label="Color mode" value={mode} onChange={pickMode} options={[['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']]} />
      </PrefCard>
      <PrefCard title="Reduce motion" hint="Fewer animations in lessons">
        <Segmented label="Reduce motion" value={prefs.motion} onChange={(v) => setPref('motion', v)} options={[['on', 'On'], ['off', 'Off'], ['auto', 'Auto']]} />
      </PrefCard>
      </section>

      <section className={prefGroup}>
      <h2 className={prefHead}>Lessons</h2>
      <PrefCard title="Teacher" hint="Who explains each topic">
        <Segmented label="Teacher" value={prefs.teacher} onChange={(v) => setPref('teacher', v)} options={[['tutor', 'Tutor'], ['lecturer', 'Lecturer']]} />
      </PrefCard>
      <PrefCard title="Voice" hint="Language of the narration">
        <Segmented label="Voice" value={lang} onChange={(v) => void saveLang(v)} options={[['EN', 'English'], ['RN', 'Roman Nepali']]} />
      </PrefCard>
      {msg ? <Note tone="error">{msg}</Note> : null}
      <PrefCard title="Board" hint="Background of the lesson board">
        <Segmented label="Board" value={prefs.board} onChange={(v) => setPref('board', v)} options={[['blue', 'Blue'], ['white', 'White']]} />
      </PrefCard>
      <PrefCard inline title="Sound effects" hint="Short sounds when you answer">
        <Switch label="Sound effects" on={prefs.sound} onChange={(v) => setPref('sound', v)} />
      </PrefCard>
      </section>

      <section className={prefGroup}>
      <h2 className={prefHead}>Goals and reminders</h2>
      <PrefCard inline title="Daily study reminder" hint="A gentle nudge to keep your streak">
        <Switch label="Daily study reminder" on={prefs.dailyReminder} onChange={(v) => setPref('dailyReminder', v)} />
      </PrefCard>
      <PrefCard inline title="Streak alerts" hint="Warn me before I lose my streak">
        <Switch label="Streak alerts" on={prefs.streakAlerts} onChange={(v) => setPref('streakAlerts', v)} />
      </PrefCard>
      <PrefCard inline title="Offers and updates" hint="New subjects and discounts">
        <Switch label="Offers and updates" on={prefs.offers} onChange={(v) => setPref('offers', v)} />
      </PrefCard>
      </section>
    </div>
  );
}

// ---- page ---------------------------------------------------------------------

const TITLES: Record<AccountTab, string> = { account: 'Account', premium: 'Premium', history: 'Payment history', invoices: 'All invoices', invoice: 'Invoice', preferences: 'Preferences' };

export default function Account({ tab }: { tab: AccountTab }) {
  useSeo({ title: `${TITLES[tab]} · ${SITE}`, noindex: true });
  // One invoice (632:967) has no sidebar: a centred 720px column.
  if (tab === 'invoice') return <div className="w-full px-4 pb-20"><InvoicePage /></div>;
  return (
    <div className="mx-auto flex w-[min(1192px,100%-32px)] items-start gap-[142px] leading-[normal] pb-20 pt-[35px] max-xl:gap-[64px] max-lg:gap-[40px] max-md:flex-col max-md:gap-[24px] max-sm:gap-[10px] max-sm:pb-12 max-sm:pt-[20px]">
      {/* Phones (Figma 610:3691, 607:1180): one "Settings" title over the tab bar. */}
      <h1 className="m-0 hidden text-[23.5px] font-semibold leading-[normal] text-black max-sm:block dark:text-white">Settings</h1>
      <Sidebar tab={tab} />
      <div className="flex w-full min-w-0 flex-1">
        {tab === 'account' ? <AccountPage /> : tab === 'premium' ? <PremiumPage /> : tab === 'history' ? <HistoryPage /> : tab === 'invoices' ? <InvoicesPage /> : <PreferencesPage />}
      </div>
    </div>
  );
}
