import { wordIdOf } from '@jiayou/learning/items';
import type { PlannedCard } from '@jiayou/learning/sessions';
import { findWord, type VocabularyEntry } from '../data/vocabulary';
import type { LearningStore } from '../stores/learningStore';

/** The cards of a round, seen as what they are for the learner. A word asked twice counts once. */
export interface StudyRound {
  due: number;
  fresh: number;
  /** Every word of the round, the new ones first. */
  words: readonly (VocabularyEntry & { isNew: boolean })[];
}

export const studyRound = (cards: readonly Pick<PlannedCard, 'itemId' | 'intent'>[], store: LearningStore): StudyRound => {
  const due = new Set(cards.filter((card) => card.intent === 'scheduled').map((card) => card.itemId));
  const words = [...new Set(cards.map((card) => card.itemId))].flatMap((itemId) => {
    const word = findWord(wordIdOf(itemId) ?? '');
    return word ? [{ ...word, isNew: !store.met(itemId) }] : [];
  });
  const fresh = words.filter((word) => word.isNew);
  return { due: due.size, fresh: fresh.length, words: [...fresh, ...words.filter((word) => !word.isNew)] };
};

export function remainingWords(left: number) {
  return left === 1 ? 'queda 1 palabra' : `quedan ${left} palabras`;
}

/**
 * "4 repasos y 5 nuevas", "5 palabras nuevas", or the size of a round that only practises. "12 de 40
 * repasos" when more wait than fit.
 */
export const roundLine = ({ due, fresh, words }: StudyRound, waiting = due): string => {
  const reviews = waiting > due ? `${due} de ${waiting} repasos` : `${due} ${due === 1 ? 'repaso' : 'repasos'}`;
  if (due && fresh) return `${reviews} y ${fresh} ${fresh === 1 ? 'nueva' : 'nuevas'}`;
  if (due) return reviews;
  if (fresh) return fresh === 1 ? '1 palabra nueva' : `${fresh} palabras nuevas`;
  return words.length === 1 ? '1 palabra' : `${words.length} palabras`;
};
