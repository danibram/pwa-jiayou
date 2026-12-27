import { legacyVocabulary } from '../../scripts/seed-catalog.mjs';
import { drawingIds } from './drawingIds';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import solid from 'vite-plugin-solid';
import tailwindcss from 'tailwindcss';

const editorRoot = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

export default defineConfig({
  root: editorRoot,
  base: './',
  plugins: [solid()],
  define: { __LEGACY_VOCABULARY__: JSON.stringify(legacyVocabulary()), __EDITOR_DRAWINGS__: JSON.stringify(drawingIds) },
  css: { postcss: { plugins: [tailwindcss({ config: fileURLToPath(new URL('./tailwind.config.js', import.meta.url)) })] } },
  // The editor reuses the app's code from ../web/src, outside its own root.
  server: { host: '127.0.0.1', port: 4318, fs: { allow: [repoRoot] } },
  build: { copyPublicDir: false, outDir: 'dist', emptyOutDir: true },
});
