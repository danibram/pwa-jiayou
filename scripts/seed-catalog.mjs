import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseDictionaryRelease, wordLists } from '@jiayou/content';
import { readRelations } from './read-relations.mjs';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');
const root = dirname(dirname(fileURLToPath(import.meta.url)));
export const seedPath = join(root, 'content/seed.sqlite');

function fromSeed(path, read) {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    const rows = db.prepare('SELECT * FROM dictionary_releases').all();
    if (rows.length !== 1) throw Error('La base inicial debe contener una sola publicación.');
    const release = parseDictionaryRelease(rows[0]);
    if (!release.manifest.charIndex?.relational || release.manifest.charIndex.resources) {
      throw Error('La base inicial necesita fichas completas y recursos locales.');
    }
    return read(db, release);
  } finally {
    db.close();
  }
}

export function readSeedVersion(path = seedPath) {
  return fromSeed(path, (_, { revision, version, date, notes }) => ({ revision, version, date, notes }));
}

export function readSeed(path = seedPath) {
  return fromSeed(path, (db, release) => {
    const { manifest } = release;
    if (db.prepare('PRAGMA foreign_key_check').get()) throw Error('Hay enlaces rotos en el diccionario.');
    const snapshot = readRelations(db, release.revision);
    if (snapshot.characters.length !== manifest.charIndex.count + (manifest.charIndex.common?.count ?? 0)
      || snapshot.topics.length !== manifest.topics.active
      || snapshot.vocabulary.length !== wordLists.reduce((n, key) => n + manifest[key].count, 0)) {
      throw Error('La publicación del diccionario está incompleta.');
    }
    return snapshot;
  });
}

if (import.meta.main) console.log(JSON.stringify(readSeed()));

// Older releases read a short starter list and example defaults separately.
export function legacyVocabulary(snapshot = readSeed()) {
  const examples = fromSeed(seedPath, db => Object.fromEntries(
    db.prepare('SELECT simplified,chinese,spanish FROM legacy_examples').all()
      .map(({ simplified, chinese, spanish }) => [simplified, { chinese, spanish }]),
  ));
  const starter = snapshot.vocabulary.filter(w => w.starterRank).sort((a, b) => a.starterRank - b.starterRank);
  return { examples, words: starter.map(w => w.simplified) };
}

export function migrationExamples() {
  return fromSeed(seedPath, db => new Map(db.prepare(`SELECT w.id, e.chinese, e.spanish,
    coalesce(e.pinyin, (SELECT s.pinyin FROM sentence_words link
      JOIN sentences s ON s.id=link.sentence_id AND s.revision=link.revision
      WHERE link.revision=w.revision AND link.word_id=w.id AND s.chinese=e.chinese
      ORDER BY link.position LIMIT 1)) pinyin
    FROM legacy_examples e JOIN words w ON e.simplified=w.simplified`).all()
    .map(({ id, chinese, spanish, pinyin }) => [id, { chinese, spanish, ...(pinyin && { pinyin }) }])));
}
