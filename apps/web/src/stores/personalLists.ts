import { createSignal } from 'solid-js';
import { profile, storage, type KeyValueStore } from '../persistence/keyValue';
import { KEYS } from '../persistence/keys';

export interface PersonalList {
  id: string;
  title: string;
  wordIds: string[];
}

export const FAVORITES = 'my-favorites';
const initial = (): PersonalList[] => [{ id: FAVORITES, title: 'Favoritas', wordIds: [] }];

/** Checks lists that come from storage or from a backup file. */
export function parsePersonalLists(data: unknown): PersonalList[] {
  if (!Array.isArray(data) || data[0]?.id !== FAVORITES ||
      !data.every(row => typeof row?.id === 'string' && /^my-[a-z0-9-]+$/.test(row.id) &&
        typeof row.title === 'string' && row.title.trim() && Array.isArray(row.wordIds) &&
        row.wordIds.every((id: unknown) => typeof id === 'string'))) throw new Error('No se pudieron leer tus listas.');
  return data.map(({ id, title, wordIds }) => ({ id, title, wordIds }));
}

export function readPersonalLists(repo: KeyValueStore): PersonalList[] {
  const raw = repo.read(KEYS.personalLists);
  return raw ? parsePersonalLists(JSON.parse(raw)) : initial();
}

export function createPersonalLists(repo: KeyValueStore) {
  const [lists, setLists] = createSignal(initial());
  const reload = () => {
    try { setLists(readPersonalLists(repo)); } catch { /* Keep the last readable copy. */ }
  };
  reload();
  function save(wordId: string, selected: ReadonlySet<string>, additions: PersonalList[]) {
    const current = readPersonalLists(repo);
    const names = new Set(current.map(l => l.title.toLowerCase()));
    for (const list of additions) {
      const name = list.title.trim().toLowerCase();
      if (!name || names.has(name)) throw new Error('Elige otro nombre para la lista.');
      names.add(name);
    }
    const next = [...current, ...additions].map(list => {
      const ids = new Set(list.wordIds);
      if (selected.has(list.id)) ids.add(wordId);
      else ids.delete(wordId);
      return { ...list, wordIds: [...ids] };
    });
    repo.write(KEYS.personalLists, JSON.stringify(next));
    setLists(next);
  }
  /** Brings the lists of a backup. Merging adds lists and words and removes none. */
  function restore(incoming: readonly PersonalList[], replace: boolean) {
    const next = replace ? [...incoming] : readPersonalLists(repo);
    if (!replace) for (const list of incoming) {
      const at = next.findIndex(own => own.id === list.id || own.title.trim().toLowerCase() === list.title.trim().toLowerCase());
      if (at < 0) next.push(list);
      else next[at] = { ...next[at], wordIds: [...new Set([...next[at].wordIds, ...list.wordIds])] };
    }
    repo.write(KEYS.personalLists, JSON.stringify(next));
    setLists(next);
  }
  return { lists, reload, save, restore, favorites: () => lists()[0].wordIds };
}

export const personalLists = createPersonalLists(storage);
if (typeof window !== 'undefined') window.addEventListener('storage', event => {
  if (event.key === profile.key(KEYS.personalLists) || event.key === null) personalLists.reload();
});
