// Shared signed-in navigation: the Figma top bar (Home · Topics · You).
// Desktop shows the Nano Syllabus wordmark, 16.973px labels and the active
// underline; mobile swaps to the NS mark and keeps the same three links inline
// (no floating bottom bar).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Home } from '../lib/types';
import { usePrograms } from '../data/curriculum';
import { getTheme, onTheme, setTheme, type Theme } from './theme';

const HouseIcon = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 12.4526 12.4526" fill="none" stroke="currentColor" strokeWidth="1.17972" strokeLinecap="round" className={className} aria-hidden="true">
    <path d="M7.78344 10.8956V6.74467C7.78344 6.60706 7.72877 6.47509 7.63146 6.37779C7.53416 6.28048 7.40219 6.22582 7.26458 6.22582H5.18914C5.05153 6.22582 4.91955 6.28048 4.82225 6.37779C4.72494 6.47509 4.67028 6.60706 4.67028 6.74467V10.8956M1.55712 5.18834C1.55708 5.03739 1.58998 4.88825 1.65352 4.75132C1.71705 4.61439 1.8097 4.49297 1.92499 4.39553L5.55701 1.28237C5.74431 1.12407 5.98162 1.03722 6.22686 1.03722C6.47209 1.03722 6.7094 1.12407 6.8967 1.28237L10.5287 4.39553C10.644 4.49297 10.7367 4.61439 10.8002 4.75132C10.8637 4.88825 10.8966 5.03739 10.8966 5.18834V9.85808C10.8966 10.1333 10.7873 10.3972 10.5927 10.5919C10.398 10.7865 10.1341 10.8958 9.85887 10.8958H2.59484C2.31962 10.8958 2.05567 10.7865 1.86106 10.5919C1.66645 10.3972 1.55712 10.1333 1.55712 9.85808V5.18834Z" />
  </svg>
);
const LayersIcon = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 12.4526 12.4526" fill="none" stroke="currentColor" strokeWidth="1.17972" strokeLinecap="round" className={className} aria-hidden="true">
    <path d="M10.3776 7.41195L11.1559 7.85039C11.2358 7.89564 11.3022 7.96127 11.3484 8.04057C11.3947 8.11987 11.419 8.21001 11.419 8.3018C11.419 8.39358 11.3947 8.48372 11.3484 8.56302C11.3022 8.64233 11.2358 8.70795 11.1559 8.75321L6.74517 11.2801C6.5874 11.3711 6.40844 11.4191 6.22626 11.4191C6.04408 11.4191 5.86511 11.3711 5.70734 11.2801L1.29657 8.75321C1.21671 8.70795 1.15029 8.64233 1.10407 8.56302C1.05786 8.48372 1.03351 8.39358 1.03351 8.3018C1.03351 8.21001 1.05786 8.11987 1.10407 8.04057C1.15029 7.96127 1.21671 7.89564 1.29657 7.85039L2.07494 7.41195M6.74517 7.12916C6.5874 7.22024 6.40844 7.26819 6.22626 7.26819C6.04408 7.26819 5.86511 7.22024 5.70734 7.12916L1.29657 4.6023C1.21671 4.55705 1.15029 4.49142 1.10407 4.41212C1.05786 4.33282 1.03351 4.24268 1.03351 4.15089C1.03351 4.05911 1.05786 3.96897 1.10407 3.88967C1.15029 3.81036 1.21671 3.74474 1.29657 3.69948L5.70734 1.17263C5.86511 1.08155 6.04408 1.0336 6.22626 1.0336C6.40844 1.0336 6.5874 1.08155 6.74517 1.17263L11.1559 3.69948C11.2358 3.74474 11.3022 3.81036 11.3484 3.88967C11.3947 3.96897 11.419 4.05911 11.419 4.15089C11.419 4.24268 11.3947 4.33282 11.3484 4.41212C11.3022 4.49142 11.2358 4.55705 11.1559 4.6023L6.74517 7.12916Z" />
  </svg>
);
const UserIcon = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 12.4526 12.4526" fill="none" stroke="currentColor" strokeWidth="1.17972" strokeLinecap="round" className={className} aria-hidden="true">
    <path d="M6.22671 6.74515C7.65936 6.74515 8.82075 5.58365 8.82075 4.15086C8.82075 2.71806 7.65936 1.55656 6.22671 1.55656C4.79406 1.55656 3.63267 2.71806 3.63267 4.15086C3.63267 5.58365 4.79406 6.74515 6.22671 6.74515ZM6.22671 6.74515C7.32748 6.74515 8.38317 7.18248 9.16153 7.96092C9.93989 8.73936 10.3772 9.79515 10.3772 10.896M6.22671 6.74515C5.12594 6.74515 4.07025 7.18248 3.29189 7.96092C2.51353 8.73936 2.07625 9.79515 2.07625 10.896" />
  </svg>
);

