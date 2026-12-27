import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync } from 'node:fs';
import { readSeed } from './seed-catalog.mjs';
import { join } from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import {
  characterLists, contentHash, dictionaryCounts, isCardList, orderedCharacters,
  parseCharacterIndex, parseCharacterLevel, parseCommonCharacters, parseDictionaryRelease,
  publicationParts, validateSnapshot,
} from '@jiayou/content';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
function importCardDetails(rows) {
  const defaults = new Map(readSeed().characters.map(row => [row.character, row]));
  return rows.map(row => {
    const source = defaults.get(row.character);
    if (!source) return row;
    const card = { ...row };
    if (!card.parts && !card.shape) {
      if (source.parts) card.parts = source.parts;
      if (source.shape) card.shape = source.shape;
    }
    const breakdown = card.parts ?? card.shape;
    if (breakdown && !card.stroke_count) card.stroke_count = breakdown.strokes.length;
    if (!card.sentence && source.sentence) card.sentence = source.sentence;
    return card;
  });
}

export function storePublication(db, revision, parts) {
  const block = db.prepare('INSERT INTO dictionary_parts (revision,list,position,payload) VALUES (?,?,?,?)');
  const card = db.prepare('INSERT INTO dictionary_cards (revision,character,list,position,ordinal,payload) VALUES (?,?,?,?,?,?)');
  for (const { list, position, payload } of parts) {
    if (!isCardList(list)) block.run(revision, list, position, payload);
    else for (const [ordinal, row] of JSON.parse(payload).entries()) {
      card.run(revision, row.character, list, position, ordinal, JSON.stringify(row));
    }
  }
}

const latest = db => parseDictionaryRelease(db.prepare('SELECT * FROM dictionary_releases ORDER BY version DESC LIMIT 1').get());

export async function planCards(db) {
  const base = latest(db);
  if (base.manifest.charIndex?.cards) return { base };
  if (!base.manifest.charIndex?.common) throw Error('Primero importa las fichas HSK y los caracteres sin nivel.');
  const existing = db.prepare('SELECT list, position, payload FROM dictionary_parts WHERE revision=? ORDER BY list,position').all(base.revision);
  const load = async list => {
    const chunks = existing.filter(chunk => chunk.list === list);
    const rows = chunks.flatMap(chunk => JSON.parse(chunk.payload));
    const expected = dictionaryCounts(base.manifest, list);
    if (chunks.length !== expected.parts || chunks.some((chunk, i) => chunk.position !== i)
      || rows.length !== expected.count || (expected.hash && expected.hash !== await contentHash(rows))) {
      throw Error('Datos incompletos en ' + list);
    }
    return rows;
  };
  const index = parseCharacterIndex(await load('charIndex'));
  const levels = await Promise.all(characterLists.map(async (list, i) => parseCharacterLevel(await load(list), i + 1)));
  const common = parseCommonCharacters(await load('characters'));
  const characters = importCardDetails([...orderedCharacters(index, levels), ...common]);
  const cards = { schemaVersion: 1, characters, topics: [], vocabulary: [] };
  validateSnapshot(cards);
  const next = await publicationParts(cards, base.manifest.charIndex.resources);
  const manifest = { ...base.manifest, charIndex: { ...next.manifest.charIndex, cards: 1 } };
  for (const list of characterLists) manifest[list] = next.manifest[list];
  const shared = existing.filter(part => !isCardList(part.list) && part.list !== 'charIndex');
  for (const key of Object.keys(base.manifest)) {
    if (key === 'charIndex' || isCardList(key)) continue;
    const chunks = shared.filter(part => part.list === key);
    if (chunks.length !== base.manifest[key].parts || chunks.some((part, i) => part.position !== i)
        || chunks.reduce((n, part) => n + JSON.parse(part.payload).length, 0) !== base.manifest[key].count) {
      throw Error('Lista incompleta en ' + key);
    }
  }
  return {
    base, revision: randomUUID(), manifest, count: characters.length,
    notes: 'Las fichas incluyen sus componentes y frases de ejemplo.',
    parts: [...next.parts.filter(part => isCardList(part.list) || part.list === 'charIndex'), ...shared],
  };
}

export async function migrateCards(project) {
  const db = new DatabaseSync(realpathSync(join(project, 'data/database.sqlite')));
  try {
    const { base, revision, manifest, notes, count, parts } = await planCards(db);
    if (!revision) return { version: base.version, migrated: 0 };
    const dir = join(project, '.konae/backups');
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const copy = join(dir, 'before-cards-' + Date.now() + '.sqlite');
    await backup(db, copy);
    db.exec('BEGIN IMMEDIATE');
    if (latest(db).revision !== base.revision) throw Error('El diccionario ha cambiado. Repite la migración.');
    db.exec(read('konae/app/schema.sql'));
    storePublication(db, revision, parts);
    db.prepare("INSERT INTO dictionary_releases (revision,version,date,notes,manifest) VALUES (?,?,date('now'),?,?)")
      .run(revision, base.version + 1, notes, JSON.stringify(manifest));
    db.exec('COMMIT');
    return { version: base.version + 1, migrated: count, copy };
  } finally {
    if (db.isTransaction) db.exec('ROLLBACK');
    db.close();
  }
}

if (import.meta.main) console.log(await migrateCards(process.argv[2] ?? fileURLToPath(new URL('../konae', import.meta.url))));
