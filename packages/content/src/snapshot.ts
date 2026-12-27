import type { DictionaryCharacter } from './contracts.ts';
import { isWordRelationKind } from './relations.ts';
import { isWordPos } from './senses.ts';
import { topicMembers, type Topic } from './topic.ts';
import { isVocabularyExample, type VocabularyEntry } from './vocabulary.ts';

/**
 * A retired word keeps its row, so its id stays taken and its history readable, but publication leaves
 * it out of the lists the app reads. Clearing the flag publishes the same entry again under its id.
 */
export type SnapshotWord = VocabularyEntry & { retired?: true };

export interface ContentSnapshot {
  schemaVersion: 1;
  vocabulary: SnapshotWord[];
  characters: DictionaryCharacter[];
  topics: Topic[];
}

function sentencesOf(snapshot: ContentSnapshot) {
  return [
    ...snapshot.characters.flatMap(row => row.sentence ? [row.sentence] : []),
    ...snapshot.vocabulary.flatMap(row => row.examples ?? (row.example ? [row.example] : [])),
  ];
}

const sentenceText = (row: { chinese: string; spanish: string; pinyin?: string }) =>
  JSON.stringify([row.chinese, row.pinyin, row.spanish]);

export function assignSentenceIds(snapshot: ContentSnapshot, mergeExisting = false) {
  const known = new Map<string,string>();
  for (const example of sentencesOf(snapshot)) {
    const key = sentenceText(example);
    example.sentenceId ??= (mergeExisting && known.get(key)) || crypto.randomUUID();
    known.set(key, example.sentenceId);
  }
}

function checkLinks(snapshot: ContentSnapshot) {
  const ranks = new Set<number>();
  for (const word of snapshot.vocabulary) {
    const rank = word.starterRank;
    if (rank === undefined) continue;
    if (word.retired || word.level !== 1 || !Number.isSafeInteger(rank) || rank < 1 || ranks.has(rank)) {
      fail('Posición inicial inválida en ' + word.simplified);
    }
    ranks.add(rank);
  }
  const texts = new Map<string,string>();
  for (const sentence of sentencesOf(snapshot)) {
    const id = sentence.sentenceId;
    if (id === undefined) continue;
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(id)) fail('Identificador de frase inválido.');
    const text = sentenceText(sentence);
    if (texts.has(id) && texts.get(id) !== text) fail('La frase compartida tiene dos versiones: ' + sentence.chinese);
    texts.set(id, text);
  }
}

export interface ContentDraft {
  schemaVersion: 1;
  baseRevision: string;
  snapshot: ContentSnapshot;
  references?: Record<string, { url: string; retrieved: string; examples: { chinese: string; pinyin: string; spanish: string }[] }>;
}

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const han = (value: unknown): value is string => typeof value === 'string' && /^\p{Script=Han}$/u.test(value);
const level = (value: unknown): boolean => Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 6;
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(text);
const fail = (message: string): never => { throw new Error(message); };
const secureSource = (value: unknown) => text(value) && /^https:\/\/[a-z0-9.-]+\/[^\s]+$/i.test(value);

function validOrigin(char: string, origin: unknown): boolean {
  if (!object(origin) || (origin.type !== 'origen' && origin.type !== 'forma')
    || !text(origin.text) || !origin.text.includes(char) || [...origin.text].length > 175) return false;
  const form = origin.evolution;
  if (form === undefined) return true;
  if (!object(form) || !han(form.reference) || !strings(form.images) || !strings(form.descriptions)) return false;
  const { images, descriptions, traditional, credits, extra } = form;
  if (traditional !== undefined && (!han(traditional) || traditional === char || !origin.text.includes(traditional))) return false;
  const count = images.length + (traditional ? 1 : 0);
  if (count < 1 || count > 2 || images.length !== descriptions.length || new Set(images).size !== images.length
    || images.some(id => !/^\p{Script=Han}-(oracle|bronze|seal|bigseal|variant)$/u.test(id))) return false;
  if (extra !== undefined && !secureSource(extra)) return false;
  return credits === undefined || (object(credits)
    && Object.entries(credits).every(([id, url]) => images.includes(id) && secureSource(url)));
}

