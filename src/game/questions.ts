import type { Area, Figure } from './figure';
// Red Pen's question bank: IOE-entrance-style problems, each solved step by step
// with exactly ONE line that goes wrong first (`wrong`, an index into `lines`).
// Lines after it may carry the error forward; only the first wrong line counts.
// `fix[0]` is the correct replacement for that line; the other two are plausible
// slips. How the fix is given (typed, swapped, struck, built or picked) is worked out in ways.ts.
// Lines are judged ONE AT A TIME, top to bottom, with the whole answer in view (Round.tsx): each must be
// clearly right or wrong from the question and the lines above it.

export type Subject = 'Physics' | 'Chemistry' | 'Mathematics';

/**
 * Round kinds (2026-12-14, user: "serious questions … figure based, flowchart based, anything… very flexible"):
 * - spot (default): a worked answer, mark every line ✓ or ✗ (`lines[wrong]` is the first wrong one), then give its fix (`fix`, right first)
 * - choice: an exam question with `options` (right first; shuffled when played)
 * - tap: tap the wrong / asked-for part of the `figure` (a flow box or an svg `areas` entry, index `wrong`); `fix`
 *   optional, then pick what it should be
 * - order: tap the `steps` (given in the right order) first to last
 * Any kind may carry a `figure` (flowchart, diagram, table, code).
 */
export type RoundKind = 'spot' | 'choice' | 'tap' | 'order';

export type RedPenQuestion = {
  id: string;
  kind?: RoundKind;
  figure?: Figure;
  areas?: Area[];
  options?: string[];
  steps?: string[];
  subject: Subject | string;
  marks?: number;
  /** Sheet heading; default "IOE · <subject>". A topic's game shows the topic instead. */
  head?: string;
  /** Program code: kept in a fixed-width font with its indentation. */
  code?: boolean;
  q: string;
  lines: string[];
  wrong: number;
  /** spot: exactly 3 (right first); tap: 3 or none; choice / order: none */
  fix: string[];
  why: string;
  /** A topic's game (2026-12-14): the model question this round clears (M1, M2 …) and the step of its answer. */
  mq?: string;
  skill?: string;
};

/** A model question a topic's game is built to clear. */
export type ModelQuestion = { id: string; q: string; marks?: number; paper?: string; past?: boolean };

