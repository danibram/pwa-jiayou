import { itemKind } from '@jiayou/learning/items';
import { isRecalled, memoryStep, summarizeProgress, type ProgressSummary } from '@jiayou/learning/progress';
import type { ItemId } from '@jiayou/learning/types';
import type { LearningStore } from '../stores/learningStore';

export type { ProgressSummary } from '@jiayou/learning/progress';

/** `summarizeProgress` over these items as the learning store holds them. */
export const summarizeLearning = (itemIds: readonly ItemId[], store: LearningStore, now = store.now()): ProgressSummary =>
  summarizeProgress(
    itemIds.map((itemId) => ({ status: store.status(itemId), state: store.state(itemId), recalled: store.recalledItems().has(itemId) })),
    now,
    store.dayRule(),
  );

/** A word the learner has: recalled in Hoy or in any list, or above that in the plan. The map, the lists and the topics all count these. */
export const isWordRecalled = (itemId: ItemId, store: LearningStore): boolean =>
  isRecalled(memoryStep(store.status(itemId), store.state(itemId), store.recalledItems().has(itemId)));

/** Every word recalled so far. Read from the log, so words of a level that is not on the device count too. */
export const recalledWords = (store: LearningStore): ItemId[] =>
  [...new Set(store.events().map((event) => event.itemId))].filter((itemId) => itemKind(itemId) === 'word-meaning' && isWordRecalled(itemId, store));

/** The name of each step and what it means, from the highest, for one word and for several. */
export const STEP_LABEL = {
  mastered: { one: ['dominada', 'aguanta tres semanas'], many: ['dominadas', 'aguantan tres semanas'] },
  firm: { one: ['firme', 'aguanta una semana'], many: ['firmes', 'aguantan una semana'] },
  recalled: { one: ['recordada', 'acertada otro día sin pistas'], many: ['recordadas', 'acertadas otro día sin pistas'] },
} as const;

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/**
 * When the next reviews come, by the real date: "Más tarde hoy: 3 repasos", "Mañana: 18 repasos",
 * "El jueves: 4 repasos". Empty when nothing is scheduled.
 */
export const nextReviewsLabel = (summary: ProgressSummary, now = Date.now()): string => {
  const reviews = (n: number) => `${n} ${n === 1 ? 'repaso' : 'repasos'}`;
  if (summary.laterToday > 0) return `Más tarde hoy: ${reviews(summary.laterToday)}`;
  if (summary.tomorrow > 0) return `Mañana: ${reviews(summary.tomorrow)}`;
  if (!summary.nextDay) return '';
  // Noon of the day, so the weekday never slips across midnight.
  const date = new Date(`${summary.nextDay.day}T12:00:00`);
  const inAWeek = date.getTime() - now < 6 * 86_400_000;
  const when = inAWeek ? `El ${WEEKDAYS[date.getDay()]}` : `El ${date.getDate()}/${date.getMonth() + 1}`;
  return `${when}: ${reviews(summary.nextDay.count)}`;
};
