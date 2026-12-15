// The public pages' header and footer (2026-12-08, user: "agency level"): one bar and one footer for
// /courses, /programs/:slug and the other signed-out pages, matching the static landing's
// (.ll-nav / .ll-foot in src/landing/live-landing.css) so moving between them feels like one site.
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { WHATSAPP_URL } from '../lib/contact';
import { SITE } from '../lib/seo';

export const TAGLINE = 'Short lectures. Every topic. Every past question.';

export function SiteHeader() {
  const { user, logout } = useAuth();
  const onCourses = useLocation().pathname === '/courses'; // no link to the page you are on (2026-12-09, user)
  const link = ({ isActive }: { isActive: boolean }) =>
    'text-[15px] font-medium transition-colors ' + (isActive ? 'text-[#0f1713] dark:text-white' : 'text-[#3f423b] hover:text-[#0f1713] dark:text-[#a3ada8] dark:hover:text-white');
  return (
    <header className="sticky top-0 z-40 border-b border-[#e6e8e1] bg-white/90 backdrop-blur-md backdrop-saturate-150 dark:border-[#1f1f1f] dark:bg-[#111113]/90">
      <div className="mx-auto flex h-16 w-[min(1216px,calc(100%-32px))] items-center gap-7 max-sm:h-14 max-sm:gap-4">
        <Link to="/" reloadDocument aria-label={`${SITE} home`} className="shrink-0">
          <img src="/brand-logo.svg" width={184} height={47} alt="" className="h-auto w-[240px] dark:brightness-0 dark:invert max-sm:w-[160px]" />
        </Link>
        <span className="flex-1" />
        <nav aria-label="Main" className="flex items-center gap-7 max-sm:gap-4">
          {onCourses ? null : <NavLink to="/courses" className={(s) => link(s) + ' max-sm:hidden'}>Courses</NavLink>}
          {/* Games tab hidden (2026-12-14, user): games open from each topic. */}
          {user ? (
            <>
              <Link to="/app/topics" className="text-[15px] font-medium text-[#0f1713] dark:text-white max-sm:text-[14px]">My learning</Link>
              <button type="button" onClick={() => void logout()} className="cursor-pointer text-[15px] font-medium text-[#3f423b] hover:text-[#0f1713] dark:text-[#a3ada8] max-sm:hidden">
                Sign out
              </button>
            </>
          ) : (
            <>
              {/* One action (2026-12-09, user): Sign in as the blue button; no "Sign up free". */}
              <Link
                to="/login"
                className="inline-flex h-10 items-center rounded-[10px] bg-[#1d57fd] px-5 text-[14px] font-semibold text-white shadow-[0_8px_20px_-8px_rgba(29,87,253,.7)] transition hover:brightness-110 max-sm:h-9 max-sm:px-4 max-sm:text-[13px]"
              >
                Sign in
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

const SOCIAL = [
  { href: WHATSAPP_URL, label: 'WhatsApp', icon: '/app/course-detail-social-whatsapp.svg', size: 22 },
  { href: 'https://www.facebook.com/nanosyllabus', label: 'Facebook', icon: '/app/course-detail-social-facebook.svg', size: 22 },
  { href: 'https://www.instagram.com/nanosyllabus', label: 'Instagram', icon: '/app/course-detail-social-instagram.svg', size: 20 },
  { href: 'https://www.linkedin.com/company/nanosyllabus', label: 'LinkedIn', icon: '/app/course-detail-social-linkedin.svg', size: 20 },
];

export function SiteFooter({ className = '' }: { className?: string }) {
  return (
    <footer className={'mx-auto flex w-[min(1216px,calc(100%-32px))] items-center justify-between gap-4 border-t border-[#e6e8e1] py-7 dark:border-[#1f1f1f] max-sm:py-5 ' + className}>
      <Link to="/" reloadDocument aria-label={`${SITE} home`} className="flex items-center">
        <img src="/app/course-detail-footer-logo.svg" width={138} height={22} alt="" className="h-[22px] w-[138px] dark:brightness-0 dark:invert max-sm:h-[18px] max-sm:w-[113px]" />
      </Link>
      <p className="m-0 text-[14px] text-[#5b5e55] dark:text-[#a3a3a3] max-md:hidden">{TAGLINE}</p>
      <div className="flex items-center gap-4" aria-label="Social media">
        {SOCIAL.map((s) => (
          <a key={s.label} href={s.href} target="_blank" rel="noopener" aria-label={s.label} className="flex opacity-80 transition hover:opacity-100">
            <img src={s.icon} width={s.size} height={s.size} alt="" className="h-[20px] w-[20px] dark:invert" />
          </a>
        ))}
      </div>
    </footer>
  );
}
