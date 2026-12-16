// /games: the games shelf, beside Topics in the top bar (2026-12-13, user).
// Public, so signed-out visitors from the landing can play too. One game for now
// (Red Pen); add more cards to GAMES.
import { Link } from 'react-router-dom';
import { DemoSheet } from '../game/pen';
import { SITE, useSeo } from '../lib/seo';
import '../game/red-pen.css';

export default function Games() {
  useSeo({ title: `Games · ${SITE}`, description: 'Quick exam games built on real IOE-style questions. Free to play.' });
  return (
    <main className="mx-auto w-[min(1080px,calc(100%-32px))] py-10 max-sm:py-6">
      <h1 className="font-[outfit] text-[34px] font-semibold leading-tight text-[#0f1713] dark:text-white max-sm:text-[28px]">Games</h1>
      <p className="mt-2 text-[16px] text-[#5b6158] dark:text-[#a3ada8]">A few minutes with real exam questions.</p>
      <Link to="/games/red-pen" className="group mt-8 grid items-center gap-12 rounded-[24px] border border-[#e2e5db] bg-[#f6f7f1] p-12 text-[#1c1e1a] no-underline transition-colors hover:border-[#1c1e1a] max-[860px]:grid-cols-1 max-[860px]:gap-8 max-sm:p-5 min-[861px]:grid-cols-2">
        <div>
          <p className="m-0 text-[16px] font-semibold text-[#8a4306]">IOE Edition</p>
          <h2 className="m-0 mt-1 text-[52px] font-extrabold leading-none tracking-[-0.05em] max-sm:text-[42px]">Red Pen</h2>
          <p className="m-0 mt-4 max-w-[34ch] text-[18px] leading-normal">You are the examiner. Tick each line that is right, cross out the one that is wrong.</p>
          <span className="mt-6 inline-flex min-h-[52px] items-center justify-center rounded-[14px] bg-[#3049ed] px-7 text-[17px] font-semibold text-white transition-colors group-hover:bg-[#2438c4] max-sm:w-full">Play</span>
          <p className="m-0 mt-4 text-[15px] text-[#5b5e55]">10 answers to mark · Physics, Chemistry, Maths</p>
        </div>
        <DemoSheet />
      </Link>
    </main>
  );
}