function checkCard(row: Record<string, unknown>) {
  const { character, parts, shape, sentence, stroke_count } = row;
  for (const n of [stroke_count, row.general_standard, row.frequency_rank]) {
    if (n !== undefined && (!Number.isSafeInteger(n) || Number(n) < 0)) fail('Número inválido en ' + character);
  }
  if (sentence !== undefined && (!object(sentence) || !text(sentence.chinese) ||
      !sentence.chinese.includes(String(character)) || !text(sentence.pinyin) || !text(sentence.spanish))) {
    fail('Frase incompleta o sin el carácter ' + character);
  }
  if (parts === undefined && shape === undefined) return;
  if (parts !== undefined) {
    if (shape !== undefined || !object(parts) || !han(parts.semantic) || !han(parts.phonetic) ||
        !text(parts.hint) || !text(parts.reading) || !text(parts.strokes) || !/^[sp]+$/.test(parts.strokes)
        || !parts.strokes.includes('s') || !parts.strokes.includes('p') || parts.strokes.length !== stroke_count) {
      fail('Desglose semántico y fonético inválido en ' + character);
    }
    return;
  }
  if (!object(shape) || !text(shape.chars) || !strings(shape.hints) || !text(shape.roles) ||
      !/^[vspa]+$/.test(shape.roles) || !text(shape.strokes) || !/^\d+$/.test(shape.strokes) ||
      shape.strokes.length !== stroke_count) return fail('Desglose gráfico inválido en ' + character);
  const pieces = [...shape.chars];
  const order = new Set(shape.strokes);
  if (pieces.length < 2 || pieces.length !== shape.hints.length || pieces.length !== shape.roles.length ||
      order.size !== pieces.length || pieces.some((_, i) => !order.has(String(i)))) {
    fail('Los trazos no corresponden a los componentes de ' + character);
  }
}

const unique = (ids: string[], label: string) => {
  if (new Set(ids).size !== ids.length) fail(`${label} duplicado.`);
};

/**
 * `published` is every word id the registry has ever published. A word that is new to `base` may not
 * take one of them: the id would start pointing at another entry and inherit its saved progress.
 */
