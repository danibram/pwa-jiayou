import { cleanup, fireEvent, screen, waitFor } from '@solidjs/testing-library';
import { afterEach, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { exportUserBackup } from '../../src/components/ProgressBackup';
import { createLearningSession } from '../../src/stores/learningSessionStore';
import { learningSettings } from '../../src/persistence/learningSettings';
import { renderWithStore, testLearningStore } from '../fixtures/learningStore';
import { vocabularyStore } from '../../src/stores/vocabularyStore';
import * as analytics from '../../src/analytics';

const mount = () => renderWithStore(() => <App />, testLearningStore({ settings: learningSettings.sessionSettings }));
afterEach(() => {
  cleanup();
  learningSettings.reset();
  vocabularyStore.reset();
  vi.restoreAllMocks();
});

it('starts Hoy at the first word of the first sentence and resumes even if local preferences go missing', async () => {
  const track = vi.spyOn(analytics, 'captureWelcome');
  const { store, unmount } = mount();
  fireEvent.click(await screen.findByRole('button', { name: 'Empezar con 5 palabras' }, { timeout: 5000 }));
  expect(await screen.findByRole('button', { name: 'Ya la sé' })).toBeVisible();
  expect(screen.getByRole('img', { name: '你' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Enséñamela' }));
  expect(screen.getByRole('group', { name: '你' })).toBeVisible();
  expect((await store.activeSession('today'))?.queue).toHaveLength(10);
  expect(track.mock.calls).toEqual([['started'], ['completed']]);
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
  await waitFor(() => expect(store.events()).toHaveLength(1));
  unmount();
  localStorage.clear();
  history.replaceState(null, '', '/');
  renderWithStore(() => <App />, store);
  fireEvent.click(await screen.findByRole('button', { name: /^Seguir donde lo dejaste/ }, { timeout: 5000 }));
  expect(await screen.findByRole('img', { name: '今天' })).toBeVisible();
  store.close();
});

it('keeps a deep link and offers import without committing a choice', async () => {
  history.replaceState(null, '', '/temas/comida');
  const { store } = mount();
  fireEvent.click(await screen.findByText('Importar progreso'));
  expect(screen.getByText('Abrir una copia')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
  fireEvent.click(screen.getByText('Empezar con 5 palabras'));
  expect(await screen.findByText('Comida y bebida', { selector: 'header div' })).toBeVisible();
  expect(location.pathname).toBe('/temas/comida');
  expect(await store.activeSessions()).toHaveLength(0);
  store.close();
});

it('keeps existing settings without requiring a downloaded level', async () => {
  learningSettings.update({ todayNewPerDay: 15 });
  const { store } = mount();
  expect(await screen.findByRole('button', { name: 'Empezar HSK 1, 10 palabras nuevas' }, { timeout: 5000 })).toBeVisible();
  expect(learningSettings.settings().todayNewPerDay).toBe(15);
  store.close();
});

it('imports an actual backup before choosing a plan and skips welcome on reload', async () => {
  const other = testLearningStore();
  const session = createLearningSession({ mode: 'today', store: other, seed: 1, resume: false });
  await session.ready;
  session.actions.continue();
  await session.idle();
  const backup = await exportUserBackup(other);
  other.close();
  localStorage.clear();
  const { store, unmount } = mount();
  fireEvent.click(await screen.findByText('Importar progreso', {}, { timeout: 5000 }));
  const file = new File([backup], 'progress.json', { type: 'application/json' });
  Object.defineProperty(file, 'text', { value: async () => backup });
  fireEvent.change(screen.getByLabelText('Abrir una copia'), { target: { files: [file] } });
  fireEvent.click(await screen.findByText('Combinar con mi progreso'));
  expect(await screen.findByRole('button', { name: /Mi progreso/ }, { timeout: 5000 })).toBeVisible();
  expect(store.events()).toHaveLength(1);
  expect(await store.activeSessions()).toHaveLength(0);
  unmount();
  renderWithStore(() => <App />, store);
  expect(await screen.findByRole('button', { name: /Mi progreso/ }, { timeout: 5000 })).toBeVisible();
  store.close();
}, 15000);

it.each([
  ['1', false, true],
  ['1', true, false],
  ['0', false, false],
] as const)('shows the installation note in an iOS beta tab only, beta=%s standalone=%s', async (beta, standalone, visible) => {
  vi.stubEnv('VITE_PRIVATE_BETA', beta);
  vi.stubGlobal('navigator', { standalone, onLine: true });
  const { store } = mount();
  try {
    await screen.findByText('Empezar con 5 palabras', {}, { timeout: 5000 });
    expect(!!screen.queryByText(/Safari guarda el progreso por separado/)).toBe(visible);
  } finally {
    store.close();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  }
});
