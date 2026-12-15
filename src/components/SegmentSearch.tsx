// The course path's search (2026-12-15, user: "instead of this card i need something like search … on this segment
// topics"): finds a video segment ("Meaning of Software") or a topic by name and opens the lesson there. It took the
// place of the floating Continue card; before anything is typed the next topic is offered, so Continue is still one tap.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { LessonSummary } from '../lib/types';

type Hit = { key: string; title: string; sub: string; href: string; open: boolean; next?: boolean };
type Entry = Hit & { hay: string; own: string; topic: boolean };

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}.]+/gu, ' ').trim();
const MAX = 30;

/** Letters to change to make `w` the start of `t` (spelling slips: "compilr", "assembley"), up to `max`. */
function slips(w: string, t: string, max: number): boolean {
  let row = Array.from({ length: t.length + 1 }, (_, i) => i);
  for (let i = 1; i <= w.length; i++) {
    const next = [i];
    for (let j = 1; j <= t.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (w[i - 1] === t[j - 1] ? 0 : 1));
    if (Math.min(...next) > max) return false;
    row = next;
  }
  return Math.min(...row) <= max;
}
const near = (w: string, hay: string) => w.length >= 4 && hay.split(' ').some((t) => t[0] === w[0] && slips(w, t, w.length >= 8 ? 2 : 1));

/** Suggestions, as a video site gives them: segments named with the words first, then topics, then near spellings,
 *  then the other segments of a topic that has the words. */
