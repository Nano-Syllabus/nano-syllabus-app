// People share the address they are on, and that is an app address (/app/courses/…): its preview is the course, the
// lesson or the programme it is about (2026-12-25, user: "make this preview awesome"). It says only what the public
// pages say and stays out of search results. Keep in step with appHead in the Go server's internal/httpapi/spa.go.
import { PROGRAMS } from '../data/curriculum';
import { clip, courseCard, courseSeo, programSeo, SITE_NAME, type Seo } from '../lib/pages';
import { course, lesson, programs } from './origin';

type SharedLesson = { title: string; description?: string; course: { slug: string; title: string } };

const quiet = ({ title, description, image }: Seo): Seo => ({ title, description, image, noindex: true });

/** undefined = nothing special about this address, or the server did not answer: the page opens all the same. */
export async function sharedSeo(path: string): Promise<Seo | undefined> {
  try {
    const watch = /^\/(?:app\/watch|preview)\/(\d{1,12})$/.exec(path);
    if (watch) {
      const l = (await lesson(Number(watch[1]))) as SharedLesson | null;
      if (!l) return;
      return { title: `${l.title} · ${l.course.title} · ${SITE_NAME}`, description: clip(l.description || `A short video lesson of ${l.course.title}.`), image: courseCard(l.course.slug), noindex: true };
    }
    const c = /^\/app\/(?:courses|premium|checkout)\/([a-z0-9-]{1,80})(?:\/[^/]+)?$/.exec(path);
    if (c) {
      const found = await course(c[1]);
      return found ? quiet(courseSeo(found)) : undefined;
    }
    const p = /^\/app\/topics\/([a-z0-9-]{1,80})$/.exec(path);
    if (p) {
      const { programs: list } = await programs();
      const found = (list.length ? list : PROGRAMS).find((x) => x.slug === p[1]);
      return found ? quiet(programSeo(found)) : undefined;
    }
  } catch {
    /* the preview is an extra */
  }
}
