// Admin → Studio (2026-12-22, user: "teach is not making sense in our app"; this replaced the Teach page): the link to
// the studio, where lessons are made, and the keys it uses to send them here for review.
import { useState } from 'react';
import { ArrowUpRight, Check, Copy, KeyRound, Laptop, Plus, Trash2 } from 'lucide-react';
import { when } from '../components/teach';
import { ErrorBox } from '../components/bits';
import { ConfirmButton } from '../ui/ConfirmButton';
import { Skeleton } from '../ui/Skeleton';
import { api, setCached, useQuery } from '../lib/api';
import type { ApiToken } from '../lib/types';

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

export function StudioTab() {
  const { data, error } = useQuery<{ tokens: ApiToken[] }>('teach:tokens', '/api/teach/tokens');
  return (
    <div className="grid gap-8">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-border bg-card p-4 sm:p-5">
        <p className="m-0 max-w-[52ch] text-[15px] text-text-secondary">Lessons are made in the studio. What you publish there waits in Review until an admin approves it.</p>
        <a href={STUDIO} target="_blank" rel="noopener noreferrer" className="ns-btn">Open studio <ArrowUpRight size={16} /></a>
      </section>
      {error && <ErrorBox message={error.message} retry={() => location.reload()} />}
      <Keys tokens={data?.tokens} />
      <section>
        <h2 className="m-0 text-[19px] font-semibold">Connect a computer</h2>
        <p className="m-0 mt-1 text-[15px] text-text-secondary">Run this once with your key, then leave it open while you work in the studio. It uses your own Claude Code subscription.</p>
        <Commands />
      </section>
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

function Keys({ tokens }: { tokens?: ApiToken[] }) {
  const [name, setName] = useState('');
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, copy] = useCopy();

  const create = async () => {
    setBusy(true);
    setErr('');
    try {
      const r = await api<{ token: string; item: ApiToken }>('/api/teach/tokens', { method: 'POST', body: { name: name || 'Studio' } });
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
    setFresh(null);
    await api(`/api/teach/tokens/${id}`, { method: 'DELETE', body: {} }).catch((e) => setErr((e as Error).message));
    setCached<{ tokens: ApiToken[] }>('teach:tokens', (prev) => ({ tokens: (prev?.tokens ?? []).filter((t) => t.id !== id) }));
  };

  return (
    <section className="grid gap-3">
      <div>
        <h2 className="m-0 text-[19px] font-semibold">Your keys</h2>
        <p className="m-0 mt-1 text-[15px] text-text-secondary">A key lets the studio send lessons to the site as you. Keep it like a password, and revoke it if it leaks.</p>
      </div>
      <div className="grid gap-3 rounded-[20px] border border-border bg-card p-4 sm:p-5">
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
              Give it to the runner with <code className="rounded bg-bg-secondary px-1">npm run login -- nst_…</code>.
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
              className="h-11 w-full rounded-[12px] border border-border bg-bg-primary pl-9 pr-3 text-text-primary outline-none placeholder:text-text-muted focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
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
            className="ns-btn"
          >
            <Plus size={16} /> {busy ? 'Creating…' : 'Create key'}
          </button>
        </form>
        {err && <div className="rounded-lg border border-red-600/30 bg-red-600/5 px-3 py-2 text-sm text-destructive">{err}</div>}
        {!tokens ? (
          <Skeleton className="h-14 rounded-xl" />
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
                  <ConfirmButton
                    ask="Yes, revoke"
                    onConfirm={() => void revoke(t.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-text-muted hover:bg-red-600/10 hover:text-destructive"
                  >
                    <Trash2 size={15} /> <span className="max-sm:sr-only">Revoke<span className="sr-only"> {t.name}</span></span>
                  </ConfirmButton>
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
