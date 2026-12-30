import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildSession,
  canResume,
  DEFAULT_SESSION_SETTINGS,
  markAlreadyKnown,
  newBudget,
  nextNewItem,
  pinyinRating,
  practiceRound,
  replaceKnown,
  requeuePinyinRecall,
  requeueAfterAgain,
  seededShuffle,
  summarizeSession,
  type PlannedCard,
  type SessionPlan,
  type SessionScope,
} from '../../src/sessions/index.ts';
import { evaluateAttempt } from '../../src/evaluation/index.ts';
import { pinyinPractice, selectExercise, type PlannedCardInput } from '../../src/exercises/index.ts';
import {
  answer, attempt, correct, due, hint, incorrect, meaningCard, rate, recognizeCard, reveal, reverseCard,
  storedPractice, storedReview, WORD,
} from '../evaluation/fixtures.ts';
import { effectiveItemEvents, eligibleFromEvents } from '../../src/scheduler/index.ts';
import { characterItemId } from '../../src/items.ts';
import { STUDY_RULES, type ItemId, type LearningEvent } from '../../src/types.ts';
import { exposure, practice, review } from '../scheduler/fixtures.ts';
import {
  char,
  CONFIG,
  fresh,
  HOUR,
  input,
  NOW,
  on,
  poolOf,
  reviewed,
  statesOf,
  TODAY,
  TOMORROW,
  utcRule,
  word,
  words,
  YESTERDAY,
} from './fixtures.ts';

const intents = (plan: SessionPlan) => plan.cards.map((card) => card.intent);
const ofItem = (cards: readonly PlannedCard[], itemId: ItemId) => cards.filter((card) => card.itemId === itemId);

/** Teaching exposures, each followed by a correct practice, `hour` UTC on `days` from 2026-11-05. */
const taughtAndPassed = (ids: readonly ItemId[], hour: number, days = 0): LearningEvent[] =>
  ids.flatMap((itemId, i) => [
    exposure({ id: `teach-${itemId}-${days}`, itemId, occurredAt: on(hour, days) + i * 1000 }),
    practice({ id: `pass-${itemId}-${days}`, itemId, occurredAt: on(hour, days) + i * 1000 + 500 }),
  ]);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('work is counted in cards', () => {
  it('ten new words make twenty cards, not ten exercises', () => {
    const ids = words(1, 10);
    const plan = buildSession(input({ pool: poolOf(ids) }));
    expect(plan.counts).toMatchObject({ cards: 20, teach: 10, practice: 10, scheduled: 0, newItems: 10 });
    for (const id of ids) {
      const [teach, practiced] = ofItem(plan.cards, id);
      expect(teach).toEqual({ itemId: id, intent: 'teach', reason: 'new' });
      expect(practiced).toEqual({ itemId: id, intent: 'practice', reason: 'new-practice' });
      expect(plan.cards.indexOf(teach)).toBeLessThan(plan.cards.indexOf(practiced));
    }
  });

  it('gives new words only the room due reviews leave, two cards each', () => {
    const due = words(1, 15);
    const unseen = words(100, 10);
    const plan = buildSession(input({
      pool: poolOf([...due, ...unseen]),
      states: statesOf(...due.map((id, i) => reviewed(id, on(6) - i * HOUR))),
    }));
    // 30 cards: 15 reviews and 7 pairs is 29; an eighth pair would be 31. The closing goes on top.
    expect(plan.counts).toMatchObject({ scheduled: 15, teach: 7, practice: 7 + STUDY_RULES.closingCards, cards: 29 + STUDY_RULES.closingCards });
    expect(plan.leftOut.filter((left) => left.reason === 'new-budget-session').map((left) => left.itemId)).toEqual(unseen.slice(7));
  });

  it('weaves new words between reviews: three reviews, a group taught, its practice', () => {
    const due = words(1, 6);
    const unseen = words(100, 3);
    const plan = buildSession(input({ pool: poolOf([...due, ...unseen]), states: statesOf(...due.map((id) => reviewed(id, on(6)))) }));
    expect(intents(plan)).toEqual([
      'scheduled', 'scheduled', 'scheduled',
      'teach', 'teach', 'teach',
      'practice', 'practice', 'practice',
      'scheduled', 'scheduled', 'scheduled',
      'practice', 'practice', 'practice',
    ]);
    // The practice never opens on the word just taught.
    expect(plan.cards[6].itemId).not.toBe(unseen[2]);
  });
});

