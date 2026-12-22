import { fireEvent, screen } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { expect, it, vi } from 'vitest';
import { at, review } from '@jiayou/learning/testing/scheduler';
import RecallCard from '../../src/components/learning/RecallCard';
import { meaningSelection, sessionActions, view } from '../learning/components/fixtures';
import { renderWithStore, testLearningStore } from '../fixtures/learningStore';

it('explains the first meaning review without changing the controls', () => {
  const selection = meaningSelection();
  const [current, setView] = createSignal(view({ selection }));
  const actions = sessionActions();
  const store = testLearningStore();
  const events = vi.spyOn(store, 'events').mockReturnValue([]);
  const mount = () => renderWithStore(() => <RecallCard exercise={selection.exercise} view={current()} actions={actions} allowEasy={false} />, store);
  const { unmount } = mount();
  expect(screen.getByText(/marca Olvidada/)).toBeVisible();
  fireEvent.click(screen.getByText('Mostrar respuesta'));
  expect(actions.reveal).toHaveBeenCalledOnce();
  setView(view({ selection, revealed: true }));
  expect(screen.queryByText(/marca Olvidada/)).toBeNull();
  unmount();
  events.mockReturnValue([review({ id: 'earlier', occurredAt: at(1), configId: 'scheduler-config:sha256:test', rating: 'good' })]);
  setView(view({ selection }));
  mount();
  expect(screen.queryByText(/marca Olvidada/)).toBeNull();
  store.close();
});
