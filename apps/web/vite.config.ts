import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { defineConfig } from 'vite';
import solid from 'vite-plugin-solid';
import { VitePWA } from 'vite-plugin-pwa';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import type { Plugin } from 'vite';
import { contentManifest, LEVELS, strokeMetadata, wordListPath } from '../../scripts/content-manifest.ts';
import { packCacheName } from '@jiayou/content';
import { assetCache } from './src/utils/offlineAssets';
import { handian } from './handian';
import handianClips from './src/data/syllable-clips-handian.json';

// Hashed from the files themselves, so a pack changed without rebuilding content.json still gets a
// new cache. Only that pack's cache changes; the others keep what the learner already downloaded.
const content = contentManifest(process.cwd());
const konae = !!process.env.VITE_KONAE_MEDIA_ROOT;
const strokeDir = process.env.JIAYOU_STROKE_DIR;
const common = strokeDir && gzipSync(readFileSync('src/data/commonCharacters.json'), { level: 9 });
const commonName = common && 'assets/common-' + createHash('sha256').update(common).digest('hex') + '.gz';

/** Words per HSK level, so the level pickers can say how big a list is before it is downloaded. */
const wordLevels: Record<string, number> = {};
const wordCounts = Object.fromEntries([1, ...LEVELS].map((level) => {
  const words: unknown = JSON.parse(readFileSync(join(process.cwd(), wordListPath(level)), 'utf8'));
  if (!Array.isArray(words)) throw new Error('Invalid HSK word list');
  for (const word of words) wordLevels[word.id] = level;
  return [level, words.length];
}));

/**
 * HSK 2 to 6 words are not in the JavaScript. Each level's list is served at packs/hskN/words.json,
 * inside its pack, and only downloaded when the learner activates that list.
 */
const levelWordFiles = (): Plugin => {
  const strokesDir = dirname(createRequire(import.meta.url).resolve('hanzi-writer-data/package.json'));
  const glyphFiles = new Set(readdirSync(strokesDir).filter(name => /^\p{Script=Han}\.json$/u.test(name)));
  const wordFile = /^\/packs\/hsk(\d)\/words\.json$/;
  return {
    name: 'jiayou-level-words',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const extra = /^\/strokes\/extra\/([^/?]+)$/.exec(req.url ?? '');
        if (extra) {
          const file = decodeURIComponent(extra[1]);
          if (!glyphFiles.has(file)) return next();
          res.setHeader('content-type', 'application/json');
          return res.end(readFileSync(join(strokesDir, file)));
        }
        const level = Number(wordFile.exec((req.url ?? '').split('?')[0])?.[1]);
        if (!LEVELS.includes(level)) return next();
        res.setHeader('content-type', 'application/json');
        res.end(readFileSync(join(process.cwd(), wordListPath(level))));
      });
    },
    generateBundle() {
      if (common && commonName) {
        this.emitFile({ type: 'asset', fileName: commonName, source: common });
        return;
      }
      if (process.env.VITE_KONAE_FILES_ONLY === '1') return;
      if (!konae) {
        const levels = JSON.parse(readFileSync(join(process.cwd(), 'src/data/characterLevels.json'), 'utf8'));
        for (const file of glyphFiles) {
          if (!levels[file.slice(0, -5)]) this.emitFile({ type: 'asset', fileName: 'strokes/extra/' + file, source: readFileSync(join(strokesDir, file)) });
        }
        this.emitFile({ type: 'asset', fileName: 'licenses/makemeahanzi/ARPHICPL.TXT', source: readFileSync(join(strokesDir, 'ARPHICPL.TXT')) });
      }
      const dir = join(process.cwd(), 'public/strokes');
      const files = readdirSync(dir).filter((file) => file.endsWith('.json')).sort();
      const strokes = Object.fromEntries(files.map((file) => [
        encodeURIComponent(file), JSON.parse(readFileSync(join(dir, file), 'utf8')),
      ]));
      this.emitFile({ type: 'asset', fileName: 'base/strokes.json', source: JSON.stringify(strokes) });
      for (const level of LEVELS) {
        const words = JSON.parse(readFileSync(join(process.cwd(), wordListPath(level)), 'utf8'));
        this.emitFile({ type: 'asset', fileName: `packs/hsk${level}/words.json`, source: JSON.stringify(words) });
      }
    },
  };
};

/**
 * The worker serves clips from the same per-pack cache the app saves them into. Workbox copies a
 * RegExp into the worker as is, but not a function's closure. It tests the whole URL and, for
 * another origin, only a match at its start, so these never match a CDN file.
 */
