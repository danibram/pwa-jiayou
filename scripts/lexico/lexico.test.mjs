import { extendedReview, independentReview, reviewOrigins, strokeMap } from './desglose.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { audit } from './audit.mjs';
import { evidenceKey, pendingFlags, review } from './review.mjs';

const word = (simplified, pinyin, text, pos = 'sustantivo') => ({
  id: 'w' + simplified,
  simplified,
  traditional: simplified,
  pinyin,
  characters: [...simplified],
  senses: [{ pos, text }],
  sourceId: 'test',
  topicIds: [],
});
const char = (character, pinyin, gloss) => ({
  character,
  traditional: character,
  pinyin,
  gloss,
  definition: gloss,
  stroke_count: 1,
  radical: '一',
  hsk_level: 1,
});
const base = {
  schemaVersion: 1,
  topics: [],
  vocabulary: [
    {
      ...word('书', 'shū', 'libro'),
      traditional: '書',
      examples: [{ chinese: '书', spanish: 'libro' }],
    },
    word('本', 'běn', 'libros', 'clasificador'),
    word('猫', 'māo', 'gato'),
    word('只', 'zhǐ', 'solo', 'adverbio'),
    word('场', 'cháng', 'lugar'),
    word('哪儿', 'nǎr', 'dónde'),
    word('家', 'jiā', 'casa'),
    word('商店', 'shāng diàn', 'tienda'),
  ],
  characters: [
    char('场', 'chǎng', 'lugar'),
    char('请', 'qǐng', 'pedir'),
    char('清', 'qīng', 'claro'),
    char('猜', 'cāi', 'adivinar'),
  ],
};
const dictionary = [
  '書 书 [shu1] /book/CL:本[ben3]/',
  '猫 猫 [mao1] /cat (CL:隻|只[zhi1])/',
  '书 书 [shu1] /CL:家[jia1]/',
  '書 书 [shu4] /CL:家[jia1]/',
  '哪儿 哪儿 [na3 r5] /where/',
  '商店 商店 [shang1 dian4] /shop (CL:家[jia1])/',
].join('\r\n');
const shapes = [
  { character: '青', decomposition: '？', pinyin: ['qīng'] },
  ...[
    ['请', '讠'],
    ['清', '氵'],
    ['猜', '犭'],
  ].map(([character, semantic]) => ({
    character,
    decomposition: '⿰' + semantic + '青',
    etymology: { type: 'pictophonetic', semantic, phonetic: '青' },
  })),
  {
    character: '场',
    decomposition: '⿰土？',
    etymology: { type: 'pictophonetic', semantic: '土', phonetic: '青' },
  },
];
const hanzi = shapes.map((r) => JSON.stringify(r)).join('\n');
const report = audit(base, dictionary, hanzi);
const find = (name) => report.words.find((w) => w.simplified === name);
const release = { snapshot: base, revision: 'seed-v25' };
const batch = (...changes) => ({ baseRevision: release.revision, changes });
const link = {
  id: 'w书',
  field: 'relations',
  before: null,
  after: [{ kind: 'classifier', id: 'w本' }],
  reason: 'Libros',
  source: 'https://example.org/books',
  reviewer: 'test',
  status: 'aprobado',
};

