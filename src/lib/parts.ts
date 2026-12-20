// A topic's videos (2026-12-20, user: "going inside video will open that video part only nothing else"): the Lecture
// (all its chapters) and each model question. A row of the course page opens one of them alone: /app/watch/:id?part=
// LECTURE or a segment's id.
import type { CourseDetail, LessonSummary, SubjectDetail } from './types';

type Part = NonNullable<LessonSummary['parts']>[number];
export const LECTURE = 'lecture';
export const isModel = (p: { title: string; model?: boolean }) => p.model === true || /^(model (question|answer)|past (paper|question))/i.test(p.title.trim());

/** A model question as the page prints it (2026-12-20): some were saved with what the lecturer says after them ("Nothing
 *  is given here. We are asked two things…"), some start in lower case, and the site keeps only 160 characters. */
export function questionText(title: string): string {
  const t = title.trim();
  const said = t.search(/(?<=[.?!])\s+(Nothing is given|What is given\?|We are (asked|given)|So we |Here we |Let us |Let's )/);
  const q = said > 0 ? t.slice(0, said) : t.length >= 160 ? `${t.slice(0, t.lastIndexOf(' '))}…` : t;
  return q.charAt(0).toUpperCase() + q.slice(1);
}

/** The video a segment belongs to: a chapter of the lecture is in the Lecture, a model question is its own. */
const videoOf = (parts: Part[], part: string) => { const p = parts.find((x) => x.id === part); return p && isModel(p) ? p.id : LECTURE; };

/** How long a topic's video plays, in seconds: the Concept Video (all its chapters), one model question by its id, or
 *  everything when `part` is left out. 0 = not known (then no length is shown, never a guess). */
export function videoSeconds(parts: Part[] | undefined, part?: string): number {
  const mine = (parts ?? []).filter((p) => (part === undefined ? true : part === LECTURE ? !isModel(p) : p.id === part));
  return mine.every((p) => p.seconds) ? mine.reduce((n, p) => n + p.seconds!, 0) : 0;
}

const seenKey = (user: string | number, lesson: number) => `ns-videos:${user}:${lesson}`;
/** The topic's videos watched to the end on this device. */
export function seenVideos(user: string | number, lesson: number): Set<string> {
  try { return new Set((JSON.parse(localStorage.getItem(seenKey(user, lesson)) ?? '[]') as unknown[]).map(String)); } catch { return new Set(); }
}

/** Notes on this device that one video was watched to its end. True once every video of the topic has been: only then
 *  is the topic done. */
export function finishedVideo(user: string | number, lesson: number, parts: Part[], part: string): boolean {
  const seen = seenVideos(user, lesson);
  seen.add(videoOf(parts, part));
  try { localStorage.setItem(seenKey(user, lesson), JSON.stringify([...seen])); } catch { /* private mode */ }
  return [...new Set(parts.map((p) => videoOf(parts, p.id)))].every((v) => seen.has(v));
}

/** A lesson with the unit it is in ("Unit 2: Problem solving using computer"), for Last Minute Prep. */
export type PrepLesson = LessonSummary & { unit: string };
const byTopic = (a: LessonSummary, b: LessonSummary) => (a.topic ?? '').localeCompare(b.topic ?? '', undefined, { numeric: true });
/** Every lesson of the subject in syllabus order: unit by unit, topic by topic. */
export function prepLessons(c: CourseDetail, details: SubjectDetail[]): PrepLesson[] {
  return c.subjects.flatMap((s, i) => {
    const unit = `Unit ${i + 1}: ${s.title.replace(/^Unit \d+\s*·\s*/, '')}`;
    return [...(details.find((d) => d.slug === s.slug)?.lessons ?? [])].sort(byTopic).map((l) => ({ ...l, unit }));
  });
}
