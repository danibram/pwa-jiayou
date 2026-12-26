import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { JSDOM } from 'jsdom';
import { initials, levelPages, readPage } from './extraer.mjs';
import { verify, verifySecond, version20, beforeAdditions, version23, version24, readLedger, fingerprint } from './verificar.mjs';
import { compare, table } from './comparar.mjs';

const doc = (html) => new JSDOM(html).window.document;
const source = 'https://www.chinosimplificado.com/hskvocabulario.php?hsk=2&pinyin=g';
const word = {
  id: 'w',
  simplified: '公司',
  pinyin: 'gōng sī',
  senses: [{ pos: 'sustantivo', text: 'compañía' }],
  examples: [{ chinese: '小公司', spanish: 'Una empresa pequeña.' }],
};
const entry = {
  simplified: '公司',
  pinyin: 'gong1 si1',
  spanish: 'compañía, empresa',
  characters: [],
};
const compareOne = (rows, item = word) => compare([item], [{ source, rows }]);

test('El índice solo admite iniciales del nivel solicitado', () => {
  const links = [source, source, source.replace('hsk=2', 'hsk=3').replace('pinyin=g', 'pinyin=x')];
  const index = doc(
    links
      .map((url) => '<a href="' + new URL(url).pathname.slice(1) + new URL(url).search + '"></a>')
      .join('')
  );
  assert.deepEqual(initials(2, index), ['g']);
  assert.throws(() => initials(6, index), /índice/);
});

test('El extractor separa la palabra de los títulos de sus caracteres', async (t) => {
  const html = `<h3>Vocabulario HSK :2</h3><p><span class="hanzi_"><a class="hanzi_" title="公 ( gōng ): público">公</a><a class="hanzi_" title="司 ( sī ): administrar">司</a></span><span class="pinyinresultados">gōng sī</span><span class="espanolresultados"> compañía,   empresa</span></p>`;
  t.mock.method(globalThis, 'fetch', async () => new Response(html));
  const [row] = await readPage(source, 2, doc(''));
  assert.deepEqual(row, {
    ...entry,
    pinyin: word.pinyin,
    characters: [
      { character: '公', pinyin: 'gōng', gloss: 'público' },
      { character: '司', pinyin: 'sī', gloss: 'administrar' },
    ],
  });
  await assert.rejects(readPage(source, 1, doc('')), /lista/);
});

test('Un límite del servidor o una página de acceso no cuentan como listas vacías', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 429 }));
  await assert.rejects(readPage(source, 2, doc('')), /429/);
  request.mock.mockImplementation(async () => new Response('<h3>Acceso</h3>'));
  await assert.rejects(readPage(source, 2, doc('')), /lista/);
});

test('Solo propone una alternativa respaldada por una palabra entera del ejemplo', () => {
  const { cards, changes } = compareOne([entry]);
  assert.equal(changes[0].source, source);
  assert.equal(changes[0].status, 'pendiente');
  assert.deepEqual(changes[0].after, [...word.senses, { pos: 'sustantivo', text: 'empresa' }]);
  assert.equal(word.senses.length, 1);
  assert.match(table(cards, changes), /compañía.*empresa/);
  const unsupported = { ...word, examples: [{ spanish: 'Un empresario.' }] };
  assert.deepEqual(compareOne([entry], unsupported).changes, []);
  assert.deepEqual(compareOne([{ ...entry, spanish: 'empresa, compañía' }]).changes, []);
});

test('Las notas respetan la glosa, la categoría y las decisiones previas', () => {
  const rows = [{ ...entry, spanish: 'compañía (de comercio)' }];
  assert.deepEqual(compareOne(rows).changes[0].after, [{ ...word.senses[0], note: 'de comercio' }]);
  for (const senses of [
    [{ ...word.senses[0], note: 'uso actual' }],
    [...word.senses, { pos: 'sustantivo', text: 'empresa' }],
  ]) {
    assert.deepEqual(compareOne(rows, { ...word, senses }).changes, []);
  }
});

