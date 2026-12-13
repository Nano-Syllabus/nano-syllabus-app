// /games: the games shelf, beside Topics in the top bar (2026-12-13, user).
// Public, so signed-out visitors from the landing can play too. One game for now
// (Red Pen); add more cards to GAMES.
import { Link } from 'react-router-dom';
import { SITE, useSeo } from '../lib/seo';

type Game = { to: string; title: string; edition: string; blurb: string; poster: string; meta: string };

const GAMES: Game[] = [
  {
    to: '/games/red-pen',
    title: 'Red Pen',
    edition: 'IOE Edition',
    blurb: 'This answer looks right. It’s not. Tap the wrong line, then pick the fix, before the examiner does.',
    poster: '/game/red-pen-poster.webp',
    meta: '10 questions · Physics, Chemistry, Maths',
  },
];

export default function Games() {
  useSeo({ title: `Games · ${SITE}`, description: 'Quick exam games built on real IOE-style questions. Free to play.' });
  return (
    <main className="mx-auto w-[min(1080px,calc(100%-32px))] py-10 max-sm:py-6">
      <h1 className="font-[outfit] text-[34px] font-semibold leading-tight text-[#0f1713] dark:text-white max-sm:text-[28px]">Games</h1>
      <p className="mt-2 text-[16px] text-[#5b6158] dark:text-[#a3ada8]">Two minutes, real exam questions. Train the eye that saves marks.</p>
      <ul className="mt-8 grid list-none gap-6 p-0 sm:grid-cols-2">
        {GAMES.map((g) => (
          <li key={g.to}>
            <Link to={g.to} className="group flex h-full overflow-hidden rounded-[20px] bg-[#13213b] text-white no-underline shadow-[0_18px_40px_-20px_rgb(19_33_59/.7)] transition hover:-translate-y-0.5 max-[460px]:flex-col">
              <img src={g.poster} alt="" width={576} height={1024} className="h-[260px] w-[150px] shrink-0 object-cover object-top max-[460px]:h-[200px] max-[460px]:object-[center_30%] max-[460px]:w-full" />
              <div className="flex flex-1 flex-col gap-3 p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[26px] font-bold uppercase leading-none tracking-wide">{g.title}</span>
                  <span className="rounded-full bg-[#ffc531] px-2.5 py-0.5 text-[12px] font-bold uppercase tracking-wider text-[#13213b]">{g.edition}</span>
                </div>
                <p className="m-0 text-[15px] leading-relaxed text-white/80">{g.blurb}</p>
                <p className="m-0 text-[13px] text-white/55">{g.meta}</p>
                <span className="mt-auto inline-flex w-fit items-center gap-2 rounded-full bg-[#ef4423] px-5 py-2.5 text-[15px] font-bold uppercase tracking-wide shadow-[0_4px_0_#c9351a] transition group-hover:brightness-110">
                  Play now
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
