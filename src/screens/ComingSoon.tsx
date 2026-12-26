// Home and You while they are being built (Figma 340:7416 / 340:7464): the
// graduation mascot over a clock, "Coming Soon" in Inter, where to go meanwhile under it.
import { Link } from 'react-router-dom';
import { SITE, useSeo } from '../lib/seo';

export default function ComingSoon({ title }: { title: string }) {
  useSeo({ title: `${title} · ${SITE}`, noindex: true });
  return (
    <section className="relative flex flex-1 items-center justify-center overflow-hidden px-4 pb-24 pt-16 dark:bg-[radial-gradient(120%_90%_at_50%_45%,#161d2c_0%,#141414_60%)]">
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[38%] h-[412px] w-[687px] max-w-[160vw] -translate-x-1/2 -translate-y-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(48,105,255,0.22),rgba(48,105,255,0))] dark:bg-[radial-gradient(closest-side,rgba(30,90,255,0.38),rgba(30,90,255,0))]"
      />
      <div className="relative flex w-[296px] flex-col items-center text-center">
        <img src="/app/coming-soon.webp" width={296} height={235} alt="" className="h-[231.327px] w-[295.949px] object-contain object-bottom" />
        <h1 className="mt-[9.226px] whitespace-nowrap font-clash text-[40px] font-semibold leading-[54px] tracking-[-0.72px] text-text-primary">
          Coming <span className="text-brand-text">Soon</span>
        </h1>
        <p className="mt-[9.226px] text-[15px] leading-6 text-text-secondary">Your lessons are in Topics.</p>
        <Link to="/app/topics" className="ns-btn mt-5">Go to Topics</Link>
      </div>
    </section>
  );
}
