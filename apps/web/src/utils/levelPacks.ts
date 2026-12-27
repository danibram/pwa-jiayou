import { forgetMedia, hasBundledStrokes, hasFile, hasStrokeData, hasResources, saveMedia } from './resourceFiles';
import { BUNDLED_LEVEL, catalogLevels, characterLevel, charactersOfLevel } from '../data/catalog';
import { hskLevelsOf, hskListId, knownLists, wordsInLists, type ListId } from '../data/lists';
import { personalLists } from '../stores/personalLists';
import { BUNDLED_WORD_LEVEL, allWords, findWord, hasLevelWords, installLevelWords, vocabularyLevels, removeLevelWords, setLevelWords, type VocabularyEntry } from '../data/vocabulary';
import { levelsRead } from '../data/phrases';
import { characterStore, parseCharacterList } from '../stores/characterStore';
import { vocabularyStore } from '../stores/vocabularyStore';
import type { HskLevel } from '../types';
import { isHskLevel } from './parse';
import { handianClip, offlineVoices, savedExtraVoices, type Speaker, type VoiceMode } from './voicePreferences';
import { savedOfflineLists } from '../persistence/offlineLists';
import { KEYS } from '../persistence/keys';
import { storage } from '../persistence/keyValue';
import { pinyinParts, syllableKey } from '@jiayou/chinese';
import { createSignal } from 'solid-js';
import { CDN_CACHE, packCacheName, packCachePrefix } from '@jiayou/content';
import { usablePacks, type PackEntry } from '@jiayou/content';
import clips from '../data/syllable-clips.json';
import cmnClips from '../data/syllable-clips-cmn.json';
import { usingHostedDictionary, ensureDictionarySaved, hostedCharacters, hostedWords, openHostedDictionary } from './hostedDictionary';
import { saveOfflineAssets } from './offlineAssets';
import { batchSize, downloadBatchSize, readAudioBatch } from './konaeMedia';
import { fetchStroke, fetchStudyMedia, isKonaeAudio, parseCharacterJson } from './studyMedia';

/** Built from the files by vite.config.ts. A run without it (none today) has no downloadable packs. */
const content = usablePacks(typeof __CONTENT__ === 'object' ? __CONTENT__ : { packs: [] });
const packEntry = (level: HskLevel) => content.get(`hsk${level}`);
const bundledClips = new Set(clips);
const mainlandClips = new Set(cmnClips);
type DownloadState = { state: 'idle' | 'downloading' | 'ready' | 'error'; done: number; total: number };
const [downloadState, setDownloadState] = createSignal<DownloadState>({ state: 'idle', done: 0, total: 0 });
export { downloadState };
const USED_KEYS = [KEYS.characterDeck];

export const clipVoice = (voice: Speaker, key: string) => {
  if (key === 'shei2') return 'c';
  return voice === 'c' && !(hasFile('audio/c/' + key + '.mp3') ?? mainlandClips.has(key)) ? 'f' : voice;
};

/** Parallel media requests. Thousands at once stall a phone on a slow connection. */
const PARALLEL = import.meta.env.VITE_KONAE_MEDIA_ROOT ? batchSize : 6;

/** Files saved so far and files to save, for a progress bar. */
export type PackProgress = (done: number, total: number) => void;

const staleLists = new Set<string>();
const base = () => import.meta.env.BASE_URL;

const downloadable = (level: HskLevel) =>
  level !== BUNDLED_LEVEL && !!packEntry(level) && catalogLevels.some((row) => row.level === level && row.available);

/** The pack's list, at a URL that changes with its content so no HTTP cache hands back an old one. */
export const packPath = (level: HskLevel) => `${base()}packs/hsk${level}.json?v=${packEntry(level)?.hash ?? '0'}`;

export const packMediaRoot = (level: HskLevel) => `${base()}packs/hsk${level}/`;

export const remoteStrokeUrl = (char: string) => `${base()}strokes/extra/${encodeURIComponent(char)}.json`;

export { hasStrokeData };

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
      if (level && (downloadable(level) || hasResources())) packs.add(level);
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
  bundledStrokes ??= (async () => {
    const pack = await globalThis.caches?.match?.(`${base()}base/strokes.json`, { ignoreSearch: true });
    if (pack) return pack.json();
    bundledStrokes = undefined;
    return {};
  })().catch(() => {
    bundledStrokes = undefined;
    return {};
  });
  const data = (await bundledStrokes)[path.slice(path.lastIndexOf('/') + 1)];
  if (data) return Response.json(data);
  if (path !== url) return globalThis.caches?.match?.(path, { ignoreSearch: true });
};

