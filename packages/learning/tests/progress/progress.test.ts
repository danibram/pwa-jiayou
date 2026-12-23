import { describe, expect, it } from 'vitest';
import { activityStreak, memoryStep, reviewForecast, stepsUp, summarizeProgress } from '../../src/progress/index.ts';
import { createScheduler, DEFAULT_SCHEDULER_CONFIG, rebuildItem } from '../../src/scheduler/index.ts';
import type { LearningEvent, LocalDay, SchedulerState } from '../../src/types.ts';
import { at, exposure, practice, review, utcRule, voided, WORD } from '../scheduler/fixtures.ts';

describe('activityStreak', () => {
  it('counts days in a row up to today, or up to yesterday before today is practised', () => {
    expect(activityStreak({ '2026-03-29': 2, '2026-03-28': 1, '2026-03-27': 5 }, '2026-03-29').days).toBe(3);
    expect(activityStreak({ '2026-03-28': 1, '2026-03-27': 5 }, '2026-03-29')).toEqual({ days: 2, freezes: 1, saved: [] });
    expect(activityStreak({}, '2026-03-29')).toEqual({ days: 0, freezes: 0, saved: [] });
  });

  it('crosses the spring DST change by calendar days', () => {
    // Europe/Madrid moves to summer time on 2026-03-29; the streak counts labels, not hours.
    expect(activityStreak({ '2026-03-30': 1, '2026-03-29': 1, '2026-03-28': 1 }, '2026-03-30').days).toBe(3);
  });

  const march = (...days: number[]) => Object.fromEntries(days.map((day) => [`2026-03-${String(day).padStart(2, '0')}`, 1]));
  const span = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const on = (day: number) => `2026-03-${String(day).padStart(2, '0')}` as LocalDay;

  it('covers a missed day with a freeze, which does not add to the streak', () => {
    expect(activityStreak(march(1, 2, 4), on(4))).toEqual({ days: 3, freezes: 0, saved: [on(3)] });
    // Without a freeze left, the next missed day ends it and the streak starts over.
    expect(activityStreak(march(1, 2, 4), on(6))).toEqual({ days: 0, freezes: 0, saved: [] });
    expect(activityStreak(march(1, 2, 4, 6), on(6))).toEqual({ days: 1, freezes: 1, saved: [] });
  });

  it('earns a freeze every seven practised days, two at most', () => {
    expect(activityStreak(march(...span(1, 6)), on(6)).freezes).toBe(1);
    expect(activityStreak(march(...span(1, 7)), on(7)).freezes).toBe(2);
    expect(activityStreak(march(...span(1, 21)), on(21)).freezes).toBe(2);
    expect(activityStreak(march(...span(1, 7), 10), on(10))).toEqual({ days: 8, freezes: 0, saved: [on(8), on(9)] });
  });

  it('spends nothing on today before it is practised', () => {
    expect(activityStreak(march(1, 2), on(3))).toEqual({ days: 2, freezes: 1, saved: [] });
  });
});

describe('summarizeProgress', () => {
  it('splits statuses and places the next reviews on local days', async () => {
    const scheduler = await createScheduler(DEFAULT_SCHEDULER_CONFIG);
    const rated = (dueAt: number, state: 'review' | 'learning' = 'review'): SchedulerState =>
      ({ ...scheduler.apply(scheduler.newState(WORD), 'good', at(0)), state, dueAt }) as SchedulerState;
    const now = at(10, 8);
    const items = [
      { status: 'new' as const, state: null, recalled: false },
      // A review due tonight is already today's work; a short step due tonight comes later today.
      { status: 'review' as const, state: rated(at(10, 20)), recalled: true },
      { status: 'learning' as const, state: rated(at(10, 20), 'learning'), recalled: false },
      { status: 'weak' as const, state: rated(at(11, 9)), recalled: true },
      { status: 'mastered' as const, state: rated(at(14, 9)), recalled: true },
    ];
    expect(summarizeProgress(items, now, utcRule)).toMatchObject({ total: 5, fresh: 1, learning: 3, mastered: 1, recalled: 2, firm: 0, weak: 1, laterToday: 1, tomorrow: 1, nextDay: null });
    const later = summarizeProgress(items.slice(4), now, utcRule);
    expect(later.nextDay).toEqual({ day: utcRule.localDay(at(14)), count: 1 });
  });
});

