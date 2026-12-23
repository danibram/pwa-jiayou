import { addLocalDays, pendingToday, type LocalDayRule } from '../scheduler/index.ts';
import type { LocalDay, SchedulerState, Timestamp } from '../types.ts';
import type { ItemStatus } from './status.ts';
import { memoryStep } from './steps.ts';

export interface ProgressSummary {
  total: number;
  fresh: number;
  learning: number;
  mastered: number;
  /** Of the learning ones, how many are on each step. The rest have no recall on a later day yet. Words recalled in lists count. */
  recalled: number;
  firm: number;
  /** A scheduled Again in the last 30 days not yet followed by two passes. */
  weak: number;
  /** Comes due later today, not counting what is due now. */
  laterToday: number;
  /** Comes due tomorrow, by the calendar. */
  tomorrow: number;
  /** The first day after tomorrow with reviews, when nothing is due today or tomorrow. */
  nextDay: { day: LocalDay; count: number } | null;
  /** Not studied here yet but met elsewhere, e.g. a character known from a word. Counted in learning. */
  metElsewhere: number;
}

/**
 * How many of these items come up on each of the next `days` days, today first. What is overdue counts
 * for today, and each item once, on its next review. A word taught today waits for the day it becomes eligible.
 */
export const reviewForecast = (states: Iterable<SchedulerState>, now: Timestamp, rule: LocalDayRule, days = 7): { day: LocalDay; count: number }[] => {
  const today = rule.localDay(now);
  const forecast = Array.from({ length: days }, (_, i) => ({ day: addLocalDays(today, i), count: 0 }));
  for (const state of states) {
    const day = state.state === 'new' ? state.eligibleFrom : rule.localDay(state.dueAt);
    if (day === null) continue;
    const slot = day <= today ? forecast[0] : forecast.find((entry) => entry.day === day);
    // Reviewed today and due again before midnight: Hoy leaves it for tomorrow.
    if (slot === forecast[0] && state.state === 'review' && !pendingToday(state, now, rule)) forecast[1].count++;
    else if (slot) slot.count++;
  }
  return forecast;
};

/**
 * The Home bar and the next-review line for these items. Weak items also count as learning; a word
 * taught today and waiting for its first rating counts for the day it becomes eligible. Days come
 * from `rule`, the same local day every other count uses.
 */
export const summarizeProgress = (
  items: readonly { status: ItemStatus; state: SchedulerState | null; recalled: boolean }[],
  now: Timestamp,
  rule: LocalDayRule,
): ProgressSummary => {
  const today = rule.localDay(now);
  const tomorrow = addLocalDays(today, 1);
  const summary: ProgressSummary = { total: items.length, fresh: 0, learning: 0, mastered: 0, recalled: 0, firm: 0, weak: 0, laterToday: 0, tomorrow: 0, nextDay: null, metElsewhere: 0 };
  const later: LocalDay[] = [];
  for (const { status, state, recalled } of items) {
    if (status === 'new' && !recalled) {
      summary.fresh++;
      continue;
    }
    if (status === 'mastered') summary.mastered++;
    else summary.learning++;
    const step = memoryStep(status, state, recalled);
    if (step === 'recalled' || step === 'firm') summary[step]++;
    if (status === 'weak') summary.weak++;
    if (!state || pendingToday(state, now, rule)) continue;
    const day = state.state === 'new' ? state.eligibleFrom : rule.localDay(state.dueAt);
    if (day === null) continue;
    if (day <= today) summary.laterToday++;
    else if (day === tomorrow) summary.tomorrow++;
    else later.push(day);
  }
  if (summary.laterToday === 0 && summary.tomorrow === 0 && later.length > 0) {
    const first = later.reduce((a, b) => (b < a ? b : a));
    summary.nextDay = { day: first, count: later.filter((day) => day === first).length };
  }
  return summary;
};
