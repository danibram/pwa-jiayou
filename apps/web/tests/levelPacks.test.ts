import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { characterStore } from '../src/stores/characterStore';
import { FAVORITES, personalLists } from '../src/stores/personalLists';
import { vocabularyStore } from '../src/stores/vocabularyStore';
import { wordsInLists } from '../src/stores/studyLists';
import { applyListChoice, downloadState, offlineSelection, loadInstalledPacks, loadSelectedWords, packsForWords, readInstalledLevels, saveStrokePack, saveStudyMedia, strokePackName, strokeUrlsFor } from '../src/utils/levelPacks';
import { setVoiceMode } from '../src/utils/speech';
import { savedExtraVoices } from '../src/utils/voicePreferences';
import { loadStrokeData } from '../src/utils/strokeData';
import { phrasesOf } from '../src/data/phrases';
import { allWords, hasLevelWords, levelWords, removeLevelWords, wordCount } from '../src/data/vocabulary';

/** What the server sends for a level's pack list, or for its word list (packs/hskN/words.json). */
const body = (level: number, url = '') =>
  readFileSync(url.includes('/words.json') ? `src/data/vocabulary/hsk${level}.json` : `public/packs/hsk${level}.json`, 'utf8');
const strokeJson = '{"strokes":["M0 0"],"medians":[[[0,0],[1,1]]]}';

