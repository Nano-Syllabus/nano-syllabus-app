// The <head> tags for a page, as HTML (server side of useSeo).
import { absolute, SHARE_IMAGE, SITE_NAME, type Seo } from './pages';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** JSON that can sit inside a <script> tag: nothing in it can close the tag. */
export const scriptJson = (v: unknown) => JSON.stringify(v).replace(/[<>&\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

export function headHtml({ title, description = '', path, image, noindex, jsonLd = [] }: Seo): string {
  const meta = (attr: 'name' | 'property', key: string, content: string) => `<meta ${attr}="${key}" content="${esc(content)}">`;
  const canonical = path && !noindex ? absolute(path) : undefined;
  const out = [`<title>${esc(title)}</title>`, meta('name', 'description', description)];
  out.push(meta('name', 'robots', noindex ? 'noindex' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'));
  if (canonical) out.push(`<link rel="canonical" href="${esc(canonical)}">`, meta('property', 'og:url', canonical));
  out.push(
    meta('property', 'og:site_name', SITE_NAME),
    meta('property', 'og:type', 'website'),
    meta('property', 'og:locale', 'en_US'),
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    meta('property', 'og:image', absolute(image ?? SHARE_IMAGE)),
    meta('property', 'og:image:alt', title),
  );
  if (!image || image.startsWith('/og/')) out.push(meta('property', 'og:image:width', '1200'), meta('property', 'og:image:height', '630'));
  out.push(
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', title),
    meta('name', 'twitter:description', description),
    meta('name', 'twitter:image', absolute(image ?? SHARE_IMAGE)),
  );
  for (const ld of jsonLd) out.push(`<script type="application/ld+json">${scriptJson(ld)}</script>`);
  return out.join('\n');
}
