import { BUNDLED_LEVEL, catalogLevels, characterLevel } from '../data/catalog';
import { hskLevelsOf, hskListId, type ListId } from '../data/lists';
import { personalLists } from '../stores/personalLists';
import { BUNDLED_WORD_LEVEL, allWords, hasLevelWords, installLevelWords, vocabularyLevels, removeLevelWords, setLevelWords, type VocabularyEntry } from '../data/vocabulary';
import { levelsRead } from '../data/phrases';
import { characterStore, parseCharacterList } from '../stores/characterStore';
import { vocabularyStore, planWords } from '../stores/vocabularyStore';
import type { HskLevel } from '../types';
import { isHskLevel } from './parse';
import { KEYS } from '../persistence/keys';
import { storage } from '../persistence/keyValue';
import { pinyinParts, syllableKey } from '@jiayou/chinese';
import { createSignal } from 'solid-js';
import { CDN_CACHE, LEGACY_CACHE_PREFIX, packCacheName, packCachePrefix } from '@jiayou/content';
import { usablePacks, type PackEntry } from '@jiayou/content';
import clips from '../data/syllable-clips.json';
import cmnClips from '../data/syllable-clips-cmn.json';
import { hostedCharacters, hostedWords, openHostedDictionary, waitForHostedDictionary } from './hostedDictionary';
import characterLevels from '../data/characterLevels.json';
import { batchSize } from './konaeMedia';
import { fetchStroke, fetchStudyMedia } from './studyMedia';

/** Built from the files by vite.config.ts. A run without it (none today) has no downloadable packs. */
const content = usablePacks(typeof __CONTENT__ === 'object' ? __CONTENT__ : { packs: [] });
const packEntry = (level: HskLevel) => content.get(`hsk${level}`);
const bundledClips = new Set(clips);
const mainlandClips = new Set(cmnClips);
type DownloadState = { state: 'idle' | 'downloading' | 'ready' | 'error'; done: number; total: number };
const [downloadState, setDownloadState] = createSignal<DownloadState>({ state: 'idle', done: 0, total: 0 });
export { downloadState };
const USED_KEYS = [KEYS.characterDeck];
const VOICES = ['f', 'm', 'c'] as const;

export const clipVoice = (voice: (typeof VOICES)[number], key: string) => {
  if (key === 'shei2') return 'c';
  return voice === 'c' && !mainlandClips.has(key) ? 'f' : voice;
};

/** Parallel media requests. Thousands at once stall a phone on a slow connection. */
const PARALLEL = import.meta.env.VITE_KONAE_MEDIA_ROOT ? batchSize : 6;

/** Files saved so far and files to save, for a progress bar. */
export type PackProgress = (done: number, total: number) => void;

const packSyllables = new Map<HskLevel, Set<string>>();

export const packHasClip = (level: HskLevel, key: string) => packSyllables.get(level)?.has(key) ?? false;

const base = () => import.meta.env.BASE_URL;
const handian = new Set(typeof __HANDIAN__ === 'undefined' ? [] : __HANDIAN__);
export const hasHandian = handian.size > 0;
export const handianClip = (key: string | null) => {
  if (!key || !handian.has(key)) return null;
  return import.meta.env.VITE_KONAE_MEDIA_ROOT ? `${base()}audio/h/${key}.mp3` : `/handian/${key}.mp3`;
};

const downloadable = (level: HskLevel) =>
  level !== BUNDLED_LEVEL && !!packEntry(level) && catalogLevels.some((row) => row.level === level && row.available);

/** The pack's list, at a URL that changes with its content so no HTTP cache hands back an old one. */
export const packPath = (level: HskLevel) => `${base()}packs/hsk${level}.json?v=${packEntry(level)?.hash ?? '0'}`;

export const packMediaRoot = (level: HskLevel) => `${base()}packs/hsk${level}/`;

/** The same stroke data the packs copy, for characters no pack holds. Must match the hanzi-writer-data in package.json. */
export const remoteStrokeUrl = (char: string) => `https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/${encodeURIComponent(char)}.json`;

export const hasStrokeData = (char: string) => !__MISSING_STROKES__.includes(char);