describe('level packs', () => {
  /** Cache Storage by cache name. `stored` is every file in any of them. */
  const caches = new Map<string, Map<string, Response>>();
  const match = vi.fn();
  const stored = { keys: () => [...caches.values()].flatMap((cache) => [...cache.keys()]) };
  const keyOf = (key: string | Request) => (typeof key === 'string' ? key : new URL(key.url).pathname + new URL(key.url).search);

  beforeEach(() => {
    localStorage.clear();
    personalLists.reload();
    characterStore.removeLevel(2);
    characterStore.removeLevel(3);
    characterStore.reset();
    vocabularyStore.reset();
    for (const level of [2, 3, 4, 5, 6] as const) removeLevelWords(level);
    caches.clear();
    match.mockClear();
    const requests = new Map<string, Map<string, Request>>();
    vi.stubGlobal('caches', {
      open: async (name: string) => {
        if (!caches.has(name)) caches.set(name, new Map());
        const cache = caches.get(name)!;
        if (!requests.has(name)) requests.set(name, new Map());
        const keys = requests.get(name)!;
        return {
          // A fresh copy each time, as Cache Storage gives.
          match: async (key: string | Request, options?: { ignoreSearch?: boolean }) => {
            match(key);
            return (cache.get(keyOf(key)) ?? (options?.ignoreSearch ? [...cache].find(([stored]) => stored.split('?')[0] === keyOf(key).split('?')[0])?.[1] : undefined))?.clone();
          },
          put: async (key: string | Request, response: Response) => {
            keys.set(keyOf(key), typeof key === 'string' ? new Request(new URL(key, location.href)) : key);
            cache.set(keyOf(key), response.clone());
          },
          delete: async (key: string | Request) => cache.delete(keyOf(key)),
          keys: async () => [...cache.keys()].map((key) => keys.get(key) ?? new Request(new URL(key, location.href).href)),
        };
      },
      match: async (url: string, options?: { cacheName?: string }) =>
        (options?.cacheName ? caches.get(options.cacheName)?.get(url) : [...caches.values()].find((cache) => cache.has(url))?.get(url))?.clone(),
      keys: async () => [...caches.keys()],
      delete: async (name: string) => caches.delete(name),
    });
    vi.stubGlobal('fetch', async (input: RequestInfo) => {
      const url = String(input);
      if (url.includes('syllables.json')) return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
      if (url.includes('/strokes/')) return new Response(strokeJson, { status: 200, headers: { 'content-type': 'application/json' } });
      if (url.endsWith('.mp3')) return new Response('audio', { status: 200, headers: { 'content-type': 'audio/mpeg' } });
      const level = Number(/hsk([2-6])/.exec(url)?.[1] ?? 0);
      if (!level || url.includes('fail')) return new Response('', { status: 404 });
      return new Response(body(level, url), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });
  });

  it('reads one compressed stroke pack, repairs a missing entry and skips saved files', async () => {
    vi.stubEnv('VITE_KONAE_MEDIA_ROOT', 'https://example.test/');
    vi.stubEnv('VITE_PRIVATE_BETA', '0');
    const urls = strokeUrlsFor(4);
    const bundle = Object.fromEntries(urls.slice(1).map(url => [url.split('/').pop(), JSON.parse(strokeJson)]));
    const fetch = vi.fn(async (url: string) => {
      if (url.includes('strokes.json.gz')) return new Response(gzipSync(JSON.stringify(bundle)));
      return Response.json(JSON.parse(strokeJson));
    });
    vi.stubGlobal('fetch', fetch);
    try {
      await saveStrokePack(4);
      expect(fetch.mock.calls.map(([url]) => url)).toEqual([
        expect.stringMatching(/^\/packs\/hsk4\/strokes\.json\.gz\?v=/),
        urls[0],
      ]);
      expect(caches.get(strokePackName(4))?.size).toBe(urls.length);
      fetch.mockClear();
      await saveStrokePack(4);
      expect(fetch).not.toHaveBeenCalled();
      caches.get(strokePackName(4))!.delete(urls[0]);
      await saveStrokePack(4);
      expect(fetch.mock.calls.map(([url]) => url)).toEqual([urls[0]]);
    } finally { vi.unstubAllEnvs(); }
  });

  it('downloads the packs a level\'s words use, every stroke of a studied level, and from other packs only what those words need', async () => {
    const progress: number[] = [];
    await applyListChoice(['hsk-1', 'hsk-2']);
    expect(stored.keys().some(key => key.includes('/strokes/') || key.endsWith('.mp3'))).toBe(false);
    await saveStudyMedia(['hsk-1', 'hsk-2'], (done, total) => progress.push(total - done));
    // HSK 2 words borrow nine HSK 3 characters, so that list comes too.
    expect(packsForWords(wordsInLists(['hsk-1', 'hsk-2']))).toEqual([2, 3]);
    expect(characterStore.hasLevel(2)).toBe(true);
    expect(characterStore.hasLevel(3)).toBe(true);
    expect(readInstalledLevels()).toEqual([1, 2, 3]);
    expect(characterStore.state.selectedLevels).toEqual([]);
    expect(vocabularyStore.state.selectedLists).toEqual(['hsk-1', 'hsk-2']);
    expect(progress.at(-1)).toBe(0);
    const files = new Set(stored.keys());
    expect(strokeUrlsFor(2).filter((url) => !files.has(url))).toEqual([]);
    const strokes = (level: number) => [...stored.keys()].filter((key) => key.includes(`/hsk${level}/strokes/`)).length;
    expect(strokes(3)).toBeGreaterThan(0);
    expect(strokes(3)).toBeLessThan(20);
    expect([...stored.keys()].some((key) => key.endsWith('/syllables.json'))).toBe(false);

    await applyListChoice(['hsk-1']);
    // HSK 1 words still use five HSK 2 characters.
    expect(characterStore.hasLevel(2)).toBe(true);
    expect(readInstalledLevels()).toEqual([1, 2, 3]);
    expect(characterStore.state.selectedLevels).toEqual([]);
    expect([...stored.keys()].some((key) => key.includes('hsk3'))).toBe(true);
    expect(offlineSelection()).toEqual(['hsk-1', 'hsk-2']);
  });

  it('adds only missing voices and keeps the recordings after deselection', async () => {
    await saveStudyMedia(['hsk-1']);
    expect(stored.keys()).toContain('/audio/c/ni3.mp3');
    expect(stored.keys()).not.toContain('/audio/f/ni3.mp3');
    expect(stored.keys().some(url => /\/(handian|audio\/[hm])\//.test(url))).toBe(false);
    const request = vi.fn(globalThis.fetch);
    vi.stubGlobal('fetch', request);
    await saveStudyMedia(['hsk-1'], undefined, ['taiwan']);
    expect(savedExtraVoices()).toEqual(['taiwan']);
    expect(request.mock.calls.every(([url]) => /\/audio\/[fm]\//.test(String(url)))).toBe(true);
    const files = stored.keys();
    expect(files).toEqual(expect.arrayContaining(['/audio/c/ni3.mp3', '/audio/f/ni3.mp3', '/audio/m/ni3.mp3']));
    request.mockClear();
    await saveStudyMedia(['hsk-1'], undefined, []);
    expect(savedExtraVoices()).toEqual([]);
    expect(request).not.toHaveBeenCalled();
    expect(stored.keys()).toEqual(files);
  });

  it('saves the level without recordings when using device speech', async () => {
    setVoiceMode('tts');
    try {
      await saveStudyMedia(['hsk-2']);
      expect(downloadState().state).toBe('ready');
      expect(stored.keys()).toContain(strokeUrlsFor(2)[0]);
      expect(stored.keys().some(url => url.endsWith('.mp3'))).toBe(false);
    } finally { setVoiceMode('mainland'); }
  });

  it('opens a favourite outside the plan without fetching every other level', async () => {
    const [word] = JSON.parse(body(6, '/words.json'));
    personalLists.save(word.id, new Set([FAVORITES]), []);
    const request = vi.fn(globalThis.fetch);
    vi.stubGlobal('fetch', request);
    await loadSelectedWords();
    expect(request.mock.calls.map(([path]) => path)).toEqual([expect.stringContaining('/hsk6/words.json')]);
    expect(vocabularyStore.findSelectedWord(word.id)?.id).toBe(word.id);
  });

  it('saves an offline choice independently of study and restores it without downloading on launch', async () => {
    await applyListChoice(['hsk-1']);
    expect(stored.keys()).toEqual([]);
    await saveStudyMedia(['hsk-2']);
    expect(offlineSelection()).toEqual(['hsk-2']);
    expect(vocabularyStore.state.selectedLists).toEqual(['hsk-1']);
    expect(characterStore.state.selectedLevels).toEqual([]);
    removeLevelWords(2);
    const offline = vi.fn().mockRejectedValue(new Error('offline'));
    vi.stubGlobal('fetch', offline);
    await loadSelectedWords();
    expect(hasLevelWords(2)).toBe(false);
    await applyListChoice(['hsk-2']);
    expect(hasLevelWords(2)).toBe(true);
    expect(offline).not.toHaveBeenCalled();
  });

  it('shares a background pass and repairs just the missing file without reading cached media bodies', async () => {
    await applyListChoice(['hsk-1', 'hsk-2']);
    await saveStudyMedia();
    const audio = [...caches.values()].find(files => [...files.keys()].some(url => url.endsWith('.mp3')))!;
    const missing = [...audio.keys()].find(url => url.endsWith('.mp3'))!;
    audio.delete(missing);
    const revision = characterStore.listRevision;
    const fetch = vi.fn(globalThis.fetch);
    vi.stubGlobal('fetch', fetch);
    match.mockClear();
    const first = saveStudyMedia();
    expect(saveStudyMedia()).toBe(first);
    await first;
    expect(downloadState().state).toBe('ready');
    expect(characterStore.listRevision).toBe(revision);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([missing]);
    expect(match.mock.calls.every(([key]) => !keyOf(key).match(/\.mp3|\/strokes\//))).toBe(true);
    expect(audio.has(missing)).toBe(true);
  });

  it('restores a missing word list even while its words are still in memory', async () => {
    await applyListChoice(['hsk-2']);
    const path = stored.keys().find(url => url.includes('/hsk2/words.json'))!;
    for (const files of caches.values()) files.delete(path);
    expect(hasLevelWords(2)).toBe(true);
    await saveStudyMedia();
    expect(downloadState().state).toBe('ready');
    expect(stored.keys()).toContain(path);
  });

  it('keeps the words of the levels its sentences read when only HSK 3 is chosen', async () => {
    await applyListChoice(['hsk-3']);
    expect(hasLevelWords(2)).toBe(true);
    expect(phrasesOf([3]).phrases.length).toBeGreaterThan(0);
    await applyListChoice(['hsk-1']);
    expect(hasLevelWords(2)).toBe(false);
  });

  it('stops a missing stroke download offline and can resume online', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const request = vi.spyOn(globalThis, 'fetch');
    try {
      await expect(saveStrokePack(2)).rejects.toThrow();
      expect(request).not.toHaveBeenCalled();
      online.mockReturnValue(true);
      await saveStrokePack(2);
      expect(request).toHaveBeenCalled();
    } finally {
      online.mockRestore();
      request.mockRestore();
    }
  });

  it('resumes optional downloads and preserves them after changing study lists', async () => {
    const serve = globalThis.fetch;
    const missing = `/packs/hsk3/strokes/${encodeURIComponent('阿')}.json`;
    vi.stubGlobal('fetch', async (url: RequestInfo) => url === missing ? new Response('', { status: 503 }) : serve(url));
    await expect(saveStrokePack(3)).rejects.toThrow();
    const retry = vi.fn(serve);
    vi.stubGlobal('fetch', retry);
    await saveStrokePack(3);
    expect(retry).toHaveBeenCalledTimes(1);
    expect(caches.get(strokePackName(3))?.has(missing)).toBe(true);
    expect(characterStore.hasLevel(3)).toBe(false);
    await applyListChoice(['hsk-1', 'hsk-2']);
    await applyListChoice(['hsk-1']);
    retry.mockClear();
    await loadStrokeData('阿');
    expect(retry).not.toHaveBeenCalled();
  });

  it('keeps the selection when a download fails', async () => {
    vi.stubGlobal('fetch', async (input: RequestInfo) => {
      const url = String(input);
      if (url.includes('syllables.json')) return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
      if (url.includes('hsk3')) return new Response('', { status: 404 });
      if (url.includes('/strokes/')) return new Response(strokeJson, { status: 200, headers: { 'content-type': 'application/json' } });
      return new Response(body(2, url), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });
    const download = applyListChoice(['hsk-1', 'hsk-2', 'hsk-3']);
    expect(vocabularyStore.state.selectedLists).toEqual(['hsk-1', 'hsk-2', 'hsk-3']);
    expect(characterStore.state.selectedLevels).toEqual([]);
    await expect(download).rejects.toThrow(/HSK 3/);
    expect(hasLevelWords(2)).toBe(true);
    await saveStudyMedia();
    expect(characterStore.hasLevel(2)).toBe(true);
    expect(characterStore.hasLevel(3)).toBe(false);
    expect(readInstalledLevels()).toEqual([1]);
  });

  it('reports incomplete media and allows a retry', async () => {
    const originalFetch = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: RequestInfo) => {
      if (String(input).endsWith('.mp3')) return new Response('', { status: 503 });
      return originalFetch(input);
    });
    await applyListChoice(['hsk-1']);
    await saveStudyMedia();
    expect(downloadState().state).toBe('error');
    vi.stubGlobal('fetch', originalFetch);
    await saveStudyMedia();
    expect(downloadState().state).toBe('ready');
    expect([...stored.keys()].some((key) => key.startsWith('/audio/'))).toBe(true);
  });

  it('preserves older downloads outside the new selection', async () => {
    const name = 'jiayou-pack-audio-000000000000';
    const old = new Map([['/audio/c/another.mp3', new Response('audio')]]);
    caches.set(name, old);
    await saveStudyMedia(['hsk-1']);
    expect(downloadState().state).toBe('ready');
    expect(caches.get(name)).toBe(old);
  });

  it('updates one pack without touching the others, and studies offline with the old copy until it downloads', async () => {
    await applyListChoice(['hsk-1', 'hsk-2']);
    await saveStudyMedia();
    const names = [...caches.keys()];
    const hsk2 = names.find((name) => name.startsWith('jiayou-pack-hsk2-'))!;
    const hsk3 = names.find((name) => name.startsWith('jiayou-pack-hsk3-'))!;
    const hsk3Files = [...caches.get(hsk3)!.keys()];
    // The build changed HSK 2 only: what the device holds is now an older version of that pack.
    caches.set('jiayou-pack-hsk2-000000000000', caches.get(hsk2)!);
    caches.delete(hsk2);
    characterStore.removeLevel(2);
    const online = globalThis.fetch;
    vi.stubGlobal('fetch', async () => { throw new TypeError('offline'); });

    await loadInstalledPacks([2, 3]);
    expect(characterStore.hasLevel(2)).toBe(true);
    await saveStudyMedia();
    expect(downloadState().state).toBe('ready');
    // Every file HSK 2 words need came over from the old version, marked stale; HSK 3 was not touched.
    const copied = [...caches.get(hsk2)!.values()];
    expect(copied.length).toBeGreaterThan(0);
    expect(copied.every((response) => response.headers.get('x-jiayou-stale') === '1')).toBe(true);
    expect([...caches.get(hsk3)!.keys()]).toEqual(hsk3Files);
    expect(caches.has('jiayou-pack-hsk2-000000000000')).toBe(false);

    // Back online, the stale copies are fetched again.
    vi.stubGlobal('fetch', online);
    await saveStudyMedia();
    expect([...caches.get(hsk2)!.values()].some((response) => response.headers.get('x-jiayou-stale'))).toBe(false);
  });

  it('ships HSK 1 words only; the others are counted but not on the device', () => {
    expect(levelWords(1).length).toBe(wordCount(1));
    for (const level of [2, 3, 4, 5, 6] as const) {
      expect(hasLevelWords(level)).toBe(false);
      expect(levelWords(level)).toEqual([]);
      expect(wordCount(level)).toBeGreaterThan(100);
    }
    expect(allWords().every((word) => !word.level || word.level === 1)).toBe(true);
  });

  it('downloads the words of an activated list into its pack, and drops them when the list goes', async () => {
    const asked: string[] = [];
    const serve = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: RequestInfo) => {
      asked.push(String(input));
      return serve(input);
    });
    await applyListChoice(['hsk-1', 'hsk-2']);
    const wordFiles = asked.filter((url) => url.includes('/words.json'));
    // HSK 2 words borrow HSK 3 characters, but only HSK 2 words come down.
    expect(wordFiles).toHaveLength(1);
    expect(wordFiles[0]).toMatch(/\/packs\/hsk2\/words\.json\?v=\w+/);
    expect(levelWords(2).length).toBe(wordCount(2));
    expect(hasLevelWords(3)).toBe(false);
    const hsk2 = [...caches.keys()].find((name) => name.startsWith('jiayou-pack-hsk2-'))!;
    expect([...caches.get(hsk2)!.keys()].some((key) => key.includes('/hsk2/words.json'))).toBe(true);
    expect(vocabularyStore.getSelectedWords().some((word) => word.level === 2)).toBe(true);

    await applyListChoice(['hsk-1']);
    expect(hasLevelWords(2)).toBe(false);
    expect(vocabularyStore.getSelectedWords().every((word) => word.level === 1)).toBe(true);
  });

  it('reads the studied words from the cache at start-up, without the network', async () => {
    await applyListChoice(['hsk-1', 'hsk-2']);
    // A fresh start: the words are only in the pack cache.
    removeLevelWords(2);
    vi.stubGlobal('fetch', async () => { throw new TypeError('offline'); });
    await loadSelectedWords();
    expect(levelWords(2).length).toBe(wordCount(2));
  });

  it('keeps the cached words of a list that is turned off', async () => {
    await applyListChoice(['hsk-1', 'hsk-2']);
    expect(stored.keys().some((key) => key.includes('/hsk2/words.json'))).toBe(true);
    // HSK 1 words still borrow HSK 2 characters, so the pack stays, but its words leave memory.
    await applyListChoice(['hsk-1']);
    expect(hasLevelWords(2)).toBe(false);
    await applyListChoice(['hsk-1', 'hsk-3']).catch(() => {});
    await applyListChoice(['hsk-1']);
    expect(stored.keys().some((key) => key.includes('/hsk3/'))).toBe(true);
    expect(hasLevelWords(3)).toBe(false);
  });
});
