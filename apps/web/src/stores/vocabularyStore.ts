import { personalLists } from './personalLists';
import { createStore } from 'solid-js/store';
import { allWords, vocabularyLevels, BUNDLED_WORD_LEVEL, catalogWords, hasLevelWords, levelWords, type VocabularyEntry } from '../data/vocabulary';
import { DEFAULT_LIST, hskListId, hskLevelsOf, knownLists, listLabel, type ListId } from '../data/lists';
import type { HskLevel } from '../types';
import { studyList, studyLists, wordsInLists } from './studyLists';
import { dayNumber } from './characterStore';
import { isRecord } from '../utils/parse';
import { KEYS } from '../persistence/keys';
import { storage } from '../persistence/keyValue';

interface VocabularyStoreState {
  selectedLists: ListId[];
}

const loadSelection = (): ListId[] => {
  try {
    const saved: unknown = JSON.parse(storage.read(KEYS.studyLists) ?? 'null');
    const ids = isRecord(saved) && Array.isArray(saved.selectedLists) ? knownLists(saved.selectedLists.filter((id): id is string => typeof id === 'string')) : [];
    return ids.length > 0 ? ids : [DEFAULT_LIST];
  } catch {
    return [DEFAULT_LIST];
  }
};

const [store, setStore] = createStore<VocabularyStoreState>({
  selectedLists: loadSelection(),
});

export function planWords(lists: readonly ListId[]) {
  const words = wordsInLists(lists);
  const favorites = new Set(personalLists.favorites());
  if (!favorites.size) return words;
  for (const word of words) favorites.delete(word.id);
  return words.concat(allWords().filter(word => favorites.has(word.id)));
}

/** The selected words and their ids, rebuilt when the selection or the words on the device change. */
let selection: { key: string; favorites: string[]; every: VocabularyEntry[]; words: VocabularyEntry[]; byId: Map<string, VocabularyEntry> } | null = null;
const selectedWords = () => {
  const every = allWords();
  const key = store.selectedLists.join('|');
  const favorites = personalLists.favorites();
  if (!selection || selection.key !== key || selection.favorites !== favorites || selection.every !== every) {
    const words = planWords(store.selectedLists);
    selection = { key, favorites, every, words, byId: new Map(words.map((word) => [word.id, word])) };
  }
  return selection;
};

const save = () => {
  try {
    storage.write(KEYS.studyLists, JSON.stringify({ selectedLists: store.selectedLists }));
  } catch {
    // Selection still works in memory if storage is blocked.
  }
};

export const vocabularyStore = {
  get state() {
    return store;
  },

  listLabel(): string {
    const levels = listLabel(store.selectedLists);
    return personalLists.favorites().length ? levels + ' + Favoritas' : levels;
  },

  /** Personal lists store stable ids. A new dictionary can move a word to another level. */
  dictionaryLevels(): HskLevel[] {
    return personalLists.lists().some(list => list.wordIds.length) ? vocabularyLevels : hskLevelsOf(store.selectedLists);
  },

  isSelected(id: ListId): boolean {
    return store.selectedLists.includes(id);
  },

  selectLists(ids: readonly ListId[]) {
    const next = knownLists(ids);
    setStore('selectedLists', next.length > 0 ? next : [DEFAULT_LIST]);
    save();
  },

  /** Add or remove a list. The last one stays on. */
  toggleList(id: ListId) {
    if (!studyList(id)) return;
    const current = store.selectedLists;
    const has = current.includes(id);
    if (has && current.length === 1) return;
    this.selectLists(has ? current.filter((item) => item !== id) : [...current, id]);
  },

  getLists() {
    return studyLists();
  },

  /** The daily plan includes favourites even when their level is inactive. */
  getSelectedWords(): VocabularyEntry[] {
    return selectedWords().words;
  },

  /** The HSK levels among the checked lists. Characters shown beside words come from these. */
  studiedLevels(): HskLevel[] {
    return hskLevelsOf(store.selectedLists);
  },

  /**
   * HSK levels among the checked lists whose words are not on the device: the download failed, or
   * the pack was deleted. Their words are in no screen or session until it arrives.
   */
  missingLevels(): HskLevel[] {
    return hskLevelsOf(store.selectedLists).filter((level) => level !== BUNDLED_WORD_LEVEL && !hasLevelWords(level));
  },

  /** "HSK 2", "HSK 2 y 3": the levels `missingLevels` returns, or '' when none. */
  missingLabel(): string {
    const missing = this.missingLevels();
    return missing.length > 0 ? listLabel(missing.map(hskListId)) : '';
  },

  /** A word in the daily plan, by stable catalogue id. */
  findSelectedWord(id: string): VocabularyEntry | undefined {
    return selectedWords().byId.get(id);
  },

  /**
   * From the lists being studied, seeded by the date: a word being learned, so the tile is a nudge
   * to recall it, or one of the next new words when nothing is in progress yet. `status` comes from
   * the learning store; without it every word counts as new.
   */
  getDailyWord(status: (wordId: string) => 'new' | 'learning' | 'mastered' = () => 'new'): VocabularyEntry {
    const words = this.getSelectedWords();
    const learning = words.filter((word) => status(word.id) === 'learning');
    const fresh = words.filter((word) => status(word.id) === 'new').slice(0, 20);
    const list = learning.length > 0 ? learning : fresh.length > 0 ? fresh : words.length > 0 ? words : levelWords(1).length > 0 ? levelWords(1) : catalogWords();
    return list[dayNumber() % list.length];
  },

  reset() {
    setStore('selectedLists', [DEFAULT_LIST]);
    storage.remove(KEYS.studyLists);
  },
};