export const QUESTIONS: RedPenQuestion[] = [
  {
    id: 'parallel-resistors',
    subject: 'Physics',
    marks: 4,
    q: 'Two resistors of 3 Ω and 6 Ω are connected in parallel. Find the equivalent resistance of the combination.',
    lines: ['Given: R₁ = 3 Ω, R₂ = 6 Ω', 'In parallel, 1/R = 1/R₁ + 1/R₂', '1/R = 1/3 + 1/6 = (2 + 1)/6', '1/R = 3/6', '∴ R = 3/6 = 0.5 Ω'],
    wrong: 4,
    fix: ['∴ R = 6/3 = 2 Ω', '∴ R = 3 + 6 = 9 Ω', '∴ R = 1/6 Ω'],
    why: 'The working found 1/R, not R. Flip it: R = 6/3 = 2 Ω. A parallel combination is always smaller than the smallest resistor.',
  },
  {
    id: 'product-rule',
    subject: 'Mathematics',
    marks: 3,
    q: 'Differentiate y = x² sin x with respect to x.',
    lines: ['Let u = x², v = sin x', 'dy/dx = u·dv/dx + v·du/dx', '= x² cos x − 2x sin x'],
    wrong: 2,
    fix: ['= x² cos x + 2x sin x', '= 2x cos x', '= −x² cos x + 2x sin x'],
    why: 'The product rule adds the two terms: x²·cos x + sin x·2x. The minus sign belongs to the quotient rule.',
  },
  {
    id: 'moles-co2',
    subject: 'Chemistry',
    marks: 2,
    q: 'Calculate the number of moles present in 22 g of CO₂.',
    lines: ['Molar mass of CO₂ = 12 + 2×16 = 44 g/mol', 'n = given mass / molar mass', 'n = 22/44', '∴ n = 2 mol'],
    wrong: 3,
    fix: ['∴ n = 0.5 mol', '∴ n = 22 mol', '∴ n = 44 mol'],
    why: '22 ÷ 44 = 0.5, not 2. The division was turned upside down in the last step.',
  },
  {
    id: 'kinetic-energy',
    subject: 'Physics',
    marks: 2,
    q: 'A body of mass 2 kg moves with a speed of 10 m/s. Find its kinetic energy.',
    lines: ['KE = ½ m v²', 'KE = ½ × 2 × (10)²', 'KE = ½ × 2 × 20', '∴ KE = 20 J'],
    wrong: 2,
    fix: ['KE = ½ × 2 × 100', 'KE = ½ × 2 × 10', 'KE = 2 × 100'],
    why: '10² is 100, not 20. Squaring is not doubling. KE = ½ × 2 × 100 = 100 J.',
  },
  {
    id: 'integration-substitution',
    subject: 'Mathematics',
    marks: 3,
    q: 'Evaluate ∫ 2x e^(x²) dx.',
    lines: ['Let t = x²', 'Then dt = 2x dx', '∴ ∫ 2x e^(x²) dx = ∫ e^t dt', '= e^t / t + C', '= e^(x²) / x² + C'],
    wrong: 3,
    fix: ['= e^t + C', '= t e^t + C', '= e^(t + 1) / (t + 1) + C'],
    why: 'e^t is its own integral: ∫ e^t dt = e^t + C. The answer is e^(x²) + C. Dividing by t is the power rule, which does not apply here.',
  },
  {
    id: 'free-fall',
    subject: 'Physics',
    marks: 3,
    q: 'A stone is dropped from a height of 20 m. Find the time it takes to reach the ground. (g = 10 m/s²)',
    lines: ['h = ut + ½ g t²', 'u = 0, so 20 = ½ × 10 × t²', '20 = 5 t²', 't² = 20/10 = 2', '∴ t = √2 s'],
    wrong: 3,
    fix: ['t² = 20/5 = 4', 't² = 20 × 5 = 100', 't² = 5/20 = 0.25'],
    why: 'From 20 = 5t², divide by 5, not 10: t² = 4, so t = 2 s. The ½ was already used up in the line before.',
  },
  {
    id: 'ph-hcl',
    subject: 'Chemistry',
    marks: 2,
    q: 'Find the pH of a 0.01 M HCl solution.',
    lines: ['HCl ionises completely: [H⁺] = 0.01 M', 'pH = −log [H⁺]', 'pH = −log (10⁻²)', '∴ pH = −2'],
    wrong: 3,
    fix: ['∴ pH = 2', '∴ pH = 0.01', '∴ pH = 12'],
    why: 'log(10⁻²) = −2, and the minus sign in front makes it +2. An acid at this strength has pH 2.',
  },
  {
    id: 'limit-sin',
    subject: 'Mathematics',
    marks: 2,
    q: 'Evaluate lim (x→0) sin 3x / x.',
    lines: ['= lim (x→0) 3 · (sin 3x / 3x)', 'As x → 0, 3x → 0', 'and sin 3x / 3x → 1', '∴ limit = 1'],
    wrong: 3,
    fix: ['∴ limit = 3', '∴ limit = 1/3', '∴ limit = 0'],
    why: 'The 3 taken out in the first line is still there: 3 × 1 = 3.',
  },
  {
    id: 'convex-lens',
    subject: 'Physics',
    marks: 4,
    q: 'An object is placed 30 cm in front of a convex lens of focal length 20 cm. Find the image distance.',
    lines: ['Given: f = +20 cm, u = −30 cm', '1/f = 1/v − 1/u', '1/20 = 1/v + 1/30', '1/v = 1/20 + 1/30', '∴ v = 12 cm'],
    wrong: 3,
    fix: ['1/v = 1/20 − 1/30', '1/v = 1/30 − 1/20', '1/v = 1/20 × 1/30'],
    why: 'Moving 1/30 across the equals sign changes its sign: 1/v = 1/20 − 1/30 = 1/60, so v = +60 cm (a real image).',
  },
  {
    id: 'oxidation-mn',
    subject: 'Chemistry',
    marks: 2,
    q: 'Find the oxidation number of Mn in KMnO₄.',
    lines: ['Let the oxidation number of Mn be x', 'K = +1, O = −2', '(+1) + x + 4(−2) = 0', '1 + x − 8 = 0', '∴ x = +9'],
    wrong: 4,
    fix: ['∴ x = +7', '∴ x = −7', '∴ x = +6'],
    why: '1 + x − 8 = 0 gives x = 8 − 1 = +7. The 1 was added instead of subtracted.',
  },
  {
    id: 'quadratic-roots',
    subject: 'Mathematics',
    marks: 2,
    q: 'Solve x² − 5x + 6 = 0.',
    lines: ['x² − 3x − 2x + 6 = 0', 'x(x − 3) − 2(x − 3) = 0', '(x − 3)(x − 2) = 0', '∴ x = −3 or x = −2'],
    wrong: 3,
    fix: ['∴ x = 3 or x = 2', '∴ x = 3 or x = −2', '∴ x = 5 or x = 6'],
    why: 'x − 3 = 0 means x = +3. Check: 3² − 5·3 + 6 = 0. The roots of a factor take the opposite sign of the number inside it.',
  },
  {
    id: 'bulb-resistance',
    subject: 'Physics',
    marks: 2,
    q: 'Find the resistance of a bulb rated 220 V, 100 W.',
    lines: ['P = V² / R', 'R = V² / P', 'R = (220)² / 100', 'R = 440 / 100', '∴ R = 4.4 Ω'],
    wrong: 3,
    fix: ['R = 48400 / 100', 'R = 220 / 100', 'R = 100 / 48400'],
    why: '220² is 48 400, not 440 (that is 220 × 2). R = 48 400 / 100 = 484 Ω.',
  },
  {
    id: 'determinant',
    subject: 'Mathematics',
    marks: 2,
    q: 'Find the value of the determinant | 2  3 ; 1  4 |.',
    lines: ['For | a  b ; c  d |, the value is ad − bc', 'Here a = 2, b = 3, c = 1, d = 4', '= 2 × 3 − 4 × 1', '= 6 − 4 = 2'],
    wrong: 2,
    fix: ['= 2 × 4 − 3 × 1', '= 2 × 4 + 3 × 1', '= 2 × 1 − 3 × 4'],
    why: 'Multiply along the diagonals: ad − bc = 2×4 − 3×1 = 5. The working multiplied along the rows.',
  },
  {
    id: 'gas-stp',
    subject: 'Chemistry',
    marks: 2,
    q: 'What volume do 2 moles of an ideal gas occupy at STP?',
    lines: ['1 mol of any gas at STP occupies 22.4 L', '∴ 2 mol occupy 22.4 / 2', '= 11.2 L'],
    wrong: 1,
    fix: ['∴ 2 mol occupy 2 × 22.4', '∴ 2 mol occupy 22.4 + 2', '∴ 2 mol occupy 22.4²'],
    why: 'More gas takes more room: 2 × 22.4 = 44.8 L. 11.2 L is the volume of half a mole.',
  },
  {
    id: 'ohms-current',
    subject: 'Physics',
    marks: 2,
    q: 'A 12 V battery is connected across a 4 Ω resistor. Find the current.',
    lines: ['By Ohm’s law, V = IR', '∴ I = R / V', 'I = 4 / 12', '∴ I = 0.33 A'],
    wrong: 1,
    fix: ['∴ I = V / R', '∴ I = V × R', '∴ I = V − R'],
    why: 'From V = IR, divide both sides by R: I = V/R = 12/4 = 3 A.',
  },
  {
    id: 'log-quotient',
    subject: 'Mathematics',
    marks: 2,
    q: 'Given log 2 = 0.3010, find log 5.',
    lines: ['5 = 10 / 2', 'log 5 = log (10 / 2)', 'log 5 = log 10 ÷ log 2', '= 1 ÷ 0.3010'],
    wrong: 2,
    fix: ['log 5 = log 10 − log 2', 'log 5 = log 10 + log 2', 'log 5 = log 2 − log 10'],
    why: 'The log of a quotient is the DIFFERENCE of the logs: log 5 = 1 − 0.3010 = 0.6990.',
  },
];

/** A fresh round: `n` questions in random order. */
export function pickRound(n: number): RedPenQuestion[] {
  return shuffle(QUESTIONS.slice()).slice(0, n);
}

export function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
