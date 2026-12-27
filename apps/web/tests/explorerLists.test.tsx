import { levelMist, mistLifts } from '../src/utils/mistMap';
import { fireEvent, screen, within } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { afterEach, expect, it, vi } from 'vitest';
import { DEFAULT_SESSION_SETTINGS } from '@jiayou/learning/sessions';
import { wordItemId } from '@jiayou/learning/items';
import { parseUserBackup, serializeBackup } from '@jiayou/learning/backup';
import { groupFilter } from '../src/data/explorer';
import { currentTopics, setTopics, topics } from '../src/data/topics';
import { createMemoryKeyValue } from '../src/persistence/keyValue';
import { createPersonalLists, FAVORITES, personalLists } from '../src/stores/personalLists';
import { createLearningSession } from '../src/stores/learningSessionStore';
import { vocabularyStore } from '../src/stores/vocabularyStore';
import Vocabulario, { type VocabularyBrowseState } from '../src/pages/Vocabulario';
import { vocabulary } from './fixtures/levelWords';
import { testLearningStore, renderWithStore } from './fixtures/learningStore';
import { DAY, finish, testClock, utcRule } from './learning/stores/fixtures';

vi.mock('../src/utils/levelPacks', async original => ({ ...await original<object>(), saveStudyMedia: async () => [] }));
const menu = vocabulary.find(w => w.simplified === '菜单')!;
const item = wordItemId(menu.id);
const list = { id: 'my-trip', title: 'Viaje', wordIds: [] };
const scope = { kind: 'topics' as const, topicIds: [list.id] };
afterEach(() => {
  localStorage.clear();
  personalLists.reload();
  vocabularyStore.reset();
  setTopics(topics);
});

it('keeps the public selection fixed when a subtopic moves', () => {
  setTopics([...topics, { kind: 'collection', title: 'Viaje', id: 'viaje', glyph: '旅', characters: [], wordIds: [menu.id] }]);
  expect(groupFilter('comida')(menu)).toBe(true);
  setTopics(currentTopics().map(t => t.id === 'restaurante' ? { ...t, parentId: 'transporte' } : t));
  expect(groupFilter('comida')(menu)).toBe(false);
  expect(groupFilter('transporte')(menu)).toBe(true);
  expect(groupFilter('viaje~23')(menu)).toBe(true);
  expect(groupFilter('viaje~1')(menu)).toBe(false);
});

it('persists by word id and keeps distinct readings separate', () => {
  const repo = createMemoryKeyValue();
  const [first, second] = vocabulary.filter(w => w.simplified === '还');
  createPersonalLists(repo).save(first.id, new Set([FAVORITES]), []);
  const saved = createPersonalLists(repo);
  expect(saved.favorites()).toEqual([first.id]);
  expect(saved.favorites()).not.toContain(second.id);
});

