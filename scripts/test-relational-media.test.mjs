import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { readSeed } from './seed-catalog.mjs';
import { installMedia, mediaQuery } from './relational-media.mjs';

function catalog(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(`
    CREATE TABLE dictionary_releases (revision TEXT PRIMARY KEY);
    CREATE TABLE characters (revision TEXT, character TEXT, PRIMARY KEY (revision, character));
    CREATE TABLE word_characters (revision TEXT, word_id TEXT, position INTEGER, character TEXT, PRIMARY KEY (revision, word_id, position));
    CREATE TABLE readings (revision TEXT, character TEXT, word_id TEXT, pinyin TEXT, UNIQUE (revision, character), UNIQUE (revision, word_id));
    CREATE TABLE origin_images (revision TEXT, character TEXT, position INTEGER, image TEXT, PRIMARY KEY (revision, character, position));
    INSERT INTO dictionary_releases VALUES ('base');
  `);
  installMedia(db);
  const { vocabulary, characters } = readSeed();
  const character = db.prepare("INSERT INTO characters VALUES ('base', ?)");
  const reading = db.prepare("INSERT INTO readings VALUES ('base', ?, ?, ?)");
  const image = db.prepare("INSERT INTO origin_images VALUES ('base', ?, ?, ?)");
  const member = db.prepare("INSERT INTO word_characters VALUES ('base', ?, ?, ?)");
  for (const card of characters) {
    character.run(card.character);
    reading.run(card.character, null, card.pinyin);
    card.origin?.evolution?.images.forEach((name, i) => image.run(card.character, i, name));
  }
  for (const word of vocabulary) {
    reading.run(null, word.id, word.pinyin);
    word.characters.forEach((char, i) => member.run(word.id, i, char));
  }
  const query = db.prepare(mediaQuery);
  const paths = (id, revision = 'base') => query.all(revision, id);
  const word = text => paths(vocabulary.find(row => row.simplified === text).id);
  return { db, paths, word, characters };
}

test('resolves word pronunciations and ordered character media on the requested release', t => {
  const { db, paths, word } = catalog(t);
  const clips = rows => rows.filter(row => row.voice === 'f').map(row => [row.position, row.asset_key]);
  assert.deepEqual(clips(paths('行')), [[0, 'xing2']]);
  assert.deepEqual(clips(word('银行')), [[0, 'yin2'], [1, 'hang2']]);
  assert.deepEqual(clips(word('谢谢')), [[0, 'xie4'], [1, 'xie4']]);
  assert.deepEqual(clips(word('女儿')), [[0, 'nv3'], [1, 'er2']]);
  assert.deepEqual(word('银行').filter(row => row.kind === 'strokes').map(row => row.path), ['strokes/银.json', 'strokes/行.json']);
  assert.deepEqual(paths('面').filter(row => row.kind === 'form').map(row => row.path), ['forms/面-oracle.svg', 'forms/面-seal.svg']);
  assert.equal(paths('谁').find(row => row.voice === 'c').path, 'audio/c/shei2.mp3');
  db.exec(`INSERT INTO characters VALUES ('edit', '行');
           INSERT INTO readings VALUES ('edit', '行', NULL, 'háng,  xíng');`);
  assert.deepEqual(paths('行', 'edit'), []);
  db.exec("INSERT INTO dictionary_releases VALUES ('edit')");
  assert.deepEqual(clips(paths('行', 'edit')), [[0, 'hang2'], [1, 'xing2']]);
  assert.deepEqual(clips(paths('行')), [[0, 'xing2']]);
});

test('installing the media index twice preserves the catalog and points only to file-backed assets', t => {
  const { db, paths, characters } = catalog(t);
  const counts = db.prepare('SELECT kind, voice, count(*) n FROM media GROUP BY kind, voice ORDER BY kind, voice');
  const before = counts.all();
  installMedia(db);
  assert.deepEqual(counts.all(), before);
  assert.deepEqual(before.filter(row => row.kind === 'audio').map(row => row.voice), ['c', 'f', 'h', 'm']);
  assert.equal(db.prepare(`SELECT count(*) n FROM origin_images i
    LEFT JOIN media m ON m.kind = 'form' AND m.asset_key = i.image WHERE m.path IS NULL`).get().n, 0);
  const strokes = new Set(db.prepare("SELECT asset_key FROM media WHERE kind='strokes'").all().map(row => row.asset_key));
  assert.ok(characters.filter(row => row.hsk_level).every(row => strokes.has(row.character)));
  const missing = characters.find(row => !strokes.has(row.character));
  if (missing) assert.ok(!paths(missing.character).some(row => row.kind === 'strokes'));
  assert.ok(!paths('匜').some(row => row.voice === 'tts'));
});
