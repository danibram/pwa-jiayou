import type { ContentSnapshot, DictionaryCharacter, CharacterSentence } from '@jiayou/content';

declare const __EDITOR_DRAWINGS__: string[];
export const drawings = __EDITOR_DRAWINGS__;

export function checkDrawings(snapshot: ContentSnapshot, available: readonly string[]) {
  const known = new Set(available);
  for (const row of snapshot.characters) {
    for (const id of row.origin?.evolution?.images ?? []) {
      if (!known.has(id)) throw new Error(`La grafía ${id} de ${row.character} no está disponible.`);
    }
  }
}

const strings = (list: unknown): list is string[] => Array.isArray(list) && list.every(x => typeof x === 'string');
const textFields = (row: unknown, fields: string[]) =>
  !!row && typeof row === 'object' && fields.every(key => typeof (row as Record<string, unknown>)[key] === 'string');

// A draft needs the right field types. Publication checks the values and the links between them.
export function checkCharacterDraft(row: DictionaryCharacter) {
  const { origin, sentence, parts, shape } = row;
  const form = origin?.evolution;
  if (!textFields(row, ['pinyin', 'traditional', 'radical', 'definition'])
    || (sentence !== undefined && !textFields(sentence, ['chinese', 'pinyin', 'spanish']))
    || (parts !== undefined && !textFields(parts, ['semantic', 'hint', 'phonetic', 'reading', 'strokes']))
    || (shape !== undefined && (!textFields(shape, ['chars', 'strokes', 'roles']) || !strings(shape.hints)))
    || (shape && parts)
    || (origin !== undefined && (!textFields(origin, ['text']) || !['forma', 'origen'].includes(origin.type)))
    || (form !== undefined && (!textFields(form, ['reference']) || !strings(form.images) || !strings(form.descriptions)
      || form.images.length !== form.descriptions.length || form.images.length > 2
      || (form.traditional !== undefined && typeof form.traditional !== 'string')
      || (form.extra !== undefined && typeof form.extra !== 'string')
      || (form.credits !== undefined && (!form.credits || typeof form.credits !== 'object'
        || Array.isArray(form.credits) || !strings(Object.values(form.credits))))))) {
    throw new Error(`Ficha incompleta o inválida de ${row?.character ?? ''}.`);
  }
  row.definition ||= 'pendiente';
  row.pinyin ||= 'zi';
  row.traditional ||= row.character;
  row.radical ||= row.character;
  delete row.origin;
  delete row.sentence;
  delete row.parts;
  delete row.shape;
}

type DescribeSentence = (sentence: CharacterSentence) => string;

export function characterChanges(row: DictionaryCharacter, before: DictionaryCharacter | undefined, describePrior: DescribeSentence, describeNext: DescribeSentence) {
  const fields: { name: string; before: string; after: string }[] = [];
  function compare<K extends keyof DictionaryCharacter>(key: K, name: string, format: (value: NonNullable<DictionaryCharacter[K]>) => string = String) {
    const old = before?.[key], next = row[key];
    if (JSON.stringify(old) === JSON.stringify(next)) return;
    fields.push({ name, before: old == null ? '' : format(old), after: next == null ? '' : format(next) });
  }
  compare('gloss', 'Significado breve');
  compare('definition', 'Definición');
  compare('pinyin', 'Pinyin');
  compare('traditional', 'Tradicional');
  compare('radical', 'Radical');
  compare('stroke_count', 'Trazos');
  compare('general_standard', 'Índice estándar');
  compare('frequency_rank', 'Rango de frecuencia');
  compare('example', 'Ejemplo', e => [e.word, e.pinyin, e.es].join(' · '));
  if (JSON.stringify(before?.sentence) !== JSON.stringify(row.sentence)) {
    const prior = before?.sentence ? describePrior(before.sentence) : '';
    const next = row.sentence ? describeNext(row.sentence) : '';
    if (prior !== next) fields.push({ name: 'Frase del carácter', before: prior, after: next });
  }
  compare('parts', 'Significado y sonido', p => [p.semantic, p.hint, p.phonetic, p.reading, p.strokes].join(' · '));
  compare('shape', 'Componentes', s => [s.chars, ...s.hints, s.roles, s.strokes].join(' · '));
  compare('origin', 'Historia del carácter', note => {
    const f = note.evolution;
    return [note.type, note.text, f?.reference, f?.traditional, f?.extra,
      ...f?.images.flatMap((id, i) => [id, f.descriptions[i], f.credits?.[id]]) ?? []].filter(Boolean).join(' · ');
  });
  return fields;
}
