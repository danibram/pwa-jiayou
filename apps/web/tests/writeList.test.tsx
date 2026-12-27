import { fireEvent, screen, waitFor, within } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { characterItemId, characterOf } from '@jiayou/learning/items';
import { DEFAULT_SESSION_SETTINGS } from '@jiayou/learning/sessions';
import { groupCharacters, groupFilter, groupWords, publicLists, sublistsOf, visibleParent } from '../src/data/explorer';
import characterLevels from '../src/data/characterLevels.json';
import { currentTopics, setTopics, topicById, topics } from '../src/data/topics';
import { allWords } from '../src/data/vocabulary';
import Trazos from '../src/pages/Trazos';
import { readRecentGroups } from '../src/stores/recentGroups';
import Vocabulario, { type VocabularyBrowseState } from '../src/pages/Vocabulario';
import { initialBrowse } from '../src/screen';
import { characterStore } from '../src/stores/characterStore';
import type { LearningStore } from '../src/stores/learningStore';
import { personalLists } from '../src/stores/personalLists';
import { loadCharactersOf } from '../src/utils/levelPacks';
import { renderWithStore, testLearningStore } from './fixtures/learningStore';
import './fixtures/levelWords';

vi.mock('../src/components/StrokeCanvas', () => ({
  default: (props: { char: string; mode: string; showOutline?: boolean; onComplete?: (mistakes: number) => void; api?: (api: object) => void }) => (
    <div ref={() => props.api?.({ play: () => {}, hint: () => {}, showAnswer: () => {}, restartQuiz: () => {} })} data-testid="canvas" data-mode={props.mode}>
      {props.char}
      <button type="button" onClick={() => props.onComplete?.(0)}>draw-0</button>
    </div>
  ),
}));

const LESSON = 'practicouno';
let store: LearningStore;
beforeEach(() => {
  store = testLearningStore();
  characterStore.selectLevels([1]);
});
afterEach(() => {
  store.close();
  setTopics(topics);
  characterStore.reset();
  localStorage.clear();
  personalLists.reload();
});

/** Plays the round on screen and returns what each character asked for, in order. */
const playRound = async () => {
  const seen: string[] = [];
  let last = '';
  for (let guard = 0; guard < 200; guard++) {
    const done = await waitFor(() => {
      if (screen.queryByText('Trazos hechos')) return true;
      expect(screen.queryByText('Guardando…')).toBeNull();
      expect(screen.getByTestId('canvas')).toBeTruthy();
      return false;
    });
    if (done) return seen;
    const next = screen.queryByRole<HTMLButtonElement>('button', { name: /^Continuar/ });
    if (next) {
      const watching = screen.queryByText('Carácter nuevo · mira el orden');
      const step = `mira ${screen.getByTestId('canvas').textContent![0]}`;
      if (watching && step !== last) seen.push(last = step);
      if (!next.disabled) fireEvent.click(next);
    } else {
      const stage = screen.queryByText('Calca el carácter') ? 'calca' : 'memoria';
      seen.push(last = `${stage} ${screen.getByTestId('canvas').textContent![0]}`);
      fireEvent.click(screen.getByRole('button', { name: 'draw-0' }));
    }
    await store.runtime().repo.loadAll();
  }
  throw new Error('The round did not finish');
};

