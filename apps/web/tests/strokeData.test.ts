import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadStrokeData } from '../src/utils/strokeData';
import { remoteStrokeUrl } from '../src/utils/levelPacks';

const strokeJson = '{"strokes":["M0 0"],"medians":[[[0,0],[1,1]]]}';

describe('stroke data', () => {
  const stored = new Map<string, Response>();
  const fetched: string[] = [];

  beforeEach(() => {
    stored.clear();
    fetched.length = 0;
    vi.stubGlobal('caches', {
      open: async () => ({
        match: async (key: string) => stored.get(key)?.clone(),
        put: async (key: string, response: Response) => { stored.set(key, response.clone()); },
      }),
    });
    vi.stubGlobal('fetch', async (input: RequestInfo) => {
      const url = String(input);
      fetched.push(url);
      if (url.startsWith('https://cdn.jsdelivr.net/')) return new Response(strokeJson, { status: 200, headers: { 'Content-Type': 'application/json' } });
      return new Response('', { status: 404 });
    });
  });

  it('falls back to the CDN and keeps the copy for offline use', async () => {
    const data = await loadStrokeData('鑫');
    expect(data.strokes).toEqual(['M0 0']);
    expect(fetched.at(-1)).toBe(remoteStrokeUrl('鑫'));
    expect(stored.has(remoteStrokeUrl('鑫'))).toBe(true);
  });

  it('reads a kept copy without the network', async () => {
    stored.set(remoteStrokeUrl('淼'), new Response(strokeJson, { status: 200 }));
    vi.stubGlobal('fetch', async () => { throw new TypeError('offline'); });
    await expect(loadStrokeData('淼')).resolves.toMatchObject({ strokes: ['M0 0'] });
  });

  it('uses the HSK pack without probing the bundled path or CDN', async () => {
    stored.set(`/packs/hsk6/strokes/${encodeURIComponent('哀')}.json`, new Response(strokeJson));
    await expect(loadStrokeData('哀')).resolves.toMatchObject({ strokes: ['M0 0'] });
    expect(fetched).toEqual([]);
  });

  it('uses the service worker copy when its original path differs from the pack', async () => {
    const path = `/strokes/${encodeURIComponent('阿')}.json`;
    vi.stubGlobal('caches', {
      open: async () => ({ match: async () => undefined }),
      match: async (url: string) => url === path ? new Response(strokeJson) : undefined,
    });
    await expect(loadStrokeData('阿')).resolves.toMatchObject({ strokes: ['M0 0'] });
    expect(fetched).toEqual([]);
  });

  it('saves a single remote HSK file under the same key as the study pack', async () => {
    vi.stubGlobal('fetch', async (input: RequestInfo) => {
      fetched.push(String(input));
      return new Response(strokeJson);
    });
    await Promise.all([loadStrokeData('龙'), loadStrokeData('龙')]);
    expect(fetched).toEqual([`/packs/hsk5/strokes/${encodeURIComponent('龙')}.json`]);
    expect(stored.has(fetched[0])).toBe(true);
  });

  it('still displays strokes when storage is full', async () => {
    vi.stubGlobal('caches', { open: async () => ({ match: async () => undefined, put: async () => { throw Error('quota'); } }) });
    await expect(loadStrokeData('癌')).resolves.toMatchObject({ strokes: ['M0 0'] });
  });

  it('does not cache bundled files on read', async () => {
    vi.stubGlobal('fetch', async (input: RequestInfo) => {
      fetched.push(String(input));
      return new Response(strokeJson, { status: 200, headers: { 'Content-Type': 'application/json' } });
    });
    await loadStrokeData('一');
    expect(fetched).toHaveLength(1);
    expect(stored.size).toBe(0);
  });

  it('reads both base and optional characters from the Konae precache offline', async () => {
    vi.stubEnv('VITE_KONAE_MEDIA_ROOT', 'https://example.test/');
    const strokes = Object.fromEntries(['茶', '还'].map((char) => [encodeURIComponent(char) + '.json', JSON.parse(strokeJson)]));
    const match = vi.fn(async (url: string) => url === '/base/strokes.json' ? Response.json(strokes) : undefined);
    vi.stubGlobal('caches', { match });
    try {
      for (const char of ['茶', '还']) {
        await expect(loadStrokeData(char)).resolves.toMatchObject({ strokes: ['M0 0'] });
      }
      expect(fetched).toEqual([]);
      expect(match.mock.calls.filter(([url]) => url === '/base/strokes.json')).toHaveLength(1);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
