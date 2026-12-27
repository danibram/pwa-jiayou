import { topicMembers, type HskLevel, type Topic } from '@jiayou/content';
import { currentTopics, listedThemes, subtopicsOf, topicById } from './topics';
import { personalLists } from '../stores/personalLists';
import { HSK_CHARACTERS, OTHER_CHARACTERS, WEAK_CHARACTERS, type ExplorerPane } from '../screen';
import { foldSpanish } from '../utils/searchRank';
import { catalogLevels, inCharacterCatalog, otherCharacters, charactersOfLevel } from './catalog';
import { hasStrokeData } from '../utils/resourceFiles';
import { waters } from './waters';
import { allWords, type VocabularyEntry } from './vocabulary';

/** A list, topic or level the learner can open. */
export interface Group { id: string; title: string; glyph?: string }

export const levelGroups: Group[] = [
  ...waters.map(({ level, glyph }) => ({ id: 'level-' + level, title: 'HSK ' + level, glyph })),
  { id: 'level-0', title: 'Extra', glyph: '外' },
];

/** The HSK level a practice key stands for, whole. Undefined for Extra, topics and lists. */
export const levelOfGroup = (key: string): HskLevel | undefined => {
  const level = /^level-([1-6])$/.exec(key)?.[1];
  return level ? Number(level) as HskLevel : undefined;
};

export function groupTitle(key: string) {
  const id = key.split('~')[0];
  if (id === HSK_CHARACTERS) return 'Todos los HSK';
  if (id === OTHER_CHARACTERS) return 'Fuera de HSK';
  if (id === WEAK_CHARACTERS) return 'Te cuestan';
  return topicById(id)?.title ?? levelGroups.find(l => l.id === id)?.title ??
    personalLists.lists().find(l => l.id === id)?.title;
}

/** The title with the levels the key is filtered by: "Comida y bebida · HSK 2, 3". */
export function groupLabel(key: string): string {
  const levels = Array.from(key.split('~')[1] ?? '', Number);
  const hsk = levels.filter(Boolean);
  return [groupTitle(key), [hsk.length ? 'HSK ' + hsk.join(', ') : '', levels.includes(0) ? 'Extra' : ''].filter(Boolean).join(', ')].filter(Boolean).join(' · ');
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

/** The groups right inside this one: the subtopics of a theme or the lists of a list. */
export const childGroups = (id: string): Group[] => {
  const kind = topicById(id)?.kind;
  if (kind === 'theme') return subtopicsOf(id);
  return kind === 'collection' ? sublistsOf(id) : [];
};

/** The group this one is inside of, skipping hidden lists. */
export const parentOf = (id: string): Topic | undefined => {
  const topic = topicById(id);
  if (topic?.kind === 'collection') return visibleParent(topic);
  return topic?.parentId ? topicById(topic.parentId) : undefined;
};

/** The titles above a group, outermost first: "Comida y bebida". Empty for one that nothing contains. */
export function groupPath(id: string): string {
  const parent = parentOf(id);
  return parent ? [groupPath(parent.id), parent.title].filter(Boolean).join(' · ') : '';
}

/** A list teaches its words in the order it was written. Topics and levels are ordered by level and frequency. */
export const isList = (id: string): boolean => !id.startsWith('level-') && (topicById(id)?.kind ?? 'collection') === 'collection';

/** The part of the Temas index that lists a group. */
export const paneOf = (id: string): ExplorerPane => {
  if (levelOfGroup(id)) return 'hsk';
  return id === 'level-0' || isList(id) ? 'listas' : 'temas';
};

/** Every group the index can open whose title has words that start like the ones typed, best match first. */
export function searchGroups(query: string): Group[] {
  const typed = foldSpanish(query).split(/[^a-zñ0-9]+/).filter(Boolean);
  if (!typed.length) return [];
  const inside = (group: Group): Group[] => [group, ...childGroups(group.id).flatMap(inside)];
  const groups = [...levelGroups, ...listedThemes(), ...personalLists.lists(), ...publicLists()].flatMap(inside);
  const words = (group: Group) => foldSpanish(group.title).split(/[^a-zñ0-9]+/).filter(Boolean);
  return groups
    .filter((group) => { const title = words(group); return typed.every((part) => title.some((word) => word.startsWith(part))); })
    .sort((a, b) => Number(words(b)[0]?.startsWith(typed[0])) - Number(words(a)[0]?.startsWith(typed[0])));
}

/** The words of a group, in the list's own order when it has one. */
export function groupWords(key: string): VocabularyEntry[] {
  const words = allWords().filter(groupFilter(key));
  const order = new Map(listWords(key.split('~')[0])?.map((id, index) => [id, index]));
  return order.size ? words.sort((a, b) => order.get(a.id)! - order.get(b.id)!) : words;
}

/**
 * The characters of a group, each once, as its words first use them. An HSK level gives its own
 * characters instead, because its words also use the ones of the levels before.
 */
export function groupCharacters(key: string): { study: string[]; unavailable: string[] } {
  const level = levelOfGroup(key);
  if (key === HSK_CHARACTERS) return { study: catalogLevels.flatMap(row => charactersOfLevel(row.level)), unavailable: [] };
  const all = level ? charactersOfLevel(level) : key === OTHER_CHARACTERS
    ? [...otherCharacters()] : [...new Set(groupWords(key).flatMap(word => word.characters))];
  const study: string[] = [];
  const unavailable: string[] = [];
  for (const char of all) (inCharacterCatalog(char) && hasStrokeData(char) ? study : unavailable).push(char);
  return { study, unavailable };
}
