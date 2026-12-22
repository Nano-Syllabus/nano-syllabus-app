// /app/rewards: "Found a bug? Report and get rewards." (Figma 632:1246), reached
// from the top bar's menu (Earn rewards).
//
// The server has no bug-report endpoint yet, so "Send report" opens the
// learner's email app with the report filled in (to SUPPORT). A screenshot
// can't ride along in a mailto: link, so the page asks them to attach it.
// When the server grows POST /api/reports, swap send() for an api() call.
import { useRef, useState, type FormEvent } from 'react';
import { useAuth } from '../lib/auth';
import { SITE, useSeo } from '../lib/seo';

const SUPPORT = 'contact@nanosyllabus.com';

const KINDS: [string, string][] = [
  ['App crash', 'The app closed, froze or showed an error screen.'],
  ['Payment or unlock', 'You paid but a subject did not unlock, or a payment went wrong.'],
  ['Wrong content', 'A wrong answer, formula or solution in a lesson or practice problem.'],
  ['Progress not saving', 'Finished topics, points or your streak did not save.'],
  ['Lesson or video', 'A lesson or video would not load, play or finish.'],
  ['Screen layout', 'Text, buttons or pictures overlap, are cut off or out of place.'],
  ['Something else', 'Any other problem that stops you from studying.'],
];

const STEPS: [string, string][] = [
  ['Send a report', 'Pick the kind of bug and tell us what happened.'],
  ['We check it', 'We confirm the problem meets the requirements.'],
  ['Choose your subject', 'Pick any subject you want, free for 3 months.'],
];

const label = 'text-[14.5px] text-text-primary';
const box = 'w-full rounded-[12px] border-[0.8px] border-solid border-border bg-card text-[15px] text-text-primary outline-none transition placeholder:text-text-muted focus:border-brand';

