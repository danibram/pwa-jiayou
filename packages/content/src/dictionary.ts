import type { Topic } from './topic.ts';
import type { DictionaryCharacter, HSKCharacter, HskLevel } from './contracts.ts';
import { validateSnapshot, type ContentSnapshot } from './snapshot.ts';

export const characterLists = ['char1', 'char2', 'char3', 'char4', 'char5', 'char6'] as const;
export const wordLists = ['extra', 'hsk1', 'hsk2', 'hsk3', 'hsk4', 'hsk5', 'hsk6'] as const;
const sharedLists = ['topics', ...wordLists] as const;
export const dictionaryLists = ['charIndex', ...characterLists, ...sharedLists] as const;
export const legacyLists = ['characters', ...sharedLists] as const;
export type DictionaryList = typeof dictionaryLists[number] | 'characters';
type Counts = { hash?: string; resources?: string; parts: number; count: number; active: number };
type IndexMetadata = { charIndex: Counts & { common?: Counts; cards?: 1; relational?: 1 } };
export type DictionaryManifest = Record<typeof sharedLists[number], Counts> &
  Partial<Record<DictionaryList, Counts> & IndexMetadata>;

// Split releases reserve the old characters list for entries outside HSK.
export function dictionaryCounts(manifest: DictionaryManifest, list: DictionaryList) {
  return list === 'characters' && manifest.charIndex ? manifest.charIndex.common : manifest[list];
}

const hasHskLevel = (row: DictionaryCharacter): row is HSKCharacter => row.hsk_level !== undefined;

export const isCardList = (list: DictionaryList) => list === 'characters' || characterLists.some(key => key === list);

export const characterList = (level: HskLevel) => `char${level}` as const;

// Repeated strings take no space in the index. The editor keeps the original character order here.
export const characterKey = (row: HSKCharacter) => [
  row.character, row.traditional === row.character ? '' : row.traditional, row.pinyin, row.hsk_level,
  row.radical, row.definition, row.gloss ?? '', row.stroke_count,
] as const;

export function parseCharacterIndex(rows: readonly unknown[], topics: Topic[] = []): HSKCharacter[] {
  const characters = rows.map(row => {
    if (!Array.isArray(row) || row.length !== 8 || typeof row[1] !== 'string' || typeof row[6] !== 'string') {
      throw new Error('Índice de caracteres inválido.');
    }
    const [character, traditional, pinyin, hsk_level, radical, definition, gloss, stroke_count] = row;
    return { character, traditional: traditional || character, pinyin, hsk_level, radical, definition,
      gloss: gloss || undefined, stroke_count, general_standard: 0, frequency_rank: 0 };
  });
  const snapshot: unknown = { schemaVersion: 1, characters, topics, vocabulary: [] };
  validateSnapshot(snapshot, undefined, [], { partialVocabulary: true });
  if (!snapshot.characters.every(hasHskLevel)) throw new Error('Índice de caracteres sin nivel.');
  return snapshot.characters;
}

export function orderedCharacters(index: HSKCharacter[], levels: HSKCharacter[][]): HSKCharacter[] {
  const full = new Map(levels.flat().map(row => [row.character, row]));
  if (full.size !== index.length) throw new Error('Las fichas y el índice tienen tamaños diferentes.');
  return index.map(hint => {
    const row = full.get(hint.character);
    if (!row || JSON.stringify(characterKey(hint)) !== JSON.stringify(characterKey(row))) {
      throw new Error('La ficha no coincide con el índice de ' + hint.character);
    }
    return row;
  });
}

export function parseCharacterLevel(rows: unknown[], level: HskLevel): HSKCharacter[] {
  const snapshot: unknown = { schemaVersion: 1, characters: rows, topics: [], vocabulary: [] };
  validateSnapshot(snapshot);
  if (!snapshot.characters.every((row): row is HSKCharacter => row.hsk_level === level)) throw new Error('Nivel de caracteres incorrecto.');
  return snapshot.characters;
}

export function parseCommonCharacters(rows: readonly unknown[]): DictionaryCharacter[] {
  const snapshot: unknown = { schemaVersion: 1, characters: rows, topics: [], vocabulary: [] };
  validateSnapshot(snapshot);
  if (snapshot.characters.some(hasHskLevel)) throw new Error('La lista de caracteres fuera de HSK contiene un nivel.');
  return snapshot.characters;
}

export interface DictionaryRelease {
  revision: string;
  version: number;
  date: string;
  notes: string;
  manifest: DictionaryManifest;
}

export interface DictionaryPart {
  list: DictionaryList;
  position: number;
  payload: string;
}

