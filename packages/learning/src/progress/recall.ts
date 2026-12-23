import { ratingTaskOf } from '../evaluation/rules.ts';
import { itemKind } from '../items.ts';
import { addLocalDays, compareReplayOrder, liveEvents } from '../scheduler/index.ts';
import type { AttemptAction, ItemId, LearningEvent, LocalDay } from '../types.ts';

export interface FirstRecall {
  itemId: ItemId;
  localDay: LocalDay;
  sessionId: string;
  recalled: boolean;
  recoveredFrom?: LocalDay;
}

const usedHint = (actions: readonly AttemptAction[]) => {
  for (const action of actions) {
    if (action.type === 'hint') return true;
    if (action.type === 'answer' || action.type === 'reveal' || action.type === 'self-assessment') break;
  }
  return false;
};

type AnsweredEvent = Extract<LearningEvent, { type: 'scheduled-review' | 'practice' }>;

/** The first time each word comes up on every day after the one it was met, when that is an answer. */
function firstAnswersOfLaterDays(events: readonly LearningEvent[]): AnsweredEvent[] {
  const answers: AnsweredEvent[] = [];
  const days = new Map<ItemId, Set<LocalDay>>();
  for (const event of liveEvents(events).sort(compareReplayOrder)) {
    if (event.type === 'invalid-attempt' || event.type === 'attempt-voided' || itemKind(event.itemId) !== 'word-meaning') continue;
    const { itemId, localDay } = event;
    const seen = days.get(itemId);
    if (!seen) {
      days.set(itemId, new Set([localDay]));
      continue;
    }
    if (seen.has(localDay)) continue;
    seen.add(localDay);
    if (event.type === 'scheduled-review' || event.type === 'practice') answers.push(event);
  }
  return answers;
}

/**
 * Words recalled unaided on a day after they were met, in a review or in the practice of any list. The
 * learner said what the word means or produced it from its meaning. Picking it among options is not enough.
 */
export const recalledItems = (events: readonly LearningEvent[]): Set<ItemId> =>
  new Set(firstAnswersOfLaterDays(events).filter(({ itemId, exercise, evaluation, actions }) =>
    exercise.format === 'free-recall' && (ratingTaskOf(itemId, exercise) === 'meaning' || exercise.cue === 'gloss') &&
    evaluation.outcome === 'correct' && !usedHint(actions)).map(({ itemId }) => itemId));

/** The reviews of the plan that came first on their day, which is what the weekly score counts. */
export function firstRecalls(events: readonly LearningEvent[]): FirstRecall[] {
  const samples: FirstRecall[] = [];
  const previous = new Map<ItemId, FirstRecall>();
  for (const event of firstAnswersOfLaterDays(events)) {
    const { itemId, localDay, sessionId } = event;
    if (event.type !== 'scheduled-review' || event.basis !== 'due' || ratingTaskOf(itemId, event.exercise) !== 'meaning') continue;

    const recalled = event.rating !== 'again' && event.evaluation.outcome === 'correct' && !usedHint(event.actions);
    const last = previous.get(itemId);
    const row: FirstRecall = { itemId, localDay, sessionId, recalled };
    if (recalled && last && !last.recalled) row.recoveredFrom = last.localDay;
    samples.push(row);
    previous.set(itemId, row);
  }
  return samples;
}

export function recallSummary(rows: readonly FirstRecall[], through?: LocalDay) {
  const start = through && addLocalDays(through, -6);
  let total = 0;
  let recalled = 0;
  for (const row of rows) {
    if (start && through && (row.localDay < start || row.localDay > through)) continue;
    total++;
    if (row.recalled) recalled++;
  }
  return { recalled, total };
}
