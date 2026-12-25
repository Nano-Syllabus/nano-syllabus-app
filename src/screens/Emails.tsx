// /app/admin?tab=emails (2026-12-25, user: "email marketing ko lagi tools, like course select garera, tesma enroll bhako
// haru lai, message pathauna milni"): pick a programme or course and which of its students, write, test, send. The server
// sends them one by one (internal/httpapi/mailings.go). Until it has a mail account, the message opens in Gmail instead.
import { useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Copy, ExternalLink, RotateCcw, Send } from 'lucide-react';
import { ErrorBox } from '../components/bits';
import { api, setCached, useQuery } from '../lib/api';
import { useAuth } from '../lib/auth';
import { card, Loading, num, Panel, students } from './Stats';

type Group = { slug: string; title: string; n: number; paid: boolean };
type Mailing = { id: number; by: string; audience: string; subject: string; body: string; createdAt: string; total: number; sent: number; failed: number; waiting: number; error: string; came: number };
type Mail = { ready: boolean; from: string; programs: Group[]; courses: Group[]; sent: Mailing[] };
type People = { people: { id: number; name: string; email: string }[]; optedOut: number };

const WHO = [
  { id: '', label: 'Everyone' },
  { id: 'learning', label: 'Learning (last 7 days)' },
  { id: 'quiet', label: 'Went quiet (over 7 days)' },
  { id: 'never', label: 'Never started' },
  { id: 'unpaid', label: 'Not bought yet' },
];
const KEY = 'admin:mail';
const URL_ = '/api/admin/mail';
const DRAFT = 'ns-mail-draft';
/** Gmail opens a written message from its address, which can only be so long. */
const GMAIL_MAX = 7000;
const field = 'w-full rounded-[12px] border border-border bg-card px-4 text-base text-text-primary';

