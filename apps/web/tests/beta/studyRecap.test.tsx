import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, it, vi } from 'vitest';
import SessionSummary from '../../src/components/learning/summary/SessionSummary';
import { levelWords } from '../../src/data/vocabulary';
import { wordItemId } from '@jiayou/learning/items';
import { at, exposure, review } from '@jiayou/learning/testing/scheduler';
import { firstRecalls } from '@jiayou/learning/progress';

const base = {
  recorded: { 'scheduled-review': 0, practice: 0, exposure: 1, 'invalid-attempt': 0 },
  items: [], dueTomorrow: 0, nextDueAt: null, newWords: { taught: 1, budget: 5 }, onClose: vi.fn(),
};

it('avoids promising an unplanned review and keeps another round secondary in Hoy', () => {
  render(() => <SessionSummary {...base} todaySession onPractice={vi.fn()} practiceCount={5} />);
  expect(screen.queryByText(/Mañana te|Hasta mañana/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Volver al inicio' })).toHaveClass('btn-ink');
  expect(screen.getByRole('button', { name: /Otra ronda/ })).toHaveClass('btn-ghost');
});

it('shows the first reviews of this session and a single recovered word', () => {
  const itemId = wordItemId(levelWords(1)[0]!.id);
  const configId = 'scheduler-config:sha256:test' as const;
  const rows = firstRecalls([
    exposure({ id: 'a', itemId, occurredAt: at(0) }),
    review({ id: 'b', itemId, configId, occurredAt: at(1), rating: 'again' }),
    { ...review({ id: 'c', itemId, configId, occurredAt: at(3), rating: 'good' }), sessionId: 'last' },
    { ...review({ id: 'd', itemId, configId, occurredAt: at(3, 1), rating: 'again' }), sessionId: 'retry' },
  ]);
  const open = vi.fn();
  render(() => <SessionSummary {...base} todaySession onProgress={open} recalls={rows.filter(row => row.sessionId === 'last')} />);
  expect(screen.getByText(/1 de 1/)).toBeVisible();
  expect(screen.getAllByText(/La última vez te costó/)).toHaveLength(1);
  fireEvent.click(screen.getByText('Ver mi progreso'));
  expect(open).toHaveBeenCalledOnce();
});

it('prioritizes unfinished work in Hoy over extra practice', () => {
  const next = vi.fn();
  render(() => <SessionSummary {...base} todaySession onContinueToday={next} onPractice={vi.fn()} practiceCount={5} />);
  expect(screen.queryByText(/Otra ronda/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Continuar con Hoy' }));
  expect(next).toHaveBeenCalledOnce();
});
