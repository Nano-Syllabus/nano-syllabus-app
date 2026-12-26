// /app/admin: a menu (?tab= in the address) over what the site tells us (Overview, Videos, Students), what needs an
// admin (Review, Payments) and the content. Redrawn 2026-12-22 (user: "things are hard to see"): one title per page,
// 15px text, no tiles as tabs.

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Check,
  ChevronRight,
  ClipboardCheck,
  BookOpen,
  Copy,
  GraduationCap,
  History,
  ImageIcon,
  Inbox,
  Layers,
  Mail,
  PlayCircle,
  RefreshCw,
  UserPlus,
  Users,
  Wallet,
  Wand2,
  X,
} from 'lucide-react';
import { ErrorBox, NotFound } from '../components/bits';
import { ConfirmButton } from '../ui/ConfirmButton';
import { SkeletonRows } from '../ui/Skeleton';
import { StatusBadge, when } from '../components/teach';
import { api, invalidate, prefetch, setCached, useQuery } from '../lib/api';
import { useAuth } from '../lib/auth';
import { SITE, useSeo } from '../lib/seo';
import { BehaviourTab } from './Behaviour';
import { EmailsTab } from './Emails';
import { OverviewTab, VideosTab } from './Stats';
import { StudentsTab } from './Students';
import { StudioTab } from './StudioKeys';
import type { StaffMember, Submission, VersionedCourse } from '../lib/types';

type Tab = 'overview' | 'videos' | 'students' | 'behaviour' | 'emails' | 'review' | 'payments' | 'subjects' | 'versions' | 'all' | 'studio' | 'teachers';
type TabInfo = { id: Tab; label: string; icon: ReactNode; note: string };
const GROUPS: { label: string; tabs: TabInfo[] }[] = [
  { label: 'Insights', tabs: [
    { id: 'overview', label: 'Overview', icon: <BarChart3 size={19} />, note: 'How the site is doing and what to fix first.' },
    { id: 'videos', label: 'Videos', icon: <PlayCircle size={19} />, note: 'How much of each video people watch, and where they stop.' },
    { id: 'students', label: 'Students', icon: <GraduationCap size={19} />, note: 'Who is learning, who went quiet and who never started.' },
    { id: 'behaviour', label: 'Behaviour', icon: <Activity size={19} />, note: 'Who is online, when they study, and whether they stay and come back.' },
  ] },
  { label: 'To do', tabs: [
    { id: 'review', label: 'Review', icon: <ClipboardCheck size={19} />, note: 'New subjects and lessons waiting for your approval.' },
    { id: 'payments', label: 'Payments', icon: <Wallet size={19} />, note: 'Check each QR payment. Approving it opens the course for the student.' },
  ] },
  { label: 'Content', tabs: [
    { id: 'subjects', label: 'Subjects & prices', icon: <BookOpen size={19} />, note: 'Every subject on the site, its price and its learners.' },
    { id: 'versions', label: 'Course versions', icon: <Layers size={19} />, note: 'What is live now, and older versions you can bring back.' },
    { id: 'all', label: 'Update history', icon: <Inbox size={19} />, note: 'Everything the studio has sent to the site.' },
    { id: 'studio', label: 'Studio', icon: <Wand2 size={19} />, note: 'Where lessons are made, and your keys for it.' },
  ] },
  { label: 'People', tabs: [
    { id: 'emails', label: 'Emails', icon: <Mail size={19} />, note: 'Write to the students of a course, or to those who went quiet.' },
    { id: 'teachers', label: 'Team', icon: <Users size={19} />, note: 'Everyone who can open this admin area.' },
  ] },
];
const TABS = GROUPS.flatMap((g) => g.tabs);

type ManualPayment = {
  id: number;
  amountPaisa: number;
  remark: string;
  status: 'pending' | 'approved' | 'rejected';
  note: string;
  createdAt: string;
  reviewedAt?: string | null;
  userName: string;
  userEmail: string;
  courseSlug: string;
  courseTitle: string;
};

type PublishRequest = {
  id: number;
  slug: string;
  title: string;
  code: string;
  listings: { program: string; short: string; semester: number; part: string }[];
  requestedBy: string;
  createdAt: string;
};
type SiteSubject = { slug: string; title: string; tagline: string; pricePaisa: number; published: boolean; lessons: number; learners: number };
type SubjectsData = { requests: PublishRequest[]; subjects: SiteSubject[]; defaultPricePaisa: number };
const SUBJECTS_KEY = 'admin:subjects';
const SUBJECTS_URL = '/api/admin/subjects';

type Msg = { ok: boolean; text: string } | null;

const npr = (paisa: number) => `Rs. ${(paisa / 100).toLocaleString('en-IN')}`;
const initial = (name: string) => (name.trim()[0] || '?').toUpperCase();

