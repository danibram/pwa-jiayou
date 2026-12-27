import { installCharacterRows } from '../data/common';
import { activateResources, hasBundledStrokes, prepareResources, refreshBundledStrokes, resource, referenceData } from './resourceFiles';
import { pinyinParts, syllableKey } from '@jiayou/chinese';
import { offlineVoices } from './voicePreferences';
import { characterStore } from '../stores/characterStore';
import { BUNDLED_LEVEL, charactersOfLevel, installCharacterLevels } from '../data/catalog';
import { legacyVocabulary } from '../data/legacyVocabulary';
import { installStarterWords, starterIds } from './wordOrder';
import { batch } from 'solid-js';
import {
  characterList, characterLists, orderedCharacters, contentHash, currentDictionary, dictionaryCounts, parseCommonCharacters, isHskLevel, konaeRuntime, parseCharacterIndex, parseCharacterLevel,
  parseDictionaryRelease, parseVocabularyList, readDictionaryList,
  upgradeDictionaryTopics, validateSnapshot, type DictionaryList, type DictionaryRelease, type ResourceIndex, type Topic,
} from '@jiayou/content';
import { hskLevelsOf } from '../data/lists';
import { savedOfflineLists } from '../persistence/offlineLists';
import { setContentVersion } from '../data/contentVersion';
import { levelsRead } from '../data/phrases';
import { setTopics } from '../data/topics';
import { installExtraWords, setLevelWords, parseExtraWords } from '../data/vocabulary';
import { vocabularyStore } from '../stores/vocabularyStore';
import type { HSKCharacter, HskLevel } from '../types';
import { searchRow, setPublishedCharacters } from './publishedCharacters';

const headPath = '/__dictionary-cache/current';
const prefix = (release: DictionaryRelease) => `/__dictionary-cache/${encodeURIComponent(release.revision)}/`;
let store: Cache | undefined;
let savedVersion = 0;
interface ActiveDictionary {
  release: DictionaryRelease;
  topics: Topic[];
  index?: Promise<HSKCharacter[]>;
  levels: Map<HskLevel, Promise<HSKCharacter[]>>;
}
let active: ActiveDictionary | undefined;

const isActiveWord = (row: unknown) =>
  !(row && typeof row === 'object' && 'retired' in row && row.retired === true);

function listPath(release: DictionaryRelease, list: DictionaryList) {
  const hash = dictionaryCounts(release.manifest, list)?.hash;
  return hash ? '/__dictionary-cache/sha256/' + hash : prefix(release) + list;
}

function reader(release: DictionaryRelease, localOnly = false) {
  let saved = !!store;
  const parsed = async <T>(list: DictionaryList, parse: (data: unknown[]) => T) => {
    const hash = dictionaryCounts(release.manifest, list)?.hash;
    const path = listPath(release, list);
    const hit = await store?.match(path).catch(() => undefined);
    const cached: unknown = await hit?.json().catch(() => undefined);
    const counts = dictionaryCounts(release.manifest, list);
    if (!counts) throw new Error('La publicación no contiene la lista solicitada.');
    const expected = list === 'topics' ? counts.active : counts.count;
    if (Array.isArray(cached) && cached.length === expected && (!hash || await contentHash(cached) === hash)) {
      try { return parse(cached); }
      catch (error) { if (localOnly) throw error; }
    }
    if (localOnly) throw new Error('Falta una lista en la caché.');
    const data = await readDictionaryList(release, list);
    const result = parse(data);
    await store?.put(path, Response.json(data)).catch(() => { saved = false; });
    return result;
  };
  const rows = (list: DictionaryList) => parsed(list, data => data);
  const words = async (level: HskLevel) => {
    const visible = (await rows(`hsk${level}`)).filter(isActiveWord);
    return visible.length ? parseVocabularyList(visible, level) : [];
  };
  const levelCharacters = (level: HskLevel) => parsed(characterList(level), data => parseCharacterLevel(data, level));
  return { parsed, rows, words, levelCharacters, saved: () => saved };
}

export const usingHostedDictionary = () => !!active;
export const hostedWords = (level: HskLevel) => active && reader(active.release).words(level);
type Reader = ReturnType<typeof reader>;

async function readIndex(source: Reader, release: DictionaryRelease, topics: Topic[]) {
  if (release.manifest.charIndex) return source.parsed('charIndex', data => parseCharacterIndex(data, release.manifest.charIndex?.common ? [] : topics));
  const characters = await source.rows('characters');
  const data: unknown = { schemaVersion: 1, characters, topics, vocabulary: [] };
  validateSnapshot(data, undefined, [], { partialVocabulary: true });
  if (!data.characters.every((row): row is HSKCharacter => isHskLevel(row.hsk_level))) throw new Error('Falta el nivel de un carácter HSK.');
  return data.characters;
}

