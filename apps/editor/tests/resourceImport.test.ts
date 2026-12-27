import { webcrypto } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { afterEach, expect, it, vi } from 'vitest';
import { readResource, sha256, type ContentSnapshot, type ResourceIndex } from '@jiayou/content';
import { uploadResources } from '../lib/resourceImport';

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

it('resumes a verified Files upload and keeps all previous audio when republishing', async () => {
  vi.stubGlobal('crypto', webcrypto);
  const packs = await Promise.all(['c', 'f', 'm', 'h'].map(async voice => {
    const key = 'audio/' + voice + '/ni3.mp3';
    const bytes = gzipSync(JSON.stringify({ [key]: btoa(voice) }));
    return { keys: [key], hash: await sha256(bytes), bytes: bytes.toString('base64') };
  }));
  const data = {
    commonCharacters: [], characterSentences: [], characterParts: {}, characterShapes: {},
    'vocabulary/examples': {}, 'vocabulary/starter': { words: [] },
  };
  const base: ContentSnapshot = { schemaVersion: 1, characters: [], vocabulary: [], topics: [] };
  const rows = new Map<string, { position: number; payload: string }>();
  let stop = true;
  const upload = vi.fn(async (file: File, options: { visibility: string }) => {
    expect(options.visibility).toBe('public');
    const id = file.name.split('.')[0];
    if (stop && id === packs[1].hash) throw new Error('Sin conexión');
    return { id, visibility: 'public' };
  });
  vi.stubGlobal('miniapp', {
    files: { upload, url: async (id: string) => '/_konae/files/' + id },
    actions: { call: async (name: string, input: { digest: string; position: number; payload: string }) => {
      if (name === 'dictionary.resourcestage') rows.set(input.digest, input);
      return [rows.get(input.digest)];
    } },
  });
  vi.stubGlobal('fetch', async (path: string, options: RequestInit) => {
    expect(options.credentials).toBe('omit');
    const file = packs.find(pack => path.endsWith(pack.hash))!;
    return new Response(Buffer.from(file.bytes, 'base64'));
  });
  const migrate = (previous?: string) => uploadResources({ packs, data }, base, previous, vi.fn());
  await expect(migrate()).rejects.toThrow('Sin conexión');
  expect(rows.size).toBe(0);
  stop = false;
  const digest = await migrate();
  const index = await readResource<ResourceIndex>(digest);
  expect(Object.keys(index.data).sort()).toEqual(['vocabulary/examples', 'vocabulary/starter']);
  expect(index.groups.map(group => group.id)).toEqual(packs.map(pack => pack.hash));
  localStorage.clear();
  expect(await migrate(digest)).toBe(digest);
  expect(upload).toHaveBeenCalledTimes(5);
  packs.pop();
  await expect(migrate(digest)).rejects.toThrow('Falta el archivo');
});
