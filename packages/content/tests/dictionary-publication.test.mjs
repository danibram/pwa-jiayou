import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, test, vi } from 'vitest';
import { parseDictionaryRelease, readDictionaryList, readDictionarySnapshot } from '../src/konae.ts';
import { characterLists, dictionaryParts } from '../src/dictionary.ts';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');
const read = (path) => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');
const { actions } = JSON.parse(read('konae/app/actions.json'));

test('only a complete draft from an editor can replace the published dictionary', async () => {
  const snapshot = JSON.parse(read('content/snapshot.json'));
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
    const data = JSON.parse(read('content/snapshot.json'));
    const common = JSON.parse(read('apps/web/src/data/commonCharacters.json'));
    data.characters.push(...common.map(row => ({ ...row, frequency_rank: 0 })));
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
