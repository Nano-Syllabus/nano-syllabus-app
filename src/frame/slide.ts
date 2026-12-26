// The slide on a phone is the slide on a computer, only smaller (2026-12-26, user: "phone ko output lai real output
// bujhirahxan … ratio fix banaideu, phone portrait and landscape both"). Done from outside the player, so every lesson
// already live has it.

// 1. The player lays a narrow screen out in one column, which a 16:9 picture then shrank to a strip in the middle. It
//    asks with this one query (WIDE in the toolkit's Scene.jsx); here the answer is always the computer's layout, and
//    the player's own camera scales it to fit.
const ask = window.matchMedia.bind(window);
window.matchMedia = (q: string) => ask(/min-width:\s*901px/.test(q) && /orientation:\s*landscape/.test(q) ? 'all' : q);

// 2. Safari (every iPhone browser) draws a positioned HTML box inside an SVG at the wrong place and size (WebKit bug
//    23113). KaTeX positions nearly everything, so a figure's "x = 5" landed far from the figure. The same shift made
//    with margins needs no positioned box. (Every such box in KaTeX is a line of no height, moved by `top`.)
const SAFARI = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Android/.test(navigator.userAgent);
const unposition = (label: Element) => {
  for (const el of label.querySelectorAll<HTMLElement>('[style*="top:"]')) {
    const { top } = el.style;
    if (!top) continue;
    el.style.top = '';
    el.style.marginTop = top;
    el.style.marginBottom = `calc(-1 * ${top})`;
  }
  // roots and wide accents: their drawing is laid over the line, cut to its width
  for (const svg of label.querySelectorAll<SVGElement>('.hide-tail > svg')) svg.setAttribute('width', '100%');
};
if (SAFARI) {
  new MutationObserver((list) => {
    const labels = new Set<Element>();
    for (const r of list) {
      const inside = (r.target as Element).closest?.('foreignObject');
      if (inside) labels.add(inside);
      else for (const n of r.addedNodes) if (n instanceof Element) {
        if (n.matches('foreignObject')) labels.add(n);
        for (const f of n.querySelectorAll('foreignObject')) labels.add(f);
      }
    }
    labels.forEach(unposition);
  }).observe(document.documentElement, { subtree: true, childList: true });
}

// 3. The player fits a slide once, as it comes in. Fonts that arrive later, or the picture growing to full screen, left
//    it cut off until the next slide. Whenever slide and picture no longer fit, the player is asked to fit again (it
//    does so on `resize`), once for each pair of sizes, so it can never go round in circles.
let fitted = '';
let soon = 0;
const refit = () => {
  clearTimeout(soon);
  soon = window.setTimeout(() => {
    const stage = document.querySelector<HTMLElement>('.scene-stage');
    const slide = stage?.querySelector<HTMLElement>('.scene-cam');
    if (!stage || !slide || stage.closest('.asking')) return;
    const sizes = [stage.clientWidth, stage.clientHeight, slide.offsetWidth, slide.offsetHeight].join();
    if (sizes === fitted) return;
    fitted = sizes;
    window.dispatchEvent(new Event('resize'));
  }, 120);
};
const sizes = new ResizeObserver(refit);
const watched: Element[] = [];
new MutationObserver(() => {
  const now = [...document.querySelectorAll('.scene-stage, .scene-cam')];
  if (now.length === watched.length && now.every((el, i) => el === watched[i])) return;
  sizes.disconnect();
  watched.splice(0, watched.length, ...now);
  for (const el of now) sizes.observe(el);
}).observe(document.documentElement, { subtree: true, childList: true });

export const SLIDE_CSS = `
/* A finger on the picture plays, skips or slides the volume; it never selects the slide's words (2026-12-26). */
.scene-screen, .scene-screen *, .scene-bar, .scene-bar * { -webkit-user-select: none !important; user-select: none !important; -webkit-touch-callout: none !important; }
.scene-screen :is(input, textarea) { -webkit-user-select: text !important; user-select: text !important; }
.scene-stage { -webkit-tap-highlight-color: transparent; }
/* The figure's height limit is a share of the window, which on a phone is far smaller than the slide it is laid out on. */
@media (max-width: 900px), (max-height: 520px) and (orientation: landscape) {
  .scene-cam.split > .scene-svg { max-height: 500px !important; }
}
/* In full screen on a phone the controls lie over the picture's foot: the slide ends above them. */
@media (max-height: 520px) and (orientation: landscape) {
  .scene.full .scene-screen:not(.asking) { padding-bottom: 50px !important; }
  html:has(.scene.full) .playlist { display: none !important; } /* it showed in the black at the sides */
}
${SAFARI ? `
foreignObject * { position: static !important; }
foreignObject .katex .hide-tail { overflow: visible !important; }
foreignObject .katex .hide-tail > svg { display: block; }
` : ''}`;
