// Runs inline in <head>, before first paint: the theme chosen in the app (ns-theme-v2, the old app's key), light by
// default. The Content-Security-Policy allows it by its hash (src/server/security.ts; the Go server hashes its own copy).
export const THEME_INIT =
  "(function(){try{var v=localStorage.getItem('ns-theme-v2');if(v==='system')v=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';if(v!=='dark')v='light';document.documentElement.setAttribute('data-theme',v);document.documentElement.style.colorScheme=v;}catch(e){document.documentElement.setAttribute('data-theme','light');}})();";

/** The landing's prefetch rules: the browser fetches the likely next page while the pointer is on its link. */
export const SPECULATION = JSON.stringify({
  prefetch: [{ where: { or: ['/courses', '/programs/*', '/login*', '/demo'].map((href_matches) => ({ href_matches })) }, eagerness: 'moderate' }],
});