export function EmailsTab() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [to, setTo] = useState(params.get('to') ?? '');
  const [who, setWho] = useState(WHO.find((w) => w.id === params.get('who'))?.id ?? '');
  const [draft, setDraft] = useState<{ subject: string; body: string }>(() => { try { return { subject: '', body: '', ...JSON.parse(localStorage.getItem(DRAFT) ?? '{}') }; } catch { return { subject: '', body: '' }; } });
  const [busy, setBusy] = useState<'' | 'test' | 'send'>('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const { data, error } = useQuery<Mail>(KEY, URL_);
  const [aud, setAud] = useState<{ key: string; data?: People; error?: string }>({ key: '' });
  const course = data?.courses.find((c) => `course:${c.slug}` === to);
  const which = who === 'unpaid' && !course?.paid ? '' : who;
  const key = `${to}|${which}`;

  useEffect(() => { try { localStorage.setItem(DRAFT, JSON.stringify(draft)); } catch { /* private mode */ } }, [draft]);
  // Always the newest list: this is who gets written to.
  const load = () => {
    setAud({ key });
    api<People>(`${URL_}/audience?to=${encodeURIComponent(to)}&who=${which}`).then((d) => setAud((a) => (a.key === key ? { key, data: d } : a)), (e: Error) => setAud((a) => (a.key === key ? { key, error: e.message } : a)));
  };
  useEffect(load, [key]);
  // While one is going out, its numbers move.
  const going = data?.sent.some((m) => m.waiting > 0);
  useEffect(() => {
    if (!going) return;
    const t = setInterval(() => void api<Mail>(URL_).then((d) => setCached(KEY, d)).catch(() => {}), 4000);
    return () => clearInterval(t);
  }, [going]);

  if (error) return <ErrorBox message={error.message} retry={() => location.reload()} />;
  if (!data) return <Loading />;

  const list = aud.key === key ? aud.data : undefined;
  const n = list?.people.length ?? 0;
  const written = !!draft.subject.trim() && !!draft.body.trim();
  const first = (user?.name ?? '').trim().split(/\s+/)[0] || 'there';
  const fill = (t: string, name: string) => t.split('{name}').join(name);
  const label = `${course?.title ?? (to ? to.split(':')[1].toUpperCase() : 'All students')} · ${WHO.find((w) => w.id === which)!.label}`;

  const act = async (what: 'test' | 'send') => {
    if (what === 'send' && !confirm(`Send “${fill(draft.subject.trim(), 'name')}” to ${students(n)}?\n\n${label}\n\nAn email can’t be taken back.`)) return;
    setBusy(what);
    setMsg(null);
    try {
      if (what === 'test') {
        const r = await api<{ to: string }>(`${URL_}/test`, { method: 'POST', body: draft });
        setMsg({ ok: true, text: `Test sent to ${r.to}. Read it there before you send it to students.` });
      } else {
        await api(URL_, { method: 'POST', body: { ...draft, to, who: which, expect: n } });
        setDraft({ subject: '', body: '' });
        setMsg({ ok: true, text: `Sending to ${students(n)}. It takes about ${Math.max(1, Math.round((n * 3) / 60))} min and goes on if you close this page.` });
        setCached(KEY, await api<Mail>(URL_));
      }
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
      if (what === 'send') load();
    } finally {
      setBusy('');
    }
  };
  const again = async (id: number) => {
    try { await api(`${URL_}/${id}/retry`, { method: 'POST', body: {} }); setCached(KEY, await api<Mail>(URL_)); } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  };
  const copy = () => void navigator.clipboard?.writeText(list!.people.map((p) => p.email).join(', ')).then(() => setMsg({ ok: true, text: `${num(n)} ${n === 1 ? 'address' : 'addresses'} copied. Paste them into Bcc, never To: in To, everyone sees everyone’s address.` }));
  const gmail = list ? `https://mail.google.com/mail/?view=cm&fs=1&bcc=${encodeURIComponent(list.people.map((p) => p.email).join(','))}&su=${encodeURIComponent(fill(draft.subject, 'there'))}&body=${encodeURIComponent(fill(draft.body, 'there'))}` : '';

  return (
    <section className="grid min-w-0 gap-6">
      {!data.ready && (
        <p className={card + ' m-0 p-5 text-[15px] leading-6 text-text-secondary'}><b className="font-semibold text-text-primary">The site can’t send email by itself yet.</b> It needs a mail account on the server. Until then, write here and open the message in your Gmail with everyone in Bcc.</p>
      )}
      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className={card + ' grid min-w-0 gap-5 p-5 max-sm:p-4'}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Students of">
              <select value={to} onChange={(e) => setTo(e.currentTarget.value)} className={field + ' h-12'}>
                <option value="">All students</option>
                {data.programs.length > 0 && <optgroup label="Programmes">{data.programs.map((p) => <option key={p.slug} value={`program:${p.slug}`}>{p.title} ({p.n})</option>)}</optgroup>}
                {data.courses.length > 0 && <optgroup label="Subjects">{data.courses.map((c) => <option key={c.slug} value={`course:${c.slug}`}>{c.title} ({c.n})</option>)}</optgroup>}
              </select>
            </Field>
            <Field label="Which of them">
              <select value={which} onChange={(e) => setWho(e.currentTarget.value)} className={field + ' h-12'}>
                {WHO.filter((w) => w.id !== 'unpaid' || course?.paid).map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
              </select>
            </Field>
          </div>
          {aud.error && aud.key === key ? <p role="alert" className="m-0 text-[15px] text-destructive">{aud.error}</p> : (
            <details className="rounded-[12px] bg-bg-secondary px-4 py-3 text-[15px] text-text-secondary">
              <summary className="cursor-pointer"><b className="font-semibold text-text-primary">{list ? students(n) : 'Counting…'}</b>{list?.optedOut ? `, and ${num(list.optedOut)} who asked for no emails` : ''}</summary>
              {n > 0 && <ul className="m-0 mt-3 grid max-h-[240px] list-none gap-1.5 overflow-y-auto p-0">{list!.people.map((p) => <li key={p.id} className="truncate"><span className="text-text-primary">{p.name || 'No name'}</span> · {p.email}</li>)}</ul>}
            </details>
          )}
          <Field label="Subject">
            <input value={draft.subject} maxLength={150} onInput={(e) => { const v = e.currentTarget.value; setDraft((d) => ({ ...d, subject: v })); }} placeholder="New in Computer Programming: solved model questions" className={field + ' h-12'} />
          </Field>
          <Field label="Message" note="{name} becomes the student’s first name. Links work as you paste them; an empty line starts a new paragraph.">
            <textarea value={draft.body} maxLength={10000} rows={10} onInput={(e) => { const v = e.currentTarget.value; setDraft((d) => ({ ...d, body: v })); }} placeholder={'Hi {name},\n\n'} className={field + ' resize-y py-3 leading-7'} />
          </Field>
          {msg && <p role="status" className={'m-0 text-[15px] leading-6 ' + (msg.ok ? 'text-success' : 'text-destructive')}>{msg.text}</p>}
          <div className="flex flex-wrap items-center gap-3">
            {data.ready ? <>
              <button type="button" className="ns-btn" disabled={!!busy || !written || !n} onClick={() => void act('send')}><Send size={16} /> {busy === 'send' ? 'Sending…' : n ? `Send to ${students(n)}` : 'Nobody to send to'}</button>
              <button type="button" className="ns-btn ns-btn-outline" disabled={!!busy || !written} onClick={() => void act('test')}>{busy === 'test' ? 'Sending…' : 'Send me a test'}</button>
            </> : <>
              {n > 0 && written && gmail.length <= GMAIL_MAX && <a className="ns-btn" href={gmail} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} /> Open in Gmail</a>}
              <button type="button" className="ns-btn ns-btn-outline" disabled={!n} onClick={copy}><Copy size={16} /> Copy {num(n)} {n === 1 ? 'address' : 'addresses'}</button>
            </>}
          </div>
        </div>

        <div className={card + ' min-w-0 p-5 max-sm:p-4'}>
          <h2 className="m-0 text-lg font-semibold text-text-primary">Preview</h2>
          {data.from && <p className="mb-0 mt-0.5 break-words text-[13px] text-text-secondary">From {data.from}</p>}
          <div className="mt-4 rounded-[14px] border border-border bg-bg-secondary p-4">
            <b className="block break-words text-[17px] font-semibold leading-6 text-text-primary">{fill(draft.subject, first) || 'Subject'}</b>
            <p className="mb-0 mt-3 whitespace-pre-wrap break-words text-[15px] leading-6 text-text-primary">{fill(draft.body, first) || 'Your message'}</p>
          </div>
          {data.ready && <p className="mb-0 mt-3 text-[13px] text-text-secondary">Every email ends with a link to stop these emails.</p>}
        </div>
      </div>

      {(data.ready || data.sent.length > 0) && (
        <Panel title="Sent" note="Came back = opened the site within three days of getting it.">
          {!data.sent.length ? <p className="m-0 text-[15px] text-text-secondary">Nothing sent yet.</p> : (
            <ul className="m-0 grid list-none p-0">
              {data.sent.map((m) => (
                <li key={m.id} className="border-t border-border py-4 first:border-0 first:pt-0 last:pb-0">
                  <details>
                    <summary className="flex cursor-pointer list-none flex-wrap items-start justify-between gap-x-6 gap-y-1">
                      <span className="min-w-[200px] flex-1"><b className="block text-[15px] font-semibold text-text-primary">{m.subject}</b><span className="text-[13px] text-text-secondary">{[m.audience, m.by, new Date(m.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })].filter(Boolean).join(' · ')}</span></span>
                      <span className="text-[15px] tabular-nums text-text-secondary">{m.waiting ? <b className="font-semibold text-brand-text">Sending {num(m.total - m.waiting)} of {num(m.total)}</b> : <><b className="font-semibold text-text-primary">{num(m.sent)}</b> sent · <b className="font-semibold text-text-primary">{num(m.came)}</b> came back</>}</span>
                    </summary>
                    <p className="mb-0 mt-3 whitespace-pre-wrap break-words rounded-[12px] bg-bg-secondary p-4 text-[15px] leading-6 text-text-primary">{m.body}</p>
                  </details>
                  {m.failed > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[15px]">
                      <span className="min-w-0 break-words text-destructive">{num(m.failed)} not sent: {m.error}</span>
                      {data.ready && !m.waiting && <button type="button" className="ns-btn ns-btn-outline ns-btn-sm" onClick={() => void again(m.id)}><RotateCcw size={14} /> Try again</button>}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </section>
  );
}

const Field = ({ label, note, children }: { label: string; note?: string; children: ReactNode }) => (
  <label className="grid min-w-0 gap-2"><span className="text-[15px] font-semibold text-text-primary">{label}</span>{children}{note && <span className="text-[13px] text-text-secondary">{note}</span>}</label>
);
