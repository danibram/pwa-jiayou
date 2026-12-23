import { fireEvent, screen, within } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { characterItemId } from '@jiayou/learning/items';
import { groupCharacters, groupWords } from '../src/data/explorer';
import Caracteres from '../src/pages/Caracteres';
import Vocabulario, { type VocabularyBrowseState } from '../src/pages/Vocabulario';
import { initialBrowse } from '../src/screen';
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
  fireEvent.click(screen.getByRole('button', { name: /^Escribir caracteres/ }));
  expect(write).toHaveBeenCalledWith(LESSON);
});

it('says what a session brings and keeps the hard ones apart', async () => {
  const onWrite = vi.fn();
  const hard = characterStore.getCharactersByLevel()[3].character;
  withStatus({ [hard]: 'weak' });
  renderWithStore(() => <Caracteres onWrite={onWrite} onWriteOne={() => {}} />, store);
  fireEvent.click(await screen.findByRole('button', { name: /^Escribir ?\d+ nuevos$/ }));
  fireEvent.click(screen.getByRole('radio', { name: 'Te cuestan, 1' }));
  expect(screen.getAllByRole('button', { name: /lo has fallado hace poco/ })).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: /^Escribir ?El que te cuesta$/ }));
  expect(onWrite.mock.calls).toEqual([[false], [true]]);
});