test('Cruza grafía, lectura y categoría antes de sugerir un clasificador', () => {
  assert.deepEqual(
    find('书').links.map((r) => r.relation),
    link.after
  );
  assert.equal(find('猫').links[0].relation, undefined);
  assert.equal(find('商店').links[0].relation, undefined);
  assert.deepEqual(find('哪儿').flags, []);
});
test('Distingue una acepción sin lectura de otra que lleva una nota', () => {
  assert.ok(find('场').flags.some((f) => f.includes('glosa')));
  const copy = structuredClone(base);
  copy.vocabulary[4].senses[0].note = 'chǎng';
  assert.ok(!audit(copy, dictionary, hanzi).words[4].flags.some((f) => f.includes('glosa')));
});
test('La familia exige dos componentes explícitos y admite sonidos modernos distintos', () => {
  assert.deepEqual(report.families, [{ phonetic: '青', members: ['请', '清', '猜'] }]);
  assert.equal(report.breakdowns[3].sameSyllable, false);
  assert.equal(report.breakdowns[1].sameSyllable, true);
  const mismatch = hanzi.replace('⿰讠青', '⿰讠言');
  assert.equal(audit(base, dictionary, mismatch).breakdowns[1].phonetic, undefined);
});
test('Conserva las frases y los identificadores sin modificar el original', () => {
  const { draft } = review(release, report, batch(link));
  const expected = structuredClone(base);
  expected.vocabulary[0].relations = link.after;
  assert.deepEqual(draft.snapshot, expected);
  assert.equal(draft.baseRevision, release.revision);
  assert.equal(base.vocabulary[0].relations, undefined);
});
test('Ignora rechazos, permite simular pendientes y exige revisor para exportar', () => {
  const pending = batch({ ...link, status: 'pendiente', reviewer: null });
  assert.equal(review(release, report, pending, true).changes.length, 1);
  assert.throws(() => review(release, report, pending), /No hay cambios/);
  assert.throws(
    () => review(release, report, batch({ ...link, status: 'rechazado' }), true),
    /No hay cambios/
  );
  assert.throws(() => review(release, report, batch({ ...link, reviewer: '' })), /revisor/);
});
test('Bloquea revisiones obsoletas, cambios arbitrarios y duplicados', () => {
  assert.throws(() => review(release, report, { ...batch(link), baseRevision: 'otra' }), /catálogo/);
  assert.throws(() => review(release, report, batch({ ...link, before: [] })), /previo/);
  for (const field of ['examples', 'example', 'pinyin', 'id', 'characters']) {
    assert.throws(() => review(release, report, batch({ ...link, field })), /editable/);
  }
  assert.throws(() => review(release, report, batch(link, link)), /repetido/);
});
test('Comprueba dependencias incluso si el cambio de acepción aparece después', () => {
  const shop = { ...link, id: 'w商店', after: [{ kind: 'classifier', id: 'w家' }] };
  const before = base.vocabulary[6].senses;
  const sense = {
    ...link,
    id: 'w家',
    field: 'senses',
    before,
    after: [...before, { pos: 'clasificador', text: 'para tiendas' }],
  };
  assert.throws(() => review(release, report, batch(shop)), /acepciones/);
  assert.throws(
    () => review(release, report, batch(shop, { ...sense, status: 'pendiente' })),
    /acepciones/
  );
  assert.equal(review(release, report, batch(shop, sense)).changes.length, 2);
  assert.throws(() => review(release, report, batch({ ...link, id: 'w猫' })), /sin respaldo/);
});
test('Guarda los componentes aparte y rechaza intercambios de función', () => {
  const change = {
    ...link,
    id: '请',
    field: 'components',
    after: { semantic: '讠', phonetic: '青', meaning: 'habla' },
  };
  const result = review(release, report, batch(change));
  assert.deepEqual(result.draft.snapshot, base);
  assert.equal(result.components[0].semantic, '讠');
  assert.throws(
    () =>
      review(
        release,
        report,
        batch({ ...change, after: { semantic: '青', phonetic: '讠', meaning: 'habla' } })
      ),
    /respaldo/
  );
});

test('Reabre el aviso al cambiar la ficha o la evidencia, pero no al mover una línea', () => {
  const row = find('场');
  const word = base.vocabulary.find((w) => w.id === row.id);
  const key = evidenceKey(word, row);
  const log = 'cabecera\n' + ['场', 'conservada', 'motivo', 'A', 'B', word.id, key].join('\t');
  const check = (snapshot, flag, decisions = log) =>
    pendingFlags(snapshot, [structuredClone(flag)], decisions);
  assert.equal(check(base, row).length, 0);
  assert.equal(check(base, row, log.replace('conservada', 'pendiente')).length, 1);
  assert.equal(check(base, row, log.replace('conservada', 'corregida')).length, 1);
  assert.equal(check(base, { ...row, flags: ['otro aviso'] }).length, 1);
  const changed = structuredClone(base);
  changed.vocabulary.find((w) => w.id === word.id).senses[0].text = 'campo';
  assert.equal(check(changed, row).length, 1);
  assert.equal(
    check(base, { ...row, entries: [{ pinyin: 'cháng', traditional: '場', meaning: 'new' }] })
      .length,
    1
  );
  const book = find('书');
  const bookWord = base.vocabulary.find((w) => w.id === book.id);
  const moved = structuredClone(book);
  moved.entries[0].line++;
  assert.equal(evidenceKey(bookWord, book), evidenceKey(bookWord, moved));
});