async function mediaFile(url: string, target?: string, stale = false) {
  const level = packOf(url)?.level;
  if (url.endsWith('.json') && isHskLevel(level)) {
    const cacheName = target ? cacheNameFor(url) : strokePackName(level);
    const copy = await caches.match?.(url, { cacheName }) ?? await bundledStrokeCopy(url);
    if (copy && !copy.headers.get('x-jiayou-stale')) return copy;
  } else if (url.endsWith('.json') && import.meta.env.VITE_KONAE_MEDIA_ROOT) {
    const copy = await bundledStrokeCopy(url);
    if (copy) return copy;
  }
  if (navigator.onLine === false) throw new Error('Sin conexión');
  if (!url.endsWith('.json')) {
    // A CacheFirst audio route would return the same stale response on every retry.
    const refresh = stale && !import.meta.env.VITE_KONAE_MEDIA_ROOT && navigator.serviceWorker?.controller;
    return fetchStudyMedia(refresh ? url + '?v=' + packOf(url)?.hash : url, 'low');
  }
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

// Cache.keys exposes request headers without opening the audio or stroke bodies.
// Only validated downloads carry this marker. Older copies still need a stale check.
const verified = 'x-jiayou-verified';

async function mediaInventory(name: string) {
  const cache = await caches.open(name);
  const files = new Map<string, boolean>();
  const keys = await cache.keys?.().catch(() => undefined);
  if (!keys) return { cache, files: undefined };
  for (const request of keys) {
    files.set(request.url, request.headers.has(verified));
  }
  return { cache, files };
}

async function parallel<T>(files: T[], limit: number, run: (file: T) => Promise<void>) {
  let next = 0;
  const worker = async () => {
    while (next < files.length) await run(files[next++]);
  };
  await Promise.all(Array.from({ length: Math.min(limit, files.length) }, worker));
}

async function unpack(response: Response) {
  if (!response.ok || !response.body) throw new Error('Paquete no disponible');
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip')), {
    headers: { 'Content-Type': 'application/json' },
  });
}

