// What each public page tells search engines. One place for both: the server writes these tags into the HTML
// (src/lib/head.ts) and useSeo keeps the same ones while the visitor moves around inside the app.
import type { Program } from '../data/curriculum';
import type { CourseCard, CourseDetail } from './types';

export const SITE_URL = 'https://nanosyllabus.com';
export const SITE_NAME = 'Nano Syllabus';
export const SHARE_IMAGE = '/og-image.jpg';

/** The picture a shared course link shows, drawn by the server from the course's own slides (nano-syllabus-server
 *  internal/sharecard). `version` changes with the course, because Discord and Facebook keep a picture for as long as
 *  its address stays the same. CARD: raise it with cardDesign in the server's sharecard.go when the drawing changes. */
const CARD = 1;
export const courseCard = (slug: string, version: string | number = 0) => `/og/courses/${slug}.jpg?v=${CARD}-${new Date(version).getTime() || 0}`;

export type Seo = {
  title: string;
  description?: string;
  /** Path for the canonical URL, e.g. "/courses/electrical-machines". Omit for private pages. */
  path?: string;
  image?: string;
  /** Private / signed-in pages: keep them out of search results. */
  noindex?: boolean;
  jsonLd?: Record<string, unknown>[];
};

export const absolute = (url: string) => new URL(url, SITE_URL).href;

const ORG = { '@type': 'EducationalOrganization', '@id': `${SITE_URL}/#org`, name: SITE_NAME, url: `${SITE_URL}/` };

const crumbs = (...trail: [name: string, path: string][]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: trail.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: absolute(path) })),
});

/** Cut at a word, for search results that show about 160 characters. */
export function clip(text: string, max = 160) {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  return t.slice(0, t.lastIndexOf(' ', max - 1)).replace(/[,;:.\s]+$/, '') + '…';
}

/** Search engines want the workload as an ISO 8601 duration ("PT14H"). */
const workload = (seconds?: number) => (seconds ? { courseWorkload: `PT${Math.max(1, Math.round(seconds / 3600))}H` } : {});

export function coursesSeo(programs: Program[]): Seo {
  const open = programs.filter((p) => !p.soon);
  return {
    title: `Find your course: syllabus video lectures · ${SITE_NAME}`,
    description: 'Pick your level and study your exact syllabus with short video lectures, topic by topic, from SEE to your final semester.',
    path: '/courses',
    jsonLd: [
      ...(open.length
        ? [{
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            itemListElement: open.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: absolute(`/programs/${p.slug}`) })),
          }]
        : []),
      crumbs(['Home', '/'], ['Courses', '/courses']),
    ],
  };
}

export function courseSeo(c: CourseDetail): Seo {
  const path = `/courses/${c.slug}`;
  return {
    title: `${c.title}: video lectures, topic by topic · ${SITE_NAME}`,
    description: clip(c.tagline || c.description),
    path,
    image: courseCard(c.slug, c.updatedAt),
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Course',
        name: c.title,
        description: c.description || c.tagline,
        url: absolute(path),
        ...(c.coverUrl ? { image: absolute(c.coverUrl) } : {}),
        provider: ORG,
        offers: {
          '@type': 'Offer',
          category: c.pricePaisa === 0 ? 'Free' : 'Paid',
          price: (c.pricePaisa / 100).toString(),
          priceCurrency: 'NPR',
          url: absolute(path),
        },
        hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'Online', ...workload(c.durationSeconds) },
      },
      crumbs(['Home', '/'], ['Courses', '/courses'], [c.title, path]),
    ],
  };
}

export function programSeo(p: Program, cards: CourseCard[] = []): Seo {
  const path = `/programs/${p.slug}`;
  const subjects = p.semesters.flatMap((s) => s.subjects);
  const linked = new Set(subjects.map((s) => s.course).filter(Boolean));
  const seconds = cards.filter((c) => linked.has(c.slug)).reduce((n, c) => n + (c.durationSeconds ?? 0), 0);
  const place = p.place || p.university;
  const description = `Study ${p.short}${place ? ` (${place})` : ''} topic by topic: short video lectures and solved past questions, in Nepali and English.`;
  return {
    title: `${p.short} syllabus and video lectures (${p.name.replace(/^Bachelor(?:'s)? (?:in|of) /i, '')}) · ${SITE_NAME}`,
    description,
    path,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Course',
        name: p.name,
        description,
        url: absolute(path),
        provider: ORG,
        hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'Online', ...workload(seconds) },
      },
      crumbs(['Home', '/'], ['Courses', '/courses'], [p.short, path]),
    ],
  };
}

export const gamesSeo = (): Seo => ({
  title: `Exam games on real IOE-style questions · ${SITE_NAME}`,
  description: 'Quick exam games built on real IOE-style questions. Free to play.',
  path: '/games',
  image: '/game/red-pen-poster.webp',
});

export const demoSeo = (): Seo => ({
  title: `Demo lesson: projectile motion in 3 minutes · ${SITE_NAME}`,
  description: 'Why does 45° go the furthest, and why do 30° and 60° land on the same spot? A free interactive video lesson. No sign-in needed.',
  path: '/demo',
});

export const redPenSeo = (): Seo => ({
  title: `Red Pen · IOE Edition · ${SITE_NAME}`,
  description: "This answer looks right. It's not. Catch the mistake in real IOE-style answers before the examiner does. Free to play.",
  path: '/games/red-pen',
  image: '/game/red-pen-poster.webp',
});

/** The landing's structured data: who we are, the site, and the questions answered on the page. */
export function landingJsonLd(faqs: { q: string; a: string }[]): Record<string, unknown>[] {
  return [
    {
      '@context': 'https://schema.org',
      ...ORG,
      logo: absolute('/icon-512.png'),
      sameAs: ['https://www.facebook.com/nanosyllabus', 'https://www.instagram.com/nanosyllabus', 'https://www.linkedin.com/company/nanosyllabus', 'https://www.youtube.com/@nanosyllabus'],
    },
    { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, alternateName: 'NanoSyllabus', url: `${SITE_URL}/`, publisher: { '@id': `${SITE_URL}/#org` } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ];
}
