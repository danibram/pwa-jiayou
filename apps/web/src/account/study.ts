import { isRecord } from '../utils/parse';
import { knownLists } from '../data/lists';
import { KEYS } from '../persistence/keys';
import type { KeyValueStore } from '../persistence/keyValue';
import { LEARNING_SETTINGS_KEY, parseStudySettings, type StudySettings } from '../persistence/learningSettings';
import { FAVORITES, readPersonalLists, type PersonalList } from '../stores/personalLists';
import { batches, type Actions } from './actions';

interface StudyData {
  lists: PersonalList[];
  levels?: string[];
  settings?: StudySettings;
}

interface Entry {
  section: string;
  item: string;
  value: string | null;
}

function readStudy(repo: KeyValueStore): StudyData {
  const selection = JSON.parse(repo.read(KEYS.studyLists) ?? 'null')?.selectedLists;
  const levels = Array.isArray(selection) ? knownLists(selection) : [];
  const settings = repo.read(LEARNING_SETTINGS_KEY);
  return {
    lists: readPersonalLists(repo),
    levels: levels.length ? levels : undefined,
    settings: settings ? parseStudySettings(JSON.parse(settings)) : undefined,
  };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function writeStudy(repo: KeyValueStore, before: StudyData, next: StudyData) {
  if (!same(before.lists, next.lists)) repo.write(KEYS.personalLists, JSON.stringify(next.lists));
  if (next.levels && !same(before.levels, next.levels)) {
    repo.write(KEYS.studyLists, JSON.stringify({ selectedLists: next.levels }));
  }
  if (next.settings && !same(before.settings, next.settings)) {
    repo.write(LEARNING_SETTINGS_KEY, JSON.stringify({ version: 1, ...next.settings }));
  }
}

// A missing word is a removal only if this device had already seen it in the account.
function changes(base: StudyData, local: StudyData): Entry[] {
  const entries: Entry[] = [];
  for (const list of local.lists) {
    const prior = base.lists.find(row => row.id === list.id);
    if (prior?.title !== list.title) entries.push({ section: list.id, item: '', value: list.title });
    const removed = new Set(prior?.wordIds);
    for (const item of list.wordIds) {
      if (!removed.delete(item)) entries.push({ section: list.id, item, value: '1' });
    }
    for (const item of removed) entries.push({ section: list.id, item, value: null });
  }
  for (const item of ['levels', 'settings'] as const) {
    if (local[item] && !same(base[item], local[item])) {
      entries.push({ section: 'plan', item, value: JSON.stringify(local[item]) });
    }
  }
  return entries;
}

function apply(data: StudyData, entries: Entry[]): StudyData {
  const result = { ...data };
  const lists = new Map(data.lists.map(list => [list.id, { title: list.title, words: new Set(list.wordIds) }]));
  for (const { section, item, value } of entries) {
    if (section === 'plan') {
      const parsed = JSON.parse(value ?? 'null');
      if (item === 'levels' && Array.isArray(parsed) && knownLists(parsed).length) result.levels = knownLists(parsed);
      else if (item === 'settings' && isRecord(parsed)) {
        result.settings = parseStudySettings({ ...parsed, version: 1 });
      } else throw Error('Los niveles o ajustes no son válidos.');
      continue;
    }
    if (!/^my-[a-z0-9-]+$/.test(section) || typeof item !== 'string') throw Error('Lista inválida.');
    const list = lists.get(section) ?? { title: '', words: new Set<string>() };
    if (!item && typeof value === 'string' && value.trim()) list.title = value;
    else if (item && value === '1') list.words.add(item);
    else if (item && value === null) list.words.delete(item);
    else throw Error('Palabra de lista inválida.');
    lists.set(section, list);
  }
  result.lists = [...lists].map(([id, list]) => {
    if (!list.title) throw Error('Falta el nombre de una lista.');
    return { id, title: list.title, wordIds: [...list.words] };
  });
  return result;
}

const empty = (): StudyData => ({ lists: [{ id: FAVORITES, title: 'Favoritas', wordIds: [] }] });

function merge(base: StudyData, local: StudyData, remote: StudyData, first: boolean) {
  const edits = changes(base, local).filter(({ section, item }) =>
    !first || section !== 'plan' || !remote[item as 'levels' | 'settings']);
  const merged = apply(remote, edits);
  const names = new Set<string>();
  for (const list of merged.lists) {
    const name = list.title;
    let suffix = 2;
    while (names.has(list.title.toLowerCase())) list.title = `${name} ${suffix++}`;
    names.add(list.title.toLowerCase());
  }
  return merged;
}

export function mergeGuestStudy(guest: KeyValueStore, account: KeyValueStore) {
  const current = readStudy(account);
  writeStudy(account, current, merge(empty(), readStudy(guest), current, true));
}

interface StudyCheckpoint {
  account: string;
  cursor: number;
  data: StudyData;
  pending?: Entry[];
}

function checkpoint(saved: string | null, account: string): StudyCheckpoint {
  const base = saved ? JSON.parse(saved) : { account, cursor: 0, data: empty() };
  if (base.account !== account) throw Error('Las listas pertenecen a otra cuenta.');
  return base;
}

export function checkStudyOwner(repo: KeyValueStore, account: string) {
  checkpoint(repo.read(KEYS.studySync), account);
}

export async function syncStudy(actions: Actions, account: string, repo: KeyValueStore, refresh: () => void) {
  const saved = repo.read(KEYS.studySync);
  const base = checkpoint(saved, account);
  let after = base.cursor;
  const incoming: Entry[] = [];
  for (;;) {
    const rows = await actions.call('study.read', { account, after });
    if (!Array.isArray(rows)) throw Error('No se pudieron leer tus listas.');
    for (const row of rows) {
      if (!Number.isSafeInteger(row?.position) || row.position <= after) throw Error('Versión de lista inválida.');
      after = row.position;
      incoming.push(row);
    }
    if (rows.length < 250) break;
  }
  const remote = apply(base.data, incoming);
  const local = readStudy(repo);
  // A lost response can leave the last batch on the server. Replay it before newer local edits.
  const pending = base.pending ?? [];
  const next = merge(apply(base.data, pending), local, apply(remote, pending), !saved);
  const outgoing = changes(remote, next);
  if (!incoming.length && !outgoing.length && !base.pending) return;
  if (repo.read(KEYS.studySync) !== saved) throw Error('Otra pestaña ha actualizado tus listas.');
  if (!same(local, next)) {
    writeStudy(repo, local, next);
    refresh();
  }
  if (outgoing.length) {
    const sending = JSON.stringify({ account, cursor: after, data: remote, pending: outgoing });
    repo.write(KEYS.studySync, sending);
    for (const payload of batches(outgoing)) await actions.call('study.save', { account, payload });
    if (repo.read(KEYS.studySync) !== sending) throw Error('Otra pestaña ha actualizado tus listas.');
  }
  repo.write(KEYS.studySync, JSON.stringify({ account, cursor: after, data: next }));
}
