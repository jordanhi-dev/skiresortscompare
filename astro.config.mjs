import { defineConfig } from 'astro/config';

// Pure static output ready for one-click Cloudflare Pages deployment
export default defineConfig({
  output: 'static',
  build: {
    format: 'directory',
  },
});
