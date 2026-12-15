// "Get the app" (2026-12-14, user on iPhone: "suggest the pwa above to download too" + "the full screen is not taking
// full screen"). iPhone Safari never lets a web page hide its own bars (only a bare <video> goes truly full screen);
// added to the Home Screen the site opens as an app with no Safari bars, so a lesson gets the whole screen.
// - Android / Chrome: the browser's own install prompt (`beforeinstallprompt`, caught at startup in main.tsx).
// - iPhone / iPad: there is no prompt, so the banner shows the two Safari steps (Share → Add to Home Screen).
// Shown on phones and tablets only, never inside the installed app; "Not now" hides it for a week.
import { useEffect, useState } from 'react';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
declare global {
  interface Window { __nsInstall?: InstallEvent | null }
}

const HIDE_KEY = 'ns-install-hidden-until';
const WEEK = 7 * 24 * 3600 * 1000;

/** Call once at startup: keeps Chrome's install prompt for the banner's button. */
export function catchInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    window.__nsInstall = e as InstallEvent;
    window.dispatchEvent(new Event('ns-install-ready'));
  });
  window.addEventListener('appinstalled', () => {
    window.__nsInstall = null;
    window.dispatchEvent(new Event('ns-install-ready'));
  });
}

export const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isTouchDevice = () => matchMedia('(pointer: coarse)').matches;
const hiddenNow = () => {
  try { return Number(localStorage.getItem(HIDE_KEY)) > Date.now(); } catch { return false; }
};

export function InstallBanner() {
  const [prompt, setPrompt] = useState<InstallEvent | null | undefined>(() => window.__nsInstall);
  const [hidden, setHidden] = useState(hiddenNow);
  const [steps, setSteps] = useState(false);
  useEffect(() => {
    const on = () => setPrompt(window.__nsInstall);
    window.addEventListener('ns-install-ready', on);
    return () => window.removeEventListener('ns-install-ready', on);
  }, []);
  const ios = isIOS();
  if (hidden || isStandalone() || !isTouchDevice() || (!ios && !prompt)) return null;

  const hide = () => {
    try { localStorage.setItem(HIDE_KEY, String(Date.now() + WEEK)); } catch { /* private mode */ }
    setHidden(true);
  };
  const install = async () => {
    if (ios) { setSteps(true); return; }
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
    window.__nsInstall = null;
    setPrompt(null);
    if (outcome === 'accepted') setHidden(true);
  };

  return (
    <>
      <div className="mx-auto mt-3 flex w-[min(1030px,100%-24px)] items-center gap-3 rounded-2xl border border-[#dfe5ff] bg-[#f4f6ff] px-3 py-[10px] dark:border-white/10 dark:bg-white/[0.04]" role="region" aria-label="Get the app">
        <img src="/icon-192.png" alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-[10px] border border-black/5" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-[14px] font-semibold text-[#16171b] dark:text-white">Get the Nano Syllabus app</p>
          <p className="mt-[2px] text-[12.5px] text-[#5d6478] dark:text-[#a3a3a3]">Full-screen lessons, right from your home screen</p>
        </div>
        <button type="button" onClick={install} className="shrink-0 rounded-full bg-[#456dff] px-4 py-2 text-[13.5px] font-semibold text-white shadow-[0_2px_0_#2e4ec3] active:translate-y-px">Install</button>
        <button type="button" onClick={hide} aria-label="Not now" className="-mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-[#8a8f9c] hover:bg-black/5 dark:hover:bg-white/10">
          <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden><path d="M2 2l12 12M14 2 2 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
      </div>
      {steps && <IosSteps onClose={() => setSteps(false)} />}
    </>
  );
}

const ShareIcon = () => (
  <svg width="18" height="22" viewBox="0 0 18 22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="inline align-[-4px]">
    <path d="M9 13V1M5 5l4-4 4 4M6 8H3a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-3" />
  </svg>
);
const AddIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden className="inline align-[-4px]">
    <rect x="2" y="2" width="16" height="16" rx="4" /><path d="M10 6v8M6 10h8" />
  </svg>
);

const MenuIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="inline align-[-4px]"><path d="M3 6h14M3 10h14M3 14h9" /></svg>
);
/** Safari 26+ (iOS 26) moved Share off the bar, behind ≡ at the left of the address box (user's iPhone 2026-12-14). */
const newSafari = () => Number(/Version\/(\d+)/.exec(navigator.userAgent)?.[1] ?? 0) >= 26;
const MoreIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden className="inline align-[-4px]"><circle cx="4" cy="10" r="1.8" fill="currentColor" /><circle cx="10" cy="10" r="1.8" fill="currentColor" /><circle cx="16" cy="10" r="1.8" fill="currentColor" /></svg>
);

/**
 * iPhone: how to add the site to the Home Screen. Safari lets no website do it itself (no install prompt on iOS), so
 * the steps say where to tap, for both Safari bars (older: Share ⬆︎ in the bar; iOS 26: Share behind ⋯ / the menu),
 * and an arrow bounces down at Safari's bar under the page (2026-12-14, user: "can't it do itself").
 */
export function IosSteps({ onClose }: { onClose: () => void }) {
  const step = 'flex items-center gap-3 rounded-2xl bg-[#f4f6ff] px-3 py-3 dark:bg-white/5';
  const n = 'grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#456dff] text-[13px] text-white';
  const menu = newSafari();
  return (
    <div className="fixed inset-0 z-[120] flex flex-col items-center justify-end bg-black/50 px-3 pt-3" role="dialog" aria-modal="true" aria-label="Add to Home Screen" onClick={onClose}>
      <div className="w-full max-w-[420px] rounded-3xl bg-white p-5 text-[#16171b] shadow-2xl dark:bg-[#1b1b1f] dark:text-white" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3">
          <img src="/icon-192.png" alt="" width={48} height={48} className="h-12 w-12 rounded-xl border border-black/5" />
          <div>
            <p className="text-[17px] font-semibold">Add to Home Screen</p>
            <p className="text-[13px] text-[#5d6478] dark:text-[#a3a3a3]">iPhone asks you to do it yourself, in a few taps</p>
          </div>
        </div>
        <ol className="mt-4 grid gap-2 text-[15px] leading-snug">
          <li className={step}><b className={n}>1</b>{menu
            ? <span>Tap <span className="text-[#456dff]"><MenuIcon /></span> at the <b>left of the address</b> below (not the address itself), then <b>Share</b> <span className="text-[#456dff]"><ShareIcon /></span></span>
            : <span>Tap <b>Share</b> <span className="text-[#456dff]"><ShareIcon /></span> in Safari&apos;s bar below <span className="text-[13px] text-[#5d6478] dark:text-[#a3a3a3]">(or <MoreIcon /> then Share)</span></span>}</li>
          <li className={step}><b className={n}>2</b><span>Scroll down, tap <b>Add to Home Screen</b> <AddIcon /> <span className="text-[13px] text-[#5d6478] dark:text-[#a3a3a3]">(or <b>View More</b> first)</span></span></li>
          <li className={step}><b className={n}>3</b><span>Tap <b>Add</b>, then open <b>Nano Syllabus</b> from your home screen</span></li>
        </ol>
        <button type="button" onClick={onClose} className="mt-4 h-12 w-full rounded-full bg-[#456dff] text-[15px] font-semibold text-white shadow-[0_3px_0_#2e4ec3]">Got it</button>
      </div>
      {/* the arrow points where to tap: ≡ sits about a quarter in from the left on Safari 26, Share mid-bar before */}
      <div className={`pointer-events-none flex w-full max-w-[420px] flex-col pb-[max(4px,env(safe-area-inset-bottom))] pt-2 text-white ${menu ? 'items-start pl-[18%]' : 'items-center'}`} aria-hidden>
        <span className="-ml-6 text-[12.5px] font-semibold drop-shadow">{menu ? 'Tap ≡ down here' : 'Share is down here'}</span>
        <svg width="34" height="34" viewBox="0 0 24 24" className="animate-bounce drop-shadow" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v15M5 12l7 7 7-7" /></svg>
      </div>
    </div>
  );
}
