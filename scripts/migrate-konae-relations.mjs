import { deepStrictEqual } from 'node:assert';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import {
  assignSentenceIds, contentHash, decodeDictionaryList, dictionaryCounts, parseDictionaryRelease,
  publicationParts, readDictionarySnapshot, validateSnapshot,
} from '@jiayou/content';
import { storePublication } from './migrate-konae-cards.mjs';
import { fillRelations } from './relational-sql.mjs';
import { installMedia } from './relational-media.mjs';
import { readRelations } from './read-relations.mjs';
import { migrationExamples, readSeed } from './seed-catalog.mjs';

const read = name => readFileSync(new URL('../konae/app/' + name, import.meta.url), 'utf8');
const latest = db => parseDictionaryRelease(db.prepare('SELECT * FROM dictionary_releases ORDER BY version DESC LIMIT 1').get());

async function loadCards(db, base) {
  const { actions } = JSON.parse(read('actions.json'));
  const query = db.prepare(actions['dictionary.read'].statement);
  return readDictionarySnapshot(base, async (release, list) => {
    const rows = decodeDictionaryList(release, list, query.all(release.revision, list));
    const hash = dictionaryCounts(release.manifest, list).hash;
    if (hash && hash !== await contentHash(rows)) throw Error('Lista alterada en ' + list);
    return rows;
  });
}

function linkEntries(snapshot) {
  const seed = readSeed();
  const examples = migrationExamples();
  const ranks = new Map(seed.vocabulary.filter(w => w.starterRank).map(w => [w.id, w.starterRank]));
  for (const word of snapshot.vocabulary) {
    if (word.level === 1 && !word.retired && ranks.has(word.id)) word.starterRank = ranks.get(word.id);
    const example = examples.get(word.id);
    if (!example) continue;
    if (!word.examples && word.example === undefined) word.examples = [{ ...example }];
    for (const sentence of word.examples ?? (word.example ? [word.example] : [])) {
      if (!sentence.pinyin && sentence.chinese === example.chinese && example.pinyin) sentence.pinyin = example.pinyin;
    }
  }
  assignSentenceIds(snapshot, true);
  validateSnapshot(snapshot);
}

export async function migrateRelations(project) {
  const db = new DatabaseSync(realpathSync(join(project, 'data/database.sqlite')));
  try {
    const base = latest(db);
    if (base.manifest.charIndex?.relational) return { version: base.version, migrated: false };
    if (!base.manifest.charIndex?.cards) throw Error('Primero importa las fichas con migrate:konae-cards.');
    if (base.manifest.charIndex.resources) throw Error('Esta migración necesita los recursos locales de la publicación.');
    const snapshot = await loadCards(db, base);
    linkEntries(snapshot);
    const { manifest, parts } = await publicationParts(snapshot);
    manifest.charIndex.cards = 1;
    manifest.charIndex.relational = 1;
    const dir = join(project, '.konae/backups');
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const copy = join(dir, 'before-relations-' + Date.now() + '.sqlite');
    await backup(db, copy);
    const saved = new DatabaseSync(copy, { readOnly: true });
    try {
      if (saved.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok' || latest(saved).revision !== base.revision) {
        throw Error('No se pudo verificar la copia de seguridad.');
      }
    } finally {
      saved.close();
    }
    const revision = randomUUID();
    db.exec('BEGIN IMMEDIATE');
    if (latest(db).revision !== base.revision) throw Error('El diccionario ha cambiado. Repite la migración.');
    db.exec(read('schema.sql'));
    storePublication(db, revision, parts);
    fillRelations(db, revision);
    installMedia(db);
    const rebuilt = readRelations(db, revision);
    const byId = (a, b) => a.id.localeCompare(b.id);
    snapshot.vocabulary.sort(byId);
    rebuilt.vocabulary.sort(byId);
    deepStrictEqual(rebuilt, snapshot);
    db.prepare("INSERT INTO dictionary_releases (revision,version,date,notes,manifest) VALUES (?,?,date('now'),?,?)")
      .run(revision, base.version + 1, 'Palabras, caracteres y frases enlazados.', JSON.stringify(manifest));
    db.exec('COMMIT');
    return { version: base.version + 1, migrated: true, copy };
  } finally {
    if (db.isTransaction) db.exec('ROLLBACK');
    db.close();
  }
}

if (import.meta.main) console.log(await migrateRelations(process.argv[2] ?? fileURLToPath(new URL('../konae', import.meta.url))));