describe('priority', () => {
  it('puts learning steps first, then reviews by due time, then first ratings', () => {
    const plan = buildSession(input({
      mode: 'more-words',
      pool: poolOf([word(1), word(2), word(3), word(4), word(5)]),
      states: statesOf(
        reviewed(word(1), on(20)),
        reviewed(word(2), on(8, -2)),
        reviewed(word(3), on(8), 'relearning'),
        fresh(word(4), TODAY),
        // A step due later today keeps its hour.
        reviewed(word(5), on(10), 'learning'),
      ),
    }));
    expect(plan.cards).toEqual([
      { itemId: word(3), intent: 'scheduled', reason: 'learning-step' },
      { itemId: word(2), intent: 'scheduled', reason: 'due-review' },
      { itemId: word(1), intent: 'scheduled', reason: 'due-review' },
      { itemId: word(4), intent: 'scheduled', reason: 'first-rating' },
    ]);
  });

  it('a full session leaves out first ratings before overdue reviews', () => {
    const overdue = words(1, 20);
    const firsts = words(100, 15);
    const plan = buildSession(input({
      pool: poolOf([...firsts, ...overdue]),
      states: statesOf(...overdue.map((id) => reviewed(id, on(8, -1))), ...firsts.map((id) => fresh(id, TODAY))),
    }));
    expect(plan.cards.filter((card) => card.reason === 'due-review')).toHaveLength(20);
    expect(plan.cards.filter((card) => card.reason === 'first-rating')).toHaveLength(10);
    expect(plan.leftOut.every((left) => firsts.includes(left.itemId) && left.reason === 'work-limit')).toBe(true);
  });

  it('while a pending word is left out, a topic goes on as free practice and Más palabras teaches nothing', () => {
    const inTopic = words(1, 2);
    const outside = word(50);
    const unseen = words(100, 3);
    const pool = [...poolOf([...inTopic, ...unseen], { topicIds: ['comida'] }), ...poolOf([outside], { topicIds: ['viajes'] })];
    const states = statesOf(...inTopic.map((id) => reviewed(id, on(7))), reviewed(outside, on(7)));
    const topic = buildSession(input({ mode: 'topic', scope: { kind: 'topics', topicIds: ['comida'] }, pool, states }));
    // Its own pending words still come first.
    expect(topic.cards.slice(0, 2)).toEqual(inTopic.map((itemId) => ({ itemId, intent: 'scheduled', reason: 'due-review' })));
    const free = topic.cards.slice(2);
    expect([...new Set(free.map((card) => card.itemId))].sort()).toEqual([...unseen].sort());
    expect(free.every((card) => card.outsidePlan)).toBe(true);
    expect(topic.counts.newItems).toBe(0);

    // Más palabras covers everything pending, so with room it teaches.
    const more = buildSession(input({ mode: 'more-words', pool, states }));
    expect(more.counts).toMatchObject({ scheduled: 3, newItems: 3 });
    // When the room runs out before the pending words do, it teaches nothing.
    const crowded = buildSession(input({ mode: 'more-words', pool, states, settings: { ...DEFAULT_SESSION_SETTINGS, workLimit: 2 } }));
    expect(crowded.counts).toMatchObject({ scheduled: 2, newItems: 0 });
    expect(crowded.leftOutCounts['pending-elsewhere']).toBe(3);

    // Once the outside word is no longer pending, the topic teaches again.
    const cleared = buildSession(input({
      mode: 'topic',
      scope: { kind: 'topics', topicIds: ['comida'] },
      pool,
      states: statesOf(...inTopic.map((id) => reviewed(id, on(7))), reviewed(outside, on(9, 3))),
    }));
    expect(cleared.counts.newItems).toBe(3);
  });

  it('a topic does not displace due reviews to introduce new words', () => {
    const due = words(1, 25);
    const unseen = words(100, 10);
    const plan = buildSession(input({
      mode: 'topic',
      scope: { kind: 'topics', topicIds: ['comida'] },
      pool: [...poolOf([...due, ...unseen], { topicIds: ['comida'] }), ...poolOf(words(200, 5), { topicIds: ['viajes'] })],
      states: statesOf(...due.map((id) => reviewed(id, on(7)))),
    }));
    expect(plan.counts.scheduled).toBe(25);
    expect(plan.counts.newItems).toBe(2);
    expect(plan.leftOutCounts['work-limit']).toBe(0);
    expect(plan.leftOutCounts['new-budget-session']).toBe(8);
    expect(plan.cards.some((card) => card.itemId >= word(200))).toBe(false);

    // With more due reviews than room, reviews fill the session and no word is taught.
    const crowded = buildSession(input({
      mode: 'topic',
      scope: { kind: 'topics', topicIds: ['comida'] },
      pool: poolOf([...words(1, 35), ...unseen], { topicIds: ['comida'] }),
      states: statesOf(...words(1, 35).map((id) => reviewed(id, on(7)))),
    }));
    expect(crowded.counts).toMatchObject({ scheduled: 30, teach: 0 });
    expect(crowded.leftOutCounts['work-limit']).toBe(5);
  });

  it('fills a topic with practice of met words once due and new ones are in', () => {
    const met = words(1, 4);
    const plan = buildSession(input({
      mode: 'topic',
      scope: { kind: 'topics', topicIds: ['comida'] },
      pool: poolOf([...met, word(100)], { topicIds: ['comida'] }),
      states: statesOf(reviewed(met[0], on(7)), ...met.slice(1).map((id) => reviewed(id, on(9, 5)))),
    }));
    expect(plan.counts).toMatchObject({ scheduled: 1, teach: 1, practice: 4 });
    expect(plan.cards.filter((card) => card.reason === 'seen').map((card) => card.itemId)).toEqual(met.slice(1));
  });

  describe('rounds of a topic or a list', () => {
    const list = (ids: readonly ItemId[], outsidePlan = true) => poolOf(ids, { topicIds: ['lesson'], ...(outsidePlan ? { outsidePlan } : {}) });
    const round = (over: Partial<Parameters<typeof buildSession>[0]>) => buildSession(input({
      mode: 'topic', scope: { kind: 'topics', topicIds: ['lesson'] }, shuffle: seededShuffle(3), ...over,
    }));
    const taught = (plan: SessionPlan) => plan.cards.filter((card) => card.intent === 'teach').map((card) => card.itemId);

    it('takes the words never met in the order of the list, whether or not they are on the plan', () => {
      const ids = words(1, 20);
      const pool = ids.flatMap((id, i) => list([id], i % 2 === 0));
      const plan = round({ pool });
      expect(taught(plan)).toEqual(ids.slice(0, 15));
      expect(plan.round).toEqual({ unseen: 20, teaches: 15, free: 0 });
      expect(plan.counts.newItems).toBe(7);
    });

    it('goes on past the words already met, however many there are, and ends with the ones met longest ago', () => {
      const ids = words(1, 40);
      const met = ids.slice(0, 30).map((itemId, i) => exposure({ id: `met-${i}`, itemId, occurredAt: on(8) + i * 1000 }));
      const plan = round({ pool: list(ids), events: met });
      expect(taught(plan)).toEqual(ids.slice(30));
      expect(plan.round).toEqual({ unseen: 10, teaches: 10, free: 0 });
      const again = plan.cards.filter((card) => card.reason === 'chosen').map((card) => card.itemId);
      expect(again.sort()).toEqual(ids.slice(0, 10).sort());
    });

    it('reaches words never met before the ones of the plan met without a rating', () => {
      const ids = words(1, 30);
      const met = ids.slice(0, 10).map((itemId, i) => exposure({ id: `met-${i}`, itemId, occurredAt: on(8) + i * 1000 }));
      const plan = round({ pool: list(ids, false), events: met });
      // Ten were taught today, so the allowance covers ten more and five come as free practice.
      expect(taught(plan)).toEqual(ids.slice(10, 25));
      expect(plan.round).toEqual({ unseen: 20, teaches: 15, free: 5 });
    });

    it('keeps the order of the list when the plan cannot teach: its words come as free practice', () => {
      const ids = words(1, 6);
      const pool = ids.flatMap((id, i) => list([id], i % 2 === 0));
      const blocked = { settings: { ...DEFAULT_SESSION_SETTINGS, newPerDay: { 'word-meaning': 1, 'character-writing': 8 } } };
      const plan = round({ pool, ...blocked });
      expect(taught(plan)).toEqual(ids);
      // ids[1] is the only one the allowance covers; the words outside the plan need no mark.
      expect(plan.cards.filter((card) => card.outsidePlan).map((card) => card.itemId).sort()).toEqual([ids[3], ids[3], ids[5], ids[5]].sort());
      expect(plan.counts.newItems).toBe(1);
      expect(plan.round).toEqual({ unseen: 6, teaches: 6, free: 2 });
    });

    it('asks a word waiting for its first rating once, even without a record of its teaching', () => {
      const [waiting] = words(1, 1);
      const states = statesOf(fresh(waiting, TODAY));
      expect(round({ pool: list([waiting], false), states }).cards).toEqual([expect.objectContaining({ itemId: waiting, intent: 'scheduled' })]);
    });

    it('asks the meaning of a word without reviews on another day, until it is recalled', () => {
      const [old, recent] = words(1, 2);
      const events = [exposure({ id: 'old', itemId: old, occurredAt: on(8, -2) }), exposure({ id: 'recent', itemId: recent, occurredAt: on(8) })];
      const reasons = (log: typeof events) => Object.fromEntries(round({ pool: list([old, recent]), events: log }).cards.map((card) => [card.itemId, card.reason]));
      expect(reasons(events)).toEqual({ [old]: 'recall', [recent]: 'chosen' });
      const recalled = practice({ id: 'yes', itemId: old, occurredAt: on(8, -1) });
      expect(reasons([...events, recalled])[old]).toBe('chosen');
    });

    it('keeps a third of the round for the words of other days, and the rest for new ones', () => {
      const ids = words(1, 60);
      const met = ids.slice(0, 15).map((itemId, i) => exposure({ id: `met-${i}`, itemId, occurredAt: on(8, -2) + i * 1000 }));
      const plan = round({ pool: list(ids), events: met });
      expect(plan.cards.filter((card) => card.reason === 'recall').map((card) => card.itemId).sort()).toEqual(ids.slice(0, 10).sort());
      expect(taught(plan)).toEqual(ids.slice(15, 25));
    });

    it('asks the meaning of plan words met as free practice while the plan is full, once each and next to the due reviews', () => {
      const [free, due, unseen] = words(1, 3);
      const shown = exposure({ id: 'free', itemId: free, occurredAt: on(8, -2) });
      const events = shown.type === 'exposure' ? [{ ...shown, card: { ...shown.card, reason: 'preview' as const } }] : [];
      const settings = { ...DEFAULT_SESSION_SETTINGS, newPerDay: { 'word-meaning': 0, 'character-writing': 8 } };
      const plan = round({ pool: list([free, due, unseen], false), events, states: statesOf(reviewed(due, on(7))), settings });
      expect(plan.cards.filter((card) => card.itemId === free)).toEqual([{ itemId: free, intent: 'practice', reason: 'recall', outsidePlan: true }]);
      expect(plan.cards.filter((card) => card.itemId === due)).toEqual([{ itemId: due, intent: 'scheduled', reason: 'due-review' }]);
      expect(plan.counts.newItems).toBe(0);
    });

    it('keeps the words to recall inside the practice limit', () => {
      const ids = words(1, 40);
      const events = ids.map((itemId, i) => exposure({ id: `met-${i}`, itemId, occurredAt: on(8, -1) + i * 1000 }));
      const plan = round({ pool: list(ids), events, settings: { ...DEFAULT_SESSION_SETTINGS, workLimit: 60, practiceLimit: 10 } });
      expect(plan.cards).toHaveLength(10);
    });

    it('asks the meaning of a word outside the plan first when it is practised alone on another day', () => {
      const [met] = words(1, 1);
      const events = [exposure({ id: 'met', itemId: met, occurredAt: on(8, -1) })];
      const alone = (log: typeof events) => buildSession(input({ mode: 'word', scope: { kind: 'item', itemId: met }, pool: list([met]), events: log })).cards;
      expect(alone(events)).toEqual([expect.objectContaining({ itemId: met, reason: 'recall' })]);
      expect(alone([...events, practice({ id: 'today', itemId: met, occurredAt: on(8) })])[0].reason).toBe('chosen');
    });

    it('plans the round of a list again on another day, so what was met yesterday can be recalled', () => {
      const session = (scope: SessionScope) => ({ mode: 'topic' as const, scope, startedAt: on(8) });
      const lesson: SessionScope = { kind: 'topics', topicIds: ['lesson'] };
      expect(canResume(session(lesson), on(9), utcRule)).toBe(true);
      expect(canResume(session(lesson), on(9, 1), utcRule)).toBe(false);
    });

    it('repeats a word met as free practice for free while the plan is full, and teaches it when it has room', () => {
      const [met] = words(1, 1);
      const shown = exposure({ id: 'met', itemId: met, occurredAt: on(8) });
      const events = shown.type === 'exposure' ? [{ ...shown, card: { ...shown.card, reason: 'preview' as const } }] : [];
      const settings = { ...DEFAULT_SESSION_SETTINGS, newPerDay: { 'word-meaning': 0, 'character-writing': 8 } };
      expect(round({ pool: list([met], false), events, settings }).cards).toEqual([{ itemId: met, intent: 'practice', reason: 'chosen', outsidePlan: true }]);
      expect(taught(round({ pool: list([met], false), events }))).toEqual([met]);
    });
  });

  it('Hoy and Más palabras stop after new words: no practice filler', () => {
    const plan = buildSession(input({ mode: 'more-words', pool: poolOf([word(1)]), states: statesOf(reviewed(word(1), on(9, 5))) }));
    expect(plan.cards).toEqual([]);
  });
});