const audioRoutes = content.packs.map((pack) => ({
  urlPattern: pack.level ? new RegExp(`/packs/hsk${pack.level}/audio/`) : /\/\/[^/]+\/audio\//,
  cacheName: packCacheName(pack),
}));

export default defineConfig({
  define: {
    ...strokeMetadata(process.cwd()),
    __STROKE_PACKS__: strokeDir ? readFileSync(join(strokeDir, 'index.json'), 'utf8') : '{}',
    __COMMON_ASSET__: JSON.stringify(commonName || ''),
    __CONTENT__: JSON.stringify(content),
    __WORD_COUNTS__: JSON.stringify(wordCounts),
    __WORD_LEVELS__: JSON.stringify(wordLevels),
    ...(konae && process.env.VITE_PRIVATE_BETA !== '1' ? { __HANDIAN__: JSON.stringify(handianClips) } : {}),
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith('/data/commonCharacters.json')) return 'common-characters';
          if (id.includes('/node_modules/posthog-js/') || id.includes('/node_modules/@posthog/')) return 'posthog';
          // ts-fsrs loads its FSRS-7 model with a dynamic import, and Vite would put that model in a
          // chunk that imports the entry chunk back. One chunk for the library and srs-kit has no such
          // cycle, and `globPatterns` below precaches it, so the first review works offline.
          if (/\/node_modules\/(ts-fsrs|@open-spaced-repetition\/srs-kit)\//.test(id)) return 'fsrs';
        },
      },
    },
  },
  plugins: [
    solid(),
    handian(),
    levelWordFiles(),
    {
      name: 'jiayou-offline-assets',
      enforce: 'post',
      generateBundle(_, bundle) {
        const files = Object.keys(bundle).filter(file => /^assets\/.*\.(js|webp)$/.test(file)
          && !/^assets\/(index|fsrs|posthog|workbox-window[^/]*)-/.test(file));
        if (commonName) files.push(commonName);
        else if (process.env.VITE_KONAE_FILES_ONLY !== '1') files.push('base/strokes.json');
        files.push('fonts/wenkai-hsk.woff2', 'fonts/wenkai-general.woff2');
        this.emitFile({ type: 'asset', fileName: 'offline-assets.json', source: JSON.stringify(files.sort()) });
      },
    },
    VitePWA({
      registerType: 'prompt',
      includeManifestIcons: false,
      manifest: {
        name: '加油 · Hanzi HSK',
        short_name: '加油',
        description: 'Aprende y repasa caracteres chinos HSK: tarjetas, repaso y orden de trazos',
        theme_color: '#ecdcb8',
        background_color: '#ecdcb8',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          {
            src: '/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Konae inserts a blocking script before the app. Keep it with the matching kernel.
        additionalManifestEntries: konae
          ? [{ url: '/runtime.js', revision: JSON.parse(readFileSync('../../konae/konae.json', 'utf8')).kernel }]
          : [],
        navigateFallbackDenylist: [/^\/editor(?:\.html|\/)?$/, /^\/_konae(?:\/|$)/],
        globPatterns: ['*.{png,svg,ico,html}', 'offline-assets.json', 'assets/*.css', 'assets/{index,fsrs,workbox-window*}-*.js'],
        // Optional HSK lists are fetched into their own cache after the user asks for them.
        globIgnores: ['assets/posthog-*.js', '**/packs/**', '**/audio/**', 'strokes/**'],
        runtimeCaching: [
          {
            urlPattern: /\/(?:assets\/[^/]+\.(?:js|webp|gz)|fonts\/[^/]+\.woff2)$/,
            handler: 'CacheFirst',
            options: { cacheName: assetCache, cacheableResponse: { statuses: [200] } },
          },
          // The app saves pack clips into these caches itself; <audio> requests only see them through the worker.
          // Strokes and lists are read with caches.match and stay off these routes.
          ...audioRoutes.map(({ urlPattern, cacheName }) => ({
            urlPattern,
            handler: 'CacheFirst' as const,
            options: {
              cacheName,
              rangeRequests: true,
              // A missing clip comes back as the HTML shell with status 200; never store that as audio.
              cacheableResponse: { statuses: [200], headers: { 'content-type': 'audio/mpeg' } },
            },
          })),
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365, // 1 año
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-files',
              expiration: {
                maxEntries: 200,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './tests/setup.ts',
  },
});

