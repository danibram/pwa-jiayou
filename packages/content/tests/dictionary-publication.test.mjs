import { readSeed } from '../../../scripts/seed-catalog.mjs';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, test, vi } from 'vitest';
import { parseDictionaryRelease, readDictionaryList, readDictionarySnapshot } from '../src/konae.ts';
import { characterLists, dictionaryParts } from '../src/dictionary.ts';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');
const read = (path) => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');
const { actions } = JSON.parse(read('konae/app/actions.json'));

test('only a complete draft from an editor can replace the published dictionary', async () => {
  const snapshot = readSeed();
  snapshot.characters = snapshot.characters.filter(row => row.hsk_level);
  const collection = {
    kind: 'collection', title: 'Todas', id: 'todas', glyph: '集',
    characters: [], wordIds: snapshot.vocabulary.map(word => word.id),
  };
  snapshot.topics.push(collection);
  const { manifest, parts } = dictionaryParts(snapshot);
  expect(manifest.topics.count).toBeGreaterThan(snapshot.topics.length);
  expect(manifest.topics.active).toBe(snapshot.topics.length);
  const database = new DatabaseSync(':memory:');
  try {
    database.exec(read('konae/app/schema.sql'));
    database.exec(`
      INSERT INTO dictionary_editors VALUES ('editor');
      INSERT INTO dictionary_releases VALUES ('base', 4, '2026-11-05', '', '{}');
    `);
    const prepare = (name) => database.prepare(actions[`dictionary.${name}`].statement);
    const stage = prepare('stage');
    const publish = prepare('publish');
    const current = prepare('current');
    const readList = prepare('read');
    const [first, ...rest] = parts;

    expect(stage.run('member', 'base', 'draft', first.list, first.position, first.payload).changes).toBe(0);
    expect(stage.run('editor', 'base', 'draft', first.list, first.position, first.payload).changes).toBe(1);
    expect(publish.run('editor', 'base', 'draft', 'Corrección', JSON.stringify(manifest)).changes).toBe(0);
    expect(readList.all('draft', first.list)).toEqual([]);
    expect(current.get().revision).toBe('base');

    for (const part of rest) stage.run('editor', 'base', 'draft', part.list, part.position, part.payload);
    expect(publish.run('member', 'base', 'draft', 'Corrección', JSON.stringify(manifest)).changes).toBe(0);
    expect(publish.run('editor', 'base', 'draft', 'Corrección', JSON.stringify(manifest)).changes).toBe(1);
    expect(current.get()).toMatchObject({ revision: 'draft', version: 5 });
    expect(readList.all('draft', 'hsk6')).toHaveLength(manifest.hsk6.parts);
    vi.stubGlobal('miniapp', { actions: {
      call: (action, { revision, list }) => {
        expect(action).toBe('dictionary.read');
        return readList.all(revision, list);
      },
    } });
    const release = parseDictionaryRelease(current.get());
    expect(await readDictionaryList(release, 'topics')).toEqual(snapshot.topics);
    expect(readList.all('draft', 'characters')).toEqual([]);
    const index = await readDictionaryList(release, 'charIndex');
    expect(index).toHaveLength(snapshot.characters.length);
    expect(Buffer.byteLength(JSON.stringify(index))).toBeLessThan(Buffer.byteLength(JSON.stringify(snapshot.characters)) / 3);
    for (const [i, key] of characterLists.entries()) {
      expect(await readDictionaryList(release, key)).toEqual(snapshot.characters.filter(row => row.hsk_level === i + 1));
    }
    expect((await readDictionarySnapshot(release)).characters).toEqual(snapshot.characters);
    const wrong = structuredClone(manifest);
    wrong.char2.count++;
    expect(() => parseDictionaryRelease({ ...current.get(), manifest: JSON.stringify(wrong) })).toThrow();
    database.exec("UPDATE dictionary_parts SET payload = json_set(payload, '$[0].hsk_level', 4) WHERE list = 'char2' AND position = 0");
    await expect(readDictionarySnapshot(release)).rejects.toThrow(/Nivel/);
    expect(stage.run('editor', 'base', 'stale', first.list, first.position, first.payload).changes).toBe(0);
  } finally {
    vi.unstubAllGlobals();
    database.close();
  }
});

test('cleanup retains all published versions and study data', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(read('konae/app/schema.sql'));
  db.exec("INSERT INTO dictionary_editors VALUES ('editor'); INSERT INTO study_entries VALUES (1,'u','plan','a','yes'); INSERT INTO learning_records VALUES (1,'u','event','a','{}')");
  for (const n of [1,2,3,4]) {
    if (n < 4) db.prepare("INSERT INTO dictionary_releases VALUES (?,?,'','','{}')").run(String(n), n);
    db.prepare("INSERT INTO dictionary_parts VALUES (?,'extra',0,'[]',0)").run(String(n));
  }
  db.prepare(actions['dictionary.prune'].statement).run('editor');
  expect(db.prepare('SELECT revision FROM dictionary_parts ORDER BY revision').all().map(row => row.revision)).toEqual(['1','2','3']);
  expect(db.prepare('SELECT record_id FROM learning_records').get().record_id).toBe('a');
  expect(db.prepare('SELECT value FROM study_entries').get().value).toBe('yes');
  db.close();
});

