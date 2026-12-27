import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const source = path => readFileSync(new URL('../konae/app/' + path, import.meta.url), 'utf8');
const { actions } = JSON.parse(source('actions.json'));

test('only the signed-in actor can append and read their own progress', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(source('schema.sql'));
  const statement = name => {
    const action = actions[name];
    assert.equal(action.access, 'authenticated');
    assert.deepEqual(action.bindings[0], { source: 'actor', field: 'id' });
    return db.prepare(action.statement);
  };
  const append = statement('learning.append');
  const read = statement('learning.read');
  const save = (actor, account, score) => append.run({
    1: actor, 2: account, 3: 'event', 4: JSON.stringify([{ id: 'same-id', score }]),
  }).changes;
  const list = (actor, account, after = 0) => read.all({ 1: actor, 2: account, 3: after });
  assert.equal(save('alice', 'alice', 1), 1);
  assert.equal(save('bob', 'alice', 2), 0);
  assert.deepEqual(list('bob', 'alice'), []);
  save('alice', 'alice', 3);
  save('bob', 'bob', 4);
  const rows = list('alice', 'alice');
  assert.equal(rows.length, 1);
  assert.equal(JSON.parse(rows[0].payload).score, 1);
  assert.deepEqual(list('alice', 'alice', rows[0].position), []);
  assert.equal(JSON.parse(list('bob', 'bob')[0].payload).score, 4);
  db.close();
});

test('list edits are private and removals reach devices that already saw the word', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(source('schema.sql'));
  const sql = name => {
    const action = actions[name];
    assert.equal(action.access, 'authenticated');
    assert.deepEqual(action.bindings[0], { source: 'actor', field: 'id' });
    return db.prepare(action.statement);
  };
  const write = sql('study.save');
  const read = sql('study.read');
  const save = (actor, value) => write.run({
    1: actor, 2: 'alice', 3: JSON.stringify([{ section: 'my-favorites', item: 'nihao', value }]),
  }).changes;
  const list = (actor, after = 0) => read.all({ 1: actor, 2: 'alice', 3: after });
  assert.equal(save('bob', '1'), 0);
  assert.equal(save('alice', '1'), 1);
  assert.deepEqual(list('bob'), []);
  const [first] = list('alice');
  assert.equal(first.value, '1');
  save('alice', null);
  const updated = list('alice', first.position);
  assert.equal(updated.length, 1);
  assert.equal(updated[0].value, null);
  assert.equal(list('alice').length, 1);
  db.close();
});

test('dictionary edits require a current grant, independently of learner access', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(source('schema.sql'));
  const sql = name => {
    const action = actions['dictionary.' + name];
    assert.equal(action.access, 'authenticated');
    assert.deepEqual(action.bindings[0], { source: 'actor', field: 'id' });
    return db.prepare(action.statement);
  };
  const editor = sql('editor');
  const stage = sql('stage');
  const publish = sql('publish');
  const prune = sql('prune');
  db.exec(`INSERT INTO dictionary_editors VALUES ('editor');
    INSERT INTO dictionary_releases VALUES ('base', 1, '2026-01-01', '', '{}');
    INSERT INTO dictionary_parts VALUES ('old', 'topics', 0, '[]', 0);`);
  assert.equal(editor.get({ 1: 'student' }), undefined);
  assert.equal(editor.get({ 1: 'editor' }).user_id, 'editor');
  assert.equal(prune.run({ 1: 'student' }).changes, 0);
  assert.equal(prune.run({ 1: 'editor' }).changes, 1);
  const manifest = {};
  for (const list of ['charIndex', 'char1', 'char2', 'char3', 'char4', 'char5', 'char6', 'topics', 'extra', 'hsk1', 'hsk2', 'hsk3', 'hsk4', 'hsk5', 'hsk6']) {
    const part = { 2: 'base', 3: 'next', 4: list, 5: 0, 6: '[]' };
    assert.equal(stage.run({ 1: 'student', ...part }).changes, 0);
    assert.equal(stage.run({ 1: 'editor', ...part }).changes, 1);
    manifest[list] = { parts: 1, count: 0, active: 0 };
  }
  const release = { 2: 'base', 3: 'next', 4: 'Test', 5: JSON.stringify(manifest) };
  assert.equal(publish.run({ 1: 'student', ...release }).changes, 0);
  assert.equal(publish.run({ 1: 'editor', ...release }).changes, 1);
  db.exec("DELETE FROM dictionary_editors WHERE user_id = 'editor'");
  assert.equal(editor.get({ 1: 'editor' }), undefined);
  assert.equal(stage.run({ 1: 'editor', 2: 'next', 3: 'third', 4: 'topics', 5: 0, 6: '[]' }).changes, 0);
  db.close();
});

test('public media reads only return requested audio, up to 24 clips', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(source('schema.sql'));
  const action = actions['media.read'];
  assert.equal(action.access, 'anonymous');
  const paths = Array.from({ length: 25 }, (_, i) => 'audio/h/' + i + '.mp3');
  const insert = db.prepare('INSERT INTO study_media VALUES (?, ?)');
  for (const path of [...paths, 'other']) insert.run(path, 'data');
  const read = db.prepare(action.statement);
  assert.deepEqual(read.all({ 1: JSON.stringify(['other', paths[0]]) }).map(row => row.path), [paths[0]]);
  assert.equal(read.all({ 1: JSON.stringify(paths) }).length, 24);
  db.close();
});

test('offline pages return only requested audio within the Konae byte and row limits', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(source('schema.sql'));
  const action = actions['media.download'];
  assert.equal(action.access, 'anonymous');
  const read = db.prepare(action.statement);
  const paths = Array.from({ length: 145 }, (_, i) => 'audio/h/' + i + '.mp3');
  const insert = db.prepare('INSERT INTO study_media VALUES (?, ?)');
  for (const path of [...paths, 'private', 'audio/h/other.mp3']) insert.run(path, 'data');
  const query = items => read.all({ 1: JSON.stringify(items) });
  assert.deepEqual(query(['private', paths[0]]).map(row => row.path), [paths[0]]);
  assert.equal(query(paths).length, 144);
  db.exec("UPDATE study_media SET payload = printf('%024772d', 1)");
  const page = query(paths);
  assert.ok(page.length > 0 && page.length < 144);
  assert.ok(Buffer.byteLength(JSON.stringify(page)) <= 1_900_000);
  assert.deepEqual(page.map(row => row.path).sort(), paths.slice(0, page.length).sort());
  db.close();
});

test('private drafts survive interrupted uploads and never appear to other editors or learners', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(source('schema.sql'));
  db.exec("INSERT INTO dictionary_editors VALUES ('a'), ('b')");
  const statement = name => db.prepare(actions['dictionary.'+name].statement);
  const write = statement('draftsave');
  const read = statement('draftread');
  assert.equal(write.run('student','base','one','{}','none').changes, 0);
  assert.equal(write.run('a','base','one','{}','none').changes, 1);
  assert.equal(write.run('a','base','two','{}','none').changes, 0);
  assert.equal(read.get('a','base').revision,'one');
  assert.equal(read.get('b','base'),undefined);
  assert.equal(read.get('a','updated'),undefined);
  assert.equal(write.run('a','base','two','{}','one').changes,1);
  db.exec("DELETE FROM dictionary_editors WHERE user_id = 'a'");
  assert.equal(read.get('a','base'),undefined);
  db.close();
});
