import { snapshot as seed } from 'virtual:jiayou-seed';
import { afterEach, expect, it, vi } from 'vitest';
import { dictionaryParts, publicationParts, readDictionarySnapshot, type ContentSnapshot } from '@jiayou/content';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('opens the saved dictionary before checking Konae and only promotes complete releases', async () => {
  const snapshot: ContentSnapshot = {
    schemaVersion: 1, topics: [], vocabulary: [],
    characters: ['京', '龙'].map((character, i) => ({
      character, origin: { type: 'forma' as const, text: 'Ficha de ' + character }, traditional: i ? '龍' : character, pinyin: i ? 'lóng' : 'jīng', definition: 'texto completo',
      radical: '亠', stroke_count: 0, general_standard: 0, frequency_rank: 0, hsk_level: i ? 5 : 1,
    })),
  };
  const { manifest, parts } = dictionaryParts(snapshot);
  const release = { version: 1, revision: 'v1', date: '', notes: '', manifest: JSON.stringify(manifest) };
  let wrongLevel = false;
  const call = vi.fn(async (action: string, input?: { list: string }) => {
    if (action === 'dictionary.current') return [release];
    if (input?.list === 'char5' && wrongLevel) return parts.filter(part => part.list === 'char1');
    return parts.filter((part) => part.list === input?.list);
  });
  vi.stubGlobal('miniapp', { actions: { call } });
  const saved = new Map<string, Response>();
  let full = false;
  vi.stubGlobal('caches', { open: async () => ({
    match: async (key: string) => saved.get(key)?.clone(),
    put: async (key: string, value: Response) => {
      if (full && key.endsWith('/topics')) throw new Error('quota');
      saved.set(key, value);
    },
    keys: async () => [...saved.keys()].map((key) => new Request(new URL(key, location.href))),
  }) });
  const head = async () => (await saved.get('/__dictionary-cache/current')?.clone().json()).revision;
  const first = await import('../src/utils/hostedDictionary');
  expect(await first.newerHostedDictionary()).toBe(false);
  expect(call).not.toHaveBeenCalled();
  await first.openHostedDictionary([1]);
  expect(await head()).toBe('v1');
  expect(call.mock.calls.map(([, input]) => input?.list).filter(Boolean).sort()).toEqual(['extra', 'hsk1', 'topics']);
  vi.resetModules();
  call.mockClear();
  const next = await import('../src/utils/hostedDictionary');
  await next.openHostedDictionary([1]);
  expect(call).not.toHaveBeenCalled();
  await Promise.all([next.ensureCharacterIndex(), next.ensureCharacterIndex()]);
  expect(call.mock.calls.map(([, input]) => input?.list)).toEqual(['charIndex']);
  const { characterRecord, searchCharacters } = await import('../src/utils/characterSearch');
  expect(searchCharacters('龍', [])[0]?.character).toBe('龙');
  expect(searchCharacters('long', []).map(row => row.character)).toContain('龙');
  expect(characterRecord('龙', [])).toMatchObject({ definition: 'texto completo', stroke_count: 5 });
  expect(characterRecord('匙', [])?.example?.word).toBe('钥匙');
  expect((await next.hostedCharacters(1))?.map((row) => row.character)).toEqual(['京']);
  expect((await next.hostedCharacters(1))?.[0].origin?.text).toBe('Ficha de 京');
  wrongLevel = true;
  await expect(next.hostedCharacters(5)).rejects.toThrow(/Nivel/);
  expect(saved.has('/__dictionary-cache/v1/char5')).toBe(false);
  wrongLevel = false;
  await Promise.all([next.hostedCharacters(5), next.hostedCharacters(5)]);
  expect(call.mock.calls.map(([, input]) => input?.list)).toEqual(['charIndex', 'char1', 'char5', 'char5']);
  Object.assign(release, { version: 2, revision: 'v2' });
  full = true;
  expect(await next.newerHostedDictionary()).toBe(false);
  expect(await head()).toBe('v1');
  full = false;
  expect(await next.newerHostedDictionary()).toBe(true);
  expect(await head()).toBe('v2');
  call.mockClear();
  expect(await next.newerHostedDictionary()).toBe(true);
  expect(call.mock.calls.map(([action]) => action)).toEqual(['dictionary.current']);
});

