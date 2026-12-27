import { backup, DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deepStrictEqual } from 'node:assert';
import { characterLists, dictionaryParts, parseDictionaryRelease, validateSnapshot } from '@jiayou/content';

const schema = readFileSync(new URL('../konae/app/schema.sql', import.meta.url), 'utf8');
const partsTable = schema.match(/CREATE TABLE IF NOT EXISTS dictionary_parts \([\s\S]*?\n\);/)[0];

function split(db, release) {
  const { revision, manifest } = release;
  const read = db.prepare('SELECT position, payload FROM dictionary_parts WHERE revision = ? AND list = ? ORDER BY position');
  const chunks = read.all(revision, 'characters');
  if (!chunks.length) return false; // Pruned releases keep their metadata.
  const entries = chunks.flatMap(row => JSON.parse(row.payload));
  if (chunks.length !== manifest.characters.parts || chunks.some((row, i) => row.position !== i)
    || entries.length !== manifest.characters.count) throw new Error('Publicación incompleta ' + revision);
  const snapshot = { schemaVersion: 1, characters: entries, topics: [], vocabulary: [] };
  validateSnapshot(snapshot);
  const next = dictionaryParts(snapshot);
  const insert = db.prepare('INSERT INTO dictionary_parts (revision, list, position, payload) VALUES (?, ?, ?, ?)');
  const lists = ['charIndex', ...characterLists];
  for (const part of next.parts) {
    if (lists.includes(part.list)) insert.run(revision, part.list, part.position, part.payload);
  }
  for (const key of lists) manifest[key] = next.manifest[key];
  delete manifest.characters;
  const rows = key => read.all(revision, key).flatMap(row => JSON.parse(row.payload));
  const byChar = new Map(characterLists.flatMap(rows).map(row => [row.character, row]));
  deepStrictEqual(rows('charIndex').map(([char]) => byChar.get(char)), entries);
  db.prepare('UPDATE dictionary_releases SET manifest = ? WHERE revision = ?').run(JSON.stringify(manifest), revision);
  db.prepare("DELETE FROM dictionary_parts WHERE revision = ? AND list = 'characters'").run(revision);
  return true;
}

export async function migrateCharacters(project) {
  const path = realpathSync(join(project, 'data/database.sqlite'));
  const db = new DatabaseSync(path);
  try {
    const table = db.prepare("SELECT sql FROM sqlite_master WHERE name = 'dictionary_parts'").get();
    if (!table) throw new Error('Falta la tabla dictionary_parts.');
    const rebuild = !table.sql.includes("'charIndex'");
    const old = db.prepare("SELECT * FROM dictionary_releases r WHERE json_type(manifest, '$.characters') = 'object' AND EXISTS (SELECT 1 FROM dictionary_parts p WHERE p.revision = r.revision AND p.list = 'characters')");
    if (!rebuild && !old.get()) return { migrated: 0 };
    const folder = join(project, '.konae/backups');
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    const copy = join(folder, 'before-character-split-' + Date.now() + '.sqlite');
    await backup(db, copy);
    db.exec('BEGIN IMMEDIATE');
    if (rebuild) {
      if (db.prepare("SELECT 1 FROM sqlite_master WHERE tbl_name = 'dictionary_parts' AND type IN ('trigger','index') AND sql IS NOT NULL").get()) {
        throw new Error('La tabla tiene índices o disparadores personalizados.');
      }
      db.exec(partsTable.replace('dictionary_parts', 'dictionary_parts_split'));
      db.exec(`INSERT INTO dictionary_parts_split SELECT * FROM dictionary_parts;
        DROP TABLE dictionary_parts;
        ALTER TABLE dictionary_parts_split RENAME TO dictionary_parts;`);
    }
    const migrated = old.all().map(parseDictionaryRelease).filter(release => split(db, release)).length;
    if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw new Error('SQLite detectó errores.');
    db.exec('COMMIT');
    return { migrated, copy };
  } finally {
    if (db.isTransaction) db.exec('ROLLBACK');
    db.close();
  }
}

if (import.meta.main) {
  const project = fileURLToPath(new URL('../konae', import.meta.url));
  const { migrated, copy } = await migrateCharacters(project);
  console.log(`Publicaciones migradas: ${migrated}`);
  if (copy) console.log(`Copia previa: ${copy}`);
}