/** The small sparkle that sits after the points. */
export const Sparkles = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 12.7645 12.7645" fill="none" stroke="currentColor" strokeWidth="1.27645" strokeLinecap="round" className={className} aria-hidden="true">
    <path d="M10.6375 1.06432V3.19166M11.7013 2.12799H9.57369M5.85941 1.49747C5.8822 1.37547 5.94695 1.26528 6.04244 1.18599C6.13793 1.10669 6.25814 1.06329 6.38227 1.06329C6.5064 1.06329 6.62661 1.10669 6.7221 1.18599C6.81759 1.26528 6.88234 1.37547 6.90513 1.49747L7.46415 4.45341C7.50386 4.66357 7.606 4.85687 7.75724 5.0081C7.90849 5.15933 8.10182 5.26146 8.312 5.30116L11.2683 5.86012C11.3903 5.8829 11.5005 5.94764 11.5798 6.04312C11.6591 6.1386 11.7025 6.2588 11.7025 6.38291C11.7025 6.50702 11.6591 6.62722 11.5798 6.7227C11.5005 6.81818 11.3903 6.88291 11.2683 6.9057L8.312 7.46466C8.10182 7.50436 7.90849 7.60649 7.75724 7.75772C7.606 7.90895 7.50386 8.10225 7.46415 8.31241L6.90513 11.2683C6.88234 11.3903 6.81759 11.5005 6.7221 11.5798C6.62661 11.6591 6.5064 11.7025 6.38227 11.7025C6.25814 11.7025 6.13793 11.6591 6.04244 11.5798C5.94695 11.5005 5.8822 11.3903 5.85941 11.2683L5.30039 8.31241C5.26068 8.10225 5.15854 7.90895 5.0073 7.75772C4.85605 7.60649 4.66272 7.50436 4.45254 7.46466L1.49625 6.9057C1.37423 6.88291 1.26403 6.81818 1.18473 6.7227C1.10542 6.62722 1.06201 6.50702 1.06201 6.38291C1.06201 6.2588 1.10542 6.1386 1.18473 6.04312C1.26403 5.94764 1.37423 5.8829 1.49625 5.86012L4.45254 5.30116C4.66272 5.26146 4.85605 5.15933 5.0073 5.0081C5.15854 4.85687 5.26068 4.66357 5.30039 4.45341L5.85941 1.49747ZM3.1909 10.6374C3.1909 11.2248 2.71462 11.701 2.12711 11.701C1.53959 11.701 1.06331 11.2248 1.06331 10.6374C1.06331 10.0499 1.53959 9.57368 2.12711 9.57368C2.71462 9.57368 3.1909 10.0499 3.1909 10.6374Z" />
  </svg>
);
/** The energy bolt shown beside the points. */
export const Bolt = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 13.4028 19.1468" className={className} aria-hidden="true">
    <path d="M1.2656 8.51247L4.93612 3.62179C6.88812 1.03803 7.85946 -0.253843 8.54126 0.0414436C9.22306 0.33673 8.91484 1.92389 8.26106 5.08899L8.2237 5.292C8.01823 6.30705 7.91549 6.8238 8.19569 7.16523C8.47588 7.50665 8.9989 7.49742 10.0636 7.49742H10.652C12.2678 7.49742 13.071 7.49742 13.3325 8.00495C13.5941 8.51247 13.1084 9.14918 12.1557 10.4411L8.41984 15.4517C6.4585 18.0908 5.46848 19.4012 4.78668 19.1059C4.10488 18.8106 4.43177 17.205 5.08555 13.9937L5.15093 13.6615C5.35641 12.6465 5.45914 12.1297 5.17895 11.7883C4.89876 11.4469 4.37573 11.4561 3.311 11.4561H2.75996C1.13485 11.4561 0.33163 11.4561 0.0701172 10.9486C-0.191395 10.4411 0.294271 9.79512 1.2656 8.50324" fill="currentColor" />
  </svg>
);
const MenuIcon = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 17.8704 12.1263" className={className} aria-hidden="true">
    <path d="M0 0H17.8704V2.02105H0V0ZM0 5.05263H17.8704V7.07368H0V5.05263ZM0 10.1053H17.8704V12.1263H0V10.1053Z" fill="currentColor" />
  </svg>
);

type Item = { to: string; label: string; icon: (p: { className?: string }) => ReactNode; match: (p: string) => boolean };
const items: Item[] = [
  { to: '/app', label: 'Home', icon: HouseIcon, match: (p) => p === '/app' },
  { to: '/app/topics', label: 'Topics', icon: LayersIcon, match: (p) => p.startsWith('/app/topics') || p.startsWith('/app/courses') || p.startsWith('/courses') },
  { to: '/app/you', label: 'You', icon: UserIcon, match: (p) => p.startsWith('/app/you') },
];

