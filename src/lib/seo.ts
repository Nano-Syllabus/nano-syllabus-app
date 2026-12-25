import { useEffect } from 'react';
import { config } from './config';
import { absolute, SHARE_IMAGE, type Seo } from './pages';

// Keeps <head> right while the user navigates inside the app. The first load already has these tags from the
// server, written from the same data (src/lib/pages.ts), so crawlers that don't run JavaScript see them too.

export const SITE = config.siteName;
export const SITE_DESCRIPTION = config.siteDescription;

function meta(attr: 'name' | 'property', key: string, content: string | undefined) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (content === undefined) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = content;
}

function link(rel: string, href: string | undefined) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!href) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    document.head.appendChild(el);
  }
  el.href = href;
}

export function useSeo({ title, description = SITE_DESCRIPTION, path, image, noindex, jsonLd }: Seo) {
  const ld = jsonLd?.length ? JSON.stringify(jsonLd) : '';
  useEffect(() => {
    document.title = title;
    const canonical = path && !noindex ? absolute(path) : undefined;
    const picture = absolute(image ?? SHARE_IMAGE);
    meta('name', 'description', description);
    meta('name', 'robots', canonical ? 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1' : 'noindex');
    link('canonical', canonical);
    meta('property', 'og:title', title);
    meta('property', 'og:description', description);
    meta('property', 'og:url', canonical);
    meta('property', 'og:image', picture);
    meta('property', 'og:image:alt', title);
    const sized = !image || image.startsWith('/og/');
    meta('property', 'og:image:width', sized ? '1200' : undefined);
    meta('property', 'og:image:height', sized ? '630' : undefined);
    meta('name', 'twitter:title', title);
    meta('name', 'twitter:description', description);
    meta('name', 'twitter:image', picture);

    document.head.querySelectorAll('script[type="application/ld+json"]').forEach((s) => s.remove());
    for (const one of ld ? (JSON.parse(ld) as unknown[]) : []) {
      const s = document.createElement('script');
      s.type = 'application/ld+json';
      s.textContent = JSON.stringify(one);
      document.head.appendChild(s);
    }
  }, [title, description, path, image, noindex, ld]);
}
