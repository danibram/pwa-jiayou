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
  fetch.mockResolvedValueOnce(Response.json({ '1.json': { strokes: ['M0 0'], medians: [[[1, 2]]] } }));
  await fetchStudyMedia('/packs/hsk2/strokes/1.json');
  expect(fetch).toHaveBeenCalledWith('/base/strokes.json', { priority: 'auto' });
});

it('paces background batches and lets a study clip play while the next batch waits', async () => {
  vi.useFakeTimers();
  try {
    const { readKonaeMedia, batchSize } = await import('../../src/utils/konaeMedia');
    const call = vi.fn(async (_: string, input: { paths: string }) =>
      JSON.parse(input.paths).map((path: string) => ({ path, payload: btoa(path) })));
    vi.stubGlobal('miniapp', { actions: { call } });
    const files = Array.from({ length: 2 * batchSize }, (_, i) => readKonaeMedia('/audio/m/' + i + '.mp3', 'low'));
    await vi.advanceTimersByTimeAsync(399);
    expect(call).toHaveBeenCalledOnce();
    expect(await (await readKonaeMedia('/audio/m/ni3.mp3', 'high')).text()).toBe('audio/m/ni3.mp3');
    expect(call).toHaveBeenCalledTimes(2);
    await vi.runAllTimersAsync();
    expect(await Promise.all(files)).toHaveLength(2 * batchSize);
    expect(call.mock.calls.map(([, input]) => JSON.parse(input.paths).length)).toEqual([24, 24, 1]);
  } finally { vi.useRealTimers(); }
});

it('retries the same throttled media batch with a bounded delay', async () => {
  vi.useFakeTimers();
  try {
    const { readKonaeMedia } = await import('../../src/utils/konaeMedia');
    const call = vi.fn().mockRejectedValueOnce(new Error('rate-limited'))
      .mockResolvedValueOnce([{ path: 'audio/m/ni3.mp3', payload: btoa('ni') }])
      .mockRejectedValue(new Error('rate-limited'));
    vi.stubGlobal('miniapp', { actions: { call } });
    const clip = readKonaeMedia('/audio/m/ni3.mp3', 'low');
    await vi.advanceTimersByTimeAsync(511);
    expect(call).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(1);
    expect(await (await clip).text()).toBe('ni');
    expect(call.mock.calls[0]).toEqual(call.mock.calls[1]);
    const failed = expect(readKonaeMedia('/audio/m/ni3.mp3', 'low')).rejects.toThrow('rate-limited');
    await vi.runAllTimersAsync();
    await failed;
    expect(call).toHaveBeenCalledTimes(7);
  } finally { vi.useRealTimers(); }
});

it('resumes a byte-limited page and shares one recording between packs', async () => {
  const { readAudioBatch } = await import('../../src/utils/konaeMedia');
  const paths = ['audio/c/ni3.mp3', 'audio/m/hao3.mp3'];
  const call = vi.fn().mockResolvedValueOnce([{ path: paths[0], payload: btoa('ni') }])
    .mockResolvedValueOnce([{ path: paths[1], payload: btoa('hao') }]);
  vi.stubGlobal('miniapp', { actions: { call } });
  const read = await readAudioBatch(['/' + paths[0], '/packs/hsk2/' + paths[0], '/' + paths[1]]);
  expect(call.mock.calls).toEqual([
    ['media.download', { paths: JSON.stringify(paths) }],
    ['media.download', { paths: JSON.stringify([paths[1]]) }],
  ]);
  expect(await read('/' + paths[0]).text()).toBe('ni');
  expect(await read('/packs/hsk2/' + paths[0]).text()).toBe('ni');
  expect(await read('/' + paths[1]).text()).toBe('hao');
});

it('stops on an empty page without discarding the clips already received', async () => {
  const { readAudioBatch } = await import('../../src/utils/konaeMedia');
  const call = vi.fn().mockResolvedValueOnce([{ path: 'audio/f/ni3.mp3', payload: btoa('ni') }]).mockResolvedValue([]);
  vi.stubGlobal('miniapp', { actions: { call } });
  const read = await readAudioBatch(['/audio/f/ni3.mp3', '/audio/f/hao3.mp3']);
  expect(call).toHaveBeenCalledTimes(2);
  expect(await read('/audio/f/ni3.mp3').text()).toBe('ni');
  expect(() => read('/audio/f/hao3.mp3')).toThrow('Falta un audio');
});

it('reserves capacity for interactive playback during bulk downloads', async () => {
  vi.useFakeTimers();
  try {
    const { readAudioBatch, readKonaeMedia } = await import('../../src/utils/konaeMedia');
    const call = vi.fn(async () => [{ path: 'audio/f/ni3.mp3', payload: btoa('ni') }]);
    vi.stubGlobal('miniapp', { actions: { call } });
    const pages = Array.from({ length: 8 }, () => readAudioBatch(['/audio/f/ni3.mp3']));
    await vi.advanceTimersByTimeAsync(379);
    expect(call).toHaveBeenCalledTimes(6);
    await readKonaeMedia('/audio/f/ni3.mp3', 'high');
    expect(call).toHaveBeenLastCalledWith('media.read', { paths: '["audio/f/ni3.mp3"]' });
    await vi.advanceTimersByTimeAsync(1);
    expect(call).toHaveBeenCalledTimes(8);
    await vi.advanceTimersByTimeAsync(380);
    await Promise.all(pages);
    expect(call).toHaveBeenCalledTimes(9);
  } finally { vi.useRealTimers(); }
});