export function validateSnapshot(value: unknown, base?: ContentSnapshot, published: Iterable<string> = [], { partialVocabulary = false, partialCharacters = false } = {}): asserts value is ContentSnapshot {
  if (!object(value) || value.schemaVersion !== 1 || !Array.isArray(value.vocabulary) || !Array.isArray(value.characters) || !Array.isArray(value.topics)) {
    return fail('Formato de contenido inválido.');
  }
  const topics = value.topics as unknown[];
  const words = value.vocabulary as unknown[];
  const chars = value.characters as unknown[];
  const kinds = new Set(['theme', 'subtopic', 'collection']);
  for (const topic of topics) {
    if (!object(topic)) return fail('Tema inválido.');
    if (!text(topic.id) || !/^[a-z]+$/.test(topic.id) || !text(topic.title) || !han(topic.glyph) || !Array.isArray(topic.characters) || !topic.characters.every(han)) fail('Tema inválido.');
    // Older catalogs either omitted kind or stored themes such as Verbos as tags.
    if (topic.kind === undefined || topic.kind === 'tag') topic.kind = 'theme';
    if (!kinds.has(topic.kind as string)) fail(`Tipo de tema inválido en ${(topic as { title?: string }).title ?? topic.id}.`);
    if (topic.listed !== undefined && typeof topic.listed !== 'boolean') fail('listed inválido.');
    if (topic.parentId !== undefined && !text(topic.parentId)) fail('parentId inválido.');
  }
  const topicRows = topics as Topic[];
  unique(topicRows.map((row) => row.id), 'Tema');
  for (const collection of [false, true]) {
    const rows = topicRows.filter(row => (row.kind === 'collection') === collection);
    unique(rows.map(row => row.title.trim().toLowerCase()), collection ? 'Título de lista' : 'Título de tema');
  }
  const topicIds = new Set(topicRows.filter((t) => t.kind !== 'collection').map((row) => row.id));
  for (const topic of topicRows) {
    if (topic.kind === 'collection') {
      if (!strings(topic.wordIds) || topic.characters.length) return fail('Lista pública inválida.');
      unique(topic.wordIds, 'Id de palabra en la lista ' + topic.title);
    } else if (topic.wordIds !== undefined) fail('Solo las listas públicas admiten una selección fija.');
    if (new Set(topic.characters).size !== topic.characters.length) fail(`Carácter repetido en el tema ${topic.title}.`);
    if (topic.kind === 'subtopic') {
      if (!topic.parentId || !topicIds.has(topic.parentId)) fail(`Subtema sin padre: ${topic.title}.`);
      const parent = topicRows.find((row) => row.id === topic.parentId);
      if (parent?.kind !== 'theme') fail(`El padre de ${topic.title} debe ser un tema.`);
    } else if (topic.parentId && topic.kind !== 'collection') {
      fail(`Solo un subtema o una lista pueden tener padre (${topic.title}).`);
    } else if (topic.parentId) {
      const parent = topicRows.find((row) => row.id === topic.parentId);
      if (parent?.kind !== 'collection') fail(`El padre de ${topic.title} debe ser otra lista pública.`);
      if (topicMembers(topicRows, topic.id).has(topic.parentId)) fail(`La lista ${topic.title} no puede estar dentro de sí misma.`);
    }
  }
  for (const word of words) {
    if (!object(word) || !text(word.id) || !text(word.simplified) || !text(word.traditional) || !text(word.pinyin) || !(Array.isArray(word.senses) || (!base && text(word.meaning))) || !text(word.sourceId) || (word.level !== undefined && !level(word.level)) || !Array.isArray(word.characters) || !word.characters.every(han) || !strings(word.topicIds)) fail('Palabra inválida.');
    const row = word as unknown as SnapshotWord;
    if (row.retired !== undefined && row.retired !== true) fail(`Estado de retirada inválido en ${row.simplified}.`);
    if (row.example !== undefined && row.example !== null && (!object(row.example) || !text(row.example.chinese) || !text(row.example.spanish))) fail(`Frase incompleta en ${row.simplified}.`);
    if (row.examples !== undefined && (!Array.isArray(row.examples) || !row.examples.every(isVocabularyExample))) fail(`Frase incompleta en ${row.simplified}.`);
    // Published bases before senses carry a single meaning string; a draft always has senses.
    if (Array.isArray(row.senses)) {
      if (!row.senses.length) fail(`${row.simplified} necesita al menos un significado.`);
      for (const sense of row.senses as unknown[]) {
        if (!object(sense) || !text(sense.text)) fail(`Significado vacío en ${row.simplified}.`);
        const use = sense as Record<string, unknown>;
        if (use.pos !== undefined && !isWordPos(use.pos)) fail(`Categoría desconocida en ${row.simplified}.`);
        if (use.note !== undefined && !text(use.note)) fail(`Nota vacía en ${row.simplified}.`);
      }
    }
    if (!row.characters.length || JSON.stringify(row.characters) !== JSON.stringify(Array.from(row.simplified))) fail(`Caracteres incorrectos en ${row.simplified}.`);
    if (new Set(row.topicIds).size !== row.topicIds.length) fail(`Tema duplicado en ${row.simplified}.`);
    if (row.topicIds.some((id) => !topicIds.has(id))) fail(`Tema desconocido en ${row.simplified}.`);
    if (row.relations !== undefined) {
      if (!Array.isArray(row.relations)) fail(`Relaciones inválidas en ${row.simplified}.`);
      const seen = new Set<string>();
      for (const link of row.relations) {
        if (!object(link) || !isWordRelationKind(link.kind) || !text(link.id)) fail(`Relación inválida en ${row.simplified}.`);
        const key = `${link.kind}:${link.id}`;
        if (seen.has(key)) fail(`Relación duplicada en ${row.simplified}.`);
        seen.add(key);
        if (link.id === row.id) fail(`Una palabra no puede relacionarse consigo misma (${row.simplified}).`);
      }
    }
  }
  const wordRows = words as SnapshotWord[];
  unique(wordRows.map((row) => row.id), 'Id de palabra');
  const wordIds = new Set(wordRows.map((row) => row.id));
  for (const topic of topicRows) {
    if (!partialVocabulary && topic.wordIds?.some((id) => !wordIds.has(id))) fail('Palabra desconocida en la lista ' + topic.title);
  }
  const retiredIds = new Set(wordRows.filter((row) => row.retired).map((row) => row.id));
  for (const row of wordRows) {
    for (const link of row.relations ?? []) {
      if (!wordIds.has(link.id)) fail(`Palabra desconocida en las relaciones de ${row.simplified}.`);
      // The app never loads a retired word, so a live word cannot point at one.
      if (!row.retired && retiredIds.has(link.id)) fail(`${row.simplified} se relaciona con una palabra retirada.`);
    }
  }
  for (const char of chars) {
    if (object(char)) checkCard(char);
    if (object(char) && char.origin !== undefined && (!han(char.character) || !validOrigin(char.character, char.origin))) fail('Origen de carácter inválido.');
    if (object(char) && char.gloss !== undefined && !text(char.gloss)) fail('Glosa inválida.');
    if (object(char) && char.example !== undefined && (!object(char.example) || typeof char.example.word !== 'string' || typeof char.example.pinyin !== 'string' || typeof char.example.es !== 'string')) fail('Ejemplo inválido.');
    if (base && object(char) && object(char.example) && (!text(char.example.word) || !text(char.example.pinyin) || !text(char.example.es))) {
      const original = base.characters.find((row) => row.character === char.character);
      if (JSON.stringify(original?.example) !== JSON.stringify(char.example)) fail('Ejemplo incompleto.');
    }
    if (!object(char) || !han(char.character) || !text(char.traditional) || !text(char.pinyin) || !text(char.definition) || !text(char.radical) || (char.hsk_level !== undefined && !level(char.hsk_level)) || !Number.isFinite(char.stroke_count) || (char.general_standard !== undefined && !Number.isFinite(char.general_standard)) || (char.frequency_rank !== undefined && !Number.isFinite(char.frequency_rank))) fail('Carácter inválido.');
  }
  checkLinks(value as unknown as ContentSnapshot);
  const charRows = chars as DictionaryCharacter[];
  const knownChars = new Set(charRows.map((row) => row.character));
  if (!partialCharacters && topicRows.some((topic) => topic.characters.some((char) => !knownChars.has(char)))) fail('Carácter desconocido en un tema.');
  unique(charRows.map((row) => row.character), 'Carácter');
  if (base) {
    const preserve = (before: string[], after: string[], label: string) => {
      const ids = new Set(after);
      if (before.some((id) => !ids.has(id))) fail(`No se puede borrar ni cambiar el identificador de ${label}.`);
    };
    preserve(base.vocabulary.map((row) => row.id), wordRows.map((row) => row.id), 'una palabra');
    preserve(base.characters.map((row) => row.character), charRows.map((row) => row.character), 'un carácter');
    preserve(base.topics.map((row) => row.id), topicRows.map((row) => row.id), 'un tema');
    const oldWords = new Map(base.vocabulary.map((row) => [row.id, row]));
    const publishedIds = new Set(published);
    // Words can move between HSK lists and Extra. The app keys progress by id, so a move keeps it.
    for (const row of wordRows) {
      if (!oldWords.has(row.id) && publishedIds.has(row.id)) fail(`El identificador ${row.id} ya se publicó para otra palabra.`);
      if (!oldWords.has(row.id) && row.level !== undefined && !/^word-/.test(row.id)) fail(`La palabra nueva ${row.simplified} necesita un identificador de catálogo.`);
    }
    const oldChars = new Map(base.characters.map((row) => [row.character, row]));
    if (charRows.some((row) => oldChars.has(row.character) && oldChars.get(row.character)?.hsk_level !== row.hsk_level)) fail('No se puede cambiar el nivel de un carácter existente.');
  }
}