function indexFor(dictionary: ActiveDictionary) {
  return dictionary.index ??= readIndex(reader(dictionary.release), dictionary.release, dictionary.topics)
    .then(rows => {
      if (active === dictionary) setPublishedCharacters(rows);
      return rows;
    }).catch(error => {
      dictionary.index = undefined;
      throw error;
    });
}

export async function ensureCharacterIndex() {
  await initial;
  if (active) await indexFor(active);
}

export function hostedCharacters(level: HskLevel) {
  const dictionary = active;
  if (!dictionary) return;
  const existing = dictionary.levels.get(level);
  if (existing) return existing;
  const { release } = dictionary;
  const request = release.manifest.charIndex
    ? reader(release).levelCharacters(level)
    : indexFor(dictionary).then(rows => rows.filter(row => row.hsk_level === level));
  const pending = request.then(rows => rows.map(searchRow)).catch(error => {
    dictionary.levels.delete(level);
    throw error;
  });
  dictionary.levels.set(level, pending);
  return pending;
}

async function saveCharacters(source: Reader, release: DictionaryRelease, topics: Topic[], levels: readonly HskLevel[]) {
  await readIndex(source, release, topics);
  if (release.manifest.charIndex) {
    await Promise.all(levels.map(source.levelCharacters));
  }
}

// Keep explicit offline choices across revisions, including characters borrowed by another level.
const offlineKey = (release: DictionaryRelease) => prefix(release) + 'offline-levels';
async function offlineLevels(release: DictionaryRelease): Promise<HskLevel[]> {
  const hit = await store?.match(offlineKey(release)).catch(() => undefined);
  const levels: unknown = await hit?.json().catch(() => undefined);
  return Array.isArray(levels) ? levels.filter(isHskLevel) : [];
}

