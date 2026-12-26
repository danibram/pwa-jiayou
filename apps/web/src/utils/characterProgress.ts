import { characterItemId, itemKind } from '@jiayou/learning/items';
import { memoryStep } from '@jiayou/learning/progress';
import { liveEvents } from '@jiayou/learning/scheduler';
import type { ItemId } from '@jiayou/learning/types';
import type { LearningStore } from '../stores/learningStore';

/** How the learner writes a character. `firm` holds a week or more without a review. */
export type WritingState = 'firm' | 'learning' | 'weak' | 'new';

export const writingState = (char: string, store: LearningStore): WritingState => {
  const itemId = characterItemId(char);
  const status = store.status(itemId);
  if (status === 'weak') return 'weak';
  if (status === 'new') return store.met(itemId) ? 'learning' : 'new';
  const step = memoryStep(status, store.state(itemId), false);
  return step === 'firm' || step === 'mastered' ? 'firm' : 'learning';
};

/** The characters written right from memory in a review, the only card without a guide that rates them. */
export const writtenFromMemory = (store: LearningStore, exceptSession?: string): Set<ItemId> =>
  new Set(liveEvents(store.events())
    .filter(event => event.type === 'scheduled-review' && event.sessionId !== exceptSession && itemKind(event.itemId) === 'character-writing' && event.evaluation.outcome === 'correct'
      && !event.actions.some(action => action.type === 'hint'))
    .map(event => event.itemId));
