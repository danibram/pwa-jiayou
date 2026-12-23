import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { dictionaryParts, type ContentSnapshot } from '@jiayou/content';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('opens the saved dictionary before checking Konae and only promotes complete releases', async () => {
  const snapshot: ContentSnapshot = {
    schemaVersion: 1, topics: [], vocabulary: [],
    characters: ['京', '龙'].map((character, i) => ({
      character, traditional: i ? '龍' : character, pinyin: i ? 'lóng' : 'jīng', definition: 'texto completo',
      radical: '亠', stroke_count: 0, general_standard: 0, frequency_rank: 0, hsk_level: i ? 5 : 1,
    })),
  };
  const { manifest, parts } = dictionaryParts(snapshot);
  const release = { version: 1, revision: 'v1', date: '', notes: '', manifest: JSON.stringify(manifest) };
  const call = vi.fn(async (action: string, input?: { list: string }) =>
    action === 'dictionary.current' ? [release] : parts.filter((part) => part.list === input?.list));
  vi.stubGlobal('miniapp', { actions: { call } });
  const saved = new Map<string, Response>();
  let full = false;
  vi.stubGlobal('caches', { open: async () => ({
    match: async (key: string) => saved.get(key)?.clone(),
    put: async (key: string, value: Response) => {
      if (full && key.endsWith('/characters')) throw new Error('quota');
      saved.set(key, value);
    },
    keys: async () => [...saved.keys()].map((key) => new Request(new URL(key, location.href))),
  }) });
  const head = async () => (await saved.get('/__dictionary-cache/current')?.clone().json()).revision;
  const first = await import('../src/utils/hostedDictionary');
  await first.openHostedDictionary([1]);
  expect(await head()).toBe('v1');
  vi.resetModules();
  call.mockClear();
  const next = await import('../src/utils/hostedDictionary');
  await next.openHostedDictionary([1]);
  expect(call).not.toHaveBeenCalled();
  const { characterRecord } = await import('../src/utils/characterSearch');
  expect(characterRecord('龙', [])).toMatchObject({ definition: 'texto completo', stroke_count: 5 });
  expect(characterRecord('匙', [])?.example?.word).toBe('钥匙');
  expect(next.hostedCharacters(1)?.map((row) => row.character)).toEqual(['京']);
  Object.assign(release, { version: 2, revision: 'v2' });
  full = true;
  expect(await next.newerHostedDictionary()).toBe(false);
  expect(await head()).toBe('v1');
  full = false;
  expect(await next.newerHostedDictionary()).toBe(true);
  expect(await head()).toBe('v2');
  call.mockClear();
  expect(await next.newerHostedDictionary()).toBe(true);
  expect(call).not.toHaveBeenCalled();
});

it('saves with an update the levels the sentences of the plan read', async () => {
  localStorage.setItem('jiayou-study-lists', JSON.stringify({ selectedLists: ['hsk-3'] }));
  const { vocabulary } = JSON.parse(readFileSync('../../content/snapshot.json', 'utf8')) as ContentSnapshot;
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
    Object.assign(release, { version: 2, revision: 'v2' });
    expect(await hosted.newerHostedDictionary()).toBe(true);
    expect([...saved.keys()].some((key) => key.includes('/v2/hsk2'))).toBe(true);
  } finally { localStorage.clear(); }
});
