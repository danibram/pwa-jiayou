import { fireEvent, render, screen } from '@solidjs/testing-library';
import { describe, expect, it, vi } from 'vitest';
import StudySettings from '../../../src/components/learning/settings/StudySettings';
import LearningReset from '../../../src/components/learning/settings/LearningReset';
import { DEFAULT_SESSION_SETTINGS } from '@jiayou/learning/sessions';
import { createMemoryKeyValue, type KeyValueStore } from '../../../src/persistence/keyValue';
import {
  DEFAULT_STUDY_SETTINGS,
  LEARNING_SETTINGS_KEY,
  createLearningSettings,
} from '../../../src/persistence/learningSettings';

const stored = (value: unknown) => createMemoryKeyValue({ [LEARNING_SETTINGS_KEY]: JSON.stringify(value) });

describe('learning settings persistence', () => {
  it('starts from the session defaults when nothing is stored', () => {
    const settings = createLearningSettings(createMemoryKeyValue());
    expect(settings.settings()).toEqual(DEFAULT_STUDY_SETTINGS);
    expect(settings.sessionSettings()).toEqual(DEFAULT_SESSION_SETTINGS);
  });

  it('checks new words by default and remembers an opt-out', () => {
    const kv = createMemoryKeyValue();
    const store = createLearningSettings(kv);
    render(() => <StudySettings store={store} />);
    const check = screen.getByRole('switch', { name: /si ya sé/ });
    expect(check).toBeChecked();
    fireEvent.click(check);
    expect(createLearningSettings(kv).settings().checkKnown).toBe(false);
  });

  it('saves a change and reads it back in a new instance', () => {
    const kv = createMemoryKeyValue();
    const first = createLearningSettings(kv);
    expect(first.update({ newPerDay: 30, workLimit: 45 })).toBe(true);
    const second = createLearningSettings(kv);
    expect(second.settings()).toMatchObject({ newPerDay: 30, workLimit: 45 });
    expect(second.sessionSettings().newPerDay).toEqual({ 'word-meaning': 30, 'character-writing': 8 });
    expect(second.sessionSettings().requeueLimit).toBe(DEFAULT_SESSION_SETTINGS.requeueLimit);
  });

  it.each([
    ['broken JSON', null],
    ['an array', [1, 2]],
    ['another version', { version: 2, newPerDay: 30 }],
  ])('falls back to the defaults for %s', (_label, value) => {
    const kv = value === null ? createMemoryKeyValue({ [LEARNING_SETTINGS_KEY]: '{' }) : stored(value);
    expect(createLearningSettings(kv).settings()).toEqual(DEFAULT_STUDY_SETTINGS);
  });

  it('replaces only the invalid fields with their defaults', () => {
    const kv = stored({ version: 1, newPerDay: 30, todayNewPerDay: -1, newPerSession: 2.5, workLimit: '45', practiceLimit: 10 });
    expect(createLearningSettings(kv).settings()).toEqual({ ...DEFAULT_STUDY_SETTINGS, newPerDay: 30, practiceLimit: 10 });
  });

  it('caps Hoy at the daily budget and practice at the session size', () => {
    const kv = stored({ version: 1, newPerDay: 10, todayNewPerDay: 20, newPerSession: 5, workLimit: 20, practiceLimit: 30 });
    expect(createLearningSettings(kv).settings()).toMatchObject({ newPerDay: 10, todayNewPerDay: 10, workLimit: 20, practiceLimit: 20 });
  });

  it('ignores an out-of-range patch field and keeps its current value', () => {
    const settings = createLearningSettings(createMemoryKeyValue());
    settings.update({ workLimit: 45 });
    settings.update({ workLimit: 9999, newPerDay: 30 });
    expect(settings.settings()).toMatchObject({ workLimit: 45, newPerDay: 30 });
  });

  it('keeps working in memory when storage throws', () => {
    const failing: KeyValueStore = {
      read: () => { throw new Error('blocked'); },
      write: () => { throw new Error('full'); },
      remove: () => { throw new Error('blocked'); },
      keys: () => [],
    };
    const settings = createLearningSettings(failing);
    expect(settings.settings()).toEqual(DEFAULT_STUDY_SETTINGS);
    expect(settings.update({ newPerDay: 40 })).toBe(false);
    expect(settings.settings().newPerDay).toBe(40);
  });
});

describe('study settings UI', () => {
  it('sets the cards, the new words and the free practice of a session with one choice', () => {
    const kv = createMemoryKeyValue();
    const store = createLearningSettings(kv);
    render(() => <StudySettings store={store} />);
    expect(screen.getByRole('radio', { name: 'Normal' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: 'Corta' }));
    expect(JSON.parse(kv.read(LEARNING_SETTINGS_KEY)!)).toMatchObject({ workLimit: 20, newPerSession: 5, practiceLimit: 10 });
    expect(screen.getByText(/20 tarjetas, hasta 5 palabras nuevas/)).toBeTruthy();
  });

  it('shows today\'s number while the pace grows, and a change fixes it', () => {
    const store = createLearningSettings(createMemoryKeyValue());
    store.update({ growPace: true });
    render(() => <StudySettings store={store} newToday={6} />);
    expect(screen.getByRole('status')).toHaveTextContent('6');
    expect(screen.getByText(/Subes poco a poco hasta 10/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Más palabras nuevas' }));
    expect(store.settings()).toMatchObject({ todayNewPerDay: 10, newPerDay: 20, growPace: false });
    expect(screen.queryByText(/Subes poco a poco/)).toBeNull();
  });

  it('marks no size for numbers saved before the sizes existed, and says them', () => {
    render(() => <StudySettings store={createLearningSettings(stored({ version: 1, workLimit: 25 }))} />);
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
    expect(screen.getByText(/^25 tarjetas/)).toBeTruthy();
  });

  it('resets progress only after confirmation', async () => {
    const onReset = vi.fn().mockResolvedValue(undefined);
    render(() => <LearningReset onReset={onReset} />);

    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar progreso de aprendizaje' }));
    expect(onReset).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar progreso de aprendizaje' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sí, reiniciar' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Progreso de aprendizaje reiniciado.');
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
