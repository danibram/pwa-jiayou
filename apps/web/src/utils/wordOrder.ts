import type { HskLevel } from '../types';
import { characterLevel } from '../data/catalog';
import { firstWords } from '../data/seed';
import { legacyVocabulary } from '../data/legacyVocabulary';

interface OrderableWord {
  id?: string;
  level?: HskLevel;
  simplified?: string;
  characters: string[];
}

export function starterIds(words: readonly { id: string; starterRank?: number }[]) {
  return words.filter(word => word.starterRank !== undefined)
    .sort((a, b) => a.starterRank! - b.starterRank!).map(word => word.id);
}

/** Words a beginner can use on day one (hola, yo, gracias, uno…), taught before the frequency order. */
export let STARTER_WORDS: readonly string[] = firstWords.length ? starterIds(firstWords) : legacyVocabulary.words;

/** For sorting by level: words outside HSK go after HSK 6. */
export const levelRank = (word: { level?: HskLevel }): number => word.level ?? 7;

/** A character's place in frequency order. Characters of unloaded levels sort after loaded ones of the same level. */
const charRank = (char: string, ranks: Map<string, number>): number =>
  ranks.get(char) ?? 100_000 + (characterLevel(char) ?? 7) * 10_000;

/**
 * New words in teaching order. They come sentence by sentence, following `phrases`, so a learner soon
 * reads whole ones. The words without a sentence are spread among them. Those take turns between
 * levels, lowest first, and inside a level go the starter words first, in their order, then by the
 * frequency of their rarest character, because frequency alone opens with particles (的, 了) that a
 * beginner cannot use yet.
 */
export const orderForLearning = <T extends OrderableWord>(
  words: T[], frequencyOrder: readonly string[], starterWords: readonly string[] = STARTER_WORDS, phrases: readonly (readonly string[])[] = [],
): T[] => {
  const ranks = new Map<string, number>();
  frequencyOrder.forEach((char, index) => { if (!ranks.has(char)) ranks.set(char, index); });
  const first = new Map(starterWords.map((word, index) => [word, index - starterWords.length]));
  const score = (word: T) => first.get(word.id ?? '') ?? first.get(word.simplified ?? '')
    ?? Math.max(...word.characters.map((char) => charRank(char, ranks)), 0);

  const byId = new Map(words.map((word) => [word.id, word]));
  const sentences = phrases.map((ids) => ids.flatMap((id) => byId.get(id) ?? [])).filter((group) => group.length > 0);
  const placed = new Set(sentences.flat());
  const byLevel = new Map<number, T[]>();
  for (const word of words) {
    if (placed.has(word)) continue;
    const list = byLevel.get(levelRank(word));
    if (list) list.push(word);
    else byLevel.set(levelRank(word), [word]);
  }
  const queues = [...byLevel.entries()].sort(([a], [b]) => a - b).map(([, list]) =>
    list.map((word, index) => ({ word, index, score: score(word) })).sort((a, b) => a.score - b.score || a.index - b.index));
  const rest: T[] = [];
  for (let round = 0; queues.some((queue) => round < queue.length); round++) {
    for (const queue of queues) if (round < queue.length) rest.push(queue[round].word);
  }

  const every = Math.max(1, Math.ceil(sentences.length / Math.max(1, rest.length)));
  let next = 0;
  const out = sentences.flatMap((group, index) => ((index + 1) % every === 0 && next < rest.length ? [...group, rest[next++]] : group));
  return [...out, ...rest.slice(next)];
};

/** The words of a topic in the order its rounds teach them: HSK 1 first, words outside HSK last. */
export const orderByLevel = <T extends OrderableWord>(words: T[], frequencyOrder: readonly string[], phrases?: readonly (readonly string[])[]): T[] => {
  const levels = [...new Set(words.map(levelRank))].sort((a, b) => a - b);
  return levels.flatMap((level) => orderForLearning(words.filter((word) => levelRank(word) === level), frequencyOrder, STARTER_WORDS, phrases));
};

export function installStarterWords(words: string[]) { STARTER_WORDS = words; }