export default function Rewards() {
  useSeo({ title: `Report a bug · ${SITE}`, noindex: true });
  const { user } = useAuth();
  const [kind, setKind] = useState(2);
  const [where, setWhere] = useState('');
  const [what, setWhat] = useState('');
  const [shot, setShot] = useState<File | null>(null);
  const [sent, setSent] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  function send(e: FormEvent) {
    e.preventDefault();
    const body = [
      `What went wrong: ${KINDS[kind][0]}`,
      `Where: ${where || '-'}`,
      '',
      what || '-',
      '',
      shot ? `Screenshot: ${shot.name} (attached)` : 'Screenshot: none',
      `Account: ${user?.email ?? '-'}`,
      `Page: ${navigator.userAgent}`,
    ].join('\n');
    window.location.href = `mailto:${SUPPORT}?subject=${encodeURIComponent(`Bug report: ${KINDS[kind][0]}`)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  }

  return (
    <div className="mx-auto w-[min(1168px,100%-32px)] pb-20 pt-[42px] leading-[normal] max-sm:pt-[20px]">
      <div className="flex max-w-[1040px] flex-col">
        <h1 className="ns-title">Found a bug? Report and get rewards.</h1>
        <p className="m-0 mt-[3px] max-w-[620px] text-[17px] leading-[26px] text-text-muted max-sm:text-[14px] max-sm:leading-[21px]">
          Report a problem you find in Nano Syllabus. When we confirm it, you choose any one subject, free for 3 months.
        </p>

        <div className="mt-[20px] flex items-start gap-[28px] max-lg:flex-col-reverse max-lg:gap-[20px]">
          <form onSubmit={send} className="flex w-[700px] max-w-full shrink-0 flex-col rounded-[20px] border-[0.8px] border-solid border-border bg-card px-[29px] pb-[24px] pt-[37px] max-sm:px-[16px] max-sm:pt-[22px]">
            <h2 className="m-0 px-[9px] text-[18px] font-semibold text-text-primary max-sm:px-0">What went wrong?</h2>
            <div role="radiogroup" aria-label="What went wrong?" className="mt-[19px] flex flex-wrap gap-[10px]">
              {KINDS.map(([name], i) => (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  aria-checked={kind === i}
                  onClick={() => setKind(i)}
                  className={
                    'h-[40px] cursor-pointer rounded-[20px] border-[0.8px] border-solid px-[18px] text-[15px] transition ' +
                    (kind === i
                      ? 'border-brand bg-brand-soft font-semibold text-brand-text'
                      : 'border-border bg-card text-text-primary hover:border-[#9aa3ba]')
                  }
                >
                  {name}
                </button>
              ))}
            </div>
            <p className="m-0 mt-[20px] flex min-h-[51px] items-center rounded-[12px] border-[0.8px] border-solid border-border bg-bg-secondary px-[19px] py-[10px] text-[14.5px] text-[#3d4a6b] dark:text-white/75">
              <span><b className="font-semibold text-text-primary">{KINDS[kind][0]}.</b> {KINDS[kind][1]}</span>
            </p>

            <hr className="m-0 mt-[21px] border-0 border-t-[0.8px] border-solid border-border" />

            <h2 className="m-0 mt-[29px] px-[9px] text-[18px] font-semibold text-text-primary max-sm:px-0">Tell us what happened</h2>
            <label className="mt-[17px] flex flex-col gap-[6px]">
              <span className={label}>Where did it happen?</span>
              <input value={where} onChange={(e) => setWhere(e.target.value)} placeholder="Physics · Topic 1.2" className={box + ' h-[50px] px-[16px]'} />
            </label>
            <label className="mt-[21px] flex flex-col gap-[6px]">
              <span className={label}>What happened?</span>
              <textarea
                value={what}
                onChange={(e) => setWhat(e.target.value)}
                required
                placeholder="Tell us what you saw and what you expected to see"
                className={box + ' h-[110px] resize-y rounded-[12px] px-[16px] py-[18px]'}
              />
            </label>
            <div className="mt-[21px] flex flex-col gap-[6px]">
              <span className={label}>Screenshot <span className="text-text-muted">(optional)</span></span>
              <button
                type="button"
                onClick={() => file.current?.click()}
                className="flex h-[84px] w-full cursor-pointer items-center justify-center gap-[10px] rounded-[12px] border-[0.8px] border-solid border-border bg-bg-secondary text-[15px] text-brand-text transition hover:bg-bg-secondary"
              >
                <img src="/app/rewards/upload.svg" alt="" className="h-[12px] w-[12px]" />
                {shot ? shot.name : 'Add a screenshot'}
              </button>
              <input ref={file} type="file" accept="image/*" hidden onChange={(e) => setShot(e.target.files?.[0] ?? null)} />
            </div>

            <button type="submit" className="ns-btn mt-[22px] w-full">
              Send report
            </button>
            <p role="status" className="m-0 mt-[19px] text-center text-[13px] text-text-muted">
              {sent
                ? `Your email app should open with the report.${shot ? ' Attach your screenshot before you send it.' : ''} No email app? Write to ${SUPPORT}.`
                : 'Typos and ideas are not part of the gift. Send those as feedback.'}
            </p>
          </form>

          <aside className="flex w-[312px] max-w-full shrink-0 flex-col rounded-[20px] border-[0.8px] border-solid border-border bg-[linear-gradient(152deg,#e6ecff_0%,#f1e9ff_50%,#fff1db_100%)] px-[27px] pb-[25px] pt-[27px] max-lg:w-full dark:bg-[linear-gradient(152deg,#1e2438_0%,#251f33_50%,#2e2719_100%)]">
            <span className="flex h-[52px] w-[52px] items-center justify-center rounded-2xl bg-card">
              <img src="/app/rewards/gift.svg" alt="" className="h-[21.125px] w-[21.667px]" />
            </span>
            <span className="mt-[23px] text-[12.5px] font-semibold tracking-[0.3px] text-brand-text">YOUR GIFT</span>
            <h2 className="m-0 mt-[7px] text-[24px] font-semibold leading-[29px] text-text-primary">Any 1 subject, free for 3 months</h2>
            <p className="m-0 mt-[6px] text-[14px] text-text-muted">You choose the subject.</p>
            <hr className="m-0 mt-[14px] border-0 border-t-[0.8px] border-solid border-[#14214f]/10 dark:border-white/10" />
            <ol className="m-0 mt-[17px] flex list-none flex-col gap-[14px] p-0">
              {STEPS.map(([title, text], i) => (
                <li key={title} className="flex gap-[12px]">
                  <span className="flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-full bg-card text-[13px] font-semibold text-brand-text">{i + 1}</span>
                  <span className="flex flex-col gap-[2px] pt-[2px]">
                    <span className="text-[15px] font-semibold text-text-primary">{title}</span>
                    <span className="text-[13px] leading-[18px] text-text-muted">{text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      </div>
    </div>
  );
}
