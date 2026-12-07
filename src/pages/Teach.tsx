// /app/teach: a teacher's home. A hero with live counts, a 3-step setup
// (key → runner → studio) that ticks itself off, the teacher keys, their
// courses as tiles, and every push as a filterable timeline with its check
// report and the reviewer's note.

import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  KeyRound,
  Laptop,
  MonitorPlay,
  Plus,
  Rocket,
  Sparkles,
  Terminal,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { ErrorBox } from '../components/bits';
import { ProblemList, StatusBadge, useHashScroll, when } from '../components/teach';
import { api, setCached, useQuery } from '../lib/api';
import { useAuth } from '../lib/auth';
import { SITE, useSeo } from '../lib/seo';
import type { ApiToken, Submission, SubmissionStatus, TeachMe, TeacherCourse } from '../lib/types';

const STUDIO = 'https://studio.nanosyllabus.com';
const RUNNER_CMDS = [
  'git clone git@github.com:Nano-Syllabus/nano-syllabus-toolkit.git',
  'cd nano-syllabus-toolkit',
  'npm run setup',
  'npm run login -- nst_…',
  'npm run runner',
];

/** "3 min ago", "yesterday", else the date. */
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

export default function Teach() {
  const { user, ready } = useAuth();
  useSeo({ title: `Teacher tools · ${SITE}`, noindex: true });
  const teacher = user?.role === 'teacher' || user?.role === 'admin';
  if (!teacher && !ready)
    return (
      <main className="mx-auto w-full max-w-[1080px] px-4 py-8">
        <div className="h-[220px] animate-pulse rounded-3xl bg-border" />
      </main>
    );
  if (!teacher) {
    return (
      <main className="mx-auto w-full max-w-[720px] px-4 py-10">
        <div className="relative overflow-hidden rounded-3xl border border-border bg-card p-6 sm:p-8">
          <Glow />
          <div className="relative grid gap-4">
            <span className="type-student-eyebrow text-text-muted">Teach on Nano Syllabus</span>
            <h1 className="m-0 font-clash text-3xl font-semibold tracking-tight">Teacher tools</h1>
            <p className="m-0 text-text-secondary">
              Your account is a student account. Teachers make courses with Claude Code and publish them here after a review.
            </p>
            <p className="m-0 text-sm text-text-muted">
              To become a teacher, send the email you signed in with (<b className="text-text-primary">{user?.email}</b>) to the Nano
              Syllabus team. Once an admin gives your account the Teacher role, this page shows your keys and pushes.
            </p>
          </div>
        </div>
      </main>
    );
  }
  return <TeacherHome />;
}

/** Soft blue/lime blobs behind a hero card (landing colours). */
function Glow() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="absolute -right-24 -top-28 h-72 w-72 rounded-full bg-[#3049ed] opacity-[0.16] blur-3xl dark:opacity-30" />
      <div className="absolute -bottom-32 right-40 h-64 w-64 rounded-full bg-[#dcfa72] opacity-40 blur-3xl dark:opacity-[0.12]" />
      <div className="bg-dotgrid absolute inset-0 opacity-50 [mask-image:linear-gradient(to_left,black,transparent_70%)]" />
    </div>
  );
}

