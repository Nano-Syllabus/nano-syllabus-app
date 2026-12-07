// Where a lesson's Close goes: the page the learner opened the lesson from
// (a programme page, the topics list, a course page), not always the course.
// Lesson pages (/preview/:id, /app/watch/:id) and /demo never count, so "Next lecture"
// chains still close back to where the first lesson was opened.
const LESSON = /^\/(demo$|preview\/|app\/watch\/)/;
let origin: string | null = null;

export function noteOrigin(path: string) {
  if (!LESSON.test(path)) origin = path;
}

// The opening page: in-app first; after a full page load, a same-site referrer.
export function lessonOrigin(): string | null {
  if (origin) return origin;
  try {
    const r = new URL(document.referrer);
    if (r.origin === window.location.origin && !LESSON.test(r.pathname)) return r.pathname + r.search;
  } catch {
    /* no referrer */
  }
  return null;
}
