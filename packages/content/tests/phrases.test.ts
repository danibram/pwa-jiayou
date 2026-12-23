import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { phraseParts, phrasePath, type PhraseWord } from '../src/phrases.ts';

const word = (simplified: string, level: 1 | 2, ...examples: [string, string][]): PhraseWord => ({
  id: simplified, simplified, level,
  examples: examples.map(([chinese, pinyin]) => ({ chinese, pinyin, spanish: 'x' })),
});
const ids = (...words: string[]) => new Map(words.map((text) => [text, text]));
const texts = (chinese: string, pinyin: string, words: string[]) =>
  phraseParts({ chinese, pinyin, spanish: 'x' }, ids(...words))?.map((part) => part.text) ?? null;

describe('phraseParts', () => {
  it('cuts a sentence into the words of the catalog and its punctuation', () => {
    expect(texts('你好吗？', 'Nǐ hǎo ma?', ['你', '好', '吗'])).toEqual(['你', '好', '吗', '？']);
    expect(texts('你去哪儿？', 'Nǐ qù nǎr?', ['你', '去', '哪儿'])).toEqual(['你', '去', '哪儿', '？']);
  });
  it('refuses a word missing from the catalog, and one it could only read by its pieces', () => {
    expect(texts('你忙吗？', 'Nǐ máng ma?', ['你', '吗'])).toBeNull();
    expect(texts('很好看', 'Hěn hǎokàn', ['很', '好', '看'])).toBeNull();
    expect(texts('这个好', 'Zhège hǎo', ['这', '个', '好'])).toEqual(['这', '个', '好']);
  });
  it('counts the characters of a reading written without its apostrophe', () => {
    expect(texts('我女儿好', 'Wǒ nǚér hǎo', ['我', '女儿', '好'])).toEqual(['我', '女儿', '好']);
  });
});

describe('phrasePath', () => {
  const words = [
    word('我', 1, ['我喝茶。', 'Wǒ hē chá.']), word('喝', 1), word('茶', 1), word('水', 1, ['我喝水。', 'Wǒ hē shuǐ.']),
    word('你', 1, ['你好！', 'Nǐ hǎo!']), word('好', 1), word('狗', 1, ['狗跑。', 'Gǒu pǎo.']),
    word('咖啡', 2, ['我喝咖啡。', 'Wǒ hē kāfēi.']),
  ];
  it('starts with the opening, then follows a word of the phrase before', () => {
    expect(phrasePath([1], words, ['我喝茶。']).map((phrase) => phrase.chinese)).toEqual(['我喝茶。', '我喝水。', '你好！']);
  });
  it('introduces each word of the level once, and none of another level', () => {
    expect(phrasePath([1], words).flatMap((phrase) => phrase.introduces).sort()).toEqual(['我', '喝', '茶', '水', '你', '好'].sort());
    expect(phrasePath([2], words).map(({ chinese, introduces }) => ({ chinese, introduces }))).toEqual([{ chinese: '我喝咖啡。', introduces: ['咖啡'] }]);
  });
  it('joins the levels studied together, and leaves out a sentence with a word of a level between them', () => {
    expect(phrasePath([1, 2], words, ['我喝茶。']).map((phrase) => phrase.chinese)).toEqual(['我喝茶。', '我喝水。', '你好！', '我喝咖啡。']);
    const third = { ...word('杯子', 2, ['我喝咖啡。', 'Wǒ hē kāfēi.']), level: 3 as const };
    expect(phrasePath([1, 3], [...words, third]).map((phrase) => phrase.chinese)).not.toContain('我喝咖啡。');
  });
  it('gives each of two words written the same its own examples', () => {
    const twins = [word('我', 1), { ...word('还', 1, ['我还好', 'Wǒ hái hǎo']), id: 'hai' }, word('好', 1), { ...word('还', 2, ['我还你', 'Wǒ huán nǐ']), id: 'huan' }, word('你', 1)];
    expect(phrasePath([2], twins)).toMatchObject([{ chinese: '我还你', introduces: ['huan'] }]);
  });
});

describe('the published catalog', () => {
  const words = JSON.parse(readFileSync(new URL('../../../content/snapshot.json', import.meta.url), 'utf8')).vocabulary as PhraseWord[];
  it.each([[1, 120], [2, 120], [3, 240]] as const)('HSK %i has phrases for at least %i words', (level, least) => {
    expect(phrasePath([level], words).flatMap((phrase) => phrase.introduces).length).toBeGreaterThanOrEqual(least);
  });
  it('never reaches a sentence of HSK 1 and 2 before the words it uses', () => {
    const taught = new Set<string>();
    for (const { parts, introduces } of phrasePath([1, 2], words)) {
      introduces.forEach((id) => taught.add(id));
      expect(parts.filter(({ wordId }) => wordId && !taught.has(wordId))).toEqual([]);
    }
  });
});
