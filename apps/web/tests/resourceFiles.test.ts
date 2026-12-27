import { webcrypto } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { afterEach, expect, it, vi } from 'vitest';
import { sha256 } from '@jiayou/content';
import { activateResources, forgetMedia, prepareResources, readMedia } from '../src/utils/resourceFiles';

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
it('uses only same-origin Files, verifies gzip bytes and keeps the previous offline clip until activation', async () => {
  vi.stubGlobal('crypto',webcrypto);
  const responses = new Map<string, Response>();
  const cache = { match: async (key: string) => responses.get(key)?.clone(),
    put: async (key: string, value: Response) => { responses.set(key,value); },
    delete: async (key: string) => responses.delete(key),
    keys: async () => [...responses.keys()].map(k => new Request(new URL(k,location.href))) };
  vi.stubGlobal('caches',{open: async () => cache});
  const key = 'audio/f/ni3.mp3';
  const bytes = (value: string) => gzipSync(JSON.stringify({ [key]: btoa(value) }));
  const pack = async (id: string) => ({ id, keys:[key], hash:await sha256(bytes(id)) });
  let damaged = false;
  const fetcher = vi.fn(async (url: string) => new Response(bytes(damaged ? 'bad' : url.split('/').at(-1)!)));
  vi.stubGlobal('fetch', fetcher);
  vi.stubGlobal('miniapp',{ files:{url:async (id:string) => '/_konae/files/'+id} });
  const first = await prepareResources({groups:[await pack('a')],data:{}},[key]);
  activateResources(first);
  expect(await (await readMedia('/audio/f/ni3.mp3')).text()).toBe('a');
  const next = {groups:[await pack('b')],data:{}};
  damaged = true;
  await expect(prepareResources(next,[key])).rejects.toThrow();
  damaged = false;
  const staged = await prepareResources(next,[key]);
  expect(await (await readMedia(key)).text()).toBe('a');
  activateResources(staged);
  expect(await (await readMedia(key)).text()).toBe('b');
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual(['/_konae/files/a','/_konae/files/b','/_konae/files/b']);
  await expect(readMedia('strokes/缺.json')).rejects.toThrow();
  await forgetMedia([key], [key]);
  expect(await (await readMedia(key)).text()).toBe('b');
  expect(fetcher).toHaveBeenCalledTimes(3);
  await forgetMedia([key], []);
  expect(await (await readMedia(key)).text()).toBe('b');
  expect(fetcher).toHaveBeenCalledTimes(4);
});
