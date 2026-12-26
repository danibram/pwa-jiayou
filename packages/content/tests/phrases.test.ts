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
  it('can teach the stem of a season without changing the spelling of its pinyin', () => {
    const example = { chinese: '春天', pinyin: 'chūntiān', spanish: 'primavera' };
    expect(phraseParts(example, ids('春'))).toBeNull();
    expect(phraseParts({ ...example, context: ['天'] }, ids('春', '春天'))).toEqual([
      { text: '春', wordId: '春' }, { text: '天', context: true },
    ]);
    expect(phraseParts({ chinese: '东西', pinyin: 'dōngxi', spanish: 'cosa', context: ['西'] }, ids('东'))).toBeNull();
  });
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
    expect(texts('嗯，好。', 'Ǹg, hǎo.', ['嗯', '好'])).toEqual(['嗯', '，', '好', '。']);
    expect(texts('我女儿好', 'Wǒ nǚér hǎo', ['我', '女儿', '好'])).toEqual(['我', '女儿', '好']);
    expect(texts('女儿在这儿。', "Nǚ'ér zài zhèr.", ['女儿', '在', '这儿'])).toEqual(['女儿', '在', '这儿', '。']);
    expect(texts('二儿子', 'Èr érzi', ['二', '儿子'])).toEqual(['二', '儿子']);
  });
  it('distinguishes separate words from compounds as more levels are installed', () => {
    expect(texts('一片面包', 'Yí piàn miànbāo', ['一', '片', '片面', '面包'])).toEqual(['一', '片', '面包']);
    const words = ['要', '不', '要不', '只', '只要', '十', '分', '十分'];
    expect(texts('要不要？', 'Yào bu yào?', words)).toEqual(['要', '不', '要', '？']);
    expect(texts('只要', 'Zhǐ yào', words)).toEqual(['只', '要']);
    expect(texts('只要', 'Zhǐyào', words)).toEqual(['只要']);
    expect(texts('十分', 'Shí fēn', words)).toEqual(['十', '分']);
    expect(texts('十分', 'Shífēn', words)).toEqual(['十分']);
  });
  it('only accepts listed context and never teaches it as a different card', () => {
    const example = { chinese: '他们种茶。', pinyin: 'Tāmen zhòng chá.', spanish: 'Cultivan té.' };
    const catalog = ids('他', '种', '茶');
    expect(phraseParts({ ...example, context: ['们'] }, catalog)).toBeNull();
    expect(phraseParts({ ...example, context: ['他们', '种'] }, catalog)).toEqual([
      { text: '他们', context: true }, { text: '种', context: true }, { text: '茶', wordId: '茶' }, { text: '。' },
    ]);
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
  it.each([1, 2, 3, 4, 5, 6] as const)('HSK %i covers every word with a sentence at its level', (level) => {
    const taught = new Set(phrasePath([level], words).flatMap((phrase) => phrase.introduces));
    expect(words.filter(w => w.level === level && !taught.has(w.id)).map(w => w.simplified)).toEqual([]);
    const reachable = words.filter(w => w.level && w.level <= level);
    const characters = new Set(reachable.flatMap(w => [...w.simplified]));
    const entries = words.filter(w => w.level === level);
    expect(entries.filter(w => !w.examples?.length).map(w => w.simplified)).toEqual([]);
    const unknown = entries.flatMap(w => w.examples?.filter(e => [...e.chinese].some(c => /\p{Script=Han}/u.test(c) && !characters.has(c))) ?? []);
    expect(unknown).toEqual([]);
    const catalog = new Map<string, string>();
    for (const w of reachable) if (!catalog.has(w.simplified)) catalog.set(w.simplified, w.id);
    const missing = entries.flatMap(w => {
      const reading = catalog.get(w.simplified) === w.id ? catalog : new Map(catalog).set(w.simplified, w.id);
      return w.examples?.filter(e => !phraseParts(e, reading)?.some(p => p.wordId === w.id)) ?? [];
    });
    expect(missing.map(e => e.chinese)).toEqual([]);
  });
  it('shows both the reading and the translation for each published sentence', () => {
    const incomplete = words.flatMap(word => word.examples?.filter(e => !e.pinyin?.trim() || !e.spanish.trim() || !e.chinese.includes(word.simplified)) ?? []);
    expect(incomplete).toEqual([]);
  });
  it('keeps every card in the combined path when longer words become available', () => {
    const all = phrasePath([1, 2, 3, 4, 5, 6], words);
    const taught = new Set(all.flatMap((phrase) => phrase.introduces));
    expect(words.filter(w => w.level && !taught.has(w.id)).map(w => w.simplified)).toEqual([]);
  });
  it('never reaches a sentence of HSK 1 and 2 before the words it uses', () => {
    const taught = new Set<string>();
    for (const { parts, introduces } of phrasePath([1, 2], words)) {
      introduces.forEach((id) => taught.add(id));
      expect(parts.filter(({ wordId }) => wordId && !taught.has(wordId))).toEqual([]);
    }
  });
});