async function load(release: DictionaryRelease, levels: readonly HskLevel[], localOnly = false) {
  const source = reader(release, localOnly);
  const previous = active?.release;
  const selected = [...new Set([BUNDLED_LEVEL, ...levels])];
  const cachedCharacters: HskLevel[] = [];
  if (previous && store && release.manifest.charIndex?.hash) {
    for (const level of [1, 2, 3, 4, 5, 6] as const) {
      if (!selected.includes(level) && await store.match(listPath(previous, `hsk${level}`))) selected.push(level);
      if (!release.manifest.charIndex?.cards && previous.manifest.charIndex && await store.match(listPath(previous, characterList(level)))) cachedCharacters.push(level);
    }
  }
  const [topics, extra, words] = await Promise.all([
    source.rows('topics'), source.rows('extra'),
    Promise.all(selected.map(async (level) => {
      try {
        return await source.words(level);
      } catch (error) {
        if (!localOnly || level === BUNDLED_LEVEL) throw error;
      }
    })),
  ]);
  upgradeDictionaryTopics(topics, release.version);
  const globals: unknown = { schemaVersion: 1, characters: [], topics, vocabulary: [] };
  validateSnapshot(globals, undefined, [], { partialVocabulary: true, partialCharacters: true });
  const extraWords = parseExtraWords(extra.filter(isActiveWord));
  const manifest = release.manifest;
  // A background update only prepares the next launch. Keep the current study session on one revision.
  const offline = savedOfflineLists();
  const requested = new Set([...hskLevelsOf(offline), ...await offlineLevels(previous ?? release)]);
  const digest = manifest.charIndex?.resources;
  const [hints, common, cards] = await Promise.all([
    digest || manifest.charIndex?.common || manifest.charIndex?.cards ? readIndex(source, release, globals.topics) : undefined,
    manifest.charIndex?.common ? source.parsed('characters', parseCommonCharacters) : undefined,
    manifest.charIndex?.cards
      ? Promise.all(characterLists.map((_, i) => source.levelCharacters((i + 1) as HskLevel)))
      : undefined,
  ]);
  const index = hints && cards ? orderedCharacters(hints, cards) : hints;
  if (index && common) {
    validateSnapshot({ ...globals, characters: [...index, ...common] }, undefined, [], { partialVocabulary: true });
  }
  const publicApp = !!import.meta.env.VITE_KONAE_MEDIA_ROOT && import.meta.env.VITE_PRIVATE_BETA !== '1';
  let first: HSKCharacter[] | undefined;
  if (cards) {
    first = cards[0];
  } else if (digest || publicApp) {
    if (!manifest.charIndex) {
      first = (await readIndex(source, release, globals.topics)).filter(row => row.hsk_level === 1);
    } else if (localOnly && !digest) {
      first = await source.levelCharacters(1).catch(() => index?.filter(row => row.hsk_level === 1));
    } else {
      first = await source.levelCharacters(1);
    }
  }
  const directory = digest ? await resource<ResourceIndex>(digest, localOnly, !!previous) : undefined;
  const available = new Set(directory?.groups.flatMap(group => group.keys));
  const required = new Set<string>();
  if (previous && directory && index && (offline.length || requested.size)) {
    const byChar = new Map(index.map(row => [row.character, row]));
    const voices = offlineVoices();
    const readings = new Set<string>();
    const addReading = (reading: string) => {
      for (const part of pinyinParts(reading)) {
        const key = syllableKey(part.syllable);
        if (key) readings.add(key);
      }
    };
    const chosen = new Set(hskLevelsOf(offline));
    const names = await globalThis.caches?.keys?.() ?? [];
    const fullLevels = new Set([...requested].filter(level =>
      chosen.has(level) || names.some(name => name.startsWith('jiayou-strokes-hsk' + level + '-'))));
    for (const row of index) if (fullLevels.has(row.hsk_level)) required.add('strokes/' + row.character + '.json');
    const entries = words.flatMap((rows,i) => chosen.has(selected[i]) ? rows ?? [] : []);
    for (const word of [...entries, ...(offline.includes('extra') ? extraWords : [])]) {
      addReading(word.pinyin);
      for (const char of word.characters) {
        const row = byChar.get(char);
        if (row) { requested.add(row.hsk_level); addReading(row.pinyin); }
        required.add('strokes/' + char + '.json');
      }
    }
    for (const key of readings) {
      const file = (voice: string) => 'audio/' + voice + '/' + key + '.mp3';
      const handian = voices.includes('handian') && available.has(file('h'));
      if (handian) required.add(file('h'));
      if (voices.includes('mainland') || (voices.includes('handian') && !handian)) {
        required.add(available.has(file('c')) ? file('c') : file('f'));
      }
      if (voices.includes('taiwan')) {
        if (key === 'shei2') required.add(file('c'));
        else { required.add(file('m')); required.add(file('f')); }
      }
    }
  }
  if (previous && (offline.length || requested.size)) {
    if (!cards) {
      if (index) await Promise.all([...requested].filter(level => level !== 1).map(source.levelCharacters));
      else await saveCharacters(source, release, globals.topics, [...requested]);
    }
    await store?.put(offlineKey(release), Response.json([...requested]));
  }
  for (const level of cachedCharacters) {
    if ((!first || level !== 1) && !requested.has(level)) await source.levelCharacters(level);
  }
  if (directory && index?.some(row => !available.has('strokes/' + row.character + '.json'))) throw new Error('Faltan trazos del diccionario.');
  const resources = directory && await prepareResources(directory, [...required].filter(key => available.has(key)), localOnly, !!previous);
  if (!previous) batch(() => {
    active = { release, topics: globals.topics, levels: new Map() };
    if (resources && index && first) {
      activateResources(resources);
    }
    installStarterWords(manifest.charIndex?.relational
      ? starterIds(words[0] ?? [])
      : referenceData('vocabulary/starter', legacyVocabulary).words);
    if (index) {
      installCharacterRows(cards ? index : undefined, common ?? []);
      installCharacterLevels(index, common ?? []);
      cards?.forEach((rows, i) => active!.levels.set((i + 1) as HskLevel, Promise.resolve(rows.map(searchRow))));
      active.index = Promise.resolve(index);
      setPublishedCharacters(index);
    }
    if (first?.length) characterStore.installCharacters(first.map(searchRow), { published: true });
    setTopics(globals.topics);
    words.forEach((entries, i) => { if (entries) setLevelWords(selected[i], entries); });
    installExtraWords(extraWords, {
      1: manifest.hsk1.active, 2: manifest.hsk2.active, 3: manifest.hsk3.active,
      4: manifest.hsk4.active, 5: manifest.hsk5.active, 6: manifest.hsk6.active,
    }, !!manifest.charIndex?.relational);
    setContentVersion(release);
  });
  if (localOnly) {
    savedVersion = release.version;
    return true;
  }
  if (!store || !source.saved()) return false;
  if (digest && !previous) {
    const directory = await resource<ResourceIndex>(digest, true, true);
    await prepareResources(directory, [], true, true);
  }
  const commit = async () => {
    const head = await store!.match(headPath);
    if (head && (await head.json().catch(() => undefined))?.version > release.version) return false;
    await store!.put(headPath, Response.json({ ...release, manifest: JSON.stringify(manifest) }));
    return true;
  };
  const committed = navigator.locks ? await navigator.locks.request('jiayou-dictionary', commit) : await commit();
  if (!committed) return false;
  savedVersion = release.version;
  for (const request of await store.keys()) {
    const path = new URL(request.url).pathname;
    if (!path.startsWith('/__dictionary-cache/sha256/') && path !== headPath && !path.startsWith(prefix(release)) && !(previous && path.startsWith(prefix(previous)))) {
      await store.delete(request);
    }
  }
  return true;
}

