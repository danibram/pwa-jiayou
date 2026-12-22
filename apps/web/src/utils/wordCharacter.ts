import { extraWordsOnDevice } from '../data/vocabulary';
import { vocabularyStore } from '../stores/vocabularyStore';
import { leadSense } from '@jiayou/content';
import type { HSKCharacter } from '../types';
import { characterRecord, type KnownCharacter } from './characterSearch';
import { pinyinParts } from '@jiayou/chinese';

/** Use a studied word's syllable and meaning only when the dictionary has no entry. */
export const characterOrWordStub = (char: string, installed: readonly HSKCharacter[]): KnownCharacter | undefined => {
  const record = characterRecord(char, installed);
  if (record) return record;
  // Words of the checked lists, then topic-tagged Extra words, which Temas shows even with Extra off.
  const uses = (entry: { characters: string[] }) => entry.characters.includes(char);
  const word = vocabularyStore.getSelectedWords().find(uses) ?? extraWordsOnDevice().find((entry) => entry.topicIds.length > 0 && uses(entry));
  if (!word) return undefined;
  const index = word.characters.indexOf(char);
  return {
    character: char,
    traditional: [...word.traditional][index] ?? char,
    pinyin: pinyinParts(word.pinyin)[index]?.syllable ?? '',
    definition: '',
    radical: '',
    stroke_count: 0,
    general_standard: 0,
    frequency_rank: 0,
    gloss: `en ${word.simplified}: ${leadSense(word.senses)}`,
  };
};
