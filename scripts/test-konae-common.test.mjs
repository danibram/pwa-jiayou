import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { dictionaryParts, parseDictionaryRelease } from '@jiayou/content';
import { migrateCommon } from './migrate-konae-common.mjs';

test('adds non-HSK entries once and preserves the published dictionary byte for byte', async t => {
  const folder = mkdtempSync(join(tmpdir(), 'jiayou-common-'));
  mkdirSync(join(folder, 'data'));
  const db = new DatabaseSync(join(folder, 'data/database.sqlite'));
  t.after(() => {
    db.close();
    rmSync(folder, { recursive: true, force: true });
  });
  db.exec(readFileSync(new URL('../konae/app/schema.sql', import.meta.url), 'utf8'));
  const snapshot = JSON.parse(readFileSync(new URL('../content/snapshot.json', import.meta.url), 'utf8'));
  snapshot.characters = snapshot.characters.filter(char => char.hsk_level);
  snapshot.characters[0].definition = 'Corrección previa del editor';
  const { manifest, parts } = dictionaryParts(snapshot);
  db.prepare("INSERT INTO dictionary_releases VALUES ('base', 14, '', '', ?)").run(JSON.stringify(manifest));
  const insert = db.prepare("INSERT INTO dictionary_parts (revision, list, position, payload) VALUES ('base', ?, ?, ?)");
  for (const part of parts) insert.run(part.list, part.position, part.payload);
  const migration = await migrateCommon(folder);
  assert.equal(migration.added, 3850);
  assert.deepEqual(await migrateCommon(folder), { added: 0, version: 15 });
  const result = parseDictionaryRelease(db.prepare('SELECT * FROM dictionary_releases ORDER BY version DESC LIMIT 1').get());
  assert.equal(result.manifest.charIndex.common.count, 3850);
  const retained = db.prepare("SELECT list, position, payload FROM dictionary_parts WHERE revision = ? AND list != 'characters' ORDER BY list, position");
  assert.deepEqual(retained.all(result.revision), retained.all('base'));
  const extra = db.prepare("SELECT payload FROM dictionary_parts WHERE revision = ? AND list = 'characters'").all(result.revision)
    .flatMap(row => JSON.parse(row.payload));
  assert.equal(new Set([...snapshot.characters, ...extra].map(row => row.character)).size, 6500);
  assert.ok(extra.every(row => !row.hsk_level && row.definition));
});
