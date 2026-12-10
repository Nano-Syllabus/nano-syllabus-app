// /app/checkout/:slug, the Figma payment steps (340:7512 → 340:7595 →
// 340:7665; phones 340:8838 / 340:8914). Desktop is laid out at the older
// frame's scale and zoomed by 0.869, which lands every size on the current
// frame (card 473 x 572, headline 48.66px). "Two steps to start learning"
// with the step rail on the left;
// on the right a card that shows the company QR (scan and pay, copy the
// amount and remark), then takes the payment screenshot (here or from a
// phone), then waits for an admin to approve it and congratulates.
// No one reads the screenshot automatically: an admin checks it at
// /app/admin and approving enrolls the learner (server: httpapi/manual.go).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import qrcode from 'qrcode-generator';
import { api, invalidate, prefetch, useQuery } from '../lib/api';
import { useAuth } from '../lib/auth';
import { SITE, useSeo } from '../lib/seo';
import type { CourseDetail } from '../lib/types';
import { comboPath, type Combo } from '../lib/combo';
import { BrandCorner, PayBackdrop, rupees } from './Premium';

type Manual = { id: number; status: 'pending' | 'approved' | 'rejected'; note: string; amountPaisa: number; remark: string; createdAt: string; combo?: string };
type Status = { remark: string; payment: Manual | null };
/** What is being bought: one subject, or a whole semester (/app/checkout/semester/:program/:semester). */
type Item = { title: string; pricePaisa: number; owned: boolean };

const arrow = (
  <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden><path d="M3 11h15M12 5l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

function Rail({ step }: { step: 1 | 2 | 3 }) {
  const dot = (n: 1 | 2 | 3, active: boolean, done: boolean) =>
    active ? (
      <span className="flex h-[54px] w-[54px] items-center justify-center rounded-full bg-[#c5c9f5]">
        <span className="flex h-[42px] w-[42px] items-center justify-center rounded-full bg-[linear-gradient(135deg,#6b8dff,#e0a8f5)] text-xl font-semibold text-[#0e193b] shadow-[0_2px_7px_rgba(69,109,255,0.3)]">{n}</span>
      </span>
    ) : (
      <span className={'mx-1 flex h-[46px] w-[46px] items-center justify-center rounded-full text-xl font-semibold ' + (done ? 'bg-[#e6ebff] text-[#456dff]' : 'bg-[#f7effc] text-[#456dff] dark:bg-white/10')}>
        {done ? <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden><path d="m3.5 9.5 3.5 3.5 7.5-8" fill="none" stroke="#456dff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg> : n}
      </span>
    );
  const label = (text: string, on: boolean) => <span className={'text-base font-medium ' + (on ? 'text-[#16171b] dark:text-white' : 'text-[#62666c] dark:text-[#9a9aa0]')}>{text}</span>;
  return (
    <ol className="relative mt-[44px] space-y-[37px]" aria-label="Payment steps">
      <span aria-hidden className="absolute left-[25px] top-[40px] h-[158px] w-[3px] rounded bg-[linear-gradient(180deg,#747de4,#b5daf0_50%,#e2f7f4)]" />
      <li className="relative flex items-center gap-[13px]" aria-current={step === 1 ? 'step' : undefined}>{dot(1, step === 1, step > 1)}{label('Complete payment', step === 1)}</li>
      <li className="relative flex items-center gap-[17px]" aria-current={step === 2 ? 'step' : undefined}>{dot(2, step === 2, step > 2)}{label('Payment screenshot', step === 2)}</li>
      <li className={'relative flex items-center ' + (step === 3 ? 'gap-[13px]' : 'gap-[17px]')} aria-current={step === 3 ? 'step' : undefined}>{dot(3, step === 3, false)}{label('Access activates', step === 3)}</li>
    </ol>
  );
}

function CopyRow({ text, copy }: { text: string; copy: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex h-12 items-center justify-between gap-2 rounded-[10px] border border-[#eeeef2] bg-white pl-[13px] pr-[9px] dark:border-white/10 dark:bg-[#1c1c1f]">
      <span className="truncate text-sm font-semibold text-[#16171b] dark:text-white">{text}</span>
      <button
        type="button"
        onClick={() => { void navigator.clipboard?.writeText(copy).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }); }}
        className="flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-[7.6px] border border-[#eeeef2] bg-[#fafafc] px-2 text-sm font-semibold text-[#16171b] dark:border-white/10 dark:bg-white/10 dark:text-white"
      >
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><rect x="3" y="3" width="6" height="6" rx="1" fill="none" stroke="currentColor" /><path d="M1 7V1h6" fill="none" stroke="currentColor" /></svg>
        {done ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

function PhoneQR({ url }: { url: string }) {
  const svg = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(url);
    q.make();
    return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }, [url]);
  return <span className="block h-[124px] w-[124px] [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** Shrink a photo to at most 1600px and JPEG, so phone screenshots upload fast. */
async function compress(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => bad(new Error("That file isn't an image we can read. Try a PNG or JPG screenshot."));
      i.src = url;
    });
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * scale);
    c.height = Math.round(img.naturalHeight * scale);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.86);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const navyBtn = 'flex h-[51px] cursor-pointer items-center justify-center gap-[13px] rounded-[13px] bg-[#103d83] text-base font-semibold text-white transition hover:bg-[#164b9e] disabled:cursor-default disabled:opacity-60 max-sm:h-[34.1px] max-sm:gap-[8.55px] max-sm:rounded-[8.82px] max-sm:text-[10.68px] [&>svg]:max-sm:h-[15px] [&>svg]:max-sm:w-[15px]';

