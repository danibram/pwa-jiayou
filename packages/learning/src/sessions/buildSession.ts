import { effectiveItemEvents, isWeak, pendingToday, tomorrowLoadFull } from '../scheduler/index.ts';
import { SESSION_MODE_RATES, STUDY_RULES, type ItemId, type LearningEvent, type SchedulerState, type Timestamp } from '../types.ts';
import type { SessionItemResult } from './summary.ts';
import { isComeback, newBudget } from './budget.ts';
import { recalledItems } from '../progress/recall.ts';
import { summarize } from './counts.ts';
import type {
  CardReason,
  ItemKind,
  LeftOutReason,
  PlannedCard,
  PoolItem,
  SessionInput,
  SessionPlan,
  SessionSettings,
} from './types.ts';
import { itemKind } from '../items.ts';

const GROUP = 3;

/** What the policy knows about one item in scope. */
interface Candidate {
  item: PoolItem;
  state: SchedulerState | null;
  events: readonly LearningEvent[];
  /** Has a teaching exposure, on any day. */
  taught: boolean;
  /** Has any exposure or a scheduled state: the learner has met it. */
  seen: boolean;
}

const groupByItem = (events: readonly LearningEvent[]): Map<ItemId, LearningEvent[]> => {
  const out = new Map<ItemId, LearningEvent[]>();
  for (const event of events) {
    const list = out.get(event.itemId);
    if (list) list.push(event);
    else out.set(event.itemId, [event]);
  }
  return out;
};

/** Balanced groups of about three: ten items are 3, 4 and 3. */
const groupsOf = <T>(items: readonly T[]): T[][] => {
  if (items.length === 0) return [];
  const count = Math.max(1, Math.round(items.length / GROUP));
  return Array.from({ length: count }, (_, index) =>
    items.slice(Math.round((index * items.length) / count), Math.round(((index + 1) * items.length) / count)));
};

/**
 * The order a group of just-taught items is asked in: never opening on the item shown last, and from
 * three items up never in the order taught. Without a shuffle, a rotation by one.
 */
const askOrder = <T>(taught: readonly T[], shuffle?: <U>(items: readonly U[]) => U[]): T[] => {
  const bad = (order: readonly T[]) =>
    (taught.length > 1 && order[0] === taught[taught.length - 1]) ||
    (taught.length > 2 && order.every((item, index) => item === taught[index]));
  const rotated = taught.length > 2 ? [...taught.slice(1), taught[0]] : [...taught];
  if (!shuffle) return rotated;
  for (let tries = 0; tries < 20; tries++) {
    const order = shuffle(taught);
    if (!bad(order)) return order;
  }
  return rotated;
};

type Teaching = Omit<PlannedCard, 'intent'>;

/**
 * A few reviews, then a group of new items and their practice, and again. A long session never opens
 * with all its introductions.
 */
const interleave = (
  reviews: readonly PlannedCard[],
  teachings: readonly Teaching[],
  shuffle?: <T>(items: readonly T[]) => T[],
): PlannedCard[] => {
  const out: PlannedCard[] = [];
  const groups = groupsOf(teachings);
  let r = 0;
  for (const group of groups) {
    out.push(...reviews.slice(r, r + GROUP));
    r += GROUP;
    out.push(...group.map((item) => ({ ...item, intent: 'teach' as const })));
    out.push(...askOrder(group, shuffle).map((item) => ({ ...item, intent: 'practice' as const, reason: 'new-practice' as const })));
  }
  out.push(...reviews.slice(r));
  return out;
};

const scheduledReason = (state: SchedulerState): CardReason =>
  state.state === 'new' ? 'first-rating' : state.state === 'review' ? 'due-review' : 'learning-step';

/**
 * Steps first, by due time; then reviews, most overdue first; then first ratings, oldest eligibility
 * first. A full session leaves out first ratings before it leaves out an overdue review.
 */
