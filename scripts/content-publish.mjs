import { readHistory } from './seed-history.mjs';
// Export a draft for review. Only Konae publishes content.
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as content from '@jiayou/content';
import { validateDraft } from '@jiayou/content';
import { readSeed, readSeedVersion } from './seed-catalog.mjs';

const defaultRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const json = (value, indent = 2) => `${JSON.stringify(value, null, indent)}\n`;
const hash = (value) => createHash('sha256').update(value).digest('hex');
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));
const readOptional = async (path, fallback) => {
  try { return await readJson(path); }
  catch (error) { if (error.code === 'ENOENT') return fallback; throw error; }
};

/**
 * Revisions come from @jiayou/content, the code the app runs, so a published revision is the value the
 * app computes and not a copy of the rule. Async for the callers that awaited the old loader.
 */
export async function loadRevisions() {
  return content;
}

export const REGISTRY_PATH = 'published-ids.json';
export const REGISTRY_SCHEMA = 2;

/** The list a word row is filed under: hsk1 to hsk6, or extra when it has no level. */
export const listOf = (row) => (row.level === undefined ? 'extra' : `hsk${row.level}`);

const sortedEntries = (record) => Object.fromEntries(Object.entries(record).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

/**
 * The registry after publishing `words` and `characters`. Pure, so tests can pass revision functions.
 * - An id never leaves the registry. A word row missing from `words` is an error: retire it instead
 *   (row.retired), which keeps the row in the snapshot and its id taken.
 * - A word is "available" or "retired"; `list` says where it ships (hsk2 to hsk6 come with their pack).
 * - `revisions` lists every revision published for the id, oldest first. A changed revision is
 *   appended, so attempts saved against an older one can still be told apart from a missing id.
 * The first registry was a bare array of HSK ids; those ids are read as published words.
 */
export function updateRegistry(previous, { words, characters }, revise) {
  const legacy = Array.isArray(previous);
  const prior = legacy
    ? { words: Object.fromEntries(previous.map((id) => [id, { revisions: [] }])), characters: {} }
    : previous ?? { words: {}, characters: {} };
  const entry = (before, revision, fields) => {
    const revisions = [...(before?.revisions ?? [])];
    if (revisions[revisions.length - 1] !== revision) revisions.push(revision);
    return { ...fields, revisions };
  };
  const nextWords = {};
  for (const row of words) {
    if (nextWords[row.id]) throw new Error(`Id de palabra duplicado: ${row.id}.`);
    nextWords[row.id] = entry(prior.words[row.id], revise.wordRevision(row), { status: row.retired ? 'retired' : 'available', list: listOf(row) });
  }
  const gone = Object.keys(prior.words).filter((id) => !nextWords[id]);
  if (gone.length) throw new Error(`Faltan palabras publicadas: ${gone.join(', ')}. Retíralas en lugar de borrarlas; su id no se puede reutilizar.`);
  const nextCharacters = {};
  for (const row of characters) {
    const id = revise.characterContentId(row.character);
    if (nextCharacters[id]) throw new Error(`Carácter duplicado: ${row.character}.`);
    nextCharacters[id] = entry(prior.characters[id], revise.characterRevision(row), { status: 'available', list: `hsk${row.hsk_level}` });
  }
  const goneChars = Object.keys(prior.characters).filter((id) => !nextCharacters[id]);
  if (goneChars.length) throw new Error(`Faltan caracteres publicados: ${goneChars.join(', ')}.`);
  return { schemaVersion: REGISTRY_SCHEMA, words: sortedEntries(nextWords), characters: sortedEntries(nextCharacters) };
}

/** One id per line, so a promotion's diff shows exactly the entries it touched. */
export const registryJson = (registry) => {
  const block = (record) => {
    const rows = Object.entries(record).map(([id, value]) => `    ${JSON.stringify(id)}: ${JSON.stringify(value)}`);
    return rows.length ? `{\n${rows.join(',\n')}\n  }` : '{}';
  };
  return `{\n  "schemaVersion": ${registry.schemaVersion},\n  "words": ${block(registry.words)},\n  "characters": ${block(registry.characters)}\n}\n`;
};

export const readRegistry = async (root = defaultRoot) => readHistory(join(root, 'content/seed.sqlite'));

/** The ids a draft may not hand to a new word: every id the registry has ever published. */
const publishedWordIds = (registry) => (Array.isArray(registry) ? registry : Object.keys(registry?.words ?? {}));

export const snapshotRevision = (snapshot) => hash(json(snapshot));

export async function planDraft(draft, root = defaultRoot) {
  const path = join(root, 'content/seed.sqlite');
  const base = readSeed(path);
  const version = readSeedVersion(path);
  const registry = await readRegistry(root);
  validateDraft(draft, base, version.revision, publishedWordIds(registry));
  const { snapshot } = draft;
  if (equal(snapshot, base)) return { files: [], version };

  const output = { schemaVersion: 1, baseRevision: version.revision, snapshot };
  const files = [['jiayou-borrador.json', json(output)]];
  const characters = snapshot.characters.filter(row => row.hsk_level);
  const next = updateRegistry(registry, { words: snapshot.vocabulary, characters }, await loadRevisions());
  if (!equal(next, registry)) files.push([REGISTRY_PATH, registryJson(next)]);
  return { files, version };
}

/** Writes the changed files into editor/export/ for manual review. Refuses to clobber files it did not generate. */
export async function exportDraft(draft, root = defaultRoot) {
  const { files } = await planDraft(draft, root);
  const exportDir = join(root, 'apps/editor/export');
  const marker = join(exportDir, '.generated-files.json');
  const previous = await readOptional(marker, []);
  if (!Array.isArray(previous) || previous.some((path) => typeof path !== 'string' || !resolve(exportDir, path).startsWith(`${resolve(exportDir)}${sep}`))) throw new Error('Registro de exportación inválido.');
  for (const [path, body] of files) {
    if (previous.includes(path)) continue;
    const existing = await readFile(join(exportDir, path), 'utf8').catch((error) => { if (error.code === 'ENOENT') return null; throw error; });
    if (existing !== null && existing !== body) throw new Error(`El archivo de exportación ya existe: ${path}`);
  }
  for (const path of previous) await rm(join(exportDir, path), { force: true });
  for (const [path, body] of files) {
    const destination = join(exportDir, path);
    await mkdir(dirname(destination), { recursive: true });
    await writeFile(destination, body);
  }
  if (files.length) {
    await mkdir(exportDir, { recursive: true });
    await writeFile(marker, json(files.map(([path]) => path)));
  } else {
    await rm(marker, { force: true });
  }
  return files.map(([path]) => path);
}

if (import.meta.main) {
  const [action, input] = process.argv.slice(2);
  if (action !== 'import') throw new Error('Publica desde el editor de Konae. Solo se admite import <archivo>.');
  if (!input) throw new Error('Indica el archivo de borrador.');
  const paths = await exportDraft(await readJson(input));
  console.log(paths.length ? `${paths.length} archivos en ${join(defaultRoot, 'apps/editor/export')}` : 'Sin cambios para exportar');
}