function ago(iso: string | null | undefined) {
  if (!iso) return '';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 172800) return 'yesterday';
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} days ago`;
  return new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' });
}

export default function Admin() {
  const { user } = useAuth();
  useSeo({ title: `Admin · ${SITE}`, noindex: true });
  if (user?.role !== 'admin') return <NotFound />;
  return <AdminHome />;
}

function AdminHome() {
  const [params] = useSearchParams();
  const asked = params.get('tab');
  const at = TABS.find((t) => t.id === asked) ?? TABS[0]; // ?tab=stats (the first Stats page) opens the Overview
  const tab = at.id;

  // The numbers in the menu (the same keys the panels use, so nothing loads twice).
  const { data: queue } = useQuery<{ submissions: Submission[] }>(REVIEW_KEY, REVIEW_URL);
  const { data: pays } = useQuery<{ payments: ManualPayment[] }>('admin:payments', '/api/admin/payments');
  const { data: subjects } = useQuery<SubjectsData>(SUBJECTS_KEY, SUBJECTS_URL);
  const review = subjects && queue ? toReview(subjects.requests, queue.submissions).length : null; // subjects, not pushes
  const todo: Partial<Record<Tab, number>> = { review: review ?? 0, payments: pays?.payments.filter((p) => p.status === 'pending').length ?? 0 };

  // On a phone the menu is one row that scrolls: keep the open item in sight.
  const menu = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = menu.current;
    const on = nav?.querySelector<HTMLElement>('[aria-current]');
    if (nav && on) nav.scrollLeft = on.offsetLeft - 16;
  }, [tab]);

  return (
    <main className="mx-auto grid w-full max-w-[1280px] gap-x-10 gap-y-5 px-4 pb-20 pt-6 lg:grid-cols-[212px_minmax(0,1fr)] lg:pt-9">
      <nav ref={menu} aria-label="Admin" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:sticky lg:top-24 lg:mx-0 lg:grid lg:gap-5 lg:self-start lg:overflow-visible lg:p-0">
        {GROUPS.map((g) => (
          <div key={g.label} className="flex flex-none gap-1.5 lg:grid lg:gap-0.5">
            <span className="mb-1 px-3 text-[13px] font-semibold text-text-muted max-lg:hidden">{g.label}</span>
            {g.tabs.map((t) => (
              <Link key={t.id} to={t.id === 'overview' ? '/app/admin' : `/app/admin?tab=${t.id}`} aria-current={tab === t.id ? 'page' : undefined}
                className={'flex items-center gap-2.5 whitespace-nowrap rounded-[12px] px-3 py-2.5 text-[15px] font-medium no-underline transition max-lg:border ' +
                  (tab === t.id ? 'border-brand bg-brand-soft font-semibold text-brand-text' : 'border-border text-text-secondary hover:bg-bg-secondary hover:text-text-primary')}>
                {t.icon}
                <span className="flex-1">{t.label}</span>
                {!!todo[t.id] && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-brand px-1.5 text-[13px] font-semibold text-white" aria-label={`${todo[t.id]} waiting`}>{todo[t.id]}</span>}
              </Link>
            ))}
          </div>
        ))}
      </nav>

      <div className="grid min-w-0 content-start gap-6">
        <header>
          <h1 className="ns-title">{at.label}</h1>
          <p className="mb-0 mt-1.5 text-base text-text-secondary">{at.note}</p>
        </header>
        <div key={tab} className="min-w-0">
          {tab === 'overview' ? <OverviewTab review={review} /> : tab === 'videos' ? <VideosTab /> : tab === 'students' ? <StudentsTab /> : tab === 'behaviour' ? <BehaviourTab /> : tab === 'emails' ? <EmailsTab /> : tab === 'studio' ? <StudioTab /> : tab === 'teachers' ? <Team /> : tab === 'versions' ? <CourseVersions /> : tab === 'payments' ? <Payments /> : tab === 'subjects' ? <Subjects /> : tab === 'review' ? <ReviewQueue /> : <Submissions />}
        </div>
      </div>
    </main>
  );
}

/* ── shared bits ─────────────────────────────────────────────────────── */

function Banner({ msg, onClose }: { msg: Msg; onClose: () => void }) {
  if (!msg) return null;
  return (
    <div
      role="status"
      className={
        'flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm ' +
        (msg.ok ? 'border-green-600/30 bg-green-600/5 text-green-800 dark:text-green-300' : 'border-red-600/30 bg-red-600/5 text-destructive')
      }
    >
      {msg.ok ? <Check size={16} className="mt-0.5 flex-none" /> : <X size={16} className="mt-0.5 flex-none" />}
      <span className="flex-1">{msg.text}</span>
      <button onClick={onClose} aria-label="Dismiss" className="rounded p-0.5 opacity-60 hover:opacity-100">
        <X size={14} />
      </button>
    </div>
  );
}

function Empty({ icon, title, text }: { icon: ReactNode; title: string; text?: string }) {
  return (
    <div className="grid justify-items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-bg-secondary text-text-secondary">{icon}</span>
      <b className="text-base font-semibold">{title}</b>
      {text && <p className="m-0 max-w-sm text-sm text-text-secondary">{text}</p>}
    </div>
  );
}

function Skeleton({ rows = 3 }: { rows?: number }) {
  return <div aria-busy className="grid gap-3"><SkeletonRows n={rows} className="h-20 rounded-2xl" /></div>;
}

function Avatar({ name, tone = 'blue' }: { name: string; tone?: 'blue' | 'lime' | 'grey' }) {
  const cls =
    tone === 'lime'
      ? 'bg-[#dcfa72] text-text-primary'
      : tone === 'grey'
        ? 'bg-bg-secondary text-text-secondary'
        : 'bg-blue-600/10 text-blue-700 dark:text-blue-300';
  return <span className={'grid h-10 w-10 flex-none place-items-center rounded-full text-sm font-semibold ' + cls}>{initial(name)}</span>;
}

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string; n?: number }[]; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="flex min-w-0 max-w-full gap-1 overflow-x-auto rounded-xl bg-bg-secondary p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={
            'whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ' +
            (value === o.id ? 'bg-card text-text-primary shadow-sm' : 'text-text-secondary hover:text-text-primary')
          }
        >
          {o.label}
          {o.n !== undefined && <span className="ml-1 text-text-secondary">{o.n}</span>}
        </button>
      ))}
    </div>
  );
}

const btn = 'inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold no-underline transition disabled:opacity-60';
const btnPrimary = btn + ' bg-blue-600 text-white hover:bg-blue-700';
const btnOutline = btn + ' border border-border bg-bg-primary text-text-primary hover:border-border-strong';
const btnGhost = btn + ' text-text-secondary hover:bg-bg-secondary hover:text-text-primary';

/* ── pushes ──────────────────────────────────────────────────────────── */

const DOT: Record<string, string> = {
  building: 'bg-text-muted animate-pulse',
  review: 'bg-blue-600',
  approved: 'bg-green-600 dark:bg-green-400',
  failed: 'bg-red-600 dark:bg-red-400',
  rejected: 'bg-red-600 dark:bg-red-400',
  superseded: 'bg-border',
};

/** Every push the studio sent, the newest first (Update history). */
function Submissions() {
  const { data, error } = useQuery<{ submissions: Submission[] }>('admin:subs:', '/api/admin/submissions?status=');
  if (error) return <ErrorBox message={error.message} retry={() => location.reload()} />;
  if (!data) return <Skeleton />;
  if (!data.submissions.length) return <Empty icon={<Inbox size={22} />} title="No pushes yet" />;
  return (
    <div className="grid gap-2">
      {data.submissions.map((s) => (
        <Link
          key={s.id}
          to={`/app/admin/preview/${s.id}`}
          className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-3 text-text-primary no-underline transition hover:-translate-y-0.5 hover:border-border-strong hover:shadow-md sm:p-4"
        >
          <span className="relative">
            <Avatar name={s.teacher.title || s.teacher.slug} tone="grey" />
            <span className={'absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-card ' + (DOT[s.status] ?? 'bg-border')} />
          </span>
          <span className="grid min-w-0 flex-1 gap-0.5">
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <b className="text-base font-semibold min-w-0 truncate">
                <span className="font-mono text-sm font-normal text-text-secondary">#{s.id}</span> {s.courseTitle || s.courseSlug}
              </b>
              <StatusBadge status={s.status} />
            </span>
            <span className="truncate text-xs text-text-secondary" title={when(s.createdAt)}>
              {s.teacher.title} · {ago(s.createdAt)} · {s.lessons} lessons
              {s.report?.warnings?.length ? <span className="text-warning"> · {s.report.warnings.length} warning{s.report.warnings.length === 1 ? '' : 's'}</span> : null}
              {s.via === 'mcp' ? ' · via MCP' : s.via === 'rebuild' ? ' · rebuild' : ''}
            </span>
            {s.note && <span className="truncate text-sm italic text-text-secondary">“{s.note}”</span>}
          </span>
          <span className="hidden items-center gap-1 text-sm font-semibold text-blue-600 sm:flex dark:text-blue-400">
            Open
          </span>
          <ChevronRight size={18} className="flex-none text-text-secondary transition group-hover:translate-x-0.5" />
        </Link>
      ))}
    </div>
  );
}

/* ── subjects: publish requests and prices ───────────────────────────── */

const inputCls =
  'h-11 w-full rounded-lg border border-border bg-bg-primary px-3 text-text-primary outline-none placeholder:text-text-secondary focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20';

async function reloadSubjects() {
  const next = await api<SubjectsData>(SUBJECTS_URL);
  setCached(SUBJECTS_KEY, () => next);
  invalidate('courses', 'course:', 'programs', 'home');
}

/** One subject waiting for an admin: its publish request, its new lessons, or both. */
type SubjectToReview = { slug: string; title: string; request?: PublishRequest; pushes: Submission[] };

/** The review queue by subject (user, 2026-12-23: review a subject, not topics). The longest waiting comes last, as before. */
function toReview(requests: PublishRequest[], pushes: Submission[]): SubjectToReview[] {
  const by = new Map<string, SubjectToReview>();
  for (const q of requests) by.set(q.slug, { slug: q.slug, title: q.title, request: q, pushes: [] });
  for (const p of pushes) {
    const at = by.get(p.courseSlug);
    if (at) at.pushes.push(p);
    else by.set(p.courseSlug, { slug: p.courseSlug, title: p.courseTitle || p.courseSlug, pushes: [p] });
  }
  return [...by.values()];
}

const REVIEW_KEY = 'admin:subs:review';
const REVIEW_URL = '/api/admin/submissions?status=review';

async function reloadReview() {
  const [subjects, queue] = await Promise.all([api<SubjectsData>(SUBJECTS_URL), api<{ submissions: Submission[] }>(REVIEW_URL)]);
  invalidate('admin:versions', 'teach:preview:', 'courses', 'course:', 'programs', 'home');
  setCached(SUBJECTS_KEY, () => subjects);
  setCached(REVIEW_KEY, () => queue);
}

function ReviewQueue() {
  const { data, error } = useQuery<SubjectsData>(SUBJECTS_KEY, SUBJECTS_URL);
  const { data: queue, error: queueError } = useQuery<{ submissions: Submission[] }>(REVIEW_KEY, REVIEW_URL);
  const [msg, setMsg] = useState<Msg>(null);
  const failed = error ?? queueError;
  if (failed) return <ErrorBox message={failed.message} retry={() => location.reload()} />;
  if (!data || !queue) return <Skeleton />;
  const list = toReview(data.requests, queue.submissions);
  return (
    <div className="grid gap-3">
      <Banner msg={msg} onClose={() => setMsg(null)} />
      {list.length ? (
        <p className="m-0 text-sm text-text-secondary">One decision for each subject. Approving it puts all its waiting lessons on the website.</p>
      ) : (
        <Empty icon={<Check size={22} />} title="Nothing waiting for review" text="Subjects sent from the studio wait here for you." />
      )}
      {list.map((x) => (
        <SubjectCard key={x.slug} x={x} now={data.subjects.find((s) => s.slug === x.slug)} defaultPaisa={data.defaultPricePaisa} onDone={setMsg} />
      ))}
    </div>
  );
}

function SubjectCard({ x, now, defaultPaisa, onDone }: { x: SubjectToReview; now?: SiteSubject; defaultPaisa: number; onDone: (m: Msg) => void }) {
  const { request: q, pushes } = x;
  const [busy, setBusy] = useState(false);
  const onSite = now?.lessons ?? 0;

  // The request goes first: a new subject's lessons take the price it carries. Then its pushes, the oldest first, so
  // the newest wins. If one fails, the rest stays on the card and can be decided again.
  const decide = async (approve: boolean, body: object) => {
    const word = approve ? 'approve' : 'reject';
    onDone(null);
    setBusy(true);
    try {
      if (q) await api(`/api/admin/publish-requests/${q.id}/${word}`, { method: 'POST', body });
      const note = approve ? {} : body;
      for (const p of [...pushes].sort((a, b) => a.id - b.id)) await api(`/api/admin/submissions/${p.id}/${word}`, { method: 'POST', body: note });
      const soon = q && !pushes.length && !onSite;
      onDone({ ok: true, text: approve ? `${x.title} is approved${soon ? ': it shows as “Coming soon” until its first lessons are approved' : now && !now.published && !q ? ', but the subject is still hidden on the site' : ' and live'}.` : `${x.title} was rejected. The studio shows your note.` });
    } catch (e) {
      onDone({ ok: false, text: `${x.title}: ${(e as Error).message} What is still waiting stays in this list.` });
    } finally {
      setBusy(false);
      await reloadReview().catch(() => {});
    }
  };
  const reject = async () => {
    const note = (prompt(`Why are you rejecting ${x.title}? The studio shows this.`) || '').trim();
    if (note) await decide(false, { note });
  };

  const where = q?.listings.map((l) => `${l.short || l.program} · ${l.part || `Semester ${l.semester}`}`).join(', ');
  const by = q?.requestedBy || pushes[0]?.teacher.title;
  const at = [q?.createdAt, ...pushes.map((p) => p.createdAt)].filter((t): t is string => !!t).sort().pop();
  const sent = pushes.length === 1 ? (pushes[0].lessons ? `${pushes[0].lessons} ${pushes[0].lessons === 1 ? 'lesson' : 'lessons'} to review` : 'only the syllabus changed') : pushes.length ? `${pushes.length} updates to review` : 'no lessons to review';
  // What the sender wrote, without the topic numbers the studio puts in front.
  const notes = pushes.map((p) => p.note.replace(/^Topics [\d.,\s]+(:\s*|(?=\())/, '').replace(/^\(?all steps done, with audio\)?\.?$/, '')).filter(Boolean);
  return (
    <section className="grid gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="grid min-w-0 flex-1 basis-60 gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <b className="text-base font-semibold">{x.title}</b>
            {q?.code && <span className="font-mono text-xs text-text-secondary">{q.code}</span>}
            <span className={'rounded-full px-2 py-0.5 text-xs font-semibold ' + (q ? 'bg-amber-500/10 text-warning' : 'bg-blue-600/10 text-blue-600 dark:text-blue-400')}>{q ? 'Wants to go live' : onSite ? 'Update' : 'New lessons'}</span>
          </span>
          <span className="text-sm text-text-secondary">
            {sent} · {onSite ? `${onSite} on the site now` : 'none on the site yet'}
          </span>
          <span className="text-xs text-text-secondary" title={when(at)}>
            {[where, by, ago(at)].filter(Boolean).join(' · ')}
          </span>
          {notes.map((n) => <span key={n} className="text-sm">{n}</span>)}
        </div>
        {pushes.map((p, i) => p.lessons > 0 && (
          <Link key={p.id} className={btnOutline} to={`/app/admin/preview/${p.id}`}>
            <PlayCircle size={15} /> {pushes.length > 1 ? `Watch update ${pushes.length - i}` : 'Watch lessons'}
          </Link>
        ))}
      </div>
      {q ? (
        <SubjectForm
          pricePaisa={now?.pricePaisa || defaultPaisa}
          tagline={now?.tagline ?? ''}
          wasFree={now?.pricePaisa === 0 && now.learners > 0}
          submit="Approve and publish"
          onSubmit={(v) => decide(true, v)}
          cancel="Reject"
          onCancel={reject}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          <ConfirmButton className={btnPrimary} disabled={busy} ask="Yes, publish for every student" onConfirm={() => void decide(true, {})}>
            <Check size={15} /> Approve and publish
          </ConfirmButton>
          <button className={btnOutline} disabled={busy} onClick={() => void reject()}>
            Reject
          </button>
        </div>
      )}
    </section>
  );
}

/** Paid or free, the price in rupees and the short line shown on the subject's page. */
function SubjectForm(p: {
  pricePaisa: number;
  tagline: string;
  wasFree: boolean;
  submit: string;
  onSubmit: (v: { pricePaisa: number; tagline: string }) => Promise<void>;
  cancel: string;
  onCancel: () => void | Promise<void>;
}) {
  const id = useId();
  const [paid, setPaid] = useState<'paid' | 'free'>(p.pricePaisa > 0 ? 'paid' : 'free');
  const [rupees, setRupees] = useState(String(p.pricePaisa > 0 ? p.pricePaisa / 100 : 800));
  const [tagline, setTagline] = useState(p.tagline);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (fn: () => void | Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => p.onSubmit({ pricePaisa: paid === 'free' ? 0 : Math.round(Number(rupees) * 100), tagline: tagline.trim() }));
      }}
    >
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1">
          <span className="text-sm font-medium">Payment</span>
          <Segmented
            value={paid}
            onChange={setPaid}
            options={[
              { id: 'paid', label: 'Paid' },
              { id: 'free', label: 'Free' },
            ]}
          />
        </div>
        {paid === 'paid' && (
          <label className="grid w-36 gap-1 text-sm font-medium" htmlFor={id + 'p'}>
            Price (Rs)
            <input id={id + 'p'} className={inputCls} type="number" inputMode="numeric" min={10} max={100000} step={1} required value={rupees} onChange={(e) => setRupees(e.target.value)} />
          </label>
        )}
        <label className="grid min-w-[220px] flex-1 gap-1 text-sm font-medium" htmlFor={id + 't'}>
          Short line on its page
          <input id={id + 't'} className={inputCls} maxLength={200} placeholder="Leave empty to keep the studio's" value={tagline} onChange={(e) => setTagline(e.target.value)} />
        </label>
      </div>
      {p.wasFree && paid === 'paid' && <p className="m-0 text-sm text-text-secondary">It is free now. Learners already in its lessons keep their access; everyone else pays.</p>}
      {error && (
        <p role="alert" className="m-0 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button className={btnPrimary} disabled={busy}>
          <Check size={15} /> {p.submit}
        </button>
        <button type="button" className={btnOutline} disabled={busy} onClick={() => void run(p.onCancel)}>
          {p.cancel}
        </button>
      </div>
    </form>
  );
}

/** Every course on the site with its price. The site keeps these: a push from the studio never changes them. */
function Subjects() {
  const { data, error } = useQuery<SubjectsData>(SUBJECTS_KEY, SUBJECTS_URL);
  const [open, setOpen] = useState('');
  const [msg, setMsg] = useState<Msg>(null);
  if (error) return <ErrorBox message={error.message} retry={() => location.reload()} />;
  if (!data) return <Skeleton />;
  if (!data.subjects.length) return <Empty icon={<BookOpen size={22} />} title="No subjects yet" text="A subject appears here once its first lessons are approved." />;
  return (
    <div className="grid gap-3">
      <p className="m-0 text-sm text-text-secondary">New subjects start at {npr(data.defaultPricePaisa)}. A price you set here stays, whatever the studio pushes.</p>
      <Banner msg={msg} onClose={() => setMsg(null)} />
      {data.subjects.map((s) => (
        <section key={s.slug} className="grid gap-4 rounded-2xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="grid min-w-0 flex-1 gap-0.5">
              <b className="text-base font-semibold truncate">{s.title}</b>
              <span className="text-xs text-text-secondary">
                {s.lessons} {s.lessons === 1 ? 'lesson' : 'lessons'} · {s.learners} {s.learners === 1 ? 'learner' : 'learners'}
                {s.published ? '' : ' · hidden on the site'}
              </span>
            </span>
            <b className={'font-clash text-lg font-semibold ' + (s.pricePaisa ? '' : 'text-green-700 dark:text-green-400')}>{s.pricePaisa ? npr(s.pricePaisa) : 'Free'}</b>
            <button className={btnOutline} aria-expanded={open === s.slug} onClick={() => setOpen(open === s.slug ? '' : s.slug)}>
              Edit
            </button>
          </div>
          {open === s.slug && (
            <SubjectForm
              pricePaisa={s.pricePaisa}
              tagline={s.tagline}
              wasFree={s.pricePaisa === 0}
              submit="Save"
              cancel="Cancel"
              onCancel={() => setOpen('')}
              onSubmit={async (v) => {
                await api(`/api/admin/subjects/${encodeURIComponent(s.slug)}`, { method: 'PUT', body: v });
                setMsg({ ok: true, text: `${s.title} is ${v.pricePaisa ? npr(v.pricePaisa) : 'free'} now.` });
                await reloadSubjects();
                setOpen('');
              }}
            />
          )}
        </section>
      ))}
    </div>
  );
}

/* ── course versions ─────────────────────────────────────────────────── */

// Every approved push is a numbered version. Restore puts an older one back
// at once (it was approved already); Rebuild runs the live source through
// today's toolkit and sends the result to the review queue.
function CourseVersions() {
  const key = 'admin:versions';
  const { data, error } = useQuery<{ courses: VersionedCourse[]; toolkit: string }>(key, '/api/admin/course-versions');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<Msg>(null);
  if (error) return <ErrorBox message={error.message} retry={() => location.reload()} />;
  if (!data) return <Skeleton rows={2} />;
  if (!data.courses.length) return <Empty icon={<Layers size={22} />} title="No versions yet" text="A course gets version 1 when its first push is approved." />;

  const run = async (id: string, url: string, done: string) => {
    setBusy(id);
    setMsg(null);
    try {
      await api(url, { method: 'POST', body: {} });
      // This page stays mounted, so it fetches its own list: invalidating its
      // key would leave it on the skeleton.
      const next = await api<{ courses: VersionedCourse[]; toolkit: string }>('/api/admin/course-versions');
      setCached(key, () => next);
      setMsg({ ok: true, text: done });
      invalidate('admin:subs:', 'courses', 'home');
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="grid gap-3">
      <Banner msg={msg} onClose={() => setMsg(null)} />
      {data.courses.map((c) => {
        const live = c.versions.find((v) => v.live);
        const behind = !!live && !!data.toolkit && live.toolkit !== data.toolkit;
        return (
          <section key={c.slug} className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-start gap-3">
              <span className="grid min-w-0 flex-1 gap-1">
                <b className="text-base font-semibold">{c.title}</b>
                <span className="flex flex-wrap items-center gap-2 text-xs">
                  {live ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-green-600/10 px-2 py-0.5 font-semibold text-green-700 dark:text-green-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-current" /> v{live.version} live
                    </span>
                  ) : (
                    <span className="rounded-full bg-bg-secondary px-2 py-0.5 font-semibold text-text-secondary">Not live</span>
                  )}
                  {behind ? (
                    <span className="rounded-full bg-amber-500/10 px-2 py-0.5 font-semibold text-warning">Newer toolkit available</span>
                  ) : live ? (
                    <span className="text-text-secondary">Built with the current toolkit</span>
                  ) : null}
                </span>
              </span>
              {c.waiting > 0 ? (
                <Link className={btnPrimary} to={`/app/admin/preview/${c.waiting}`}>
                  Push #{c.waiting} is waiting <ChevronRight size={15} />
                </Link>
              ) : (
                <button
                  className={behind ? btnPrimary : btnOutline}
                  disabled={!!busy}
                  onClick={() =>
                    void run(
                      `rebuild:${c.slug}`,
                      `/api/admin/course-versions/${encodeURIComponent(c.slug)}/rebuild`,
                      `${c.title}: rebuilding. It appears in the review queue in a minute or two; students see nothing new until you approve it.`,
                    )
                  }
                >
                  <RefreshCw size={15} className={busy === `rebuild:${c.slug}` ? 'animate-spin' : ''} /> Rebuild with latest toolkit
                </button>
              )}
            </div>
            <ol className="m-0 grid list-none gap-0 p-0">
              {c.versions.map((v, i) => (
                <li key={v.version} className="relative grid grid-cols-[28px_minmax(0,1fr)] gap-3 pb-3 last:pb-0">
                  {i < c.versions.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[13px] top-7 w-px bg-border" />}
                  <span
                    className={
                      'relative grid h-7 w-7 place-items-center rounded-full font-mono text-[11px] font-semibold ' +
                      (v.live ? 'bg-green-600 text-white dark:bg-green-500' : 'border border-border bg-bg-primary text-text-secondary')
                    }
                  >
                    v{v.version}
                  </span>
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="grid min-w-[180px] flex-1">
                      <span className="text-sm">
                        <b>Version {v.version}</b>
                        {v.live && <span className="text-green-700 dark:text-green-400"> · live</span>}
                      </span>
                      <span className="text-xs text-text-secondary" title={when(v.publishedAt)}>
                        {ago(v.publishedAt)}
                        {v.publishedBy ? ` · ${v.publishedBy}` : ''} · {v.lessons} {v.lessons === 1 ? 'lesson' : 'lessons'}
                        {v.via === 'rebuild' ? ' · rebuild' : ''}
                      </span>
                      {v.note && <span className="text-sm italic text-text-secondary">“{v.note}”</span>}
                    </span>
                    <Link className={btnGhost} to={`/app/admin/preview/${v.submissionId}`}>
                      Preview
                    </Link>
                    {!v.live && (
                      <ConfirmButton
                        className={btnOutline}
                        disabled={!!busy}
                        ask={`Yes, put version ${v.version} live`}
                        onConfirm={() => void run(`restore:${c.slug}:${v.version}`, `/api/admin/course-versions/${encodeURIComponent(c.slug)}/${v.version}/restore`, `${c.title}: version ${v.version} is live.`)}
                      >
                        <History size={15} /> Make live
                      </ConfirmButton>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

/* ── team ────────────────────────────────────────────────────────────── */

function Team() {
  const { user } = useAuth();
  const { data, error } = useQuery<{ staff: StaffMember[] }>('admin:staff', '/api/admin/staff');
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<Msg>(null);
  const words = { student: 'a student', teacher: 'a teacher', admin: 'an admin' } as const;
  const setRole = async (e: string, r: 'student' | 'teacher' | 'admin') => {
    setMsg(null);
    try {
      const res = await api<{ user: { name: string; email: string } }>('/api/admin/staff', { method: 'POST', body: { email: e, role: r } });
      setMsg({ ok: true, text: `${res.user.name} <${res.user.email}> is now ${words[r]}.` });
      setEmail('');
      invalidate('admin:staff');
      await prefetch('admin:staff', '/api/admin/staff');
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
  };
  const staff = useMemo(() => [...(data?.staff ?? [])].sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === 'admin' ? -1 : 1)), [data]);

  return (
    <div className="grid gap-4">
      <form
        className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!confirm(`Make ${email.trim()} an admin? Admins can publish courses and make other admins.`)) return;
          void setRole(email.trim(), 'admin');
        }}
      >
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400">
            <UserPlus size={18} />
          </span>
          <span className="grid">
            <b className="text-base font-semibold">Add an admin</b>
            <span className="text-sm text-text-secondary">They sign up on the site first (email or Google), then you add the email they used.</span>
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            className="h-11 min-w-[200px] flex-1 rounded-lg border border-border bg-bg-primary px-3 text-text-primary outline-none placeholder:text-text-secondary focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            type="email"
            required
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-label="Email"
          />
          <button className={btnPrimary + ' h-11 px-4'}>Add</button>
        </div>
        <p className="m-0 text-xs text-text-secondary">
          Admins make lessons in the studio, review courses and payments, and can add other admins.
        </p>
      </form>
      <Banner msg={msg} onClose={() => setMsg(null)} />
      {error && <ErrorBox message={error.message} retry={() => location.reload()} />}
      {!data ? (
        <Skeleton rows={2} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {staff.map((m) => {
            const me = m.email.toLowerCase() === user?.email.toLowerCase();
            return (
              <div key={m.id} className="grid gap-3 rounded-2xl border border-border bg-card p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={m.name || m.email} tone={m.role === 'admin' ? 'lime' : 'blue'} />
                  <span className="grid min-w-0 flex-1">
                    <b className="truncate capitalize">
                      {m.name}
                      {me && <span className="ml-1.5 text-xs font-medium normal-case text-text-secondary">(you)</span>}
                    </b>
                    <span className="truncate text-xs text-text-secondary">{m.email}</span>
                  </span>
                  {me ? (
                    <span className="rounded-full bg-bg-secondary px-2 py-0.5 text-xs font-semibold capitalize text-text-secondary">{m.role}</span>
                  ) : (
                    <select
                      className="h-9 rounded-lg border border-border bg-bg-primary px-2 text-sm font-medium text-text-primary"
                      value={m.role}
                      aria-label={`Role of ${m.name}`}
                      onChange={(e) => {
                        const r = e.target.value as 'student' | 'teacher' | 'admin';
                        if (confirm(`Make ${m.name} ${words[r]}?`)) void setRole(m.email, r);
                      }}
                    >
                      {m.role === 'teacher' && <option value="teacher">Teacher</option>}
                      <option value="admin">Admin</option>
                      <option value="student">Remove</option>
                    </select>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <MiniStat n={m.courses} label="courses" />
                  <MiniStat n={m.submissions} label="pushes" />
                  <div className="grid rounded-xl bg-bg-secondary px-2 py-2">
                    <span className="truncate text-sm font-semibold" title={m.lastPush ? when(m.lastPush) : ''}>
                      {m.lastPush ? ago(m.lastPush) : '—'}
                    </span>
                    <span className="text-[11px] text-text-secondary">last push</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function MiniStat({ n, label }: { n: number; label: string }) {
  return (
    <div className="grid rounded-xl bg-bg-secondary px-2 py-2">
      <span className="font-clash text-lg font-semibold leading-tight">{n}</span>
      <span className="text-[11px] text-text-secondary">{label}</span>
    </div>
  );
}

/* ── payments ────────────────────────────────────────────────────────── */

type PayFilter = 'pending' | 'approved' | 'rejected' | 'all';
const PAY_TONE: Record<ManualPayment['status'], string> = {
  pending: 'bg-amber-500/10 text-warning',
  approved: 'bg-green-600/10 text-green-700 dark:text-green-400',
  rejected: 'bg-red-600/10 text-destructive',
};
const PAY_WORD: Record<ManualPayment['status'], string> = { pending: 'To check', approved: 'Approved', rejected: 'Rejected' };

// QR payments: each learner's screenshot, checked against the bank app, then
// approved (enrolls them) or rejected with a reason they will see.
function Payments() {
  const { data, error } = useQuery<{ payments: ManualPayment[] }>('admin:payments', '/api/admin/payments');
  const [filter, setFilter] = useState<PayFilter | null>(null);
  const [shot, setShot] = useState<ManualPayment | null>(null);
  const [busy, setBusy] = useState(0);
  const [msg, setMsg] = useState<Msg>(null);
  const [copied, setCopied] = useState(0);

  const review = async (p: ManualPayment, approve: boolean, note = '') => {
    setBusy(p.id);
    setMsg(null);
    try {
      await api(`/api/admin/payments/${p.id}/${approve ? 'approve' : 'reject'}`, { method: 'POST', body: { note } });
      setMsg({ ok: true, text: `${p.userName}: ${approve ? 'approved, the course is open for them' : 'rejected'}.` });
      setShot(null);
      invalidate('admin:payments');
      await prefetch('admin:payments', '/api/admin/payments');
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(0);
    }
  };

  if (error) return <ErrorBox message={error.message} retry={() => location.reload()} />;
  if (!data) return <Skeleton />;
  const all = data.payments;
  const n = (s: PayFilter) => (s === 'all' ? all.length : all.filter((p) => p.status === s).length);
  // Open on "To check" when something is waiting, else on everything.
  const f: PayFilter = filter ?? (n('pending') ? 'pending' : 'all');
  const shown = f === 'all' ? all : all.filter((p) => p.status === f);
  const total = all.filter((p) => p.status === 'approved').reduce((a, p) => a + p.amountPaisa, 0);

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={f}
          onChange={setFilter}
          options={[
            { id: 'pending', label: 'To check', n: n('pending') },
            { id: 'approved', label: 'Approved', n: n('approved') },
            { id: 'rejected', label: 'Rejected', n: n('rejected') },
            { id: 'all', label: 'All', n: n('all') },
          ]}
        />
        {total > 0 && (
          <span className="text-sm text-text-secondary">
            Approved so far <b className="font-clash text-base text-text-primary">{npr(total)}</b>
          </span>
        )}
      </div>
      <Banner msg={msg} onClose={() => setMsg(null)} />
      {!shown.length ? (
        <Empty
          icon={<Wallet size={22} />}
          title={f === 'pending' ? 'No payments to check' : 'No payments here'}
          text={f === 'pending' ? 'When a learner pays by QR and uploads the screenshot, it waits here.' : undefined}
        />
      ) : (
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
          {shown.map((p) => (
            <div key={p.id} className={'grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center ' + (p.status === 'pending' ? 'border-amber-500/40' : 'border-border')}>
              <div className="flex min-w-0 items-start gap-3">
                <button
                  type="button"
                  onClick={() => setShot(p)}
                  className="group relative grid h-16 w-16 flex-none place-items-center overflow-hidden rounded-xl border border-border bg-bg-secondary text-text-secondary"
                  aria-label={`Open the screenshot from ${p.userName}`}
                  title="Open screenshot"
                >
                  <img
                    src={`/api/admin/payments/${p.id}/screenshot`}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover transition group-hover:scale-105"
                    onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')}
                  />
                  <ImageIcon size={18} className="absolute opacity-0 drop-shadow transition group-hover:opacity-100" />
                </button>
                <div className="grid min-w-0 flex-1 gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <b className="font-clash text-xl font-semibold leading-none">{npr(p.amountPaisa)}</b>
                    <span className={'rounded-full px-2 py-0.5 text-xs font-semibold ' + PAY_TONE[p.status]}>{PAY_WORD[p.status]}</span>
                  </div>
                  <span className="text-sm">
                    <b className="capitalize">{p.userName}</b> <span className="text-text-secondary">· {p.courseTitle || p.courseSlug}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-secondary">
                    <span className="truncate">{p.userEmail}</span>
                    <span title={when(p.createdAt)}>· {ago(p.createdAt)}</span>
                    <button
                      type="button"
                      title="Copy the remark to search in the bank app"
                      onClick={() =>
                        void navigator.clipboard?.writeText(p.remark).then(() => {
                          setCopied(p.id);
                          setTimeout(() => setCopied(0), 1200);
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-border bg-bg-primary px-1.5 py-0.5 font-mono text-[11px] text-text-primary hover:border-border-strong"
                    >
                      {copied === p.id ? <Check size={11} /> : <Copy size={11} />} {p.remark}
                    </button>
                  </span>
                  {p.note && <span className="text-sm italic text-text-secondary">“{p.note}”</span>}
                </div>
              </div>
              {p.status === 'pending' && (
                <PayDecision p={p} busy={busy === p.id} onReview={(ok, note) => void review(p, ok, note)} />
              )}
            </div>
          ))}
        </div>
      )}
      {shot && <ShotViewer p={shot} busy={busy === shot.id} onClose={() => setShot(null)} onReview={(ok, note) => void review(shot, ok, note)} />}
    </div>
  );
}

/** Approve or reject a payment, asked in place: the same in the list and beside the screenshot. */
function PayDecision({ p, busy, onReview }: { p: ManualPayment; busy: boolean; onReview: (approve: boolean, note?: string) => void }) {
  const [note, setNote] = useState<string | null>(null);
  if (note !== null) {
    return (
      <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); if (note.trim()) onReview(false, note.trim()); }}>
        <label className="grid gap-1 text-sm">
          Why? {p.userName} will see this.
          <input autoFocus value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className="h-10 min-w-0 rounded-xl border border-border bg-bg-primary px-3 text-sm text-text-primary" />
        </label>
        <div className="flex gap-2">
          <button className={btnPrimary + ' flex-1'} disabled={busy || !note.trim()}>Reject</button>
          <button type="button" className={btnOutline + ' flex-1'} disabled={busy} onClick={() => setNote(null)}>Cancel</button>
        </div>
      </form>
    );
  }
  return (
    <div className="flex gap-2 sm:flex-col">
      <ConfirmButton className={btnPrimary + ' flex-1'} disabled={busy} ask={`Yes, approve ${npr(p.amountPaisa)}`} onConfirm={() => onReview(true)}>
        <Check size={15} /> Approve
      </ConfirmButton>
      <button type="button" className={btnOutline + ' flex-1'} disabled={busy} onClick={() => setNote('')}>Reject</button>
    </div>
  );
}

/** The payment screenshot full size, with the details to compare and the decision beside it. */
function ShotViewer({ p, busy, onClose, onReview }: { p: ManualPayment; busy: boolean; onClose: () => void; onReview: (approve: boolean, note?: string) => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={`Payment from ${p.userName}`} className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={onClose}>
      <div className="grid max-h-full w-full max-w-3xl gap-3 overflow-auto rounded-2xl bg-card p-4 text-text-primary sm:grid-cols-[minmax(0,1fr)_240px]" onClick={(e) => e.stopPropagation()}>
        <a href={`/api/admin/payments/${p.id}/screenshot`} target="_blank" rel="noreferrer" className="block min-w-0">
          <img src={`/api/admin/payments/${p.id}/screenshot`} alt={`Payment screenshot from ${p.userName}`} className="max-h-[calc(70vh/var(--z,1))] w-full rounded-xl border border-border bg-bg-secondary object-contain" />
        </a>
        <div className="grid content-start gap-3">
          <div className="flex items-start justify-between gap-2">
            <b className="font-clash text-2xl font-semibold">{npr(p.amountPaisa)}</b>
            <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-text-secondary hover:bg-bg-secondary">
              <X size={18} />
            </button>
          </div>
          <dl className="m-0 grid gap-2 text-sm">
            {[
              ['From', p.userName],
              ['Email', p.userEmail],
              ['Course', p.courseTitle || p.courseSlug],
              ['Remark', p.remark],
              ['Sent', when(p.createdAt)],
            ].map(([k, v]) => (
              <div key={k} className="grid">
                <dt className="type-student-eyebrow text-[10px] text-text-secondary">{k}</dt>
                <dd className={'m-0 break-words ' + (k === 'Remark' ? 'font-mono font-semibold' : '')}>{v}</dd>
              </div>
            ))}
          </dl>
          {p.status === 'pending' ? (
            <PayDecision p={p} busy={busy} onReview={onReview} />
          ) : (
            <span className={'w-fit rounded-full px-2 py-0.5 text-xs font-semibold ' + PAY_TONE[p.status]}>{PAY_WORD[p.status]}</span>
          )}
        </div>
      </div>
    </div>
  );
}