test('Respeta los tonos, la grafía, la ambigüedad y las fichas retiradas', () => {
  const other = { ...entry, pinyin: 'gōng sì' };
  const mixed = compareOne([entry, other]);
  assert.equal(mixed.cards[0].otherReadings.length, 1);
  assert.equal(mixed.changes.length, 1);
  for (const [rows, status] of [
    [[other], 'otra lectura'],
    [[entry, entry], 'varias entradas'],
    [[{ ...entry, simplified: '子公司' }], 'sin entrada'],
    [[{ ...entry, spanish: '' }], 'sin traducción'],
  ]) {
    const { cards, changes } = compareOne(rows);
    assert.equal(cards[0].status, status);
    assert.deepEqual(changes, []);
  }
  assert.deepEqual(compareOne([entry], { ...word, retired: true }).cards, []);
});

test('El modo local exige niveles completos y no abre Ardia', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'hsk-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const pages = [{ letter: 'g', source, rows: [entry] }];
  const save = (data) => writeFile(join(dir, 'hsk2.json'), JSON.stringify(data));
  await assert.rejects(levelPages(dir, 2, 'local'), /Falta/);
  await save({ pages, error: 'HTTP 429' });
  await assert.rejects(levelPages(dir, 2, 'local'), /Falta/);
  await save({ letters: ['a', 'g'], pages });
  await assert.rejects(levelPages(dir, 2, 'local'), /Falta/);
  await save({ letters: ['g'], pages });
  assert.deepEqual(await levelPages(dir, 2, 'local'), pages);
});

test('Una propuesta descartada se reabre si cambia la ficha o la propuesta', () => {
  const original = { ...entry, spanish: 'compañía (de comercio)' };
  const decisions = [
    {
      ID: word.id,
      Inicial: 'descartada',
      Huella: fingerprint(word),
      Propuesta: JSON.stringify(compareOne([original]).changes[0].after),
    },
  ];
  const check = (item, row) => compare([item], [{ source, rows: [row] }], decisions);
  assert.equal(check(word, original).cards[0].status, 'descartada');
  assert.equal(check(word, original).changes.length, 0);
  assert.equal(check({ ...word, examples: [] }, original).changes.length, 1);
  assert.equal(check(word, entry).changes.length, 1);
});

const load = (path) => readFile(new URL('../../' + path, import.meta.url), 'utf8');

const published = async () => JSON.parse(await load('content/snapshot.json')).vocabulary;
const remaining = () => load('docs/data/revision-frases-v25.tsv');
const priorCatalog = async () => version24(await published(), await remaining());
const corrections = () => load('docs/data/revision-frases-v24.tsv');
const originalExamples = async () => version23(await priorCatalog(), await corrections());
const version22 = async () => beforeAdditions(await originalExamples(), await load('docs/data/revision-xindongfang-v23.tsv'), 23);
const reviewedVocabulary = async () => beforeAdditions(await version22(), await load('docs/data/revision-chinoesfera-v22.tsv'), 22);

test('La versión 25 corrige ejemplos distintos de los revisados en la versión 24', async () => {
  const vocabulary = await published();
  const tsv = await remaining();
  const original = version24(vocabulary, tsv);
  const rows = readLedger(tsv);
  const added = readLedger(await load('docs/data/revision-xindongfang-v23.tsv'));
  const position = row => row.ID + '/' + row.Posición;
  const excluded = new Set(added.map(position));
  assert.ok(rows.every(row => !excluded.has(position(row))));
  let changed = 0;
  vocabulary.forEach((word, i) => {
    if (word === original[i]) return;
    assert.equal(word.examples.length, original[i].examples.length);
    changed += word.examples.filter((example, j) => !isDeepStrictEqual(example, original[i].examples[j])).length;
  });
  assert.equal(changed, rows.length);
  assert.throws(() => version24(original, tsv), /Revisa el ejemplo/);
  assert.throws(() => version24(vocabulary, tsv + tsv.split('\n')[1] + '\n'), /duplicados/);
});

test('Las correcciones de la versión 24 coinciden con las fichas de palabras y caracteres', async () => {
  const tsv = await corrections();
  const vocabulary = await priorCatalog();
  const original = version23(vocabulary, tsv);
  assert.throws(() => version23(original, tsv), /Revisa el ejemplo/);
  const sentences = JSON.parse(await load('apps/web/src/data/characterSentences.json'));
  const byTarget = new Map(sentences.map(row => [row.targets, row]));
  for (const row of readLedger(tsv)) {
    assert.ok(row.Motivo.trim() && row['Chino anterior'] && row['Pinyin anterior'] && row['Español anterior']);
    if (row.Posición) continue;
    assert.deepEqual(byTarget.get(row.ID), {
      targets: row.Ficha, chinese: row.Chino, pinyin: row.Pinyin, spanish: row.Español,
    });
  }
});