// For a few borrowed characters or an interrupted download, keep using individual files.
function strokeBundles(urls: string[]) {
  const counts = new Map<number, number>();
  const levelOf = (url: string) => Number(/\/packs\/hsk([456])\/strokes\//.exec(url)?.[1]);
  for (const url of urls) {
    const level = levelOf(url);
    if (level) counts.set(level, (counts.get(level) ?? 0) + 1);
  }
  const pending = new Map<number, Promise<Record<string, unknown> | undefined>>();
  return async (url: string) => {
    const level = levelOf(url);
    if (!isHskLevel(level) || (counts.get(level) ?? 0) < 64 || typeof DecompressionStream === 'undefined') return;
    if (!pending.has(level)) {
      const path = packMediaRoot(level) + 'strokes.json.gz?v=' + packEntry(level)?.hash;
      pending.set(level, fetch(path, { priority: 'low' }).then(unpack).then(r => r.json()).catch(() => undefined));
    }
    const group = await pending.get(level);
    const entry = group?.[url.slice(url.lastIndexOf('/') + 1)];
    if (entry) {
      try { return Response.json(parseCharacterJson(entry)); }
      catch { return; }
    }
  };
}

/** Save `urls` that are not cached yet, a few at a time. A missing stroke or clip does not stop the rest. */
const cacheUrls = async (urls: string[], onProgress?: PackProgress, target?: string) => {
  if (!('caches' in globalThis)) throw new Error('El navegador no permite guardar archivos sin conexión.');
  if (hasResources()) return saveMedia(urls, onProgress);
  if (hasBundledStrokes) {
    const strokes = urls.filter(url => url.includes('/strokes/'));
    if (strokes.length) {
      const audio = urls.filter(url => !url.includes('/strokes/'));
      await saveMedia(strokes, (done, total) => onProgress?.(Math.round(strokes.length * done / total), urls.length));
      if (audio.length) await cacheUrls(audio, done => onProgress?.(strokes.length + done, urls.length));
      return;
    }
  }
  const opened = new Map<string, ReturnType<typeof mediaInventory>>();
  const inventory = (url: string) => {
    const name = target ?? cacheNameFor(url);
    if (!opened.has(name)) opened.set(name, mediaInventory(name));
    return opened.get(name)!;
  };
  let done = 0;
  let failed = 0;
  onProgress?.(0, urls.length);
  const advance = () => {
    done++;
    if (done === urls.length || done % PARALLEL === 0) onProgress?.(done, urls.length);
  };

  const missing: string[] = [];
  const audio: string[] = [];
  const stale = new Set<string>();
  const bulk = import.meta.env.VITE_KONAE_MEDIA_ROOT && import.meta.env.VITE_PRIVATE_BETA !== '1';
  await parallel(urls, PARALLEL, async url => {
    const { cache, files } = await inventory(url);
    const saved = files ? files.get(new URL(url, location.href).href) : false;
    const hit = saved === false ? await cache.match(url) : undefined;
    if (saved || (hit && !hit.headers.has('x-jiayou-stale'))) return advance();
    if (hit) stale.add(url);
    if (bulk && isKonaeAudio(url)) audio.push(url);
    else missing.push(url);
  });

  const save = async (url: string, load: () => Response | Promise<Response>) => {
    const { cache } = await inventory(url);
    try {
      const response = await load();
      if (!isCacheableMedia(url, response) || response.headers.get('x-jiayou-stale')) throw new Error('Archivo no disponible');
      const href = new URL(url, location.href).href;
      await cache.put(new Request(href, { headers: { [verified]: '1' } }), response);
    } catch {
      try { if (!(await previousCopy(url, cache))) failed++; } catch { failed++; }
    }
    advance();
  };

  const batches: string[][] = [];
  for (let i = 0; i < audio.length; i += downloadBatchSize) batches.push(audio.slice(i, i + downloadBatchSize));
  const stopped = () => failed > 0 && navigator.onLine === false;
  const strokes = bulk ? strokeBundles(missing) : undefined;
  await Promise.all([
    parallel(batches, 2, async batch => {
      if (stopped()) return;
      const read = await readAudioBatch(batch).catch(error => () => { throw error; });
      await parallel(batch, 8, url => save(url, () => read(url)));
    }),
    parallel(missing, PARALLEL, async url => {
      if (stopped()) return;
      await save(url, async () => await strokes?.(url) ?? mediaFile(url, target, stale.has(url)));
    }),
  ]);
  if (failed) throw new Error(`No se pudieron guardar ${failed} archivos.`);
};

export const strokeUrlsFor = (level: HskLevel) =>
  charactersOfLevel(level).map(strokeUrl);

export async function forgetStrokePack(level: HskLevel) {
  if (hasResources() || hasBundledStrokes) {
    const saved = savedOfflineLists();
    const levels = hskLevelsOf(saved);
    await loadLevelWords(levels);
    const keep = wordsInLists(saved).flatMap(word => word.characters.map(strokeUrl));
    const names = await caches.keys();
    for (const other of vocabularyLevels) {
      if (levels.includes(other) || (other !== level && names.some(name => name.startsWith(strokePrefix(other))))) {
        keep.push(...strokeUrlsFor(other));
      }
    }
    await forgetMedia(strokeUrlsFor(level), keep);
  }
  await deleteCaches(name => name.startsWith(strokePrefix(level)));
}

export async function saveStrokePack(level: HskLevel, progress?: PackProgress) {
  const current = strokePackName(level);
  await cacheUrls(strokeUrlsFor(level), progress, current);
  if (hasResources() || hasBundledStrokes) await (await caches.open(current)).put('/__strokes/pinned', Response.json(level));
  await deleteCaches((name) => name.startsWith(strokePrefix(level)) && name !== current);
}

let citationKeys = new Map<string, string | null>();
let citedRevision = -1;
/** A character's own reading, used when a word's neutral tone has no clip (谢谢 → xie4). */
export const citationKey = (char: string) => {
  if (citedRevision !== characterStore.listRevision) {
    citedRevision = characterStore.listRevision;
    citationKeys = new Map(characterStore.state.characters.map(row => {
      const first = row.pinyin.split(/[\s,;/]+/).find(Boolean);
      return [row.character, first ? syllableKey(first) : null];
    }));
  }
  return citationKeys.get(char) ?? null;
};

const hasRecording = (key: string) => hasFile('audio/f/' + key + '.mp3') ?? bundledClips.has(key);

export const resolveKey = (key: string | null, hanzi?: string, exact = false): string | null => {
  if (!key) return null;
  if (hasRecording(key) || key === 'shei2') return key;
  if (!hanzi || exact) return null;
  // CNS only ships a closed set of neutrals. Use the character's citation
  // clip when the HSK neutral is missing (谢谢 → xie4, 朋友 → you3).
  const cited = citationKey(hanzi);
  if (cited && hasRecording(cited)) return cited;
  return null;
};

/**
 * Strokes and clips for the characters inside `words`, from whichever pack holds each one.
 * Only what these words use, not every file of every pack they touch.
 */
const wordMediaUrls = (words: readonly VocabularyEntry[], modes: readonly VoiceMode[]): string[] => {
  const urls = new Set<string>();
  const addReading = (requested: string | null, char?: string) => {
    const recording = modes.includes('handian') && handianClip(requested);
    if (recording) urls.add(recording);
    const key = resolveKey(requested, char);
    if (!key) return;
    const add = (speaker: Speaker) => urls.add(`${base()}audio/${clipVoice(speaker, key)}/${key}.mp3`);
    if (modes.includes('mainland') || (modes.includes('handian') && !recording)) add('c');
    if (modes.includes('taiwan')) {
      add('f');
      add('m');
    }
  };
  for (const word of words) {
    const parts = pinyinParts(word.pinyin);
    const aligned = parts.length === word.characters.length;
    if (modes.length) parts.forEach((part, index) => addReading(syllableKey(part.syllable), aligned ? word.characters[index] : undefined));
    word.characters.forEach(char => {
      const level = characterLevel(char);
      if (modes.length) addReading(citationKey(char));
      // Outside HSK: no pack and no clip, but the strokes can still be saved for offline use.
      if ((hasResources() || hasBundledStrokes || level !== BUNDLED_LEVEL) && hasStrokeData(char)) urls.add(strokeUrl(char));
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
  if (hit && !hit.headers.get('x-jiayou-stale')) {
    staleLists.delete(path);
    return hit.json();
  }
  let response: Response;
  try {
    if (import.meta.env.PROD && import.meta.env.VITE_KONAE_MEDIA_ROOT && import.meta.env.VITE_PRIVATE_BETA !== '1') {
      response = await unpack(await fetch(path.replace('.json?', '.json.gz?')));
    } else response = await fetch(path);
    if (!response.ok) throw new Error('Paquete no disponible');
  } catch {
    const old = await previousCopy(path, cache);
    if (!old && !hit) throw new Error(`No se pudo guardar HSK ${level}.`);
    staleLists.add(path);
    return (old ?? hit)!.json();
  }
  const body: unknown = await response.clone().json();
  if (cache) await cache.put(path, response);
  staleLists.delete(path);
  return body;
};

/** The level's word list, at a URL that changes with its pack so no HTTP cache hands back an old one. */
export const wordsPath = (level: HskLevel) => `${packMediaRoot(level)}words.json?v=${packEntry(level)?.hash ?? '0'}`;

/** HSK 1 ships with the app. Study and exploration share the other word packs. */
const wordsDownloadable = (level: HskLevel) => level !== BUNDLED_WORD_LEVEL && !!packEntry(level);

async function finishAll(tasks: Promise<void>[]) {
  const results = await Promise.allSettled(tasks);
  for (const result of results) if (result.status === 'rejected') throw result.reason;
}

const loadingWords = new Map<HskLevel, Promise<void>>();
async function readWords(level: HskLevel) {
  const published = hostedWords(level);
  if (published) setLevelWords(level, await published);
  else if (import.meta.env.VITE_KONAE_MEDIA_ROOT && import.meta.env.VITE_PRIVATE_BETA !== '1') throw new Error('No hay un diccionario disponible.');
  else installLevelWords(level, await readPackJson(wordsPath(level), level));
}

/**
 * Put the words of these levels on the device: from the cache, or downloaded the first time.
 * One level that fails does not stop the others; the first failure is thrown once all were tried.
 */
export const loadLevelWords = async (levels: readonly HskLevel[]) => {
  await openHostedDictionary(levels);
  await finishAll(levels.map(async level => {
    if (!wordsDownloadable(level) || (hasLevelWords(level) && !staleLists.has(wordsPath(level)))) return;
    const pending = loadingWords.get(level) ?? readWords(level).finally(() => loadingWords.delete(level));
    loadingWords.set(level, pending);
    await pending;
  }));
};

/** The words of these levels, and of the ones under them their sentences use. Without the latter the level goes on without sentences. */
const loadStudyWords = async (levels: readonly HskLevel[]) => {
  try { await loadLevelWords(levels); }
  finally { await loadLevelWords(levelsRead(levels)).catch(() => {}); }
};

export async function loadWordsById(ids: readonly string[]) {
  const missing = ids.filter(id => !findWord(id));
  if (!missing.length) return;
  const { wordLevels } = await import('../data/wordLevels');
  const levels = [...new Set(missing.map(id => wordLevels[id]).filter(isHskLevel))];
  await loadLevelWords(levels);
  if (usingHostedDictionary() && missing.some(id => !findWord(id))) {
    await loadLevelWords(vocabularyLevels.filter(level => !levels.includes(level)));
  }
}

/** The words of the lists being studied, at start-up. Must run before the first screen reads them. */
export const loadSelectedWords = async () => {
  const levels = vocabularyStore.studiedLevels();
  try {
    await loadStudyWords(levels);
  } finally {
    await loadWordsById(personalLists.lists().flatMap(list => list.wordIds));
  }
};

/** Deletes the caches whose names `drop` picks. A browser without Cache Storage has none. */
const deleteCaches = async (drop: (name: string) => boolean | Promise<boolean>) => {
  try {
    if (!('caches' in globalThis) || typeof caches.keys !== 'function') return;
    await Promise.all((await caches.keys()).map(async name => {
      if (await drop(name)) await caches.delete(name);
    }));
  } catch {
    // Old copies only take space; the next complete download tries again.
  }
};

/** Drop a pack's list and every stroke or clip saved from it, in every version. */
export const forgetPack = async (level: HskLevel) => {
  await deleteCaches((name) => name.startsWith(packCachePrefix(`hsk${level}`)));
};

/** Another offline selection may still need files that this download skipped. */
const dropOlderVersions = async (levels: readonly HskLevel[]) => {
  const packs = [...levels.map(packEntry), content.get('audio')].filter((pack): pack is PackEntry => !!pack);
  await deleteCaches(async name => {
    const pack = packs.find(item => name.startsWith(packCachePrefix(item.id)));
    if (!pack || name === packCacheName(pack)) return false;
    const paths = async (key: string) => (await (await caches.open(key)).keys()).map(file => file.url.split('?')[0]);
    const current = new Set(await paths(packCacheName(pack)));
    return (await paths(name)).every(path => current.has(path));
  });
};

const loadingPacks = new Map<HskLevel, Promise<void>>();

const installedPublished = new Set<HskLevel>();
async function installPack(level: HskLevel) {
  await openHostedDictionary([]);
  if (usingHostedDictionary()) {
    if (installedPublished.has(level) && characterStore.hasLevel(level)) return;
    const rows = await hostedCharacters(level);
    if (!rows?.length) throw new Error(`Faltan los caracteres de HSK ${level}.`);
    characterStore.installCharacters(rows, { published: true });
    installedPublished.add(level);
  } else if (import.meta.env.VITE_KONAE_MEDIA_ROOT && import.meta.env.VITE_PRIVATE_BETA !== '1') {
    throw new Error('No hay un diccionario disponible.');
  } else if (downloadable(level) && (!characterStore.hasLevel(level) || staleLists.has(packPath(level)))) {
    characterStore.installCharacters(parseCharacterList(await readPackJson(packPath(level), level), level));
  }
}

/** Open character lists for writing or for an explicit offline download. */
export const loadInstalledPacks = async (levels: readonly HskLevel[]) => {
  await finishAll(levels.map(level => {
    const pending = loadingPacks.get(level) ?? installPack(level).finally(() => loadingPacks.delete(level));
    loadingPacks.set(level, pending);
    return pending;
  }));
};

/**
 * Put the characters of `words` in memory so they can be written now. Levels the learner does not
 * study stay out of the saved list choice, and a pack that cannot arrive does not stop the rest.
 */
export const loadCharactersOf = async (words: readonly VocabularyEntry[]): Promise<void> => {
  await Promise.allSettled(packsForWords(words).map((level) => loadInstalledPacks([level])));
};

async function ensurePackFile(path: string, level: HskLevel) {
  const cache = await openCacheFor(path);
  if (!cache) throw new Error('No se puede guardar el nivel.');
  if (!await cache.match(path)) await readPackJson(path, level);
}

/**
 * Download what the words of `lists` need to work offline: the character packs, then their strokes and clips.
 * A level can also need characters from another level, such as HSK 2 characters in HSK 1 words.
 * Returns the packs now on the device.
 */
export const prepareListMedia = async (lists: readonly ListId[], onProgress?: PackProgress, modes = offlineVoices()): Promise<HskLevel[]> => {
  // Words first, since they decide which packs and media are needed. A list whose words fail keeps the rest going.
  const levels = hskLevelsOf(lists);
  const wordsFailed = await loadStudyWords(levels).then(() => undefined, (error: unknown) => error ?? new Error('Sin palabras'));
  const words = wordsInLists(lists);
  const needed = [...new Set([...levels, ...packsForWords(words)])];
  await loadInstalledPacks(needed);
  const installed = needed.filter((level) => characterStore.hasLevel(level));
  if (wordsFailed) throw wordsFailed;
  const required = [...levels, ...levelsRead(levels)].filter(wordsDownloadable);
  if (usingHostedDictionary() || import.meta.env.VITE_KONAE_MEDIA_ROOT) await ensureDictionarySaved(required, installed);
  else await finishAll([
    ...installed.filter(downloadable).map(level => ensurePackFile(packPath(level), level)),
    ...required.map(level => ensurePackFile(wordsPath(level), level)),
  ]);
  // Trazos writes every character of these levels, also the few no word of the plan uses.
  const strokes = levels.filter((level) => (hasResources() || hasBundledStrokes || level !== BUNDLED_LEVEL) && installed.includes(level)).flatMap(strokeUrlsFor);
  await cacheUrls([...new Set([...wordMediaUrls(words, modes), ...strokes])], onProgress);
  writeInstalledLevels([...(readInstalledLevels() ?? []), ...installed]);
  await dropOlderVersions(installed);
  return installed;
};

export function offlineSelection(): ListId[] {
  const saved = savedOfflineLists();
  return saved.length ? saved : [...vocabularyStore.state.selectedLists];
}

export async function ensureOfflineApp(strokes?: readonly HskLevel[]) {
  await Promise.all([strokes && ensureDictionarySaved([], strokes), import.meta.env.PROD && saveOfflineAssets(base())]);
}

let saving: Promise<HskLevel[]> | undefined;
const [downloadLists, setDownloadLists] = createSignal<ListId[]>([]);
const [downloadVoices, setDownloadVoices] = createSignal<VoiceMode[]>([]);
export { downloadLists, downloadVoices };

export function saveStudyMedia(wanted: readonly ListId[] = vocabularyStore.state.selectedLists, onProgress?: PackProgress, extras = savedExtraVoices()) {
  if (saving) return saving;
  const lists = knownLists(wanted);
  if (!lists.length) return Promise.resolve([]);
  const modes = offlineVoices(extras);
  setDownloadVoices(modes);
  setDownloadLists(lists);
  setDownloadState({ state: 'downloading', done: 0, total: 0 });
  saving = saveOffline(lists, modes, extras, onProgress).finally(() => { saving = undefined; });
  return saving;
}

async function saveOffline(lists: ListId[], modes: VoiceMode[], extras: VoiceMode[], onProgress?: PackProgress) {
  try {
    storage.write(KEYS.offlineLists, JSON.stringify(lists));
    storage.write(KEYS.offlineVoices, JSON.stringify(extras));
    await openHostedDictionary(hskLevelsOf(lists));
    await ensureOfflineApp();
    const installed = await prepareListMedia(lists, (done, total) => {
      setDownloadState({ state: 'downloading', done, total });
      onProgress?.(done, total);
    }, modes);
    setDownloadState(state => ({ ...state, state: 'ready' }));
    return installed;
  } catch {
    setDownloadState(state => ({ ...state, state: 'error' }));
    return [];
  }
}

export const addLevelToToday = (level: HskLevel) => {
  vocabularyStore.selectLists([...vocabularyStore.state.selectedLists, hskListId(level)]);
  return loadStudyWords([level]).catch(() => {});
};

/** Choosing words for Hoy leaves offline files on the device. */
export const applyListChoice = async (wanted: readonly ListId[]) => {
  if (wanted.length === 0) return;
  vocabularyStore.selectLists(wanted);
  if (readInstalledLevels() === null) writeInstalledLevels([BUNDLED_LEVEL]);
  const levels = hskLevelsOf(wanted);
  const selection = vocabularyStore.state.selectedLists.join();
  await loadSelectedWords();
  if (saving || vocabularyStore.state.selectedLists.join() !== selection) return;
  const saved = new Set(personalLists.lists().flatMap(list => list.wordIds));
  const retained = new Set([...levels, ...levelsRead(levels)]);
  for (const word of allWords()) if (word.level && saved.has(word.id)) retained.add(word.level);
  for (const level of vocabularyLevels) if (!retained.has(level)) removeLevelWords(level);
};
