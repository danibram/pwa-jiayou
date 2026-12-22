import { fireEvent, render, screen } from '@solidjs/testing-library';
import { afterEach, expect, it, vi } from 'vitest';
import { wordIdOf, wordItemId } from '@jiayou/learning/items';
import type { SessionPlan } from '@jiayou/learning/sessions';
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
  expect(first!.unseen).toBe(total);

  const met = taught(first);
  await round(store, 'comida');
  const second = store.previewPlan('topic', scope('comida'));
  expect(second!.unseen).toBe(total - met.length);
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
  expect(store.previewPlan('topic', scope(BOOK))!.unseen).toBe(groupWords(BOOK).length - words.length);
  const again = store.previewPlan('topic', scope(lesson))!;
  expect(again.unseen).toBe(0);
  expect(words.every(word => store.met(wordItemId(word.id)))).toBe(true);
});

it('ends a round of the book with what is left and starts the next one', async () => {
  store = testLearningStore({ speechAvailable: () => false });
  await store.init();
  const onPractice = vi.fn();
  render(withStore(store, () => <VocabularyReview onBack={() => {}} onStrokes={() => {}} onPractice={onPractice} resume={false} practiceId={`topic:${BOOK}`} />));
  await screen.findByRole('progressbar');
  for (let guard = 0; guard < 80 && !screen.queryByTestId('session-summary'); guard++) await answerOnScreen(store);
  const left = groupWords(BOOK).length - 15;
  expect(screen.getByTestId('summary-round')).toHaveTextContent(`Quedan ${left} palabras por ver.`);
  fireEvent.click(screen.getByRole('button', { name: 'Seguir con 15 palabras' }));
  expect(onPractice).toHaveBeenCalledWith(`topic:${BOOK}`);
}, 15_000);
