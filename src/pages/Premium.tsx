// /app/premium/:slug, the Figma "Unlock premium" frames (385:2533 desktop,
// 385:298 mobile): the Clash headline, Benefits / Free / Premium comparison,
// and Purchase, which opens the QR payment steps (/app/checkout/:slug).
// /app/premium/semester/:program/:semester is the same page for a whole semester, one subject free.
import { Link, Navigate, useParams } from 'react-router-dom';
import { useQuery } from '../lib/api';
import { useAuth } from '../lib/auth';
import { SITE, useSeo } from '../lib/seo';
import type { CourseDetail } from '../lib/types';
import { comboPath, type Combo } from '../lib/combo';

export const rupees = (paisa: number) => (paisa / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 });

const BENEFITS = [
  '100% syllabus coverage',
  '100% old-question model answers',
  'Complete interactive video explanations',
  'Exam-readiness tracking',
  'Jump ahead and personalized practice',
];

/** The soft page background shared by premium and payment (gradient + wave). */
export function PayBackdrop({ mobileWave = false }: { mobileWave?: boolean }) {
  return (
    <div aria-hidden className={'pointer-events-none fixed inset-0 -z-10 bg-[linear-gradient(150.64deg,#ffffff_25%,#fbfcff_59.8%,#e8e1ff_85%)] dark:bg-[linear-gradient(160deg,#121214_0%,#14151c_55%,#1b1830_100%)]' + (mobileWave ? ' max-sm:bg-[linear-gradient(96deg,#ffffff_16.479%,#fbfcff_61.801%,#e8e1ff_139.37%)]' : '')}>
      <img src="/pay/wave.svg" alt="" width={1519} height={171.705} className={'absolute bottom-0 left-0 h-[171.705px] w-full max-w-none dark:opacity-20' + (mobileWave ? ' max-sm:hidden' : '')} />
      {mobileWave ? <img src="/premium-mobile-wave.svg" alt="" width="381" height="102" className="absolute bottom-0 left-1/2 hidden max-w-none -translate-x-1/2 max-sm:block" /> : null}
    </div>
  );
}

export function BrandCorner({ mobileHidden = false }: { mobileHidden?: boolean }) {
  return (
    <Link to="/app/topics" aria-label="Back to topics" className={'absolute left-[89px] top-[70px] max-md:left-4 max-md:top-4' + (mobileHidden ? ' max-sm:hidden' : '')}>
      <img src="/pay/wordmark.svg" width={256.933} height={41} alt="Nano Syllabus" className="h-[41px] w-[256.933px] max-md:h-auto max-md:w-[160px] dark:brightness-0 dark:invert" />
    </Link>
  );
}

const Cross = ({ index }: { index: number }) => (
  <>
    <img src="/pay/premium-cross.svg" alt="" aria-hidden="true" width="24.426" height="24.426" className="h-[24.426px] w-[24.426px] max-sm:hidden" />
    <img src={`/premium-free-${index + 1}.svg`} alt="" aria-hidden="true" width="17.269" height="17.269" className="hidden max-sm:block" />
  </>
);
const Check = ({ index }: { index: number }) => (
  <>
    <img src={`/pay/premium-check-${index + 1}.svg`} alt="" aria-hidden="true" width="28.497" height="28.497" className="h-[28.497px] w-[28.497px] max-sm:hidden" />
    <img src="/premium-check.svg" alt="" aria-hidden="true" width="20.147" height="20.147" className="hidden max-sm:block" />
  </>
);