export default function Checkout() {
  const { slug = '', program = '', semester = '' } = useParams();
  const path = program ? comboPath(program, Number(semester)) : encodeURIComponent(slug);
  const comboUrl = `/api/combos/${encodeURIComponent(program)}/${encodeURIComponent(semester)}`;
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data, error } = useQuery<CourseDetail | Combo>(program ? `combo:${program}/${semester}` : `course:${slug}`, program ? comboUrl : `/api/courses/${encodeURIComponent(slug)}`);
  const combo = program ? (data as Combo | undefined) : undefined;
  const c: Item | undefined = combo ? { title: combo.name, pricePaisa: combo.pricePaisa, owned: false } : program ? undefined : (data as CourseDetail | undefined);
  const [status, setStatus] = useState<Status | null>(null);
  const [shot, setShot] = useState<{ name: string; data: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  useSeo({ title: `Payment · ${c?.title ?? 'Course'} · ${SITE}`, noindex: true });

  const load = () =>
    api<Status>(program ? comboUrl : `/api/payments/manual?course=${encodeURIComponent(slug)}`).then(setStatus).catch((e: Error) => setErr(e.message));
  useEffect(() => { void load(); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

  const pay = status?.payment;
  // While an admin hasn't looked yet, check back every 20 seconds.
  useEffect(() => {
    if (pay?.status !== 'pending') return;
    const t = setInterval(() => void load(), 20000);
    return () => clearInterval(t);
  }, [pay?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (pay?.status !== 'approved') return;
    if (program) return invalidate('course:', 'courses', 'home', 'combo:');
    invalidate(`course:${slug}`, 'courses', 'home');
    void prefetch(`course:${slug}`, `/api/courses/${encodeURIComponent(slug)}`).catch(() => {});
  }, [pay?.status, slug, program]);

  if (error) return <Navigate to="/app/topics" replace />;
  // A semester with nothing to sell together, and no payment for it to show.
  if (combo && !combo.offered && status && !pay) return <Navigate to={`/app/topics/${program}`} replace />;
  if (!program && c && c.pricePaisa === 0) return <Navigate to="/app/topics" replace />;
  if (!program && c && user?.role === 'admin' && !pay) return <Navigate to={`/app/premium/${slug}`} replace />;

  const approved = pay?.status === 'approved' || Boolean(c?.owned);
  const pending = pay?.status === 'pending';
  const step: 1 | 2 | 3 = approved || pending ? 3 : params.get('step') === '2' ? 2 : 1;
  const paisa = (pending || approved) && pay && (program || !pay.combo) ? pay.amountPaisa : c?.pricePaisa;
  const amount = paisa != null ? `Rs. ${rupees(paisa)}` : '…';
  const remark = status?.remark ?? '…';
  const startHref = program ? `/app/topics/${program}` : `/app/courses/${slug}`;

  async function choose(f: File | undefined) {
    if (!f) return;
    setErr('');
    try {
      setShot({ name: f.name, data: await compress(f) });
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  async function submit() {
    if (!shot) return setErr('Choose the screenshot of your payment first.');
    setBusy(true);
    setErr('');
    try {
      const p = await api<Manual>('/api/payments/manual', { method: 'POST', body: { ...(program ? { program, semester: Number(semester) } : { course: slug }), image: shot.data } });
      setStatus((s) => ({ remark: s?.remark ?? remark, payment: p }));
      invalidate('combo:'); // its subjects wait for this payment now
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  let body: ReactNode;
  if (step === 1) {
    body = (
      <>
        <h3 className="mt-[25.6px] text-xl font-semibold leading-8 max-sm:mt-[17px] max-sm:text-[13.349px] max-sm:leading-[18.689px]">Payment method</h3>
        <div className="mt-[11px] flex h-[57px] items-center rounded-[15px] bg-[#103d83] px-[39px] text-white max-sm:mt-[10.2px] max-sm:h-[38px] max-sm:rounded-[10px] max-sm:px-[26px]">
          <span className="text-base font-semibold max-sm:text-[12.43px]">Mobile Banking</span>
          <span className="mx-[40px] h-8 w-px bg-[#d2d2d2] max-sm:mx-[13px] max-sm:h-[25px]" />
          <span className="flex items-center gap-[9px]" aria-label="Any bank app, eSewa, Khalti and more">
            <span className="flex h-[22px] w-[27px] items-center justify-center rounded-[5px] bg-[#0d335d]">
              <svg width="15" height="14" viewBox="0 0 15 14" aria-hidden><path d="M7.5 1 1 4h13zM2.5 5.5v5M5.5 5.5v5M9.5 5.5v5M12.5 5.5v5M1 12.5h13" fill="none" stroke="#fff" strokeWidth="1.2" /></svg>
            </span>
            <span className="flex h-[22px] w-[27px] items-center justify-center rounded-[5px] bg-[#38c85f] text-sm font-semibold">e</span>
            <span className="flex h-[22px] w-[27px] items-center justify-center rounded-[5px] bg-[#8c3fe8] text-sm font-semibold">K</span>
            <span className="flex h-[22px] w-[27px] items-center justify-center rounded-[5px] border border-[#d9d9d9] text-sm font-semibold">+</span>
          </span>
        </div>
        <div className="mt-[25.6px] flex h-[278px] gap-[11px] rounded-[20.3px] border-[0.95px] border-[#eeeef2] bg-[#fafafc] pb-[20px] pl-[16.8px] pr-[19px] pt-[29px] shadow-[0_10.2px_27.9px_rgba(39,34,62,0.09)] dark:border-white/10 dark:bg-white/[0.04] max-sm:mt-[17px] max-sm:h-auto max-sm:flex-col max-sm:items-center max-sm:gap-[12px] max-sm:border-0 max-sm:bg-transparent max-sm:p-0 max-sm:shadow-none">
          <img src="/app/pay-qr.webp" width={175} height={229} alt="Nano Syllabus Pvt Ltd payment QR, Machhapuchchhre Bank, account 1790994692300010" className="h-[229px] w-[175px] shrink-0 rounded-[4.4px] max-sm:h-[334px] max-sm:w-[307px] max-sm:rounded-[2.94px] max-sm:object-cover max-sm:object-[50%_37%]" />
          <div className="flex min-w-0 flex-1 flex-col pt-[53.5px] max-sm:w-full max-sm:gap-[8px] max-sm:pt-0">
            <h4 className="text-xl font-semibold leading-8 text-[#16171b] dark:text-white max-sm:hidden">Scan and pay</h4>
            <div className="mt-[25.4px] max-sm:mt-0"><CopyRow text={`Amount - ${amount}`} copy={c ? String(c.pricePaisa / 100) : ''} /></div>
            <div className="mt-[10.3px] max-sm:mt-0"><CopyRow text={`Remark - ${remark}`} copy={remark} /></div>
          </div>
        </div>
        <button type="button" className={navyBtn + ' mt-[25.6px] w-full max-sm:mt-[17px]'} onClick={() => setParams({ step: '2' })}>
          Payment complete {arrow}
        </button>
      </>
    );
  } else if (step === 2) {
    body = (
      <>
        <h3 className="mt-[28px] text-xl font-semibold leading-7">Payment Screenshot</h3>
        {pay?.status === 'rejected' ? (
          <p className="mt-3 rounded-[10px] border border-[#f3c4c4] bg-[#fff6f6] px-3 py-2 text-sm text-[#9b2c2c]">Your last screenshot was sent back: {pay.note}</p>
        ) : null}
        <div className="mt-[22px] grid grid-cols-[1fr_199px] gap-[17px] max-sm:grid-cols-1">
          <label
            className="flex h-[262px] cursor-pointer flex-col items-center justify-center rounded-[20px] border-[1.6px] border-[#e5e5ec] bg-[#fafafc] p-3 text-center transition hover:border-[#8c6bff] dark:border-white/15 dark:bg-white/[0.04]"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); void choose(e.dataTransfer.files[0]); }}
          >
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void choose(e.target.files?.[0])} />
            {shot ? (
              <>
                <img src={shot.data} alt="Your payment screenshot" className="max-h-[170px] max-w-full rounded-lg object-contain shadow" />
                <span className="mt-3 max-w-full truncate text-xs text-[#69738e]">{shot.name}</span>
                <span className="mt-1 text-sm font-semibold text-[#6e3cf5]">Choose another</span>
              </>
            ) : (
              <>
                <span className="flex h-[48px] w-[48px] items-center justify-center rounded-[14px] bg-[#efe9ff] text-[#7a4dff]">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 15V3M7 8l5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" /></svg>
                </span>
                <span className="mt-[22px] text-sm font-semibold text-[#16171b] dark:text-white">Upload screenshot</span>
                <span className="mt-[9px] rounded-[7px] bg-[#7a39f5] px-[10px] py-[5px] text-sm font-semibold text-white">Choose file</span>
              </>
            )}
          </label>
          <div className="flex h-[262px] flex-col items-center justify-center rounded-[20px] border-[1.6px] border-[#e5e5ec] bg-white dark:border-white/15 dark:bg-[#1c1c1f] max-sm:hidden">
            <span className="rounded-[10px] border border-[#eeeef2] bg-white p-[13px]">
              <PhoneQR url={`${window.location.origin}/app/checkout/${path}?step=2`} />
            </span>
            <span className="mt-[20px] text-sm font-semibold text-[#16171b] dark:text-white">Scan with phone</span>
          </div>
        </div>
        <p className="mt-[29px] flex items-center gap-2 rounded-[10px] border border-[#e7e8ee] bg-white px-[14px] py-[13px] text-sm text-[#69738e] dark:border-white/10 dark:bg-white/[0.04] dark:text-[#a6a6af]">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
          We check every payment and turn on access, usually within a few hours.
        </p>
        {err ? <p role="alert" className="mt-3 text-sm text-[#c53030]">{err}</p> : null}
        <div className="mt-[29px] flex gap-[21px]">
          <button type="button" onClick={() => setParams({})} className="flex h-[51px] w-[117px] cursor-pointer items-center justify-center gap-2 rounded-[13px] border border-[#e5e5ec] bg-white text-base font-semibold text-[#16171b] transition hover:bg-[#f6f6fa] dark:border-white/15 dark:bg-transparent dark:text-white">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden><path d="M14 8H2M7 3 2 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            Back
          </button>
          <button type="button" className={navyBtn + ' flex-1'} disabled={busy} onClick={() => void submit()}>
            {busy ? 'Sending...' : 'Submit screenshot'} {busy ? null : arrow}
          </button>
        </div>
      </>
    );
  } else if (approved) {
    body = (
      <div className="flex flex-1 flex-col">
        <div className="flex flex-1 flex-col items-center justify-center pt-[60px] text-center max-sm:pt-0">
          <img src="/app/trophy.webp" width={272} height={180} alt="" className="h-auto w-[272px] max-sm:w-[274px]" />
          <h3 className="mt-[50px] text-2xl font-semibold text-[#0e193b] dark:text-white max-sm:mt-[48.8px] max-sm:text-[24.188px] max-sm:leading-[32.25px] max-sm:tracking-[-0.252px] max-sm:text-[#071a3c]">Congratulations!</h3>
          <p className="mt-[12px] text-base text-[#69738e] dark:text-[#a6a6af] max-sm:mt-[10.95px] max-sm:text-[16.125px] max-sm:leading-[24.188px] max-sm:text-[#6e7c8e]">{program ? 'Every subject of the semester is open now.' : 'Your subject access is now active.'}</p>
        </div>
        <button type="button" className={navyBtn + ' mt-[76px] w-full max-sm:mt-[48.9px] max-sm:rounded-[11.78px] max-sm:text-[12px]'} onClick={() => navigate(startHref)}>
          Start learning {arrow}
        </button>
      </div>
    );
  } else {
    body = (
      <div className="flex flex-1 flex-col">
        <div className="flex flex-1 flex-col items-center justify-center pt-[60px] text-center">
          <span className="flex h-[150px] w-[150px] items-center justify-center rounded-full bg-[#eef1ff] dark:bg-white/10">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#456dff" strokeWidth="1.6" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></svg>
          </span>
          <h3 className="mt-[44px] text-2xl font-semibold text-[#0e193b] dark:text-white">Screenshot received</h3>
          <p className="mt-[12px] max-w-[360px] text-base text-[#69738e] dark:text-[#a6a6af]">We're checking your payment. Your access turns on as soon as it's confirmed; this page updates by itself.</p>
        </div>
        <Link to="/app/topics" className={navyBtn + ' mt-[76px] w-full'}>
          Back to topics {arrow}
        </Link>
      </div>
    );
  }

  return (
    <div className="relative isolate min-h-[calc(100dvh/var(--z,1))] overflow-x-hidden px-4 pb-20 text-[#0e193b] dark:text-white max-sm:flex max-sm:flex-col max-sm:items-center max-sm:justify-center max-sm:px-[30px] max-sm:py-[60px]">
      <PayBackdrop mobileWave />
      <BrandCorner mobileHidden />
      {/* Desktop: the frame at 0.869 (see top). Phones (340:8838): no logo, no heading, no card frame. */}
      <div className="mx-auto flex max-w-[1068px] items-start justify-between gap-12 pt-[163.4px] max-lg:flex-col max-lg:items-center max-lg:pt-24 sm:[zoom:0.869] max-sm:w-full max-sm:max-w-[315px] max-sm:pt-0">
        <aside className="mt-[58px] w-[404px] max-lg:mt-0 max-lg:w-full max-lg:max-w-[545px] max-sm:hidden">
          <img src="/app/pay-art.webp" width={299} height={164} alt="" className="h-[159px] w-[299px] object-cover max-lg:hidden" />
          <h1 className="font-clash text-[56px] font-medium leading-[64px] max-lg:text-[38px] max-lg:leading-[46px]">
            Two steps to
            <br />
            start learning
          </h1>
          <div className="max-lg:hidden"><Rail step={step} /></div>
        </aside>
        <section className="flex min-h-[658px] w-[545px] max-w-full flex-col rounded-[25.6px] border-[0.8px] border-[#e7e8ff] bg-white/[0.96] px-[35.2px] pb-[49px] pt-[42.4px] shadow-[0_8px_32px_rgba(140,126,255,0.13)] dark:border-white/10 dark:bg-[#17171a] max-sm:min-h-0 max-sm:w-full max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent max-sm:p-0 max-sm:shadow-none max-sm:dark:bg-transparent">
          <div className={'flex h-10 items-center justify-between gap-4 max-sm:h-[26.7px] ' + (step === 3 && approved ? 'max-sm:hidden' : '')}>
            <h2 className="min-w-0 truncate font-clash text-[32px] font-medium leading-10 max-sm:text-[21.36px] max-sm:leading-[26.7px]">{c?.title ?? ' '}</h2>
            <span className="shrink-0 text-[32.2px] font-semibold leading-10 tracking-[-0.32px] max-sm:text-[21.36px] max-sm:leading-[26.7px] max-sm:tracking-[-0.33px]">{amount}</span>
          </div>
          <span aria-hidden className={'mt-[16.7px] block h-[3.5px] rounded-[4.4px] bg-[linear-gradient(90deg,#51abfd,#e78fe1_53%,#47d77d)] max-sm:mt-[11.2px] max-sm:h-[2.35px] ' + (step === 3 && approved ? 'max-sm:hidden' : '')} />
          {body}
        </section>
      </div>
    </div>
  );
}
