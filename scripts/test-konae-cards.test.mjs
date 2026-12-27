import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { parseDictionaryRelease, publicationParts, readDictionarySnapshot } from '@jiayou/content';
import { readSeed } from './seed-catalog.mjs';
import { migrateCards } from './migrate-konae-cards.mjs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('converts only the active dictionary, preserving corrections, the index and all previous publications', async t => {
  const project = mkdtempSync(join(tmpdir(), 'jiayou-cards-'));
  mkdirSync(join(project, 'data'));
  const db = new DatabaseSync(join(project, 'data/database.sqlite'));
  const saved = globalThis.miniapp;
  t.after(() => {
    globalThis.miniapp = saved;
    db.close();
    rmSync(project, { recursive: true, force: true });
  });
  db.exec(read('konae/app/schema.sql'));
  const snapshot = readSeed();
  snapshot.characters = snapshot.characters.map(({ parts, shape, sentence, ...row }) => {
    if (parts || shape) row.stroke_count = 0;
    return row;
  });
  const card = snapshot.characters.find(c => c.character === '面');
  card.definition = 'Corrección previa del editor';
  const { manifest, parts } = await publicationParts(snapshot);
  const insert = db.prepare("INSERT INTO dictionary_parts (revision,list,position,payload) VALUES ('old',?,?,?)");
  for (const part of parts) insert.run(part.list, part.position, part.payload);
  db.prepare("INSERT INTO dictionary_releases VALUES ('old',15,'2026-01-02','',?)").run(JSON.stringify(manifest));
  db.exec('DROP TABLE dictionary_cards');
  const first = await migrateCards(project);
  assert.equal(first.migrated, snapshot.characters.length);
  assert.equal(first.version, 16);
  const before = new DatabaseSync(first.copy, { readOnly: true });
  assert.equal(before.prepare('SELECT max(version) v FROM dictionary_releases').get().v, 15);
  before.close();
  const { actions } = JSON.parse(read('konae/app/actions.json'));
  const list = db.prepare(actions['dictionary.read'].statement);
  globalThis.miniapp = { actions: { call: async (name, { revision, list: key }) => {
    assert.equal(name, 'dictionary.read');
    return list.all(revision, key);
  } } };
  const load = version => readDictionarySnapshot(parseDictionaryRelease(db.prepare('SELECT * FROM dictionary_releases WHERE version=?').get(version)));
  const next = await load(16);
  const old = await load(15);
  assert.deepEqual(next.topics, old.topics);
  assert.deepEqual(next.vocabulary, old.vocabulary);
  assert.equal(next.characters.length, 6500);
  assert.equal(next.characters.filter(c => c.parts || c.shape).length, 2493);
  assert.equal(next.characters.filter(c => c.sentence).length, 267);
  for (const [i, row] of old.characters.entries()) {
    const { parts, shape, sentence, ...updated } = next.characters[i];
    if (!row.stroke_count && (parts || shape)) assert.equal(updated.stroke_count, (parts || shape).strokes.length);
    assert.deepEqual({ ...updated, stroke_count: row.stroke_count }, row);
  }
  assert.equal(next.characters.find(c => c.character === '面').definition, card.definition);
  assert.equal(db.prepare("SELECT count(*) n FROM dictionary_parts WHERE revision!='old' AND (list GLOB 'char[1-6]' OR list='characters')").get().n, 0);
  assert.deepEqual(await migrateCards(project), { migrated: 0, version: 16 });
});
