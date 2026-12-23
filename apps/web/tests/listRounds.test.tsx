import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, expect, it, vi } from 'vitest';
import { wordIdOf, wordItemId } from '@jiayou/learning/items';
import { DEFAULT_SESSION_SETTINGS, type SessionPlan } from '@jiayou/learning/sessions';
import { groupWords, sublistsOf } from '../src/data/explorer';
import { findWord } from '../src/data/vocabulary';
import { createLearningSession } from '../src/stores/learningSessionStore';
import type { LearningStore } from '../src/stores/learningStore';
import { levelRank } from '../src/utils/wordOrder';
import { testLearningStore } from './fixtures/learningStore';
import { answerOnScreen, withStore } from './learning/integration/harness';
import { finish } from './learning/stores/fixtures';
import VocabularyReview from '../src/pages/VocabularyReview';
import './fixtures/levelWords';

vi.mock('../src/utils/levelPacks', async original => ({ ...await original<object>(), saveStudyMedia: async () => [] }));

const BOOK = 'chinopractico';
const scope = (id: string) => ({ kind: 'topics' as const, topicIds: [id] });
const taught = (plan: SessionPlan | null) => plan!.cards.filter(card => card.intent === 'teach').map(card => findWord(wordIdOf(card.itemId)!)!);
const round = async (store: LearningStore, id: string) => {
  const session = createLearningSession({ store, mode: 'topic', scope: scope(id), checkKnown: false, resume: false });
  await session.ready;
  await finish(session);
};
let store: LearningStore;
afterEach(() => store.close());

it('teaches a topic from HSK 1 up and says how many words are left', async () => {
  store = testLearningStore();
  await store.init();
  const total = groupWords('comida').length;
  const first = store.previewPlan('topic', scope('comida'));
  const levels = taught(first).map(levelRank);
  expect(levels).toEqual([...levels].sort());
  expect(levels[0]).toBe(1);
  expect(first!.round!.unseen).toBe(total);

  const met = taught(first);
  await round(store, 'comida');
  const second = store.previewPlan('topic', scope('comida'));
  expect(second!.round!.unseen).toBe(total - met.length);
  expect(taught(second).filter(word => met.includes(word))).toEqual([]);
});

it('goes through a book in the order of its lessons', async () => {
  store = testLearningStore();
  await store.init();
  const book = groupWords(BOOK);
  const words = taught(store.previewPlan('topic', scope(BOOK)));
  const position = words.map(word => book.indexOf(word));
  expect(position).toEqual([...position].sort((a, b) => a - b));
  const lesson = groupWords(sublistsOf(BOOK)[0].id);
  expect(words.slice(0, lesson.length)).toEqual(lesson);
});

it('counts what a lesson taught as seen in its book, and repeats the lesson when nothing is left', async () => {
  store = testLearningStore();
  await store.init();
  const lesson = sublistsOf(BOOK)[0].id;
  const words = groupWords(lesson);
  await round(store, lesson);
  expect(store.previewPlan('topic', scope(BOOK))!.round!.unseen).toBe(groupWords(BOOK).length - words.length);
  const again = store.previewPlan('topic', scope(lesson))!;
  expect(again.round!.unseen).toBe(0);
  expect(words.every(word => store.met(wordItemId(word.id)))).toBe(true);
});

it('ends a round of the book with what is left and starts the next one', async () => {
  store = testLearningStore({ speechAvailable: () => false, settings: { ...DEFAULT_SESSION_SETTINGS, workLimit: 6 } });
  await store.init();
  const onPractice = vi.fn();
  render(withStore(store, () => <VocabularyReview onBack={() => {}} onStrokes={() => {}} onPractice={onPractice} resume={false} practiceId={`topic:${BOOK}`} />));
  await screen.findByRole('progressbar');
  for (let guard = 0; guard < 80 && !screen.queryByTestId('session-summary'); guard++) await answerOnScreen(store);
  const left = groupWords(BOOK).length - 3;
  expect(screen.getByRole('region', { name: 'Avance de la lista' })).toHaveTextContent(`0 de ${groupWords(BOOK).length} recordadas`);
  expect(screen.getByTestId('summary-round')).toHaveTextContent(`Quedan ${left} palabras por ver.`);
  fireEvent.click(screen.getByRole('button', { name: 'Seguir con 3 palabras' }));
  expect(onPractice).toHaveBeenCalledWith(`topic:${BOOK}`);
}, 15_000);

it('keeps going through a level as free practice once the allowance is spent, and spends nothing', async () => {
  store = testLearningStore({ settings: { ...DEFAULT_SESSION_SETTINGS, workLimit: 6, newPerDay: { 'word-meaning': 3, 'character-writing': 8 } } });
  await store.init();
  await round(store, 'level-1');
  expect(store.newBudget('topic').left).toBe(0);
  const next = store.previewPlan('topic', scope('level-1'));
  const words = taught(next);
  expect(next!.round).toEqual({ unseen: 155, teaches: 3, free: 3 });
  await round(store, 'level-1');
  expect(store.previewPlan('topic', scope('level-1'))!.round!.unseen).toBe(152);
  expect(store.newBudget('topic').taught).toBe(3);
  for (const word of words) expect(store.state(wordItemId(word.id))).toMatchObject({ state: 'new', eligibleFrom: null });
});

it('resumes a round of free practice where it was left', async () => {
  store = testLearningStore({ settings: { ...DEFAULT_SESSION_SETTINGS, workLimit: 6, newPerDay: { 'word-meaning': 0, 'character-writing': 8 } } });
  await store.init();
  const open = async (resume: boolean) => {
    const session = createLearningSession({ store, mode: 'topic', scope: scope('level-1'), checkKnown: false, resume });
    await session.ready;
    return session;
  };
  const first = await open(false);
  first.actions.continue();
  await first.idle();
  const id = first.sessionId();
  expect((await open(true)).sessionId()).toBe(id);
});
