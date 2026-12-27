/// <reference types="vite-plugin-pwa/client" />
/** The content manifest, built from the pack files by vite.config.ts. */
declare const __CONTENT__: import('@jiayou/content').ContentManifest;
declare const __HANDIAN__: string[];
/** Words per HSK level, counted from the lists at build time. */
declare const __WORD_LEVELS__: Record<string, number>;
declare const __WORD_COUNTS__: Record<number, number>;
declare const __STROKE_COUNTS__: Record<string, number>;
declare const __MISSING_STROKES__: string;
declare const __STROKE_BYTES__: Record<number, number>;
declare const __STROKE_PACKS__: Record<string, string>;

declare module 'virtual:jiayou-seed' {
  export const snapshot: import('@jiayou/content').ContentSnapshot;
  export const version: import('./data/contentVersion').ContentVersion | null;
}
