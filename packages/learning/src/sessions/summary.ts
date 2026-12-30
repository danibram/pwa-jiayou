import { readAttempt } from '../evaluation/rules.ts';
import { voidedEventIds } from '../scheduler/index.ts';
import type { ContentReference, ItemId, LearningEvent, Rating, SchedulerState, Timestamp, ValidEvaluation, InvalidEvaluation } from '../types.ts';

/** What an event of the session wrote. Exposures are lessons; the rest are answers. */
export type RecordedKind = 'scheduled-review' | 'practice' | 'invalid-attempt' | 'exposure';

/** The first-attempt outcome as the learner sees it. "No lo sé" (`unanswered`) reads as `incorrect`. */
export type AnswerOutcome = 'correct' | 'partial' | 'incorrect' | 'invalid';

export const answerOutcome = (evaluation: ValidEvaluation | InvalidEvaluation): AnswerOutcome =>
  evaluation.outcome === 'unanswered' ? 'incorrect' : evaluation.outcome;

type PinyinRating = Exclude<Rating, 'again'>;
type Review = Extract<LearningEvent, { type: 'scheduled-review' }>;

export function pinyinRating(event: Pick<Review, 'rating' | 'exercise' | 'actions' | 'evaluatorVersion' | 'evidence'>): PinyinRating | undefined {
  if (event.rating !== 'hard' || !event.evidence.some(row => row.skill === 'meaning' && row.assisted)) return;
  const reading = readAttempt(event.exercise, event.actions, event.evaluatorVersion);
  const rating = reading.firstSelfAssessment?.rating;
  if (reading.assistance === 'pinyin' && rating !== 'again') return rating;
}

export interface SessionItemResult {
  itemId: ItemId;
  content: ContentReference;
  /** Answers in the order given; voided ones are left out. */
  results: readonly {
    recorded: Exclude<RecordedKind, 'exposure'>;
    outcome: AnswerOutcome;
    rating: Rating | null;
    pinyinRating?: PinyinRating;
    /** Set when the character was written without tracing it. */
    fromMemory?: 'unaided' | 'hinted';
  }[];
  /** The item's next due time after the session, or null while it has no rating. */
  dueAt: Timestamp | null;
  /** The session taught it: a lesson, not a "Ya la sé" claim. A lesson shown twice still counts once. */
  taught: boolean;
  /** The session showed its card for the first time ever, as a lesson or as a preview outside the plan. */
  firstSeen: boolean;
}

export interface SessionSummary {
  /** Events this session wrote that still count, by type. */
  recorded: Record<RecordedKind, number>;
  /** "Ya la sé" claims among the session's exposures. */
  alreadyKnown: number;
  consecutive: number;
  bestStreak: number;
  items: readonly SessionItemResult[];
  /** Items of the session with a due time, soonest first. */
  nextReviews: readonly { itemId: ItemId; dueAt: Timestamp }[];
}

const emptyCounts = (): Record<RecordedKind, number> => ({ 'scheduled-review': 0, practice: 0, 'invalid-attempt': 0, exposure: 0 });

export const EMPTY_SESSION_SUMMARY: SessionSummary = { recorded: emptyCounts(), alreadyKnown: 0, consecutive: 0, bestStreak: 0, items: [], nextReviews: [] };

/**
 * What one session wrote that still counts, per item, with each item's next due time from `states`.
 * Reads the whole log because a void may come from a later session.
 */
export const summarizeSession = (
  events: readonly LearningEvent[],
  sessionId: string,
  states: ReadonlyMap<ItemId, SchedulerState>,
): SessionSummary => {
  const recorded = emptyCounts();
  const voided = voidedEventIds(events);
  const shows = (event: LearningEvent) => event.type === 'exposure' && event.card.reason !== 'already-known';
  const shownBefore = new Set(events.flatMap((event) => (shows(event) && event.sessionId !== sessionId ? [event.itemId] : [])));
  const shownHere = new Set(events.flatMap((event) => (shows(event) && event.sessionId === sessionId ? [event.itemId] : [])));
  const own = events.filter((event) => event.sessionId === sessionId).sort((a, b) => a.sequence - b.sequence);
  let alreadyKnown = 0;
  let consecutive = 0;
  let bestStreak = 0;
  const items = new Map<ItemId, { content: ContentReference; results: SessionItemResult['results'][number][]; taught: boolean }>();
  for (const event of own) {
    if (event.type === 'attempt-voided' || voided.has(event.id)) continue;
    recorded[event.type] += 1;
    const entry = items.get(event.itemId) ?? { content: event.content, results: [], taught: false };
    items.set(event.itemId, entry);
    if (event.type === 'exposure') {
      if (event.card.reason === 'already-known') alreadyKnown += 1;
      else if (event.card.reason === 'teaching') entry.taught = true;
      continue;
    }
    if (event.type !== 'invalid-attempt') {
      const unaided = event.evaluation.outcome === 'correct' && !event.actions.some((action) => action.type === 'hint')
        && !(event.type === 'scheduled-review' && event.rating === 'again');
      consecutive = unaided ? consecutive + 1 : 0;
      bestStreak = Math.max(bestStreak, consecutive);
    }
    const assisted = event.type === 'scheduled-review' ? pinyinRating(event) : undefined;
    entry.results.push({
      recorded: event.type,
      outcome: answerOutcome(event.evaluation),
      rating: event.type === 'scheduled-review' ? event.rating : null,
      ...(assisted ? { pinyinRating: assisted } : {}),
      ...(event.exercise.stage === 'memory' ? { fromMemory: event.actions.some((action) => action.type === 'hint') ? 'hinted' as const : 'unaided' as const } : {}),
    });
  }
  const dueOf = (itemId: ItemId): Timestamp | null => {
    const state = states.get(itemId);
    return state && state.state !== 'new' ? state.dueAt : null;
  };
  const list = [...items].map(([itemId, value]) => ({ itemId, content: value.content, results: value.results, dueAt: dueOf(itemId), taught: value.taught, firstSeen: shownHere.has(itemId) && !shownBefore.has(itemId) }));
  const nextReviews = list
    .flatMap((item) => (item.dueAt === null ? [] : [{ itemId: item.itemId, dueAt: item.dueAt }]))
    .sort((a, b) => a.dueAt - b.dueAt);
  return { recorded, alreadyKnown, consecutive, bestStreak, items: list, nextReviews };
};
