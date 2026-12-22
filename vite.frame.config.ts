// The sealed lesson frame (lesson-frame.html + src/frame). Built apart from the Astro site: lessons import React
// from globalThis.__NS_HOST__ (lesson API 1), so this page keeps the real React 18 while the site runs Preact.
import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: false,
  resolve: { dedupe: ['react', 'react-dom'] },
  oxc: { jsx: { runtime: 'automatic', importSource: 'react' } },
  build: {
    target: 'es2020',
    cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'],
    outDir: 'build/frame',
    emptyOutDir: true,
    rollupOptions: { input: { frame: 'lesson-frame.html' } },
  },
});