async function open(levels: readonly HskLevel[]) {
  if (!konaeRuntime() && !import.meta.env.VITE_KONAE_MEDIA_ROOT) return;
  store = await globalThis.caches?.open('jiayou-dictionary').catch(() => undefined);
  const saved = await store?.match(headPath).catch(() => undefined);
  if (saved) {
    const previous = await saved.json().then(parseDictionaryRelease).catch(() => undefined);
    if (previous) await load(previous, levels, true).catch(() => {});
    if (active) return;
  }
  const current = await currentDictionary();
  if (current) await load(current, levels);
}

let initial: Promise<void> | undefined;
export const openHostedDictionary = (levels: readonly HskLevel[]) =>
  initial ??= open(levels).catch(() => {});

/** The levels of the plan and the ones their sentences read, so an update works offline from its first launch. */
const levelsToSave = () => {
  const offline = hskLevelsOf(savedOfflineLists());
  return [...vocabularyStore.dictionaryLevels(), ...levelsRead(vocabularyStore.studiedLevels()), ...offline, ...levelsRead(offline)];
};

export async function ensureDictionarySaved(levels: readonly HskLevel[] = [], characters: readonly HskLevel[] = []) {
  await initial;
  if (!konaeRuntime() && !import.meta.env.VITE_KONAE_MEDIA_ROOT) return;
  if (!savedVersion) {
    const release = active?.release ?? await currentDictionary();
    if (!release || !await load(release, [...levelsToSave(), ...levels])) {
      throw new Error('No se pudo guardar el diccionario.');
    }
  }
  if (!active) throw new Error('No hay un diccionario disponible.');
  const source = reader(active.release);
  await Promise.all(levels.map(level => source.rows(`hsk${level}`)));
  await saveCharacters(source, active.release, active.topics, characters);
  if (!source.saved()) throw new Error('No se pudo guardar el nivel.');
  const kept = [...new Set([...await offlineLevels(active.release), ...characters])];
  await store?.put(offlineKey(active.release), Response.json(kept));
}

export const dictionaryPrepared = () => !!active && savedVersion > active.release.version;
let checking: Promise<boolean> | undefined;
export function newerHostedDictionary() {
  return checking ??= checkRelease().finally(() => { checking = undefined; });
}

async function refreshSavedStrokes(release: DictionaryRelease) {
  const offline = savedOfflineLists();
  const levels = hskLevelsOf(offline);
  const names = await globalThis.caches?.keys?.() ?? [];
  const wanted = new Set<string>();
  for (const level of [1, 2, 3, 4, 5, 6] as const) {
    if (levels.includes(level) || names.some(name => name.startsWith('jiayou-strokes-hsk' + level + '-'))) {
      for (const char of charactersOfLevel(level)) wanted.add(char);
    }
  }
  const saved = reader(release, true);
  for (const level of levels) {
    const words = await saved.words(level).catch(() => []);
    for (const word of words) for (const char of word.characters) wanted.add(char);
  }
  if (offline.includes('extra')) {
    const extra = await saved.rows('extra').catch(() => []);
    for (const word of parseExtraWords(extra.filter(isActiveWord))) for (const char of word.characters) wanted.add(char);
  }
  await refreshBundledStrokes(wanted);
}

async function checkRelease() {
  if (!initial || !konaeRuntime()) return false;
  await initial;
  if (active && hasBundledStrokes && !active.release.manifest.charIndex?.resources) {
    await refreshSavedStrokes(active.release).catch(() => {});
  }
  const current = await currentDictionary().catch(() => undefined);
  if (!current || (dictionaryPrepared() && current.version <= savedVersion)) return dictionaryPrepared();
  const migrated = active && current.revision === active.release.revision && !active.release.manifest.charIndex && current.manifest.charIndex;
  if (!migrated && current.version <= (active?.release.version ?? 0)) return false;
  return load(current, levelsToSave()).catch(() => false);
}
