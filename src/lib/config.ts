// Deployment settings, read at runtime. The server writes them into every page
// as <script id="ns-config" type="application/json"> (SITE_NAME,
// SITE_DESCRIPTION, CONTENT_URL …), so one client build serves any site or
// environment. It is data, not code, so the Content-Security-Policy needs no
// exception for it. Older servers set window.__NS_CONFIG__ instead.

export type RuntimeConfig = {
  siteName: string;
  siteDescription: string;
  /** Where content releases are served from ("/content/" or a CDN). */
  contentUrl: string;
  /** Lesson-module contract this app implements (see src/content/host.ts). */
  lessonApi: number;
  /** "Continue with Google" is set up on the server. */
  googleAuth: boolean;
  /** The server emails sign-up and password-reset codes. */
  emailCodes: boolean;
};

declare global {
  interface Window {
    __NS_CONFIG__?: Partial<RuntimeConfig>;
  }
}

function embedded(): Partial<RuntimeConfig> | undefined {
  if (typeof document === 'undefined') return undefined;
  if (window.__NS_CONFIG__) return window.__NS_CONFIG__;
  try {
    return JSON.parse(document.getElementById('ns-config')?.textContent || 'null') ?? undefined;
  } catch {
    return undefined;
  }
}
const fromPage = embedded();

export const config: RuntimeConfig = {
  siteName: 'Nano Syllabus',
  siteDescription:
    'Short video lessons and interactive explainers for IOE and Nepali university syllabi. Learn each subject topic by topic.',
  contentUrl: '/content/',
  lessonApi: 1,
  googleAuth: false,
  emailCodes: false,
  ...fromPage,
};

/** A page without the settings in it (they could not be loaded when it was rendered) fetches them before the
 * first render. */
export async function loadRuntimeConfig(): Promise<void> {
  if (typeof window === 'undefined' || fromPage) return;
  try {
    const response = await fetch('/api/config');
    if (!response.ok) return;
    const runtime = await response.json() as Partial<RuntimeConfig>;
    Object.assign(config, runtime);
  } catch {
    // Keep the dev defaults if the API or server is unavailable.
  }
}