it('saves with an update the levels the sentences of the plan read', async () => {
  localStorage.setItem('jiayou-study-lists', JSON.stringify({ selectedLists: ['hsk-3'] }));
  localStorage.setItem('jiayou-offline-lists', JSON.stringify(['hsk-5']));
  const { vocabulary } = seed;
  const ofLevel = (level: number) => vocabulary.filter((word) => word.level === level).slice(0, 3).map((word) => ({ ...word, topicIds: [], relations: undefined }));
  const snapshot = { schemaVersion: 1, topics: [], vocabulary: [1, 2, 3].flatMap(ofLevel), characters: [{
    character: '京', traditional: '京', pinyin: 'jīng', definition: 'capital', radical: '亠', stroke_count: 8, general_standard: 0, frequency_rank: 0, hsk_level: 1,
  }] } as unknown as ContentSnapshot;
  const { manifest, parts } = dictionaryParts(snapshot);
  const release = { version: 1, revision: 'v1', date: '', notes: '', manifest: JSON.stringify(manifest) };
  vi.stubGlobal('miniapp', { actions: { call: async (action: string, input?: { list: string }) =>
    action === 'dictionary.current' ? [{ ...release }] : parts.filter((part) => part.list === input?.list) } });
  const saved = new Map<string, Response>();
  vi.stubGlobal('caches', { open: async () => ({
    match: async (key: string) => saved.get(key)?.clone(),
    put: async (key: string, value: Response) => { saved.set(key, value); },
    keys: async () => [...saved.keys()].map((key) => new Request(new URL(key, location.href))),
    delete: async () => true,
  }) });
  try {
    const hosted = await import('../src/utils/hostedDictionary');
    await hosted.openHostedDictionary([3]);
    await hosted.ensureDictionarySaved([], [2, 5]);
    Object.assign(release, { version: 2, revision: 'v2' });
    expect(await hosted.newerHostedDictionary()).toBe(true);
    expect([...saved.keys()].some((key) => key.includes('/v2/hsk2'))).toBe(true);
    expect([...saved.keys()].some((key) => key.includes('/v2/hsk5'))).toBe(true);
    expect([...saved.keys()].filter(key => key.includes('/v2/char')).sort()).toEqual([
      '/__dictionary-cache/v2/char2', '/__dictionary-cache/v2/char5', '/__dictionary-cache/v2/charIndex',
    ]);
  } finally { localStorage.clear(); }
});

it('groups the flat Konae v13 lessons in the app, offline cache and editor, then respects later edits', async () => {
  const snapshot: ContentSnapshot = {
    schemaVersion: 1, characters: [], vocabulary: [],
    topics: [
      { id: 'chinopractico', title: 'Chino práctico 1', kind: 'collection', glyph: '课', wordIds: [], characters: [] },
      { id: 'practicouno', title: 'Chino práctico 1. Hola', kind: 'collection', glyph: '课', wordIds: [], characters: [] },
      { id: 'viaje', title: 'Viaje', kind: 'collection', glyph: '行', wordIds: [], characters: [] },
    ],
  };
  const { manifest, parts } = dictionaryParts(snapshot);
  const release = { version: 13, revision: 'v13', date: '', notes: '', manifest };
  const call = vi.fn(async (_: string, input: { list: string }) => parts.filter(part => part.list === input.list));
  vi.stubGlobal('miniapp', { actions: { call } });
  const editor = await readDictionarySnapshot(release);
  expect(editor.topics[1]).toMatchObject({ id: 'practicouno', title: 'Lección 1. Hola', parentId: 'chinopractico' });
  expect(editor.topics[2]).toEqual(snapshot.topics[2]);
  const next = await readDictionarySnapshot({ ...release, version: 14, revision: 'v14' });
  expect(next.topics).toEqual(snapshot.topics);
  call.mockClear();
  const head = { ...release, manifest: JSON.stringify(manifest) };
  vi.stubGlobal('caches', { open: async () => ({
    match: async (key: string) => Response.json(key.endsWith('/current') ? head : key.endsWith('/topics') ? snapshot.topics : []),
  }) });
  const { openHostedDictionary } = await import('../src/utils/hostedDictionary');
  await openHostedDictionary([1]);
  const { publicLists, sublistsOf } = await import('../src/data/explorer');
  expect(publicLists().map(t => t.id)).toEqual(['chinopractico', 'viaje']);
  expect(sublistsOf('chinopractico')).toEqual([editor.topics[1]]);
  expect(call).not.toHaveBeenCalled();
});

