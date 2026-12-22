// /games: the games shelf, beside Topics in the top bar (2026-12-13, user).
// Public, so signed-out visitors from the landing can play too. One game for now
// (Red Pen); add more cards to GAMES.
import { Link } from 'react-router-dom';
import { DemoSheet } from '../game/pen';
import { gamesSeo } from '../lib/pages';
import { useSeo } from '../lib/seo';
import '../game/red-pen.css';

export default function Games() {
  useSeo(gamesSeo());
  return (
    <main className="mx-auto w-[min(1168px,100%-32px)] py-10 max-sm:py-6">
      <h1 className="ns-title">Games</h1>
      <p className="mt-2 text-[16px] text-text-secondary">A few minutes with real exam questions.</p>
      <Link to="/games/red-pen" className="group mt-8 grid items-center gap-12 rounded-[20px] border border-border bg-bg-secondary p-12 text-text-primary no-underline transition-colors hover:border-[#1c1e1a] max-[860px]:grid-cols-1 max-[860px]:gap-8 max-sm:p-5 min-[861px]:grid-cols-2">
        <div>
          <p className="m-0 text-[16px] font-semibold text-[#8a4306]">IOE Edition</p>
          <h2 className="m-0 mt-1 font-clash text-[48px] font-semibold leading-none max-sm:text-[42px]">Red Pen</h2>
          <p className="m-0 mt-4 max-w-[34ch] text-[18px] leading-normal">You are the examiner. Tick each line that is right, cross out the one that is wrong.</p>
          <span className="ns-btn mt-6 max-sm:w-full">Play</span>
          <p className="m-0 mt-4 text-[15px] text-text-secondary">10 answers to mark · Physics, Chemistry, Maths</p>
        </div>
        <DemoSheet />
      </Link>
    </main>
  );
}