for (const [version, source, catalog, count] of [[22, 'chinoesfera', version22, 42], [23, 'xindongfang', originalExamples, 249]]) {
  test(`La versión ${version} solo añade los ejemplos registrados y conserva su posición`, async () => {
    const vocabulary = await catalog();
    const additions = await load(`docs/data/revision-${source}-v${version}.tsv`);
    const prior = beforeAdditions(vocabulary, additions, version);
    const changed = vocabulary.filter((entry, i) => entry !== prior[i]);
    assert.equal(changed.length, count);
    const [header, first] = additions.split('\n');
    const sample = header + '\n' + first;
    assert.throws(() => beforeAdditions([], sample, version), /Faltan fichas/);
    assert.throws(() => beforeAdditions(vocabulary, sample + '\n' + first, version), /duplicado/);
    assert.throws(() => beforeAdditions(vocabulary, sample.replace(/[一-鿿]/, '错'), version), /Revisa el ejemplo/);
    assert.throws(() => beforeAdditions(prior, additions, version), /Revisa el ejemplo/);
  });
}

test('El registro de la versión 20 cubre cada ID activo una vez, también los extras', async () => {
  const tsv = await load('docs/data/revision-significados-v20.tsv');
  const vocabulary = version20(await reviewedVocabulary(), tsv);
  const report = verify(vocabulary, tsv, true);
  assert.equal(report.total, 5049);
  assert.deepEqual(report.questions, ['骑', '棒']);
  assert.deepEqual(report.counts.extra, { cambiar: 20, mantener: 24 });
  assert.deepEqual(report.initial, { aceptada: 19, ajustada: 9, descartada: 5 });
  const [header, first] = tsv.split('\n');
  const mini = header + '\n' + first;
  const item = vocabulary.find((w) => w.id === first.split('\t')[0]);
  assert.throws(() => verify([item], header), /Faltan 1/);
  assert.throws(() => verify([item], mini + '\n' + first), /repetido/);
  assert.throws(() => verify([item, item], mini), /duplicado/);
  assert.throws(() => verify([item], mini.replace('\tmantener\t', '\t\t')), /decisión/);
  assert.throws(
    () => verify([{ ...item, examples: item.examples.slice(0, 1).concat(word.examples) }], mini),
    /modificada/
  );
  assert.throws(() => verify([item], mini.replace('\tmantener\t', '\tcambiar\t')), /coherente/);
});

test('La segunda revisión conserva las decisiones históricas y detecta cambios en las notas', async () => {
  const vocabulary = await reviewedVocabulary();
  const prior = await load('docs/data/revision-significados-v20.tsv');
  const ledger = await load('docs/data/revision-significados-v21.tsv');
  const report = verifySecond(vocabulary, prior, ledger);
  assert.deepEqual(report.reviewers, { A: 1683, B: 1683, C: 1683 });
  assert.equal(report.total, 5049);
  assert.equal(report.senses, 9053);
  assert.equal(report.notes, 2158);
  const [header, first] = ledger.split('\n');
  const sample = header + '\n' + first;
  const [word] = vocabulary;
  assert.throws(() => verifySecond([word], prior, sample), /Bloque incompleto/);
  assert.throws(
    () => verifySecond(vocabulary, prior, ledger.replace('\t1-100\t', '\t1-99\t')),
    /solapado/
  );
  const edited = structuredClone(word);
  edited.senses.at(-1).note = 'Cambio posterior';
  assert.throws(() => verifySecond([edited], prior, sample), /modificada/);
  assert.throws(() => verifySecond([word], prior, header), /Faltan 1/);
  assert.throws(() => verifySecond([word], prior, sample + '\n' + first), /repetido/);
  assert.throws(() => verifySecond([word], prior, sample.replace('\tA\t', '\tB\t')), /asignación/);
  assert.throws(
    () => verifySecond([word], prior, sample.replace('\tmantener\t', '\tnotas\t')),
    /incoherente/
  );
});
