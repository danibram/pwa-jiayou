import { verifyFile, type DictionaryCharacter } from '@jiayou/content';
import { createSignal } from 'solid-js';
import { hasResources, referenceData } from '../utils/resourceFiles';
import commonCharacters from './commonCharacters.json';

type CommonCharacter = Omit<DictionaryCharacter, 'frequency_rank'> & { frequency_rank?: number };
const [common, setCommon] = createSignal<CommonCharacter[]>(import.meta.env.VITE_KONAE_MEDIA_ROOT ? [] : commonCharacters);
export { common };

let published = false;
export function installCommonCharacters(rows: DictionaryCharacter[]) {
  published = true;
  setCommon(rows);
}

let loadingCommon: Promise<void> | undefined;
export function loadCommon() {
  if (published || !import.meta.env.VITE_KONAE_MEDIA_ROOT) return Promise.resolve();
  if (hasResources()) {
    setCommon(referenceData('commonCharacters', []));
    return Promise.resolve();
  }
  if (__COMMON_ASSET__) {
    return loadingCommon ??= (async () => {
      const file = await fetch('/' + __COMMON_ASSET__);
      if (!file.ok) throw Error('Falta el índice de búsqueda.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      await verifyFile(bytes, __COMMON_ASSET__.slice(-67, -3));
      const stream = new Response(bytes).body!.pipeThrough(new DecompressionStream('gzip'));
      const rows = await new Response(stream).json();
      if (!published) setCommon(rows);
    })().catch(error => { loadingCommon = undefined; throw error; });
  }
  return loadingCommon ??= import('./commonCharacters.json').then(data => { if (!published) setCommon(data.default); })
    .catch(error => { loadingCommon = undefined; throw error; });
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
