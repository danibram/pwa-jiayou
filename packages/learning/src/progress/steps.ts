import { compareReplayOrder, effectiveItemEvents, isFirm, liveEvents } from '../scheduler/index.ts';
import type { ItemId, LearningEvent, LocalDay, SchedulerState } from '../types.ts';
import { firstRecalls } from './recall.ts';
import { itemStatus, type ItemStatus } from './status.ts';

/**
 * How well a word holds, from least to most. `recalled` has at least one first recall on a later day,
 * unaided (`firstRecalls`); `firm` and `mastered` hold for 7 and 21 days. A weak word is never firm.
 */
export const MEMORY_STEPS = ['new', 'learning', 'recalled', 'firm', 'mastered'] as const;
export type MemoryStep = (typeof MEMORY_STEPS)[number];

export const memoryStep = (status: ItemStatus, state: SchedulerState | null | undefined, recalled: boolean): MemoryStep => {
  if (status === 'new' || status === 'mastered') return status;
  if (status === 'review' && state && isFirm(state)) return 'firm';
  return recalled ? 'recalled' : 'learning';
};

/** Words with at least one unaided first recall on a day after they were taught. */
export const recalledItems = (events: readonly LearningEvent[]): Set<ItemId> =>
  new Set(firstRecalls(events).flatMap((row) => (row.recalled ? [row.itemId] : [])));

export interface StepUp {
  itemId: ItemId;
  to: Extract<MemoryStep, 'recalled' | 'firm' | 'mastered'>;
}

/**
 * The words one session moved up a step: the step right after its last review of the word against the
 * step right before its first. Reviews other sessions wrote later do not count for this one. Read from
 * the log because a session may resume after a reload. `rebuild` gives an item's state from its events.
 */
export const stepsUp = (
  events: readonly LearningEvent[],
  sessionId: string,
  today: LocalDay,
  rebuild: (events: readonly LearningEvent[], itemId: ItemId) => SchedulerState,
): StepUp[] => {
  const live = liveEvents(events);
  const isOwnReview = (event: LearningEvent) => event.sessionId === sessionId && event.type === 'scheduled-review';
  const reviewed = new Set(live.filter(isOwnReview).map((event) => event.itemId));
  return [...reviewed].flatMap((itemId) => {
    const own = live.filter((event) => event.itemId === itemId).sort(compareReplayOrder);
    const step = (log: readonly LearningEvent[]): MemoryStep => {
      const state = rebuild(log, itemId);
      return memoryStep(itemStatus(itemId, state, effectiveItemEvents(log, itemId), today), state, recalledItems(log).has(itemId));
    };
    const mine = own.filter(isOwnReview);
    const before = step(own.slice(0, own.indexOf(mine[0])));
    const to = step(own.slice(0, own.indexOf(mine[mine.length - 1]) + 1));
    if (to === 'new' || to === 'learning' || MEMORY_STEPS.indexOf(to) <= MEMORY_STEPS.indexOf(before)) return [];
    return [{ itemId, to }];
  });
};