function TeacherHome() {
  const { data, error } = useQuery<TeachMe>('teach:me', '/api/teach/me');
  const { data: tokens } = useQuery<{ tokens: ApiToken[] }>('teach:tokens', '/api/teach/tokens');
  const site = data?.site ?? location.origin;
  useHashScroll();

  const subs = data?.submissions ?? [];
  const live = data?.courses.filter((c) => c.published).length ?? 0;
  const waiting = subs.filter((s) => s.status === 'review' || s.status === 'building').length;
  const keyUsed = tokens?.tokens.some((t) => t.lastUsedAt);

  return (
    <main className="mx-auto grid w-full max-w-[1080px] gap-6 px-4 pb-16 pt-6 sm:pt-8">
      {/* Hero */}
      <section className="animate-fade-in relative overflow-hidden rounded-3xl border border-border bg-card p-5 sm:p-8">
        <Glow />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="grid max-w-xl gap-2">
            <span className="type-student-eyebrow inline-flex items-center gap-2 text-text-muted">
              <Sparkles size={14} className="text-[#3049ed] dark:text-blue-400" /> Teacher studio
            </span>
            <h1 className="m-0 font-clash text-[2rem] font-semibold leading-tight tracking-tight sm:text-[2.6rem]">
              Turn documents into <span className="font-serif font-normal italic text-[#3049ed] dark:text-blue-400">video lessons</span>.
            </h1>
            <p className="m-0 text-text-secondary">
              Build in the studio, push here, and an admin puts it live.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={STUDIO}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 font-semibold text-white no-underline shadow-sm hover:bg-blue-700"
            >
              Open studio <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
        <div className="relative mt-6 grid grid-cols-3 gap-2 sm:max-w-lg sm:gap-3">
          <Stat label="Live courses" value={data ? live : null} href="#courses" />
          <Stat label="In review" value={data ? waiting : null} href="#submissions" accent={waiting > 0} />
          <Stat label="Keys" value={tokens ? tokens.tokens.length : null} href="#tokens" />
        </div>
      </section>

      {error && <ErrorBox message={error.message} retry={() => location.reload()} />}

      {/* Setup */}
      <section className="grid gap-3">
        <SectionHead title="Get set up" hint="Three steps. The AI runs on your own Claude Code subscription, so no API key is needed." />
        <div className="grid gap-3 md:grid-cols-3">
          <Step n={1} icon={<KeyRound size={18} />} title="Create a teacher key" done={!!tokens?.tokens.length}>
            Below, under <a href="#tokens" className="font-medium text-blue-600 dark:text-blue-400">Teacher keys</a>. It lets the runner and the studio push as you.
          </Step>
          <Step n={2} icon={<Terminal size={18} />} title="Start the runner" done={!!keyUsed}>
            On your computer, once. Leave it open while you work.
            <Commands />
          </Step>
          <Step n={3} icon={<MonitorPlay size={18} />} title="Open the studio" done={subs.length > 0}>
            Sign in at{' '}
            <a href={STUDIO} target="_blank" rel="noopener noreferrer" className="font-medium text-blue-600 dark:text-blue-400">
              studio.nanosyllabus.com
            </a>{' '}
            with this account. Documents and every output stay there. Admins only.
          </Step>
        </div>
      </section>

      <Tokens tokens={tokens?.tokens} site={site} />

      <Courses courses={data?.courses} />

      <Submissions subs={data ? subs : undefined} />
    </main>
  );
}

function Stat({ label, value, href, accent }: { label: string; value: number | null; href: string; accent?: boolean }) {
  return (
    <a
      href={href}
      className="group grid gap-1 rounded-2xl border border-border bg-bg-primary/70 px-3 py-3 text-text-primary no-underline backdrop-blur transition hover:-translate-y-0.5 hover:border-border-strong sm:px-4"
    >
      {value === null ? (
        <span className="h-[26px] w-8 animate-pulse rounded bg-border" />
      ) : (
        <span className="type-student-metric flex items-center gap-2">
          {value}
          {accent && <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />}
        </span>
      )}
      <span className="type-student-meta text-text-muted">{label}</span>
    </a>
  );
}

function SectionHead({ title, hint, right, id }: { title: string; hint?: string; right?: ReactNode; id?: string }) {
  return (
    <div id={id} className="flex scroll-mt-20 flex-wrap items-end justify-between gap-3">
      <div className="grid gap-0.5">
        <h2 className="type-student-section-title m-0">{title}</h2>
        {hint && <p className="m-0 text-sm text-text-muted">{hint}</p>}
      </div>
      {right}
    </div>
  );
}

function Step({ n, icon, title, done, children }: { n: number; icon: ReactNode; title: string; done: boolean; children: ReactNode }) {
  return (
    <div
      className={
        'relative grid min-w-0 content-start gap-2 rounded-2xl border bg-card p-4 transition ' +
        (done ? 'border-green-600/30 dark:border-green-400/30' : 'border-border')
      }
    >
      <div className="flex items-center gap-3">
        <span
          className={
            'grid h-9 w-9 flex-none place-items-center rounded-xl ' +
            (done ? 'bg-green-600/10 text-green-700 dark:text-green-400' : 'bg-blue-600/10 text-blue-600 dark:text-blue-400')
          }
        >
          {done ? <Check size={18} strokeWidth={2.5} /> : icon}
        </span>
        <span className="grid">
          <span className="type-student-meta font-mono uppercase tracking-wider text-text-muted">Step {n}{done ? ' · done' : ''}</span>
          <b className="type-student-card-title">{title}</b>
        </span>
      </div>
      <div className="min-w-0 text-sm text-text-secondary">{children}</div>
    </div>
  );
}

function useCopy() {
  const [done, setDone] = useState<string | null>(null);
  const copy = (text: string, id = text) =>
    void navigator.clipboard?.writeText(text).then(() => {
      setDone(id);
      setTimeout(() => setDone((d) => (d === id ? null : d)), 1400);
    });
  return [done, copy] as const;
}

