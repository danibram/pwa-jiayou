import type { SessionState } from '../types.ts';
import type { PlannedCard, SessionCounts } from './types.ts';

/** Card totals by intent. Every card is one unit of work, a teaching card too. */
export const summarize = (
  cards: readonly PlannedCard[],
): Pick<SessionCounts, 'cards' | 'scheduled' | 'teach' | 'practice' | 'alreadyKnownCheck'> => {
  const out = { cards: cards.length, scheduled: 0, teach: 0, practice: 0, alreadyKnownCheck: 0 };
  for (const card of cards) {
    if (card.intent === 'scheduled') out.scheduled += 1;
    else if (card.intent === 'teach') out.teach += 1;
    else if (card.intent === 'practice') out.practice += 1;
    else out.alreadyKnownCheck += 1;
  }
  return out;
};

/** A word fills half its step when introduced and the rest after its final question. */
export const wordProgress = ({ queue, position }: Pick<SessionState, 'queue' | 'position'>) => {
  const total = new Set(queue.map((card) => card.itemId)).size;
  const left = new Set(queue.slice(position).map((card) => card.itemId)).size;
  const seen = new Set(queue.slice(0, position).map((card) => card.itemId)).size;
  return { total, left, done: total - left, progress: (seen + total - left) / 2 };
};
