import { webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { afterEach, expect, it, vi } from 'vitest';
import { sha256 } from '@jiayou/content';
import { decodeStrokes, encodeStrokes } from '../src/utils/strokeBinary';

const glyph = (char: string) => JSON.parse(readFileSync('../../node_modules/hanzi-writer-data/' + char + '.json', 'utf8'));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('preserves paths, radicals, fractional coordinates and medians exactly', () => {
  const data = [glyph('你'), glyph('鑫'), { strokes: ['M 1.5 2 L 10 5 Z'], medians: [[[1.5, 2], [10, 5]]] }];
  const pack = encodeStrokes(data);
  expect(decodeStrokes(pack, 3)).toEqual(data);
  expect(() => decodeStrokes(pack.subarray(0, 20), 3)).toThrow();
});

it('loads a bundled pack without Files or an account and verifies it before reusing it offline', async () => {
  vi.stubGlobal('crypto', webcrypto);
  const bytes = gzipSync(encodeStrokes([glyph('你'), glyph('鑫')]));
  const hash = await sha256(bytes);
  vi.stubGlobal('__STROKE_PACKS__', { [hash]: '你鑫' });
  const saved = new Map<string, Response>();
  vi.stubGlobal('caches', { open: async () => ({
    put: async (key: string, value: Response) => saved.set(key, value),
    match: async (key: string) => saved.get(key)?.clone(),
  }) });
  const fetcher = vi.fn().mockResolvedValueOnce(new Response('bad')).mockResolvedValueOnce(new Response(bytes));
  vi.stubGlobal('fetch', fetcher);
  const { loadStrokeData } = await import('../src/utils/strokeData');
  await expect(loadStrokeData('你')).rejects.toThrow('no coincide');
  expect(saved.size).toBe(0);
  expect(await loadStrokeData('你')).toEqual(glyph('你'));
  expect(await loadStrokeData('鑫')).toEqual(glyph('鑫'));
  expect(fetcher.mock.calls.map(args => args[0])).toEqual(Array(2).fill('/strokes/' + hash + '.gz'));
});

it('refreshes a previously used pack only after checking replacement bytes', async () => {
  vi.stubGlobal('crypto', webcrypto);
  const bytes = gzipSync(encodeStrokes([glyph('你')]));
  const hash = await sha256(bytes);
  vi.stubGlobal('__STROKE_PACKS__', { [hash]: '你' });
  const old = '/__resources/before';
  const saved = new Map([[old, new Response('before', { headers: { 'x-jiayou-strokes': encodeURIComponent('你') } })]]);
  vi.stubGlobal('caches', { open: async () => ({
    keys: async () => [...saved.keys()].map(path => new Request(new URL(path, location.href))),
    put: async (key: string, value: Response) => saved.set(key, value),
    match: async (key: string) => saved.get(key)?.clone(),
    delete: async (key: string) => saved.delete(key),
  }) });
  const fetcher = vi.fn().mockResolvedValueOnce(new Response('bad')).mockResolvedValueOnce(new Response(bytes));
  vi.stubGlobal('fetch', fetcher);
  const { refreshBundledStrokes } = await import('../src/utils/resourceFiles');
  await expect(refreshBundledStrokes([])).rejects.toThrow('no coincide');
  expect(saved.has(old)).toBe(true);
  await refreshBundledStrokes([]);
  expect(saved.has('/__resources/' + hash)).toBe(true);
  await refreshBundledStrokes(['你']);
  expect(fetcher).toHaveBeenCalledTimes(2);
});
