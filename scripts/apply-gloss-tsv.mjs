// Prepare an editor draft from a reviewed TSV.
// Usage: node scripts/apply-gloss-tsv.mjs --level=4 /tmp/hsk4-es.tsv
import { readFileSync } from 'node:fs';
import { readSeed, readSeedVersion } from './seed-catalog.mjs';
import { exportDraft } from './content-publish.mjs';

const args = process.argv.slice(2);
const level = Number(args.find((a) => a.startsWith('--level='))?.split('=')[1] ?? args[args.indexOf('--level') + 1]);
const tsvPath = args.find((a) => !a.startsWith('--') && a.endsWith('.tsv')) ?? args.at(-1);

if (!Number.isFinite(level) || level < 1 || level > 6 || !tsvPath) {
  console.error('Usage: node scripts/apply-gloss-tsv.mjs --level=N file.tsv');
  process.exit(1);
}

const curated = {};
for (const line of readFileSync(tsvPath, 'utf8').split('\n')) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const [ch, gloss, word, pinyin, es, definition] = trimmed.split('\t');
  if (!ch || !gloss) throw new Error(`bad line: ${trimmed}`);
  curated[ch] = {
    gloss,
    definition: definition || gloss,
    example: { word: word || ch, pinyin: pinyin || '', es: es || gloss },
  };
}

const snapshot = readSeed();
const rows = snapshot.characters.filter(row => row.hsk_level === level);
const pending = new Set(Object.keys(curated));
for (const row of rows) {
  if (!pending.delete(row.character)) continue;
  const { gloss, definition, example } = curated[row.character];
  Object.assign(row, { gloss, definition, example: { ...example, pinyin: example.pinyin || row.pinyin } });
}
if (pending.size) throw Error(`Fuera de HSK ${level}: ${[...pending].join(' ')}`);
const files = await exportDraft({ schemaVersion: 1, baseRevision: readSeedVersion().revision, snapshot });
console.log(files.length ? files.join('\n') : 'Sin cambios.');
