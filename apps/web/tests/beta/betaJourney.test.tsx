import { cleanup, fireEvent, screen, within } from '@solidjs/testing-library';
import { afterEach, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { learningSettings } from '../../src/persistence/learningSettings';
import { vocabularyStore } from '../../src/stores/vocabularyStore';
import { renderWithStore, testLearningStore } from '../fixtures/learningStore';
import { answerOnScreen } from '../learning/integration/harness';

afterEach(() => {
  cleanup();
  learningSettings.reset();
  vocabularyStore.reset();
  vi.unstubAllEnvs();
});

it('resumes Hoy, reviews on day two and reports both weeks from the same history', async () => {
  vi.stubEnv('VITE_PRIVATE_BETA', '1');
  let day = 1;
  const store = testLearningStore({
    clock: () => new Date(2026, 0, day, 12).getTime(),
    settings: learningSettings.sessionSettings,
  });
  const open = (path = '/') => {
    history.replaceState(null, '', path);
    return renderWithStore(() => <App />, store);
  };
  const click = async (name: string | RegExp) =>
    fireEvent.click(await screen.findByRole('button', { name }, { timeout: 5000 }));
  const finish = async () => {
    for (let i = 0; i < 30 && !screen.queryByTestId('session-summary'); i++) await answerOnScreen(store);
    expect(screen.getByTestId('session-summary')).toBeVisible();
  };
  const score = () => within(screen.getByRole('region', { name: 'Recuerdo a la primera' }));
  try {
    const first = open();
    await click('Empezar con 5 palabras');
    await click('Enséñamela');
    await click('Continuar');
    await screen.findByRole('img', { name: '今天' }, { timeout: 5000 });
    first.unmount();
    const resumed = open();
    await click(/^Seguir donde lo dejaste/);
    await screen.findByRole('img', { name: '今天' }, { timeout: 5000 });
    await finish();
    expect(screen.getByTestId('summary-tomorrow')).toHaveTextContent('5 repasos');
    expect(screen.queryByRole('region', { name: 'Recuerdo a la primera' })).toBeNull();
    resumed.unmount();

    learningSettings.update({ todayNewPerDay: 0 });
    day = 2;
    const second = open();
    await click('Repasar palabras, 5 repasos');
    await finish();
    expect(score().getByText('5 de 5 repasos')).toBeVisible();
    expect(screen.getByRole('region', { name: 'Niebla que se abre' })).toHaveTextContent(/HSK 1: 5 palabras recordadas más, 5 de \d+/);
    await click('Ver mi progreso');
    await click('Ver cifras');
    expect(score().getByText('5 de 5 repasos')).toBeVisible();
    second.unmount();

    day = 14;
    open();
    await click('Repasar palabras, 5 repasos');
    await finish();
    expect(screen.queryByRole('region', { name: 'Niebla que se abre' })).toBeNull();
    const result = score().getByText('5 de 5 repasos');
    expect(result).toBeVisible();
    await click('Enviar comentario');
    const report = screen.getByRole('textbox', { name: 'Resumen de la beta' }) as HTMLTextAreaElement;
    expect(report.value).toContain('Hoy el día 1');
    expect(report.value).toContain('repaso el día 2');
    expect(report.value).toContain('2 días la primera semana y 1 día la segunda');
    expect(report.value).toContain(result.textContent);
    await click('Ver mi progreso');
    await click('Ver cifras');
    expect(score().getByText('5 de 5 repasos')).toBeVisible();
  } finally {
    cleanup();
    store.close();
  }
}, 60_000);
