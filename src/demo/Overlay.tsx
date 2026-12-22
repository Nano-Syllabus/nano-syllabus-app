// The written parts of the demo lesson that sit on the picture as real text: the formulas and the exam sheet.
import type { ReactNode } from 'react';
import { CHAPTERS, cue, go, line } from './timeline';

export const Frac = ({ a, b }: { a: ReactNode; b: ReactNode }) => (
  <span className="dl-frac"><span>{a}</span><span className="dl-over" aria-label="over">{b}</span></span>
);
const show = (t: number, a: number, b = Infinity) => Math.min(go(t, a, 0.4), 1 - go(t, b - 0.35, 0.35));

function Formula({ o, at, children, note }: { o: number; at: 'mid' | 'high'; children: ReactNode; note?: ReactNode }) {
  if (o <= 0) return null;
  return (
    <div className={`dl-formula dl-${at}`} style={{ opacity: o, transform: `translateY(${(1 - o) * 12}px)` }}>
      <div className="dl-eq">{children}</div>
      {note && <p>{note}</p>}
    </div>
  );
}
const Side = () => <b className="dl-blue"><i>u</i> cos θ</b>;
const Up = () => <b className="dl-coral"><i>u</i> sin θ</b>;

/** θ by hand: the pen font has no Greek. */
const Theta = () => <svg className="dl-theta" viewBox="0 0 12 20" role="img" aria-label="θ"><path d="M7 1.5C3 1 1.5 7 1.6 11.500 1.700 16 3 18.500 5.200 18.500 9 18.500 10.500 12.500 10.400 8.500 10.300 4.500 9 1.700 6.500 1.600M2 10.600C4.500 9.600 7.500 9.800 10.200 9.300" /></svg>;

/** A line of the answer, written from left to right while it is said. */
function Ink({ t, at, len, className = '', children }: { t: number; at: number; len: number; className?: string; children: ReactNode }) {
  const k = Math.min(1, Math.max(0, (t - at) / len));
  return <div className={`dl-ink ${className}`} style={{ clipPath: `inset(-20% ${(1 - k) * 110 - 10}% -20% -2%)`, visibility: k > 0 ? 'visible' : 'hidden' }}>{children}</div>;
}
function Mark({ t, at, children }: { t: number; at: number; children: ReactNode }) {
  const k = go(t, at, 0.3);
  return <span className="dl-mark" style={{ opacity: k, transform: `scale(${1.6 - 0.6 * k}) rotate(-6deg)` }}>{children}</span>;
}

function Sheet({ t }: { t: number }) {
  const c = CHAPTERS.find((x) => x.id === 'exam')!;
  const o = Math.min(go(t, c.from + 0.1, 0.5), 1 - go(t, c.to - 0.35, 0.35));
  const second = go(t, line('last').from - 0.1, 0.5);
  const [a1, a2] = [line('ans1'), line('ans2')];
  return (
    <div className="dl-sheet" style={{ opacity: o, transform: `translate(-50%, ${(1 - o) * 30}px)` }}>
      <div className="dl-q" style={{ opacity: go(t, line('question').from - 0.2, 0.4) }}>
        <b>Q.</b> A ball is kicked at 20 m/s, at 30° to the ground. Find (a) the time of flight and (b) the range.
        <small>Take g = 10 m/s². Ignore air resistance.</small>
        <em>[2 + 2]</em>
      </div>
      <div className="dl-ans" style={{ opacity: 1 - second }}>
        <div>
          <span className="dl-part">(a)</span>
          <Ink t={t} at={cue('ans1', 'write')} len={1}>T = <Frac a={<>2u sin <Theta /></>} b="g" /></Ink>
          <Ink t={t} at={cue('ans1', 'two')} len={cue('ans1', 'ten') + 0.3 - cue('ans1', 'two')}>= <Frac a="2 × 20 × ½" b="10" /></Ink>
          <Ink t={t} at={cue('ans1', 'two', 2)} len={0.6} className="dl-final">= 2 s</Ink>
          <Mark t={t} at={a1.to + 0.05}>✓ 2</Mark>
        </div>
        <div>
          <span className="dl-part">(b)</span>
          <Ink t={t} at={cue('ans2', 'now')} len={1.1}>R = <Frac a={<>u² sin 2<Theta /></>} b="g" /></Ink>
          <Ink t={t} at={cue('ans2', 'twenty')} len={cue('ans2', 'ten') + 0.3 - cue('ans2', 'twenty')}>= <Frac a="20² × sin 60°" b="10" /></Ink>
          <Ink t={t} at={cue('ans2', 'thirty')} len={1.1} className="dl-final">= 34.6 m</Ink>
          <Mark t={t} at={a2.to + 0.05}>✓ 2</Mark>
        </div>
        <ul style={{ opacity: go(t, line('tip').from - 0.1, 0.3) }}>
          {(['formula', 'values', 'answer'] as const).map((w, i) => <li key={w} style={{ opacity: go(t, cue('tip', w) - 0.05, 0.25) }}>{['Formula', 'Values', 'Answer + unit'][i]}</li>)}
        </ul>
      </div>
      {second > 0 && (
        <div className="dl-ans dl-second" style={{ opacity: second }}>
          <p>Same ball, same speed, but now at <b>60°</b>.</p>
          <p>How far does it go?</p>
          <Ink t={t} at={line('yes').from} len={0.9} className="dl-final">34.6 m again</Ink>
          <Ink t={t} at={cue('yes', 'thirty')} len={1.2}>30° + 60° = 90°</Ink>
        </div>
      )}
    </div>
  );
}

export function Overlay({ t }: { t: number }) {
  const c = CHAPTERS.find((x) => t < x.to)?.id;
  const f = line('formula');
  if (c === 'time') return <Formula at="high" o={show(t, cue('t', 'time') - 0.1, CHAPTERS[3].to)}><i>T</i> = <Frac a={<>2 <Up /></>} b={<i>g</i>} /></Formula>;
  if (c === 'range') return (
    <>
      <Formula at="mid" o={show(t, cue('far', 'distance') - 0.1, line('mult').from)}><span className="dl-words">distance = <b className="dl-blue">sideways speed</b> × time</span></Formula>
      <Formula at="mid" o={show(t, line('mult').from, line('area').from + 0.2)}><i>R</i> = <Side /> × <Frac a={<>2 <Up /></>} b={<i>g</i>} /></Formula>
      <Formula at="mid" o={show(t, f.from, CHAPTERS[4].to)} note={<>because 2 sin θ cos θ = sin 2θ</>}><i>R</i> = <Frac a={<><i>u</i>² sin 2θ</>} b={<i>g</i>} /></Formula>
    </>
  );
  if (c === 'exam') return <Sheet t={t} />;
  return null;
}
