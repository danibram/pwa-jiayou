import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { syllableKey } from '@jiayou/chinese';
import type { Plugin } from 'vite';

export function handian(): Plugin {
  const files = new Map<string, string>();
  return {
    name: 'jiayou-handian',
    apply: (_, { command, mode }) => (command === 'serve' && mode === 'development') || mode === 'handian',
    config(_, { mode }) {
      const dir = join(process.cwd(), '../../.cache/hanyu-pinyin-audio/sreading.org/audio');
      if (existsSync(dir)) {
        for (const file of readdirSync(dir)) {
          if (!file.endsWith('.mp3')) continue;
          const key = syllableKey(file.slice(0, -4).normalize());
          const path = join(dir, file);
          if (key && /zdic\.net/i.test(readFileSync(path).toString('latin1'))) files.set(key, path);
        }
      }
      if (!files.has('ni3') || !files.has('hao3')) {
        if (mode === 'handian') throw new Error('Falta el audio de Hàndiǎn. Consulta docs/audio.md.');
        return;
      }
      return {
        define: { __HANDIAN__: JSON.stringify([...files.keys()]) },
        build: mode === 'handian' ? { outDir: '.cache/handian-dist' } : {},
      };
    },
    configureServer(server) {
      server.middlewares.use('/handian', (req, res, next) => {
        const key = /^\/([a-z]+[2-5]?)\.mp3$/.exec(req.url ?? '')?.[1];
        const path = key && files.get(key);
        if (!path) return next();
        res.setHeader('Content-Type', 'audio/mpeg');
        res.end(readFileSync(path));
      });
    },
    generateBundle() {
      for (const [key, path] of files) {
        this.emitFile({ type: 'asset', fileName: `handian/${key}.mp3`, source: readFileSync(path) });
      }
    },
  };
}
