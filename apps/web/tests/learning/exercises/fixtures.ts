import { cardsFor, rawWords } from '../../fixtures/seed';
import { parseCharacterList } from '../../../src/stores/characterStore';
import { seededRandom, type ExerciseContext, type PlannedCardInput, type WordEntry } from '@jiayou/learning/exercises';
import type { CardIntent, CardReason, ItemId, Skill, SkillEvidence } from '@jiayou/learning/types';

/** Every catalog word, as the published rows carry them. */
export const vocabulary: WordEntry[] = rawWords;
const byId = new Map(vocabulary.map((word) => [word.id, word]));
export const word = (id: string): WordEntry => {
  const found = byId.get(id);
  if (!found) throw new Error(`No word ${id}`);
  return found;
};

export const hsk1Characters = parseCharacterList(cardsFor(1), 1);

export const wordItem = (entry: WordEntry): ItemId => `word-meaning:${entry.id}`;

export const card = (itemId: ItemId, intent: CardIntent, reason: CardReason = 'seen'): PlannedCardInput => ({ itemId, intent, reason });

export const context = (overrides: Partial<ExerciseContext> = {}, seed = 1): ExerciseContext => ({
  vocabulary,
  speechAvailable: true,
  recentEvidence: [],
  random: seededRandom(seed),
  ...overrides,
});

let next = 0;
/**
 * Autonomous correct observations, one per skill in turn. Each one climbs a rung of the practice
 * ladder, so the default three put the word on typed answers.
 */
export const settled = (skills: readonly Skill[] = ['meaning', 'production', 'listening']): SkillEvidence[] =>
  skills.map((skill, index) => ({
    id: `evidence-${next++}`,
    skill,
    recordedAt: 1_000 + index,
    evaluation: { outcome: 'correct' },
    assisted: false,
    confusions: [],
    mistakes: null,
  }));

export const SEEDS = Array.from({ length: 40 }, (_, index) => index + 1);

/** One observation at `recordedAt`, for ladder histories. */
export const observation = (
  recordedAt: number,
  outcome: 'correct' | 'incorrect' | 'unanswered' = 'correct',
  options: { skill?: Skill; assisted?: boolean } = {},
): SkillEvidence => ({
  id: `evidence-${next++}`,
  skill: options.skill ?? 'meaning',
  recordedAt,
  evaluation: { outcome },
  assisted: options.assisted ?? false,
  confusions: [],
  mistakes: null,
});
