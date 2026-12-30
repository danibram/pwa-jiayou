import { cleanup, fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { removeLevelWords } from '../../../src/data/vocabulary';
import VocabularyReview from '../../../src/pages/VocabularyReview';
import type { ItemContent } from '@jiayou/learning/exercises';
import type { PoolItem } from '@jiayou/learning/sessions';
import type { ItemId } from '@jiayou/learning/types';
import { characterStore } from '../../../src/stores/characterStore';
import { vocabularyStore } from '../../../src/stores/vocabularyStore';
import { type LearningStore } from '../../../src/stores/learningStore';
import { characterItemId, characterOf } from '@jiayou/learning/items';
import { DAY, environment, finish, itemOf, POOL_WORDS, type Env } from '../stores/fixtures';
import { answerOnScreen, withStore } from './harness';

let env: Env;
afterEach(() => {
  cleanup();
  env?.closeAll();
});

const open = (store: LearningStore, props: { practiceId?: string; resume?: boolean } = {}) => {
  const onBack = vi.fn();
  const onStrokes = vi.fn();
  const onPractice = vi.fn();
  render(withStore(store, () => (
    <VocabularyReview onBack={onBack} onStrokes={onStrokes} onPractice={onPractice} resume={props.resume ?? true} practiceId={props.practiceId} />
  )));
  return { onBack, onStrokes, onPractice };
};

const progress = () => screen.getByRole('progressbar', { name: 'Progreso de palabras' }).getAttribute('aria-valuenow');

const finishOnScreen = async (store: LearningStore) => {
  for (let guard = 0; guard < 80 && !screen.queryByTestId('session-summary'); guard++) await answerOnScreen(store);
  return screen.getByTestId('session-summary');
};

describe('the word review page over the learning store', () => {
  it('leaves pinyin and reveal ungraded until the learner rates the word', async () => {
    env = environment();
    const store = env.store({ speechAvailable: () => false });
    await finish(await env.session(store, { mode: 'today' }));
    env.clock.advance(DAY);
    open(store, { resume: false });
    const before = store.events().length;

    for (const [label, actions] of [['Ver el pinyin', ['hint']], ['Mostrar respuesta', ['hint', 'reveal']]] as const) {
      fireEvent.click(await screen.findByRole('button', { name: label }));
      await waitFor(async () => {
        const draft = (await store.activeSession('today'))?.attempts.find(attempt => attempt.status === 'in-progress');
        expect(draft?.actions.map(action => action.type)).toEqual(actions);
      });
      expect(store.events()).toHaveLength(before);
      expect(screen.queryByRole('button', { name: 'No lo sé' })).toBeNull();
    }

    fireEvent.click(screen.getByRole('button', { name: /^Olvidada\./ }));
    await waitFor(() => expect(store.events()).toHaveLength(before + 1));
    expect(store.events().at(-1)).toMatchObject({
      type: 'scheduled-review', rating: 'again', evaluation: { outcome: 'incorrect' }, evidence: [{ assisted: true }],
    });
  });

  it('keeps the self-assessment but schedules a correct meaning with pinyin as Hard', async () => {
    env = environment();
    const store = env.store({ speechAvailable: () => false });
    await finish(await env.session(store, { mode: 'today' }));
    env.clock.advance(DAY);
    open(store, { resume: false });

    fireEvent.click(await screen.findByRole('button', { name: 'Ver el pinyin' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Mostrar respuesta' }));
    expect(await screen.findByText(/recordar el significado con el pinyin/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /^Bien\./ }));
    await screen.findByRole('button', { name: 'Mostrar respuesta' });
    expect(store.events().at(-1)).toMatchObject({
      type: 'scheduled-review', rating: 'hard', evaluation: { outcome: 'correct' },
      actions: [{ type: 'hint', hint: { kind: 'pinyin' } }, { type: 'reveal' }, { type: 'self-assessment', rating: 'good' }],
      evidence: [{ skill: 'meaning', assisted: true }],
    });

    await answerOnScreen(store);
    expect(store.events().at(-1)).toMatchObject({ type: 'scheduled-review', rating: 'good', evidence: [{ assisted: false }] });
    expect((await store.activeSession('today'))?.queue.some(card => card.reason === 'pinyin-recall')).toBe(false);
  });

  it('offers another try for Difícil with pinyin and keeps both choices in the summary', async () => {
    env = environment();
    const store = env.store({
      speechAvailable: () => false,
      pool: () => POOL_WORDS.slice(0, 2).map(word => ({ itemId: itemOf(word), available: true })),
    });
    await finish(await env.session(store, { mode: 'today' }));
    env.clock.advance(DAY);
    open(store, { resume: false });

    const rateWithPinyin = async (label: RegExp) => {
      fireEvent.click(await screen.findByRole('button', { name: 'Ver el pinyin' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Mostrar respuesta' }));
      fireEvent.click(await screen.findByRole('button', { name: label }));
    };
    await rateWithPinyin(/^Bien\./);
    await rateWithPinyin(/^Difícil\./);
    expect(await screen.findByText('Difícil con pinyin')).toBeVisible();
    expect(screen.getByText('La practicarás otra vez en esta sesión.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    const summary = await finishOnScreen(store);
    expect(summary).toHaveTextContent('Bien con pinyin');
    expect(summary).toHaveTextContent('Difícil con pinyin');
    expect(screen.getByTestId('summary-scheduled')).toHaveTextContent('1Bien1Difícil');
  });

  it('counts only words in the summary line for tomorrow, not the characters traced today', async () => {
    env = environment();
    const rows = ['爱', '八'].map((char) => characterStore.state.characters.find((row) => row.character === char)!);
    const words = env.words;
    const resolveContent = (itemId: ItemId): ItemContent | null => {
      const char = characterOf(itemId);
      if (char !== null) {
        const row = rows.find((candidate) => candidate.character === char);
        return row ? { kind: 'character', character: row } : null;
      }
      const word = words.get(itemId.slice('word-meaning:'.length));
      return word ? { kind: 'word', word } : null;
    };
    const pool = (): PoolItem[] => [
      ...POOL_WORDS.slice(0, 2).map((word) => ({ itemId: itemOf(word), available: true })),
      ...rows.map((row) => ({ itemId: characterItemId(row.character), available: true })),
    ];
    const store = env.store({ speechAvailable: () => false, resolveContent, pool });

    // Trazos first: both characters are watched and traced, so their first rating is due tomorrow too.
    const strokes = await env.session(store, { mode: 'strokes' });
    for (let guard = 0; guard < 40 && strokes.view.state !== 'finished'; guard++) {
      const selection = strokes.view.selection;
      if (strokes.view.state === 'feedback' || selection?.kind === 'exposure') strokes.actions.continue();
      else strokes.actions.drawing({ mistakes: 0 });
      await strokes.idle();
    }
    for (const row of rows) {
      expect(store.state(characterItemId(row.character))).toMatchObject({ state: 'new', eligibleFrom: expect.any(String) });
    }

    open(store);
    const summary = await finishOnScreen(store);
    expect(summary).toHaveTextContent('Mañana2 repasos');
  }, 15_000);

  it('teaches a word, practises it, resumes the same card after a reload and ends on the summary', async () => {
    env = environment();
    const first = env.store({ speechAvailable: () => false });
    const { onStrokes } = open(first);

    expect(await screen.findByRole('button', { name: 'Ya la sé' })).toBeVisible();
    expect(screen.queryByTestId('word-details')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Enséñamela' }));
    expect(screen.getByRole('group', { name: POOL_WORDS[0].simplified })).toBeTruthy();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '10');
    expect(screen.queryByRole('button', { name: 'Enséñamela' })).toBeNull();
    expect(await screen.findByTestId('word-details')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ya la sé' })).toBeNull();
    // A character opens over the card; its strokes are one more tap, and the session waits meanwhile.
    const firstChar = [...POOL_WORDS[0].simplified][0];
    fireEvent.click(screen.getAllByRole('button', { name: new RegExp(`^Ver el carácter ${firstChar}`) })[0]);
    fireEvent.click(await screen.findByRole('button', { name: 'Ver trazos y escribirlo' }));
    expect(onStrokes).toHaveBeenCalledWith(firstChar);
    // Leaving never discards: there is no such choice.
    expect(screen.queryByText('Descartar y salir')).toBeNull();

    await answerOnScreen(first);
    expect(first.status(itemOf(POOL_WORDS[0]))).toBe('learning');
    for (let i = 0; i < 4; i++) await answerOnScreen(first);
    const before = progress();
    const card = document.body.textContent;
    cleanup();
    first.close();

    // A reload: a new store over the same database continues at the same card.
    const second = env.store({ speechAvailable: () => false });
    open(second);
    await waitFor(() => expect(progress()).toBe(before));
    expect(document.body.textContent).toBe(card);

    const summary = await finishOnScreen(second);
    expect(summary).toHaveTextContent('Has visto 10 palabras nuevas.');
    expect(summary).not.toHaveTextContent('La práctica no cambia');
    // The ten words taught today get their first rating tomorrow.
    expect(summary).toHaveTextContent('Mañana10 repasos');
    expect(screen.getByTestId('summary-new')).toHaveTextContent('10 de 10');
    expect(summary).toHaveTextContent('10 aciertos seguidos');
    expect(summary).not.toHaveTextContent(/días? de racha|día de práctica/);
    expect(second.newBudget().left).toBe(0);
    const events = second.events();
    expect(events.filter((event) => event.type === 'exposure')).toHaveLength(10);
    expect(events.filter((event) => event.type === 'practice')).toHaveLength(10);
    expect(events.some((event) => event.type === 'scheduled-review')).toBe(false);
    expect(new Set(events.flatMap((e) => e.type === 'practice' ? [e.exercise.cue] : []))).toEqual(new Set(['characters', 'gloss']));

    fireEvent.click(screen.getByRole('button', { name: 'Otra ronda · 5 palabras' }));
    expect(await screen.findByRole('progressbar')).toHaveAttribute('aria-valuemax', '5');
    expect(screen.queryByText(/seguidos/)).toBeNull();
    await finishOnScreen(second);
    expect(second.events().slice(20).map((e) => e.type)).toEqual(Array(5).fill('practice'));
    expect(second.pendingTomorrow('word-meaning')).toBe(10);
  });

  it('rates the words the next day with meaning cards and reports the reviews in the summary', async () => {
    env = environment();
    const store = env.store({ speechAvailable: () => false });
    const day0 = await env.session(store, { mode: 'today' });
    for (let guard = 0; guard < 80 && day0.view.state !== 'finished'; guard++) {
      if (day0.view.state === 'feedback') day0.actions.continue();
      else {
        const selection = day0.view.selection!;
        if (selection.kind === 'exposure') day0.actions.continue();
        else if (selection.exercise.grading === 'automatic') {
          day0.actions.answer({ optionId: selection.exercise.options.find((option) => option.contentId === selection.content.contentId)!.id });
        } else {
          day0.actions.reveal();
          day0.actions.selfAssess('good');
        }
      }
      await day0.idle();
    }
    env.clock.advance(DAY);
    expect(store.pendingToday()).toBe(10);

    open(store, { resume: false });
    expect(await screen.findByText('¿Qué significa esta palabra?')).toBeTruthy();
    const summary = await finishOnScreen(store);
    expect(summary).toHaveTextContent('10 repasos cambiaron tu calendario');
    expect(store.pendingToday()).toBe(0);
    expect(store.status(itemOf(POOL_WORDS[0]))).toBe('review');
  });

  it('explains an empty session instead of showing a blank summary', async () => {
    env = environment();
    const store = env.store({ speechAvailable: () => false });
    const { onPractice } = open(store, { practiceId: '__all__', resume: false });
    expect(await screen.findByText('Aún no hay palabras que repasar')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Aprender palabras nuevas' }));
    expect(onPractice).toHaveBeenCalledWith('__more__');
  });

  it('says a checked level is not downloaded when a topic has nothing else to study', async () => {
    env = environment();
    // The session's pool is empty, as when a topic's words all belong to a level still to download.
    const store = env.store({ speechAvailable: () => false, pool: () => [] });
    removeLevelWords(2);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    vocabularyStore.selectLists(['hsk-1', 'hsk-2']);
    try {
      open(store, { practiceId: 'topic:colores', resume: false });
      expect(await screen.findByText('Nada que estudiar en este tema')).toBeTruthy();
      expect(screen.getByText('Las palabras de HSK 2 no están descargadas en este dispositivo. Se descargarán cuando haya conexión.')).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
      vocabularyStore.reset();
    }
  });

  it('reports an unavailable word without asking for a level change', async () => {
    env = environment();
    const store = env.store({ speechAvailable: () => false });
    open(store, { practiceId: 'word-not-in-pool', resume: false });
    expect(await screen.findByText('Esta palabra no está disponible')).toBeTruthy();
  });
});
