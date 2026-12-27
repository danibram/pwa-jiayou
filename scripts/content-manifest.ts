// The content manifest: one entry per pack (characters, strokes, clips and the level's words), with a hash that changes only when that pack's files do.
// vite.config.ts reads it to name each pack's cache; build-media-packs.mjs writes it to
// public/packs/content.json; tests/contentManifest.test.ts checks the two agree.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import type { ContentManifest, ContentSnapshot, PackEntry } from '@jiayou/content';

const SCHEMA = 1;
export const LEVELS = [2, 3, 4, 5, 6];

const filesUnder = (path: string): string[] => {
  if (!existsSync(path)) return [];
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path).sort().flatMap((name) => filesUnder(join(path, name)));
};

const entry = (root: string, id: string, paths: string[], level?: number, files?: Map<string, string>): PackEntry => {
  const hash = createHash('sha256');
  let size = 0;
  for (const file of paths.flatMap((path) => filesUnder(join(root, path)))) {
    const body = readFileSync(file);
    hash.update(relative(root, file));
    hash.update(body);
    size += body.length;
  }
  for (const [path, body] of files ?? []) {
    if (path !== `packs/hsk${level}.json` && path !== `packs/hsk${level}/words.json`) continue;
    hash.update(path);
    hash.update(body);
    size += Buffer.byteLength(body);
  }
  return { id, ...(level ? { level } : {}), hash: hash.digest('hex').slice(0, 12), size, schema: SCHEMA };
};

export function levelFiles(snapshot: ContentSnapshot) {
  const files = new Map<string, string>();
  for (const level of LEVELS) {
    files.set(`packs/hsk${level}.json`, JSON.stringify(snapshot.characters.filter(row => row.hsk_level === level)));
    files.set(`packs/hsk${level}/words.json`, JSON.stringify(snapshot.vocabulary.filter(row => row.level === level && !row.retired)));
  }
  return files;
}

export const contentManifest = (root: string, files: Map<string, string>): ContentManifest => ({
  packs: [
    ...LEVELS.filter(level => existsSync(join(root, `public/packs/hsk${level}`)))
      .map(level => entry(root, `hsk${level}`, [`public/packs/hsk${level}`], level, files)),
    entry(root, 'audio', ['public/audio']),
  ],
});

/** Only counts and sizes ship with the search index. Stroke paths stay in their packs. */
export function strokeMetadata(root: string, snapshot?: ContentSnapshot) {
  const counts: Record<string, number> = {};
  const bytes: Record<number, number> = {};
  for (const level of [1, ...LEVELS]) {
    const dir = join(root, 'public', level === 1 ? '' : `packs/hsk${level}`, 'strokes');
    bytes[level] = 0;
    for (const file of readdirSync(dir).filter((name) => name.endsWith('.json'))) {
      const body = readFileSync(join(dir, file));
      counts[file.slice(0, -5)] = JSON.parse(body.toString()).strokes.length;
      bytes[level] += body.length;
    }
  }
  if (!snapshot) return {
    __STROKE_COUNTS__: JSON.stringify(counts),
    __STROKE_BYTES__: JSON.stringify(bytes),
    __MISSING_STROKES__: '""',
  };
  const data = createRequire(join(root, 'package.json')).resolve('hanzi-writer-data/package.json');
  const available = new Set(readdirSync(dirname(data)));
  const forms = new Set<string>();
  for (const row of snapshot.characters) {
    forms.add(row.character);
    forms.add(row.traditional);
  }
  const missing = [...forms].filter((c) => !counts[c] && !available.has(`${c}.json`));
  return {
    __STROKE_COUNTS__: JSON.stringify(counts),
    __STROKE_BYTES__: JSON.stringify(bytes),
    __MISSING_STROKES__: JSON.stringify(missing.join('')),
  };
}