test('El registro rechaza decisiones repetidas o sin fuentes', () => {
  const line = ['书', 'conservada', 'motivo', 'A', 'B', 'w书', 'clave'].join('\t');
  assert.throws(() => pendingFlags(base, [], 'cabecera\n' + line + '\n' + line), /decisión/);
  assert.throws(() => pendingFlags(base, [], 'cabecera\n' + line.replace('A', '')), /decisión/);
});

test('Distingue ramas repetidas y trazos intercalados en un desglose', () => {
  const tree = { decomposition: '⿱木⿰木木', matches: [[0], [1, 0], [1, 1]] };
  assert.equal(strokeMap(tree, ['木', '木', '木']), '012');
  const enclosure = { decomposition: '⿴囗玉', matches: [[0], [0], [1], [1], [1], [1], [1], [0]] };
  assert.equal(strokeMap(enclosure, ['玉', '囗']), '11000001');
  assert.equal(strokeMap(enclosure, ['玉', '口']), undefined);
  assert.equal(strokeMap({ ...enclosure, matches: [null] }, ['玉', '囗']), undefined);
});

test('Exige una decisión por carácter pendiente y una pieza por trazo', () => {
  const catalog = new Map([['请', 'qǐng'], ['休', 'xiū'], ['人', 'rén']]);
  const compound = ['1', 'D', '休', 'xiū', '1', '⿰亻木', 'ss', '亻木', 'persona/árbol', '001111', 'dos pistas de significado'];
  const simple = ['2', 'D', '人', 'rén', '2', '？', '-', '', '', '', 'forma simple'];
  const check = (rows) => extendedReview(rows, catalog, { 请: {} }, undefined, () => ({ strokes: Array(6) }));
  assert.equal(check([compound, simple]).counts.sinDesglose, 1);
  assert.throws(() => check([compound]), /Sin revisar/);
  assert.throws(() => check([compound, ['2', ...compound.slice(1)]]), /repetido/);
  for (const mask of ['0111', '001112', '111111']) {
    const row = [...compound];
    row[9] = mask;
    assert.throws(() => check([row, simple]), /休/);
  }
});

test('La segunda revisión exige el mismo catálogo y distingue las dos pistas de sonido', () => {
  const catalog = new Map([['静', 'jìng'], ['人', 'rén']]);
  const compound = ['1', 'G', '静', 'jìng', '青争', ':青争', 'corregir', 'pp', '青争', 'qīng/zhēng', '00000000111111', 'Dos fonéticos', 'CUHK'];
  const simple = ['2', 'G', '人', 'rén', '-', '-', 'mantener', '', '', '', '', 'Forma simple', 'D2'];
  function check(rows) {
    const shapes = { 静: { chars: '青争', roles: 'vv' } };
    independentReview(rows, catalog, {}, shapes, undefined, () => ({ strokes: Array(14) }));
    return shapes;
  }
  assert.equal(check([compound, simple]).静.roles, 'pp');
  assert.throws(() => check([compound]), /catálogo/);
  assert.throws(() => check([compound, compound]), /静/);
  for (const [col, value] of [[4, ''], [5, '-'], [6, 'mantener'], [7, 'psp'], [9, 'qīng/disputar'], [10, '01'], [12, '']]) {
    const bad = [...compound];
    bad[col] = value;
    assert.throws(() => check([bad, simple]), /静/);
  }
});

test('Las notas cubren solo las fichas sin desglose y conservan los descartes en el registro', () => {
  const catalog = new Map([['请', 'qǐng'], ['人', 'rén'], ['森', 'sēn'], ['一', 'yī']]);
  const person = ['1', 'J', '人', 'rén', 'origen', 'La figura está de perfil.', 'Perfil', 'https://www.dong-chinese.com/wiki/人'];
  const one = ['2', 'J', '一', 'yī', 'omitir', '', 'Repite el significado', 'https://www.dong-chinese.com/wiki/一'];
  const check = (rows) => reviewOrigins(rows, catalog, { 请: {} }, { 森: {} });
  assert.deepEqual(check([person, one]), { 人: { type: 'origen', text: person[5] } });
  assert.throws(() => check([person]), /sin desglose/);
  assert.throws(() => check([person, person]), /人/);
  assert.throws(() => check([person, one.with(5, 'Una raya.')]), /一/);
  for (const [column, value] of [[2, '森'], [3, 'rèn'], [4, 'duda'], [5, ''], [6, ''], [7, '']]) {
    assert.throws(() => check([person.with(column, value), one]));
  }
});
