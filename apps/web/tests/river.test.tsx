import { createSignal } from 'solid-js';
import RiverMap from '../src/components/river/RiverMap';
import { catalogLevel } from '../src/data/catalog';
import { treeProgress } from '../src/utils/garden';
import { waterView } from '../src/utils/mistMap';
import { cleanup, fireEvent, screen, waitFor } from '@solidjs/testing-library';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import Home from '../src/pages/Home';
import { extraWordsOnDevice, hasLevelWords, levelWords, removeLevelWords } from '../src/data/vocabulary';
import { DEFAULT_SESSION_SETTINGS } from '@jiayou/learning/sessions';
import { createLearningSession } from '../src/stores/learningSessionStore';
import type { LearningStore } from '../src/stores/learningStore';
import { vocabularyStore } from '../src/stores/vocabularyStore';
import { characterStore } from '../src/stores/characterStore';
import { waters } from '../src/data/waters';
import { characterItemId, wordItemId } from '@jiayou/learning/items';
import { riverStart, waterOf, waterStart } from '../src/utils/riverStart';
import { addLevelToToday, loadInstalledPacks, loadLevelWords } from '../src/utils/levelPacks';
import { roundLine, studyRound } from '../src/utils/studyRound';
import { renderWithStore, testLearningStore } from './fixtures/learningStore';
import { answerOnScreen } from './learning/integration/harness';
import { DAY, finish } from './learning/stores/fixtures';

vi.mock('../src/components/StrokeCanvas', () => ({ default: () => null }));
vi.mock('../src/utils/strokeData', () => ({ loadStrokeData: async () => null }));

let now = 0;
const newStore = () => testLearningStore({ clock: () => now });
const practise = async (store: LearningStore) => {
  const session = createLearningSession({ store, mode: 'today', seed: 7 });
  await session.ready;
  await finish(session);
};
const button = (name: string | RegExp) => screen.findByRole('button', { name }, { timeout: 5000 });
/** The labels of the map wait for the camera to pull back before they take a tap. */
const click = async (name: string | RegExp) => {
  await button(name);
  await waitFor(() => expect(screen.getByRole('button', { name })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name }));
};

beforeEach(() => {
  now = Date.UTC(2026, 10, 5, 9);
  history.replaceState(null, '', '/');
  localStorage.setItem('hsk-installed-levels', '[1]');
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vocabularyStore.reset(); characterStore.selectLevels([1]); localStorage.clear(); });