/** The runner commands as a mini terminal: click a line to copy it, or copy all. */
function Commands() {
  const [done, copy] = useCopy();
  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-[#111214] text-[#e6e6e6] shadow-inner">
      <div className="flex items-center gap-1.5 border-b border-white/10 px-3 py-2">
        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        <button
          type="button"
          onClick={() => copy(RUNNER_CMDS.join('\n'), 'all')}
          className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs text-white/70 hover:bg-white/10 hover:text-white"
        >
          {done === 'all' ? <Check size={12} /> : <Copy size={12} />} {done === 'all' ? 'Copied' : 'Copy all'}
        </button>
      </div>
      <div className="grid py-1.5 font-mono text-[0.78rem] leading-relaxed">
        {RUNNER_CMDS.map((c) => (
          <button
            key={c}
            type="button"
            title="Copy this line"
            onClick={() => copy(c)}
            className="group flex min-w-0 items-start gap-2 px-3 py-0.5 text-left hover:bg-white/5"
          >
            <span className="select-none text-[#dcfa72]">$</span>
            <span className="min-w-0 flex-1 break-all">{c}</span>
            <span className="flex-none text-white/40 opacity-0 transition group-hover:opacity-100">
              {done === c ? <Check size={12} /> : <Copy size={12} />}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Tokens({ tokens, site }: { tokens?: ApiToken[]; site: string }) {
  const [name, setName] = useState('');
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, copy] = useCopy();

  const create = async () => {
    setBusy(true);
    setErr('');
    try {
      const r = await api<{ token: string; item: ApiToken }>('/api/teach/tokens', { method: 'POST', body: { name: name || 'Claude Code' } });
      setFresh(r.token);
      setName('');
      setCached<{ tokens: ApiToken[] }>('teach:tokens', (prev) => ({ tokens: [r.item, ...(prev?.tokens ?? [])] }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const revoke = async (id: number) => {
    if (!confirm('Revoke this key? Anything using it stops working.')) return;
    await api(`/api/teach/tokens/${id}`, { method: 'DELETE', body: {} }).catch((e) => setErr((e as Error).message));
    setCached<{ tokens: ApiToken[] }>('teach:tokens', (prev) => ({ tokens: (prev?.tokens ?? []).filter((t) => t.id !== id) }));
  };

  return (
    <section className="grid gap-3">
      <SectionHead id="tokens" title="Teacher keys" hint="A key lets the studio push courses as you. Keep it like a password; revoke it if it leaks." />
      <div className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
        {fresh && (
          <div className="grid gap-2 rounded-xl border border-green-600/30 bg-green-600/5 p-4 dark:border-green-400/30">
            <b className="text-green-700 dark:text-green-400">Copy this key now. It is not shown again.</b>
            <button
              type="button"
              onClick={() => copy(fresh, 'fresh')}
              className="flex min-w-0 items-center gap-3 rounded-lg border border-border bg-bg-primary px-3 py-2.5 text-left font-mono text-sm hover:border-border-strong"
            >
              <span className="min-w-0 flex-1 break-all">{fresh}</span>
              <span className="inline-flex flex-none items-center gap-1 text-xs font-sans font-semibold text-blue-600 dark:text-blue-400">
                {done === 'fresh' ? <Check size={14} /> : <Copy size={14} />} {done === 'fresh' ? 'Copied' : 'Copy'}
              </span>
            </button>
            <span className="text-sm text-text-secondary">
              Give it to the runner with <code className="rounded bg-bg-secondary px-1">npm run login -- nst_…</code>
              {/^https:\/\/(live\.)?nanosyllabus\.com\/?$/.test(site) ? '' : <> with the server <code className="rounded bg-bg-secondary px-1">{site}</code></>}.
            </span>
          </div>
        )}
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <div className="relative min-w-[180px] flex-1">
            <Laptop size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              className="h-11 w-full rounded-lg border border-border bg-bg-primary pl-9 pr-3 text-text-primary outline-none placeholder:text-text-muted focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              placeholder="Name this key, e.g. Laptop"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              aria-label="Key name"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <Plus size={16} /> {busy ? 'Creating…' : 'Create key'}
          </button>
        </form>
        {err && <div className="rounded-lg border border-red-600/30 bg-red-600/5 px-3 py-2 text-sm text-destructive">{err}</div>}
        {!tokens ? (
          <div className="h-14 animate-pulse rounded-xl bg-border" />
        ) : tokens.length ? (
          <ul className="m-0 grid list-none divide-y divide-border p-0">
            {tokens.map((t) => {
              const recent = t.lastUsedAt && Date.now() - new Date(t.lastUsedAt).getTime() < 15 * 60 * 1000;
              return (
                <li key={t.id} className="flex items-center gap-3 py-3 first:pt-1 last:pb-0">
                  <span className="relative grid h-10 w-10 flex-none place-items-center rounded-xl bg-bg-secondary text-text-secondary">
                    <KeyRound size={18} />
                    {recent && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-card bg-green-500" title="Used in the last 15 minutes" />}
                  </span>
                  <span className="grid min-w-0 flex-1">
                    <span className="flex min-w-0 items-baseline gap-2">
                      <b className="truncate">{t.name}</b>
                      <code className="flex-none text-xs text-text-muted">…{t.hint}</code>
                    </span>
                    <span className="type-student-meta text-text-muted" title={`made ${when(t.createdAt)}${t.lastUsedAt ? ` · last used ${when(t.lastUsedAt)}` : ''}`}>
                      {t.lastUsedAt ? `Used ${ago(t.lastUsedAt)}` : 'Never used'} · made {ago(t.createdAt)}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void revoke(t.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-text-muted hover:bg-red-600/10 hover:text-destructive"
                    aria-label={`Revoke ${t.name}`}
                  >
                    <Trash2 size={15} /> <span className="hidden sm:inline">Revoke</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="m-0 text-sm text-text-muted">No keys yet. Create one to connect the runner.</p>
        )}
      </div>
    </section>
  );
}

const TILES = ['ic-code', 'ic-physics', 'ic-math', 'ic-logic', 'ic-chip', 'ic-oop', 'ic-sigma'];
const tileFor = (slug: string) => `/app/${TILES[[...slug].reduce((a, c) => a + c.charCodeAt(0), 0) % TILES.length]}.webp`;

function Courses({ courses }: { courses?: TeacherCourse[] }) {
  return (
    <section className="grid gap-3">
      <SectionHead id="courses" title="Your courses" hint={courses?.length ? `${courses.length} course${courses.length === 1 ? '' : 's'}` : undefined} />
      {!courses ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-[132px] animate-pulse rounded-2xl bg-border" />
          <div className="hidden h-[132px] animate-pulse rounded-2xl bg-border sm:block" />
        </div>
      ) : !courses.length ? (
        <Empty icon={<BookOpen size={20} />} title="No courses yet" text="A course appears here after its first push is approved." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => {
            const body = (
              <>
                <div className="flex items-start gap-3">
                  <img src={tileFor(c.slug)} alt="" className="h-12 w-12 flex-none rounded-xl bg-bg-secondary object-contain p-1.5" />
                  <span className="grid min-w-0 flex-1">
                    <b className="type-student-card-title truncate">{c.title}</b>
                    <code className="truncate text-xs text-text-muted">{c.slug}</code>
                  </span>
                  {c.published ? (
                    <span className="inline-flex flex-none items-center gap-1 rounded-full bg-green-600/10 px-2 py-0.5 text-xs font-semibold text-green-700 dark:text-green-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-current" /> Live
                    </span>
                  ) : (
                    <span className="flex-none rounded-full bg-bg-secondary px-2 py-0.5 text-xs font-semibold text-text-muted">Not published</span>
                  )}
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 text-sm text-text-muted">
                  <span>
                    <b className="text-text-primary">{c.lessons}</b> lesson{c.lessons === 1 ? '' : 's'} · {ago(c.updatedAt)}
                  </span>
                  {c.published && <ArrowUpRight size={18} className="text-text-muted transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-blue-600" />}
                </div>
              </>
            );
            const cls = 'group flex min-h-[132px] flex-col gap-4 rounded-2xl border border-border bg-card p-4 text-text-primary no-underline transition';
            return c.published ? (
              <Link key={c.slug} to={`/courses/${c.slug}`} className={cls + ' hover:-translate-y-0.5 hover:border-border-strong hover:shadow-md'}>
                {body}
              </Link>
            ) : (
              <div key={c.slug} className={cls}>
                {body}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

type Filter = 'all' | 'review' | 'approved' | 'trouble';
const FILTERS: { id: Filter; label: string; match: (s: SubmissionStatus) => boolean }[] = [
  { id: 'all', label: 'All', match: () => true },
  { id: 'review', label: 'In review', match: (s) => s === 'review' || s === 'building' },
  { id: 'approved', label: 'Live', match: (s) => s === 'approved' },
  { id: 'trouble', label: 'Needs work', match: (s) => s === 'failed' || s === 'rejected' },
];
const DOT: Record<SubmissionStatus, string> = {
  building: 'bg-text-muted animate-pulse',
  review: 'bg-blue-600',
  approved: 'bg-green-600 dark:bg-green-400',
  failed: 'bg-red-600 dark:bg-red-400',
  rejected: 'bg-red-600 dark:bg-red-400',
  superseded: 'bg-border-strong/30',
};

function Submissions({ subs }: { subs?: Submission[] }) {
  const [filter, setFilter] = useState<Filter>('all');
  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.id, subs?.filter((s) => f.match(s.status)).length ?? 0])), [subs]);
  const shown = subs?.filter((s) => FILTERS.find((f) => f.id === filter)!.match(s.status));

  return (
    <section className="grid gap-3">
      <SectionHead
        id="submissions"
        title="Pushes"
        hint="Every push is checked by the site, then reviewed by an admin."
        right={
          subs?.length ? (
            <div role="tablist" className="flex min-w-0 max-w-full gap-1 overflow-x-auto rounded-xl bg-bg-secondary p-1">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  role="tab"
                  aria-selected={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  className={
                    'whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ' +
                    (filter === f.id ? 'bg-card text-text-primary shadow-sm' : 'text-text-muted hover:text-text-primary')
                  }
                >
                  {f.label} <span className="text-text-muted">{counts[f.id]}</span>
                </button>
              ))}
            </div>
          ) : undefined
        }
      />
      {!subs ? (
        <div className="h-24 animate-pulse rounded-2xl bg-border" />
      ) : !subs.length ? (
        <Empty
          icon={<UploadCloud size={20} />}
          title="Nothing pushed yet"
          text={
            <>
              When the studio (or <code>ns push</code>) sends a course, it shows up here while the site checks it.
            </>
          }
        />
      ) : !shown?.length ? (
        <p className="m-0 rounded-2xl border border-dashed border-border p-6 text-center text-sm text-text-muted">Nothing here.</p>
      ) : (
        <ol className="m-0 grid list-none gap-0 p-0">
          {shown.map((s, i) => (
            <li key={s.id} className="relative grid grid-cols-[20px_minmax(0,1fr)] gap-3 pb-3 last:pb-0">
              {i < shown.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[9px] top-6 w-px bg-border" />}
              <span className={'relative mt-5 h-[11px] w-[11px] justify-self-center rounded-full ring-4 ring-bg-primary ' + DOT[s.status]} />
              <div className="grid min-w-0 gap-2 rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <b className="type-student-card-title min-w-0 flex-1 truncate">
                    <span className="font-mono text-sm font-normal text-text-muted">#{s.id}</span> {s.courseTitle || s.courseSlug}
                  </b>
                  <StatusBadge status={s.status} />
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-text-muted">
                  <span title={when(s.createdAt)}>{ago(s.createdAt)}</span>
                  <span className="inline-flex items-center gap-1">
                    <Rocket size={12} /> {s.via === 'mcp' ? 'via MCP' : s.via === 'rebuild' ? 'rebuild' : 'ns push'}
                  </span>
                  {s.lessons ? <span>{s.lessons} lessons</span> : null}
                  {s.report?.warnings?.length ? <span className="text-warning">{s.report.warnings.length} warning{s.report.warnings.length === 1 ? '' : 's'}</span> : null}
                </div>
                {s.status === 'failed' && (
                  <div className="rounded-xl bg-bg-secondary p-3">
                    <ProblemList errors={s.report?.errors} max={8} />
                  </div>
                )}
                {s.reviewNote && (
                  <div
                    className={
                      'rounded-xl border-l-4 px-3 py-2 text-sm ' +
                      (s.status === 'rejected' ? 'border-red-600 bg-red-600/5 dark:border-red-400' : 'border-blue-600 bg-blue-600/5 dark:border-blue-400')
                    }
                  >
                    <b>{s.reviewedBy || 'Reviewer'}:</b> {s.reviewNote}
                  </div>
                )}
                {(s.status === 'review' || s.status === 'approved' || s.status === 'rejected') && (
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to={`/app/teach/preview/${s.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-bg-primary px-3 py-1.5 text-sm font-semibold text-text-primary no-underline hover:border-border-strong"
                    >
                      <MonitorPlay size={15} /> Preview
                    </Link>
                    {s.status === 'approved' && (
                      <Link
                        to={`/courses/${s.courseSlug}`}
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-blue-600 no-underline hover:bg-blue-600/10 dark:text-blue-400"
                      >
                        Live course <ArrowUpRight size={15} />
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Empty({ icon, title, text }: { icon: ReactNode; title: string; text: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-8 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-bg-secondary text-text-muted">{icon}</span>
      <b className="type-student-card-title">{title}</b>
      <p className="m-0 max-w-sm text-sm text-text-muted">{text}</p>
    </div>
  );
}
