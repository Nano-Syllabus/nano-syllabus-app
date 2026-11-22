import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ErrorBox, NotFound } from '../components/bits';
import { PROGRAMS, type Program } from '../data/curriculum';
import { api, useQuery } from '../lib/api';
import { useAuth } from '../lib/auth';
import { plural } from '../lib/format';
import { SITE, useSeo } from '../lib/seo';
import type { User } from '../lib/types';

const HERO_FEATURES = [
  { icon: '/app/course-detail-hero-syllabus.svg', lines: ['Full Syllabus', 'Covered'], desktop: 'w-[206.805px]', mobile: 'max-sm:w-[114.234px]' },
  { icon: '/app/course-detail-hero-derivation.svg', lines: ['Derivations', 'Explained'], desktop: 'w-[199.419px]', mobile: 'max-sm:w-[110.155px]' },
  { icon: '/app/course-detail-hero-language.svg', lines: ['Nepali', 'Translation'], desktop: 'w-[206.805px]', mobile: 'max-sm:w-[114.234px]' },
  { icon: '/app/course-detail-hero-video.svg', lines: ['Videos for Every Topic'], desktop: 'w-[324px]', mobile: 'max-sm:w-[178.97px]' },
  { icon: '/app/course-detail-hero-questions.svg', lines: ['Old Questions Solved'], desktop: 'w-[296.359px]', mobile: 'max-sm:w-[164.163px]' },
];

const WHY = [
  ['Trusted Platform', 'Learn with confidence'],
  ['Clear Explaination', 'Study at your own pace'],
  ['Instant Feedback', 'Get the right direction'],
  ['Exam Focused', 'Get the perfect score'],
];

const LEARNING_FEATURES = [
  {
    icon: '/app/course-detail-feature-video.svg',
    title: 'Video Lectures',
    description: 'Complete syllabus coverage with easy-to-understand lessons.',
  },
  {
    icon: '/app/course-detail-feature-assessment.svg',
    title: 'Practice and Assessment',
    description: 'Chapter-wise practice questions and mock tests.',
  },
  {
    icon: '/app/course-detail-feature-progress.svg',
    title: 'Progress Tracking',
    description: 'Track your performance and monitor your progress.',
  },
  {
    icon: '/app/course-detail-feature-materials.svg',
    title: 'Study Materials',
    description: 'Well-organized lessons based on the syllabus.',
  },
];

const displayName = (program: Program) => (program.slug === 'csit' ? 'Bsc.CSIT' : program.short);

function HeroFeature({ icon, lines, desktop, mobile }: (typeof HERO_FEATURES)[number]) {
  return (
    <div className={'flex h-[68.319px] shrink-0 items-center gap-[20px] overflow-hidden rounded-[20px] border border-[#639cf0] bg-white/[0.02] px-[20px] text-white max-sm:h-[37.738px] max-sm:gap-[11px] max-sm:rounded-[11px] max-sm:px-[11px] ' + desktop + ' ' + mobile}>
      <img src={icon} width={37} height={39} alt="" aria-hidden className="shrink-0 max-sm:h-[21px] max-sm:w-[20px]" />
      <span className="min-w-0 text-[18px] leading-[28px] max-sm:text-[10.2px] max-sm:leading-[11.2px]">
        {lines.map((line) => <span key={line} className="block whitespace-nowrap">{line}</span>)}
      </span>
    </div>
  );
}

