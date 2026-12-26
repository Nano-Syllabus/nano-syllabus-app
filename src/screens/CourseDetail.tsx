// /courses/:slug: what the course is, what it costs, what is inside and one way in. Cut down 2026-12-25 (user's ten
// UI rules): the features, "Why choose", contacts and payment blocks said the same on every course or said the price
// again. Every value comes from the course itself.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ErrorBox, NotFound } from '../components/bits';
import { SiteFooter, SiteHeader } from '../components/SiteChrome';
import { api, invalidate, setCached, useQuery } from '../lib/api';
import { useAuth } from '../lib/auth';
import { plural } from '../lib/format';
import { courseSeo } from '../lib/pages';
import { SITE, useSeo } from '../lib/seo';
import type { CourseDetail as Detail } from '../lib/types';
import { Enter } from '../ui/motion';
import { Skeleton, SkeletonRows } from '../ui/Skeleton';
import { rupees } from './Premium';

const W = 'mx-auto w-[min(1168px,100%-32px)]';

export default function CourseDetail() {
  const { slug = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: c, error } = useQuery<Detail>(`course:${slug}`, `/api/courses/${encodeURIComponent(slug)}`);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [openModule, setOpenModule] = useState<string | null>(null);

  useSeo(c ? courseSeo(c) : { title: SITE, noindex: true });

  if (error?.status === 404) return <NotFound />;
  if (error) return <main className="wrap page"><ErrorBox message={error.message} retry={() => location.reload()} /></main>;

  const canOpen = !!c && (c.owned || user?.role === 'admin');
  const paid = !!c && c.pricePaisa > 0;
  const startPath = `/app/courses/${slug}`;

  async function start() {
    if (!c) return;
    if (!user) return navigate(`/login?next=${encodeURIComponent(`/courses/${slug}`)}`);
    if (canOpen) return navigate(startPath);
    if (paid) return navigate(`/app/premium/${c.slug}`);
    setBusy(true);
    setActionError('');
    try {
      await api(`/api/courses/${c.slug}/enroll`, { method: 'POST', body: {} });
      setCached<Detail>(`course:${slug}`, (prev) => ({ ...(prev ?? c), owned: true }));
      invalidate('home', `subject:${slug}/`);
      navigate(startPath);
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const free = c?.subjects.flatMap((s) => s.topics ?? []).find((t) => t.preview && t.lesson)?.lesson;
  const preview = free ? (user ? `/app/watch/${free}` : `/preview/${free}`) : '/demo';

  return (
    <div className="flex min-h-[calc(100dvh/var(--z,1))] flex-col bg-bg-primary font-sans text-text-primary">
      <SiteHeader />

      <section className="relative isolate overflow-hidden bg-brand text-white">
        <div aria-hidden className="absolute left-[calc(50%+78px)] top-[-20px] -z-10 h-[718px] w-[718px] rounded-full bg-[#5b86ff] blur-[93px]" />
        <div className={W + ' flex min-h-[500px] items-center justify-between gap-8 py-14 max-lg:min-h-[440px] max-sm:py-10'}>
          {c ? (
            <Enter className="max-w-[601px]">
              <h1 className="m-0 font-clash text-[clamp(34px,5vw,60px)] font-semibold leading-[1.1] tracking-[-0.01em] [overflow-wrap:anywhere]">{c.title}</h1>
              <p className="mb-0 mt-5 max-w-[527px] text-lg leading-8 text-white/85 max-sm:text-[16px] max-sm:leading-7">{c.tagline || c.description}</p>
              <p className="mb-0 mt-6 text-[17px] font-semibold max-sm:text-[15px]">
                {canOpen ? plural(c.lessonCount, 'lesson') : paid ? `Rs. ${rupees(c.pricePaisa)} for 6 months. Non-refundable.` : 'Free with an account'}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" onClick={() => void start()} disabled={busy} className="ns-btn ns-btn-lg !bg-white !text-brand">
                  {busy ? 'Opening…' : canOpen ? 'Start learning' : paid ? 'Unlock the course' : 'Start free'}
                </button>
                {canOpen ? null : <Link to={preview} className="ns-btn ns-btn-lg !border-white/50 !bg-transparent">Watch a free lesson</Link>}
              </div>
              {actionError ? <p role="alert" className="mb-0 mt-4 text-[15px]">{actionError}</p> : null}
            </Enter>
          ) : <span />}
          <img src="/app/course-hero.webp" fetchPriority="high" width={556} height={424} alt="" className="h-auto w-[480px] shrink-0 max-lg:hidden" />
        </div>
      </section>

      <main className={W + ' max-w-[820px] flex-1 py-16 max-sm:py-10'}>
        <h2 className="m-0 font-clash text-[32px] font-semibold leading-tight max-sm:text-[24px]">What&apos;s inside</h2>
        {!c ? (
          <div aria-busy className="mt-4 grid gap-3"><Skeleton className="h-[48px] rounded-[12px]" /><SkeletonRows n={6} className="h-[60px] rounded-[12px]" /></div>
        ) : (
          <>
            {c.description && c.tagline ? <p className="mb-0 mt-3 text-[16px] leading-7 text-text-secondary">{c.description}</p> : null}
            <ol className="m-0 mt-6 list-none overflow-hidden rounded-[20px] border border-border bg-card p-0">
              {c.subjects.map((s, i) => {
                const open = openModule === s.slug;
                const topics = s.topics ?? [];
                const row = (
                  <>
                    <span className="w-6 shrink-0 text-[15px] tabular-nums text-text-muted">{i + 1}</span>
                    <span className="min-w-0 flex-1 text-[16px] font-medium">{s.title}</span>
                    <span className="shrink-0 text-[14px] text-text-secondary">{s.lessonCount ? plural(s.lessonCount, 'lesson') : 'Coming soon'}</span>
                  </>
                );
                const cls = 'flex min-h-[60px] w-full items-center gap-3 px-5 py-3 text-left max-sm:px-4';
                return (
                  <li key={s.slug} className="border-t border-border first:border-t-0">
                    {topics.length || s.description ? (
                      <button type="button" aria-expanded={open} onClick={() => setOpenModule(open ? null : s.slug)} className={cls + ' cursor-pointer transition hover:bg-bg-secondary'}>
                        {row}
                        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden className={'shrink-0 text-text-muted transition ' + (open ? 'rotate-180' : '')}><path d="m3 5 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
                      </button>
                    ) : (
                      <div className={cls}>{row}</div>
                    )}
                    {open ? (
                      topics.length ? (
                        <ul className="m-0 list-none space-y-2 px-5 pb-5 pl-[56px] text-[15px] text-text-secondary max-sm:pl-[52px]">{topics.map((t) => <li key={t.id}>{t.title}</li>)}</ul>
                      ) : (
                        <p className="m-0 px-5 pb-5 pl-[56px] text-[15px] text-text-secondary max-sm:pl-[52px]">{s.description}</p>
                      )
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
