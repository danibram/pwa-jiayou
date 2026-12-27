import type { CharacterOrigin, CharacterParts, CharacterShape, DictionaryCharacter } from '@jiayou/content';
import { phoneticFamilies } from '../utils/phoneticFamilies';
import { publishedOnly } from './catalog';
import { publishedCharacterRows } from './common';
import { snapshot } from 'virtual:jiayou-seed';

type Details = Pick<DictionaryCharacter, 'parts' | 'shape' | 'origin' | 'sentence'>;

function build(rows: readonly DictionaryCharacter[] | undefined) {
  const parts: Record<string, CharacterParts> = {};
  const drawings: Record<string, CharacterShape> = {};
  const records = new Map<string, Details>();
  for (const row of rows ?? (publishedOnly ? [] : snapshot.characters)) {
    records.set(row.character, row);
    if (row.parts) parts[row.character] = row.parts;
    if (row.shape) drawings[row.character] = row.shape;
  }
  return { rows, records, parts, drawings, ...phoneticFamilies(parts, drawings) };
}

let last: ReturnType<typeof build> | undefined;
export function characterDetails() {
  const rows = publishedCharacterRows();
  if (!last || last.rows !== rows) last = build(rows);
  return last;
}

export function originNote(char: string, note?: CharacterOrigin) {
  const { rows, records } = characterDetails();
  if (rows) return records.get(char)?.origin;
  return note ?? records.get(char)?.origin;
}