describe('memory steps', () => {
  const state = (stability: number) => ({ state: 'review', stability }) as SchedulerState;

  it('goes from learning to mastered, and a weak word is never firm', () => {
    expect(memoryStep('new', null, false)).toBe('new');
    expect(memoryStep('review', state(4), false)).toBe('learning');
    expect(memoryStep('review', state(6.9), true)).toBe('recalled');
    expect(memoryStep('review', state(7), true)).toBe('firm');
    expect(memoryStep('mastered', state(21), true)).toBe('mastered');
    expect(memoryStep('weak', state(12), true)).toBe('recalled');
  });

  it('names the words a session moved up, once, and none after a miss', async () => {
    const scheduler = await createScheduler(DEFAULT_SCHEDULER_CONFIG);
    const rebuild = (events: readonly LearningEvent[], itemId: typeof WORD) => rebuildItem(events, itemId, scheduler, new Map());
    const rate = (day: number, rating: 'good' | 'again' = 'good') =>
      ({ ...review({ id: `r${day}`, itemId: WORD, configId: scheduler.configId, occurredAt: at(day), rating }), sessionId: `s${day}` });
    const taught = [exposure({ id: 't', itemId: WORD, occurredAt: at(0) }), practice({ id: 'p', itemId: WORD, occurredAt: at(0, 1) })];
    const log = [...taught, rate(1), rate(5), rate(20)];
    const up = (events: LearningEvent[], day: number) => stepsUp(events, `s${day}`, utcRule.localDay(at(day)), rebuild);
    expect(up(log.slice(0, 3), 1)).toEqual([{ itemId: WORD, to: 'recalled' }]);
    expect(up(log.slice(0, 4), 5)).toEqual([{ itemId: WORD, to: 'firm' }]);
    expect(up(log, 20)).toEqual([{ itemId: WORD, to: 'mastered' }]);
    expect(up([...taught, rate(1, 'again')], 1)).toEqual([]);
    expect(up([...log.slice(0, 4), rate(12, 'again')], 12)).toEqual([]);
    // A session keeps the step it earned, and not the one a later session earned.
    expect(up(log, 1)).toEqual([{ itemId: WORD, to: 'recalled' }]);
    // Undone: the session moved nothing.
    expect(up([...log, voided({ id: 'v', itemId: WORD, targetEventId: 'r20', occurredAt: at(20, 1) })], 20)).toEqual([]);
  });
});

describe('reviewForecast', () => {
  const state = (over: Partial<SchedulerState>) => ({ state: 'review', dueAt: at(0), lastReviewAt: at(0) - 5 * 86_400_000, eligibleFrom: null, ...over }) as SchedulerState;

  it('puts each item on its next day, the overdue ones on today, and leaves out what comes later', () => {
    const now = at(0, 12);
    const today = utcRule.localDay(now);
    const forecast = reviewForecast([
      state({ dueAt: at(-3) }),
      state({ dueAt: at(2) }),
      state({ dueAt: at(2, 20) }),
      state({ dueAt: at(9) }),
      state({ state: 'new', eligibleFrom: utcRule.localDay(at(1)) }),
      state({ state: 'new', eligibleFrom: null }),
      // Already reviewed today: Hoy shows it tomorrow.
      state({ dueAt: at(0, 23), lastReviewAt: at(0, 1) }),
    ], now, utcRule);
    expect(forecast[0].day).toBe(today);
    expect(forecast.map((entry) => entry.count)).toEqual([1, 2, 2, 0, 0, 0, 0]);
  });
});
