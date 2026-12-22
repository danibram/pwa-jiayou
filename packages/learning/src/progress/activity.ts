import { addLocalDays, liveEvents } from '../scheduler/index.ts';
import type { LearningEvent, LocalDay } from '../types.ts';

/** Exposures and answers per local day, voided ones left out: the activity calendar's log. */
export const activityByDay = (events: readonly LearningEvent[]): Record<LocalDay, number> => {
  const days: Record<LocalDay, number> = {};
  for (const event of liveEvents(events)) days[event.localDay] = (days[event.localDay] ?? 0) + 1;
  return days;
};

/** A streak survives a missed day while it has a freeze. */
export interface Streak {
  /** Practised days since the streak began. A saved day keeps the streak and does not add to it. */
  days: number;
  /** Freezes left for the next missed days. */
  freezes: number;
  /** Missed days of this streak that a freeze covered, oldest first. */
  saved: readonly LocalDay[];
}

/** One freeze to start with, another every seven practised days, two at most. */
const FREEZES = { start: 1, max: 2, every: 7 } as const;
const NO_STREAK: Streak = { days: 0, freezes: 0, saved: [] };

/**
 * The streak of days with any practice, words or characters, up to today. Today without practice yet
 * neither breaks it nor spends a freeze. It is read from the calendar's log and nothing is stored, so
 * the streak and the calendar always agree, on every device.
 */
export const activityStreak = (activity: Readonly<Record<string, number>>, today: LocalDay): Streak => {
  const practised = (day: LocalDay) => (activity[day] ?? 0) > 0;
  const first = (Object.keys(activity) as LocalDay[]).filter((day) => practised(day) && day <= today).sort()[0];
  let streak = NO_STREAK;
  if (first === undefined) return streak;
  for (let day = first; day <= today; day = addLocalDays(day, 1)) {
    if (practised(day)) {
      const days = streak.days + 1;
      const freezes = days === 1 ? FREEZES.start : days % FREEZES.every === 0 ? Math.min(FREEZES.max, streak.freezes + 1) : streak.freezes;
      streak = { ...streak, days, freezes };
    } else if (day < today) {
      streak = streak.freezes > 0 ? { ...streak, freezes: streak.freezes - 1, saved: [...streak.saved, day] } : NO_STREAK;
    }
  }
  return streak;
};