const scheduledOrder = (a: Candidate, b: Candidate): number => {
  const rank = (state: SchedulerState) => (state.state === 'learning' || state.state === 'relearning' ? 0 : state.state === 'review' ? 1 : 2);
  const sa = a.state as SchedulerState;
  const sb = b.state as SchedulerState;
  const byRank = rank(sa) - rank(sb);
  if (byRank !== 0) return byRank;
  if (sa.state === 'new' && sb.state === 'new') return (sa.eligibleFrom ?? '') < (sb.eligibleFrom ?? '') ? -1 : (sa.eligibleFrom ?? '') > (sb.eligibleFrom ?? '') ? 1 : 0;
  if (sa.state !== 'new' && sb.state !== 'new') return sa.dueAt - sb.dueAt;
  return 0;
};

/**
 * Best remembered first. At equal target retention, recall falls with the time since the last review
 * over the stability, so that ratio orders the words without the FSRS curve. Unrated words go last.
 */
const easiestFirst = (now: Timestamp) => (a: SchedulerState, b: SchedulerState): number => {
  const forgetting = (state: SchedulerState) => (state.state === 'new' ? Infinity : (now - state.lastReviewAt) / state.stability);
  const fa = forgetting(a);
  const fb = forgetting(b);
  return fa === fb ? 0 : fa - fb;
};

/** The learner drew it. Watching the strokes or skipping the card does not count as writing. */
const isDrawn = (event: LearningEvent): boolean =>
  (event.type === 'practice' || event.type === 'scheduled-review') && event.evaluation.outcome !== 'unanswered';

const LEFT_OUT_REASONS: readonly LeftOutReason[] = [
  'content-unavailable',
  'not-in-pool',
  'work-limit',
  'new-budget-day',
  'new-budget-session',
  'tomorrow-load',
  'pending-elsewhere',
  'practice-limit',
];

/**
 * Plans one session. Priority: learning and relearning steps that have come due, due reviews and first
 * ratings, then new items within the budgets, then practice. Pure: equal input gives an equal plan.
 */
