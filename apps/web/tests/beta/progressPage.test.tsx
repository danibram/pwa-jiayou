import { cleanup, fireEvent, screen, within } from '@solidjs/testing-library';
import { afterEach, expect, it, vi } from 'vitest';
import { at, exposure, practice, review, voided } from '@jiayou/learning/testing/scheduler';
import type { LearningEvent } from '@jiayou/learning/types';
import { characterItemId, wordItemId } from '@jiayou/learning/items';
import App from '../../src/App';
import { levelWords, removeLevelWords } from '../../src/data/vocabulary';
import hsk3 from '../../src/data/vocabulary/hsk3.json';
import { characterStore } from '../../src/stores/characterStore';
import { vocabularyStore } from '../../src/stores/vocabularyStore';
import { FAVORITES, personalLists } from '../../src/stores/personalLists';
import { renderWithStore, testLearningStore } from '../fixtures/learningStore';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vocabularyStore.reset();
  characterStore.reset();
});

it('opens an empty report from home, preserves its URL and links to the characters', async () => {
  localStorage.setItem('hsk-installed-levels', '[1]');
  const { store, unmount } = renderWithStore(() => <App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Progreso' }, { timeout: 5000 }));
  expect(location.pathname).toBe('/progreso');
  expect(screen.getByRole('button', { name: 'Progreso', current: 'page' })).toBeVisible();
  const totals = screen.getByRole('region', { name: 'Mi progreso' });
  expect(totals).toHaveTextContent('Palabras0 de 5049Recordadas');
  expect(totals).toHaveTextContent('Caracteres0 de 6500Escritos de memoria');
  expect(screen.queryByRole('button', { name: 'Volver' })).toBeNull();
  expect(screen.queryByText(/días? de práctica/)).toBeNull();
  expect(screen.queryByText(/Racha de/)).toBeNull();
  expect(screen.getByText('Por descubrir')).toBeVisible();
  expect(screen.getByText('174 caracteres en este nivel')).toBeVisible();
  expect(screen.getByText(/La semilla aparece/)).toBeVisible();
  expect(screen.queryByText(/0 palabras recordadas/)).toBeNull();
  expect(screen.queryByRole('group', { name: 'Filtrar caracteres' })).toBeNull();
  expect(screen.getByRole('group', { name: 'Árboles por nivel' }).querySelectorAll('button')).toHaveLength(6);
  fireEvent.click(screen.getByRole('button', { name: 'Ver cifras' }));
  expect(location.pathname).toBe('/progreso/cifras');
  expect(screen.queryByRole('navigation', { name: 'Secciones' })).toBeNull();
  expect(screen.getByText(/Todavía no has escrito ningún carácter/)).toBeVisible();
  expect(screen.queryByText('Repasos que vienen')).toBeNull();
  unmount();
  renderWithStore(() => <App />, store);
  fireEvent.click(await screen.findByRole('button', { name: 'Ver tus caracteres' }, { timeout: 5000 }));
  expect(await screen.findByRole('heading', { name: 'Trazos' })).toBeVisible();
  store.close();
});

it('shows the current streak in the garden and keeps earlier practice days in the calendar', async () => {
  history.replaceState(null, '', '/progreso');
  localStorage.setItem('hsk-installed-levels', '[1]');
  const store = testLearningStore({ clock: () => new Date(2026, 10, 12, 12).getTime() });
  await store.init();
  vi.spyOn(store, 'activityByDay').mockReturnValue({ '2026-11-01': 5, '2026-11-11': 2, '2026-11-12': 7 });
  renderWithStore(() => <App />, store);
  expect(await screen.findByText('Racha de 2 días')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Ver cifras' }));
  expect(await screen.findByText('3 días de práctica en total')).toBeVisible();
  expect(screen.queryByText(/Racha de/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
  expect(await screen.findByText('Racha de 2 días')).toBeVisible();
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
  expect(await screen.findByRole('region', { name: 'Mi progreso' })).toHaveTextContent('Palabras1 de 5049');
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
  const words = [hsk3[0]!];
  const store = testLearningStore();
  await store.init();
  const itemId = wordItemId(words[0]!.id);
  vi.spyOn(store, 'events').mockReturnValue([exposure({ id: 'a', itemId, occurredAt: at(0) })]);
  vi.spyOn(store, 'recalledItems').mockReturnValue(new Set([itemId]));
  const load = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json(words));
  try {
    renderWithStore(() => <App />, store);
    expect(await screen.findByRole('button', { name: 'HSK 3, 1 de 300 palabras vistas, 1 recordada' }, { timeout: 5000 })).toBeVisible();
    expect(load.mock.calls.map(([url]) => url)).toEqual([expect.stringContaining('/hsk3/words.json')]);
  } finally {
    removeLevelWords(3);
    store.close();
  }
});

function listening(id: string, characters: string, assisted = false): LearningEvent {
  const event = practice({ id, itemId: wordItemId(characters), occurredAt: at(1) });
  if (event.type !== 'practice') throw new Error('Expected practice');
  return {
    ...event,
    exercise: {
      ...event.exercise, cue: 'audio', skill: 'listening',
      answer: { characters, pinyin: '', meaning: '' },
    },
    evidence: [{
      id, skill: 'listening', recordedAt: at(1), assisted, evaluation: event.evaluation,
      confusions: [], mistakes: null,
    }],
  };
}

it('compares listening and writing per character and keeps words and assisted answers out of solo counts', async () => {
  history.replaceState(null, '', '/caracteres');
  characterStore.selectLevels([1]);
  localStorage.setItem('hsk-installed-levels', '[1]');
  const store = testLearningStore();
  await store.init();
  const written = characterItemId('爱');
  const configId = 'scheduler-config:sha256:test';
  vi.spyOn(store, 'events').mockReturnValue([
    listening('a', '八'), listening('b', '八'), listening('c', '爱'), listening('d', '你好'),
    listening('e', '不', true), listening('f', '本'),
    voided({ id: 'g', itemId: wordItemId('本'), targetEventId: 'f', occurredAt: at(2) }),
    review({ id: 'h', itemId: written, rating: 'good', occurredAt: at(2), configId }),
    review({ id: 'i', itemId: characterItemId('爸'), rating: 'good', occurredAt: at(2), configId }),
    exposure({ id: 'j', itemId: characterItemId('八'), occurredAt: at(0) }),
  ]);
  vi.spyOn(store, 'status').mockImplementation(id =>
    id === written ? 'mastered' : id === characterItemId('爸') || id === characterItemId('八') ? 'learning' : 'new');
  renderWithStore(() => <App />, store);
  const filters = within(await screen.findByRole('group', { name: 'Filtrar caracteres' }, { timeout: 5000 }));
  const grid = within(screen.getByRole('region', { name: 'HSK 1' }));
  expect(grid.getByRole('button', { name: /^你,.*Reconociste 你好 de oído/ })).toBeVisible();
  expect(grid.getByRole('button', { name: /^爱,.*Lo reconociste de oído, dominas su escritura/ })).toBeVisible();
  fireEvent.click(filters.getByRole('button', { name: '1 Dominados' }));
  expect(screen.queryByRole('button', { name: /^爸,/ })).toBeNull();
  fireEvent.click(filters.getByRole('button', { name: '2 De memoria' }));
  expect(screen.getByRole('button', { name: /^爸,/ })).toBeVisible();
  fireEvent.click(filters.getByRole('button', { name: '1 Solo de oído' }));
  expect(screen.queryByRole('button', { name: /^爱,/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^八,.*Lo reconociste de oído/ }));
  const picked = within(screen.getByRole('group', { name: 'Carácter 八' }));
  expect(picked.getByRole('button', { name: 'Escuchar 八' })).toBeVisible();
  fireEvent.click(picked.getByRole('button', { name: 'Ver ficha' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Ver trazos y escribirlo' }));
  expect(decodeURIComponent(location.pathname)).toBe('/trazos/八');
  fireEvent.click(await screen.findByRole('button', { name: 'Volver' }, { timeout: 5000 }));
  expect(await screen.findByRole('button', { name: '1 Solo de oído', pressed: true })).toBeVisible();
  store.close();
});

it('browses whole levels without adding them to the plan', async () => {
  history.replaceState(null, '', '/caracteres');
  characterStore.selectLevels([1]);
  localStorage.setItem('hsk-installed-levels', '[1]');
  const { store } = renderWithStore(() => <App />);
  const filters = within(await screen.findByRole('group', { name: 'Filtrar caracteres' }));
  expect(filters.getByRole('button', { name: '6500 Todos' })).toBeVisible();
  fireEvent.click(filters.getByRole('button', { name: '0 Solo de oído' }));
  expect(screen.queryByRole('region', { name: 'HSK 1' })).toBeNull();
  fireEvent.change(screen.getByRole('combobox', { name: 'Nivel de caracteres' }), { target: { value: '2' } });
  expect(filters.getByRole('button', { name: '173 Todos', pressed: true })).toBeVisible();
  expect(within(screen.getByRole('region', { name: 'HSK 2' })).getAllByRole('listitem')).toHaveLength(173);
  expect(characterStore.state.selectedLevels).toEqual([1]);
  store.close();
});

it('counts non-HSK writing once across reviews and keeps it separate from the HSK tree', async () => {
  history.replaceState(null, '', '/progreso');
  localStorage.setItem('hsk-installed-levels', '[1]');
  const store = testLearningStore();
  await store.init();
  const itemId = characterItemId('群');
  vi.spyOn(store, 'events').mockReturnValue([1, 2].map(day =>
    review({ id: String(day), itemId, rating: 'good', occurredAt: at(day), configId: 'scheduler-config:sha256:test' })));
  renderWithStore(() => <App />, store);
  const totals = await screen.findByRole('region', { name: 'Mi progreso' });
  expect(totals).toHaveTextContent('Caracteres1 de 6500');
  expect(screen.getByText('174 caracteres en este nivel')).toBeVisible();
  store.close();
});
