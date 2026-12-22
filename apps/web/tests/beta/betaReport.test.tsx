import { fireEvent, screen } from '@solidjs/testing-library';
import { afterEach, expect, it, vi } from 'vitest';
import { at, exposure, practice, review, voided } from '@jiayou/learning/testing/scheduler';
import { betaReport, recordBetaDay } from '../../src/utils/betaReport';
import { KEYS } from '../../src/persistence/keys';
import BetaFeedback from '../../src/components/BetaFeedback';
import { renderWithStore } from '../fixtures/learningStore';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('counts response days and the second week without names, answers or events outside the window', () => {
  const log = [
    practice({ id: 'outside', occurredAt: at(0) }),
    exposure({ id: 'lesson', occurredAt: at(1) }),
    practice({ id: 'first', occurredAt: at(1) }),
    practice({ id: 'again', occurredAt: at(1, 1) }),
    practice({ id: 'end', occurredAt: at(7) }),
    review({ id: 'rated', occurredAt: at(8), rating: 'good', configId: 'scheduler-config:sha256:test' }),
    practice({ id: 'wrong', occurredAt: at(9), outcome: 'incorrect' }),
    voided({ id: 'undo', targetEventId: 'wrong', occurredAt: at(10) }),
    practice({ id: 'last', occurredAt: at(14), outcome: 'incorrect' }),
    practice({ id: 'late', occurredAt: at(15) }),
  ];
  const text = betaReport(log, '2026-01-02', '2026-01-03');
  expect(text).toContain('Hoy el día 2');
  expect(text).toContain('repaso el día 8');
  expect(text).toContain('2 días la primera semana y 2 días la segunda');
  expect(text).toContain('1 de 1');
  expect(text).not.toMatch(/你好|device-a|hola|session-1|2026-/);
});

it('disables the report outside the beta and saves the first dates only', () => {
  vi.stubEnv('VITE_PRIVATE_BETA', '');
  recordBetaDay('2026-01-01');
  expect(localStorage.getItem(KEYS.betaStart)).toBeNull();
  vi.stubEnv('VITE_PRIVATE_BETA', '1');
  recordBetaDay('2026-01-02');
  recordBetaDay('2026-01-03', true);
  recordBetaDay('2026-01-07', true);
  expect(localStorage.getItem(KEYS.betaStart)).toBe('2026-01-02');
  expect(localStorage.getItem(KEYS.betaFinished)).toBe('2026-01-03');
});

it('offers a local preview and manual copy if clipboard access fails', async () => {
  vi.stubEnv('VITE_PRIVATE_BETA', '1');
  const writeText = vi.fn().mockRejectedValue(new Error('blocked'));
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  const { store } = renderWithStore(() => <BetaFeedback />);
  recordBetaDay(store.today());
  fireEvent.click(screen.getByText('Enviar comentario'));
  const preview = screen.getByRole('textbox') as HTMLTextAreaElement;
  expect(preview.value).toContain('día 1 de 14');
  expect(preview.value).not.toContain('la segunda');
  expect(writeText).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Copiar resumen'));
  expect(await screen.findByRole('status')).toHaveTextContent('Copia el texto');
  expect(writeText).toHaveBeenCalledOnce();
  store.close();
});
