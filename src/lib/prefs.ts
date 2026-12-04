// Preferences kept on this device (Figma 610:2309). Theme lives in ui/theme.ts
// and the answer language on the server (User.languagePref); everything else
// here has no server field yet, so it is stored in localStorage only.
import { useEffect, useState } from 'react';

export type Prefs = {
  motion: 'on' | 'off' | 'auto';
  teacher: 'tutor' | 'lecturer';
  board: 'blue' | 'white';
  sound: boolean;
  dailyReminder: boolean;
  streakAlerts: boolean;
  offers: boolean;
};

const KEY = 'ns-prefs-v1';
const DEFAULTS: Prefs = { motion: 'off', teacher: 'tutor', board: 'blue', sound: true, dailyReminder: true, streakAlerts: true, offers: true };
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
