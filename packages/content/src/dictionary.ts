import type { Topic } from './topic.ts';
import type { ContentSnapshot } from './snapshot.ts';

export const dictionaryLists = ['characters', 'topics', 'extra', 'hsk1', 'hsk2', 'hsk3', 'hsk4', 'hsk5', 'hsk6'] as const;
export type DictionaryList = typeof dictionaryLists[number];
export type DictionaryManifest = Record<DictionaryList, { parts: number; count: number; active: number }>;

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
    characters: snapshot.characters,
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
  const manifest: DictionaryManifest = {
    characters: split('characters'), topics: split('topics'), extra: split('extra'),
    hsk1: split('hsk1'), hsk2: split('hsk2'), hsk3: split('hsk3'),
    hsk4: split('hsk4'), hsk5: split('hsk5'), hsk6: split('hsk6'),
  };
  return { manifest, parts };
}