describe('new-word budget', () => {
  it('respects teaching exposures already made today', () => {
    const before = words(50, 8);
    const unseen = words(100, 15);
    // Taught yesterday for the first time and again today: it spent yesterday's budget, not today's.
    const reTaught = word(60);
    const events = [
      ...taughtAndPassed(before, 7),
      exposure({ id: 'teach-60-yesterday', itemId: reTaught, occurredAt: on(18, -1) }),
      exposure({ id: 'teach-60-today', itemId: reTaught, occurredAt: on(7) }),
    ];
    const pool = poolOf([...before, reTaught, ...unseen]);
    const states = statesOf(...before.map((id) => fresh(id, TOMORROW)), fresh(reTaught));

    const today = buildSession(input({ pool, states, events }));
    expect(today.counts.taughtToday).toBe(8);
    // Hoy's share is 10; the word taught yesterday comes back free.
    expect(today.counts.newItems).toBe(2);
    expect(today.cards.filter((card) => card.intent === 'teach').map((card) => card.reason)).toEqual(['reteach', 'new', 'new']);
    expect(today.counts.newLeftAfter).toBe(0);
    expect(today.leftOutCounts['new-budget-day']).toBe(13);

    // Más palabras reaches the daily cap of 20: twelve left, ten per session.
    const more = buildSession(input({ mode: 'more-words', pool, states, events }));
    expect(more.counts.newItems).toBe(9);
    expect(more.counts.teach).toBe(10);
    expect(more.counts.newLeftAfter).toBe(3);
  });

  it('does not spend it on already-known exposures', () => {
    const known = words(1, 10);
    const unseen = words(100, 10);
    const events = known.flatMap((itemId, i) => [
      exposure({ id: `known-${i}`, itemId, occurredAt: on(7) + i, reason: 'already-known' }),
      { ...review({ id: `check-${i}`, itemId, occurredAt: on(7) + i + 1, rating: 'good', configId: CONFIG }), basis: 'already-known' } as LearningEvent,
    ]);
    const plan = buildSession(input({
      pool: poolOf([...known, ...unseen]),
      states: statesOf(...known.map((id) => reviewed(id, on(9, 3)))),
      events,
    }));
    expect(plan.counts.taughtToday).toBe(0);
    expect(plan.counts.newItems).toBe(10);
  });

  it('"Ya la sé" on a teach card turns it into a check and gives the budget back', () => {
    const plan = buildSession(input({ pool: poolOf(words(1, 3)) }));
    const at = plan.cards.findIndex((card) => card.itemId === word(1) && card.intent === 'teach');
    const claimed = markAlreadyKnown(plan, at, word(1));
    expect(ofItem(claimed.cards, word(1))).toEqual([{ itemId: word(1), intent: 'already-known-check', reason: 'claimed-known' }]);
    expect(claimed.counts).toMatchObject({ cards: 5, newItems: 2, newLeftAfter: plan.counts.newLeftAfter + 1, alreadyKnownCheck: 1 });
  });

  it('stops new words when tomorrow is full, and only then', () => {
    const load = words(1, STUDY_RULES.tomorrowLoadLimit);
    // Due tomorrow morning: inside the next 24 hours, not pending today.
    const states = statesOf(...load.map((id) => reviewed(id, on(6, 1))));
    const full = buildSession(input({ pool: poolOf([...load, word(100), word(101)]), states }));
    expect(full.counts).toMatchObject({ tomorrowLoadFull: true, cards: 0, newItems: 0 });
    expect(full.leftOut).toEqual([
      { itemId: word(100), reason: 'tomorrow-load' },
      { itemId: word(101), reason: 'tomorrow-load' },
    ]);

    const oneLess = buildSession(input({ pool: poolOf([...load.slice(1), word(100)]), states }));
    expect(oneLess.counts).toMatchObject({ tomorrowLoadFull: false, newItems: 1 });
  });
});

