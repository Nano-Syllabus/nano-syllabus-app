declare const __BUILD_ID__: string;

declare namespace App {
  interface Locals {
    /** The request carries a session cookie (which may turn out to be an old one). */
    signedIn: boolean;
  }
}

// Declared by hand: Cloudflare's full types replace the browser's own (Element, Document …) for the whole project.
declare module 'cloudflare:workers' {
  export const env: { ORIGIN: string };
}
