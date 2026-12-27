import { fireEvent, render } from '@solidjs/testing-library';
import { describe, expect, it } from 'vitest';
import ActivityCalendar from '../src/components/ActivityCalendar';
import { topicCountsLine } from '../src/components/TopicProgress';

// Sunday 1 November 2026.
const today = '2026-11-01';

describe('ActivityCalendar', () => {
  it('shows the current month and keeps future dates out of the tab order', () => {
    const view = render(() => <ActivityCalendar activity={{}} events={[]} today={today} />);
    expect(view.getByText('noviembre de 2026')).toBeTruthy();
    expect(view.getByText('30')).toBeTruthy();
    expect(view.container.querySelectorAll('button.practice-date')).toHaveLength(1);
    expect(view.getByLabelText('Mes anterior')).toBeDisabled();
    expect(view.getByLabelText('Mes siguiente')).toBeDisabled();
    expect(view.getByText('Tu próxima sesión aparecerá aquí')).toBeTruthy();
  });

  it('reaches the first active month across year boundaries and counts leap days', () => {
    const view = render(() => <ActivityCalendar activity={{ '2024-02-29': 7, '2025-01-01': 5 }} events={[]} today="2025-01-01" />);
    const previous = view.getByLabelText('Mes anterior');
    for (let n = 0; n < 11; n++) fireEvent.click(previous);
    expect(previous).toBeDisabled();
    expect(view.getByText('febrero de 2024')).toBeTruthy();
    expect(view.container.querySelectorAll('button.practice-date')).toHaveLength(29);
    fireEvent.click(view.getByText('Volver al mes actual'));
    expect(view.getByText('enero de 2025')).toBeTruthy();
  });

  it('counts days, not answers', () => {
    const { getByText } = render(() => <ActivityCalendar activity={{ '2026-10-27': 40, '2026-11-01': 5 }} today={today} events={[]} />);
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