function find(entries: Entry[], q: string): Entry[] {
  const words = norm(q).split(' ').filter(Boolean);
  if (!words.length) return [];
  const whole = words.join(' ');
  const score = (e: Entry) => {
    const all = words.every((w) => e.own.includes(w));
    if (all && e.topic) return 4;
    if (e.own.startsWith(whole)) return 7;
    if (` ${e.own}`.includes(` ${whole}`)) return 6;
    if (all) return 5;
    if (words.every((w) => e.own.includes(w) || near(w, e.own))) return e.topic ? 2 : 3;
    return words.every((w) => e.hay.includes(w)) ? 1 : -1;
  };
  return entries
    .map((e, i) => ({ e, i, s: score(e) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.e);
}

/** The typed words in bold inside a title. */
function Marked({ text, q }: { text: string; q: string }) {
  const words = q.trim().split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!words.length) return <>{text}</>;
  return (
    <>
      {text.split(new RegExp(`(${words.join('|')})`, 'gi')).map((t, i) => (i % 2 ? <mark key={i} className="bg-transparent font-bold text-[#456dff] dark:text-[#8ea4ff]">{t}</mark> : t))}
    </>
  );
}

export function SegmentSearch({ lessons, current, canOpen, premium }: { lessons: LessonSummary[]; current: LessonSummary | null; canOpen: (l: LessonSummary) => boolean; premium: string }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [openList, setOpenList] = useState(false);
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();

  const entries = useMemo(() => {
    const out: Entry[] = [];
    for (const l of lessons) {
      const open = canOpen(l);
      const href = open ? `/app/watch/${l.id}` : premium;
      const name = l.topic ? `${l.topic} · ${l.title}` : l.title;
      out.push({ key: `l${l.id}`, title: l.title, sub: l.topic ? `Topic ${l.topic}` : 'Topic', href, open, topic: true, own: norm(l.title), hay: norm(name) });
      for (const p of l.parts ?? []) {
        out.push({ key: `l${l.id}-${p.id}`, title: p.title, sub: name, href: open ? `${href}?part=${encodeURIComponent(p.id)}` : premium, open, topic: false, own: norm(p.title), hay: norm(`${p.title} ${name}`) });
      }
    }
    return out;
    // canOpen changes only with the course's access, which comes with `premium` and the lessons
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessons, premium]);

  const typed = q.trim() !== '';
  const found = useMemo(() => find(entries, q), [entries, q]);
  const hits: Hit[] = useMemo(() => {
    if (typed) return found.slice(0, MAX);
    if (!current) return [];
    const base = `/app/watch/${current.id}`;
    return [
      { key: 'next', title: current.title, sub: current.positionSeconds ? 'Continue this topic' : 'Start the next topic', href: base, open: true, next: true },
      ...(current.parts ?? []).map((p) => ({ key: p.id, title: p.title, sub: current.topic ? `${current.topic} · ${current.title}` : current.title, href: `${base}?part=${encodeURIComponent(p.id)}`, open: true })),
    ];
  }, [typed, found, current]);

  useEffect(() => setAt(0), [q]);
  useEffect(() => {
    if (!openList) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpenList(false);
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [openList]);
  useEffect(() => {
    if (openList) list.current?.children[at]?.scrollIntoView({ block: 'nearest' });
  }, [at, openList]);

  const go = (h?: Hit) => h && navigate(h.href);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!openList) return setOpenList(true);
      if (hits.length) setAt((k) => (k + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (openList) go(hits[at]);
    } else if (e.key === 'Escape') {
      if (q) setQ('');
      else setOpenList(false);
    } else if (e.key === 'Tab') setOpenList(false);
  };
  const shown = openList && (typed || hits.length > 0);

  return (
    <div className="pointer-events-none sticky bottom-0 z-20 -mx-[142px] mt-16 max-md:mx-0 max-md:mt-12 max-sm:bottom-[25.4px] max-sm:mt-16">
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-[220px] bg-[radial-gradient(50%_70%_at_50%_100%,rgba(69,109,255,0.22),rgba(69,109,255,0))]" />
      <div ref={box} className="pointer-events-auto relative mx-auto mb-6 w-[min(457px,100%)] max-sm:mb-0">
        {shown ? (
          <div className="absolute inset-x-0 bottom-[calc(100%+10px)] overflow-hidden rounded-[22px] border-[1.7px] border-[#e5e5e5] bg-white shadow-[0_12px_40px_rgba(24,37,90,0.16)] dark:border-white/15 dark:bg-[#1a1a1a]">
            {typed && !hits.length ? (
              <p className="px-5 py-5 text-center text-sm text-[#6d7971] dark:text-[#a3a3a3] max-sm:text-[19px] max-sm:leading-7" role="status">Nothing called “{q.trim()}” in this course yet.</p>
            ) : (
              <ul ref={list} id={`${id}-list`} role="listbox" aria-label="Segments and topics" className="max-h-[min(340px,45dvh)] overflow-y-auto overscroll-contain p-[6px]">
                {hits.map((h, i) => (
                  <li
                    key={h.key}
                    id={`${id}-${i}`}
                    role="option"
                    aria-selected={i === at}
                    onMouseMove={() => i !== at && setAt(i)}
                    onClick={() => go(h)}
                    className={'flex cursor-pointer items-center gap-3 rounded-[16px] px-3 py-[9px] max-sm:py-3 ' + (i === at ? 'bg-[#f1f4ff] dark:bg-white/[0.08]' : '')}
                  >
                    <span className={'flex h-8 w-8 shrink-0 items-center justify-center rounded-full max-sm:h-11 max-sm:w-11 ' + (h.next ? 'bg-[#456dff] text-white' : 'bg-[#eef1ff] text-[#456dff] dark:bg-white/10 dark:text-[#8ea4ff]')} aria-hidden>
                      {h.open ? (
                        <svg width="10" height="11" viewBox="0 0 9 11"><path d="M0 0v11l9-5.5z" fill="currentColor" /></svg>
                      ) : (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold leading-5 text-[#18251e] dark:text-[#eef2f0] max-sm:text-[20px] max-sm:leading-[26px]"><Marked text={h.title} q={q} /></span>
                      <span className="block truncate text-xs leading-4 text-[#858582] dark:text-[#9a9a9a] max-sm:text-[17px] max-sm:leading-6">{h.sub}{h.open ? '' : ' · Locked'}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
        <label className="flex h-[58px] cursor-text items-center gap-3 rounded-full border-[1.7px] border-[#e5e5e5] bg-white pl-5 pr-2 shadow-[0_8px_30px_rgba(69,109,255,0.14)] transition focus-within:border-[#456dff] dark:border-white/15 dark:bg-[#1a1a1a] dark:focus-within:border-[#8ea4ff] max-sm:h-[70px]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden className="shrink-0 text-[#456dff] dark:text-[#8ea4ff] max-sm:h-[26px] max-sm:w-[26px]"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          {/* phones draw this column at 0.71: 22.6px there is 16px, which iOS needs not to zoom the page */}
          <input
            ref={input}
            value={q}
            onChange={(e) => { setQ(e.target.value); setOpenList(true); }}
            onFocus={() => setOpenList(true)}
            onClick={() => setOpenList(true)}
            onKeyDown={onKey}
            role="combobox"
            aria-expanded={shown}
            aria-controls={`${id}-list`}
            aria-activedescendant={shown && hits.length ? `${id}-${at}` : undefined}
            aria-autocomplete="list"
            aria-label="Search this course's segments and topics"
            placeholder="Search segments and topics"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-base text-[#18251e] outline-none placeholder:text-[#8b8f98] dark:text-white max-sm:text-[22.6px]"
          />
          {q ? (
            <button type="button" aria-label="Clear search" onClick={() => { setQ(''); input.current?.focus(); }} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#6d7971] transition hover:bg-[#f1f2f4] dark:text-[#a3a3a3] dark:hover:bg-white/10 max-sm:h-[56px] max-sm:w-[56px]">
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden><path d="M2 2l12 12M14 2 2 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            </button>
          ) : null}
        </label>
      </div>
    </div>
  );
}
