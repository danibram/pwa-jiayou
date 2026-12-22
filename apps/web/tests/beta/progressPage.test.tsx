import { cleanup, fireEvent, screen, within } from '@solidjs/testing-library';
import { afterEach, expect, it, vi } from 'vitest';
import { at, exposure, review } from '@jiayou/learning/testing/scheduler';
import { wordItemId } from '@jiayou/learning/items';
import App from '../../src/App';
import { levelWords } from '../../src/data/vocabulary';
import { vocabularyStore } from '../../src/stores/vocabularyStore';
import { FAVORITES, personalLists } from '../../src/stores/personalLists';
import { renderWithStore, testLearningStore } from '../fixtures/learningStore';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vocabularyStore.reset();
});

it('opens an empty report from home, preserves its URL and links to the plan', async () => {
  localStorage.setItem('hsk-installed-levels', '[1]');
  const { store, unmount } = renderWithStore(() => <App />);
  fireEvent.click(await screen.findByRole('button', { name: /Mi progreso/ }, { timeout: 5000 }));
  expect(location.pathname).toBe('/progreso');
  expect(screen.getByText(/primer repaso/)).toBeVisible();
  expect(screen.queryByText(/0 de 0/)).toBeNull();
  unmount();
  renderWithStore(() => <App />, store);
  fireEvent.click(await screen.findByRole('button', { name: 'Mi plan' }, { timeout: 5000 }));
  expect(screen.getByRole('region', { name: 'Mi plan' })).toBeVisible();
  store.close();
});

it('keeps past recall when a level changes and counts a favourite only once', async () => {
  history.replaceState(null, '', '/progreso');
  localStorage.setItem('hsk-installed-levels', '[1]');
  const first = levelWords(1)[0]!;
  personalLists.save(first.id, new Set([FAVORITES]), []);
  const itemId = wordItemId(first.id);
  const store = testLearningStore({ clock: () => at(2, 12) });
  await store.init();
  vi.spyOn(store, 'events').mockReturnValue([
    exposure({ id: 'a', itemId, occurredAt: at(0) }),
    review({ id: 'b', itemId, rating: 'again', occurredAt: at(1), configId: 'scheduler-config:sha256:test' }),
    review({ id: 'c', itemId, rating: 'good', occurredAt: at(2), configId: 'scheduler-config:sha256:test' }),
  ]);
  vi.spyOn(store, 'recalledItems').mockReturnValue(new Set([itemId]));
  vi.spyOn(store, 'status').mockImplementation(id => id === itemId ? 'review' : 'new');
  renderWithStore(() => <App />, store);
  expect(await screen.findByText(/1 de 2/)).toBeVisible();
  const total = within(screen.getByRole('region', { name: 'Plan actual' }));
  expect(total.getByText('1 recordada')).toBeVisible();
  expect(screen.getByText(/Ayer te costó/)).toHaveTextContent(first.simplified);
  vocabularyStore.selectLists(['hsk-2']);
  expect(screen.getByText(/1 de 2/)).toBeVisible();
  store.close();
});
