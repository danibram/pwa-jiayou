import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { expect, it, vi } from 'vitest';
import Opciones from '../../src/pages/Opciones';
import StudySettings from '../../src/components/learning/settings/StudySettings';
import { createMemoryKeyValue } from '../../src/persistence/keyValue';
import { createLearningSettings } from '../../src/persistence/learningSettings';
import { personalLists, FAVORITES } from '../../src/stores/personalLists';
import { renderWithStore } from '../fixtures/learningStore';

it('shows the local plan, links to levels and explains what a backup excludes', () => {
  const open = vi.fn();
  personalLists.save('word-id', new Set([FAVORITES]), []);
  const { store } = renderWithStore(() => <Opciones onBack={() => {}} onManageLists={open} />);
  const plan = within(screen.getByRole('region', { name: 'Mi plan' }));
  expect(plan.getByText('HSK 1')).toBeVisible();
  expect(plan.getByText(/1 favorita/)).toBeVisible();
  expect(plan.getByText(/este navegador/)).toBeVisible();
  fireEvent.click(plan.getByRole('button', { name: 'Elegir niveles' }));
  expect(open).toHaveBeenCalledOnce();
  expect(screen.getByText(/no incluye.*listas.*favoritas.*ajustes/i)).toBeVisible();
  store.close();
});

it('preserves a custom plan and changes only the limit for Hoy', () => {
  const kv = createMemoryKeyValue();
  const store = createLearningSettings(kv);
  store.update({ todayNewPerDay: 15, workLimit: 25, checkKnown: true });
  const before = store.settings();
  render(() => <StudySettings store={store} />);
  const pace = within(screen.getByRole('radiogroup', { name: 'Nuevas en Hoy' }));
  expect(pace.getByRole('radio', { checked: true })).toHaveTextContent('15');
  expect(screen.getByText('Ajustes avanzados').closest('details')).not.toHaveAttribute('open');
  for (const n of [5, 10]) {
    fireEvent.click(pace.getByRole('radio', { name: String(n) }));
    expect(createLearningSettings(kv).settings()).toEqual({ ...before, todayNewPerDay: n });
  }
});

it('keeps the pace for this visit if storage is full', () => {
  const kv = createMemoryKeyValue();
  const store = createLearningSettings({ ...kv, write: () => { throw new Error('full'); } });
  render(() => <StudySettings store={store} />);
  const pace = within(screen.getByRole('radiogroup', { name: 'Nuevas en Hoy' }));
  fireEvent.click(pace.getByRole('radio', { name: '5' }));
  expect(store.sessionSettings().todayNewPerDay['word-meaning']).toBe(5);
  expect(screen.getByRole('status')).toHaveTextContent('No se pudo guardar');
});
