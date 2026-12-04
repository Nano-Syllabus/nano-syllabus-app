// Light/dark, as in nano_sylabus lib/theme.ts: the choice lives in
// localStorage "ns-theme-v2" and on <html data-theme>. index.html applies it
// before first paint; the sidebar toggle changes it. "system" (shown as Auto in
// Preferences) follows the OS setting and keeps following it while the page is open.

export type Theme = 'light' | 'dark';
export type ThemeMode = Theme | 'system';
const KEY = 'ns-theme-v2';
const listeners = new Set<(t: Theme) => void>();
const dark = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

export function getTheme(): Theme {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

export function getThemeMode(): ThemeMode {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'system' || v === 'dark' || v === 'light') return v;
  } catch {
    /* no storage */
  }
  return 'light';
}

function apply(t: Theme) {
  document.documentElement.setAttribute('data-theme', t);
  document.documentElement.style.colorScheme = t;
  listeners.forEach((l) => l(t));
}

function save(v: ThemeMode) {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* private mode: applies for this visit */
  }
}

export function setTheme(t: Theme) {
  save(t);
  apply(t);
}

export function setThemeMode(m: ThemeMode) {
  save(m);
  apply(m === 'system' ? (dark?.matches ? 'dark' : 'light') : m);
}

// While on Auto, follow the OS when it switches.
dark?.addEventListener?.('change', (e) => {
  if (getThemeMode() === 'system') apply(e.matches ? 'dark' : 'light');
});

export function onTheme(l: (t: Theme) => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}
