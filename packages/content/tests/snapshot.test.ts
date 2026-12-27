import { describe, expect, it } from 'vitest';
import { parseCharacterIndex, parseCharacterLevel, parseCommonCharacters, topicMembers, validateDraft, validateSnapshot, type ContentSnapshot } from '../src/index.ts';

const base: ContentSnapshot = {
  schemaVersion: 1,
  vocabulary: [{ id: 'one', simplified: '一', traditional: '一', pinyin: 'yī', senses: [{ text: 'uno' }], level: 1, characters: ['一'], topicIds: ['numbers'], sourceId: 'hsk-2-0' }],
  characters: ['一', '二', '三', '四', '五'].map((character, index) => ({ character, traditional: character, pinyin: 'yī', definition: 'número', radical: '一', stroke_count: index + 1, hsk_level: 1 as const, general_standard: index + 1, frequency_rank: index + 1 })),
  topics: [{ id: 'numbers', title: 'Números', glyph: '一', kind: 'theme', characters: ['一', '二', '三', '四', '五'] }],
};
const copy = () => structuredClone(base);

describe('content validation', () => {
  it('reads legacy tags as themes and preserves the word assignments', () => {
    const snapshot = copy();
    Object.assign(snapshot.topics[0], { kind: 'tag', characters: [] });
    validateSnapshot(snapshot);
    expect(snapshot.topics[0]).toMatchObject({ kind: 'theme', characters: [] });
    expect(snapshot.vocabulary[0].topicIds).toEqual(['numbers']);
    Object.assign(snapshot.topics[0], { kind: 'unknown' });
    expect(() => validateSnapshot(snapshot)).toThrow(/Tipo de tema inválido/);
  });
  it('validates public list members independently from topic assignments', () => {
    const snapshot = copy();
    const list = { id: 'lista', title: 'Números', kind: 'collection' as const, glyph: '集', characters: [], wordIds: ['one'] };
    snapshot.topics.push(list);
    expect(() => validateSnapshot(snapshot)).not.toThrow();
    list.wordIds.push('one');
    expect(() => validateSnapshot(snapshot)).toThrow(/duplicado/);
    list.wordIds = ['missing'];
    expect(() => validateSnapshot(snapshot)).toThrow(/Palabra desconocida/);
    list.wordIds = ['one'];
    snapshot.vocabulary[0].topicIds = [list.id];
    expect(() => validateSnapshot(snapshot)).toThrow(/Tema desconocido/);
  });
  it('lets a list hold other lists, at any depth and never in a circle', () => {
    const snapshot = copy();
    const list = (id: string, parentId?: string) => ({ id, title: id, kind: 'collection' as const, glyph: '集', characters: [], wordIds: ['one'], parentId });
    const [course, book, lesson] = [list('course'), list('book', 'course'), list('lesson', 'book')];
    snapshot.topics.push(course, book, lesson, list('alone'));
    expect(() => validateSnapshot(snapshot)).not.toThrow();
    expect([...topicMembers(snapshot.topics, 'course')]).toEqual(['course', 'book', 'lesson']);
    course.parentId = 'lesson';
    expect(() => validateSnapshot(snapshot)).toThrow(/dentro de sí misma/);
    course.parentId = 'course';
    expect(() => validateSnapshot(snapshot)).toThrow(/dentro de sí misma/);
    course.parentId = 'numbers';
    expect(() => validateSnapshot(snapshot)).toThrow(/otra lista pública/);
    course.parentId = 'missing';
    expect(() => validateSnapshot(snapshot)).toThrow(/otra lista pública/);
  });
  it('validates authored examples and rejects malformed or unsafe references', () => {
    const snapshot = copy();
    snapshot.vocabulary[0].example = { chinese: '我有一个。', spanish: '' };
    expect(() => validateSnapshot(snapshot)).toThrow(/Frase incompleta/);
    snapshot.vocabulary[0].example.spanish = 'Tengo uno.';
    expect(() => validateSnapshot(snapshot)).not.toThrow();
    snapshot.vocabulary[0].example = null;
    expect(() => validateSnapshot(snapshot)).not.toThrow();
    const draft = { schemaVersion: 1, baseRevision: 'same', snapshot, references: { one: { url: 'javascript:alert(1)', retrieved: 'today', examples: [] } } };
    expect(() => validateDraft(draft, base, 'same')).toThrow(/Referencia inválida/);
    draft.references.one.url = 'https://example.com/dictionary/一-yi';
    expect(() => validateDraft(draft, base, 'same')).not.toThrow();
  });
  it('accepts corrected dictionary pinyin and words without a level', () => {
    const next = copy();
    next.vocabulary[0].pinyin = 'yí';
    next.vocabulary.push({ ...next.vocabulary[0], id: 'extra', level: undefined });
    expect(() => validateSnapshot(next, base)).not.toThrow();
  });
  it('rejects duplicate ids, missing topics and invalid characters', () => {
    const duplicate = copy();
    duplicate.vocabulary.push({ ...duplicate.vocabulary[0] });
    expect(() => validateSnapshot(duplicate)).toThrow(/duplicado/);
    const missing = copy();
    missing.vocabulary[0].topicIds = ['unknown'];
    expect(() => validateSnapshot(missing)).toThrow(/Tema desconocido/);
    const invalid = copy();
    invalid.characters[0].character = 'abc';
    expect(() => validateSnapshot(invalid)).toThrow(/Carácter inválido/);
    const sameTitle = copy();
    sameTitle.topics.push({ id: 'numeros', title: 'números', glyph: '一', kind: 'theme', characters: ['一', '二', '三', '四', '五'] });
    expect(() => validateSnapshot(sameTitle)).toThrow(/Título de tema duplicado/);
  });
  it('rejects inconsistent characters, duplicate topic assignments and invalid ids', () => {
    const chars = copy();
    chars.vocabulary[0].characters = ['二'];
    expect(() => validateSnapshot(chars)).toThrow(/Caracteres incorrectos/);
    const topics = copy();
    topics.vocabulary[0].topicIds = ['numbers', 'numbers'];
    expect(() => validateSnapshot(topics)).toThrow(/Tema duplicado/);
    const moved = copy();
    moved.vocabulary[0].level = 2;
    expect(() => validateSnapshot(moved, base)).not.toThrow();
    const toExtra = copy();
    delete toExtra.vocabulary[0].level;
    expect(() => validateSnapshot(toExtra, base)).not.toThrow();
    const filed = copy();
    filed.vocabulary.push({ ...filed.vocabulary[0], id: 'nueva-1', level: 1 });
    expect(() => validateSnapshot(filed, base)).toThrow(/identificador de catálogo/);
  });
  it('rejects changed identifiers and stale drafts', () => {
    const edited = copy();
    edited.vocabulary[0].id = 'changed';
    expect(() => validateSnapshot(edited, base)).toThrow(/identificador/);
    expect(() => validateDraft({ schemaVersion: 1, baseRevision: 'old', snapshot: base }, base, 'new')).toThrow(/versión anterior/);
    expect(() => validateDraft({ schemaVersion: 2, baseRevision: 'new', snapshot: base }, base, 'new')).toThrow(/inválido/);
  });
  it('accepts curated word relations and rejects unknown or self links', () => {
    const next = copy();
    next.vocabulary.push({
      ...next.vocabulary[0],
      id: 'word-4e8c-er4',
      simplified: '二',
      traditional: '二',
      pinyin: 'èr',
      senses: [{ text: 'dos' }],
      characters: ['二'],
      relations: [{ kind: 'antonym', id: 'one' }],
    });
    next.vocabulary[0].relations = [{ kind: 'antonym', id: 'word-4e8c-er4' }];
    expect(() => validateSnapshot(next, base)).not.toThrow();
    const unknown = copy();
    unknown.vocabulary[0].relations = [{ kind: 'synonym', id: 'missing' }];
    expect(() => validateSnapshot(unknown)).toThrow(/Palabra desconocida/);
    const self = copy();
    self.vocabulary[0].relations = [{ kind: 'related', id: 'one' }];
    expect(() => validateSnapshot(self)).toThrow(/consigo misma/);
    const badKind = copy();
    badKind.vocabulary[0].relations = [{ kind: 'cousin' as 'synonym', id: 'one' }];
    expect(() => validateSnapshot(badKind)).toThrow(/Relación inválida/);
  });
  it('keeps published ids: retires instead of deleting and never hands an id to a new entry', () => {
    const retired = copy();
    retired.vocabulary[0].retired = true;
    expect(() => validateSnapshot(retired, base)).not.toThrow();
    const deleted = copy();
    deleted.vocabulary = [];
    expect(() => validateSnapshot(deleted, base)).toThrow(/No se puede borrar/);
    const bad = copy() as unknown as { vocabulary: { retired: unknown }[] };
    bad.vocabulary[0].retired = false;
    expect(() => validateSnapshot(bad)).toThrow(/Estado de retirada/);
    // A retired row keeps its id, so a new word cannot take it.
    const taken = structuredClone(retired);
    taken.vocabulary.push({ ...base.vocabulary[0], senses: [{ text: 'otra cosa' }] });
    expect(() => validateSnapshot(taken, retired)).toThrow(/duplicado/);
    // An id the registry published but the base lost is still not free.
    const reused = copy();
    reused.vocabulary.push({ ...base.vocabulary[0], id: 'word-4e8c-er4', simplified: '二', traditional: '二', characters: ['二'], pinyin: 'èr' });
    expect(() => validateSnapshot(reused, base, ['one', 'word-4e8c-er4'])).toThrow(/ya se publicó/);
    expect(() => validateDraft({ schemaVersion: 1, baseRevision: 'r', snapshot: reused }, base, 'r', ['word-4e8c-er4'])).toThrow(/ya se publicó/);
    expect(() => validateSnapshot(reused, base, ['one'])).not.toThrow();
  });
  it('keeps live words from linking to a retired one', () => {
    const next = copy();
    next.vocabulary.push({ ...next.vocabulary[0], id: 'word-4e8c-er4', simplified: '二', traditional: '二', characters: ['二'], pinyin: 'èr', retired: true });
    next.vocabulary[0].relations = [{ kind: 'antonym', id: 'word-4e8c-er4' }];
    expect(() => validateSnapshot(next, base)).toThrow(/palabra retirada/);
  });
});

