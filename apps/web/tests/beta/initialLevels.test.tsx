import { cleanup, fireEvent, screen } from '@solidjs/testing-library';
import { afterEach, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { learningSettings } from '../../src/persistence/learningSettings';
import { renderWithStore, testLearningStore } from '../fixtures/learningStore';
import { vocabularyStore } from '../../src/stores/vocabularyStore';
import * as packs from '../../src/utils/levelPacks';

const start = async () => {
  const { store } = renderWithStore(() => <App />, testLearningStore({ settings: learningSettings.sessionSettings }));
  fireEvent.click(await screen.findByText('Ya estudio chino'));
  return store;
};
afterEach(() => {
  cleanup();
  learningSettings.reset();
  vocabularyStore.reset();
  vi.restoreAllMocks();
});

it('lets a returning learner cancel or choose HSK 1 without a claim check', async () => {
  const store = await start();
  fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
  expect(learningSettings.settings().todayNewPerDay).toBe(10);
  fireEvent.click(screen.getByText('Ya estudio chino'));
  const check = screen.getByRole('checkbox', { name: /si ya sé/ });
  expect(check).toBeChecked();
  fireEvent.click(check);
  fireEvent.click(screen.getByText('No sé mi nivel'));
  expect(await screen.findByRole('group', { name: '你好' })).toBeVisible();
  expect(learningSettings.settings()).toMatchObject({ todayNewPerDay: 10, growPace: true, checkKnown: false });
  expect(store.newBudget().cap).toBe(5);
  store.close();
});

it('allows retrying a failed text download before starting a single session', async () => {
  const store = await start();
  const load = vi.spyOn(packs, 'loadLevelWords').mockRejectedValueOnce(new Error('offline'));
  fireEvent.click(screen.getByRole('checkbox', { name: /HSK 2/ }));
  fireEvent.click(screen.getByRole('checkbox', { name: /HSK 1/ }));
  fireEvent.click(screen.getByRole('button', { name: /Empezar con HSK 2/ }));
  expect(await screen.findByRole('alert')).toHaveTextContent('descargar');
  expect(await store.activeSessions()).toHaveLength(0);
  expect(vocabularyStore.state.selectedLists).toEqual(['hsk-1']);
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByText('Ya la sé', {}, {timeout: 5000})).toBeVisible();
  expect(load).toHaveBeenCalledTimes(2);
  expect(vocabularyStore.state.selectedLists).toEqual(['hsk-2']);
  expect(await store.activeSessions()).toHaveLength(1);
  store.close();
});
