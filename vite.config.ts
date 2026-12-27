/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { brand, brandCss } from './src/config/brand.ts';

export default defineConfig({
  // Relative paths, because the published page loads its own files that way.
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'dayform-brand',
      transformIndexHtml: {
        // Before Vite processes the inline style, which would drop the placeholder comment.
        order: 'pre',
        handler: (html) =>
          html
            .replaceAll('%BRAND_NAME%', brand.name)
            .replaceAll('%BRAND_DESCRIPTION%', brand.description)
            .replace('/*BRAND_CSS*/', brandCss),
      },
    },
  ],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
  // Some tests try hundreds of days, which takes a while when the machine is busy with other work.
  test: { include: ['tests/logic/**/*.test.ts'], testTimeout: 30_000 },
});
