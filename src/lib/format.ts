export function price(paisa: number) {
  if (paisa === 0) return 'Free';
  const rupees = paisa / 100;
  return `Rs ${rupees.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function duration(seconds: number) {
  if (!seconds) return '';
  const t = Math.round(seconds);
  const m = Math.floor(t / 60);
  const s = t % 60;
  return m ? `${m}:${String(s).padStart(2, '0')}` : `0:${String(s).padStart(2, '0')}`;
}

export function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}