export const buildSession = (input: SessionInput): SessionPlan => {
  const { mode, scope, pool, states, now, dayRule, shuffle } = input;
  const today = dayRule.localDay(now);
  const comeback = mode === 'today' && isComeback(input.events, today);
  const settings = comeback
    ? { ...input.settings, workLimit: Math.min(input.settings.workLimit, STUDY_RULES.comebackWorkLimit) }
    : input.settings;
  const kind: ItemKind = mode === 'strokes' ? 'character-writing' : 'word-meaning';
  const rates = SESSION_MODE_RATES[mode];
  const byItem = groupByItem(input.events);
  const ordered = (itemId: ItemId) => effectiveItemEvents(byItem.get(itemId) ?? [], itemId);

  const leftOut: { itemId: ItemId; reason: LeftOutReason }[] = [];
  const leave = (itemId: ItemId, reason: LeftOutReason) => leftOut.push({ itemId, reason });

  const { cap: dayCap, taught: taughtToday } = newBudget(settings, input.events, today, mode, kind);

  const kindPool = pool.filter((item) => itemKind(item.itemId) === kind);
  const loadFull = tomorrowLoadFull(
    kindPool.filter(item => !item.outsidePlan).flatMap((item) => {
      const state = states.get(item.itemId);
      return state ? [state] : [];
    }),
    now,
    dayRule,
  );

  let scoped: PoolItem[];
  if (scope.kind === 'all') scoped = kindPool.filter(item => !item.outsidePlan);
  else if (scope.kind === 'topics') {
    const wanted = new Set(scope.topicIds);
    scoped = kindPool.filter((item) => item.topicIds?.some((id) => wanted.has(id)));
  } else {
    scoped = kindPool.filter((item) => item.itemId === scope.itemId);
    if (scoped.length === 0) leave(scope.itemId, 'not-in-pool');
  }

  const candidates: Candidate[] = [];
  const outside: Candidate[] = [];
  const inOrder: Candidate[] = [];
  for (const item of scoped) {
    if (!item.available) {
      leave(item.itemId, 'content-unavailable');
      continue;
    }
    const events = ordered(item.itemId);
    const state = states.get(item.itemId) ?? null;
    const taught = events.some((event) => event.type === 'exposure' && event.card.reason === 'teaching');
    const seen = (state !== null && state.state !== 'new') || events.some((event) => event.type === 'exposure');
    const candidate = { item, state, events, taught, seen };
    inOrder.push(candidate);
    (item.outsidePlan ? outside : candidates).push(candidate);
  }

  const isPending = (c: Candidate) => c.state !== null && pendingToday(c.state, now, dayRule);
  const weak = (c: Candidate) => c.seen && isWeak(c.events, c.item.itemId, today);
  /** Met only on earlier days and never recalled. Its first question today has to be its meaning, or today cannot count. */
  const awaitsRecall = (c: Candidate) =>
    c.seen && c.events.every((event) => event.localDay < today) && !recalledItems(c.events).has(c.item.itemId);
  const practiceOrder = (list: Candidate[]) => (shuffle ? shuffle(list) : list);

  const reviews: PlannedCard[] = [];
  const teachings: Teaching[] = [];
  let closing: PlannedCard[] = [];
  let newItems = 0;
  /** Units the plan has spent so far. */
  let used = 0;
  const room = () => settings.workLimit - used;

  const finish = (cards: PlannedCard[]): SessionPlan => {
    const leftOutCounts = Object.fromEntries(LEFT_OUT_REASONS.map((reason) => [reason, 0])) as Record<LeftOutReason, number>;
    for (const { reason } of leftOut) leftOutCounts[reason] += 1;

    return {
      mode,
      today,
      cards,
      counts: {
        ...summarize(cards),
        newItems,
        taughtToday,
        newLeftAfter: Math.max(0, dayCap - taughtToday - newItems),
        tomorrowLoadFull: loadFull,
      },
      leftOut,
      leftOutCounts,
      comeback,
      limits: { requeueGap: STUDY_RULES.requeueGap, requeueLimit: settings.requeueLimit, requeuesPerItem: settings.requeuesPerItem },
    };
  };

  // Writing a list goes character by character, in the list's order. Nothing here is shuffled and no
  // review elsewhere holds it back, so every round moves on to characters not written yet.
  if (mode === 'strokes' && scope.kind === 'topics') {
    const written = (itemId: ItemId) => (states.get(itemId)?.state ?? 'new') !== 'new' || ordered(itemId).some(isDrawn);
    const lastSeen = (c: Candidate) => Math.max(...c.events.map((event) => event.occurredAt));
    const due = inOrder.filter((c) => !c.item.outsidePlan && isPending(c)).sort(scheduledOrder);
    const rest = inOrder.filter((c) => !due.includes(c));
    const unwritten = rest.filter((c) => !written(c.item.itemId));
    const again = rest.filter((c) => written(c.item.itemId)).sort((a, b) => lastSeen(a) - lastSeen(b));
    const round = [...due, ...unwritten, ...again];
    for (const c of round.slice(STUDY_RULES.writingRound)) leave(c.item.itemId, 'practice-limit');

    const cards = round.slice(0, STUDY_RULES.writingRound).flatMap((c): PlannedCard[] => {
      const { itemId, outsidePlan } = c.item;
      if (due.includes(c)) return [{ itemId, intent: 'scheduled', reason: scheduledReason(c.state as SchedulerState) }];
      const rated = c.state !== null && c.state.state !== 'new';
      const spends = !outsidePlan && !c.taught && !rated && !loadFull && taughtToday + newItems < dayCap;
      if (spends) newItems += 1;
      const free = outsidePlan || !(c.taught || rated || spends) ? { outsidePlan: true as const } : {};
      const memory: PlannedCard = { itemId, intent: 'practice', reason: 'from-memory', ...free };
      if (!spends && !unwritten.includes(c)) return [memory];
      return [
        { itemId, intent: 'teach', reason: spends ? 'new' : 'reteach', ...free },
        { itemId, intent: 'practice', reason: 'new-practice', ...free },
        memory,
      ];
    });
    const unavailable = scoped.filter((item) => !item.available && !written(item.itemId)).length;
    return { ...finish(cards), writing: { unwritten: unwritten.length + unavailable, unavailable } };
  }

  const takeScheduled = (list: Candidate[]) => {
    const easiest = easiestFirst(now);
    const order = comeback ? (a: Candidate, b: Candidate) => easiest(a.state!, b.state!) : scheduledOrder;
    for (const c of [...list].sort(order)) {
      if (room() < 1) {
        leave(c.item.itemId, 'work-limit');
        continue;
      }
      reviews.push({ itemId: c.item.itemId, intent: 'scheduled', reason: scheduledReason(c.state as SchedulerState) });
      used += 1;
    }
  };

  const takePractice = (list: Candidate[], reason: CardReason) => {
    let taken = 0;
    for (const c of practiceOrder(list)) {
      if (taken >= settings.practiceLimit || room() < 1) {
        leave(c.item.itemId, 'practice-limit');
        continue;
      }
      reviews.push({ itemId: c.item.itemId, intent: 'practice', reason });
      used += 1;
      taken += 1;
    }
  };

  let pairs = 0;
  /** Teaches a word of the plan. Teaching it again is free; the first time spends the budget. */
  const teach = (c: Candidate) => {
    let reason: LeftOutReason | null = null;
    if (!c.taught && taughtToday + newItems >= dayCap) reason = 'new-budget-day';
    else if (!c.taught && loadFull) reason = 'tomorrow-load';
    else if (pairs >= settings.newPerSession || room() < 2) reason = 'new-budget-session';
    if (reason) return leave(c.item.itemId, reason);
    teachings.push({ itemId: c.item.itemId, reason: c.taught ? 'reteach' : 'new' });
    used += 2;
    pairs += 1;
    if (!c.taught) newItems += 1;
  };

  /**
   * A topic or a list moves forward in its own order, like writing one. After the due reviews, up to a
   * third of the round asks the meaning of words without reviews met on another day and not recalled
   * yet, or a long list would show no progress until its last word was seen. Then come the words never
   * met, then the words of the plan met without a rating, and last the ones met longest ago.
   * A word the plan cannot teach now, for the allowance, tomorrow's load or reviews pending in Hoy, is
   * free practice, because the learner came for this list. Hoy teaches it when it has room.
   */
  const takeRound = (unrated: Candidate[], planBlocked: boolean): SessionPlan['round'] => {
    const lastMet = (c: Candidate) => Math.max(...c.events.map((event) => event.occurredAt));
    const planTeaches = (c: Candidate) =>
      !c.item.outsidePlan && !planBlocked && (c.taught || (taughtToday + newItems < dayCap && !loadFull));
    const freely = (c: Candidate) => (c.item.outsidePlan ? {} : { outsidePlan: true as const });
    const recalls = inOrder.filter((c) => awaitsRecall(c) && (c.item.outsidePlan || (unrated.includes(c) && !planTeaches(c))))
      .sort((a, b) => lastMet(a) - lastMet(b))
      .slice(0, Math.min(Math.floor(settings.workLimit / 3), settings.practiceLimit, room()));
    used += recalls.length;
    const unseen = inOrder.filter((c) => !c.seen);
    for (const c of unseen) {
      // One waiting for its first rating is already in with the due reviews.
      if (!c.item.outsidePlan && !unrated.includes(c)) continue;
      if (planTeaches(c)) teach(c);
      else if (room() < 2 || teachings.length >= settings.practiceLimit) leave(c.item.itemId, 'practice-limit');
      else {
        teachings.push({ itemId: c.item.itemId, reason: 'reteach', ...freely(c) });
        used += 2;
      }
    }
    const teaches = teachings.length;
    const again: { c: Candidate; free: boolean }[] = [];
    for (const c of inOrder) {
      if (!c.seen || recalls.includes(c) || (!c.item.outsidePlan && isPending(c))) continue;
      if (!unrated.includes(c)) again.push({ c, free: false });
      else if (planTeaches(c)) teach(c);
      else again.push({ c, free: true });
    }
    again.sort((a, b) => lastMet(a.c) - lastMet(b.c));
    const rest = again.slice(0, Math.max(0, Math.min(settings.practiceLimit - recalls.length, room())));
    for (const { c } of again.slice(rest.length)) leave(c.item.itemId, 'practice-limit');
    used += rest.length;
    const taken = [...recalls.map((c) => ({ c, free: true })), ...rest];
    for (const { c, free } of shuffle ? shuffle(taken) : taken) {
      const reason = !free && !c.item.outsidePlan ? 'seen' : awaitsRecall(c) ? 'recall' : 'chosen';
      reviews.push({ itemId: c.item.itemId, intent: 'practice', reason, ...(free ? freely(c) : {}) });
    }
    return { unseen: unseen.length, teaches, free: [...teachings, ...reviews].filter((card) => card.outsidePlan).length };
  };

  switch (mode) {
    case 'weak':
      takePractice(candidates.filter(weak), 'weak');
      break;
    case 'review-all': {
      const met = candidates.filter((c) => c.seen);
      const pending = met.filter(isPending);
      takeScheduled(pending);
      // Weak items first among the rest, so a short practice still reaches them.
      const rest = met.filter((c) => !isPending(c));
      takePractice([...rest.filter(weak), ...rest.filter((c) => !weak(c))], 'seen');
      break;
    }
    case 'word':
      // An explicit choice: no budget, load or room check, but a first teaching still counts as one.
      for (const c of candidates) {
        if (rates && isPending(c)) reviews.push({ itemId: c.item.itemId, intent: 'scheduled', reason: scheduledReason(c.state as SchedulerState) });
        else if (c.state !== null && c.state.state === 'new' && c.state.eligibleFrom !== null) reviews.push({ itemId: c.item.itemId, intent: 'practice', reason: 'chosen' });
        else if (c.state === null || c.state.state === 'new') {
          teachings.push({ itemId: c.item.itemId, reason: c.taught ? 'reteach' : 'new' });
          if (!c.taught) newItems += 1;
        } else reviews.push({ itemId: c.item.itemId, intent: 'practice', reason: 'chosen' });
      }
      break;
    default: {
      // today, more-words, topic, strokes.
      const pending = candidates.filter(isPending);
      takeScheduled(pending);
      // New: never rated and not waiting for tomorrow's first rating.
      const unrated = candidates.filter((c) => !isPending(c) && (c.state === null || (c.state.state === 'new' && c.state.eligibleFrom === null)));
      // A topic or Más palabras teaches nothing while a pending item stays out of this plan: the
      // learner should clear those first (old `canLearnMore`). Hoy has no room left in that case anyway.
      const scheduledHere = new Set(reviews.map((card) => card.itemId));
      const blocksNew = mode === 'topic' || mode === 'more-words' || scope.kind === 'topics';
      const pendingOutside = blocksNew && kindPool.some((item) => {
        const state = states.get(item.itemId);
        return !item.outsidePlan && item.available && state !== undefined && !scheduledHere.has(item.itemId) && pendingToday(state, now, dayRule);
      });
      if (scope.kind === 'topics') {
        const round = takeRound(unrated, pendingOutside);
        return { ...finish(interleave(reviews, teachings, shuffle)), round };
      }
      if (pendingOutside) for (const c of unrated) leave(c.item.itemId, 'pending-elsewhere');
      // Free reteaches go before the new words that spend the budget.
      else for (const c of [...unrated.filter((c) => c.taught), ...unrated.filter((c) => !c.taught)]) teach(c);
      // A session of one item goes on with practice of what the learner has met; Hoy and Más palabras stop.
      if (scope.kind !== 'all') {
        const rest = candidates.filter((c) => c.seen && !isPending(c) && !unrated.includes(c));
        takePractice([...rest.filter(weak), ...rest.filter((c) => !weak(c))], 'seen');
      }
    }
  }

  // A first encounter outside the plan pairs a preview with practice and spends no daily allowance.
  let practiceCount = reviews.filter(card => card.intent === 'practice').length + teachings.length;
  for (const c of practiceOrder(outside)) {
    const cost = c.seen ? 1 : 2;
    if (room() < cost || practiceCount >= settings.practiceLimit) {
      leave(c.item.itemId, 'practice-limit');
      continue;
    }
    if (c.seen) reviews.push({ itemId: c.item.itemId, intent: 'practice', reason: awaitsRecall(c) ? 'recall' : 'chosen' });
    else teachings.push({ itemId: c.item.itemId, reason: 'reteach' });
    practiceCount++;
    used += cost;
  }
  if (mode === 'today') {
    const easiest = easiestFirst(now);
    const opening = reviews
      .filter((card) => states.get(card.itemId)?.state !== 'new')
      .sort((a, b) => easiest(states.get(a.itemId)!, states.get(b.itemId)!))
      .slice(0, STUDY_RULES.easyStart);
    reviews.splice(0, reviews.length, ...opening, ...reviews.filter((card) => !opening.includes(card)));
    // Only words this session reviews first, so the rating is written before another format shows the
    // answer. That holds because a Hoy left on another day is planned again, not resumed. One word more than the closing asks keeps a review between the two. They go on top of
    // `workLimit`: inside it they would take the place of reviews and new words, and cost memory.
    const reviewed = reviews.filter((card) => card.reason === 'due-review');
    if (!comeback && reviewed.length > STUDY_RULES.closingCards) {
      closing = reviewed
        .slice(0, STUDY_RULES.closingCards)
        .map(({ itemId }) => ({ itemId, intent: 'practice', reason: 'closing' }));
    }
  }
  return finish([...interleave(reviews, teachings, shuffle), ...closing]);
};
/**
 * The next new item to teach when "Ya la sé" holds, or null. It follows the rules of `buildSession`:
 * pool order, the daily budget and tomorrow's load. New words still ahead in the queue have not been
 * taught, so they count against the budget here.
 */
