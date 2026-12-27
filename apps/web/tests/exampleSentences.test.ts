import { expect, it } from 'vitest';
import { readsWord } from '@jiayou/content';
import { characterExamples, higherExample } from '../src/data/exampleSentences';
import { hskCharacters as index } from '../src/data/seed';
import { indexRowFor } from '../src/utils/characterSearch';
import { vocabulary, vocabularyByLevel } from './fixtures/levelWords';

it('shows a sentence for every HSK character with just its level selected', () => {
  const missing = [];
  for (const { character } of index) {
    const char = indexRowFor(character)!;
    const level = char.hsk_level!;
    const [first, second] = characterExamples(char, vocabularyByLevel[level], [level]);
    if (first?.level !== level || !first.phrase.chinese.includes(character) || !first.phrase.pinyin ||
        !first.phrase.spanish || second?.phrase.chinese === first.phrase.chinese) missing.push(character);
  }
  expect(missing).toEqual([]);
});

it('can show a second sentence from another active card at the same level', () => {
  const char = indexRowFor('链')!;
  const necklace = vocabulary.find(word => word.simplified === '项链')!;
  const silver = vocabulary.find(word => word.simplified === '银')!;
  const examples = characterExamples(char, [necklace, silver], [5], necklace);
  expect(examples.map(row => row.level)).toEqual([5, 5]);
  expect(examples[1].phrase.chinese).toBe(silver.examples![0].chinese);
  expect(examples[1].phrase.parts).toContainEqual({ text: '项链', wordId: necklace.id });
  expect(characterExamples(char, [necklace], [5], necklace)).toHaveLength(1);
});

it('keeps the supplementary sentences distinct and within the character lists', () => {
  const seen = new Set(vocabulary.flatMap(word => word.examples?.map(row => row.chinese) ?? []));
  const targets = new Set<string>();
  const levels = new Map<string, number>(index.map(row => [row.character, row.hsk_level]));
  for (const word of vocabulary) {
    for (const char of word.characters) levels.set(char, Math.min(levels.get(char) ?? 7, word.level));
  }
  const sentences = new Map<string, string>();
  for (const { character, sentence } of index) {
    if (sentence) sentences.set(sentence.chinese, (sentences.get(sentence.chinese) ?? '') + character);
  }
  for (const [chinese, chars] of sentences) {
    const row = { chinese, targets: chars };
    expect(seen.has(row.chinese), row.chinese).toBe(false);
    seen.add(row.chinese);
    const level = indexRowFor(row.targets[0])!.hsk_level!;
    for (const char of row.targets) {
      expect(targets.has(char), char).toBe(false);
      targets.add(char);
      expect(indexRowFor(char)?.hsk_level).toBe(level);
      expect(row.chinese).toContain(char);
    }
    // Xindongfang HSK 1 lists 觉得 at no. 96. The app teaches 得 in HSK 2.
    const text = row.targets === '觉' ? row.chinese.replace('觉得', '觉') : row.chinese;
    expect([...text].filter(c => /\p{Script=Han}/u.test(c) && (levels.get(c) ?? 7) > level), text).toEqual([]);
  }
});

it('matches a complete word with its reading at the right position', () => {
  const example = { chinese: '他还没还书。', pinyin: 'Tā hái méi huán shū.', spanish: 'Todavía no ha devuelto el libro.' };
  const huan = { simplified: '还', pinyin: 'huán' };
  expect(readsWord(example, huan)).toBe(false);
  expect(readsWord({ ...example, chinese: '请还书。', pinyin: 'Qǐng huán shū.' }, huan)).toBe(true);
  expect(readsWord({ ...example, context: ['还'] }, huan)).toBe(false);
  expect(readsWord({ ...example, chinese: '还没到。', pinyin: 'Hái méi dào.' }, huan)).toBe(false);
  const east = vocabulary.find(word => word.simplified === '东')!;
  const things = { ...vocabulary[0], level: 4 as const, examples: [{ chinese: '买东西。', pinyin: 'Mǎi dōngxi.', spanish: 'Comprar cosas.' }] };
  expect(higherExample(east, [things])).toBeUndefined();
});
