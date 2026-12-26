import { cleanup, fireEvent, screen, within } from '@solidjs/testing-library';
import { afterEach, expect, it, vi } from 'vitest';
import { at, exposure, review } from '@jiayou/learning/testing/scheduler';
import { wordItemId } from '@jiayou/learning/items';
import App from '../../src/App';
import { installLevelWords, levelWords, removeLevelWords } from '../../src/data/vocabulary';
import * as levelPacks from '../../src/utils/levelPacks';
import { vocabularyStore } from '../../src/stores/vocabularyStore';
import { FAVORITES, personalLists } from '../../src/stores/personalLists';
import { renderWithStore, testLearningStore } from '../fixtures/learningStore';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vocabularyStore.reset();
});

it('opens an empty report from home, preserves its URL and links to the characters', async () => {
  localStorage.setItem('hsk-installed-levels', '[1]');
  const { store, unmount } = renderWithStore(() => <App />);
  fireEvent.click(await screen.findByRole('button', { name: /Mi progreso/ }, { timeout: 5000 }));
  expect(location.pathname).toBe('/progreso');
  expect(screen.getByText('Por descubrir')).toBeVisible();
  expect(screen.getByRole('group', { name: 'Árboles por nivel' }).querySelectorAll('button')).toHaveLength(6);
  fireEvent.click(screen.getByRole('button', { name: 'Ver cifras' }));
  expect(location.pathname).toBe('/progreso/cifras');
  expect(screen.getByText(/Todavía no has escrito ningún carácter/)).toBeVisible();
  expect(screen.queryByText('Repasos que vienen')).toBeNull();
  unmount();
  renderWithStore(() => <App />, store);
  fireEvent.click(await screen.findByRole('button', { name: 'Ver tus caracteres' }, { timeout: 5000 }));
  expect(await screen.findByRole('heading', { name: 'Tus caracteres' })).toBeVisible();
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
  fireEvent.click(await screen.findByRole('button', { name: 'Ver cifras' }));
  expect(await screen.findByText(/1 de 2/)).toBeVisible();
  expect(screen.getByRole('button', { name: '1 palabra recordada', pressed: true })).toBeVisible();
  const steps = within(screen.getByRole('region', { name: 'Cómo recuerdas las palabras' }));
  expect(steps.getByRole('button', { name: /^Recordadas ?1$/ })).toBeVisible();
  fireEvent.click(steps.getByRole('button', { name: /^Firmes ?0$/ }));
  expect(steps.getByRole('status')).toHaveTextContent('Aguantan una semana sin repasar.');
  expect(screen.getByText(/Ayer te costó/)).toHaveTextContent(first.simplified);
  vocabularyStore.selectLists(['hsk-2']);
  expect(screen.getByText(/1 de 2/)).toBeVisible();
  expect(screen.getByRole('button', { name: '1 palabra recordada' })).toBeVisible();
  store.close();
});

it('counts words recalled in a list from a level that is not on the device, and loads the level for the map', async () => {
  history.replaceState(null, '', '/');
  localStorage.setItem('hsk-installed-levels', '[1]');
  const words = [{ ...levelWords(1)[0]!, id: 'word-of-hsk-3', level: 3 as const }];
  const store = testLearningStore();
  await store.init();
  const itemId = wordItemId(words[0]!.id);
  vi.spyOn(store, 'events').mockReturnValue([exposure({ id: 'a', itemId, occurredAt: at(0) })]);
  vi.spyOn(store, 'recalledItems').mockReturnValue(new Set([itemId]));
  const load = vi.spyOn(levelPacks, 'loadLevelWords').mockImplementation(async () => installLevelWords(3, words));
  try {
    renderWithStore(() => <App />, store);
    expect(await screen.findByRole('button', { name: 'HSK 3, 1 de 300 palabras vistas, 1 recordada' }, { timeout: 5000 })).toBeVisible();
    expect(load).toHaveBeenCalled();
  } finally {
    removeLevelWords(3);
    store.close();
  }
});
