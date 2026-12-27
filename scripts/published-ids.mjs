// Saved progress references published ids, including those of retired words.
import { readHistory, storeHistory } from './seed-history.mjs';
import { readSeed, seedPath } from './seed-catalog.mjs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRevisions, updateRegistry } from './content-publish.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { vocabulary, characters } = readSeed();
const hsk = characters.filter(row => row.hsk_level);
const previous = readHistory();
let registry;
try {
  registry = updateRegistry(previous, { words: vocabulary, characters: hsk }, await loadRevisions(root));
} catch (error) {
  console.error(error.message);
  console.error('Restore or retire missing entries in the editor and refresh the SQLite seed before updating the registry.');
  process.exit(1);
}
const before = Array.isArray(previous) ? previous.length : Object.keys(previous.words).length;
const after = Object.keys(registry.words).length;
if (JSON.stringify(previous) !== JSON.stringify(registry)) storeHistory(seedPath, registry);
console.log(`published-ids: ${after} words (${after - before} new), ${Object.keys(registry.characters).length} characters`);