describe('first rating', () => {
  it('a word taught and passed shows up the next local day as scheduled', () => {
    const id = word(1);
    const events = taughtAndPassed([id], 18, -1);
    const eligibleFrom = eligibleFromEvents(effectiveItemEvents(events, id));
    expect(eligibleFrom).toBe(TODAY);
    const states = statesOf(fresh(id, eligibleFrom));

    // Later on the day it was taught: nothing to do with it in Hoy.
    const sameDay = buildSession(input({ pool: poolOf([id]), states, events, now: on(22, -1) }));
    expect(sameDay.cards).toEqual([]);
    expect(sameDay.leftOut).toEqual([]);

    const nextDay = buildSession(input({ pool: poolOf([id]), states, events }));
    expect(nextDay.cards).toEqual([{ itemId: id, intent: 'scheduled', reason: 'first-rating' }]);
    expect(nextDay.today).toBe(TODAY);
  });
});

describe('practice after requesting pinyin', () => {
  const assisted = (rating: 'again' | 'hard' | 'good' | 'easy') =>
    storedReview([hint(false), reveal(), rate(rating)], rating === 'again' ? 'again' : 'hard');
  const recognized = storedPractice([answer(correct, 'o1')], correct, { exercise: recognizeCard });
  const missed = storedPractice([answer(incorrect, 'o2')], incorrect, { exercise: recognizeCard });

  it('distinguishes the self-assessment from the stored Hard', () => {
    expect(pinyinPractice([assisted('again')])).toBe('recognize');
    expect(pinyinPractice([assisted('hard')])).toBe('recognize');
    expect(pinyinPractice([assisted('good')])).toBe('meaning');
    expect(pinyinPractice([assisted('easy')])).toBe('meaning');
  });

  it('keeps options until unaided recognition and returns to normal after unaided recall', () => {
    const picked = storedPractice([hint(false), answer(correct, 'o1')], correct, { exercise: recognizeCard });
    const recall = storedPractice([reveal(), rate('hard')], correct);
    expect(pinyinPractice([missed, recognized])).toBeUndefined();
    expect(pinyinPractice([picked])).toBe('recognize');
    expect(pinyinPractice([picked, recognized])).toBe('meaning');
    expect(pinyinPractice([picked, recognized, missed])).toBe('recognize');
    expect(pinyinPractice([picked, recognized, recall, missed])).toBeUndefined();
  });

  it('ignores late hints, legacy hints, invalid attempts, revealed answers and unrelated skills', () => {
    const actions = [hint(false), reveal(), rate('good')];
    expect(pinyinPractice([storedReview([reveal(), hint(false), rate('good')], 'good')])).toBeUndefined();
    const legacy = storedReview(actions, 'good', { evaluatorVersion: 'learning-evaluator@4' });
    expect(pinyinPractice([legacy])).toBeUndefined();
    expect(pinyinPractice([assisted('hard'), legacy])).toBe('recognize');
    expect(pinyinPractice([legacy, assisted('good')])).toBe('meaning');
    const ignored = [
      storedPractice(actions, correct, { type: 'invalid-attempt', evaluation: { outcome: 'invalid' } }),
      storedPractice([hint(true), reveal(), rate('good')], correct),
      storedPractice([reveal(), rate('good')], correct, { exercise: reverseCard }),
    ];
    expect(pinyinPractice(ignored)).toBeUndefined();
    expect(pinyinPractice([assisted('hard'), ...ignored])).toBe('recognize');
  });

  const entry = { id: WORD.slice('word-meaning:'.length), simplified: '你好', traditional: '你好', pinyin: 'nǐ hǎo', senses: [{ text: 'hola' }] };
  const words = [
    entry,
    { id: 'word-a', simplified: '我', traditional: '我', pinyin: 'wǒ', senses: [{ text: 'yo' }] },
    { id: 'word-b', simplified: '你', traditional: '你', pinyin: 'nǐ', senses: [{ text: 'tú' }] },
  ];
  const choose = (
    reason: PlannedCardInput['reason'], focus: 'recognize' | 'meaning', intent: PlannedCardInput['intent'] = 'practice',
    vocabulary = words,
  ) => selectExercise({ itemId: WORD, intent, reason }, { kind: 'word', word: entry }, {
    vocabulary, recentEvidence: [], speechAvailable: true, random: () => 0, pinyinPractice: focus, firstPractice: 'pick',
  });

  it('asks from characters even in the closing and falls back directly to recall when options clash', () => {
    for (const reason of ['seen', 'weak', 'chosen', 'closing', 'requeue'] as const) {
      expect(choose(reason, 'recognize')).toMatchObject({ prompt: 'recognize', exercise: { cue: 'characters' } });
      expect(choose(reason, 'meaning')).toMatchObject({ prompt: 'meaning', exercise: { cue: 'characters', options: [] } });
    }
    const ambiguous = [entry, words[1], { ...words[2], senses: entry.senses }];
    expect(choose('seen', 'recognize', 'practice', ambiguous)).toMatchObject({
      prompt: 'meaning', skipped: [{ prompt: 'recognize', reason: 'too-few-distractors' }],
    });
  });

  it('respects explicit recall, scheduled reviews, known checks and practice after teaching', () => {
    expect(choose('recall', 'recognize')).toMatchObject({ prompt: 'meaning' });
    expect(choose('pinyin-recall', 'recognize')).toMatchObject({ prompt: 'recognize' });
    expect(choose('due-review', 'recognize', 'scheduled')).toMatchObject({ prompt: 'meaning' });
    expect(choose('claimed-known', 'meaning', 'already-known-check')).toMatchObject({ prompt: 'recognize' });
    expect(choose('new-practice', 'meaning')).toMatchObject({ prompt: 'recognize' });
    expect(choose('teach-again', 'meaning')).toMatchObject({ prompt: 'recognize' });
  });
});