export const strokeUrl = (char: string) => {
  const level = characterLevel(char);
  if (!level) return remoteStrokeUrl(char);
  const root = level === BUNDLED_LEVEL ? base() : packMediaRoot(level);
  return `${root}strokes/${encodeURIComponent(char)}.json`;
};

export const strokePrefix = (level: HskLevel) => `jiayou-strokes-hsk${level}-`;
export const strokePackName = (level: HskLevel) => strokePrefix(level) + packEntry(level)?.hash;

/**
 * Character packs that `words` draw on. Packs follow character levels, words do not:
 * HSK 3 words use characters from HSK 2 and 4, and HSK 1 words use five from HSK 2.
 */
export const packsForWords = (words: readonly VocabularyEntry[]): HskLevel[] => {
  const packs = new Set<HskLevel>();
  for (const word of words) {
    for (const char of word.characters) {
      const level = characterLevel(char);
      if (level && downloadable(level)) packs.add(level);
    }
  }
  return [...packs].sort((a, b) => a - b);
};

export const readInstalledLevels = (): HskLevel[] | null => {
  try {
    const raw = storage.read(KEYS.installedLevels);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const levels = [...new Set(parsed.filter(isHskLevel))]
      .filter((level) => level === BUNDLED_LEVEL || downloadable(level))
      .sort((a, b) => a - b);
    if (!levels.includes(BUNDLED_LEVEL)) levels.unshift(BUNDLED_LEVEL);
    return levels;
  } catch {
    return null;
  }
};

export const writeInstalledLevels = (levels: readonly HskLevel[]) => {
  const next = [...new Set(levels)]
    .filter((level) => level === BUNDLED_LEVEL || downloadable(level))
    .sort((a, b) => a - b);
  if (!next.includes(BUNDLED_LEVEL)) next.unshift(BUNDLED_LEVEL);
  storage.write(KEYS.installedLevels, JSON.stringify(next));
};

/** Someone already studied here, before lists were optional. */
export const hasUsedApp = (): boolean => {
  try {
    return USED_KEYS.some((key) => storage.read(key) !== null);
  } catch {
    return false;
  }
};

/** The pack a same-origin media URL belongs to: a level's pack, the bundled audio, or none. */
const packOf = (url: string): PackEntry | undefined => {
  const path = url.startsWith('http') ? new URL(url).pathname : url;
  const level = /^\/packs\/hsk(\d)[./]/.exec(path.slice(base().length - 1))?.[1];
  if (level) return content.get(`hsk${level}`);
  return path.startsWith(`${base()}audio/`) ? content.get('audio') : undefined;
};

/** The cache a file is saved in: its pack's current version, or the CDN cache for anything else. */
export const cacheNameFor = (url: string) => {
  const pack = packOf(url);
  return pack ? packCacheName(pack) : CDN_CACHE;
};

export const openCacheFor = async (url: string): Promise<Cache | null> => {
  try {
    if (!('caches' in globalThis)) return null;
    return await caches.open(cacheNameFor(url));
  } catch {
    return null;
  }
};

/**
 * The same file from an earlier version of its pack, marked stale and copied into the current
 * one. A pack update that cannot download yet still leaves the old file to study with offline.
 */
const previousCopy = async (url: string, cache: Cache | null): Promise<Response | undefined> => {
  const pack = packOf(url);
  if (!cache || !pack || typeof caches.keys !== 'function') return undefined;
  const current = packCacheName(pack);
  const lookup = url.split('?')[0];
  for (const name of (await caches.keys()).filter((item) => item.startsWith(packCachePrefix(pack.id)) && item !== current).reverse()) {
    const old = await caches.open(name);
    const hit = await old.match(url) ?? await old.match(lookup, { ignoreSearch: true });
    if (hit) {
      const headers = new Headers(hit.headers);
      headers.set('x-jiayou-stale', '1');
      const stale = new Response(await hit.arrayBuffer(), { status: hit.status, statusText: hit.statusText, headers });
      await cache.put(url, stale.clone());
      return stale;
    }
  }
  return undefined;
};

let bundledStrokes: Promise<Record<string, unknown>> | undefined;

