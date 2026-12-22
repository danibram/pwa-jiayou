import { createSignal } from 'solid-js';
import { loosePinyin, mainMeaning, withToneSandhi } from '@jiayou/chinese';
import commonCharacters from '../data/commonCharacters.json';
import rawIndex from '../data/searchIndex.json';
import type { HSKCharacter, HskLevel } from '../types';
import { rankBy } from './searchRank';

export type KnownCharacter = Omit<HSKCharacter, 'hsk_level'> & { hsk_level?: HskLevel };
export type SearchIndexRow = HSKCharacter & { gloss: string };

function searchIndex(characters: HSKCharacter[]) {
  const byCharacter = new Map<string, KnownCharacter & { gloss: string }>();
  const byRadical = new Map<string, SearchIndexRow[]>();
  const bySound = new Map<string, SearchIndexRow[]>();
  const add = (map: typeof bySound, key: string, row: SearchIndexRow) => {
    const group = map.get(key);
    if (group) group.push(row);
    else map.set(key, [row]);
  };
  function register<T extends KnownCharacter>(char: T) {
    const { example } = char;
    const row = {
      ...char,
      gloss: char.gloss ?? mainMeaning(char),
      stroke_count: char.stroke_count || __STROKE_COUNTS__[char.character] || 0,
      example: example && { ...example, pinyin: withToneSandhi(example.word, example.pinyin) },
    };
    byCharacter.set(row.character, row);
    return row;
  }
  const hsk = characters.map((char) => {
    const row = register(char);
    add(byRadical, row.radical, row);
    for (const sound of new Set(row.pinyin.split(/[\s,;/]+/).map(loosePinyin))) add(bySound, sound, row);
    return row;
  });
  for (const char of commonCharacters) {
    if (!byCharacter.has(char.character)) register({ ...char, frequency_rank: 0 });
  }
  return { hsk, rows: [...byCharacter.values()], byCharacter, byRadical, bySound };
}

const [index, setIndex] = createSignal(searchIndex(rawIndex.map((row) => ({
  ...row, definition: row.definition ?? row.gloss, stroke_count: 0, general_standard: 0, frequency_rank: 0,
})) as HSKCharacter[]));

export function setCharacterSearch(characters: HSKCharacter[]) {
  return setIndex(searchIndex(characters)).hsk;
}

export const indexRowFor = (character: string) => index().byCharacter.get(character);
export const charactersBySound = (base: string) => index().bySound.get(base) ?? [];

export const charactersWithRadical = (radical: string, except: string, levels: readonly HskLevel[]): SearchIndexRow[] =>
  (index().byRadical.get(radical) ?? [])
    .filter((row) => row.character !== except && row.character !== radical && levels.includes(row.hsk_level))
    .sort((a, b) => a.hsk_level - b.hsk_level);

export const characterTerms = (char: KnownCharacter) => ({
  hanzi: [char.character, char.traditional],
  pinyin: char.pinyin,
  gloss: char.gloss && !char.definition.startsWith(char.gloss)
    ? [char.gloss, char.definition].join('; ')
    : char.definition,
});

export function searchCharacters(query: string, installed: readonly HSKCharacter[]): KnownCharacter[] {
  const local = installed.filter((char) => !indexRowFor(char.character));
  const rows = local.length ? [...index().rows, ...local] : index().rows;
  if (!query) return rows;
  return rankBy(rows, query, characterTerms);
}

export { pinyinSyllableHighlights } from './pinyinHighlights';

export const indexSize = () => index().rows.length;

export const characterRecord = (character: string, installed: readonly HSKCharacter[]): KnownCharacter | undefined => {
  const row = installed.find((item) => item.character === character);
  if (!row) return indexRowFor(character);
  return row.stroke_count ? row : { ...row, stroke_count: __STROKE_COUNTS__[character] ?? 0 };
};
