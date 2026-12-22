import { itemKind } from '../items.ts';
import type { ItemId } from '../types.ts';
import { summarize } from './counts.ts';
import type { PlannedCard, SessionPlan } from './types.ts';

/** Cards an Again added for the item: requeued practice and teach-again pairs. */
const addedFor = (cards: readonly PlannedCard[], itemId?: ItemId) =>
  cards.filter((card) => (itemId === undefined || card.itemId === itemId) && (card.reason === 'requeue' || card.reason === 'teach-again'));

/** Requeues already made for the item: each requeued practice is one, each teach-again pair is one. */
const requeuesFor = (cards: readonly PlannedCard[], itemId: ItemId) =>
  addedFor(cards, itemId).filter((card) => card.reason === 'requeue' || card.intent === 'teach').length;

const insertAt = (cards: readonly PlannedCard[], at: number, card: PlannedCard): PlannedCard[] => {
  const index = Math.min(at, cards.length);
  return [...cards.slice(0, index), card, ...cards.slice(index)];
};

const withCards = (plan: SessionPlan, cards: PlannedCard[]): SessionPlan => ({
  ...plan,
  cards,
  counts: { ...plan.counts, ...summarize(cards) },
});

const cardAt = (plan: SessionPlan, position: number, itemId: ItemId): PlannedCard => {
  const card = plan.cards[position];
  if (!card || card.itemId !== itemId) throw new Error(`No card for ${itemId} at position ${position}`);
  return card;
};

/**
 * After Again on the card at `position`. The item comes back `requeueGap` cards later: a word
 * scheduled if the failed card was scheduled, anything else as practice.
 * A failed first practice after teaching (P1) or a failed "Ya la sé" brings a teach card instead,
 * with its practice `requeueGap` cards after it. Insert positions clamp to the end of the plan.
 *
 * A miss in the closing of Hoy adds nothing, and a missed review leaves out its word's closing card:
 * the word comes back as its own review instead.
 *
 * Counts come from the cards themselves, so a reloaded plan keeps its bounds. Past `requeuesPerItem`
 * for the item, or when the cards would pass `requeueLimit` for the session, it adds nothing. A plan
 * with nothing to change comes back as is.
 */
export const requeueAfterAgain = (planned: SessionPlan, position: number, itemId: ItemId): SessionPlan => {
  const card = cardAt(planned, position, itemId);
  if (card.intent === 'teach') throw new Error('A teach card is not answered');
  if (card.reason === 'closing') return planned;
  const kept = planned.cards.filter((other, index) => index <= position || other.itemId !== itemId || other.reason !== 'closing');
  const plan = kept.length === planned.cards.length ? planned : withCards(planned, kept);

  const { requeueGap, requeueLimit, requeuesPerItem } = plan.limits;
  const reteach =
    (card.intent === 'practice' && (card.reason === 'new-practice' || card.reason === 'teach-again')) ||
    card.intent === 'already-known-check';
  const adding = reteach ? 2 : 1;
  if (requeuesFor(plan.cards, itemId) >= requeuesPerItem) return plan;
  if (addedFor(plan.cards).length + adding > requeueLimit) return plan;

  const teachAt = position + 1 + requeueGap;
  const free = card.outsidePlan ? { outsidePlan: true as const } : {};
  // A scheduled word comes back scheduled: once its learning or relearning step is due, the answer
  // is its next FSRS rating; before that it is practice, like any card not yet eligible. A character
  // comes back as tracing, which never rates.
  if (!reteach) {
    const intent = card.intent === 'scheduled' && itemKind(itemId) === 'word-meaning' ? 'scheduled' : 'practice';
    return withCards(plan, insertAt(plan.cards, teachAt, { itemId, intent, reason: 'requeue', ...free }));
  }
  const withTeach = insertAt(plan.cards, teachAt, { itemId, intent: 'teach', reason: 'teach-again', ...free });
  const placed = Math.min(teachAt, plan.cards.length);
  return withCards(plan, insertAt(withTeach, placed + 1 + requeueGap, { itemId, intent: 'practice', reason: 'teach-again', ...free }));
};

/**
 * "Ya la sé" on the teach card at `position` (P4): it becomes an already-known check and the practice
 * planned for it leaves the session. A first teaching it replaces no longer spends the budget.
 */
export const markAlreadyKnown = (plan: SessionPlan, position: number, itemId: ItemId): SessionPlan => {
  const card = cardAt(plan, position, itemId);
  if (card.intent !== 'teach' || card.reason === 'teach-again') throw new Error('Only a planned teach card can be claimed as known');
  const paired = plan.cards.findIndex((other, index) => index > position && other.itemId === itemId && other.reason === 'new-practice');
  const cards = plan.cards
    .map((other, index) => (index === position ? { itemId, intent: 'already-known-check' as const, reason: 'claimed-known' as const } : other))
    .filter((_, index) => index !== paired);
  const freed = card.reason === 'new' ? 1 : 0;
  const next = withCards(plan, cards);
  return { ...next, counts: { ...next.counts, newItems: plan.counts.newItems - freed, newLeftAfter: plan.counts.newLeftAfter + freed } };
};

/**
 * A new word in the place of one the learner already knew: its lesson next and its practice
 * `requeueGap` cards after it. The learner who knows many words still meets the day's new ones.
 */
export const replaceKnown = (plan: SessionPlan, position: number, itemId: ItemId): SessionPlan => {
  const withTeach = insertAt(plan.cards, position + 1, { itemId, intent: 'teach', reason: 'new' });
  return withCards(plan, insertAt(withTeach, position + 2 + plan.limits.requeueGap, { itemId, intent: 'practice', reason: 'new-practice' }));
};