describe('the river', () => {
  it('clears only finished trees, even before every word has been recalled', () => {
    const [finished, setFinished] = createSignal<number[]>([]);
    const mist = { met: 20, recalled: 7, total: 158, downloaded: true };
    const levels = () => waters.map(water => {
      const total = catalogLevel(water.level).count;
      const tree = treeProgress(water, finished().includes(water.level) ? total : total - 1, mist);
      return { water, tree, mist, planned: true, due: 0 };
    });
    const { container } = renderWithStore(() =>
      <RiverMap levels={levels()} views={waters.map(water => waterView(water, mist))} near="far" onOpen={() => {}} />);
    const layer = container.querySelector<HTMLElement>('.mist-layer')!;
    const haze = container.querySelector<HTMLElement>('.river-haze')!;
    const clouds = () => layer.querySelectorAll('.cloud');
    const clearings = () => layer.style.maskImage?.match(/radial-gradient/g)?.length ?? 0;
    expect(clouds()).toHaveLength(12);
    expect(clearings()).toBe(0);
    setFinished([1]);
    expect(clouds()).toHaveLength(10);
    expect(clearings()).toBe(1);
    expect(haze.querySelector('.ridge-mist')).toHaveClass('cleared');
    expect(haze.querySelector('.ridge-end')).not.toHaveClass('cleared');
    expect(screen.getByRole('button', { name: /^HSK 2,/ })).toHaveAttribute('aria-description', 'Árbol maduro');
    setFinished([1, 3, 6]);
    expect(clouds()).toHaveLength(6);
    expect(clearings()).toBe(3);
    expect(haze.style.maskImage).toBe(layer.style.maskImage);
    expect(haze.querySelector('.ridge-end')).toHaveClass('cleared');
    setFinished(waters.map(water => water.level));
    expect(clouds()).toHaveLength(0);
    expect(clearings()).toBe(6);
    expect(screen.getAllByRole('button')).toHaveLength(6);
  });

  it('shows all six levels and the usual daily round', async () => {
    renderWithStore(() => <App />);
    expect(await button('Empezar HSK 1, 10 palabras nuevas')).toBeEnabled();
    expect(screen.getByRole('heading', { name: '加油' })).toHaveAttribute('lang', 'zh-CN');
    expect(screen.queryByText('Jiāyóu')).toBeNull();
    expect(screen.queryByRole('button', { name: /Mi progreso/ })).toBeNull();
    for (const level of [1, 2, 3, 4, 5, 6]) expect(await button(new RegExp(`^HSK ${level}, `))).toBeEnabled();
    expect(await button(/^HSK 1, 0 de 158 palabras vistas, 0 recordadas$/)).toBeTruthy();
  });

  it('lets a short round resume and leaves the rest of Hoy for later', async () => {
    const { store } = renderWithStore(() => <App />);
    await click('Ronda breve');
    expect(await screen.findByRole('progressbar')).toHaveAttribute('aria-valuemax', '5');
    await answerOnScreen(store);
    await click('Pausar la sesión');
    expect(screen.getByText('Tus respuestas ya están guardadas.')).toBeVisible();
    await click('Salir y continuar luego');
    await button(/^Seguir donde lo dejaste/);
    expect(screen.queryByRole('button', { name: 'Ronda breve' })).toBeNull();
    await click(/^Seguir donde lo dejaste/);
    expect(await screen.findByRole('progressbar')).toHaveAttribute('aria-valuemax', '5');
    for (let i = 0; i < 16 && !screen.queryByTestId('session-summary'); i++) await answerOnScreen(store);
    expect(await button('Continuar con Hoy')).toBeVisible();
    expect(store.newBudget().left).toBe(5);
    expect(store.settings().workLimit).toBe(DEFAULT_SESSION_SETTINGS.workLimit);
    await click('Volver al río');
    expect(await button('Seguir en HSK 1, 5 palabras nuevas')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Ronda breve' })).toBeNull();
  }, 20_000);

  it('opens a level, starts its session and comes back to the same water, one step at a time', async () => {
    renderWithStore(() => <App />);
    await click(/^HSK 1, /);
    expect(await screen.findByRole('heading', { name: /HSK 1/ })).toBeTruthy();
    expect(screen.getByRole('list', { name: 'En esta ronda' })).toHaveTextContent('你');
    expect(screen.getByRole('heading', { name: /HSK 1/ })).toHaveFocus();
    expect(location.pathname).toBe('/');
    await click('Empezar, 10 palabras nuevas');
    expect(await screen.findByRole('img', { name: '你' })).toBeTruthy();
    expect(location.pathname).toBe('/repaso');
    history.back();
    expect(await screen.findByRole('heading', { name: /HSK 1/ })).toBeTruthy();
    await click('El río');
    expect(await button('Opciones')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /HSK 1/ })).toBeNull();
    await waitFor(() => expect(screen.getByRole('button', { name: /^HSK 1, / })).toHaveFocus());
  });

  it('offers the session left halfway, on the river and on its water', async () => {
    const { store } = renderWithStore(() => <App />);
    await click(/^Empezar HSK 1/);
    await click('Enséñamela');
    await click('Continuar');
    await waitFor(() => expect(store.events()).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(await button('Seguir donde lo dejaste, Hoy · quedan 10 palabras')).toBeTruthy();
    expect(await button(/^HSK 1, 1 de 158 palabras vistas/)).toHaveAttribute('aria-description', 'Semilla');
    await click(/^HSK 1, 1 de 158 palabras vistas/);
    await click('Seguir donde lo dejaste, Quedan 10 palabras · 9 nuevas');
    expect(await screen.findByRole('progressbar', { name: 'Progreso de palabras' })).toHaveAttribute('aria-valuenow', '0.5');
    expect(document.querySelector('.splash')).toBeNull();
  });

  it('keeps the order and budget of Hoy when a writing pack loads', async () => {
    await loadLevelWords([2]);
    vocabularyStore.selectLists(['hsk-2']);
    const store = newStore();
    await store.init();
    try {
      const next = () => store.previewPlan('today')!.cards.map(card => card.itemId);
      const before = next();
      const budget = store.newBudget();
      expect(before.length).toBeGreaterThan(0);
      await loadInstalledPacks([2]);
      expect(next()).toEqual(before);
      expect(store.newBudget()).toEqual(budget);
    } finally {
      characterStore.removeLevel(2);
      store.close();
    }
  });

  it('adds words to Hoy only when the level session starts', async () => {
    renderWithStore(() => <App />);
    await click(/^HSK 2, /);
    await waitFor(() => expect(hasLevelWords(2)).toBe(true));
    const start = await button(/^Empezar, \d+ palabras nuevas$/);
    const before = [...characterStore.state.selectedLevels];
    expect(screen.getByText(/Al empezar, las palabras de HSK 2 aparecerán en tus repasos/)).toBeTruthy();
    const shown = screen.getByRole('list', { name: 'En esta ronda' }).firstElementChild!.textContent!;
    expect(vocabularyStore.state.selectedLists).toEqual(['hsk-1']);
    fireEvent.click(start);
    expect(vocabularyStore.state.selectedLists).toEqual(['hsk-1', 'hsk-2']);
    expect(characterStore.state.selectedLevels).toEqual(before);
    expect(await screen.findByRole('img', { name: shown }, { timeout: 5000 })).toBeTruthy();
    expect(location.pathname).toBe('/repaso/topic%3Alevel-2');
  });

  it('keeps the words of other levels on the device when a level joins the plan', async () => {
    await loadLevelWords([2, 5]);
    await addLevelToToday(2);
    expect(vocabularyStore.state.selectedLists).toEqual(['hsk-1', 'hsk-2']);
    expect(hasLevelWords(5)).toBe(true);
  });

  it('says a level could not be downloaded and tries again', async () => {
    removeLevelWords(6);
    const fetched = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'));
    renderWithStore(() => <Home water={6} onNavigate={() => {}} onLeaveWater={() => {}} />);
    expect(await screen.findByText(/No se han podido bajar las palabras de HSK 6/, {}, { timeout: 5000 })).toBeTruthy();
    const calls = fetched.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(fetched.mock.calls.length).toBeGreaterThan(calls));
  });

  it('says a planned level is missing instead of claiming every word was seen', async () => {
    removeLevelWords(2);
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'));
    vocabularyStore.selectLists(['hsk-1', 'hsk-2']);
    renderWithStore(() => <Home onNavigate={() => {}} onLeaveWater={() => {}} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Faltan por bajar las palabras de HSK 2.');
    expect(screen.queryByText(/Has visto todas/)).toBeNull();
  });

  it('shows the count on the review action and keeps each level count accessible without a badge', async () => {
    const store = newStore();
    await store.init();
    await practise(store);
    now += DAY;
    renderWithStore(() => <Home onNavigate={() => {}} onLeaveWater={() => {}} />, store);
    expect(await button(/^Repasar palabras, 10 repasos/)).toBeTruthy();
    const level = await button(/^HSK 1, 10 de 158 palabras vistas, 0 recordadas, 10 por repasar/);
    expect(level).toHaveTextContent(/^一级$/);
    expect(screen.queryByText(/Practica hoy y llegas/)).toBeNull();
  });

  it('uses the brief round for scheduled reviews before introducing any new words', async () => {
    const store = newStore();
    await store.init();
    await practise(store);
    now += DAY;
    renderWithStore(() => <App />, store);
    await click('Ronda breve');
    await screen.findByRole('progressbar', { name: 'Progreso de palabras' });
    await waitFor(async () => {
      const session = await store.activeSession('today');
      expect(session?.queue.filter(card => card.intent === 'scheduled')).toHaveLength(10);
      expect(session?.queue.some(card => card.intent === 'teach')).toBe(false);
    });
  });

  it('promotes writing after the daily words, including reviews from other levels', async () => {
    const store = newStore();
    await store.init();
    await practise(store);
    vi.spyOn(store, 'isPendingToday').mockImplementation(id => id === characterItemId('吧'));
    const navigate = vi.fn();
    renderWithStore(() => <Home onNavigate={navigate} onLeaveWater={() => {}} />, store);
    const start = await button('Repasar trazos, 1 carácter');
    expect(start).toHaveClass('btn-ink');
    expect(screen.getByText('Palabras al día')).toBeTruthy();
    expect(screen.queryByText(/Hecho por hoy/)).toBeNull();
    fireEvent.click(start);
    expect(navigate).toHaveBeenCalledWith({ page: 'trazos', focus: { kind: 'level' }, from: { page: 'home' } });
  });

  it('keeps an unfinished writing list when Hoy offers another review', async () => {
    const store = newStore();
    await store.init();
    const scope = { kind: 'topics' as const, topicIds: ['level-1'] };
    const session = createLearningSession({ store, mode: 'strokes', scope });
    await session.ready;
    vi.spyOn(store, 'isPendingToday').mockImplementation(id => id === characterItemId('吧'));
    renderWithStore(() => <App />, store);
    await click('Repasar 1 carácter');
    expect(await screen.findByRole('heading', { name: 'Trazos' })).toBeVisible();
    expect(await store.activeSessions()).toContainEqual(expect.objectContaining({ mode: 'strokes', scope }));
  });

  it('offers optional practice once the daily words and writing reviews are done', async () => {
    const store = newStore();
    await store.init();
    await practise(store);
    renderWithStore(() => <Home onNavigate={() => {}} onLeaveWater={() => {}} />, store);
    expect(await screen.findByText(/^Hecho por hoy/)).toBeVisible();
    expect(await button(/^Seguir en HSK 1/)).toHaveClass('btn-quiet');
    expect(screen.queryByRole('button', { name: /trazos|caracteres/i })).toBeNull();
  });

  it('welcomes back after a long rest', async () => {
    const store = newStore();
    await store.init();
    for (let day = 0; day < 5; day++) { await practise(store); now += DAY; }
    now += 20 * DAY;
    renderWithStore(() => <Home onNavigate={() => {}} onLeaveWater={() => {}} />, store);
    expect(await screen.findByText(/^Vuelve con calma/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ronda breve' })).toBeNull();
  });
});

describe('what comes next', () => {
  const [spring, stream] = waters;
  const next = (store: LearningStore) => riverStart([], store);
  const words = (start: ReturnType<typeof riverStart>) => 'round' in start ? start.round.words.map((word) => word.simplified) : [];

  it('is Hoy, then rounds of the level, and Hoy again the next day', async () => {
    const store = newStore();
    await store.init();
    expect(next(store)).toMatchObject({ kind: 'today', water: { level: 1 }, round: { due: 0, fresh: 10 } });
    await practise(store);
    expect(next(store)).toMatchObject({ kind: 'round', practiceId: 'topic:level-1', joins: false });
    now += DAY;
    expect(next(store)).toMatchObject({ kind: 'today', due: 10, round: { due: 10 } });
  });

  it('keeps the daily pace on the river and on the water', async () => {
    const store = testLearningStore({ clock: () => now, settings: { ...DEFAULT_SESSION_SETTINGS, todayNewPerDay: { ...DEFAULT_SESSION_SETTINGS.todayNewPerDay, 'word-meaning': 5 } } });
    await store.init();
    expect(next(store)).toMatchObject({ kind: 'today', round: { fresh: 5 } });
    expect(waterStart(spring, [], store)).toMatchObject({ kind: 'today', round: { fresh: 5 } });
  });

  it('does not let a word left halfway days ago hide the reviews', async () => {
    const store = newStore();
    await store.init();
    await practise(store);
    const word = createLearningSession({ store, mode: 'word', scope: { kind: 'item', itemId: wordItemId(levelWords(1)[100].id) } });
    await word.ready;
    now += 3 * DAY;
    const paused = await store.activeSessions();
    expect(paused.map((session) => session.mode)).toEqual(['word']);
    expect(riverStart(paused, store)).toMatchObject({ kind: 'today', due: 10 });
  });

  it('shows the words that a level outside the plan will teach once it joins', async () => {
    await loadLevelWords([2]);
    const store = newStore();
    await store.init();
    const before = waterStart(stream, [], store);
    expect(before).toMatchObject({ kind: 'round', joins: true, free: 0 });
    vocabularyStore.selectLists(['hsk-1', 'hsk-2']);
    const after = store.previewPlan('topic', { kind: 'topics', topicIds: ['level-2'] })!;
    expect(words(before)).toEqual(studyRound(after.cards, store).words.map((word) => word.simplified));
  });

  it('opens Hoy from any water with words in it, so their reviews count', async () => {
    await loadLevelWords([2]);
    vocabularyStore.selectLists(['hsk-1', 'hsk-2']);
    const store = newStore();
    await store.init();
    for (let day = 0; day < 6; day++) {
      const hoy = next(store);
      expect(hoy.kind).toBe('today');
      const levels = new Set('round' in hoy ? hoy.round.words.map((word) => word.level) : []);
      for (const level of levels) expect(waterStart(waterOf(level)!, [], store).kind).toBe('today');
      await practise(store);
      now += DAY;
    }
  });

  it('offers the words outside HSK too, without a water', async () => {
    expect(extraWordsOnDevice().length).toBeGreaterThan(0);
    vocabularyStore.selectLists(['extra']);
    const store = newStore();
    await store.init();
    expect(next(store)).toMatchObject({ kind: 'today', water: undefined });
  });

  it('asks for the download when no planned word is on the device', async () => {
    const store = newStore();
    await store.init();
    removeLevelWords(5);
    vocabularyStore.selectLists(['hsk-5']);
    expect(next(store)).toEqual({ kind: 'missing' });
  });

  it('counts a word asked twice once, with the new ones first', async () => {
    const store = newStore();
    await store.init();
    const cards = store.previewPlan('today')!.cards;
    const round = studyRound([...cards, ...cards], store);
    expect(round).toMatchObject({ due: 0, fresh: 10 });
    expect(round.words).toHaveLength(10);
    expect(roundLine(round)).toBe('10 palabras nuevas');
    expect(roundLine({ due: 1, fresh: 1, words: [] })).toBe('1 repaso y 1 nueva');
    expect(roundLine({ due: 4, fresh: 0, words: [] })).toBe('4 repasos');
    expect(roundLine({ due: 12, fresh: 0, words: [] }, 40)).toBe('12 de 40 repasos');
  });
});
