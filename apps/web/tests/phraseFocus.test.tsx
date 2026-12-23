import { afterEach, describe, expect, it } from 'vitest';
import { wordItemId } from '@jiayou/learning/items';
import { levelsRead, OPENING_PHRASES, phrasesOf } from '../src/data/phrases';
import { levelWords, removeLevelWords, setLevelWords } from '../src/data/vocabulary';
import { createLearningSession } from '../src/stores/learningSessionStore';
import { missingWords, phrasesRead } from '../src/utils/phraseFocus';
import { vocabularyStore } from '../src/stores/vocabularyStore';
import type { HskLevel } from '../src/types';
import { testLearningStore } from './fixtures/learningStore';
import { finish } from './learning/stores/fixtures';

const levelPhrases = (level: HskLevel) => phrasesOf([level]).phrases;
const store = async () => {
  const created = testLearningStore({ clock: () => Date.UTC(2026, 10, 5, 9) });
  await created.init();
  return created;
};
const practise = async (learning: Awaited<ReturnType<typeof store>>) => {
  const session = createLearningSession({ store: learning, mode: 'today', seed: 7 });
  await session.ready;
  await finish(session);
};

afterEach(() => { localStorage.clear(); vocabularyStore.reset(); history.replaceState(null, '', '/'); });

describe('the sentences of a level', () => {
  it('opens HSK 1 with every hand-picked sentence, in order', () => {
    expect(levelPhrases(1).slice(0, OPENING_PHRASES.length).map((phrase) => phrase.chinese)).toEqual(OPENING_PHRASES);
  });

  it('waits for the levels under it, so the next sentence never changes when one arrives', () => {
    const word = (id: string, simplified: string, level: 2 | 3, examples: [string, string][] = []) => ({
      ...levelWords(1)[0], id, simplified, level, examples: examples.map(([chinese, pinyin]) => ({ chinese, pinyin, spanish: 'x' })),
    });
    setLevelWords(3, [word('ku', '哭', 3, [['你哭。', 'Nǐ kū.'], ['你为什么哭？', 'Nǐ wèishénme kū?']])]);
    try {
      expect(levelsRead([3])).toEqual([1, 2]);
      expect(levelPhrases(3)).toEqual([]);
      setLevelWords(2, [word('weishenme', '为什么', 2)]);
      expect(levelPhrases(3).map((phrase) => phrase.chinese)).toEqual(['你哭。']);
      expect(levelsRead([2])).toEqual([]);
    } finally {
      removeLevelWords(2);
      removeLevelWords(3);
    }
  });

  it('teaches the words of the first sentence first', async () => {
    const learning = await store();
    const [first] = levelPhrases(1);
    expect(learning.previewPlan('today')!.cards.filter((card) => card.intent === 'teach').slice(0, first.introduces.length).map((card) => card.itemId)).toEqual(first.introduces.map(wordItemId));
  });
});

describe('the sentences a session completes', () => {
  it('are read once every word in them has been met', async () => {
    const learning = await store();
    const [first] = levelPhrases(1);
    const taught = learning.previewPlan('today')!.cards.map((card) => card.itemId);
    expect(phrasesRead(taught, learning)).toEqual([]);
    await practise(learning);
    expect(missingWords(first, learning)).toEqual([]);
    expect(phrasesRead(taught, learning)[0].chinese).toBe(first.chinese);
  });

  it('counts as missing every unmet word, also one a topic round would never teach', async () => {
    const learning = await store();
    const phrase = levelPhrases(1).find(({ chinese }) => chinese === '你喜欢喝茶吗？')!;
    expect(missingWords(phrase, learning)).toHaveLength(5);
    const tea = phrase.parts.find(({ text }) => text === '茶')!.wordId!;
    expect(phrasesRead([wordItemId(tea)], learning)).toEqual([]);
  });

  it('takes the levels under the plan as known', async () => {
    const learning = await store();
    vocabularyStore.selectLists(['hsk-3']);
    expect(missingWords(levelPhrases(1)[0], learning)).toEqual([]);
  });
});
