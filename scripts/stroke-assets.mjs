import { deepStrictEqual } from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { encodeStrokes, decodeStrokes } from '../apps/web/src/utils/strokeBinary.ts';

const source = dirname(createRequire(import.meta.url).resolve('hanzi-writer-data/package.json'));

export function strokeAssets(dir) {
  const levels = new Map();
  for (let level = 1; level <= 6; level++) {
    const folder = level === 1 ? 'strokes' : `packs/hsk${level}/strokes`;
    const files = readdirSync(new URL(`../apps/web/public/${folder}/`, import.meta.url));
    for (const file of files) if (file.endsWith('.json')) levels.set(file.slice(0, -5), level);
  }
  const byLevel = Array.from({ length: 7 }, () => []);
  const available = new Set(readdirSync(source).filter(name => /^\p{Script=Han}\.json$/u.test(name)).sort());
  for (const char of levels.keys()) if (!available.has(char + '.json')) throw Error('Faltan trazos de ' + char);
  for (const name of available) {
    const char = name.slice(0, -5);
    byLevel[levels.get(char) ?? 0].push(char);
  }
  mkdirSync(dir, { recursive: true });
  const groups = {};
  for (const chars of byLevel) {
    for (let i = 0; i < chars.length; i += 64) {
      const batch = chars.slice(i, i + 64);
      const glyphs = batch.map(char => JSON.parse(readFileSync(join(source, char + '.json'))));
      const encoded = encodeStrokes(glyphs);
      deepStrictEqual(decodeStrokes(encoded, batch.length), glyphs);
      const bytes = gzipSync(encoded, { level: 9 });
      const hash = createHash('sha256').update(bytes).digest('hex');
      writeFileSync(join(dir, hash + '.gz'), bytes);
      groups[hash] = batch.join('');
    }
  }
  return groups;
}
