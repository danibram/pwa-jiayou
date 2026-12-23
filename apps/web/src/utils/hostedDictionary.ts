import { batch } from 'solid-js';
import {
  currentDictionary, konaeRuntime, parseDictionaryRelease, parseVocabularyList, readDictionaryList,
  upgradeDictionaryTopics, validateSnapshot, type DictionaryList, type DictionaryRelease,
} from '@jiayou/content';
import { BUNDLED_LEVEL } from '../data/catalog';
import { setContentVersion } from '../data/contentVersion';
import { levelsRead } from '../data/phrases';
import { setTopics } from '../data/topics';
import { installExtraWords, setLevelWords, parseExtraWords } from '../data/vocabulary';
import { characterStore } from '../stores/characterStore';
import { vocabularyStore } from '../stores/vocabularyStore';
import type { HSKCharacter, HskLevel } from '../types';
import { setCharacterSearch } from './characterSearch';

const headPath = '/__dictionary-cache/current';
const prefix = (release: DictionaryRelease) => `/__dictionary-cache/${encodeURIComponent(release.revision)}/`;
let store: Cache | undefined;
let savedVersion = 0;
let active: { release: DictionaryRelease; characters: HSKCharacter[] } | undefined;

const isActiveWord = (row: unknown) =>
  !(row && typeof row === 'object' && 'retired' in row && row.retired === true);

function reader(release: DictionaryRelease, localOnly = false) {
  let saved = !!store;
  const rows = async (list: DictionaryList) => {
    const path = prefix(release) + list;
    const hit = await store?.match(path).catch(() => undefined);
    const cached: unknown = await hit?.json().catch(() => undefined);
    const expected = list === 'topics' ? release.manifest.topics.active : release.manifest[list].count;
    if (Array.isArray(cached) && cached.length === expected) return cached;
    if (localOnly) throw new Error('Falta una lista en la caché.');
    const data = await readDictionaryList(release, list);
    await store?.put(path, Response.json(data)).catch(() => { saved = false; });
    return data;
  };
  const words = async (level: HskLevel) => {
    const visible = (await rows(`hsk${level}`)).filter(isActiveWord);
    return visible.length ? parseVocabularyList(visible, level) : [];
  };
  return { rows, words, saved: () => saved };
}

export const hostedWords = (level: HskLevel) => active && reader(active.release).words(level);
export const hostedCharacters = (level: HskLevel) => active?.characters.filter((row) => row.hsk_level === level);

async function load(release: DictionaryRelease, levels: readonly HskLevel[], localOnly = false) {
  const source = reader(release, localOnly);
  const selected = [...new Set([BUNDLED_LEVEL, ...levels])];
  const [characters, topics, extra, words] = await Promise.all([
    source.rows('characters'), source.rows('topics'), source.rows('extra'),
    Promise.all(selected.map(async (level) => {
      try {
        return await source.words(level);
      } catch (error) {
        if (!localOnly || level === BUNDLED_LEVEL) throw error;
      }
    })),
  ]);
  upgradeDictionaryTopics(topics, release.version);
  const globals = { schemaVersion: 1, characters, topics, vocabulary: [] };
  validateSnapshot(globals, undefined, [], { partialVocabulary: true });
  const extraWords = parseExtraWords(extra.filter(isActiveWord));
  const manifest = release.manifest;
  const previous = active?.release;
  // A background update only prepares the next launch. Keep the current study session on one revision.
  if (!previous) batch(() => {
    const published = setCharacterSearch(globals.characters);
    active = { release, characters: published };
    setTopics(globals.topics);
    characterStore.installCharacters(published.filter((row) => row.hsk_level === BUNDLED_LEVEL), { published: true });
    words.forEach((entries, i) => { if (entries) setLevelWords(selected[i], entries); });
    installExtraWords(extraWords, {
      1: manifest.hsk1.active, 2: manifest.hsk2.active, 3: manifest.hsk3.active,
      4: manifest.hsk4.active, 5: manifest.hsk5.active, 6: manifest.hsk6.active,
    });
    setContentVersion(release);
  });
  if (localOnly) {
    savedVersion = release.version;
    return true;
  }
  if (!store || !source.saved()) return false;
  await store.put(headPath, Response.json({ ...release, manifest: JSON.stringify(manifest) }));
  savedVersion = release.version;
  for (const request of await store.keys()) {
    const path = new URL(request.url).pathname;
    if (path !== headPath && !path.startsWith(prefix(release)) && !(previous && path.startsWith(prefix(previous)))) {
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
export const waitForHostedDictionary = () => initial;

/** The levels of the plan and the ones their sentences read, so an update works offline from its first launch. */
const levelsToSave = () => [...vocabularyStore.dictionaryLevels(), ...levelsRead(vocabularyStore.studiedLevels())];

export async function ensureDictionarySaved() {
  await initial;
  if (!konaeRuntime() && !import.meta.env.VITE_KONAE_MEDIA_ROOT) return;
  if (savedVersion) return;
  const release = active?.release ?? await currentDictionary();
  if (!release || !await load(release, levelsToSave())) {
    throw new Error('No se pudo guardar el diccionario.');
  }
}

export async function newerHostedDictionary() {
  if (!konaeRuntime()) return false;
  await initial;
  if (active && savedVersion > active.release.version) return true;
  const current = await currentDictionary().catch(() => undefined);
  if (!current || current.version <= (active?.release.version ?? 0)) return false;
  return load(current, levelsToSave()).catch(() => false);
}