export default function Premium() {
  const { slug = '', program = '', semester = '' } = useParams();
  const { user } = useAuth();
  const path = program ? comboPath(program, Number(semester)) : encodeURIComponent(slug);
  const { data, error } = useQuery<CourseDetail | Combo>(
    program ? `combo:${program}/${semester}` : `course:${slug}`,
    program ? `/api/combos/${encodeURIComponent(program)}/${encodeURIComponent(semester)}` : `/api/courses/${encodeURIComponent(slug)}`,
  );
  const combo = program ? (data as Combo | undefined) : undefined;
  const c = program ? undefined : (data as CourseDetail | undefined);
  useSeo({ title: `Premium · ${combo?.name ?? c?.title ?? 'Course'} · ${SITE}`, noindex: true });
  if (error) return <Navigate to="/app/topics" replace />;
  // A payment already on its way shows on the payment page.
  if (combo && !combo.offered) return <Navigate to={`/app/checkout/${path}`} replace />;
  if (c && (c.owned || c.pricePaisa === 0 || user?.role === 'admin')) {
    return <Navigate to={`/app/courses/${slug}`} replace />;
  }
  // Desktop rows: 43.97 tall with a hairline under each (Figma); phones keep their own rules.
  const rowCls = 'flex h-[43.967px] items-center border-b-[0.814px] border-[rgba(231,233,244,0.5)] dark:border-white/10 max-sm:border-b-0 max-sm:border-t max-sm:border-[#e7e9f4]';
  return (
    <div className="relative top-0 isolate flex min-h-[calc(100dvh/var(--z,1))] flex-col items-center justify-center overflow-x-hidden px-4 py-[130px] text-[#0e193b] dark:text-white max-md:pt-24 max-sm:top-[-6px] max-sm:flex max-sm:flex-col max-sm:items-center max-sm:justify-center max-sm:gap-[21px] max-sm:px-[19px] max-sm:py-0">
      <PayBackdrop mobileWave />
      <BrandCorner mobileHidden />
      <h1 className="mx-auto max-w-[684px] text-center font-clash text-[39.082px] font-medium leading-[45.596px] text-[#0e193b] dark:text-white max-sm:mb-0 max-sm:h-[56px] max-sm:w-[319px] max-sm:max-w-full max-sm:font-clash max-sm:text-[24px] max-sm:font-medium max-sm:leading-[24.966px]">
        Unlock the full {program ? 'Semester' : 'Subject'}
        <br />
        experience with <span className="text-[#1870ff] max-sm:bg-[linear-gradient(90deg,#0866ff,#1870ff)] max-sm:bg-clip-text max-sm:text-transparent">Premium</span>
      </h1>
      {combo ? (
        <p className="mx-auto mt-3 max-w-[684px] text-center text-sm text-[#69738e] dark:text-[#a6a6af] max-sm:m-0 max-sm:max-w-[319px] max-sm:text-xs">
          {combo.name}: {combo.courses.map((x) => x.title).join(', ')}. <b className="font-semibold text-[#0e193b] dark:text-white">{combo.courses.find((x) => x.free)?.title} is free.</b>
        </p>
      ) : null}

      <div className="mx-auto mt-[26.869px] flex h-[320.798px] w-[683.12px] max-w-full items-start overflow-x-auto pl-[47.224px] pr-[43.967px] max-sm:mt-0 max-sm:h-auto max-sm:w-[min(337px,100%)] max-sm:max-w-full max-sm:gap-0 max-sm:overflow-visible max-sm:p-0">
        <div className="mt-[20.355px] h-[290.672px] w-[312.656px] flex-none overflow-hidden rounded-l-[27.683px] border-y-[1.221px] border-l-[1.221px] border-white bg-white/70 dark:border-white/10 dark:bg-[#18181a] max-sm:mt-0 max-sm:h-auto max-sm:border-b-0 max-sm:bg-white max-sm:mr-[1.53%] max-sm:min-w-0 max-sm:w-[43.3%] max-sm:flex-none max-sm:overflow-visible max-sm:rounded-l-[19.572px] max-sm:border-l max-sm:border-t max-sm:border-white max-sm:pt-[14.391px]">
          <div className="flex h-[67.579px] items-center border-b-[0.814px] border-[rgba(231,233,244,0.5)] bg-[rgba(245,246,251,0.4)] pl-[30.94px] text-[19.541px] font-semibold leading-[26.055px] tracking-[-0.2036px] text-[#080c17] dark:border-white/10 dark:bg-white/5 dark:text-white max-sm:h-[47.778px] max-sm:border-b max-sm:border-[#e7e9f4] max-sm:bg-[#f5f6fb] max-sm:tracking-normal max-sm:rounded-tl-[19.572px] max-sm:px-[21.874px] max-sm:text-[13.815px] max-sm:leading-[18.42px]">Benefits</div>
          <div className="pt-[3.257px] max-sm:flex max-sm:flex-col max-sm:gap-[9.038px] max-sm:pt-[2.303px]">
            {BENEFITS.map((b, i) => (
              <div key={b} className={rowCls + ' whitespace-nowrap pl-[30.94px] text-[14.656px] leading-[22.798px] text-[#0c0e15] dark:text-[#dfe1ea] max-sm:h-[31.084px] max-sm:px-[21.874px] max-sm:text-[10.361px] max-sm:leading-[12.912px] max-[359px]:px-3 max-[359px]:text-[8.5px] max-[359px]:leading-[10px] max-sm:whitespace-normal ' + (i === 0 ? 'max-sm:border-t-0' : '')}>
                <span className="max-sm:inline-block max-sm:w-[129.119px] max-sm:flex-none max-[359px]:w-[96px]">{b}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-[20.355px] h-[290.672px] w-[128.645px] shrink-0 overflow-hidden rounded-l-[19.541px] bg-[rgba(247,247,252,0.7)] dark:bg-white/[0.04] max-sm:mt-0 max-sm:h-auto max-sm:overflow-visible max-sm:rounded-none max-sm:bg-[#f7f7fc] max-sm:w-[26.82%] max-sm:shrink max-sm:pt-[14.391px]">
          <div className="flex h-[67.579px] items-center justify-center bg-[rgba(232,234,244,0.5)] text-[19.541px] font-semibold leading-[26.055px] tracking-[-0.2036px] text-[#69738e] dark:bg-white/10 max-sm:h-[47.778px] max-sm:bg-[#e8eaf4] max-sm:text-[13.815px] max-sm:tracking-normal">Free</div>
          <div className="pt-[3.257px] max-sm:flex max-sm:flex-col max-sm:gap-[9.167px] max-sm:pt-[2.303px]">
            {BENEFITS.map((b, i) => (
              <div key={b} className={rowCls + ' justify-center max-sm:h-[31.084px] ' + (i === 0 ? 'max-sm:border-t-0' : '')}>
                <Cross index={i} />
              </div>
            ))}
          </div>
        </div>
        <div className="h-[320.798px] w-[135.158px] shrink-0 rounded-[23.612px] bg-[linear-gradient(90deg,#819bff,#a4dfff)] p-[3.257px] shadow-[0_14.656px_26.055px_rgba(124,156,255,0.15)] max-sm:h-[256.946px] max-sm:w-[28.35%] max-sm:shrink max-sm:rounded-[16.694px] max-sm:bg-[linear-gradient(90deg,#819bff,#a4dfff)] max-sm:p-[2.303px] max-sm:shadow-[0_10.361px_18.42px_rgba(124,156,255,0.15)]">
          <div className="flex h-full flex-col overflow-hidden rounded-[20.355px] bg-[linear-gradient(90deg,#4d76ff,#83d6ff)] max-sm:rounded-[14.391px] max-sm:bg-[linear-gradient(90deg,#4d76ff,#83d6ff)]">
            <div className="flex h-[84.678px] shrink-0 flex-col items-center justify-center gap-[0.814px] text-[19.541px] font-semibold leading-[26.055px] tracking-[-0.2036px] text-[#0e193b] max-sm:h-[59.866px] max-sm:gap-0 max-sm:text-[13.815px] max-sm:leading-[18.42px] max-sm:tracking-normal">
              <span>Premium</span>
              <span>{data ? `Rs.${rupees(data.pricePaisa)}` : '…'}</span>
              {combo ? <s className="mt-0.5 text-xs font-medium leading-4 text-[#0e193b]/70">Rs.{rupees(combo.fullPaisa)}</s> : null}
            </div>
            <div className="flex-1 rounded-[19.541px] bg-[rgba(252,252,255,0.95)] pt-[3.257px] dark:bg-[#1c1d24] max-sm:flex-none max-sm:bg-[#fcfcff] max-sm:flex max-sm:flex-col max-sm:gap-[9.038px] max-sm:rounded-[13.815px] max-sm:pt-[2.303px]">
              {BENEFITS.map((b, i) => (
                <div key={b} className={rowCls + ' justify-center max-sm:h-[31.084px] ' + (i === 0 ? 'max-sm:border-t-0' : '')}><Check index={i} /></div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-[26.869px] flex justify-center max-sm:mt-0">
        <Link
          to={`/app/checkout/${path}`}
          className="flex h-[48.852px] w-[210.88px] items-center justify-center gap-[10.585px] rounded-[21.984px] bg-[linear-gradient(180deg,#0874ff_0%,#003ff4_55%,#0016be_100%)] text-[13.027px] font-semibold leading-[19.541px] text-white shadow-[0_10.585px_19.541px_rgba(56,94,255,0.19)] transition hover:brightness-110 max-sm:h-[26.749px] max-sm:w-[115.467px] max-sm:gap-[5.796px] max-sm:rounded-[12.037px] max-sm:bg-[linear-gradient(180deg,#0874ff_0%,#003ff4_55%,#0016be_100%)] max-sm:text-[9px] max-sm:leading-[10.7px] max-sm:shadow-[0_5.796px_10.7px_rgba(56,94,255,0.19)]"
        >
          Purchase
          <img src="/pay/premium-arrow.svg" alt="" aria-hidden="true" width="16.284" height="16.284" className="h-[16.284px] w-[16.284px] max-sm:hidden" />
          <img src="/premium-continue-arrow.svg" alt="" aria-hidden="true" width="9.851" height="9.719" className="hidden max-sm:block" />
        </Link>
      </div>
    </div>
  );
}