export default function ProgramDetail() {
  const { slug = '' } = useParams();
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const { data, error, loading } = useQuery<{ programs: Program[] }>('programs', '/api/programs');
  const [openModule, setOpenModule] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const programs = data?.programs?.filter((program) => program?.slug && Array.isArray(program.semesters));
  const program = (programs?.length ? programs : PROGRAMS).find((item) => item.slug === slug);
  const title = program ? displayName(program) : '';
  const pagePath = `/programs/${slug}`;
  const learningPath = `/app/topics/${slug}`;
  const loginPath = `/login?next=${encodeURIComponent(learningPath)}`;
  const signupPath = `/signup?next=${encodeURIComponent(learningPath)}`;

  useSeo({
    title: program ? `${title} Course · ${SITE}` : `Course · ${SITE}`,
    description: program?.name,
    path: pagePath,
  });

  if (!program) {
    if (error) return <main className="wrap page"><ErrorBox message={error.message} retry={() => location.reload()} /></main>;
    if (loading) return <div className="min-h-[100dvh] animate-pulse bg-[#fefefe]" />;
    return <NotFound />;
  }

  const modules = program.semesters.flatMap((semester) =>
    semester.subjects.map((subject) => ({
      id: `${semester.no}:${subject.code}`,
      title: subject.title,
      description: `${semester.part} · ${subject.code}`,
    })),
  );

  async function continueToProgram() {
    if (!user) {
      navigate(loginPath);
      return;
    }

    setBusy(true);
    setActionError('');
    try {
      const result = await api<{ user: User }>('/api/me/program', {
        method: 'PUT',
        body: { program: slug },
      });
      setUser(result.user);
      navigate(`/app/topics/${slug}`);
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function claimOffer() {
    if (!user) {
      navigate(signupPath);
      return;
    }
    void continueToProgram();
  }

  const previewHref = user
    ? '/courses/dc-motor-taster'
    : `/signup?next=${encodeURIComponent('/courses/dc-motor-taster')}`;

  return (
    <main className="min-h-[100dvh] bg-[#fefefe] font-sans text-[#0b1230]">
      <header className="h-[83px] border-b border-[#dedede] bg-[#f1f1f1] max-sm:h-[49px]">
        <div className="mx-auto flex h-full w-[min(1170px,calc(100%-32px))] items-center justify-between max-sm:w-[calc(100%-24px)]">
          <Link to={user ? '/app/topics' : '/'} aria-label={`${SITE} home`} className="flex items-center">
            <img src="/brand-logo.svg" width={184} height={47} alt="" className="h-auto w-[260px] max-sm:w-[150px]" />
          </Link>
          <button
            type="button"
            onClick={() => void continueToProgram()}
            disabled={busy}
            className="flex h-[55px] w-[210px] cursor-pointer items-center justify-center gap-[14px] rounded-[10px] bg-[#141415] px-[14px] text-base font-semibold text-white transition hover:bg-black disabled:opacity-60 max-sm:h-[30px] max-sm:w-auto max-sm:gap-[7px] max-sm:rounded-[5px] max-sm:px-[10px] max-sm:text-[9px]"
          >
            Continue learning
            <img src="/app/course-detail-header-arrow.svg" width={11} height={11} alt="" aria-hidden className="shrink-0" />
          </button>
        </div>
      </header>

      <section className="relative h-[800px] overflow-hidden bg-[#166cdb] text-white max-sm:h-[477px]">
        <div aria-hidden className="absolute right-[-90px] top-[71px] h-[673px] w-[673px] rounded-full bg-[#187dff] blur-[43px] max-sm:left-1/2 max-sm:right-auto max-sm:top-[104px] max-sm:h-[304px] max-sm:w-[289px] max-sm:-translate-x-1/2 max-sm:blur-[24px]" />
        <div className="relative mx-auto h-full w-[min(1128px,calc(100%-32px))] max-sm:w-full">
          <div className="relative z-10 pt-[78px] max-sm:pt-[25px]">
            <h1 className="font-clash text-[68.573px] font-semibold leading-[66.361px] tracking-[-0.01em] max-sm:text-center max-sm:text-[38px] max-sm:leading-[39.5px]">
              NanoSyllabus
              <br />
              <span className="text-[#d5ff32]">{title}</span> Course
            </h1>
            <p className="mb-0 mt-[52px] max-w-[487px] text-[24px] leading-[32px] tracking-[-0.24px] text-[#e3e3e3] max-sm:absolute max-sm:left-1/2 max-sm:top-[144px] max-sm:mt-0 max-sm:w-[289px] max-sm:-translate-x-1/2 max-sm:-translate-y-1/2 max-sm:text-center max-sm:text-[12px] max-sm:leading-[17.3px]">
              Its for students aiming for higher marks, having difficult science subjects, struggle with revision and preparing independently
            </p>
            <div className="mt-[47px] flex flex-col gap-[10px] max-sm:absolute max-sm:left-1/2 max-sm:top-[363px] max-sm:mt-0 max-sm:w-[347px] max-sm:-translate-x-1/2 max-sm:gap-[4px]">
              <div className="flex gap-[7px] max-sm:gap-[4px]">
                {HERO_FEATURES.slice(0, 3).map((feature) => <HeroFeature key={feature.lines.join(' ')} {...feature} />)}
              </div>
              <div className="flex gap-[7px] max-sm:gap-[4px]">
                {HERO_FEATURES.slice(3).map((feature) => <HeroFeature key={feature.lines.join(' ')} {...feature} />)}
              </div>
            </div>
          </div>
          <img
            src="/app/course-detail-hero-figma.png"
            width={536}
            height={394}
            alt=""
            aria-hidden
            className="absolute right-[-83px] top-[127px] z-0 h-[394px] w-[536px] object-contain max-[1400px]:right-[-60px] max-sm:left-1/2 max-sm:right-auto max-sm:top-[169px] max-sm:h-[173px] max-sm:w-[236px] max-sm:-translate-x-1/2"
          />
        </div>
      </section>

      <section className="mx-auto mt-[22px] w-[min(1128px,100%-32px)] pt-[46px] max-sm:mt-[27px] max-sm:w-[calc(100%-48px)] max-sm:pt-0">
        <h2 className="font-clash text-[53.052px] font-medium leading-[62.336px] max-sm:text-[20px] max-sm:leading-[37.29px]">Why Choose NanoSyllabus?</h2>
        <ul className="mb-0 mt-[54px] grid grid-cols-4 max-sm:mt-[27px] max-sm:grid-cols-2 max-sm:gap-y-[27px]">
          {WHY.map(([heading, detail], index) => (
            <li
              key={heading}
              className={'min-w-0 ' + (index ? 'border-l-2 border-[#d9deee] pl-[55px] max-sm:border-0 max-sm:pl-0 ' : '') + (index % 2 ? 'max-sm:border-l max-sm:pl-[16px] ' : '')}
            >
              <p className="mb-0 text-[20px] font-medium leading-[28px] tracking-[-0.2px] max-sm:text-[12.7px] max-sm:leading-[15.9px] max-sm:tracking-[-0.32px]">{heading}</p>
              <p className="mb-0 mt-[10px] text-[18px] leading-[28px] text-[#5a6485] max-sm:mt-[6px] max-sm:text-[11.1px] max-sm:leading-[15.9px]">{detail}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="relative mx-auto mt-[71px] w-[min(1268px,100%-32px)] overflow-hidden rounded-[15px] max-sm:mt-[27px]">
        <img src="/app/course-detail-preview-figma.png" width={1268} height={789} alt="DC motor lesson preview" className="block h-auto w-full" />
        <Link
          to={previewHref}
          className="absolute left-1/2 top-1/2 flex h-[74px] -translate-x-1/2 -translate-y-1/2 items-center gap-[17px] rounded-[29px] bg-white px-4 pr-[22px] text-[26.5px] font-semibold text-[#3b69fc] shadow-lg transition hover:scale-[1.03] max-sm:h-14 max-sm:gap-2 max-sm:text-lg"
        >
          <img src="/app/course-detail-play.svg" width={41} height={41} alt="" aria-hidden className="shrink-0 max-sm:h-[30px] max-sm:w-[30px]" />
          Watch Preview
        </Link>
      </section>

      <section className="mx-auto mt-[62px] grid w-[min(1128px,calc(100%-32px))] grid-cols-[670px_minmax(0,1fr)] items-center gap-[47px] max-lg:grid-cols-[minmax(0,1fr)_minmax(0,0.7fr)] max-lg:gap-6 max-sm:mt-[20px] max-sm:w-[calc(100%-24px)] max-sm:grid-cols-1 max-sm:gap-3">
        <div className="h-[259px] overflow-hidden rounded-[18px] border border-[#e1e8f0] bg-white shadow-[0_8px_12px_-8px_rgba(16,24,40,0.08)] max-sm:h-[134px]">
          <div className="flex items-center justify-between border-b border-[#e1e8f0] bg-[#eef2ff] px-[26px] py-[15px] max-sm:px-[13px] max-sm:py-[8px]">
            <span className="text-[14.5px] font-semibold leading-[22px] text-[#1c2a3a] max-sm:text-[8.4px] max-sm:leading-[10.7px]">Modules</span>
            <span className="text-[14.5px] leading-[22px] text-[#61758a] max-sm:text-[8.4px] max-sm:leading-[10.7px]">{plural(modules.length, 'session')}</span>
          </div>
          <ol className="max-h-[203px] overflow-y-auto [scrollbar-color:#cacaca_#eeeeee] [scrollbar-width:thin] max-sm:max-h-[102px]">
            {modules.length ? modules.map((module, index) => {
              const open = openModule === module.id;
              return (
                <li key={module.id} className="border-b border-[#f8fafc] last:border-0">
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenModule(open ? null : module.id)}
                    className="flex w-full items-center gap-[16px] px-[26px] py-[18px] text-left max-sm:gap-[8px] max-sm:px-[13px] max-sm:py-[9px]"
                  >
                    <span className={'flex h-[31px] w-[31px] shrink-0 items-center justify-center rounded-full text-[14.5px] font-semibold max-sm:h-[16px] max-sm:w-[16px] max-sm:text-[7.3px] ' + (index === 0 ? 'bg-[#3b69fc] text-white' : 'bg-[#eef2ff] text-[#3b69fc]')}>{index + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-[14.5px] font-semibold leading-[22px] text-[#0d1829] max-sm:text-[7.3px] max-sm:leading-[10.9px]">{module.title}</span>
                    <img src="/app/course-detail-module-chevron.svg" width={14} height={14} alt="" aria-hidden className={'shrink-0 transition ' + (open ? 'rotate-180' : '') + ' max-sm:h-[8px] max-sm:w-[8px]'} />
                  </button>
                  {open ? <p className="mb-0 px-[73px] pb-3 text-[13px] text-[#61758a] max-sm:px-[38px] max-sm:pb-2 max-sm:text-[7px]">{module.description}</p> : null}
                </li>
              );
            }) : (
              <li className="px-[26px] py-[18px] text-sm text-[#61758a] max-sm:px-[13px] max-sm:py-[9px] max-sm:text-[8px]">Modules are being prepared.</li>
            )}
          </ol>
        </div>

        <div className="relative flex h-[259px] flex-col rounded-[18px] border border-[#e1e8f0] bg-white p-[24px] shadow-[0_8px_12px_-8px_rgba(16,24,40,0.08)] max-sm:h-auto max-sm:min-h-[146px] max-sm:p-[12px]">
          <div className="flex items-center gap-[7px] pr-[130px] text-[16.3px] leading-[24.4px] text-[#61758a] max-sm:pr-[98px] max-sm:text-[9px] max-sm:leading-[14px]">
            <img src="/app/course-detail-launch-check.svg" width={24} height={24} alt="" aria-hidden className="shrink-0 max-sm:h-[14px] max-sm:w-[14px]" />
            Limited launch offer.
          </div>
          <div className="mt-[19px] flex items-center gap-[10px] border-t border-[#f0f5f9] pt-[19px] text-[16.3px] leading-[24.4px] text-[#304254] max-sm:mt-[10px] max-sm:gap-[7px] max-sm:pt-[10px] max-sm:text-[9px] max-sm:leading-[14px]">
            <img src="/app/course-detail-discount.svg" width={29} height={29} alt="" aria-hidden className="shrink-0 max-sm:h-[17px] max-sm:w-[17px]" />
            Enroll now and secure your launch discount.
          </div>
          {actionError ? <p role="alert" className="mb-0 mt-2 text-sm text-[#c53030] max-sm:text-[8px]">{actionError}</p> : null}
          <button
            type="button"
            onClick={claimOffer}
            disabled={busy}
            className="mt-auto flex h-[58px] w-full cursor-pointer items-center justify-center gap-[14px] rounded-[14px] bg-[#3b69fc] text-[16.3px] font-bold text-white shadow-[0_6px_12px_rgba(59,105,252,0.2)] transition hover:bg-[#2f5bf0] disabled:opacity-60 max-sm:h-[32px] max-sm:rounded-[8px] max-sm:text-[9px]"
          >
            {busy ? 'Opening…' : 'Claim 40% off'}
            <img src="/app/course-detail-cta-arrow.svg" width={11} height={11} alt="" aria-hidden className="shrink-0" />
          </button>
          <div className="absolute right-[20px] top-[20px] flex h-[30px] items-center gap-[6px] rounded-full border border-[#a9bbef] bg-[#ecf1ff] px-[8px] text-[13px] font-semibold text-black max-sm:right-[12px] max-sm:top-[12px] max-sm:h-[20px] max-sm:gap-[3px] max-sm:px-[5px] max-sm:text-[7px]">
            <img src="/app/course-detail-timer.svg" width={20} height={20} alt="" aria-hidden className="shrink-0 max-sm:h-[12px] max-sm:w-[12px]" />
            48:26:32 <span className="font-normal text-[#2a50ca]">left</span>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-[36px] min-h-[528px] w-[min(1128px,100%-32px)] max-sm:mt-[32px] max-sm:min-h-0 max-sm:w-[calc(100%-32px)]">
        <div>
          <h2 className="font-clash text-[35.3px] font-medium leading-[54.7px] max-sm:text-[20px] max-sm:leading-[30px]">Course Overview</h2>
          <p className="mb-0 text-[15.8px] font-medium leading-[23.8px] text-[#5a6485] max-sm:text-[10px] max-sm:leading-[15px]">Get the complete preparation package for {program.name}.</p>
        </div>
        <div className="mt-[30px] grid grid-cols-[547px_minmax(0,1fr)] gap-[18px] max-lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] max-sm:mt-[16px] max-sm:grid-cols-1 max-sm:gap-3">
          <div className="min-h-[296px] rounded-[18px] bg-gradient-to-r from-[#f5f6ff] to-[#f8fbfa] px-[32px] py-[29px] max-sm:min-h-0 max-sm:px-[16px] max-sm:py-[15px]">
            <h3 className="font-clash text-[24.7px] leading-[29px] max-sm:text-[16px] max-sm:leading-[20px]">NanoSyllabus</h3>
            <div className="mt-[10px] h-px w-[333px] bg-[#eef0fa] max-sm:w-[200px]" />
            <dl className="mt-[20px] grid grid-cols-[176px_minmax(0,1fr)] gap-y-[22px] text-[15.8px] font-medium leading-[23.8px] max-sm:mt-[12px] max-sm:grid-cols-[120px_minmax(0,1fr)] max-sm:gap-y-[10px] max-sm:text-[10px] max-sm:leading-[15px]">
              <dt className="text-[#5a6485]">Course Fee</dt>
              <dd>NPR 1,000/subject</dd>
              <dt className="text-[#5a6485]">Course Validity</dt>
              <dd>6 month</dd>
              <dt className="text-[#5a6485]">Who Should Join?</dt>
              <dd>{title} Students</dd>
            </dl>
          </div>
          <div className="grid grid-cols-2 gap-[16px] max-sm:grid-cols-1 max-sm:gap-[8px]">
            {LEARNING_FEATURES.map((feature) => (
              <article key={feature.title} className="min-h-[146px] rounded-[18px] border border-[#edf0fa] px-[25px] py-[19px] max-sm:min-h-0 max-sm:px-[14px] max-sm:py-[10px]">
                <img src={feature.icon} width={28} height={27} alt="" aria-hidden className="max-sm:h-[17px] max-sm:w-[18px]" />
                <h3 className="mt-[9px] text-[14px] font-semibold leading-[20px] max-sm:mt-[4px] max-sm:text-[10px] max-sm:leading-[14px]">{feature.title}</h3>
                <p className="mb-0 mt-[6px] text-[12px] leading-[18px] text-[#5a6485] max-sm:mt-[3px] max-sm:text-[8px] max-sm:leading-[11px]">{feature.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto mt-[16px] grid w-[min(1128px,100%-32px)] grid-cols-2 gap-[77px] rounded-[23px] border border-[#e1e8f0] bg-white p-[46px] shadow-[0_11px_27px_-10px_rgba(16,24,40,0.05)] max-sm:mt-[24px] max-sm:w-[calc(100%-32px)] max-sm:grid-cols-1 max-sm:gap-[26px] max-sm:p-[20px]">
        <div>
          <h2 className="text-[14px] font-bold leading-5 tracking-[0.04em] text-[#3049ed] max-sm:text-[9px]">CONTACTS</h2>
          <ul className="mt-[23px] space-y-[18px] text-[18px] leading-7 text-[#1c1e1a] max-sm:mt-[12px] max-sm:space-y-[10px] max-sm:text-[10px] max-sm:leading-[16px]">
            <li className="flex items-center gap-[15px]"><img src="/app/course-detail-phone.svg" width={19} height={19} alt="" aria-hidden className="shrink-0 max-sm:h-[14px] max-sm:w-[14px]" />980XXXXXXX</li>
            <li className="flex items-center gap-[15px]"><img src="/app/course-detail-mail.svg" width={19} height={19} alt="" aria-hidden className="shrink-0 max-sm:h-[14px] max-sm:w-[14px]" /><a href="mailto:nanosyllabus@gmail.com">nanosyllabus@gmail.com</a></li>
            <li className="flex items-center gap-[15px]"><img src="/app/course-detail-map-pin.svg" width={19} height={19} alt="" aria-hidden className="shrink-0 max-sm:h-[14px] max-sm:w-[14px]" />Kathmandu, Nepal</li>
          </ul>
        </div>
        <div>
          <h2 className="text-[14px] font-bold leading-5 tracking-[0.04em] text-[#3049ed] max-sm:text-[9px]">PAYMENT DETAILS</h2>
          <ul className="mt-[23px] space-y-[18px] text-[18px] leading-7 text-[#1c1e1a] max-sm:mt-[12px] max-sm:space-y-[10px] max-sm:text-[10px] max-sm:leading-[16px]">
            <li className="flex items-start gap-[15px]"><img src="/app/course-detail-shield-check.svg" width={19} height={19} alt="" aria-hidden className="mt-1 shrink-0 max-sm:mt-0 max-sm:h-[14px] max-sm:w-[14px]" />Pay securely with eSewa or Khalti; verified instantly</li>
            <li className="flex items-center gap-[15px]"><img src="/app/course-detail-wallet.svg" width={19} height={19} alt="" aria-hidden className="shrink-0 max-sm:h-[14px] max-sm:w-[14px]" />Fonepay also accepted</li>
            <li className="flex items-center gap-[15px]"><img src="/app/course-detail-info.svg" width={19} height={19} alt="" aria-hidden className="shrink-0 max-sm:h-[14px] max-sm:w-[14px]" />Once paid, non-refundable</li>
          </ul>
        </div>
      </section>

      <footer className="mx-auto mt-[106px] flex w-[min(1149px,100%-32px)] flex-wrap items-center justify-between gap-4 border-t border-[#e5e8df] pb-[40px] pt-[31px] max-sm:mt-[48px] max-sm:w-[calc(100%-32px)] max-sm:pb-[24px] max-sm:pt-[18px]">
        <Link to="/" className="flex items-center">
          <img src="/brand-logo.svg" width={184} height={47} alt="Nano Syllabus" className="h-auto w-[188px] max-sm:w-[104px]" />
        </Link>
        <p className="mb-0 text-[12px] text-[#5b5e55] max-sm:text-[8px]">Small challenges, shared ambition.</p>
        <div className="flex items-center gap-[10px] max-sm:gap-[6px]" aria-label="Social media">
          <span className="flex h-5 w-5 items-center justify-center max-sm:h-[14px] max-sm:w-[14px]">
            <span className="h-[14px] w-[14px] [mask-image:url('/app/course-detail-social-whatsapp-mask.svg')] [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain] max-sm:h-[12px] max-sm:w-[12px]">
              <img src="/app/course-detail-social-whatsapp.svg" alt="" aria-hidden className="h-full w-full" />
            </span>
          </span>
          <img src="/app/course-detail-social-facebook.svg" width={16} height={16} alt="" aria-hidden className="max-sm:h-[13px] max-sm:w-[13px]" />
          <img src="/app/course-detail-social-instagram.svg" width={16} height={16} alt="" aria-hidden className="max-sm:h-[13px] max-sm:w-[13px]" />
          <img src="/app/course-detail-social-tiktok.svg" width={16} height={16} alt="" aria-hidden className="max-sm:h-[13px] max-sm:w-[13px]" />
          <img src="/app/course-detail-social-linkedin.svg" width={16} height={16} alt="" aria-hidden className="max-sm:h-[13px] max-sm:w-[13px]" />
        </div>
      </footer>
    </main>
  );
}