test('publishing a correction preserves file references, old snapshots and learner records in SQLite', async () => {
  const { publishDictionary, stageResource } = await import('../src/index.ts');
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(read('konae/app/schema.sql'));
    db.exec(`
      INSERT INTO dictionary_editors VALUES ('editor');
      INSERT INTO dictionary_releases VALUES ('base', 14, '', '', '{}');
      INSERT INTO study_entries VALUES (1,'learner','plan','a','yes');
      INSERT INTO learning_records VALUES (1,'learner','event','a','{}');
    `);
    vi.stubGlobal('miniapp', { actions: { call(name, input) {
      const action = actions[name];
      const params = action.bindings.map(b => b.source === 'actor' ? 'editor' : input[b.key]);
      return db.prepare(action.statement).all(...params);
    } } });
    const data = readSeed();
    const digest = await stageResource({ groups: [], data: {} });
    const original = await publishDictionary(data, { revision: 'base', version: 14, manifest: {} }, 'Archivos', digest);
    const before = await readDictionarySnapshot(original);
    const next = structuredClone(before);
    next.characters[0].definition += ' corregida';
    const updated = await publishDictionary(next, original, 'Corrección');
    expect(updated.manifest.charIndex.resources).toBe(digest);
    expect(updated.manifest.hsk1.hash).toBe(original.manifest.hsk1.hash);
    expect(updated.manifest.charIndex.hash).not.toBe(original.manifest.charIndex.hash);
    await expect(publishDictionary(before, original, 'Conflicto')).rejects.toThrow();
    expect((await readDictionarySnapshot(original)).characters).toEqual(before.characters);
    expect((await readDictionarySnapshot(updated)).characters).toEqual(next.characters);
    expect(db.prepare('SELECT max(version) v FROM dictionary_releases').get().v).toBe(16);
    expect(db.prepare('SELECT record_id FROM learning_records').get().record_id).toBe('a');
    expect(db.prepare('SELECT value FROM study_entries').get().value).toBe('yes');
  } finally {
    vi.unstubAllGlobals();
    db.close();
  }
});

test('editing a character outside HSK in SQLite preserves the HSK index and the other 6499 entries', async () => {
  const { publishDictionary } = await import('../src/index.ts');
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(read('konae/app/schema.sql'));
    db.exec(`
      INSERT INTO dictionary_editors VALUES ('editor');
      INSERT INTO dictionary_releases VALUES ('base', 14, '', '', '{}');
    `);
    vi.stubGlobal('miniapp', { actions: { call(name, input) {
      const action = actions[name];
      const params = action.bindings.map(b => b.source === 'actor' ? 'editor' : input[b.key]);
      return db.prepare(action.statement).all(...params);
    } } });
    const data = readSeed();
    const original = await publishDictionary(data, { revision: 'base', version: 14, manifest: {} }, 'Diccionario completo');
    expect(original.manifest.charIndex).toMatchObject({ count: 2650, common: { count: 3850, active: 3850 } });
    const next = await readDictionarySnapshot(original);
    expect(next.characters).toHaveLength(6500);
    expect(next.characters).toEqual(data.characters);
    const row = next.characters.find(row => row.character === '氢');
    expect(row.hsk_level).toBeUndefined();
    row.definition = 'hidrógeno, elemento químico';
    const updated = await publishDictionary(next, original, 'Corrección de 氢');
    expect(updated.manifest.charIndex.common.hash).not.toBe(original.manifest.charIndex.common.hash);
    expect(updated.manifest.charIndex.hash).toBe(original.manifest.charIndex.hash);
    expect((await readDictionarySnapshot(updated)).characters).toEqual(next.characters);
    next.characters.pop();
    await expect(publishDictionary(next, updated, 'Incompleta')).rejects.toThrow(/Faltan caracteres/);
    const stale = { ...updated, manifest: structuredClone(updated.manifest) };
    delete stale.manifest.charIndex.common;
    const hskOnly = { ...next, characters: next.characters.filter(row => row.hsk_level) };
    await expect(publishDictionary(hskOnly, stale, 'Editor anterior')).rejects.toThrow();
    expect(db.prepare('SELECT max(version) AS version FROM dictionary_releases').get().version).toBe(updated.version);
    db.prepare("UPDATE dictionary_parts SET payload = json_set(payload, '$[0].definition', 'alterada') WHERE revision = ? AND list = 'characters' AND position = 0").run(updated.revision);
    await expect(readDictionaryList(updated, 'characters')).rejects.toThrow(/inválido/);
  } finally {
    vi.unstubAllGlobals();
    db.close();
  }
}, 15000);