it('filters by HSK and commits several memberships together without activating a level', async () => {
  const [browse, setBrowse] = createSignal<VocabularyBrowseState>({ topic: 'comida', query: '', scroll: 0, choosingTopic: false });
  const [wordId, setWordId] = createSignal<string>();
  const practice = vi.fn();
  const { store } = renderWithStore(() => <Vocabulario onSelect={setWordId} wordId={wordId()} onBack={() => {}} onStrokes={() => {}}
    browse={browse()} onBrowse={setBrowse} onWrite={() => {}} onPractice={practice} />);
  await store.init();
  fireEvent.click(screen.getByRole('button', { name: 'Filtros' }));
  const filters = within(screen.getByRole('group', { name: 'Filtrar por nivel' }));
  fireEvent.click(filters.getByText('HSK 1'));
  expect(screen.queryByText('菜单')).toBeNull();
  fireEvent.click(filters.getByText('HSK 3'));
  fireEvent.click(screen.getByRole('button', { name: /^菜单,/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Guardar en una lista' }));
  fireEvent.click(screen.getByText('Crear lista'));
  fireEvent.input(screen.getByLabelText('Nombre de la lista'), { target: { value: 'Viaje' } });
  fireEvent.click(screen.getByText('Crear'));
  fireEvent.click(screen.getByRole('checkbox', { name: /Favoritas/ }));
  expect(personalLists.lists()).toHaveLength(1);
  fireEvent.click(screen.getByText('Listo'));
  personalLists.reload();
  expect(personalLists.lists().map(l => l.wordIds)).toEqual([[menu.id], [menu.id]]);
  expect(vocabularyStore.studiedLevels()).toEqual([1]);
  expect(store.inPool(item)).toBe(true);
  vocabularyStore.selectLists(['hsk-1', 'hsk-3']);
  expect(vocabularyStore.getSelectedWords().filter(w => w.id === menu.id)).toHaveLength(1);
  store.close();
});

it('previews off-plan words without spending a slot or scheduling them, including after backup', async () => {
  personalLists.save(menu.id, new Set([list.id]), [list]);
  const store = testLearningStore();
  await store.init();
  const left = store.newBudget().left;
  const session = createLearningSession({ store, mode: 'topic', scope });
  await session.ready;
  expect(session.view.canClaimKnown).toBe(false);
  await finish(session);
  expect(store.newBudget().left).toBe(left);
  expect(store.events()[0]).toMatchObject({ type: 'exposure', card: { reason: 'preview' } });
  expect(store.events()[1]).toMatchObject({ type: 'practice', outsidePlan: true });
  expect(store.state(item)).toMatchObject({ state: 'new', eligibleFrom: null });
  const backup = parseUserBackup(serializeBackup(await store.exportBackup()));
  expect(backup.ok).toBe(true);
  store.close();
});

it('pauses a favourite, keeps its due date during free practice, and grades it once when active', async () => {
  const clock = testClock();
  const store = testLearningStore({ clock: clock.now, dayRule: utcRule });
  personalLists.save(menu.id, new Set([FAVORITES, list.id]), [list]);
  const practise = async () => {
    const session = createLearningSession({ store, mode: 'topic', scope, checkKnown: false });
    await session.ready;
    await finish(session);
  };
  await practise();
  clock.advance(DAY);
  expect(store.pendingToday()).toBe(1);
  const due = store.state(item);
  personalLists.save(menu.id, new Set([list.id]), []);
  expect(store.pendingToday()).toBe(0);
  await practise();
  expect(store.state(item)).toEqual(due);
  personalLists.save(menu.id, new Set([list.id, FAVORITES]), []);
  expect(store.pendingToday()).toBe(1);
  await practise();
  expect(store.pendingToday()).toBe(0);
  expect(store.events().filter(e => e.type === 'scheduled-review')).toHaveLength(1);
  store.close();
});

it('allows ten off-plan words with no daily allowance left and keeps them out of Hoy', async () => {
  const words = vocabulary.filter(w => w.level === 3).slice(0, 10);
  const store = testLearningStore({ settings: {
    ...DEFAULT_SESSION_SETTINGS, newPerDay: { ...DEFAULT_SESSION_SETTINGS.newPerDay, 'word-meaning': 0 },
  } });
  await store.init();
  personalLists.save(words[0].id, new Set([list.id]), [{ ...list, wordIds: words.map(w => w.id) }]);
  expect(store.newBudget().left).toBe(0);
  const plan = store.previewPlan('topic', scope)!;
  expect(new Set(plan.cards.map(c => c.itemId))).toEqual(new Set(words.map(w => wordItemId(w.id))));
  expect(plan.counts.newItems).toBe(0);
  expect(store.previewPlan('today')?.cards).toEqual([]);
  store.close();
});

it('lifts the mist of its level when a word of a list is recalled on another day, and keeps it out of Hoy', async () => {
  const clock = testClock();
  const store = testLearningStore({ clock: clock.now, dayRule: utcRule });
  personalLists.save(menu.id, new Set([list.id]), [list]);
  const practise = async () => {
    const session = createLearningSession({ store, mode: 'topic', scope, checkKnown: false });
    await session.ready;
    await finish(session);
    return { id: session.sessionId()! };
  };
  await store.init();
  const first = await practise();
  expect(levelMist(3, store).recalled).toBe(0);
  expect(mistLifts([], store.newlyRecalled(first.id), store)).toEqual([]);

  clock.advance(DAY);
  const second = await practise();
  expect(store.events().at(-1)).toMatchObject({ type: 'practice', outsidePlan: true, exercise: { skill: 'meaning', format: 'free-recall' } });
  expect(levelMist(3, store).recalled).toBe(1);
  expect(mistLifts([], store.newlyRecalled(second.id), store)).toMatchObject([{ water: { level: 3 }, newlyMet: 0, newlyRecalled: 1, recalled: 1 }]);
  expect(store.state(item)).toMatchObject({ state: 'new', eligibleFrom: null });
  expect(store.previewPlan('today')?.cards.some((card) => card.itemId === item)).toBe(false);

  renderWithStore(() => <Vocabulario onSelect={() => {}} onBack={() => {}} onStrokes={() => {}} wordId={menu.id}
    browse={{ topic: 'restaurante', query: '', scroll: 0, choosingTopic: false }} onBrowse={() => {}} onWrite={() => {}} onPractice={() => {}} />, store);
  expect(screen.getByRole('button', { name: /^Recordada\./ })).toBeTruthy();
  store.close();
});

it('offers the HSK filter even when entering a small mixed subtopic directly', async () => {
  const [browse, setBrowse] = createSignal<VocabularyBrowseState>({ topic: 'restaurante', query: '', scroll: 0, choosingTopic: false });
  const { store } = renderWithStore(() => <Vocabulario onSelect={() => {}} onBack={() => {}} onStrokes={() => {}}
    browse={browse()} onBrowse={setBrowse} onWrite={() => {}} onPractice={() => {}} />);
  await store.init();
  fireEvent.click(screen.getByRole('button', { name: 'Filtros' }));
  fireEvent.click(within(screen.getByRole('group', { name: 'Filtrar por nivel' })).getByText('HSK 3'));
  expect(browse().filter).toEqual([3]);
  expect(screen.getByRole('button', { name: /^菜单,/ })).toBeVisible();
  expect(screen.queryByRole('button', { name: /^饭店,/ })).toBeNull();
  store.close();
});

it('helps fill an empty personal list and keeps the search label stable when clearing text', async () => {
  personalLists.save(menu.id, new Set(), [list]);
  const [browse, setBrowse] = createSignal<VocabularyBrowseState>({ topic: list.id, query: '', scroll: 0, choosingTopic: false });
  const { store } = renderWithStore(() => <Vocabulario onSelect={() => {}} onBack={() => {}} onStrokes={() => {}}
    browse={browse()} onBrowse={setBrowse} onWrite={() => {}} onPractice={() => {}} />);
  await store.init();
  expect(screen.getByText(/marca Viaje/)).toBeVisible();
  expect(screen.queryByText(/otros filtros/)).toBeNull();
  fireEvent.click(screen.getByText('Buscar en palabras y caracteres'));
  const search = screen.getByRole('searchbox', { name: 'Buscar palabra, pinyin o significado' });
  fireEvent.input(search, { target: { value: 'baozhi' } });
  expect(search).toHaveAccessibleName('Buscar palabra, pinyin o significado');
  fireEvent.click(screen.getByRole('button', { name: 'Borrar búsqueda' }));
  expect(search).toHaveValue('');
  store.close();
});
