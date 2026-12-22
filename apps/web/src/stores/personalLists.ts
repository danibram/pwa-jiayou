import { createSignal } from 'solid-js';
import { storage, type KeyValueStore } from '../persistence/keyValue';
import { KEYS } from '../persistence/keys';

export interface PersonalList {
  id: string;
  title: string;
  wordIds: string[];
}

export const FAVORITES = 'my-favorites';
const initial = (): PersonalList[] => [{ id: FAVORITES, title: 'Favoritas', wordIds: [] }];

function read(repo: KeyValueStore): PersonalList[] {
  const raw = repo.read(KEYS.personalLists);
  if (!raw) return initial();
  const data = JSON.parse(raw);
  if (!Array.isArray(data) || data[0]?.id !== FAVORITES ||
      !data.every(row => typeof row?.id === 'string' && /^my-[a-z0-9-]+$/.test(row.id) &&
        typeof row.title === 'string' && row.title.trim() && Array.isArray(row.wordIds) &&
        row.wordIds.every((id: unknown) => typeof id === 'string'))) throw new Error('No se pudieron leer tus listas.');
  return data;
}

export function createPersonalLists(repo: KeyValueStore) {
  const [lists, setLists] = createSignal(initial());
  const reload = () => {
    try { setLists(read(repo)); } catch { /* Keep the last readable copy. */ }
  };
  reload();
  function save(wordId: string, selected: ReadonlySet<string>, additions: PersonalList[]) {
    const current = read(repo);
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
  return { lists, reload, save, favorites: () => lists()[0].wordIds };
}

export const personalLists = createPersonalLists(storage);
if (typeof window !== 'undefined') window.addEventListener('storage', event => {
  if (event.key === KEYS.personalLists || event.key === null) personalLists.reload();
});
