import { effectiveItemEvents, liveEvents } from '../scheduler/index.ts';
import { itemKind } from '../items.ts';
import { STUDY_RULES, type ItemId, type LearningEvent, type LocalDay, type SessionMode } from '../types.ts';
import type { ItemKind, SessionSettings } from './types.ts';

export interface NewBudget {
  /** New items of the kind this mode may teach today. */
  cap: number;
  /** Items of the kind first taught today, retired ones too: the exposure happened. */
  taught: number;
  left: number;
}

/** Hoy's word cap on each of the first practice days while `growPace` is on. After them, the learner's own number. */
const STARTING_PACE = [5, 5, 6, 6, 8, 8] as const;

/** Days with word practice before today. Trazos alone says nothing about the pace or the recall of words. */
const wordDaysBefore = (events: readonly LearningEvent[], today: LocalDay): Set<LocalDay> =>
  new Set(liveEvents(events).flatMap((event) => (event.localDay < today && itemKind(event.itemId) === 'word-meaning' ? [event.localDay] : [])));

/** The local day of the item's first teaching exposure. Takes the item's events in replay order. */
export const firstTeachingDay = (ordered: readonly LearningEvent[]): LocalDay | null =>
  ordered.find((event) => event.type === 'exposure' && event.card.reason === 'teaching')?.localDay ?? null;

/** The new-item budget every count and every plan reads, so a screen never disagrees with the session. */
export const newBudget = (
  settings: SessionSettings, events: readonly LearningEvent[], today: LocalDay, mode: SessionMode, kind: ItemKind,
): NewBudget => {
  let cap = settings.newPerDay[kind];
  if (mode === 'today') {
    cap = Math.min(cap, settings.todayNewPerDay[kind]);
    if (settings.growPace && kind === 'word-meaning') {
      cap = Math.min(cap, STARTING_PACE[wordDaysBefore(events, today).size] ?? Infinity);
    }
  }
  const byItem = new Map<ItemId, LearningEvent[]>();
  for (const event of events) {
    if (itemKind(event.itemId) !== kind) continue;
    const list = byItem.get(event.itemId);
    if (list) list.push(event);
    else byItem.set(event.itemId, [event]);
  }
  let taught = 0;
  for (const [itemId, own] of byItem) if (firstTeachingDay(effectiveItemEvents(own, itemId)) === today) taught += 1;
  return { cap, taught, left: Math.max(0, cap - taught) };
};

/**
 * Whether today is the first day back after `comebackAfterDays` days without word practice. It looks at
 * the days before today, so every session of that day is short, not only the first.
 */
export const isComeback = (events: readonly LearningEvent[], today: LocalDay): boolean => {
  const last = [...wordDaysBefore(events, today)].sort().at(-1);
  if (last === undefined) return false;
  return (Date.parse(today) - Date.parse(last)) / 86_400_000 > STUDY_RULES.comebackAfterDays;
};