describe('meaning recalled with pinyin', () => {
  const planned = (size: number) => {
    const ids = words(1, size);
    return buildSession(input({ mode: 'review-all', pool: poolOf(ids), states: statesOf(...ids.map(id => reviewed(id, on(7)))) }));
  };

  it('keeps the original rating and prioritizes difficult recalls in extra practice', () => {
    const events = (['good', 'easy', 'hard'] as const).map((rating, i) => {
      const actions = [hint(false), reveal(), rate(rating)];
      const { evidence } = evaluateAttempt(attempt(actions), meaningCard, due);
      return storedReview(actions, 'hard', { evidence, id: String(i), itemId: word(i), sequence: i + 1 });
    });
    const { items } = summarizeSession(events, 'session-1', new Map());
    expect(items.map(item => item.results[0])).toMatchObject([
      { rating: 'hard', pinyinRating: 'good' },
      { rating: 'hard', pinyinRating: 'easy' },
      { rating: 'hard', pinyinRating: 'hard' },
    ]);
    const extra = practiceRound(items, { ...DEFAULT_SESSION_SETTINGS, practiceLimit: 1 }, cards => [...cards]);
    expect(extra.map(card => card.itemId)).toEqual([word(2)]);
  });

  it('ignores unaided, legacy, failed and revealed answers', () => {
    const actions = [hint(false), reveal(), rate('hard')];
    const { evidence } = evaluateAttempt(attempt(actions), meaningCard, due);
    for (const event of [
      storedReview([reveal(), rate('hard')], 'hard'),
      storedReview(actions, 'hard', { evaluatorVersion: 'learning-evaluator@4' }),
      storedReview([hint(false), reveal(), rate('again')], 'again', { evidence }),
      storedReview([hint(true), reveal(), rate('good')], 'again', { evidence }),
    ]) {
      if (event.type !== 'scheduled-review') throw new Error();
      expect(pinyinRating(event)).toBeUndefined();
    }
  });

  it('asks the meaning again after the gap, at most once per batch, even if missed', () => {
    const plan = planned(8);
    const id = plan.cards[0].itemId;
    const next = requeuePinyinRecall(plan, 0, id);
    const at = 1 + STUDY_RULES.requeueGap;
    const card = next.cards[at];
    expect(card).toEqual({ itemId: id, intent: 'practice', reason: 'pinyin-recall' });
    expect(next.counts).toMatchObject({ practice: 1, scheduled: 8 });
    const entry = { id: id.slice('word-meaning:'.length), simplified: '你', traditional: '你', pinyin: 'nǐ', senses: [{ text: 'tú' }] };
    const selection = selectExercise(card, { kind: 'word', word: entry }, {
      vocabulary: [entry], recentEvidence: [], speechAvailable: false, random: () => 0,
    });
    expect(selection).toMatchObject({
      prompt: 'meaning', skipped: [{ prompt: 'recognize', reason: 'too-few-distractors' }],
      exercise: { format: 'free-recall', cue: 'characters', options: [] },
    });
    expect(requeuePinyinRecall(next, 1, next.cards[1].itemId)).toBe(next);
    expect(requeueAfterAgain(next, at, id)).toBe(next);
  });

  it('shares retry limits and leaves later cards, retries and outside words alone', () => {
    const plan = planned(2);
    const [first, second] = plan.cards;
    plan.limits.requeueLimit = 1;
    const next = requeuePinyinRecall(plan, 0, first.itemId);
    expect(next.cards.at(-1)?.reason).toBe('pinyin-recall');
    expect(requeueAfterAgain(next, 1, second.itemId)).toBe(next);
    const full = requeueAfterAgain(plan, 0, first.itemId);
    expect(requeuePinyinRecall(full, 1, second.itemId)).toBe(full);
    const duplicate = { ...plan, cards: [...plan.cards, first] };
    expect(requeuePinyinRecall(duplicate, 0, first.itemId)).toBe(duplicate);
    for (const card of [
      { ...first, reason: 'requeue' as const }, { ...first, outsidePlan: true as const },
    ]) {
      const skipped = { ...plan, cards: [card] };
      expect(requeuePinyinRecall(skipped, 0, first.itemId)).toBe(skipped);
    }
    plan.limits.requeuesPerItem = 0;
    expect(requeuePinyinRecall(plan, 0, first.itemId)).toBe(plan);
  });
});

describe('requeue after Again', () => {
  it('brings a scheduled item back requeueGap cards later, still scheduled', () => {
    const ids = words(1, 8);
    const plan = buildSession(input({ pool: poolOf(ids), states: statesOf(...ids.map((id) => reviewed(id, on(7)))) }));
    const next = requeueAfterAgain(plan, 0, ids[0]);
    expect(next.cards[1 + STUDY_RULES.requeueGap]).toEqual({ itemId: ids[0], intent: 'scheduled', reason: 'requeue' });
    expect(next.counts.scheduled).toBe(9);
    // The missed word comes back as its own review, so it leaves the closing: same length.
    expect(plan.cards.filter((card) => card.reason === 'closing').map((card) => card.itemId)).toEqual(ids.slice(0, 3));
    expect(next.cards.filter((card) => card.reason === 'closing').map((card) => card.itemId)).toEqual(ids.slice(1, 3));
    expect(next.counts.cards).toBe(plan.counts.cards);
  });

  it('brings a practised item back as practice', () => {
    const ids = words(1, 3);
    const plan = { ...buildSession(input({ pool: poolOf(ids) })), cards: ids.map((itemId) => ({ itemId, intent: 'practice' as const, reason: 'seen' as const })) };
    const next = requeueAfterAgain(plan, 0, ids[0]);
    expect(next.cards.at(-1)).toEqual({ itemId: ids[0], intent: 'practice', reason: 'requeue' });
  });

  it('re-teaches after a failed first practice (P1)', () => {
    const plan = buildSession(input({ pool: poolOf([word(1)]) }));
    expect(plan.cards).toHaveLength(2);
    const next = requeueAfterAgain(plan, 1, word(1));
    expect(next.cards).toEqual([
      { itemId: word(1), intent: 'teach', reason: 'new' },
      { itemId: word(1), intent: 'practice', reason: 'new-practice' },
      { itemId: word(1), intent: 'teach', reason: 'teach-again' },
      { itemId: word(1), intent: 'practice', reason: 'teach-again' },
    ]);
    // Failing the second practice re-teaches again, within the per-item bound.
    const again = requeueAfterAgain(next, 3, word(1));
    expect(again.cards.slice(4).map((card) => card.intent)).toEqual(['teach', 'practice']);
    expect(requeueAfterAgain(again, 5, word(1))).toBe(again);
  });

  it('cannot grow a session past its cap, however many Agains', () => {
    const due = words(1, 12);
    const unseen = words(100, 9);
    let plan = buildSession(input({ pool: poolOf([...due, ...unseen]), states: statesOf(...due.map((id) => reviewed(id, on(7)))) }));
    const initial = plan.cards.length;
    // Again on every answered card, the added ones too.
    for (let position = 0; position < plan.cards.length; position++) {
      const card = plan.cards[position];
      if (card.intent !== 'teach') plan = requeueAfterAgain(plan, position, card.itemId);
    }
    expect(plan.cards.length).toBeLessThanOrEqual(initial + DEFAULT_SESSION_SETTINGS.requeueLimit);
    expect(plan.cards.length).toBeGreaterThan(initial);
    for (const id of [...due, ...unseen]) {
      const added = ofItem(plan.cards, id).filter((card) => card.reason === 'requeue' || (card.reason === 'teach-again' && card.intent === 'teach'));
      expect(added.length).toBeLessThanOrEqual(DEFAULT_SESSION_SETTINGS.requeuesPerItem);
    }
  });

  it('rejects a position that does not hold the item', () => {
    const plan = buildSession(input({ pool: poolOf([word(1)]) }));
    expect(() => requeueAfterAgain(plan, 1, word(2))).toThrow();
    expect(() => requeueAfterAgain(plan, 0, word(1))).toThrow('not answered');
  });
});

