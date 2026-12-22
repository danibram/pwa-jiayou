import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, test, vi } from 'vitest';
import { readDictionaryList } from '../src/konae.ts';
import { dictionaryParts } from '../src/dictionary.ts';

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
    expect(await readDictionaryList({ revision: 'draft', manifest }, 'topics')).toEqual(snapshot.topics);
    expect(stage.run('editor', 'base', 'stale', first.list, first.position, first.payload).changes).toBe(0);
  } finally {
    vi.unstubAllGlobals();
    database.close();
  }
});
