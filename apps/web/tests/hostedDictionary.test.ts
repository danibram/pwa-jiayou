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
