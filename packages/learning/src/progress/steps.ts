import { compareReplayOrder, effectiveItemEvents, isFirm, liveEvents } from '../scheduler/index.ts';
import type { ItemId, LearningEvent, LocalDay, SchedulerState } from '../types.ts';
import { itemKind } from '../items.ts';
import { recalledItems } from './recall.ts';
import { itemStatus, type ItemStatus } from './status.ts';

/**
 * How well a word holds, from least to most. `recalled` has at least one first recall on a later day,
 * unaided (`recalledItems`); `firm` and `mastered` hold for 7 and 21 days. A weak word is never firm.
 */
export const MEMORY_STEPS = ['new', 'learning', 'recalled', 'firm', 'mastered'] as const;
export type MemoryStep = (typeof MEMORY_STEPS)[number];

export const memoryStep = (status: ItemStatus, state: SchedulerState | null | undefined, recalled: boolean): MemoryStep => {
  if (status === 'mastered') return status;
  // A word practised only in lists has no reviews, so its status stays `new` even when it is recalled.
  if (status === 'new') return recalled ? 'recalled' : 'new';
  if (status === 'review' && state && isFirm(state)) return 'firm';
  return recalled ? 'recalled' : 'learning';
};

/** Whether the learner has the word: on `recalled` or above. */
export const isRecalled = (step: MemoryStep): boolean => MEMORY_STEPS.indexOf(step) >= MEMORY_STEPS.indexOf('recalled');

export interface StepUp {
  itemId: ItemId;
  to: Extract<MemoryStep, 'recalled' | 'firm' | 'mastered'>;
}

type Rebuild = (events: readonly LearningEvent[], itemId: ItemId) => SchedulerState;

/** The step of each word a session touched, right before its first matching event and right after the last. */
const stepsAround = (events: readonly LearningEvent[], isOwn: (event: LearningEvent) => boolean, today: LocalDay, rebuild: Rebuild) => {
  const live = liveEvents(events);
  return [...new Set(live.filter(isOwn).map((event) => event.itemId))].map((itemId) => {
    const own = live.filter((event) => event.itemId === itemId).sort(compareReplayOrder);
    const step = (log: readonly LearningEvent[]): MemoryStep => {
      const state = rebuild(log, itemId);
      return memoryStep(itemStatus(itemId, state, effectiveItemEvents(log, itemId), today), state, recalledItems(log).has(itemId));
    };
    const mine = own.filter(isOwn);
    return { itemId, before: step(own.slice(0, own.indexOf(mine[0]))), to: step(own.slice(0, own.indexOf(mine[mine.length - 1]) + 1)) };
  });
};

/** The words one session recalled for the first time, in Hoy or in a list. */
export const newlyRecalled = (events: readonly LearningEvent[], sessionId: string, today: LocalDay, rebuild: Rebuild): ItemId[] =>
  stepsAround(events, (event) => event.sessionId === sessionId && itemKind(event.itemId) === 'word-meaning', today, rebuild)
    .filter(({ before, to }) => !isRecalled(before) && isRecalled(to)).map(({ itemId }) => itemId);

/**
 * The words one session moved up a step: the step right after its last review of the word against the
 * step right before its first. Reviews other sessions wrote later do not count for this one. Read from
 * the log because a session may resume after a reload. `rebuild` gives an item's state from its events.
 */
export const stepsUp = (events: readonly LearningEvent[], sessionId: string, today: LocalDay, rebuild: Rebuild): StepUp[] =>
  stepsAround(events, (event) => event.sessionId === sessionId && event.type === 'scheduled-review', today, rebuild)
    .flatMap(({ itemId, before, to }) =>
      to === 'new' || to === 'learning' || MEMORY_STEPS.indexOf(to) <= MEMORY_STEPS.indexOf(before) ? [] : [{ itemId, to }]);
