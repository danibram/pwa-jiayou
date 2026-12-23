import { describe, expect, it } from 'vitest';
import { firstRecalls, newlyRecalled, recalledItems, recallSummary } from '../../src/progress/index.ts';
import { at, exposure, practice, review, utcRule, voided } from '../scheduler/fixtures.ts';
import { createScheduler, DEFAULT_SCHEDULER_CONFIG, rebuildItem } from '../../src/scheduler/index.ts';
import type { AttemptAction, Exercise, ItemId, LearningEvent, Rating } from '../../src/types.ts';

const word = (n: number): ItemId => `word-meaning:w${n}`;
const teach = (n: number, day = 0) => exposure({ id: 'teach'+n+day, itemId: word(n), occurredAt: at(day) });
const rate = (n: number, rating: Rating, day = 1, hour = 1) => {
  const event = review({ id: [n, day, hour].join('-'), itemId: word(n), occurredAt: at(day, hour), rating, configId: 'scheduler-config:sha256:test' });
  if (event.type !== 'scheduled-review') throw Error();
  return event;
};
const hint: AttemptAction = { type: 'hint', at: at(1), hint: { kind: 'pinyin', revealsAnswer: false } };

it('counts two of four, even across sessions, after a retry, a hint and an undo', () => {
  const fifth = rate(5, 'good');
  const log = [teach(1), teach(2), teach(3), teach(4), teach(5), rate(1, 'good'), rate(2, 'hard'), rate(3, 'again'),
    { ...rate(3, 'good', 1, 2), sessionId: 'retry' }, { ...rate(4, 'good'), actions: [hint] }, fifth,
    voided({ id: 'undo', itemId: word(5), targetEventId: fifth.id, occurredAt: at(2) })];
  const rows = firstRecalls(log.reverse());
  expect(recallSummary(rows)).toEqual({ recalled: 2, total: 4 });
  expect(rows.some(r => r.sessionId === 'retry')).toBe(false);
  expect(log[0]?.type).toBe('attempt-voided');
});

it('keeps a topic review, skips practice before review, claims, new words, invalid attempts and strokes', () => {
  const good = rate(1,'good');
  const log: LearningEvent[] = [teach(1), teach(2), teach(3), teach(4), teach(5),
    { ...good, sessionMode: 'topic' }, good,
    practice({ id: 'early', itemId: word(2), occurredAt: at(1) }), rate(2,'good'),
    { ...rate(3,'good'), basis: 'already-known', rating: 'good', evaluation: { outcome: 'correct' } },
    teach(4, 1), rate(4,'good'), rate(6,'good'),
    { ...rate(5,'good'), type: 'invalid-attempt', evaluation: { outcome: 'invalid', reason: 'technical-error' } },
    { ...teach(8), itemId: 'character-writing:char-8' }, { ...rate(8,'good'), itemId: 'character-writing:char-8' }];
  expect(firstRecalls(log).map(row => row.itemId)).toEqual([word(1)]);
});

it('uses recorded local days and compares the previous eligible review across a break', () => {
  const rows = firstRecalls([teach(1), rate(1,'again'), rate(1,'good',1,2), rate(1,'easy',4), rate(1,'good',8)]);
  expect(rows[1]?.recoveredFrom).toBe('2026-01-02');
  expect(rows[2]?.recoveredFrom).toBeUndefined();
  expect(recallSummary(rows, '2026-01-08')).toEqual({ recalled: 1, total: 2 });
  expect(recallSummary(rows, '2026-01-09')).toEqual({ recalled: 2, total: 2 });
  expect(recallSummary(rows, '2026-01-20')).toEqual({ recalled: 0, total: 0 });
  expect(firstRecalls([teach(1), { ...rate(1,'good'), localDay: '2026-01-01' }])).toEqual([]);
});

it('ignores a hint requested after revealing the answer', () => {
  expect(firstRecalls([teach(1), { ...rate(1,'good'), actions: [{type: 'reveal', at: at(1)}, hint] }])[0]?.recalled).toBe(true);
});

describe('words recalled in lists', () => {
  const practised = (n: number, day: number, outcome: 'correct' | 'incorrect' = 'correct', exercise: Partial<Exercise> = {}) => {
    const event = practice({ id: `p${n}-${day}`, itemId: word(n), occurredAt: at(day, 1), outcome });
    if (event.type !== 'practice') throw Error();
    return { ...event, exercise: { ...event.exercise, ...exercise } };
  };

  it('counts a word recalled unaided on another day without a review, and keeps it out of the weekly score', () => {
    const log = [teach(1), practised(1, 1)];
    expect([...recalledItems(log)]).toEqual([word(1)]);
    expect(firstRecalls(log)).toEqual([]);
    expect([...recalledItems([teach(1), practised(1, 1, 'correct', { cue: 'gloss', skill: 'production' })])]).toEqual([word(1)]);
  });

  it('does not count the first day, options, sound alone, a miss, a hint or a second try of the day', () => {
    expect(recalledItems([teach(1), practised(1, 0)]).size).toBe(0);
    expect(recalledItems([teach(1), practised(1, 1, 'correct', { format: 'multiple-choice', grading: 'automatic' })]).size).toBe(0);
    expect(recalledItems([teach(1), practised(1, 1, 'correct', { cue: 'audio', skill: 'listening' })]).size).toBe(0);
    expect(recalledItems([teach(1), practised(1, 1, 'incorrect'), { ...practised(1, 1), id: 'again', occurredAt: at(1, 2) }]).size).toBe(0);
    expect(recalledItems([teach(1), { ...practised(1, 1), actions: [hint] }]).size).toBe(0);
  });

  it('names the words a session recalled for the first time', async () => {
    const scheduler = await createScheduler(DEFAULT_SCHEDULER_CONFIG);
    const rebuild = (log: readonly LearningEvent[], itemId: ItemId) => rebuildItem(log, itemId, scheduler, new Map());
    const inSession = (event: LearningEvent, sessionId: string) => ({ ...event, sessionId });
    const log = [teach(1), teach(2), inSession(practised(1, 1), 'first'), inSession(practised(1, 2), 'second'), inSession(practised(2, 2), 'second')];
    const today = utcRule.localDay(at(2));
    expect(newlyRecalled(log, 'first', today, rebuild)).toEqual([word(1)]);
    expect(newlyRecalled(log, 'second', today, rebuild)).toEqual([word(2)]);
  });
});