describe('groups', () => {
  it('nests the lessons under the book, which still holds every word', () => {
    expect(sublistsOf('chinopractico').map((list) => list.title)).toHaveLength(8);
    expect(topicById(LESSON)).toMatchObject({ title: 'Lección 1. Hola', parentId: 'chinopractico' });
    const lessons = new Set(sublistsOf('chinopractico').flatMap((list) => list.wordIds!));
    expect(lessons).toEqual(new Set(topicById('chinopractico')!.wordIds));
  });

  it('gives a list with nothing of its own the words of the lists inside, at any depth', () => {
    setTopics([...currentTopics().map((t) => t.id === 'chinopractico' ? { ...t, parentId: 'curso' } : t),
      { id: 'curso', title: 'Curso', glyph: '课', kind: 'collection', characters: [], wordIds: [] }]);
    const words = allWords().filter(groupFilter('curso'));
    expect(words.length).toBeGreaterThan(0);
    expect(words).toEqual(allWords().filter(groupFilter('chinopractico')));
  });

  it('shows the lessons on their own when their book is hidden, or in the closest visible list', () => {
    const hidden = currentTopics().map((t) => t.id === 'chinopractico' ? { ...t, listed: false } : t);
    setTopics(hidden);
    expect(publicLists().map((list) => list.title)).toEqual(topics.filter((t) => t.parentId === 'chinopractico').map((t) => t.title));
    expect(visibleParent(topicById(LESSON)!)).toBeUndefined();
    setTopics([...hidden.map((t) => t.id === 'chinopractico' ? { ...t, parentId: 'curso' } : t),
      { id: 'curso', title: 'Curso', glyph: '课', kind: 'collection', characters: [], wordIds: [] }]);
    expect(publicLists().map((list) => list.id)).toEqual(['curso']);
    expect(sublistsOf('curso')).toHaveLength(8);
  });

  it('writes the characters of an HSK level, not the earlier ones its words reuse', () => {
    const { study, unavailable } = groupCharacters('level-6');
    expect(unavailable).toEqual([]);
    expect(study).toEqual(Object.keys(characterLevels).filter((char) => (characterLevels as Record<string, number>)[char] === 6));
    expect(groupWords('level-6').some((word) => word.characters.some((char) => !study.includes(char)))).toBe(true);
  });

  it('includes dictionary characters in writing sessions when strokes are available', () => {
    const { study, unavailable } = groupCharacters('fuera-hsk');
    expect(study.length + unavailable.length).toBe(3850);
    expect(study).toContain('群');
    expect(unavailable).toContain('匜');
    expect(study).not.toContain('匜');
    expect(groupCharacters('level-0').study).toContain('娜');
  });

  it('reads the characters in the order of the list, once each, and sets aside only those without stroke data', () => {
    const words = groupWords(LESSON);
    const order = topicById(LESSON)!.wordIds!.filter((id) => words.some((word) => word.id === id));
    expect(words.map((word) => word.id)).toEqual(order);
    const { study, unavailable } = groupCharacters(LESSON);
    expect(new Set([...study, ...unavailable])).toEqual(new Set(words.flatMap((word) => word.characters)));
    expect(new Set(study).size).toBe(study.length);
  });
});

