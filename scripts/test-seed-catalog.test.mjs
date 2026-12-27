import { readHistory } from './seed-history.mjs';
import { tables } from './relational-sql.mjs';
import assert from 'node:assert/strict';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { readSeed, readSeedVersion, seedPath } from './seed-catalog.mjs';
import { exportSeed, seedDictionary } from './seed-konae-dictionary.mjs';

function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), 'jiayou-install-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function checkTables(path) {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    assert.deepEqual(db.prepare("SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name").all().map(row => row.name),
      ['legacy_examples', 'entry_history', 'published_entries', 'catalog_builds', 'dictionary_releases', 'word_order', 'media', 'syllables', ...tables.map(t => t.name)].sort());
    assert.equal(db.prepare('SELECT count(*) n FROM dictionary_releases').get().n, 1);
    assert.equal(db.prepare('SELECT count(*) n FROM pragma_freelist_count WHERE freelist_count > 0').get().n, 0);
  } finally {
    db.close();
  }
}

test('installs an independent copy and exports only the current public catalog', t => {
  const project = workspace(t);
  const source = readFileSync(seedPath);
  const expected = readSeed();
  const version = readSeedVersion();
  checkTables(seedPath);
  assert.equal(expected.characters.length, 6500);
  assert.equal(expected.vocabulary.length, 5049);
  assert.equal(expected.topics.length, 84);
  seedDictionary(project);
  const path = join(project, 'data/database.sqlite');
  const db = new DatabaseSync(path);
  t.after(() => db.close());
  for (const table of ['dictionary_editors','dictionary_drafts','dictionary_draft_parts','learning_records','study_entries']) {
    assert.equal(db.prepare(`SELECT count(*) n FROM ${table}`).get().n, 0);
  }
  db.exec(`
    INSERT INTO dictionary_editors VALUES ('private-editor');
    INSERT INTO dictionary_drafts VALUES ('private-editor','base','draft','private-text');
    INSERT INTO study_entries(user_id,section,item) VALUES ('private-student','plan','private-plan');
    INSERT INTO dictionary_releases VALUES ('past',1,'','private-old-release','{}');
    INSERT INTO dictionary_parts(revision,list,position,payload) VALUES ('draft','topics',0,'["private-change"]');
    UPDATE sentences SET spanish='Corrección de prueba' WHERE id=(SELECT sentence_id FROM sentence_characters WHERE character='面');
  `);
  assert.throws(() => seedDictionary(project), /ya tiene contenido/);
  const output = join(project, 'export.sqlite');
  exportSeed(path, output);
  checkTables(output);
  assert.deepEqual(readHistory(output), readHistory());
  assert.equal(readFileSync(output).includes('private-'), false);
  expected.characters.find(card => card.character === '面').sentence.spanish = 'Corrección de prueba';
  assert.deepEqual(readSeedVersion(output), version);
  assert.deepEqual(readSeed(output), expected);
  assert.deepEqual(readFileSync(seedPath), source);
  assert.throws(() => exportSeed(path, output), { code: 'EEXIST' });
});

test('rejects a partial seed before creating an installation', t => {
  const project = workspace(t);
  const source = join(project, 'broken.sqlite');
  copyFileSync(seedPath, source);
  const db = new DatabaseSync(source);
  db.exec("PRAGMA foreign_keys=OFF; DELETE FROM characters WHERE character='面'");
  db.close();
  assert.throws(() => seedDictionary(project, source), /diccionario|publicación/i);
  assert.throws(() => readFileSync(join(project, 'data/database.sqlite')), { code: 'ENOENT' });
});