/** Points shown in the bar: 10 for every lesson finished. */
export function usePoints() {
  const { data } = useQuery<Home>('home', '/api/me/home');
  return { points: (data?.completedTotal ?? 0) * 10, streak: data?.streak ?? 0 };
}

export function NavStats() {
  const { points, streak } = usePoints();
  return (
    <div className="flex items-center gap-[17.87px]">
      <span className="flex items-center gap-[5.106px] text-[12px] leading-[16px] tracking-[0.12px] text-[#18251e] dark:text-[#dae7e0]" title={`${points} points`}>
        {points}
        <span className="flex h-[22.338px] w-[20.423px] items-center justify-center">
          <Sparkles className="h-[12.765px] w-[12.765px] text-[#1f9d55] dark:text-[#23b261]" />
        </span>
      </span>
      <span className="flex items-center text-[#ffc800] dark:text-[#ffcd19]" title={streak ? `${streak}-day streak` : 'Learn today to start a streak'}>
        <Bolt className="h-[19.147px] w-[13.403px]" />
        <span className="sr-only">{streak ? `${streak}-day streak` : 'No streak yet'}</span>
      </span>
    </div>
  );
}

function Menu() {
  const PROGRAMS = usePrograms();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const [theme, setLocal] = useState<Theme>(getTheme);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => onTheme(setLocal), []);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  const row = 'flex h-16 w-full cursor-pointer items-center px-[18px] text-left text-[15px] text-[#1a1a1a] transition hover:bg-black/[0.04] dark:text-white dark:hover:bg-white/[0.06]';
  const go = (to: string) => { setOpen(false); navigate(to); };
  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        aria-label="Menu"
        aria-expanded={open}
        onClick={() => { setOpen((o) => !o); setSettings(false); }}
        className="relative flex h-full w-[17.87px] cursor-pointer items-center justify-center text-[#6d7971] before:absolute before:inset-y-0 before:-inset-x-[9px] before:content-[''] dark:text-[#8c948f]"
      >
        <MenuIcon className="h-[12.126px] w-[17.87px]" />
      </button>
      {open ? (
        <div className="absolute right-0 top-[calc(100%+10px)] z-50 w-[251px]">
          <span className="absolute -top-[7px] right-[10px] h-0 w-0 border-x-[8px] border-b-[8px] border-x-transparent border-b-white dark:border-b-[#1f1f1f]" aria-hidden />
          <div role="menu" className="overflow-hidden rounded-xl bg-white shadow-[0_12px_32px_rgba(0,0,0,0.14)] ring-1 ring-black/[0.06] dark:bg-[#1f1f1f] dark:shadow-[0_12px_32px_rgba(0,0,0,0.28)] dark:ring-0 [&>*+*]:border-t [&>*+*]:border-black/[0.06] dark:[&>*+*]:border-white/[0.06]">
            {user?.role === 'teacher' || user?.role === 'admin' ? <button role="menuitem" className={row} onClick={() => go('/app/teach')}>Teach</button> : null}
            {user?.role === 'admin' ? <button role="menuitem" className={row} onClick={() => go('/app/admin')}>Admin</button> : null}
            <button role="menuitem" className={row} aria-expanded={settings} onClick={() => setSettings((s) => !s)}>Settings</button>
            {settings ? (
              <div className="flex items-center justify-between px-[18px] py-3 text-sm text-[#555] dark:text-white/80">
                <span>
                  Course
                  <span className="ml-2 font-semibold text-[#1a1a1a] dark:text-white">{PROGRAMS.find((p) => p.slug === user?.program)?.short ?? PROGRAMS.find((p) => !p.soon)?.short}</span>
                </span>
                <button type="button" onClick={() => go('/courses')} className="cursor-pointer rounded-md bg-black/[0.06] px-3 py-1 text-xs text-[#1a1a1a] hover:bg-black/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/20">
                  Change
                </button>
              </div>
            ) : null}
            {settings ? (
              <div className="flex items-center justify-between px-[18px] py-3 text-sm text-[#555] dark:text-white/80">
                Theme
                <span className="flex rounded-lg bg-black/[0.06] p-0.5 dark:bg-white/10">
                  {(['light', 'dark'] as const).map((t) => (
                    <button key={t} type="button" onClick={() => setTheme(t)} className={'cursor-pointer rounded-md px-3 py-1 text-xs capitalize ' + (theme === t ? 'bg-white text-[#1f1f1f] shadow-sm' : 'text-[#555] dark:text-white/80')}>
                      {t}
                    </button>
                  ))}
                </span>
              </div>
            ) : null}
            <a role="menuitem" className={row} href="/">About</a>
            <a role="menuitem" className={row} href="mailto:contact@nanosyllabus.com?subject=Help%20with%20Nano%20Syllabus">Help</a>
            <button role="menuitem" className={row} onClick={() => { setOpen(false); void logout().then(() => window.location.assign('/')); }}>Log out</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Mobile link: icon + 10.486px label + the 2.622px underline. */
function MobileLink({ item }: { item: Item }) {
  const { pathname } = useLocation();
  const on = item.match(pathname);
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      aria-current={on ? 'page' : undefined}
      className={
        'relative flex h-[48px] items-center gap-[5.899px] px-[3.277px] text-[10.486px] leading-[15.73px] transition ' +
        (on ? 'font-semibold text-[#302e2e] dark:text-white' : 'font-medium text-[#5c665f] dark:text-[#8c948f]')
      }
    >
      <Icon className={'h-[12.453px] w-[12.453px] shrink-0 ' + (on ? 'text-[#302e2e] dark:text-white' : 'text-[#6d7971] dark:text-[#8c948f]')} />
      {item.label}
      {on ? <span className="absolute inset-x-0 bottom-[5.97px] h-[2.622px] rounded-[1.311px] bg-[#302e2e] dark:bg-white" aria-hidden /> : null}
    </Link>
  );
}

/** Desktop link: 20.155px icon + 16.973px label + the 4.243px underline. */
function DesktopLink({ item }: { item: Item }) {
  const { pathname } = useLocation();
  const on = item.match(pathname);
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      aria-current={on ? 'page' : undefined}
      className={
        'relative flex h-full items-center gap-[7px] px-[4px] text-[14px] leading-[20px] transition lg:gap-[9.547px] lg:px-[5.304px] lg:text-[16.973px] lg:leading-[25.459px] ' +
        (on ? 'font-semibold text-[#302e2e] dark:text-white' : 'font-medium text-[#5c665f] hover:text-[#302e2e] dark:text-[#8c948f] dark:hover:text-white')
      }
    >
      <Icon className={'h-[17px] w-[17px] shrink-0 lg:h-[20.155px] lg:w-[20.155px] ' + (on ? 'text-[#302e2e] dark:text-white' : 'text-[#6d7971] dark:text-[#8c948f]')} />
      {item.label}
      {on ? <span className="absolute inset-x-0 bottom-[1px] h-[3px] rounded-[1.5px] bg-[#302e2e] dark:bg-white lg:bottom-[0.82px] lg:h-[4.243px] lg:rounded-[2.122px]" aria-hidden /> : null}
    </Link>
  );
}