const encoder = new TextEncoder();
const partBytes = 46_000;
const listBytes = 1_800_000;

type ListContinuation = { continuationOf: string; wordIds: string[] };
const encodedSize = (row: string) => encoder.encode(JSON.stringify(row)).length;

// Konae counts JSON rows in each part. Keep the title and visibility on the first row only.
function topicRows(topics: Topic[]): (Topic | ListContinuation)[] {
  const rows: (Topic | ListContinuation)[] = [];
  for (const topic of topics) {
    if (topic.kind !== 'collection' || !topic.wordIds?.length) {
      rows.push(topic);
      continue;
    }
    const append = (row: Topic | ListContinuation, ids: string[]) => {
      if (ids.length > 1 && encodedSize(JSON.stringify(row)) + 2 > partBytes) {
        const half = Math.floor(ids.length / 2);
        const first = ids.slice(0, half);
        const rest = ids.slice(half);
        append({ ...row, wordIds: first }, first);
        append({ continuationOf: topic.id, wordIds: rest }, rest);
      } else rows.push(row);
    };
    append(topic, topic.wordIds);
  }
  return rows;
}

export function dictionaryParts(snapshot: ContentSnapshot) {
  const groups = {
    charIndex: snapshot.characters.filter(hasHskLevel).map(characterKey),
    characters: snapshot.characters.filter(char => char.hsk_level === undefined),
    char1: snapshot.characters.filter(char => char.hsk_level === 1),
    char2: snapshot.characters.filter(char => char.hsk_level === 2),
    char3: snapshot.characters.filter(char => char.hsk_level === 3),
    char4: snapshot.characters.filter(char => char.hsk_level === 4),
    char5: snapshot.characters.filter(char => char.hsk_level === 5),
    char6: snapshot.characters.filter(char => char.hsk_level === 6),
    topics: topicRows(snapshot.topics),
    extra: snapshot.vocabulary.filter((word) => word.level === undefined),
    hsk1: snapshot.vocabulary.filter((word) => word.level === 1),
    hsk2: snapshot.vocabulary.filter((word) => word.level === 2),
    hsk3: snapshot.vocabulary.filter((word) => word.level === 3),
    hsk4: snapshot.vocabulary.filter((word) => word.level === 4),
    hsk5: snapshot.vocabulary.filter((word) => word.level === 5),
    hsk6: snapshot.vocabulary.filter((word) => word.level === 6),
  } satisfies Record<DictionaryList, readonly unknown[]>;
  const parts: DictionaryPart[] = [];
  const split = (list: DictionaryList) => {
    let rows: string[] = [];
    let bytes = 2;
    let total = 0;
    let position = 0;
    const flush = () => {
      parts.push({ list, position, payload: `[${rows.join(',')}]` });
      total += bytes;
      position++;
      rows = [];
      bytes = 2;
    };
    for (const row of groups[list]) {
      const json = JSON.stringify(row);
      const size = encodedSize(json);
      if (size + 2 > partBytes) throw new Error(`Hay una entrada demasiado larga en ${list}.`);
      if (bytes + size > partBytes) flush();
      rows.push(json);
      bytes += size;
    }
    flush();
    if (total > listBytes || position > 64) throw new Error(`La lista ${list} supera el tamaño permitido.`);
    const entries = groups[list];
    const active = entries.filter(row => !('continuationOf' in row) && !('retired' in row && row.retired === true)).length;
    return { parts: position, count: entries.length, active };
  };
  const manifest = Object.fromEntries(dictionaryLists.map(list => [list, split(list)])) as Record<typeof dictionaryLists[number], Counts> & IndexMetadata;
  if (groups.characters.length) manifest.charIndex.common = split('characters');
  return { manifest, parts };
}

export async function sha256(bytes: Uint8Array<ArrayBuffer>) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
}

export const contentHash = (value: unknown) => sha256(encoder.encode(JSON.stringify(value)));

export async function publicationParts(snapshot: ContentSnapshot, resources?: string) {
  const output = dictionaryParts(snapshot);
  await Promise.all(dictionaryLists.map(async list => {
    const rows = list === 'topics' ? snapshot.topics :
      output.parts.filter(part => part.list === list).flatMap(part => JSON.parse(part.payload));
    output.manifest[list].hash = await contentHash(rows);
  }));
  const common = output.manifest.charIndex.common;
  if (common) common.hash = await contentHash(snapshot.characters.filter(char => char.hsk_level === undefined));
  if (resources) output.manifest.charIndex.resources = resources;
  return output;
}