test('card releases keep one editable row per character and reconstruct the ordered packs for existing clients', async () => {
  const { publishDictionary } = await import('../src/index.ts');
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(read('konae/app/schema.sql'));
    db.exec(`INSERT INTO dictionary_editors VALUES ('editor');
      INSERT INTO dictionary_releases VALUES ('base', 10, '', '', '{"charIndex":{"cards":1}}');`);
    vi.stubGlobal('miniapp', { actions: { call(name, input) {
      const action = actions[name];
      const params = action.bindings.map(b => b.source === 'actor' ? 'editor' : input[b.key]);
      return db.prepare(action.statement).all(...params);
    } } });
    const data = readSeed();
    const original = await publishDictionary(data, { revision: 'base', version: 10, manifest: { charIndex: { cards: 1 } } }, 'Fichas');
    expect(original.manifest.charIndex.cards).toBe(1);
    expect(db.prepare('SELECT count(*) n FROM dictionary_cards').get().n).toBe(6500);
    expect(db.prepare("SELECT count(*) n FROM dictionary_parts WHERE list GLOB 'char[1-6]' OR list = 'characters'").get().n).toBe(0);
    const next = await readDictionarySnapshot(original);
    expect(next.characters).toEqual(data.characters);
    const row = next.characters.find(row => row.character === '氢');
    row.definition = 'hidrógeno, "elemento" químico';
    row.sentence = { chinese: '氢很轻。', pinyin: 'Qīng hěn qīng.', spanish: 'El hidrógeno es muy ligero.' };
    const updated = await publishDictionary(next, original, 'Edición');
    expect((await readDictionarySnapshot(updated)).characters).toEqual(next.characters);
    expect((await readDictionarySnapshot(original)).characters).toEqual(data.characters);
    db.prepare("UPDATE dictionary_cards SET payload = json_set(payload, '$.definition', 'alterada') WHERE revision = ? AND character = '氢'").run(updated.revision);
    await expect(readDictionaryList(updated, 'characters')).rejects.toThrow(/inválido/);
  } finally {
    vi.unstubAllGlobals();
    db.close();
  }
}, 15000);

test('card staging rejects stale edits, missing or renamed characters, mixed formats and stale indexes', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(read('konae/app/schema.sql'));
    db.exec(`INSERT INTO dictionary_editors VALUES ('editor');
      INSERT INTO dictionary_releases VALUES ('base', 10, '', '', '{}');`);
    const sql = (name) => db.prepare(actions['dictionary.' + name].statement);
    const stage = sql('stage');
    const cards = sql('cardstage');
    const publish = sql('publish');
    const list = sql('read');
    const sample = readSeed().characters.slice(0, 2);
    const payload = JSON.stringify(sample);
    const insert = (actor, base, revision) => cards.run(actor, base, revision, 'char1', 0, payload).changes;
    expect(insert('student', 'base', 'draft')).toBe(0);
    expect(insert('editor', 'other', 'draft')).toBe(0);
    expect(insert('editor', 'base', 'draft')).toBe(2);
    expect(insert('editor', 'base', 'draft')).toBe(2);
    expect(() => cards.run('editor', 'base', 'wrong', 'char2', 0, payload)).toThrow();
    expect(list.all('draft', 'char1')).toEqual([]);
    const pack = (base, revision, rows, { indexed = rows, cardsFormat = true } = {}) => {
      const { manifest, parts } = dictionaryParts({ schemaVersion: 1, characters: indexed, topics: [], vocabulary: [] });
      for (const part of parts) {
        if (cardsFormat && characterLists.includes(part.list)) continue;
        stage.run('editor', base, revision, part.list, part.position, part.payload);
      }
      if (cardsFormat) {
        manifest.charIndex.cards = 1;
        cards.run('editor', base, revision, 'char1', 0, JSON.stringify(rows));
      }
      return publish.run('editor', base, revision, 'Dos fichas', JSON.stringify(manifest)).changes;
    };
    expect(pack('base', 'draft', sample)).toBe(1);
    expect(insert('editor', 'draft', 'draft')).toBe(0);
    expect(list.all('draft', 'char1')).toEqual([{ position: 0, payload }]);
    expect(list.all('draft', 'char2')).toEqual([{ position: 0, payload: '[]' }]);
    expect(pack('draft', 'missing', sample.slice(0, 1))).toBe(0);
    expect(pack('draft', 'renamed', [sample[0], { ...sample[1], character: '氢' }])).toBe(0);
    expect(pack('draft', 'downgrade', sample, { cardsFormat: false })).toBe(0);
    expect(pack('draft', 'stale', [sample[0], { ...sample[1], definition: 'otra' }], { indexed: sample })).toBe(0);
    stage.run('editor', 'draft', 'mixed', 'char1', 0, payload);
    expect(pack('draft', 'mixed', sample)).toBe(0);
    db.exec('UPDATE dictionary_cards SET staged_at = 0');
    expect(sql('cardprune').run('student').changes).toBe(0);
    expect(sql('cardprune').run('editor').changes).toBeGreaterThan(0);
    expect(db.prepare('SELECT DISTINCT revision FROM dictionary_cards').all()).toEqual([{ revision: 'draft' }]);
  } finally {
    db.close();
  }
});
