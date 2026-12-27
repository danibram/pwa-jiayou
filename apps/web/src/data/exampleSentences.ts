import { referenceData } from '../utils/resourceFiles';
import { pinyinParts } from '@jiayou/chinese';
import { readsWord, wordExamples, type CatalogEntry, type HskLevel, type Phrase, type VocabularyEntry, type VocabularyExample } from '@jiayou/content';
import type { KnownCharacter } from '../utils/characterSearch';
import { exampleForWord, phrasesOf } from './phrases';
import characterSentences from './characterSentences.json';

export type CharacterExample = { level: HskLevel; phrase: Phrase; wordId?: string };

let source = characterSentences;
const build = (rows: typeof characterSentences) => new Map(rows.flatMap(row => [...row.targets].map(char => [char, row] as const)));

let byCharacter = build(source);

export function higherExample(word: VocabularyEntry, selected: readonly VocabularyEntry[], omit?: string) {
  if (!word.level || word.examples?.length === 0) return;
  let best: { level: HskLevel; example: VocabularyExample } | undefined;
  for (const other of selected) {
    if (!other.level || other.level <= word.level || (best && other.level > best.level)) continue;
    for (const example of wordExamples(other)) {
      if (example.chinese === omit || !readsWord(example, word)) continue;
      if (best?.level === other.level && best.example.chinese.length >= example.chinese.length) continue;
      best = { level: other.level, example };
    }
  }
  return best;
}

function standalone(character: string, level: HskLevel): CharacterExample | undefined {
  const current = referenceData('characterSentences', characterSentences);
  if (current !== source) byCharacter = build(source = current);
  const row = byCharacter.get(character);
  if (!row) return;
  const parts = [...row.chinese].map(text => /\p{Script=Han}/u.test(text) ? { text, context: true as const } : { text });
  return { level, phrase: { ...row, parts, introduces: [] } };
}

export function characterExamples(
  char: KnownCharacter, selected: readonly VocabularyEntry[], levels: readonly HskLevel[], current?: VocabularyEntry,
): CharacterExample[] {
  const readings = char.pinyin.toLowerCase().split(/[\s,;/]+/);
  const matches = selected.filter((word): word is CatalogEntry => {
    if (!word.level || word.id === current?.id) return false;
    const at = word.characters.indexOf(char.character);
    return at >= 0 && readings.includes(pinyinParts(word.pinyin)[at]?.syllable.toLowerCase());
  }).sort((a, b) => a.level - b.level || a.characters.length - b.characters.length);
  const result: CharacterExample[] = [];
  const add = (word: VocabularyEntry, lesson = false) => {
    if (!word.level) return;
    const learned = lesson && phrasesOf([word.level]).byWord.get(word.id);
    const phrase = learned || exampleForWord(word, result[0]?.phrase.chinese);
    if (phrase) result.push({ level: word.level, wordId: word.id, phrase });
  };
  if (current?.characters.includes(char.character)) add(current);
  const level = char.hsk_level;
  if (level && levels.includes(level)) {
    const own = matches.find(word => word.level === level);
    if (own && result[0]?.level !== level) add(own, !result.length);
    else if (!own) {
      const extra = standalone(char.character, level);
      if (extra && extra.phrase.chinese !== result[0]?.phrase.chinese) result.push(extra);
    }
  }
  if (!result.length && matches.length) add(matches[0], true);
  if (result.length !== 1) return result;
  const first = result[0];
  const higher = matches.find(word => word.level > first.level);
  if (higher) add(higher);
  const source = current?.id === first.wordId ? current : matches.find(word => word.id === first.wordId);
  if (source && result.length === 1) {
    const more = higherExample(source, selected, first.phrase.chinese);
    if (more) {
      const phrase = exampleForWord({ ...source, examples: [more.example] });
      if (phrase) result.push({ level: more.level, wordId: source.id, phrase });
    }
  }
  if (result.length === 1) {
    const next = matches.find(word => word.level === first.level && word.id !== first.wordId) ?? source;
    if (next) add(next);
  }
  if (result.length === 1 && source && source.examples?.length !== 0) {
    for (const word of selected) {
      if (word.level !== first.level || word.id === source.id) continue;
      const other = wordExamples(word).find(row => row.chinese !== first.phrase.chinese && readsWord(row, source));
      if (!other) continue;
      add({ ...source, examples: [other] });
      break;
    }
  }
  return result;
}