describe('modes', () => {
  it('Flojos only practises weak words, due ones included', () => {
    const weakDue = word(1);
    const weakLater = word(2);
    const steady = word(3);
    const events = [
      review({ id: 'miss-1', itemId: weakDue, occurredAt: on(10, -1), rating: 'again', configId: CONFIG }),
      review({ id: 'miss-2', itemId: weakLater, occurredAt: on(10, -3), rating: 'again', configId: CONFIG }),
      review({ id: 'hit-2', itemId: weakLater, occurredAt: on(10, -2), rating: 'good', configId: CONFIG }),
      review({ id: 'hit-3', itemId: steady, occurredAt: on(10, -2), rating: 'good', configId: CONFIG }),
    ];
    const plan = buildSession(input({
      mode: 'weak',
      pool: poolOf([weakDue, weakLater, steady, word(100)]),
      states: statesOf(reviewed(weakDue, on(8)), reviewed(weakLater, on(9, 2)), reviewed(steady, on(8))),
      events,
    }));
    expect(plan.cards).toEqual([
      { itemId: weakDue, intent: 'practice', reason: 'weak' },
      { itemId: weakLater, intent: 'practice', reason: 'weak' },
    ]);
  });

  it('Repasar todo rates what is pending and practises the rest of what was met', () => {
    const plan = buildSession(input({
      mode: 'review-all',
      pool: poolOf([word(1), word(2), word(3)]),
      states: statesOf(reviewed(word(1), on(9, 4)), reviewed(word(2), on(7))),
    }));
    expect(plan.cards).toEqual([
      { itemId: word(2), intent: 'scheduled', reason: 'due-review' },
      { itemId: word(1), intent: 'practice', reason: 'seen' },
    ]);
  });

  it('a single word is scheduled when pending, practised when not, taught when new', () => {
    const states = statesOf(reviewed(word(1), on(7)), reviewed(word(2), on(9, 4)), fresh(word(4), TOMORROW));
    // Today's budget is spent, but the learner chose this word.
    const events = taughtAndPassed(words(50, 20), 7);
    const pool = poolOf([word(1), word(2), word(3), word(4), ...words(50, 20)]);
    const one = (id: ItemId) => buildSession(input({ mode: 'word', scope: { kind: 'item', itemId: id }, pool, states, events })).cards;
    expect(one(word(1))).toEqual([{ itemId: word(1), intent: 'scheduled', reason: 'due-review' }]);
    expect(one(word(2))).toEqual([{ itemId: word(2), intent: 'practice', reason: 'chosen' }]);
    expect(one(word(3))).toEqual([
      { itemId: word(3), intent: 'teach', reason: 'new' },
      { itemId: word(3), intent: 'practice', reason: 'new-practice' },
    ]);
    // Taught and passed today: practice until tomorrow's first rating.
    expect(one(word(4))).toEqual([{ itemId: word(4), intent: 'practice', reason: 'chosen' }]);

    const missing = buildSession(input({ mode: 'word', scope: { kind: 'item', itemId: word(999) }, pool, states }));
    expect(missing.leftOut).toEqual([{ itemId: word(999), reason: 'not-in-pool' }]);
  });

  it('Trazos plans characters only, within the daily budget for characters', () => {
    const chars = ['4e00', '4e8c', '4e09', '56db', '4e94', '516d', '4e03', '516b', '4e5d', '5341'].map(char);
    const plan = buildSession(input({
      mode: 'strokes',
      pool: [...poolOf([word(1)]), ...poolOf(chars)],
      states: statesOf(reviewed(word(1), on(7))),
    }));
    expect(plan.cards.every((card) => card.itemId.startsWith('character-writing:'))).toBe(true);
    expect(plan.counts).toMatchObject({ alreadyKnownCheck: 0, newItems: 8, teach: 8, practice: 8, scheduled: 0 });
    expect(plan.counts.newLeftAfter).toBe(0);
  });

  describe('writing a list', () => {
    const chars = Array.from({ length: 14 }, (_, i) => char((0x4e00 + i).toString(16)));
    const list = (ids: readonly ItemId[], extra: object = {}) => poolOf(ids, { topicIds: ['lesson'], ...extra });
    const write = (over: Parameters<typeof input>[0]) => buildSession(input({
      mode: 'strokes', scope: { kind: 'topics', topicIds: ['lesson'] }, shuffle: seededShuffle(3), ...over,
    }));
    const steps = (plan: SessionPlan, id: ItemId) => ofItem(plan.cards, id).map(({ intent, reason, outsidePlan }) => [intent, reason, !!outsidePlan]);
    const order = (plan: SessionPlan) => [...new Set(plan.cards.map((card) => card.itemId))];

    it('watches, traces and writes each character from memory before the next, in list order', () => {
      const plan = write({ pool: list(chars, { outsidePlan: true }) });
      expect(plan.cards.map((card) => card.itemId)).toEqual(chars.slice(0, 10).flatMap((id) => [id, id, id]));
      expect(steps(plan, chars[0])).toEqual([['teach', 'reteach', true], ['practice', 'new-practice', true], ['practice', 'from-memory', true]]);
      expect(plan.counts.newItems).toBe(0);
      expect(plan.leftOutCounts['practice-limit']).toBe(4);
    });

    it('moves on to the characters not written yet, then to the ones written longest ago', () => {
      const written = chars.slice(0, 10).map((itemId, i) => practice({ id: `w${i}`, itemId, occurredAt: on(8) - i * HOUR }));
      const plan = write({ pool: list(chars, { outsidePlan: true }), events: written });
      expect(order(plan)).toEqual([...chars.slice(10), ...chars.slice(4, 10).reverse()]);
      expect(steps(plan, chars[9])).toEqual([['practice', 'from-memory', true]]);
      expect(plan.writing).toEqual({ unwritten: 4, unavailable: 0 });
    });

    it('keeps a character that was only watched among the ones to write, with its tracing step', () => {
      const plan = write({ pool: list(chars, { outsidePlan: true }), events: [exposure({ id: 'w', itemId: chars[0], occurredAt: on(8) })] });
      expect(plan.writing).toEqual({ unwritten: 14, unavailable: 0 });
      expect(order(plan)[0]).toBe(chars[0]);
      expect(steps(plan, chars[0]).map(([, reason]) => reason)).toEqual(['reteach', 'new-practice', 'from-memory']);
    });

    it('teaches a plan character written as free practice once there is allowance again', () => {
      const plan = write({ pool: list(chars.slice(0, 2)), events: [practice({ id: 'w', itemId: chars[0], occurredAt: on(8) - 48 * HOUR })] });
      expect(steps(plan, chars[0])[0]).toEqual(['teach', 'new', false]);
      expect(plan.counts.newItems).toBe(2);
    });

    it('takes ten characters whatever the length chosen for word sessions', () => {
      for (const over of [{ workLimit: 20 }, { workLimit: 60, newPerSession: 15 }, { newPerSession: 3 }]) {
        expect(order(write({ pool: list(chars, { outsidePlan: true }), settings: { ...DEFAULT_SESSION_SETTINGS, ...over } }))).toHaveLength(10);
      }
    });

    it('teaches nothing new when the reviews of the whole plan already fill tomorrow', () => {
      const busy = Array.from({ length: 60 }, (_, i) => char((0x6000 + i).toString(16)));
      const plan = write({ pool: [...list(chars), ...busy.map((itemId) => ({ itemId, available: true }))], states: statesOf(...busy.map((id) => reviewed(id, on(6, 1)))) });
      expect(plan.counts).toMatchObject({ tomorrowLoadFull: true, newItems: 0 });
      expect(order(plan)).toEqual(chars.slice(0, 10));
    });

    it('counts apart the unwritten characters that are not downloaded', () => {
      const pool = list(chars.slice(0, 3), { outsidePlan: true }).map((item, i) => ({ ...item, available: i > 1 }));
      const plan = write({ pool, events: [practice({ id: 'w', itemId: chars[0], occurredAt: on(8) })] });
      expect(plan.writing).toEqual({ unwritten: 2, unavailable: 1 });
    });

    it('plans the round again on another day, and lets the other writing sessions go on', () => {
      const session = (scope: SessionScope) => ({ mode: 'strokes' as const, scope, startedAt: on(8) });
      const lesson: SessionScope = { kind: 'topics', topicIds: ['lesson'] };
      expect(canResume(session(lesson), on(9), utcRule)).toBe(true);
      expect(canResume(session(lesson), on(9, 1), utcRule)).toBe(false);
      expect(canResume(session({ kind: 'all' }), on(9, 1), utcRule)).toBe(true);
    });

    it('teaches plan characters while the allowance lasts and goes on as free practice', () => {
      const plan = write({ pool: list(chars) });
      expect(plan.counts.newItems).toBe(8);
      expect(steps(plan, chars[7])[0]).toEqual(['teach', 'new', false]);
      expect(steps(plan, chars[8])[0]).toEqual(['teach', 'reteach', true]);
      expect(order(plan)).toEqual(chars.slice(0, 10));
    });

    it('rates a character already due and is never held back by reviews elsewhere', () => {
      const elsewhere = char('5b57');
      const plan = write({ pool: [...list(chars), { itemId: elsewhere, available: true }], states: statesOf(reviewed(chars[5], on(7)), reviewed(elsewhere, on(6))) });
      expect(plan.cards[0]).toEqual({ itemId: chars[5], intent: 'scheduled', reason: 'due-review' });
      expect(ofItem(plan.cards, elsewhere)).toEqual([]);
      expect(order(plan)).toHaveLength(10);
    });

    it('keeps a missed free character free when it comes back', () => {
      const plan = write({ pool: list(chars.slice(0, 1), { outsidePlan: true }) });
      const after = requeueAfterAgain(plan, 2, chars[0]);
      expect(after.cards.at(-1)).toEqual({ itemId: chars[0], intent: 'practice', reason: 'requeue', outsidePlan: true });
    });
  });

  it('leaves out items whose content is not available', () => {
    const plan = buildSession(input({
      pool: [{ itemId: word(1), available: false }, { itemId: word(2), available: true }],
      states: statesOf(reviewed(word(1), on(7)), reviewed(word(2), on(7))),
    }));
    expect(plan.cards).toEqual([{ itemId: word(2), intent: 'scheduled', reason: 'due-review' }]);
    expect(plan.leftOut).toEqual([{ itemId: word(1), reason: 'content-unavailable' }]);
  });
});