describe('writing a list', { timeout: 30_000 }, () => {
  it('plans a whole level, a topic and a personal list too', async () => {
    await store.init();
    personalLists.save(allWords()[0].id, new Set(['my-trip']), [{ id: 'my-trip', title: 'Viaje', wordIds: [] }]);
    for (const key of ['level-1', 'comida', 'restaurante', 'my-trip', 'comida~1']) {
      await loadCharactersOf(groupWords(key));
      const plan = store.previewPlan('strokes', { kind: 'topics', topicIds: [key] })!;
      const planned = [...new Set(plan.cards.map((card) => characterOf(card.itemId)))];
      expect(planned, key).toEqual(groupCharacters(key).study.slice(0, planned.length));
      expect(planned.length, key).toBe(Math.min(10, groupCharacters(key).study.length));
    }
  });

  it('keeps writing a list as free practice when the daily writing allowance is zero', async () => {
    store.close();
    store = testLearningStore({ settings: { ...DEFAULT_SESSION_SETTINGS, newPerDay: { ...DEFAULT_SESSION_SETTINGS.newPerDay, 'character-writing': 0 } } });
    const { study } = groupCharacters(LESSON);
    await store.init();
    const left = store.newBudget('strokes', 'character-writing').left;
    renderWithStore(() => <Trazos focus={{ kind: 'group', key: LESSON }} onBack={() => {}} />, store);
    const first = await playRound();
    const round = study.slice(0, 10);
    expect(first).toEqual(round.flatMap((char) => [`mira ${char}`, `calca ${char}`, `memoria ${char}`]));
    expect(store.newBudget('strokes', 'character-writing').left).toBe(left);
    expect(store.events().filter((event) => event.type === 'exposure').every((event) => event.type === 'exposure' && event.card.reason === 'preview')).toBe(true);
    expect(store.events().filter((event) => event.type === 'practice').every((event) => event.type === 'practice' && event.outsidePlan)).toBe(true);
    for (const char of round) expect(store.state(characterItemId(char))).toMatchObject({ state: 'new', eligibleFrom: null });
    expect(screen.getAllByText('calcado, de memoria')).toHaveLength(10);

    const rest = study.slice(10);
    fireEvent.click(screen.getByRole('button', { name: rest.length === 1 ? 'Escribir el siguiente' : `Escribir los ${rest.length} siguientes` }));
    await waitFor(() => expect(screen.queryByText('Trazos hechos')).toBeNull());
    const second = await playRound();
    expect(second.slice(0, rest.length * 3)).toEqual(rest.flatMap((char) => [`mira ${char}`, `calca ${char}`, `memoria ${char}`]));
    expect(second.slice(rest.length * 3)).toEqual(round.slice(0, 10 - rest.length).map((char) => `memoria ${char}`));
    expect(screen.getByText(/^Has escrito todos los caracteres\./)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Escribir otra ronda' })).toBeTruthy();
  });

  it('schedules writing reviews without selecting levels and goes on once the allowance is spent', async () => {
    characterStore.selectLevels([]);
    store.close();
    store = testLearningStore({ settings: { ...DEFAULT_SESSION_SETTINGS, newPerDay: { ...DEFAULT_SESSION_SETTINGS.newPerDay, 'character-writing': 2 } } });
    await store.init();
    renderWithStore(() => <Trazos focus={{ kind: 'group', key: 'level-1' }} onBack={() => {}} />, store);
    await playRound();
    const chars = groupCharacters('level-1').study.slice(0, 10);
    const states = chars.map((char) => store.state(characterItemId(char)));
    expect(states.filter((state) => state?.state === 'new' && state.eligibleFrom !== null)).toHaveLength(2);
    expect(store.newBudget('strokes', 'character-writing').left).toBe(0);
  });
});

it('opens the book as a folder: lessons first, each with its two exercises, and back up', async () => {
  const [browse, setBrowse] = createSignal<VocabularyBrowseState>(initialBrowse(true));
  const practice = vi.fn();
  const write = vi.fn();
  const back = vi.fn((parent?: VocabularyBrowseState) => { if (parent) setBrowse(parent); });
  renderWithStore(() => <Vocabulario onSelect={() => {}} onBack={back} onStrokes={() => {}}
    browse={browse()} onBrowse={setBrowse} onPractice={practice} onWrite={write} />, store);
  await store.init();
  fireEvent.click(screen.getByRole('radio', { name: 'Listas' }));
  const lists = within(screen.getByRole('list', { name: 'Listas públicas' }));
  fireEvent.click(lists.getByRole('button', { name: 'Ver lo que hay en Chino práctico 1' }));
  expect(lists.getAllByRole('button', { name: /^Lección/ })).toHaveLength(8);
  fireEvent.click(lists.getByRole('button', { name: /^Chino práctico 1, \d+ palabras/ }));
  fireEvent.click(await screen.findByRole('button', { name: /^Lección 1\. Hola, 10 palabras/ }));
  expect(browse().topic).toBe(LESSON);
  expect(screen.queryByRole('button', { name: /^Lección/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^Practicar 10 palabras/ }));
  expect(practice).toHaveBeenCalledWith(`topic:${LESSON}`);
  fireEvent.click(screen.getByRole('radio', { name: 'Caracteres' }));
  expect(screen.queryByRole('button', { name: /^Practicar 10 palabras/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Practicar trazos' }));
  expect(write).toHaveBeenCalledWith(LESSON);
  expect(readRecentGroups()).toEqual([LESSON]);
  fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
  expect(browse().topic).toBe('chinopractico');
  fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
  expect(browse()).toMatchObject({ topic: '', choosingTopic: true, pane: 'listas' });
});

it('opens a lesson of a hidden book from Temas, and goes back to Temas', async () => {
  setTopics(currentTopics().map((t) => t.id === 'chinopractico' ? { ...t, listed: false } : t));
  const [browse, setBrowse] = createSignal<VocabularyBrowseState>(initialBrowse(true));
  renderWithStore(() => <Vocabulario onSelect={() => {}} onBack={(parent) => { if (parent) setBrowse(parent); }} onStrokes={() => {}}
    browse={browse()} onBrowse={setBrowse} onPractice={() => {}} onWrite={() => {}} />, store);
  await store.init();
  fireEvent.click(screen.getByRole('radio', { name: 'Listas' }));
  expect(screen.queryByRole('button', { name: /^Chino práctico 1/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^Lección 1\. Hola, 10 palabras/ }));
  expect(browse().topic).toBe(LESSON);
  fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
  expect(browse()).toMatchObject({ topic: '', choosingTopic: true, pane: 'listas' });
});