// Older installs also precached some HSK 2 to 4 files under /strokes/.
export const bundledStrokeCopy = async (url: string) => {
  const path = url.replace(/packs\/hsk[2-4]\//, '');
  if (!path.startsWith(`${base()}strokes/`)) return;
  if (import.meta.env.VITE_KONAE_MEDIA_ROOT) {
    if (!bundledStrokes) {
      const pack = await globalThis.caches?.match?.(`${base()}base/strokes.json`, { ignoreSearch: true });
      if (pack) bundledStrokes ??= pack.json().catch(() => {
        bundledStrokes = undefined;
        return {};
      });
    }
    const data = (await bundledStrokes)?.[path.slice(path.lastIndexOf('/') + 1)];
    if (data) return Response.json(data);
  }
  if (path !== url) return globalThis.caches?.match?.(path, { ignoreSearch: true });
};

async function mediaFile(url: string, target?: string) {
  const level = packOf(url)?.level;
  if (url.endsWith('.json') && isHskLevel(level)) {
    const cacheName = target ? cacheNameFor(url) : strokePackName(level);
    const copy = await caches.match?.(url, { cacheName }) ?? await bundledStrokeCopy(url);
    if (copy && !copy.headers.get('x-jiayou-stale')) return copy;
  }
  if (navigator.onLine === false) throw new Error('Sin conexión');
  if (!url.endsWith('.json')) return fetchStudyMedia(url, 'low');
  return Response.json(await fetchStroke(url, 'low'));
}

const isCacheableMedia = (url: string, response: Response) => {
  if (!response.ok) return false;
  const type = response.headers.get('content-type') ?? '';
  if (url.includes('/audio/') || url.endsWith('.mp3')) {
    return type.includes('audio') || type.includes('octet-stream') || type.includes('mpeg');
  }
  if (url.includes('/strokes/') || url.endsWith('.json')) {
    return type.includes('json') || type.includes('text/plain') || type.includes('javascript');
  }
  return !type.includes('text/html');
};

/** Save `urls` that are not cached yet, a few at a time. A missing stroke or clip does not stop the rest. */
const cacheUrls = async (urls: string[], onProgress?: PackProgress, target?: string) => {
  if (!('caches' in globalThis)) throw new Error('El navegador no permite guardar archivos sin conexión.');
  const opened = new Map<string, Promise<Cache>>();
  const cacheOf = (url: string) => {
    const name = target ?? cacheNameFor(url);
    if (!opened.has(name)) opened.set(name, caches.open(name));
    return opened.get(name)!;
  };
  let next = 0;
  let done = 0;
  let failed = 0;
  onProgress?.(0, urls.length);
  const worker = async () => {
    while (next < urls.length) {
      const url = urls[next++];
      let cache: Cache | null = null;
      try {
        cache = await cacheOf(url);
        const hit = await cache.match(url);
        if (!hit || hit.headers.get('x-jiayou-stale')) {
          const response = await mediaFile(url, target);
          if (!isCacheableMedia(url, response)) throw new Error('Archivo no disponible');
          await cache.put(url, response);
        }
      } catch {
        try { if (!(await previousCopy(url, cache))) failed++; } catch { failed++; }
        if (failed && navigator.onLine === false) break;
      }
      onProgress?.(++done, urls.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, urls.length) }, worker));
  if (failed) throw new Error(`No se pudieron guardar ${failed} archivos.`);
};

export const strokeUrlsFor = (level: HskLevel) =>
  Object.keys(characterLevels).filter((char) => characterLevel(char) === level).map(strokeUrl);

export const forgetStrokePack = (level: HskLevel) =>
  deleteCaches((name) => name.startsWith(strokePrefix(level)));

export async function saveStrokePack(level: HskLevel, progress?: PackProgress) {
  const current = strokePackName(level);
  await cacheUrls(strokeUrlsFor(level), progress, current);
  await deleteCaches((name) => name.startsWith(strokePrefix(level)) && name !== current);
}

