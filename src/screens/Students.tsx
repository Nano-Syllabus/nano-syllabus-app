// /app/admin?tab=students: every student account with what they did, grouped by whether they are learning.
import { Fragment, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronDown, Copy, Mail, Search, Trash2 } from 'lucide-react';
import { ErrorBox } from '../components/bits';
import { api, invalidate, setCached, useQuery } from '../lib/api';
import { hourName } from './Behaviour';
import { card, Loading, mins, pct, Table, td } from './Stats';

type Student = { id: number; name: string; email: string; program: string; joinedAt: string; lastLearned: string | null; started: number; finished: number; bought: number; paidPaisa: number; minutes: number };
type Lesson = { lessonId: number; title: string; topic: string; course: string; position: number; duration: number; done: boolean; at: string };
type Own = { minutes: number; videos: number; covered: number; finished: number; visits: number; days: number; hour: number | null };
type Group = 'active' | 'slow' | 'quiet' | 'never';

const DAY = 86_400_000;
const since = (iso: string) => (Date.now() - new Date(iso).getTime()) / DAY;
const groupOf = (s: Student): Group => (!s.lastLearned ? 'never' : since(s.lastLearned) <= 7 ? 'active' : since(s.lastLearned) <= 14 ? 'slow' : 'quiet');
const GROUPS: { id: Group; label: string; note: string; tone: string }[] = [
  { id: 'active', label: 'Learning', note: 'in the last 7 days', tone: 'bg-green-600/12 text-green-800 dark:text-green-300' },
  { id: 'slow', label: 'Slowing down', note: '1 to 2 weeks ago', tone: 'bg-amber-500/15 text-amber-800 dark:text-amber-300' },
  { id: 'quiet', label: 'Went quiet', note: 'over 2 weeks ago', tone: 'bg-red-600/10 text-red-700 dark:text-red-300' },
  { id: 'never', label: 'Never started', note: 'no lesson opened', tone: 'bg-bg-tertiary text-text-secondary' },
];
const day = (iso: string) => {
  const d = since(iso);
  return d < 1 ? 'today' : d < 2 ? 'yesterday' : d < 14 ? `${Math.floor(d)} days ago` : new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

export function StudentsTab() {
  const [params, setParams] = useSearchParams();
  const show = GROUPS.find((g) => g.id === params.get('show'))?.id ?? null;
  const [find, setFind] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [most, setMost] = useState(50);
  const [copied, setCopied] = useState(false);
  const { data, error } = useQuery<{ students: Student[] }>('admin:students', '/api/admin/students');
  if (error) return <ErrorBox message={error.message} retry={() => location.reload()} />;
  if (!data) return <Loading />;

  const pick = (g: Group) => setParams((p) => { const q = new URLSearchParams(p); if (show === g) q.delete('show'); else q.set('show', g); return q; }, { replace: true });
  const q = find.trim().toLowerCase();
  const rows = data.students
    .filter((s) => (!show || groupOf(s) === show) && (!q || `${s.name} ${s.email} ${s.program}`.toLowerCase().includes(q)))
    .sort((a, b) => (b.lastLearned ?? b.joinedAt).localeCompare(a.lastLearned ?? a.joinedAt));

  return (
    <section className="grid min-w-0 gap-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {GROUPS.map((g) => (
          <button key={g.id} type="button" aria-pressed={show === g.id} onClick={() => pick(g.id)}
            className={'grid content-start gap-1 rounded-[20px] border p-5 text-left transition max-sm:p-4 ' + (show === g.id ? 'border-brand bg-brand-soft' : 'border-border bg-card hover:border-border-strong')}>
            <span className="text-[15px] font-medium text-text-secondary">{g.label}</span>
            <b className="text-[28px] font-semibold leading-9 text-text-primary">{data.students.filter((s) => groupOf(s) === g.id).length}</b>
            <span className="text-[13px] text-text-secondary">{g.note}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">Find a student</span>
          <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary" />
          <input value={find} onInput={(e) => setFind(e.currentTarget.value)} placeholder="Name, email or programme" className="h-12 w-full rounded-[12px] border border-border bg-card pl-11 pr-4 text-base text-text-primary" />
        </label>
        {rows.length > 0 && !q && (
          <Link to={`?tab=emails${show ? `&who=${show === 'active' ? 'learning' : show === 'slow' ? 'quiet' : show}` : ''}`} className="ns-btn ns-btn-outline"><Mail size={16} /> Write to them</Link>
        )}
        {rows.length > 0 && (
          <button type="button" className="ns-btn ns-btn-outline"
            onClick={() => void navigator.clipboard?.writeText(rows.map((s) => s.email).join(', ')).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}>
            <Copy size={16} /> {copied ? 'Copied' : `Copy ${rows.length} ${rows.length === 1 ? 'email' : 'emails'}`}
          </button>
        )}
      </div>

      <div className={card + ' min-w-0 p-5 max-sm:p-4 max-sm:[&_thead]:hidden'}>
        <Table head={['Student', 'State', 'Last learned', 'Time watched', 'Lessons finished', 'Bought', 'Joined', '']} empty={!rows.length && (data.students.length ? 'No student matches.' : 'No student account yet.')}>
          {rows.slice(0, most).map((s) => {
            const g = GROUPS.find((x) => x.id === groupOf(s))!;
            const on = open === s.id;
            return (
              <Fragment key={s.id}>
                <tr className="cursor-pointer border-t border-border transition hover:bg-bg-secondary" onClick={() => setOpen(on ? null : s.id)}>
                  <td className={td + ' w-full max-w-0 sm:min-w-[210px]'}><b className="block truncate font-semibold">{s.name || 'No name'}</b><span className="block truncate text-[13px] text-text-secondary" title={s.email}>{s.email}{s.program ? ` · ${s.program.toUpperCase()}` : ''}</span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-text-secondary sm:hidden"><span className={'rounded-full px-2.5 py-0.5 font-semibold ' + g.tone}>{g.label}</span>{s.lastLearned ? `${day(s.lastLearned)} · ${s.minutes ? `${mins(s.minutes)} watched` : `${s.finished} of ${s.started} finished`}` : `joined ${day(s.joinedAt)}`}</span>
                  </td>
                  <td className={td + ' max-sm:hidden'}><span className={'rounded-full px-2.5 py-1 text-[13px] font-semibold ' + g.tone}>{g.label}</span></td>
                  <td className={td + ' max-sm:hidden'}>{s.lastLearned ? day(s.lastLearned) : '–'}</td>
                  <td className={td + ' max-sm:hidden'}>{s.minutes ? mins(s.minutes) : '–'}</td>
                  <td className={td + ' max-sm:hidden'}>{s.started ? `${s.finished} of ${s.started} started` : '–'}</td>
                  <td className={td + ' max-sm:hidden'}>{s.paidPaisa ? `Rs. ${(s.paidPaisa / 100).toLocaleString('en-IN')}` : '–'}</td>
                  <td className={td + ' max-sm:hidden'}>{day(s.joinedAt)}</td>
                  <td className={td}><button type="button" aria-expanded={on} aria-label={`What ${s.name || s.email} opened`} className="grid h-8 w-8 place-items-center"><ChevronDown size={18} className={'transition ' + (on ? 'rotate-180' : '')} /></button></td>
                </tr>
                {on && <tr><td colSpan={8} className="px-3 pb-4"><Lessons id={s.id} /><Remove s={s} gone={() => setOpen(null)} /></td></tr>}
              </Fragment>
            );
          })}
        </Table>
        {rows.length > most && <button type="button" className="ns-btn ns-btn-outline ns-btn-sm mt-4" onClick={() => setMost(most + 100)}>Show more ({rows.length - most} left)</button>}
      </div>
    </section>
  );
}

/** Deletes the account for good (user, 2026-12-23). The server refuses anyone who has paid or is paying. */
function Remove({ s, gone }: { s: Student; gone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (s.paidPaisa > 0) return <p className="mb-0 mt-3 text-sm text-text-secondary">Has paid, so this account can’t be deleted: the payment is part of your sales.</p>;
  const remove = async () => {
    if (!confirm(`Delete ${s.name || 'this student'} (${s.email}) for good?\n\nTheir account, progress and access to courses are erased. This can’t be undone.`)) return;
    setBusy(true);
    setErr('');
    try {
      await api(`/api/admin/students/${s.id}`, { method: 'DELETE', body: {} });
      gone();
      setCached<{ students: Student[] }>('admin:students', (d) => ({ students: (d?.students ?? []).filter((x) => x.id !== s.id) }));
      invalidate('admin:stats:', `admin:student:${s.id}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <button type="button" disabled={busy} onClick={() => void remove()} className="ns-btn ns-btn-outline ns-btn-sm !text-destructive"><Trash2 size={16} /> {busy ? 'Deleting…' : 'Delete student'}</button>
      {err && <p role="alert" className="m-0 min-w-[200px] flex-1 text-sm text-destructive">{err}</p>}
    </div>
  );
}

function Lessons({ id }: { id: number }) {
  const { data, error } = useQuery<{ lessons: Lesson[]; habits: Own }>(`admin:student:${id}`, `/api/admin/students/${id}/lessons`);
  if (error) return <p className="m-0 text-[15px] text-destructive">{error.message}</p>;
  if (!data) return <div className="h-16 animate-pulse rounded-[12px] bg-border" />;
  const own = data.habits;
  const facts = own.minutes || own.videos ? [
    [mins(own.minutes), 'watched'], [String(own.videos), own.videos === 1 ? 'video opened' : 'videos opened'], [String(own.finished), 'watched to the end'],
    [own.videos ? pct(own.covered) : '–', 'of a video, on average'], [String(own.days), own.days === 1 ? 'day on the site' : 'days on the site'], [own.hour === null ? '–' : hourName(own.hour), 'studies most around'],
  ] : [];
  const strip = facts.length > 0 && (
    <dl className="m-0 mb-3 grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-3 lg:grid-cols-6">
      {facts.map(([v, k]) => <div key={k} className="flex flex-col-reverse justify-end"><dt className="whitespace-normal text-[13px] leading-[18px] text-text-secondary">{k}</dt><dd className="m-0 text-[17px] font-semibold tabular-nums text-text-primary">{v}</dd></div>)}
    </dl>
  );
  if (!data.lessons.length) return <>{strip}<p className="m-0 rounded-[12px] bg-bg-secondary p-4 text-[15px] text-text-secondary">{own.videos ? 'No saved lesson progress yet.' : 'Has not opened a lesson yet.'}</p></>;
  return (
    <>{strip}<ul className="m-0 grid list-none gap-3 rounded-[12px] bg-bg-secondary p-4">
      {data.lessons.map((l) => {
        const f = l.done ? 1 : l.duration ? Math.min(1, l.position / l.duration) : 0;
        return (
          <li key={l.lessonId} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
            <span className="min-w-[200px] flex-1 text-[15px]"><b className="font-semibold text-text-primary">{l.title}</b><span className="block text-[13px] text-text-secondary">{[l.course, l.topic, day(l.at)].filter(Boolean).join(' · ')}</span></span>
            <span className="flex w-[190px] items-center gap-2.5 text-sm tabular-nums text-text-secondary">
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-bg-tertiary"><span className="block h-full rounded-full bg-brand" style={{ width: `${f * 100}%` }} /></span>
              {l.done ? 'Finished' : `at ${Math.round(f * 100)}%`}
            </span>
          </li>
        );
      })}
    </ul></>
  );
}
