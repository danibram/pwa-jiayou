import { characterLevel, otherCharacters, publishedOnly } from '../data/catalog';
import { common, publishedCharacterRows } from '../data/common';
import { createResource } from 'solid-js';
import { ensureCharacterIndex, hostedCharacters, usingHostedDictionary } from './hostedDictionary';
import { publishedCharacters, searchRow, type SearchIndexRow } from './publishedCharacters';
import { loosePinyin } from '@jiayou/chinese';
import { hskCharacters } from '../data/seed';
import type { HSKCharacter, HskLevel } from '../types';
import { rankBy } from './searchRank';

export type KnownCharacter = Omit<HSKCharacter, 'hsk_level'> & { hsk_level?: HskLevel };
export type { SearchIndexRow };

export const outsideHsk = (char: KnownCharacter) => !char.hsk_level && otherCharacters().has(char.character);

export function characterLevelLabel(char: KnownCharacter) {
  const level = char.hsk_level ?? characterLevel(char.character);
  if (level) return `HSK ${level}`;
  return outsideHsk(char) ? 'Fuera de HSK' : undefined;
}

export { ensureCharacterIndex as prepareGlobalSearch };

// Older releases put examples and origins in the level lists, outside the search index.
export function legacyCharacterDetails(characters: () => string) {
  const [cards] = createResource(
    () => !publishedCharacterRows() && usingHostedDictionary() && characters(),
    async chars => {
      await ensureCharacterIndex().catch(() => {});
      const levels = new Set([...chars].map(char => indexRowFor(char)?.hsk_level).filter(level => level !== undefined));
      const rows = await Promise.all([...levels].map(level => hostedCharacters(level)?.catch(() => [])));
      return new Map(rows.flatMap(list => (list ?? []).map(row => [row.character, row] as const)));
    },
  );
  return cards;
}

function searchIndex(characters: SearchIndexRow[], extra: ReturnType<typeof common>) {
  const byCharacter = new Map<string, KnownCharacter & { gloss: string }>();
  const byRadical = new Map<string, SearchIndexRow[]>();
  const bySound = new Map<string, SearchIndexRow[]>();
  const add = (map: typeof bySound, key: string, row: SearchIndexRow) => {
    const group = map.get(key);
    if (group) group.push(row);
    else map.set(key, [row]);
  };
  for (const row of characters) {
    byCharacter.set(row.character, row);
    add(byRadical, row.radical, row);
    for (const sound of new Set(row.pinyin.split(/[\s,;/]+/).map(loosePinyin))) add(bySound, sound, row);
  }
  for (const char of extra) {
    if (!byCharacter.has(char.character)) byCharacter.set(char.character, searchRow({ ...char, frequency_rank: char.frequency_rank ?? 0 }));
  }
  return { rows: [...byCharacter.values()], byCharacter, byRadical, bySound };
}

let source: HSKCharacter[] | undefined;
let cached: ReturnType<typeof searchIndex> | undefined;
let commonSource: ReturnType<typeof common> | undefined;

function index() {
  const published = publishedCharacters();
  const extra = common();
  if (!cached || published !== source || extra !== commonSource) {
    if (!published && import.meta.env.VITE_KONAE_MEDIA_ROOT) void ensureCharacterIndex().catch(() => {});
    source = published;
    commonSource = extra;
    cached = searchIndex((published ?? (publishedOnly ? [] : hskCharacters)).map(searchRow), extra);
  }
  return cached;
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
  const local = publishedCharacterRows() ? [] : installed.filter((char) => !indexRowFor(char.character));
  const rows = local.length ? [...index().rows, ...local] : index().rows;
  if (!query) return rows;
  return rankBy(rows, query, characterTerms);
}

export { pinyinSyllableHighlights } from './pinyinHighlights';

export const indexSize = () => index().rows.length;

export const characterRecord = (character: string, installed: readonly HSKCharacter[]): KnownCharacter | undefined => {
  if (publishedCharacterRows()) return indexRowFor(character);
  const row = installed.find((item) => item.character === character);
  if (!row) return indexRowFor(character);
  return row.stroke_count ? row : { ...row, stroke_count: __STROKE_COUNTS__[character] ?? 0 };
};