describe('determinism', () => {
  const scenario = () => {
    const due = words(1, 9);
    const met = words(20, 8);
    return input({
      mode: 'topic',
      scope: { kind: 'topics', topicIds: ['casa'] },
      pool: poolOf([...due, ...met, ...words(100, 6)], { topicIds: ['casa'] }),
      states: statesOf(...due.map((id, i) => reviewed(id, on(8) - i * HOUR)), ...met.map((id) => reviewed(id, on(9, 6)))),
      events: [exposure({ id: 'old', itemId: word(100), occurredAt: on(9, -3) })],
    });
  };

  it('gives equal plans for equal input, without Math.random', () => {
    const random = vi.spyOn(Math, 'random');
    expect(buildSession(scenario())).toEqual(buildSession(scenario()));
    expect(buildSession({ ...scenario(), shuffle: seededShuffle(7) })).toEqual(buildSession({ ...scenario(), shuffle: seededShuffle(7) }));
    expect(random).not.toHaveBeenCalled();
  });

  it('a seeded shuffle changes the order, never the content, when everything fits', () => {
    const plain = buildSession(scenario());
    const shuffled = buildSession({ ...scenario(), shuffle: seededShuffle(7) });
    const key = (card: PlannedCard) => `${card.itemId}|${card.intent}|${card.reason}`;
    expect(shuffled.cards.map(key).sort()).toEqual(plain.cards.map(key).sort());
    expect(shuffled.counts).toEqual(plain.counts);
    expect(shuffled.cards).not.toEqual(plain.cards);
  });

  it('reads today from the day rule, not the machine clock', () => {
    expect(buildSession(scenario()).today).toBe(TODAY);
    expect(buildSession({ ...scenario(), now: on(23, -1) }).today).toBe(YESTERDAY);
    expect(NOW).toBe(on(9));
  });
});

describe('Hoy opens easy and closes in another format', () => {
  const strength = (itemId: ItemId, stability: number) => ({ ...reviewed(itemId, on(7)), stability });

  it('opens with the three reviews best remembered and keeps the priority order after them', () => {
    const ids = words(1, 6);
    const stabilities = [2, 40, 3, 30, 4, 20];
    const states = statesOf(...ids.map((id, i) => strength(id, stabilities[i])));
    const reviews = (mode: 'today' | 'more-words') => buildSession(input({ mode, pool: poolOf(ids), states })).cards
      .filter((card) => card.intent === 'scheduled').map((card) => card.itemId);
    expect(reviews('today')).toEqual([word(2), word(4), word(6), word(1), word(3), word(5)]);
    expect(reviews('more-words')).toEqual(ids);
  });

  it('closes with practice of words already reviewed in the session, only in Hoy', () => {
    const ids = words(1, 6);
    const states = statesOf(...ids.map((id) => reviewed(id, on(7))));
    const plan = buildSession(input({ pool: poolOf(ids), states }));
    const closing = plan.cards.slice(-STUDY_RULES.closingCards);
    for (const card of closing) {
      expect(card).toMatchObject({ intent: 'practice', reason: 'closing' });
      const review = plan.cards.findIndex((other) => other.itemId === card.itemId && other.intent === 'scheduled');
      expect(review).toBeGreaterThanOrEqual(0);
      expect(plan.cards.indexOf(card) - review).toBeGreaterThan(1);
    }
    expect(buildSession(input({ mode: 'more-words', pool: poolOf(ids), states })).cards.some((card) => card.reason === 'closing')).toBe(false);
  });

  it('adds no closing to a short review, so an empty Hoy stays empty', () => {
    const ids = words(1, 3);
    expect(buildSession(input({ pool: poolOf(ids), states: statesOf(...ids.map((id) => reviewed(id, on(7)))) })).cards).toHaveLength(3);
    expect(buildSession(input({})).cards).toEqual([]);
  });

  it('does not repeat a missed closing card', () => {
    const ids = words(1, 6);
    const plan = buildSession(input({ pool: poolOf(ids), states: statesOf(...ids.map((id) => reviewed(id, on(7)))) }));
    const last = plan.cards.length - 1;
    expect(requeueAfterAgain(plan, last, plan.cards[last].itemId)).toBe(plan);
  });
});

