import { legacyVocabulary } from '../../scripts/seed-catalog.mjs';
import { drawingIds } from './drawingIds';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import solid from 'vite-plugin-solid';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [solid()],
  define: { __LEGACY_VOCABULARY__: JSON.stringify(legacyVocabulary()), __EDITOR_DRAWINGS__: JSON.stringify(drawingIds) },
  css: { postcss: { plugins: [] } },
  test: { include: ['tests/**/*.test.{ts,tsx}'], environment: 'jsdom', globals: true, setupFiles: [fileURLToPath(new URL('./tests/setup.ts', import.meta.url))] },
  resolve: { conditions: ['development', 'browser'] },
});
