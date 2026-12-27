import { createSignal } from 'solid-js';
import { mainMeaning, withToneSandhi } from '@jiayou/chinese';
import type { HSKCharacter } from '../types';

export type SearchIndexRow = HSKCharacter & { gloss: string };

export const [publishedCharacters, setPublishedCharacters] = createSignal<HSKCharacter[]>();

export function searchRow<T extends Omit<HSKCharacter, 'hsk_level'>>(char: T) {
  const { example } = char;
  return {
    ...char,
    gloss: char.gloss ?? mainMeaning(char),
    stroke_count: char.stroke_count || __STROKE_COUNTS__[char.character] || 0,
    example: example && { ...example, pinyin: withToneSandhi(example.word, example.pinyin) },
  };
}
