import { topicMembers, type Topic } from '@jiayou/content';
import { currentTopics, topicById } from './topics';
import { personalLists } from '../stores/personalLists';
import { characterLevel, charactersOfLevel } from './catalog';
import { allWords, vocabularyLevels, type VocabularyEntry } from './vocabulary';

export const levelGroups = [...vocabularyLevels.map(n => ({ id: 'level-' + n, title: 'HSK ' + n })), { id: 'level-0', title: 'Extra' }];

export function groupTitle(key: string) {
  const id = key.split('~')[0];
  return topicById(id)?.title ?? levelGroups.find(l => l.id === id)?.title ??
    personalLists.lists().find(l => l.id === id)?.title;
}

/** The words a public or personal list holds, in its order. A list with lists inside holds theirs too. */
const listWords = (id: string): string[] | undefined => {
  if (topicById(id)?.kind !== 'collection') return personalLists.lists().find(l => l.id === id)?.wordIds;
  const members = topicMembers(currentTopics(), id);
  return [...new Set([...members].flatMap(member => topicById(member)?.wordIds ?? []))];
};

/** Practice keys include the chosen HSK levels so a resumed session keeps its scope. */
export function groupFilter(key: string): (word: VocabularyEntry) => boolean {
  const [id, levels] = key.split('~');
  const scope = topicMembers(currentTopics(), id);
  const members = listWords(id);
  const ids = members && new Set(members);
  return word => {
    const level = word.level ?? 0;
    if (levels && !levels.includes(String(level))) return false;
    if (!id) return true;
    if (ids) return ids.has(word.id);
    if (id.startsWith('level-')) return id === 'level-' + level;
    return word.topicIds.some(t => scope.has(t));
  };
}

/** The closest visible list around this one. A hidden list never takes the ones inside it out of reach. */
export function visibleParent(list: Topic): Topic | undefined {
  let parent = list.parentId ? topicById(list.parentId) : undefined;
  while (parent?.listed === false) parent = parent.parentId ? topicById(parent.parentId) : undefined;
  return parent;
}

const visibleLists = () => currentTopics().filter(t => t.kind === 'collection' && t.listed !== false);
/** The public lists Temas shows: the ones no visible list contains. */
export const publicLists = () => visibleLists().filter(list => !visibleParent(list));
export const sublistsOf = (id: string) => visibleLists().filter(list => visibleParent(list)?.id === id);

/** The words of a group, in the list's own order when it has one. */
export function groupWords(key: string): VocabularyEntry[] {
  const words = allWords().filter(groupFilter(key));
  const order = new Map(listWords(key.split('~')[0])?.map((id, index) => [id, index]));
  return order.size ? words.sort((a, b) => order.get(a.id)! - order.get(b.id)!) : words;
}

/**
 * The characters of a group, each once, as its words first use them. An HSK level gives its own
 * characters instead, because its words also use the ones of the levels before. Characters outside
 * HSK, most of them in names, have no study item and stay apart.
 */
export function groupCharacters(key: string): { study: string[]; outsideHsk: string[] } {
  const level = /^level-([1-6])$/.exec(key)?.[1];
  if (level) return { study: charactersOfLevel(Number(level)), outsideHsk: [] };
  const all = [...new Set(groupWords(key).flatMap(word => word.characters))];
  return { study: all.filter(char => characterLevel(char)), outsideHsk: all.filter(char => !characterLevel(char)) };
}
