import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { currentDictionary, publicationParts, publishDictionary, readDictionarySnapshot, validateSnapshot } from '@jiayou/content';
import { migrateRelations } from './migrate-konae-relations.mjs';
import { storePublication } from './migrate-konae-cards.mjs';
import { readSeed } from './seed-catalog.mjs';
import { catalogFiles } from './relational-actions.mjs';
import { readRelations } from './read-relations.mjs';
import { seedDictionary } from './seed-konae-dictionary.mjs';

test('SQL actions and publication steps are generated from the same relations', () => {
  for (const [file, text] of catalogFiles()) assert.equal(readFileSync(file, 'utf8'), text);
});

test('publishes the shared sentence once and keeps the previous release intact', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'jiayou-links-'));
  seedDictionary(dir);
  const db = new DatabaseSync(join(dir, 'data/database.sqlite'));
  const previous = globalThis.miniapp;
  t.after(() => {
    globalThis.miniapp = previous;
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const { actions } = JSON.parse(readFileSync(new URL('../konae/app/actions.json', import.meta.url)));
  db.exec("INSERT INTO dictionary_editors VALUES ('editor')");
  const call = (name, input) => {
    const { statement, bindings } = actions[name];
    const args = Object.fromEntries((bindings ?? []).map((b, i) => [i+1, b.source === 'actor' ? 'editor' : input[b.key]]));
    return db.prepare(statement).all(args);
  };
  globalThis.miniapp = { actions: { call } };
  const base = await currentDictionary();
  const data = await readDictionarySnapshot(base);
  const id = db.prepare('SELECT sentence_id FROM sentence_characters GROUP BY sentence_id HAVING count(*)>1 LIMIT 1').get().sentence_id;
  const links = [...data.characters.map(c => c.sentence), ...data.vocabulary.flatMap(w => w.examples ?? [])].filter(e => e?.sentenceId === id);
  const original = links[0].spanish;
  links[0].spanish = 'Cambio compartido';
  assert.throws(() => validateSnapshot(data), /frase compartida/);
  for (const link of links) link.spanish = 'Cambio compartido';
  const next = await publishDictionary(data, base, 'Corrección de una frase');
  assert.equal(next.version, base.version + 1);
  const text = db.prepare('SELECT spanish FROM sentences WHERE revision=? AND id=?');
  assert.equal(text.get(base.revision, id).spanish, original);
  assert.equal(text.get(next.revision, id).spanish, 'Cambio compartido');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  const catalog = readRelations(db, next.revision);
  const packed = await readDictionarySnapshot(next);
  const byId = (a, b) => a.id.localeCompare(b.id);
  packed.vocabulary.sort(byId);
  catalog.vocabulary.sort(byId);
  for (const key of ['characters','vocabulary','topics']) {
    assert.equal(packed[key].length, catalog[key].length);
    for (const [i, row] of catalog[key].entries()) assert.deepEqual(row, packed[key][i]);
  }
});

test('upgrades a card release once, preserves editor changes and verifies the backup', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'jiayou-upgrade-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'data/database.sqlite');
  mkdirSync(join(dir, 'data'));
  const db = new DatabaseSync(file);
  t.after(() => db.close());
  db.exec(readFileSync(new URL('../konae/app/schema.sql', import.meta.url), 'utf8'));
  const data = readSeed();
  const word = data.vocabulary.find(row => row.id === 'word-554a-a4');
  delete word.examples;
  const suppressed = data.vocabulary.find(row => row.simplified === '妈妈');
  suppressed.examples = [];
  for (const w of data.vocabulary) {
    delete w.starterRank;
    for (const sentence of w.examples ?? []) delete sentence.sentenceId;
  }
  for (const c of data.characters) if (c.sentence) delete c.sentence.sentenceId;
  data.characters[0].gloss = 'Glosa del editor';
  const { manifest, parts } = await publicationParts(data);
  manifest.charIndex.cards = 1;
  storePublication(db, 'old', parts);
  db.prepare("INSERT INTO dictionary_releases VALUES ('old',16,'2026-01-01','',?)").run(JSON.stringify(manifest));
  const result = await migrateRelations(dir);
  const old = new DatabaseSync(result.copy, { readOnly: true });
  t.after(() => old.close());
  assert.equal(old.prepare('SELECT max(version) AS n FROM dictionary_releases').get().n, 16);
  assert.equal(old.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  const { revision } = db.prepare('SELECT revision FROM dictionary_releases WHERE version=17').get();
  const rebuilt = readRelations(db, revision);
  assert.equal(rebuilt.characters[0].gloss, 'Glosa del editor');
  assert.match(rebuilt.vocabulary.find(w => w.id === word.id).examples[0].pinyin, /^À,/);
  assert.deepEqual(rebuilt.vocabulary.find(w => w.id === suppressed.id).examples, []);
  assert.equal(rebuilt.vocabulary.filter(w => w.starterRank).length, 30);
  assert.deepEqual(await migrateRelations(dir), { version: 17, migrated: false });
});
