import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dictionaryParts, validateSnapshot } from '@jiayou/content';
import { snapshotRevision } from './content-publish.mjs';
import { commonEntries } from './migrate-konae-common.mjs';
import { withReviewedOrigins } from '../apps/web/src/data/reviewedOrigins.ts';

const file = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => readFileSync(file(path), 'utf8');
export function seedDictionary(project) {
  const snapshot = JSON.parse(read('content/snapshot.json'));
  snapshot.characters = withReviewedOrigins(snapshot.characters);
  const known = new Set(snapshot.characters.map(row => row.character));
  snapshot.characters.push(...commonEntries().filter(row => !known.has(row.character)));
  const { version, date, notes } = JSON.parse(read('content/version.json'));
  const revision = snapshotRevision(snapshot);
  validateSnapshot(snapshot);
  const { manifest, parts } = dictionaryParts(snapshot);

  mkdirSync(join(project, 'data'), { recursive: true });
  const database = new DatabaseSync(join(project, 'data/database.sqlite'));
  try {
    database.exec(read('konae/app/schema.sql'));
    database.exec('BEGIN IMMEDIATE');
    if (database.prepare('SELECT 1 FROM dictionary_releases LIMIT 1').get()) {
      throw new Error('La base local ya tiene contenido publicado.');
    }
    database.prepare('INSERT INTO dictionary_releases VALUES (?, ?, ?, ?, ?)').run(revision, version, date, notes, JSON.stringify(manifest));
    const insert = database.prepare('INSERT INTO dictionary_parts (revision, list, position, payload) VALUES (?, ?, ?, ?)');
    for (const part of parts) insert.run(revision, part.list, part.position, part.payload);
    database.exec('COMMIT');
  } finally {
    database.close();
  }
  console.log(`Diccionario v${version} preparado en ${project}/data/database.sqlite.`);
}

if (import.meta.main) seedDictionary(fileURLToPath(file('konae')));
