import type { HskLevel } from './contracts.ts';
import { wordExamples, type VocabularyEntry, type VocabularyExample } from './vocabulary.ts';

/** A piece of a sentence: a word of the catalog, or the punctuation between words. */
export interface PhrasePart { text: string; wordId?: string; context?: true }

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
const WITH_SUFFIX = /^([春夏秋冬]天|[东南西北]边|带子|下面)$/;

const TONES = /[\u0300\u0301\u0304\u030c]/g;
/**
 * How many characters a word of a reading covers. Each run of vowels is one, or as many as it has tone
 * marks, since some readings lack the apostrophe (nǚér). A final -r after another vowel is 儿 (nǎr).
 */
const charactersRead = (word: string): number => {
  const marked = word.normalize('NFD').replace(/\u0308/g, '').toLowerCase();
  const syllables = (marked.match(/[aeiou][aeiou\u0300\u0301\u0304\u030c]*/g) ?? []).reduce((sum, run) => sum + Math.max(1, run.match(TONES)?.length ?? 0), 0);
  const bare = marked.replace(TONES, '');
  if (/^(m|ng?)$/.test(bare)) return 1;
  const erhua = bare.endsWith('r') && !/(?:^|[aeiou'’])er$/.test(bare);
  return syllables + (erhua ? 1 : 0);
};

/** Match a whole spoken word at the same position in both lines, so 东西 cannot illustrate 东. */
export const readsWord = (example: VocabularyExample, word: Pick<VocabularyEntry, 'simplified' | 'pinyin'>): boolean => {
  if (!example.pinyin || !example.chinese.includes(word.simplified) || example.context?.includes(word.simplified)) return false;
  const hanzi = [...example.chinese].filter(char => HAN.test(char)).join('');
  const reading = word.pinyin.toLowerCase().replace(/[\s'’]/g, '');
  let matches = 0;
  let at = 0;
  for (const token of example.pinyin.toLowerCase().split(/\s+/)) {
    const sound = token.replace(/[^\p{L}\p{M}'’]/gu, '');
    const size = charactersRead(sound);
    if (hanzi.slice(at, at + size) === word.simplified && sound.replace(/['’]/g, '') === reading) matches++;
    at += size;
  }
  return at === hanzi.length && matches === example.chinese.split(word.simplified).length - 1;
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
      if (last && !last.wordId && !last.context) last.text += first;
      else parts.push({ text: first });
      rest = rest.slice(first.length);
      continue;
    }
    // The reading separates 片 from 面包 even when the catalog also contains 片面.
    let size = 1;
    while (size < rest.length && !ends.has(read + size) && HAN.test(rest[size])) size++;
    const token = rest.slice(0, size);
    if (!open && ends.has(read + size) && example.context?.includes(token)) {
      parts.push({ text: token, context: true });
      rest = rest.slice(size);
      read += size;
      continue;
    }
    // Keep chūntiān together in pinyin while teaching 春 with 天 as an explicit suffix.
    if (!open && WITH_SUFFIX.test(token) && ends.has(read + size) && example.context?.includes(token[1]) && ids.has(first)) {
      parts.push({ text: first, wordId: ids.get(first) }, { text: token[1], context: true });
      rest = rest.slice(size);
      read += size;
      continue;
    }
    let text = rest.slice(0, LONGEST_WORD);
    while (text && !ids.has(text)) text = text.slice(0, -1);
    if (!text) return null;
    // Keep yào bu yào as 要 + 不 + 要 even when the learner also knows 要不.
    for (let i = 1; i < text.length; i++) {
      if (!ends.has(read + i) || !ids.has(text.slice(0, i))) continue;
      let end = i + 1;
      while (end < rest.length && !ends.has(read + end) && HAN.test(rest[end])) end++;
      const next = rest.slice(i, end);
      if (ids.has(text.slice(i)) || ids.has(next) || example.context?.includes(next)) {
        text = text.slice(0, i);
        break;
      }
    }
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
  const characters = new Set([...ids.keys()].flatMap((text) => [...text]));
  for (const word of words) {
    if (!inReach(word)) continue;
    // 还 is hái in HSK 2 and huán in HSK 3: in its own examples a word means itself.
    const reading = ids.get(word.simplified) === word.id ? ids : new Map(ids).set(word.simplified, word.id);
    for (const example of wordExamples(word)) {
      if (left.has(example.chinese)) continue;
      if (example.context?.some((text) => [...text].some((char) => !characters.has(char)))) continue;
      const parts = phraseParts(example, reading);
      const used = [...new Set(parts?.flatMap((part) => part.wordId ?? []))].filter((id) => own.has(id));
      if (parts && used.length) left.set(example.chinese, { ...example, parts, own: used });
    }
  }

  const path: Phrase[] = [];
  const known = new Set<string>();
  // Each new word changes the score of only the sentences that use it.
  type Candidate = { chinese: string; length: number; fresh: number; linkedAt: number };
  const candidates: Candidate[] = [];
  const byWord = new Map<string, Candidate[]>();
  for (const [chinese, phrase] of left) {
    const candidate = { chinese, length: phrase.parts.length, fresh: phrase.own.length, linkedAt: -1 };
    candidates.push(candidate);
    for (const id of phrase.own) {
      const group = byWord.get(id) ?? [];
      group.push(candidate);
      byWord.set(id, group);
    }
  }
  const take = (chinese: string) => {
    const found = left.get(chinese);
    if (!found) return;
    left.delete(chinese);
    const { own: used, ...phrase } = found;
    const introduces = used.filter((id) => !known.has(id));
    if (!introduces.length) return;
    path.push({ ...phrase, introduces });
    for (const id of introduces) {
      known.add(id);
      for (const candidate of byWord.get(id) ?? []) {
        candidate.fresh--;
        candidate.linkedAt = path.length;
      }
    }
  };
  opening.forEach(take);
  for (;;) {
    let best: Candidate | undefined;
    let lowestCost = Infinity;
    for (const candidate of candidates) {
      if (!candidate.fresh) continue;
      const linked = candidate.linkedAt === path.length;
      const cost = Math.max(0, candidate.fresh - EASY) * 10_000 + (linked ? 0 : 100) + candidate.length;
      if (cost < lowestCost) {
        best = candidate;
        lowestCost = cost;
      }
    }
    if (!best) return path;
    take(best.chinese);
  }
};