it('opens an old publication and changes to split characters when the same revision is migrated', async () => {
  const snapshot = { schemaVersion: 1, characters: [{
    character: '京', traditional: '京', pinyin: 'jīng', definition: 'capital', radical: '亠', stroke_count: 8,
    general_standard: 0, frequency_rank: 0, hsk_level: 1,
  }], topics: [], vocabulary: [] } satisfies ContentSnapshot;
  const { manifest, parts } = dictionaryParts(snapshot);
  const old = Object.fromEntries(Object.entries(manifest).filter(([key]) => !key.startsWith('char')));
  old.characters = { active: 1, count: 1, parts: 1 };
  const head = { revision: 'same', version: 3, notes: '', date: '', manifest: JSON.stringify(old) };
  const saved = new Map<string, Response>();
  const call = vi.fn(async (action: string, input?: { list: string }) => {
    if (action === 'dictionary.current') return [head];
    if (input?.list === 'characters') return [{ position: 0, payload: JSON.stringify(snapshot.characters) }];
    return parts.filter(part => part.list === input?.list);
  });
  vi.stubGlobal('miniapp', { actions: { call } });
  vi.stubGlobal('caches', { open: async () => ({
    match: async (key: string) => saved.get(key)?.clone(),
    put: async (key: string, value: Response) => { saved.set(key, value); },
    keys: async () => [],
  }) });
  const hosted = await import('../src/utils/hostedDictionary');
  await hosted.openHostedDictionary([1]);
  expect((await hosted.hostedCharacters(1))?.[0].character).toBe('京');
  head.manifest = JSON.stringify(manifest);
  expect(await hosted.newerHostedDictionary()).toBe(true);
  vi.resetModules();
  call.mockClear();
  const next = await import('../src/utils/hostedDictionary');
  await next.openHostedDictionary([1]);
  expect((await next.hostedCharacters(1))?.[0].character).toBe('京');
  expect(call.mock.calls.map(([, input]) => input?.list)).toEqual(['char1']);
});

it('downloads only corrected lists, refuses invalid bytes and activates on the next launch', async () => {
  const { publicationParts } = await import('@jiayou/content');
  const { webcrypto } = await import('node:crypto');
  vi.stubGlobal('crypto', webcrypto);
  const snapshot: ContentSnapshot = { schemaVersion: 1, characters: [{
    character: '龙', traditional: '龍', pinyin: 'lóng', hsk_level: 5, definition: 'dragón', radical: '龙',
    stroke_count: 5, general_standard: 0, frequency_rank: 0,
  }], vocabulary: [], topics: [
    { id: 'viaje', kind: 'theme', title: 'Viaje', glyph: '行', characters: [] },
  ] };
  let data = await publicationParts(snapshot);
  let version = 1;
  let corrupt = false;
  const reads: string[] = [];
  vi.stubGlobal('miniapp', { actions: { call: async (name: string, input: {list: string}) => {
    if (name === 'dictionary.current') return [{ revision: String(version), version, notes: '', date: '', manifest: JSON.stringify(data.manifest) }];
    reads.push(input.list);
    return data.parts.filter(p => p.list === input.list).map(p => corrupt ? {...p, payload: p.payload.replace('Viajes', 'Error')} : p);
  } } });
  const saved = new Map<string, Response>();
  vi.stubGlobal('caches', { open: async () => ({
    match: async (key: string) => saved.get(key)?.clone(),
    put: async (key: string, value: Response) => { saved.set(key, value); },
    keys: async () => [],
  }) });
  const app = await import('../src/utils/hostedDictionary');
  await app.openHostedDictionary([1]);
  await app.hostedCharacters(5);
  const head = async () => (await saved.get('/__dictionary-cache/current')?.clone().json()).version;
  expect(await head()).toBe(1);
  snapshot.topics[0].title = 'Viajes';
  snapshot.characters[0].definition = 'dragón chino';
  data = await publicationParts(snapshot);
  version++;
  reads.length = 0;
  corrupt = true;
  expect(await app.newerHostedDictionary()).toBe(false);
  expect(await head()).toBe(1);
  corrupt = false;
  reads.length = 0;
  expect(await Promise.all([app.newerHostedDictionary(),app.newerHostedDictionary()])).toEqual([true,true]);
  expect(reads).toEqual(['topics', 'char5']);
  expect(await head()).toBe(2);
  vi.resetModules();
  reads.length = 0;
  const next = await import('../src/utils/hostedDictionary');
  await next.openHostedDictionary([1]);
  expect((await next.hostedCharacters(5))?.[0].definition).toBe('dragón chino');
  expect(reads).toEqual([]);
});