/** The clip list of a pack, from the cache first so audio still resolves offline. */
const registerSyllables = async (level: HskLevel) => {
  if (packSyllables.has(level)) return;
  const url = `${packMediaRoot(level)}syllables.json`;
  try {
    const cache = await openCacheFor(url);
    let response = cache ? await cache.match(url) : undefined;
    if (!response || response.headers.get('x-jiayou-stale')) {
      const stale = response;
      let fetched: Response;
      try { fetched = await fetch(url); } catch {
        const old = await previousCopy(url, cache);
        if (!old && !stale) throw new Error('Índice de audio no disponible');
        fetched = (old ?? stale)!;
      }
      if (!fetched.ok) throw new Error('Índice de audio no disponible');
      if (cache && isCacheableMedia(url, fetched)) await cache.put(url, fetched.clone());
      response = fetched;
    }
    const keys: unknown = await response.json();
    if (Array.isArray(keys)) packSyllables.set(level, new Set(keys.filter((key): key is string => typeof key === 'string')));
  } catch {
    throw new Error(`No se pudo preparar el audio de HSK ${level}.`);
  }
};

let citationKeys = new Map<string, string | null>();
let citedRevision = -1;
/** A character's own reading, used when a word's neutral tone has no clip (谢谢 → xie4). */
const citationKey = (char: string) => {
  if (citedRevision !== characterStore.listRevision) {
    citedRevision = characterStore.listRevision;
    citationKeys = new Map();
  }
  if (!citationKeys.has(char)) {
    const row = characterStore.state.characters.find((item) => item.character === char);
    const first = row?.pinyin.split(/[\s,;/]+/).find(Boolean);
    citationKeys.set(char, first ? syllableKey(first) : null);
  }
  return citationKeys.get(char) ?? null;
};

/**
 * Strokes and clips for the characters inside `words`, from whichever pack holds each one.
 * Only what these words use, not every file of every pack they touch.
 */
const wordMediaUrls = (words: readonly VocabularyEntry[]): string[] => {
  const urls = new Set<string>();
  for (const word of words) {
    const parts = pinyinParts(word.pinyin);
    const aligned = parts.length === word.characters.length;
    word.characters.forEach((char, index) => {
      const level = characterLevel(char);
      const keys = [aligned ? syllableKey(parts[index].syllable) : null, citationKey(char)];
      for (const key of new Set(keys)) {
        const recording = handianClip(key);
        if (recording) urls.add(recording);
        if (!key || !bundledClips.has(key)) continue;
        for (const voice of VOICES) {
          const actualVoice = clipVoice(voice, key);
          urls.add(`${base()}audio/${actualVoice}/${key}.mp3`);
        }
      }
      // Outside HSK: no pack and no clip, but the strokes can still be saved for offline use.
      if (level !== BUNDLED_LEVEL && hasStrokeData(char)) urls.add(strokeUrl(char));
      if (!level || !downloadable(level)) return;
      const root = packMediaRoot(level);
      for (const key of new Set(keys)) {
        if (!key || bundledClips.has(key) || !packHasClip(level, key)) continue;
        for (const voice of VOICES) {
          const actualVoice = clipVoice(voice, key);
          urls.add(`${root}audio/${actualVoice}/${key}.mp3`);
        }
      }
    });
  }
  return [...urls];
};

/**
 * A JSON file of a level's pack: from the current cache, else the network, else an earlier
 * version of the pack. Saved into the current cache once read from the network.
 */
const readPackJson = async (path: string, level: HskLevel): Promise<unknown> => {
  const cache = await openCacheFor(path);
  const hit = cache ? await cache.match(path) : undefined;
  if (hit && !hit.headers.get('x-jiayou-stale')) return hit.json();
  let response: Response;
  try {
    response = await fetch(path);
    if (!response.ok) throw new Error('Paquete no disponible');
  } catch {
    const old = await previousCopy(path, cache);
    if (!old && !hit) throw new Error(`No se pudo guardar HSK ${level}.`);
    response = (old ?? hit)!;
  }
  if (!response.ok) throw new Error(`No se pudo guardar HSK ${level}.`);
  const body: unknown = await response.clone().json();
  if (cache) await cache.put(path, response);
  return body;
};

const readPack = async (level: HskLevel) => {
  await waitForHostedDictionary();
  return hostedCharacters(level) ?? parseCharacterList(await readPackJson(packPath(level), level), level);
};

