import { fireEvent, screen, within } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { characterItemId } from '@jiayou/learning/items';
import { groupCharacters, groupWords } from '../src/data/explorer';
import Caracteres from '../src/pages/Caracteres';
import Vocabulario, { type VocabularyBrowseState } from '../src/pages/Vocabulario';
import { initialBrowse, type CharacterScreen } from '../src/screen';
import { characterStore } from '../src/stores/characterStore';
import type { LearningStore } from '../src/stores/learningStore';
import { renderWithStore, testLearningStore } from './fixtures/learningStore';
import './fixtures/levelWords';

const LESSON = 'practicouno';
let store: LearningStore;

beforeEach(async () => {
  characterStore.selectLevels([1]);
  store = testLearningStore();
  await store.init();
});
afterEach(() => {
  vi.restoreAllMocks();
  store.close();
  characterStore.reset();
  localStorage.clear();
});

/** The store with these characters on these statuses. */
const withStatus = (statuses: Record<string, 'weak' | 'learning'>) => {
  const byId = new Map(Object.entries(statuses).map(([char, status]) => [characterItemId(char), status]));
  const real = store.status;
  vi.spyOn(store, 'status').mockImplementation((id) => byId.get(id) ?? real(id));
};

it('shows how each character of a lesson goes, and writes one or all of them', async () => {
  const chars = groupCharacters(LESSON).study;
  withStatus({ [chars[0]]: 'learning', [chars[1]]: 'weak' });
  const [browse, setBrowse] = createSignal<VocabularyBrowseState>(initialBrowse(false, LESSON));
  const strokes = vi.fn();
  const write = vi.fn();
  renderWithStore(() => <Vocabulario onSelect={() => {}} onBack={() => {}} onStrokes={strokes}
    browse={browse()} onBrowse={setBrowse} onPractice={() => {}} onWrite={write} />, store);
  // Ten words need neither filters nor search.
  expect(groupWords(LESSON)).toHaveLength(10);
  expect(screen.queryByRole('searchbox')).toBeNull();
  expect(screen.queryByRole('group', { name: 'Filtrar por nivel' })).toBeNull();

  fireEvent.click(screen.getByRole('radio', { name: 'Caracteres' }));
  expect(browse().characters).toBe(true);
  const key = within(screen.getByRole('list', { name: 'Cómo los escribes' }));
  expect(key.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Aprendiendo 1', 'Te cuestan 1', `Sin escribir ${chars.length - 2}`]);
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${chars[1]},.*lo has fallado hace poco`) }));
  fireEvent.click(within(screen.getByRole('group', { name: `Carácter ${chars[1]}` })).getByRole('button', { name: 'Escribir este' }));
  expect(strokes).toHaveBeenCalledWith(chars[1]);
  fireEvent.click(screen.getByRole('button', { name: /^Practicar trazos/ }));
  expect(write).toHaveBeenCalledWith(LESSON);
});

it('says what a session brings and keeps the hard ones apart', async () => {
  const onWrite = vi.fn();
  const hard = characterStore.getCharactersByLevel()[3].character;
  withStatus({ [hard]: 'weak' });
  const [browse, setBrowse] = createSignal<CharacterScreen>({ page: 'caracteres' });
  renderWithStore(() => <Caracteres browse={browse()} onBrowse={setBrowse} onWrite={onWrite} onWriteOne={() => {}} />, store);
  fireEvent.click(await screen.findByRole('button', { name: /^Practicar trazos ?\d+ nuevos$/ }));
  fireEvent.click(screen.getByRole('button', { name: '1 Te cuestan' }));
  expect(screen.getAllByRole('button', { name: /lo has fallado hace poco/ })).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: /^Practicar trazos ?El que te cuesta$/ }));
  const picker = screen.getByRole('combobox', { name: 'Nivel de caracteres' }) as HTMLSelectElement;
  expect(picker.value).toBe('');
  expect(Array.from(picker.options, option => option.text)).toEqual(['Todos', 'Todos los HSK', 'HSK 1', 'HSK 2', 'HSK 3', 'HSK 4', 'HSK 5', 'HSK 6', 'Fuera de HSK']);
  fireEvent.change(picker, { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Practicar trazos HSK 2' }));
  fireEvent.change(picker, { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: /^Practicar trazos ?\d+ nuevos$/ }));
  expect(onWrite.mock.calls).toEqual([
    [{ kind: 'level' }], [{ kind: 'group', key: 'te-cuestan' }], [{ kind: 'group', key: 'level-2' }], [{ kind: 'level' }],
  ]);
});

it('opens the entire catalog regardless of legacy downloads and lets the learner filter it', () => {
  characterStore.selectLevels([1, 2]);
  const [browse, setBrowse] = createSignal<CharacterScreen>({ page: 'caracteres' });
  renderWithStore(() => <Caracteres browse={browse()} onBrowse={setBrowse} onWrite={vi.fn()} onWriteOne={vi.fn()} />, store);
  const picker = screen.getByRole('combobox', { name: 'Nivel de caracteres' }) as HTMLSelectElement;
  expect(picker.selectedOptions[0].text).toBe('Todos');
  fireEvent.change(picker, { target: { value: '2' } });
  expect(screen.queryByRole('region', { name: 'HSK 1' })).toBeNull();
  fireEvent.change(picker, { target: { value: '' } });
  expect(screen.getByRole('region', { name: 'HSK 1' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Ver HSK 2' }));
  expect(screen.getByRole('region', { name: 'HSK 2' })).toBeTruthy();
  expect(characterStore.state.selectedLevels).toEqual([1, 2]);
});

it('filters the dictionary without changing HSK levels and pages the larger groups', () => {
  const [browse, setBrowse] = createSignal<CharacterScreen>({ page: 'caracteres' });
  const onWrite = vi.fn();
  renderWithStore(() => <Caracteres browse={browse()} onBrowse={setBrowse} onWrite={onWrite} onWriteOne={vi.fn()} />, store);
  const picker = screen.getByRole('combobox', { name: 'Nivel de caracteres' });
  const filters = within(screen.getByRole('group', { name: 'Filtrar caracteres' }));
  expect(filters.getByRole('button', { name: '6500 Todos' })).toBeVisible();
  fireEvent.change(picker, { target: { value: 'hsk' } });
  expect(filters.getByRole('button', { name: '2650 Todos' })).toBeVisible();
  fireEvent.change(picker, { target: { value: 'fuera-hsk' } });
  expect(filters.getByRole('button', { name: '3850 Todos' })).toBeVisible();
  const first = screen.getAllByRole('listitem').length;
  expect(first).toBeLessThan(3850);
  fireEvent.click(screen.getByRole('button', { name: 'Ver más caracteres' }));
  expect(screen.getAllByRole('listitem').length).toBeGreaterThan(first);
  fireEvent.click(screen.getByRole('button', { name: /^氢, hidrógeno/ }));
  expect(screen.getByRole('button', { name: 'Ver ficha' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Practicar trazos Fuera de HSK' }));
  expect(onWrite).toHaveBeenCalledWith({ kind: 'group', key: 'fuera-hsk' });
  expect(characterStore.state.selectedLevels).toEqual([1]);
});

it('restores a character beyond the first page and clears its position when changing levels', () => {
  const [browse, setBrowse] = createSignal<CharacterScreen>({ page: 'caracteres', position: { char: '左', scroll: 1729 } });
  renderWithStore(() => <Caracteres browse={browse()} onBrowse={setBrowse} onWrite={vi.fn()} onWriteOne={vi.fn()} />, store);
  expect(screen.getByRole('group', { name: 'Carácter 左' })).toBeVisible();
  expect(screen.getByText('左', { selector: 'button span' }).closest('button')).toHaveAttribute('aria-pressed', 'true');
  fireEvent.change(screen.getByLabelText('Nivel de caracteres'), { target: { value: '1' } });
  expect(browse().position).toBeUndefined();
  expect(screen.queryByRole('group', { name: 'Carácter 左' })).toBeNull();
});
