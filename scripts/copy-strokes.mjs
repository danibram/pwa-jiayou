// Copies hanzi-writer stroke data for HSK 1 into public/strokes,
// so the stroke mode works offline and gets precached by the service worker.
import { readSeed } from './seed-catalog.mjs';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'node_modules/hanzi-writer-data');
const target = join(root, 'apps/web/public/strokes');
mkdirSync(target, { recursive: true });

const chars = readSeed().characters.filter(row => row.hsk_level === 1).map(row => row.character);
// Levels 2–6 ship strokes inside public/packs/hskN/strokes/ (see build-media-packs.mjs).

const missing = [];
for (const char of chars) {
    const file = join(source, `${char}.json`);
    if (existsSync(file)) copyFileSync(file, join(target, `${char}.json`));
    else missing.push(char);
}

console.log(`strokes: ${chars.length - missing.length}/${chars.length} copied`);
if (missing.length) console.log(`missing: ${missing.join(' ')}`);
