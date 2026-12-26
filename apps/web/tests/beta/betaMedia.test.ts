import { afterEach, expect, it, vi } from 'vitest';
import { readKonaeMedia, batchSize } from '../../src/utils/konaeMedia';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

it('requests borrowed HSK media and outside strokes in one authenticated read, without external fetches', async () => {
  vi.stubEnv('VITE_PRIVATE_BETA', '1');
  vi.stubEnv('VITE_KONAE_MEDIA_ROOT', 'https://example.test/');
  const fetch = vi.fn();
  const strokes = { strokes: ['M0 0'], medians: [[[1, 2]]] };
  const call = vi.fn(async () => [
    { path: 'audio/f/ni3.mp3', payload: btoa('ni') },
    { path: 'strokes/龙.json', payload: JSON.stringify(strokes) },
    { path: 'strokes/鑫.json', payload: JSON.stringify(strokes) },
  ]);
  vi.stubGlobal('miniapp', { actions: { call } });
  vi.stubGlobal('fetch', fetch);
  const { fetchStudyMedia, fetchStroke } = await import('../../src/utils/studyMedia');
  const [a, b, c, e] = await Promise.all([
    fetchStudyMedia('/packs/hsk2/audio/f/ni3.mp3', 'low'),
    fetchStudyMedia('/audio/f/ni3.mp3', 'low'),
    fetchStroke('/packs/hsk5/strokes/%E9%BE%99.json', 'low'),
    fetchStroke('https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/%E9%91%AB.json', 'high'),
  ]);
  expect(call).toHaveBeenCalledOnce();
  expect(call).toHaveBeenCalledWith('media.read', { paths: JSON.stringify(['audio/f/ni3.mp3', 'strokes/龙.json', 'strokes/鑫.json']) });
  expect(a.headers.get('Content-Type')).toBe('audio/mpeg');
  expect(await a.text()).toBe('ni');
  expect(await b.text()).toBe('ni');
  expect(c).toEqual(strokes);
  expect(e).toEqual(strokes);
  expect(fetch).not.toHaveBeenCalled();
});

it('bounds each query and lets the user retry a failed or missing resource', async () => {
  const call = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([])
    .mockResolvedValue([{ path: 'audio/m/ni3.mp3', payload: btoa('ni') }]);
  vi.stubGlobal('miniapp', { actions: { call } });
  const result = await Promise.allSettled(Array.from({ length: batchSize + 1 }, () => readKonaeMedia('/audio/m/ni3.mp3', 'low')));
  expect(result.every(row => row.status === 'rejected')).toBe(true);
  expect(call).toHaveBeenCalledTimes(2);
  expect(await (await readKonaeMedia('/audio/m/ni3.mp3', 'high')).text()).toBe('ni');
});

it('reads all four voices from the public Konae app, including HSK pack clips', async () => {
  vi.stubEnv('VITE_PRIVATE_BETA', '0');
  vi.stubEnv('VITE_KONAE_MEDIA_ROOT', 'https://example.test/revision/');
  const paths = ['c', 'h', 'f', 'm'].map(voice => `audio/${voice}/ni3.mp3`);
  const call = vi.fn(async () => paths.map(path => ({ path, payload: btoa(path) })));
  const fetch = vi.fn();
  vi.stubGlobal('miniapp', { actions: { call } });
  vi.stubGlobal('fetch', fetch);
  const { fetchStudyMedia } = await import('../../src/utils/studyMedia');
  const files = await Promise.all(paths.map((path, i) => fetchStudyMedia((i ? '/' : '/packs/hsk2/') + path, 'low')));
  expect(await Promise.all(files.map(file => file.text()))).toEqual(paths);
  expect(call).toHaveBeenCalledOnce();
  expect(call).toHaveBeenCalledWith('media.read', { paths: JSON.stringify(paths) });
  expect(fetch).not.toHaveBeenCalled();
  await fetchStudyMedia('/packs/hsk2/strokes/1.json');
  expect(fetch).toHaveBeenCalledWith('https://example.test/revision/packs/hsk2/strokes/1.json', { priority: 'auto' });
});