export function validateDraft(value: unknown, base: ContentSnapshot, revision: string, published: Iterable<string> = []): asserts value is ContentDraft {
  if (!object(value) || value.schemaVersion !== 1 || typeof value.baseRevision !== 'string') return fail('Formato de borrador inválido.');
  // These two local snapshots differ only in the kind of Verbos. All other revisions must match.
  const before = 'd660d943fe84e93cf24dfbfac6c7876418b4eee488281dd3fea1e006e2bfc135';
  const after = '6dbe9920e2ddea34ab5dd3713eccc3f70a291fb5fe4753596f547f2280ee0cae';
  if (value.baseRevision === before && revision === after) value.baseRevision = revision;
  if (value.baseRevision !== revision) fail('El borrador parte de una versión anterior.');
  validateSnapshot(value.snapshot, base, published);
  if (value.references !== undefined) {
    if (!object(value.references)) return fail('Referencias inválidas.');
    const ids = new Set(value.snapshot.vocabulary.map((word) => word.id));
    for (const [id, reference] of Object.entries(value.references)) {
      if (!ids.has(id) || !object(reference) || !text(reference.url) || !/^https:\/\//.test(reference.url) || !text(reference.retrieved) || !Array.isArray(reference.examples)) return fail('Referencia inválida.');
      for (const example of reference.examples) {
        if (!object(example) || !text(example.chinese) || !text(example.pinyin) || !text(example.spanish)) fail('Frase de referencia inválida.');
      }
    }
  }
}
