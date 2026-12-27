import { topicMembers } from '@jiayou/content';
import { createSignal } from 'solid-js';
import type { HSKCharacter, HskLevel, Topic } from '@jiayou/content';
import { characterLevel } from './catalog';

export type { Topic, TopicKind } from '@jiayou/content';

import { snapshot } from 'virtual:jiayou-seed';
export const topics: Topic[] = snapshot.topics;

const [currentTopics, setTopics] = createSignal<Topic[]>(import.meta.env.VITE_KONAE_MEDIA_ROOT && import.meta.env.VITE_PRIVATE_BETA !== '1' ? [] : topics);
export { currentTopics, setTopics };

/** Topic names (Temas) this character appears in, sorted for display. */
export const topicTitlesForCharacter = (character: string): string[] => {
  const titles = currentTopics().filter((topic) => topic.characters.includes(character)).map((topic) => topic.title);
  return [...new Set(titles)].sort((a, b) => a.localeCompare(b, 'es'));
};

export const topicById = (id: string): Topic | undefined => currentTopics().find((topic) => topic.id === id);

/** Theme and its subtopics, so filtering "Comida y bebida" includes Alimentos, Bebidas… */
export const topicScope = (topicId: string): string[] => [...topicMembers(currentTopics(), topicId)];

export const listedThemes = (): Topic[] =>
  currentTopics().filter((topic) => topic.kind === 'theme' && topic.listed !== false);

export const subtopicsOf = (themeId: string): Topic[] =>
  currentTopics().filter((topic) => topic.kind === 'subtopic' && topic.parentId === themeId);

/** Characters the topic lists that are not on this device, and the levels they belong to. */
export const topicGap = (id: string, installed: HSKCharacter[]): { missing: number; levels: HskLevel[] } => {
  const topic = topicById(id);
  if (!topic) return { missing: 0, levels: [] };
  const have = new Set(installed.map((char) => char.character));
  const levels = new Set<HskLevel>();
  let missing = 0;
  const glyphs = topic.kind === 'theme'
    ? [...new Set(topicScope(id).flatMap((scopeId) => topicById(scopeId)?.characters ?? []))]
    : topic.characters;
  for (const char of glyphs) {
    if (have.has(char)) continue;
    missing += 1;
    const level = characterLevel(char);
    if (level) levels.add(level);
  }
  return { missing, levels: [...levels].sort((a, b) => a - b) };
};