it('accepts entries without a level and keeps the original character ids and levels', () => {
  const full = copy();
  full.characters.push({ character: '氢', traditional: '氫', pinyin: 'qīng', definition: 'hidrógeno', radical: '气', stroke_count: 9, general_standard: 1, frequency_rank: 0 });
  validateSnapshot(full, base);
  const updated = structuredClone(full);
  const last = updated.characters.at(-1)!;
  last.definition = 'hidrógeno, elemento químico';
  validateSnapshot(updated, full);
  last.hsk_level = 1;
  expect(() => validateSnapshot(updated, full)).toThrow(/nivel/);
  delete last.hsk_level;
  updated.characters.push(last);
  expect(() => validateSnapshot(updated, full)).toThrow(/duplicado/);
  expect(() => validateSnapshot(base, full)).toThrow(/identificador/);
  delete updated.characters[0].hsk_level;
  updated.characters.pop();
  expect(() => validateSnapshot(updated, full)).toThrow(/nivel/);
});

it('checks HSK levels in their own partitions, even when the editor accepts unlevelled entries', () => {
  const ordinary = copy().characters[0];
  delete ordinary.hsk_level;
  expect(parseCommonCharacters([ordinary])).toEqual([ordinary]);
  expect(() => parseCommonCharacters(base.characters)).toThrow(/nivel/);
  expect(() => parseCharacterLevel([ordinary], 1)).toThrow(/Nivel/);
  expect(() => parseCharacterIndex([['一', '', 'yī', undefined, '一', 'número', '', 1]])).toThrow(/nivel/);
  expect(() => parseCommonCharacters([{ ...ordinary, hsk_level: 0 }])).toThrow(/inválido/);
});
