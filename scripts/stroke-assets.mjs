import { deepStrictEqual } from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { encodeStrokes, decodeStrokes } from '../apps/web/src/utils/strokeBinary.ts';

const source = dirname(createRequire(import.meta.url).resolve('hanzi-writer-data/package.json'));

export function strokeAssets(dir) {
  const levels = JSON.parse(readFileSync(new URL('../apps/web/src/data/characterLevels.json', import.meta.url)));
  const byLevel = Array.from({ length: 7 }, () => []);
  const available = new Set(readdirSync(source).filter(name => /^\p{Script=Han}\.json$/u.test(name)).sort());
  for (const char of Object.keys(levels)) if (!available.has(char + '.json')) throw Error('Faltan trazos de ' + char);
  for (const name of available) {
    const char = name.slice(0, -5);
    byLevel[levels[char] ?? 0].push(char);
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