/** The level's word list, at a URL that changes with its pack so no HTTP cache hands back an old one. */
export const wordsPath = (level: HskLevel) => `${packMediaRoot(level)}words.json?v=${packEntry(level)?.hash ?? '0'}`;

/** HSK 1 ships with the app. Study and exploration share the other word packs. */
const wordsDownloadable = (level: HskLevel) => level !== BUNDLED_WORD_LEVEL && !!packEntry(level);

const loadingWords = new Map<HskLevel, Promise<void>>();
async function readWords(level: HskLevel) {
  const published = hostedWords(level);
  if (published) setLevelWords(level, await published);
  else installLevelWords(level, await readPackJson(wordsPath(level), level));
}

/**
 * Put the words of these levels on the device: from the cache, or downloaded the first time.
 * One level that fails does not stop the others; the first failure is thrown once all were tried.
 */
export const loadLevelWords = async (levels: readonly HskLevel[]) => {
  await waitForHostedDictionary();
  let failure: unknown;
  for (const level of levels) {
    if (!wordsDownloadable(level) || hasLevelWords(level)) continue;
    try {
      const pending = loadingWords.get(level) ?? readWords(level).finally(() => loadingWords.delete(level));
      loadingWords.set(level, pending);
      await pending;
    } catch (error) {
      failure ??= error;
    }
  }
  if (failure) throw failure;
};

/** The words of these levels, and of the ones under them their sentences use. Without the latter the level goes on without sentences. */
const loadStudyWords = async (levels: readonly HskLevel[]) => {
  try { await loadLevelWords(levels); }
  finally { await loadLevelWords(levelsRead(levels)).catch(() => {}); }
};

/** The words of the lists being studied, at start-up. Must run before the first screen reads them. */
export const loadSelectedWords = async () => {
  const levels = vocabularyStore.dictionaryLevels();
  await openHostedDictionary(levels);
  await loadStudyWords(levels);
};

/** Deletes the caches whose names `drop` picks. A browser without Cache Storage has none. */
const deleteCaches = async (drop: (name: string) => boolean) => {
  try {
    if (!('caches' in globalThis) || typeof caches.keys !== 'function') return;
    await Promise.all((await caches.keys()).filter(drop).map((name) => caches.delete(name)));
  } catch {
    // Old copies only take space; the next complete download tries again.
  }
};

/** Drop a pack's list and every stroke or clip saved from it, in every version. */
export const forgetPack = async (level: HskLevel) => {
  packSyllables.delete(level);
  await deleteCaches((name) => name.startsWith(packCachePrefix(`hsk${level}`)));
};

/**
 * Once the current version of these packs is saved, earlier versions are no longer needed: every
 * file the lists use is now in the current cache, fresh or copied over as stale.
 */
const dropOlderVersions = async (levels: readonly HskLevel[]) => {
  const current = new Set([...levels.map(packEntry), content.get('audio')].filter((pack): pack is PackEntry => !!pack).map(packCacheName));
  const ids = [...levels.map((level) => `hsk${level}`), 'audio'];
  await deleteCaches((name) => name.startsWith(LEGACY_CACHE_PREFIX)
    || ids.some((id) => name.startsWith(packCachePrefix(id)) && !current.has(name)));
};

/** Put pack lists back in memory at start-up, from the cache. Media is topped up later by `saveStudyMedia`. */
export const loadInstalledPacks = async (levels: readonly HskLevel[]) => {
  for (const level of levels) {
    if (!downloadable(level)) continue;
    if (!characterStore.hasLevel(level)) characterStore.installCharacters(await readPack(level));
    await registerSyllables(level);
  }
};

/**
 * Put the characters of `words` in memory so they can be written now. Levels the learner does not
 * study stay out of the saved list choice, and a pack that cannot arrive does not stop the rest.
 */
export const loadCharactersOf = async (words: readonly VocabularyEntry[]): Promise<void> => {
  await Promise.allSettled(packsForWords(words).map((level) => loadInstalledPacks([level])));
};

/**
 * Download what the words of `lists` need to work offline: the character packs, then their strokes and clips.
 * The packs of HSK lists themselves must arrive; a pack only borrowed from (HSK 2 for HSK 1 words) may wait.
 * Returns the packs now on the device.
 */
