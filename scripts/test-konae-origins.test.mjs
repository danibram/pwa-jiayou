import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { dictionaryParts, parseCharacterLevel } from '@jiayou/content';
import { addOrigins } from './add-konae-origins.mjs';
import { seedDictionary } from './seed-konae-dictionary.mjs';

function project(t) {
  const folder = mkdtempSync(join(tmpdir(), 'jiayou-origins-'));
  mkdirSync(join(folder, 'data'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  return folder;
}

test('migrates only missing notes, preserving earlier releases, edits and the search index', async t => {
  const folder = project(t);
  const db = new DatabaseSync(join(folder, 'data/database.sqlite'));
  t.after(() => db.close());
  db.exec(readFileSync(new URL('../konae/app/schema.sql', import.meta.url), 'utf8'));
  const characters = ['水', '木'].map(character => ({
    character, traditional: character, pinyin: character === '水' ? 'shuǐ' : 'mù', definition: 'texto original',
    radical: character, stroke_count: 4, general_standard: 0, frequency_rank: 0, hsk_level: 1,
  }));
  characters[1].origin = { type: 'forma', text: 'Texto revisado de 木' };
  const { manifest, parts } = dictionaryParts({ characters, vocabulary: [], topics: [] });
  db.prepare("INSERT INTO dictionary_releases VALUES ('base', 17, '', '', ?)").run(JSON.stringify(manifest));
  const insert = db.prepare("INSERT INTO dictionary_parts (revision, list, position, payload) VALUES ('base', ?, ?, ?)");
  for (const part of parts) insert.run(part.list, part.position, part.payload);
  const read = (version, list) => db.prepare('SELECT payload FROM dictionary_parts JOIN dictionary_releases USING (revision) WHERE version = ? AND list = ? ORDER BY position')
    .all(version, list).flatMap(row => JSON.parse(row.payload));
  const result = await addOrigins(folder);
  assert.equal(result.added, 1);
  assert.equal(result.version, 18);
  const backup = new DatabaseSync(result.copy, { readOnly: true });
  assert.equal(backup.prepare('SELECT max(version) AS version FROM dictionary_releases').get().version, 17);
  backup.close();
  assert.deepEqual(read(17, 'charIndex'), read(18, 'charIndex'));
  assert.deepEqual(read(17, 'char1'), characters);
  const [water, tree] = parseCharacterLevel(read(18, 'char1'), 1);
  assert.equal(water.origin.evolution.reference, '水');
  assert.deepEqual(tree, characters[1]);
  assert.deepEqual(await addOrigins(folder), { added: 0, version: 18 });
  water.origin.evolution.extra = 'javascript:void(0)';
  assert.throws(() => parseCharacterLevel([water], 1), /Origen/);
});

test('seeds the reviewed histories in new SQLite dictionaries', async t => {
  const folder = project(t);
  seedDictionary(folder);
  assert.equal((await addOrigins(folder)).added, 0);
  const db = new DatabaseSync(join(folder, 'data/database.sqlite'), { readOnly: true });
  t.after(() => db.close());
  const rows = db.prepare("SELECT payload FROM dictionary_parts WHERE list GLOB 'char[1-6]'").all()
    .flatMap(row => JSON.parse(row.payload));
  assert.equal(rows.filter(row => row.origin?.evolution).length, 290);
  assert.equal(rows.filter(row => row.origin && !row.origin.evolution).length, 27);
});
