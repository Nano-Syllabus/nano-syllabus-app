// Preferences kept on this device (Figma 610:2309): for now only motion. Colours live in ui/theme.ts.
import { useEffect, useState } from 'react';

export type Prefs = {
  motion: 'on' | 'off' | 'auto';
};

const KEY = 'ns-prefs-v1';
const DEFAULTS: Prefs = { motion: 'off' };
const listeners = new Set<(p: Prefs) => void>();

export function getPrefs(): Prefs {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<Prefs>) };
  } catch {
    return DEFAULTS;
  }
}

const osReduce = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

/** Puts data-motion="reduce" on <html> when motion should be cut (ui.css). */
export function applyMotion(p: Prefs = getPrefs()) {
  const reduce = p.motion === 'on' || (p.motion === 'auto' && Boolean(osReduce?.matches));
  if (reduce) document.documentElement.setAttribute('data-motion', 'reduce');
  else document.documentElement.removeAttribute('data-motion');
}
osReduce?.addEventListener?.('change', () => applyMotion());

export function setPref<K extends keyof Prefs>(k: K, v: Prefs[K]) {
  const next = { ...getPrefs(), [k]: v };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: applies for this visit */
  }
  applyMotion(next);
  listeners.forEach((l) => l(next));
}

export function usePrefs() {
  const [p, set] = useState(getPrefs);
  useEffect(() => {
    listeners.add(set);
    return () => void listeners.delete(set);
  }, []);
  return p;
}
