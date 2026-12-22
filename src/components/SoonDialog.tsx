// "Find your course" while no course is open (2026-12-22, user: "if course zero … show more navigable and intuitive way
// in the modal"): level → programme → semester, then what happens next: tell me when it's ready, or a free lesson now.
// /courses opens it by itself once per visit; "Notify me" on a course that is coming opens it at that programme.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Play, X } from 'lucide-react';
import type { Program } from '../data/curriculum';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { whatsappWith } from '../lib/contact';
import type { User } from '../lib/types';
import { CoursePicker, rememberSemester, savedSemester } from './CoursePicker';

type Choice = { name: string; place: string; what: string };

function choiceOf(p: Program, no: number | null): Choice {
  const group = p.semesters.find((s) => s.no === no)?.part ?? '';
  const when = !group || p.semesters.length <= 1 ? '' : /^class|^year/i.test(group) && !/part/i.test(group) ? group : `Semester ${no}`;
  return { name: [p.short, when].filter(Boolean).join(' · '), place: p.name, what: [p.short, when].filter(Boolean).join(', ') };
}

/** `start`: the programme to begin at. `known`: it is already theirs, so go straight to what happens next. */
export function SoonDialog({ start, known, onClose }: { start: Program | null; known?: boolean; onClose: () => void }) {
  const { user, setUser } = useAuth();
  const ref = useRef<HTMLDialogElement>(null);
  const done = useRef<HTMLHeadingElement>(null);
  const [from, setFrom] = useState(start);
  const [choice, setChoice] = useState<Choice | null>(() => (start && (known || start.semesters.length <= 1) ? choiceOf(start, known ? savedSemester() : null) : null));
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) {
      d.showModal();
      (d.firstElementChild as HTMLElement | null)?.focus();
    }
  }, []);
  useEffect(() => {
    if (choice) done.current?.focus();
  }, [choice]);

  const pick = (p: Program, no: number | null) => {
    setFrom(p);
    setChoice(choiceOf(p, no));
    if (no != null) rememberSemester(p.slug, no);
    // Signed in: keep it on the account, so their course opens by itself once it is ready.
    if (user && user.program !== p.slug) api<{ user: User }>('/api/me/program', { method: 'PUT', body: { program: p.slug } }).then((r) => setUser(r.user)).catch(() => {});
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      aria-labelledby="soon-title"
      className="m-auto max-h-[calc(90dvh/var(--z,1))] w-[calc(100%-2rem)] max-w-[480px] overflow-y-auto rounded-[20px] border border-border bg-card p-0 text-text-primary shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
    >
      {/* Takes the first focus, so the popup does not open with a ring around the close button. */}
      <div tabIndex={-1} className="relative p-6 pt-12 outline-none sm:p-8 sm:pt-12">
        <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full text-text-secondary transition hover:bg-bg-secondary hover:text-text-primary"><X size={20} /></button>
        {choice ? (
          <div className="grid justify-items-center text-center">
            <span className="rounded-full bg-brand-soft px-4 py-1.5 text-[15px] font-semibold text-brand-text">{choice.name}</span>
            <h1 id="soon-title" ref={done} tabIndex={-1} className="ns-title mt-4 outline-none">We’re making your course</h1>
            <p className="mt-2 text-[15px] leading-6 text-text-secondary">{choice.place && <>{choice.place}. </>}The lessons aren’t open yet. Send us one message and we’ll write to you when they are.</p>
            <a href={whatsappWith(`Hi NanoSyllabus! Please tell me when ${choice.what} is ready.`)} target="_blank" rel="noopener" className="ns-btn ns-btn-lg mt-6 w-full"><MessageCircle size={18} aria-hidden /> Tell me on WhatsApp</a>
            <Link to="/demo" className="ns-btn ns-btn-outline ns-btn-lg mt-3 w-full"><Play size={18} aria-hidden /> Watch a free lesson now</Link>
            <button type="button" onClick={() => setChoice(null)} className="mt-4 px-3 py-2 text-[15px] font-semibold text-brand-text">Change my choice</button>
          </div>
        ) : (
          <CoursePicker busy={false} start={from} onPick={pick} onNone={(l) => { setFrom(null); setChoice({ name: l, place: '', what: `${l} courses`.replace('+2 courses', 'the +2 (Class 11 and 12) course') }); }} titleId="soon-title" eyebrow={(step, of) => `Find your course · Step ${step} of ${of}`} />
        )}
      </div>
    </dialog>
  );
}
