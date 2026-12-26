import { phrasePath, wordExamples, type Phrase, type PhrasePart, type PhraseWord } from '@jiayou/content';
import type { HskLevel } from '../types';
import { hasLevelWords, levelWords, vocabularyLevels, type CatalogEntry } from './vocabulary';

/**
 * The first sentences of HSK 1, chosen by hand so the first days read like one conversation. Each is
 * an example of the catalog and uses its words in the meaning the app teaches. One that the editor
 * removes drops out, and the rest go on.
 */
export const OPENING_PHRASES: readonly string[] = [
  '你今天好吗？', '我很好，你呢？', '你叫什么名字？', '你想喝什么？', '你喜欢喝茶吗？', '你住在哪儿？',
  '我住在北京。', '你是中国人吗？', '“谢谢你！”“不客气。”', '好，明天再见！', '你好，你爸爸妈妈好吗？',
];

/** The sentences of some levels, in the order their words are taught. */
export interface PhrasePath {
  phrases: readonly Phrase[];
  /** The sentence each word is learned for. */
  byWord: ReadonlyMap<string, Phrase>;
}

/** The levels under these ones, whose words their sentences use. Levels without sentences need none. */
export const levelsRead = (levels: readonly HskLevel[]): HskLevel[] =>
  levels.some((level) => levelWords(level).some((word) => wordExamples(word).length > 0))
    ? vocabularyLevels.filter((level) => level < Math.min(...levels))
    : [];

/** The path a level follows on its own page: the plan's while the plan holds it, so Home and the page agree. */
export const phrasesOfLevel = (level: HskLevel, planned: readonly HskLevel[]): PhrasePath => phrasesOf(planned.includes(level) ? planned : [level]);

const paths = new Map<string, PhrasePath & { words: readonly CatalogEntry[][] }>();

/** A card can show its own sentence before the other levels of the study path have downloaded. */
export const exampleForWord = (word: PhraseWord, omit?: string): Phrase | undefined => {
  const example = wordExamples(word).find((row) => row.chinese !== omit && row.pinyin && row.chinese.includes(word.simplified));
  if (!example) return;
  const parts: PhrasePart[] = [];
  for (const [index, piece] of example.chinese.split(word.simplified).entries()) {
    if (index) parts.push({ text: word.simplified, wordId: word.id });
    for (const text of piece.match(/\p{Script=Han}|\P{Script=Han}+/gu) ?? []) {
      parts.push(/\p{Script=Han}/u.test(text) ? { text, context: true } : { text });
    }
  }
  return { ...example, parts, introduces: [] };
};

/**
 * The path of these levels studied together. Worked out once, and again when the words it reads change.
 * It is empty until every level under them is on the device: with one missing, some sentences would drop
 * out, and the next one would change when it arrives.
 */
export const phrasesOf = (levels: readonly HskLevel[]): PhrasePath => {
  const key = [...levels].sort().join();
  const words = vocabularyLevels.map(levelWords);
  const cached = paths.get(key);
  if (cached && cached.words.every((list, index) => list === words[index])) return cached;
  const under = levelsRead(levels);
  const reads = levels.length > 0 && under.every(hasLevelWords) && levels.some((level) => levelWords(level).some((word) => wordExamples(word).length > 0));
  const phrases = reads ? phrasePath(levels, words.flat(), levels.includes(1) ? OPENING_PHRASES : []) : [];
  const built = { words, phrases, byWord: new Map(phrases.flatMap((phrase) => phrase.introduces.map((id) => [id, phrase] as const))) };
  paths.set(key, built);
  return built;
};
