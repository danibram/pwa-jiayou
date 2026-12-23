import type { HskLevel } from './contracts.ts';
import { wordExamples, type VocabularyEntry, type VocabularyExample } from './vocabulary.ts';

/** A piece of a sentence: a word of the catalog, or the punctuation between words. */
export interface PhrasePart { text: string; wordId?: string }

export interface Phrase extends VocabularyExample {
  parts: readonly PhrasePart[];
  /** The words of its path's levels that no earlier phrase of the path uses, in reading order. */
  introduces: readonly string[];
}

export type PhraseWord = Pick<VocabularyEntry, 'id' | 'simplified' | 'level' | 'examples' | 'example'>;

const HAN = /\p{Script=Han}/u;
const LONGEST_WORD = 5;
/** A phrase asks for this many new words at most, while some phrase does. */
const EASY = 3;
/** One word in pinyin that a learner still reads as its parts: 这个, 中国人, 二十. */
const TRANSPARENT = /^([这那哪几][个些]|.国人|[一二三四五六七八九十]+[月岁]?)$/;

const TONES = /[\u0300\u0301\u0304\u030c]/g;
/**
 * How many characters a word of a reading covers. Each run of vowels is one, or as many as it has tone
 * marks, since some readings lack the apostrophe (nǚér). A final -r after another vowel is 儿 (nǎr).
 */
const charactersRead = (word: string): number => {
  const marked = word.normalize('NFD').replace(/\u0308/g, '').toLowerCase();
  const syllables = (marked.match(/[aeiou][aeiou\u0300\u0301\u0304\u030c]*/g) ?? []).reduce((sum, run) => sum + Math.max(1, run.match(TONES)?.length ?? 0), 0);
  return syllables + (/[^e]r$/.test(marked.replace(TONES, '')) ? 1 : 0);
};

/** Where each word of the reading ends, in characters, or null when the reading does not fit the sentence. */
const wordEnds = ({ chinese, pinyin }: VocabularyExample): Set<number> | null => {
  const ends = new Set<number>();
  let at = 0;
  for (const word of pinyin?.split(/\s+/) ?? []) ends.add(at += charactersRead(word.replace(/[^\p{L}\p{M}'’]/gu, '')));
  return at > 0 && at === [...chinese].filter((char) => HAN.test(char)).length ? ends : null;
};

/**
 * The sentence cut into words, or null when a piece of it is not in `ids`. The reading says where a
 * word ends: 好看 is not 好 and 看, and cutting it there would teach the wrong meaning.
 */
export const phraseParts = (example: VocabularyExample, ids: ReadonlyMap<string, string>): PhrasePart[] | null => {
  const ends = wordEnds(example);
  if (!ends) return null;
  const parts: PhrasePart[] = [];
  let read = 0;
  let open = '';
  let rest = example.chinese;
  while (rest) {
    const [first] = rest;
    if (!HAN.test(first)) {
      const last = parts.at(-1);
      if (last && !last.wordId) last.text += first;
      else parts.push({ text: first });
      rest = rest.slice(first.length);
      continue;
    }
    let text = rest.slice(0, LONGEST_WORD);
    while (text && !ids.has(text)) text = text.slice(0, -1);
    if (!text) return null;
    parts.push({ text, wordId: ids.get(text)! });
    rest = rest.slice(text.length);
    read += text.length;
    const inside = open !== '';
    open += text;
    if (!ends.has(read)) continue;
    if (inside && !TRANSPARENT.test(open)) return null;
    open = '';
  }
  return parts;
};

/**
 * Some levels studied together, as a path of sentences their learner can read whole: every word is of one
 * of them or of a level under the lowest, which the learner is taken to know. `opening` comes first. After it, each phrase asks for one to three new words where it
 * can, shares a word the one before it introduced where it can, and is short. The path depends only
 * on the words, so what comes tomorrow does not change with what is practised today.
 */
export const phrasePath = (levels: readonly HskLevel[], words: readonly PhraseWord[], opening: readonly string[] = []): Phrase[] => {
  const lowest = Math.min(...levels);
  const inReach = ({ level }: PhraseWord) => level !== undefined && (level < lowest || levels.includes(level));
  const ids = new Map<string, string>();
  const own = new Set<string>();
  for (const word of [...words].sort((a, b) => (a.level ?? 7) - (b.level ?? 7))) {
    if (!inReach(word)) continue;
    if (!ids.has(word.simplified)) ids.set(word.simplified, word.id);
    if (word.level! >= lowest) own.add(word.id);
  }
  const left = new Map<string, Omit<Phrase, 'introduces'> & { own: string[] }>();
  for (const word of words) {
    if (!inReach(word)) continue;
    // 还 is hái in HSK 2 and huán in HSK 3: in its own examples a word means itself.
    const reading = ids.get(word.simplified) === word.id ? ids : new Map(ids).set(word.simplified, word.id);
    for (const example of wordExamples(word)) {
      if (left.has(example.chinese)) continue;
      const parts = phraseParts(example, reading);
      const used = [...new Set(parts?.flatMap((part) => part.wordId ?? []))].filter((id) => own.has(id));
      if (parts && used.length) left.set(example.chinese, { ...example, parts, own: used });
    }
  }

  const path: Phrase[] = [];
  const known = new Set<string>();
  const take = (chinese: string) => {
    const found = left.get(chinese);
    if (!found) return;
    left.delete(chinese);
    const { own: used, ...phrase } = found;
    const introduces = used.filter((id) => !known.has(id));
    if (!introduces.length) return;
    introduces.forEach((id) => known.add(id));
    path.push({ ...phrase, introduces });
  };
  opening.forEach(take);
  for (;;) {
    const before = new Set(path.at(-1)?.introduces);
    let best: { chinese: string; cost: number } | null = null;
    for (const [chinese, phrase] of left) {
      const fresh = phrase.own.filter((id) => !known.has(id)).length;
      if (!fresh) { left.delete(chinese); continue; }
      const linked = phrase.own.some((id) => before.has(id));
      const cost = Math.max(0, fresh - EASY) * 10_000 + (linked ? 0 : 100) + phrase.parts.length;
      if (!best || cost < best.cost) best = { chinese, cost };
    }
    if (!best) return path;
    take(best.chinese);
  }
};
