import { render } from '@solidjs/testing-library';
import { describe, expect, it } from 'vitest';
import ActivityCalendar from '../src/components/ActivityCalendar';
import { topicCountsLine } from '../src/components/TopicProgress';

// Sunday 1 November 2026.
const today = new Date(2026, 10, 1, 12);
const rows = (container: HTMLElement) => container.querySelectorAll('button[aria-label], .border-dashed').length / 7;

describe('ActivityCalendar', () => {
  it('shows only this week before any practice', () => {
    const { container, getByText } = render(() => <ActivityCalendar activity={{}} today={today} />);
    expect(rows(container)).toBe(1);
    expect(getByText('Esta semana aún no has practicado')).toBeTruthy();
  });

  it('grows back to the week of the first practised day, up to seven', () => {
    const { container } = render(() => <ActivityCalendar activity={{ '2026-10-20': 3, '2026-11-01': 5 }} today={today} />);
    expect(rows(container)).toBe(2);
    const old = render(() => <ActivityCalendar activity={{ '2025-01-01': 1 }} today={today} />);
    expect(rows(old.container)).toBe(7);
  });

  it('counts days, not answers', () => {
    const { getByText } = render(() => <ActivityCalendar activity={{ '2026-10-27': 40, '2026-11-01': 5 }} today={today} />);
    expect(getByText('Esta semana has practicado 2 días')).toBeTruthy();
  });
});

describe('topicCountsLine', () => {
  it('names what the topic holds', () => {
    expect(topicCountsLine({ total: 9, recalled: 0, met: 0 })).toBe('9 palabras, sin empezar');
    expect(topicCountsLine({ total: 9, recalled: 0, met: 1 })).toBe('9 palabras, 1 vista');
    expect(topicCountsLine({ total: 12, recalled: 5, met: 8 })).toBe('5 de 12 recordadas');
    expect(topicCountsLine({ total: 3, recalled: 3, met: 3 })).toBe('3 palabras, todas recordadas');
  });
});