describe('the first day back', () => {
  const ids = words(1, 40);
  const states = statesOf(...ids.map((id, i) => ({ ...reviewed(id, on(7, -2)), stability: 1 + i })));
  const backAfter = (days: number, extra: LearningEvent[] = []) =>
    buildSession(input({ pool: poolOf([...ids, ...words(100, 10)]), states, events: [...taughtAndPassed([word(1)], 9, -days), ...extra] }));

  it('is short and starts from the best remembered words after a week without practice', () => {
    const plan = backAfter(8);
    expect(plan.comeback).toBe(true);
    expect(plan.cards).toHaveLength(STUDY_RULES.comebackWorkLimit);
    expect(plan.cards.map((card) => card.itemId)).toEqual(ids.slice(-STUDY_RULES.comebackWorkLimit).reverse());
    expect(plan.leftOutCounts['work-limit']).toBe(ids.length - STUDY_RULES.comebackWorkLimit);
  });

  it('stays short for the rest of that day and ends the next one', () => {
    const today = practice({ id: 'today', itemId: word(40), occurredAt: on(8) });
    expect(backAfter(8, [today]).comeback).toBe(true);
    const tomorrow = buildSession(input({ pool: poolOf(ids), states, now: on(9, 1), events: [...taughtAndPassed([word(1)], 9, -8), today] }));
    expect(tomorrow.comeback).toBe(false);
  });

  it('leaves a normal session to someone who studies once a week', () => {
    expect(backAfter(7).comeback).toBe(false);
    expect(buildSession(input({ pool: poolOf(ids), states })).comeback).toBe(false);
  });
});

describe('starting pace', () => {
  const settings = { ...DEFAULT_SESSION_SETTINGS, growPace: true };
  const after = (days: number, overrides = {}) =>
    newBudget({ ...settings, ...overrides }, Array.from({ length: days }, (_, i) => practice({ id: `p${i}`, itemId: word(1), occurredAt: on(9, -1 - i) })), TODAY, 'today', 'word-meaning').cap;

  it('grows from five to the learner\'s own number over the first practice days', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 30].map((days) => after(days))).toEqual([5, 5, 6, 6, 8, 8, 10, 10]);
    expect(after(0, { todayNewPerDay: { 'word-meaning': 3, 'character-writing': 8 } })).toBe(3);
  });

  it('counts days with words, so weeks of Trazos neither raise the pace nor hide a return', () => {
    const strokes = Array.from({ length: 8 }, (_, i) => practice({ id: `s${i}`, itemId: characterItemId('你'), occurredAt: on(9, -1 - i) }));
    expect(newBudget(settings, strokes, TODAY, 'today', 'word-meaning').cap).toBe(5);
    const plan = buildSession(input({ pool: poolOf(words(1, 3)), events: [practice({ id: 'old', itemId: word(1), occurredAt: on(9, -20) }), ...strokes] }));
    expect(plan.comeback).toBe(true);
  });

  it('does not change during the day, nor in the other modes', () => {
    const today = [practice({ id: 'now', itemId: word(1), occurredAt: on(8) })];
    expect(newBudget(settings, today, TODAY, 'today', 'word-meaning').cap).toBe(5);
    expect(newBudget(settings, today, TODAY, 'more-words', 'word-meaning').cap).toBe(20);
    expect(newBudget(settings, today, TODAY, 'today', 'character-writing').cap).toBe(8);
  });
});

describe('a new word in the place of a known one', () => {
  const settings = { ...DEFAULT_SESSION_SETTINGS, todayNewPerDay: { 'word-meaning': 3, 'character-writing': 8 } };
  const base = input({ pool: poolOf(words(1, 6)), settings });

  it('takes the next word in order and keeps the day at its budget', () => {
    const plan = buildSession(base);
    const claimed = markAlreadyKnown(plan, 0, word(1));
    const next = nextNewItem(base, claimed.cards, 1)!;
    expect(next).toBe(word(4));
    const replaced = replaceKnown(claimed, 0, next);
    expect(replaced.cards[1]).toEqual({ itemId: word(4), intent: 'teach', reason: 'new' });
    expect(replaced.cards.filter((card) => card.reason === 'new')).toHaveLength(3);
    expect(replaced.cards.filter((card) => card.itemId === word(4)).map((card) => card.intent)).toEqual(['teach', 'practice']);
    expect(nextNewItem(base, replaced.cards, 1)).toBeNull();
  });

  it('counts what was already taught today and never offers a word met before', () => {
    const events = taughtAndPassed([word(9), word(2)], 7);
    const states = statesOf(fresh(word(2), TOMORROW));
    const plan = buildSession({ ...base, events, states });
    expect(plan.counts.newItems).toBe(1);
    const claimed = markAlreadyKnown(plan, 0, word(1));
    expect(nextNewItem({ ...base, events, states }, claimed.cards, 1)).toBe(word(3));
    expect(nextNewItem({ ...base, states, events: [...events, ...taughtAndPassed([word(8)], 8)] }, claimed.cards, 1)).toBeNull();
    expect(nextNewItem({ ...base, mode: 'word', scope: { kind: 'item', itemId: word(1) } }, claimed.cards, 1)).toBeNull();
  });
});

describe('summarizeSession', () => {
  it('tells a word seen for the first time from one taught again', () => {
    const lesson = (id: string, itemId: ItemId, sessionId: string, days: number) => ({ ...exposure({ id, itemId, occurredAt: on(9, days) }), sessionId });
    const events = [lesson('a', word(1), 'yesterday', -1), lesson('b', word(1), 'today', 0), lesson('c', word(2), 'today', 0), lesson('d', word(2), 'today', 0)];
    const items = summarizeSession(events, 'today', new Map()).items;
    expect(items.map(({ itemId, taught, firstSeen }) => ({ itemId, taught, firstSeen }))).toEqual([
      { itemId: word(1), taught: true, firstSeen: false },
      { itemId: word(2), taught: true, firstSeen: true },
    ]);
  });
});
