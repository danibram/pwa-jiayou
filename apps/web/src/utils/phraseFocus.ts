import type { Phrase } from '@jiayou/content';
import { wordIdOf, wordItemId } from '@jiayou/learning/items';
import type { ItemId } from '@jiayou/learning/types';
import { phrasesOf, type PhrasePath } from '../data/phrases';
import { findWord } from '../data/vocabulary';
import type { LearningStore } from '../stores/learningStore';
import { vocabularyStore } from '../stores/vocabularyStore';

const wordOf = (itemId: ItemId) => findWord(wordIdOf(itemId) ?? '');

/** The sentences of the study plan. */
export const planPhrases = (): PhrasePath => phrasesOf(vocabularyStore.studiedLevels());

/**
 * The words of a sentence the learner has not met. Whoever starts at HSK 3 is taken to know HSK 1 and 2,
 * which the plan will never teach. Any other word counts as missing, whether the plan holds it or not.
 */
export const missingWords = (phrase: Phrase, store: LearningStore): string[] => {
  const lowest = Math.min(...vocabularyStore.studiedLevels());
  const assumed = (level: number | undefined) => Number.isFinite(lowest) && level !== undefined && level < lowest;
  return [...new Set(phrase.parts.flatMap(({ wordId }) => wordId ?? []))]
    .filter((id) => !store.met(wordItemId(id)) && !assumed(findWord(id)?.level));
};

/** The sentences these words completed: they use one of them and no word is left to meet. */
export const phrasesRead = (firstSeen: readonly ItemId[], store: LearningStore): Phrase[] => {
  const words = firstSeen.flatMap((itemId) => wordOf(itemId) ?? []);
  const ids = new Set(words.map((word) => word.id));
  const studied = vocabularyStore.studiedLevels();
  const others = [...new Set(words.flatMap((word) => word.level ?? []))].filter((level) => !studied.includes(level));
  const found = [studied, ...others.map((level) => [level])].flatMap((levels) => phrasesOf(levels).phrases)
    .filter((phrase) => phrase.parts.some(({ wordId }) => wordId && ids.has(wordId)) && missingWords(phrase, store).length === 0);
  return [...new Map(found.map((phrase) => [phrase.chinese, phrase])).values()];
};
