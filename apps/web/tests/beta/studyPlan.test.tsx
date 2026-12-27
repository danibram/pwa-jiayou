import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { expect, it, vi } from 'vitest';
import Opciones from '../../src/pages/Opciones';
import StudySettings from '../../src/components/learning/settings/StudySettings';
import { createMemoryKeyValue } from '../../src/persistence/keyValue';
import { createLearningSettings } from '../../src/persistence/learningSettings';
import { personalLists, FAVORITES } from '../../src/stores/personalLists';
import { renderWithStore } from '../fixtures/learningStore';

it('says each setting on one page and opens the rest on its own', () => {
  const open = vi.fn();
  const levels = vi.fn();
  personalLists.save('word-id', new Set([FAVORITES]), []);
  const { store } = renderWithStore(() => <Opciones onBack={() => {}} onOpen={open} onManageLists={levels} onAbout={() => {}} />);
  const study = within(screen.getByRole('region', { name: 'Estudio' }));
  fireEvent.click(study.getByRole('button', { name: /^Palabras de Hoy.*tu favorita.*HSK 1/ }));
  expect(levels).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: /^Voz.*Alternar voces/ }));
  fireEvent.click(screen.getByRole('button', { name: /^Usar sin internet/ }));
  fireEvent.click(screen.getByRole('button', { name: /^Copia de seguridad/ }));
  expect(open.mock.calls).toEqual([['voz'], ['sin-internet'], ['copia']]);
  store.close();
});

it('changes the new words of a day without touching the session', () => {
  const kv = createMemoryKeyValue();
  const store = createLearningSettings(kv);
  store.update({ todayNewPerDay: 15, workLimit: 25, checkKnown: true });
  const before = store.settings();
  render(() => <StudySettings store={store} />);
  const pace = within(screen.getByRole('group', { name: 'Palabras nuevas al día' }));
  expect(pace.getByRole('status')).toHaveTextContent('15');
  for (const n of [10, 5]) {
    fireEvent.click(pace.getByRole('button', { name: 'Menos palabras nuevas' }));
    expect(createLearningSettings(kv).settings()).toEqual({ ...before, todayNewPerDay: n, newPerDay: n * 2 });
  }
  expect(pace.getByRole('button', { name: 'Menos palabras nuevas' })).toBeDisabled();
});

it('keeps the pace for this visit if storage is full', () => {
  const kv = createMemoryKeyValue();
  const store = createLearningSettings({ ...kv, write: () => { throw new Error('full'); } });
  render(() => <StudySettings store={store} />);
  fireEvent.click(screen.getByRole('button', { name: 'Menos palabras nuevas' }));
  expect(store.sessionSettings().todayNewPerDay['word-meaning']).toBe(5);
  expect(screen.getByText(/No se pudo guardar/)).toBeVisible();
});