export function TopNav() {
  return (
    <header className="sticky top-0 z-40 h-[48px] border-b border-[#e2ede5] bg-white sm:h-[60px] dark:border-[#1b2c20] dark:bg-[#141414]">
      {/* Mobile: NS mark + inline links + menu, all inside 315px. */}
      <div className="mx-auto flex h-[48px] w-[315px] max-w-[calc(100%-24px)] items-center justify-between sm:hidden">
        <Link to="/app/topics" aria-label="Nano Syllabus" className="inline-flex shrink-0 items-center">
          <img src="/app/ns-mark.svg" width={33} height={32} alt="" className="h-[32px] w-[33px] dark:brightness-0 dark:invert" />
        </Link>
        <nav className="flex items-center gap-[19.59px]" aria-label="Main">
          {items.map((it) => <MobileLink key={it.to} item={it} />)}
        </nav>
        <Menu />
      </div>
      {/* Desktop: 1168px content, wordmark and 60px bar. */}
      <div className="mx-auto hidden h-[60px] w-[min(1168px,100%-48px)] items-center justify-between sm:flex">
        <div className="flex h-full items-center gap-[24px] lg:gap-[50.918px]">
          <Link to="/app/topics" aria-label="Nano Syllabus" className="inline-flex shrink-0 items-center">
            <img src="/app/ns-wordmark.svg" width={128} height={20.4255} alt="" className="h-auto w-[104px] dark:brightness-0 dark:invert lg:w-[128px]" />
          </Link>
          <nav className="flex h-full items-center gap-[16px] lg:gap-[38.189px]" aria-label="Main">
            {items.map((it) => <DesktopLink key={it.to} item={it} />)}
          </nav>
        </div>
        <div className="flex items-center gap-[17.87px]">
          <span className="hidden lg:block"><NavStats /></span>
          <Menu />
        </div>
      </div>
    </header>
  );
}

export function TopNavShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-white text-[#16171b] dark:bg-[#141414] dark:text-white">
      <TopNav />
      <main className="flex min-w-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