it('uses edited non-HSK definitions in search and after reopening offline', async () => {
  const snapshot: ContentSnapshot = {
    schemaVersion: 1, topics: [], vocabulary: [],
    characters: [
      { character: '京', traditional: '京', pinyin: 'jīng', definition: 'capital', radical: '亠', stroke_count: 8, general_standard: 0, frequency_rank: 0, hsk_level: 1 },
      { character: '氢', traditional: '氫', pinyin: 'qīng', definition: 'hidrógeno revisado', radical: '气', stroke_count: 9, general_standard: 0, frequency_rank: 0 },
    ],
  };
  const { manifest, parts } = await publicationParts(snapshot);
  const release = { version: 15, revision: 'v15', date: '', notes: '', manifest: JSON.stringify(manifest) };
  const call = vi.fn(async (action: string, input?: { list: string }) =>
    action === 'dictionary.current' ? [release] : parts.filter(part => part.list === input?.list));
  vi.stubGlobal('miniapp', { actions: { call } });
  const saved = new Map<string, Response>();
  vi.stubGlobal('caches', { open: async () => ({
    match: async (key: string) => saved.get(key)?.clone(),
    put: async (key: string, value: Response) => { saved.set(key, value); },
    keys: async () => [...saved.keys()].map(key => new Request(new URL(key, location.href))),
  }) });
  const check = async () => {
    await (await import('../src/utils/hostedDictionary')).openHostedDictionary([1]);
    const { indexRowFor, indexSize } = await import('../src/utils/characterSearch');
    expect(indexRowFor('氢')?.definition).toBe('hidrógeno revisado');
    expect(indexSize()).toBe(2);
  };
  await check();
  vi.resetModules();
  call.mockClear();
  await check();
  expect(call).not.toHaveBeenCalled();
});

it('keeps the previous cards offline until a sentence correction downloads in full', async () => {
  const sentence = { chinese: '北京', pinyin: 'Běijīng', spanish: 'Pekín' };
  const snapshot: ContentSnapshot = {
    schemaVersion: 1, topics: [], vocabulary: [],
    characters: [
      { character: '京', traditional: '京', pinyin: 'jīng', definition: 'capital', radical: '亠', stroke_count: 8, general_standard: 0, frequency_rank: 0, hsk_level: 5, sentence },
      { character: '氢', traditional: '氫', pinyin: 'qīng', definition: 'hidrógeno', radical: '气', stroke_count: 9, general_standard: 0, frequency_rank: 0 },
    ],
  };
  let data = await publicationParts(snapshot);
  let interrupted = false;
  let version = 1;
  const call = vi.fn(async (action: string, input?: { list: string }) => {
    if (action === 'dictionary.current') {
      data.manifest.charIndex.cards = 1;
      return [{ version, revision: 'v' + version, date: '', notes: '', manifest: JSON.stringify(data.manifest) }];
    }
    if (interrupted && input?.list === 'char5') throw Error('offline');
    return data.parts.filter(part => part.list === input?.list);
  });
  vi.stubGlobal('miniapp', { actions: { call } });
  const saved = new Map<string, Response>();
  vi.stubGlobal('caches', { open: async () => ({
    match: async (key: string) => saved.get(key)?.clone(),
    put: async (key: string, value: Response) => { saved.set(key, value); },
    keys: async () => [],
  }) });
  async function reopen(expected: string) {
    vi.resetModules();
    call.mockClear();
    const app = await import('../src/utils/hostedDictionary');
    await app.openHostedDictionary([1]);
    const { characterDetails } = await import('../src/data/characterDetails');
    expect(characterDetails().records.get('京')?.sentence?.spanish).toBe(expected);
    expect(characterDetails().records.has('氢')).toBe(true);
    return app;
  }
  const first = await reopen('Pekín');
  sentence.spanish = 'Pekín, capital de China';
  data = await publicationParts(snapshot);
  version++;
  interrupted = true;
  expect(await first.newerHostedDictionary()).toBe(false);
  const old = await reopen('Pekín');
  expect(call).not.toHaveBeenCalled();
  interrupted = false;
  expect(await old.newerHostedDictionary()).toBe(true);
  await reopen(sentence.spanish);
  expect(call).not.toHaveBeenCalled();
});
