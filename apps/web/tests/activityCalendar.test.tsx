import { fireEvent, render } from '@solidjs/testing-library';
import { describe, expect, it } from 'vitest';
import ActivityCalendar from '../src/components/ActivityCalendar';
import { characterItemId } from '@jiayou/learning/items';
import { exposure, practice, voided } from '@jiayou/learning/testing/scheduler';
import { activityByDay, activityStreak } from '@jiayou/learning/progress';

// Sunday 1 November 2026, noon.
const today = '2026-11-01';

/** A learner's day log: a four-day streak and older gaps. */
const sample = {
  '2026-09-14': 12,
  '2026-10-05': 3,
  '2026-10-20': 40,
  '2026-10-21': 1,
  '2026-10-29': 8,
  '2026-10-30': 22,
  '2026-10-31': 5,
  '2026-11-01': 17,
};

describe('activity calendar and streak', () => {
  it('count the same days', () => {
    expect(activityStreak(sample, '2026-11-01').days).toBe(4);
    const view = render(() => <ActivityCalendar activity={sample} today={today} events={[]} />);
    expect(view.getByText('Esta semana has practicado 4 días')).toBeTruthy();
  });

  it('count nothing for an empty log', () => {
    expect(activityStreak({}, '2026-11-01').days).toBe(0);
  });
});

it('counts distinct words and characters and ignores an undone attempt', () => {
  const localDay = '2026-11-01' as const;
  const events = [
    exposure({ id: 'one', occurredAt: 1, localDay }),
    practice({ id: 'two', occurredAt: 2, localDay }),
    practice({ id: 'three', occurredAt: 3, localDay, itemId: characterItemId('水') }),
    practice({ id: 'four', occurredAt: 4, localDay, itemId: characterItemId('火') }),
    voided({ id: 'undo', occurredAt: 5, localDay, targetEventId: 'four', itemId: characterItemId('火') }),
  ];
  const view = render(() => <ActivityCalendar activity={activityByDay(events)} events={events} today={today} />);
  fireEvent.click(view.getByRole('button', { name: /Hoy,.*1 palabra · 1 carácter/ }));
  expect(view.getByRole('status')).toHaveTextContent('1 palabra · 1 carácter');
  expect(view.getByText('1 día de práctica en total')).toBeVisible();
});

it('treats a saved day as rest even when it bridges two active days', () => {
  const activity = { '2026-03-28': 3, '2026-03-30': 10 };
  const streak = activityStreak(activity, '2026-03-30');
  const view = render(() => <ActivityCalendar activity={activity} events={[]} streak={streak} today="2026-03-30" />);
  expect(view.getByText(/Hoy has retomado/)).toBeVisible();
  fireEvent.click(view.getByRole('button', { name: /domingo, 29 de marzo.*comodín/ }));
  expect(view.getByRole('status')).toHaveTextContent('Un comodín mantuvo tu racha.');
  expect(view.getByText('2 días de práctica')).toBeVisible();
  expect(view.container.querySelectorAll('.practice-ink')).toHaveLength(2);
});