export const prepareListMedia = async (lists: readonly ListId[], onProgress?: PackProgress): Promise<HskLevel[]> => {
  // Words first, since they decide which packs and media are needed. A list whose words fail keeps the rest going.
  const wordsFailed = await loadStudyWords(hskLevelsOf(lists)).then(() => undefined, (error: unknown) => error ?? new Error('Sin palabras'));
  const words = planWords(lists);
  const needed = packsForWords(words);
  packSyllables.clear();
  for (const level of needed) {
    characterStore.installCharacters(await readPack(level));
  }
  const installed = needed.filter((level) => characterStore.hasLevel(level));
  writeInstalledLevels([...(readInstalledLevels() ?? []), ...installed]);
  for (const level of installed) await registerSyllables(level);
  // Trazos writes every character of these levels, also the few no word of the plan uses.
  const strokes = hskLevelsOf(lists).filter((level) => level !== BUNDLED_LEVEL && installed.includes(level)).flatMap(strokeUrlsFor);
  await cacheUrls([...new Set([...wordMediaUrls(words), ...strokes])], onProgress);
  await dropOlderVersions(installed);
  if (wordsFailed) throw wordsFailed;
  return installed;
};

/** Top up media for the lists being studied, in the background. Missing files fetch live until then. */
let pendingMedia: Promise<unknown> = Promise.resolve();

export const saveStudyMedia = () => {
  const run = pendingMedia.catch(() => {}).then(() => downloadLists(vocabularyStore.state.selectedLists)).catch(() => []);
  pendingMedia = run;
  return run;
};

const downloadLists = async (lists: readonly ListId[], onProgress?: PackProgress) => {
  setDownloadState({ state: 'downloading', done: 0, total: 0 });
  try {
    const installed = await prepareListMedia(lists, (done, total) => {
      setDownloadState({ state: 'downloading', done, total });
      onProgress?.(done, total);
    });
    setDownloadState((state) => ({ ...state, state: 'ready' }));
    return installed;
  } catch (error) {
    setDownloadState((state) => ({ ...state, state: 'error' }));
    throw error;
  }
};

/**
 * One level more in the plan, its words and its characters. Unlike `applyListChoice` it deletes nothing:
 * the learner may have words of other levels from a list, or be looking at them on the river.
 */
export const addLevelToPlan = (level: HskLevel) => {
  vocabularyStore.selectLists([...vocabularyStore.state.selectedLists, hskListId(level)]);
  characterStore.selectLevels([...characterStore.state.selectedLevels, level]);
  return saveStudyMedia();
};

/**
 * Study exactly `wanted`, and keep only the packs their words use. Characters follow the HSK lists among them.
 * The selection takes effect immediately while its media downloads.
 */
export const applyListChoice = async (wanted: readonly ListId[], onProgress?: PackProgress) => {
  if (wanted.length === 0) return;
  vocabularyStore.selectLists(wanted);
  if (readInstalledLevels() === null) writeInstalledLevels([BUNDLED_LEVEL]);
  const levels = hskLevelsOf(wanted);
  if (levels.length > 0) characterStore.selectLevels(levels);
  const selection = [...wanted];
  const run = pendingMedia.catch(() => {}).then(async () => {
    const installed = await downloadLists(selection, onProgress);
    if (vocabularyStore.state.selectedLists.join('|') !== selection.join('|')) return;
    const saved = new Set(personalLists.lists().flatMap(list => list.wordIds));
    const retained = new Set([...levels, ...levelsRead(levels)]);
    for (const word of allWords()) if (word.level && saved.has(word.id)) retained.add(word.level);
    // Every pack these lists do not use goes, also one left half-saved by a download that failed.
    for (const level of [2, 3, 4, 5, 6] as const) {
      if (!downloadable(level) || installed.includes(level) || retained.has(level)) continue;
      characterStore.removeLevel(level);
      await forgetPack(level);
    }
    for (const level of vocabularyLevels) {
      if (!retained.has(level)) removeLevelWords(level);
    }
    writeInstalledLevels(installed);
  });
  pendingMedia = run;
  return run;
};
