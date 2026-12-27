import type { DictionaryCharacter, HSKCharacter } from '@jiayou/content';
import { createSignal } from 'solid-js';
import { publishedOnly } from './catalog';
import { commonCharacters } from './seed';

type CommonCharacter = Omit<DictionaryCharacter, 'frequency_rank'> & { frequency_rank?: number };
const [common, setCommon] = createSignal<CommonCharacter[]>(publishedOnly ? [] : commonCharacters);
const [publishedCharacterRows, setRows] = createSignal<readonly DictionaryCharacter[]>();
export { common, publishedCharacterRows };

export function installCharacterRows(hsk: HSKCharacter[] | undefined, other: DictionaryCharacter[]) {
  setRows(hsk && [...hsk, ...other]);
  setCommon(other);
}

let source: CommonCharacter[] | undefined;
let byCharacter = new Map<string, CommonCharacter>();

export function commonCharacter(char: string) {
  const rows = common();
  if (rows !== source) {
    source = rows;
    byCharacter = new Map(rows.map(row => [row.character, row]));
  }
  return byCharacter.get(char);
}