export const nextNewItem = (input: SessionInput, queue: readonly PlannedCard[], position: number): ItemId | null => {
  const { mode, scope, pool, states, now, dayRule, settings, events } = input;
  if (scope.kind === 'item' || !(mode === 'today' || mode === 'more-words' || mode === 'topic')) return null;
  const planned = queue.slice(position).filter((card) => card.intent === 'teach' && card.reason === 'new').length;
  if (newBudget(settings, events, dayRule.localDay(now), mode, 'word-meaning').left <= planned) return null;
  const plan = pool.filter((item) => itemKind(item.itemId) === 'word-meaning' && !item.outsidePlan);
  if (tomorrowLoadFull(plan.flatMap((item) => states.get(item.itemId) ?? []), now, dayRule)) return null;
  const met = new Set([...events, ...queue].map(({ itemId }) => itemId));
  const topics = scope.kind === 'topics' ? new Set(scope.topicIds) : null;
  return plan.find((item) => item.available && !met.has(item.itemId) && (!topics || item.topicIds?.some((id) => topics.has(id))))?.itemId ?? null;
};

/** A short round of words from the session just finished. Hard words and misses go first. */
export const practiceRound = (
  items: readonly SessionItemResult[], settings: SessionSettings, shuffle: <T>(items: readonly T[]) => T[],
): PlannedCard[] => {
  const priority = (item: SessionItemResult) =>
    Number(item.results.some((answer) => answer.outcome === 'incorrect' || answer.outcome === 'partial' || answer.rating === 'again' || (answer.pinyinRating ?? answer.rating) === 'hard'));
  return shuffle(items)
    // Among the rest, the words asked fewest times: the closing of Hoy already asked its own twice.
    .sort((a, b) => priority(b) - priority(a) || a.results.length - b.results.length)
    .slice(0, Math.min(5, settings.workLimit, settings.practiceLimit))
    .map(({ itemId }) => ({ itemId, intent: 'practice', reason: 'chosen' }));
};
