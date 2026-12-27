import * as revisions from '@jiayou/content';
import { readHistory, storeHistory } from './seed-history.mjs';
import { updateRegistry } from './content-publish.mjs';
import { linkSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dictionaryParts } from '@jiayou/content';
import { storePublication } from './migrate-konae-cards.mjs';
import { relationSchema, tables } from './relational-sql.mjs';
import { mediaSchema } from './relational-media.mjs';
import { readSeed, seedPath } from './seed-catalog.mjs';

const schema = readFileSync(new URL('../konae/app/schema.sql', import.meta.url), 'utf8');
const projectRoot = fileURLToPath(new URL('../konae', import.meta.url));
const releaseSchema = schema.slice(schema.indexOf('CREATE TABLE IF NOT EXISTS dictionary_releases'), schema.indexOf('CREATE TABLE IF NOT EXISTS dictionary_parts'));

function copyCatalog(db, revision) {
  db.prepare('INSERT INTO main.catalog_builds (revision) SELECT revision FROM source.catalog_builds WHERE revision=?').run(revision);
  for (const { name, columns } of tables) {
    db.prepare(`INSERT INTO main.${name} (revision,${columns}) SELECT revision,${columns} FROM source.${name} WHERE revision=?`).run(revision);
  }
  db.exec(`INSERT INTO main.media SELECT path,kind,asset_key,voice FROM source.media;
    INSERT INTO main.syllables SELECT pinyin,syllable_key FROM source.syllables`);
}

function withSource(destination, source, copy) {
  const uri = pathToFileURL(realpathSync(source));
  uri.searchParams.set('mode', 'ro');
  const db = new DatabaseSync(destination);
  try {
    db.prepare('ATTACH DATABASE ? AS source').run(uri.href);
    db.exec('BEGIN');
    const release = db.prepare('SELECT revision,version FROM source.dictionary_releases ORDER BY version DESC LIMIT 1').get();
    if (!release) throw Error('La base de origen no contiene publicaciones.');
    copy(db, release.revision);
    db.exec('COMMIT');
    return release.version;
  } finally {
    if (db.isTransaction) db.exec('ROLLBACK');
    db.close();
  }
}

export function seedDictionary(project, source = seedPath) {
  const snapshot = readSeed(source);
  mkdirSync(join(project, 'data'), { recursive: true });
  const path = join(project, 'data/database.sqlite');
  const version = withSource(path, source, (db, revision) => {
    db.exec(schema);
    if (db.prepare('SELECT 1 FROM dictionary_releases LIMIT 1').get()) {
      throw Error('La base local ya tiene contenido publicado.');
    }
    copyCatalog(db, revision);
    const { manifest, parts } = dictionaryParts(snapshot);
    manifest.charIndex.cards = 1;
    manifest.charIndex.relational = 1;
    storePublication(db, revision, parts);
    db.prepare(`INSERT INTO main.dictionary_releases (revision,version,date,notes,manifest)
      SELECT revision,version,date,notes,? FROM source.dictionary_releases WHERE revision=?`).run(JSON.stringify(manifest), revision);
  });
  console.log(`Diccionario v${version} preparado en ${path}.`);
}

export function exportSeed(source, destination) {
  const temp = mkdtempSync(join(dirname(destination), '.seed-'));
  const file = join(temp, 'seed.sqlite');
  try {
    withSource(file, source, (db, revision) => {
      db.exec(releaseSchema + relationSchema + mediaSchema);
      copyCatalog(db, revision);
      db.prepare(`INSERT INTO main.dictionary_releases (revision,version,date,notes,manifest)
        SELECT revision,version,date,notes,manifest FROM source.dictionary_releases WHERE revision=?`).run(revision);
      db.exec('CREATE TABLE word_order (position INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE)');
      const ids = db.prepare('SELECT id FROM main.words ORDER BY level NULLS LAST,position').all();
      const pending = new Set(ids.map(row => row.id));
      const add = db.prepare('INSERT INTO word_order (id) VALUES (?)');
      db.exec('CREATE TABLE legacy_examples (simplified TEXT PRIMARY KEY NOT NULL, chinese TEXT NOT NULL, spanish TEXT NOT NULL, pinyin TEXT)');
      const addExample = db.prepare('INSERT INTO legacy_examples VALUES (?,?,?,?)');
      const previous = new DatabaseSync(seedPath, { readOnly: true });
      try {
        for (const row of previous.prepare('SELECT simplified,chinese,spanish,pinyin FROM legacy_examples').iterate()) {
          addExample.run(row.simplified, row.chinese, row.spanish, row.pinyin);
        }
        for (const { id } of previous.prepare('SELECT id FROM word_order ORDER BY position').iterate()) if (pending.delete(id)) add.run(id);
      } finally {
        previous.close();
      }
      for (const id of pending) add.run(id);
    });
    const { vocabulary, characters } = readSeed(file);
    storeHistory(file, updateRegistry(readHistory(), {
      words: vocabulary, characters: characters.filter(row => row.hsk_level),
    }, revisions));
    linkSync(file, destination);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  if (process.argv[2] === 'export') {
    const [, , , source, output] = process.argv;
    if (!source || !output) throw Error('Uso: npm run seed:export -- origen.sqlite destino.sqlite');
    exportSeed(resolve(source), resolve(output));
  } else seedDictionary(process.argv[2] ?? projectRoot, process.argv[3] ?? seedPath);
}
