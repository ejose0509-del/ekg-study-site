import { defineConfig } from 'vite';

// GitHub Pages serves the site from /<repo-name>/
export default defineConfig({
  base: process.env.BASE_PATH || '/ekg-study-site/',
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
