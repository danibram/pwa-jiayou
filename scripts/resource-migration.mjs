import { readSeed, legacyVocabulary } from './seed-catalog.mjs';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const web = join(root, 'apps/web');
const json = path => JSON.parse(readFileSync(path, 'utf8'));

export function groupFiles(files, size = 64) {
  const keys = Object.keys(files).sort();
  const result = [];
  for (let i = 0; i < keys.length; i += size) {
    const group = keys.slice(i, i + size);
    const entries = Object.fromEntries(group.map(key => [key, files[key]]));
    const bytes = gzipSync(JSON.stringify(entries));
    const hash = createHash('sha256').update(bytes).digest('hex');
    result.push({ hash, keys: group, bytes: bytes.toString('base64') });
  }
  return result;
}

export function prepareResources() {
  const packs = [];
  const snapshot = readSeed();
  const levels = Object.fromEntries(snapshot.characters
    .filter(row => row.hsk_level)
    .map(row => [row.character, row.hsk_level]));
  const strokes = dirname(createRequire(import.meta.url).resolve('hanzi-writer-data/package.json'));
  const byLevel = Array.from({ length: 7 }, () => ({}));
  for (const name of readdirSync(strokes)) {
    if (!/^\p{Script=Han}\.json$/u.test(name)) continue;
    const char = name.slice(0, -5);
    const data = json(join(strokes, name));
    if (!data.strokes?.length || data.medians?.length !== data.strokes.length) throw Error(name);
    byLevel[levels[char] ?? 0]['strokes/' + name] = data;
  }
  for (const [char, level] of Object.entries(levels)) {
    if (!byLevel[level]['strokes/' + char + '.json']) throw Error('Faltan trazos de ' + char);
  }
  for (const files of byLevel) packs.push(...groupFiles(files));
  for (const voice of ['c', 'm', 'f', 'h']) {
    const dir = join(web, voice === 'h' ? '.cache/handian-dist/handian' : 'public/audio/' + voice);
    const files = {};
    for (const file of readdirSync(dir).filter(name => name.endsWith('.mp3'))) {
      files['audio/' + voice + '/' + file] = readFileSync(join(dir, file), 'base64');
    }
    if (!Object.keys(files).length) throw Error('Falta la voz ' + voice);
    packs.push(...groupFiles(files, 48));
  }
  const dir = join(web, 'src/components/origin/forms');
  const forms = Object.fromEntries(readdirSync(dir).filter(f => f.endsWith('.svg')).map(f => ['forms/' + f, readFileSync(join(dir, f), 'utf8')]));
  packs.push(...groupFiles(forms));
  const { words, examples } = legacyVocabulary(snapshot);
  const data = { 'vocabulary/examples': examples, 'vocabulary/starter': { words } };
  return { packs, data };
}

if (import.meta.main) {
  const out = join(root, '.cache/konae-resources.json');
  mkdirSync(dirname(out), { recursive: true });
  const result = prepareResources();
  writeFileSync(out, JSON.stringify(result));
  console.log(out, result.packs.length, 'paquetes,',result.packs.flatMap(group => group.keys).length,'archivos');
}
