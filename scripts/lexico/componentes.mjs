import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { reviewHistory, reviewScreening } from './grafias.mjs';
import { audit } from './audit.mjs';
import { phoneticFamilies } from '../../apps/web/src/utils/phoneticFamilies.ts';
import { extendedReview, independentReview, reviewOrigins } from './desglose.mjs';

const root = join(import.meta.dirname, '../..');
const require = createRequire(join(root, 'apps/web/package.json'));
const read = (file) => readFileSync(join(root, file), 'utf8');
const hash = (data) => createHash('sha256').update(data).digest('hex');
const flags = process.argv.slice(2);
assert(flags.every((f) => ['--generar', '--fuente'].includes(f)), 'Usa --generar o --fuente');
const table = (file) => read('docs/data/' + file).trimEnd().split(/\r?\n/).slice(1).map((line) => line.split('\t'));
const rows = table('revision-componentes.tsv');
const { characters } = JSON.parse(read('content/snapshot.json'));
const catalog = new Map(characters.map((row) => [row.character, row.pinyin]));
const reviewed = new Set();
const parts = {};
const glyphFor = (char) => require('hanzi-writer-data/' + char + '.json');
let corrected = 0;

// The first eight columns identify the original batch independently of the editorial decisions.
assert.equal(rows.length, 1498);
assert.equal(hash(JSON.stringify(rows.map((row) => row.slice(0, 8)))),
  '2179c968f053c4ca78287067a3d0f313e1c755b0f89e33528e61ae450d14b962', 'Ha cambiado el lote de origen');

let dictionary;
if (flags.includes('--fuente')) {
  const file = read('.cache/lexico/dictionary.txt');
  assert.equal(hash(file), '744bb05d5b0742e9ee35c37791f94d56a173349b3367569e7ca11e510364d203');
  const { breakdowns } = audit({ characters, vocabulary: [] }, '', file);
  const expected = breakdowns.filter((r) => r.phonetic).map((r) => r.character);
  assert.deepEqual(new Set(rows.map((row) => row[2])), new Set(expected), 'La revisión no cubre el lote actual');
  dictionary = file.trim().split('\n').map((line) => JSON.parse(line));
}

for (const row of rows) {
  const [n, , char, pinyin, line, proposal, originalS, originalP, decision, ids, semantic, hint, phonetic, reading, strokes, reason] = row;
  const label = n + ' · ' + char;
  assert.equal(row.length, 16, label);
  assert(!reviewed.has(char), label);
  reviewed.add(char);
  assert.equal(catalog.get(char), pinyin, label);
  assert(reason.trim(), label);
  const source = dictionary?.[Number(line) - 1];
  if (dictionary) {
    assert.equal(source.character, char, label);
    assert.deepEqual([source.decomposition, source.etymology.semantic, source.etymology.phonetic],
      [proposal, originalS, originalP], label);
  }
  if (decision === 'descartada') {
    assert(!row.slice(9, 15).some(Boolean), label);
    continue;
  }
  const changed = ids !== proposal || semantic !== originalS || phonetic !== originalP;
  assert.equal(decision, changed ? 'corregida' : 'aceptada', label);
  if (changed) corrected++;
  const components = [...ids].slice(1);
  assert(components.length === 2 && semantic !== phonetic && components.includes(semantic) && components.includes(phonetic), label);
  assert(/^[a-záéíóúüñ ]+$/.test(hint) && /^[a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+$/.test(reading), label);
  assert(/^[sp]+$/.test(strokes) && strokes.includes('s') && strokes.includes('p'), label);
  const glyph = glyphFor(char);
  assert.equal(strokes.length, glyph.strokes.length, label);
  if (source && components.includes(source.radical)) {
    const role = semantic === source.radical ? 's' : 'p';
    for (const i of glyph.radStrokes ?? []) assert.equal(strokes[i], role, label);
  }
  if (source && ids === proposal) {
    const index = components.indexOf(semantic);
    assert.equal(strokes, source.matches.map((m) => m[0] === index ? 's' : 'p').join(''), label);
  }
  parts[char] = { semantic, hint, phonetic, reading, strokes };
}

const initial = Object.keys(parts).length;
const secondBatch = table('revision-desgloses.tsv');
const { shapes, phonetics, counts } = extendedReview(secondBatch, catalog, parts, dictionary, glyphFor);
Object.assign(parts, phonetics);
const review = table('revision-independiente.tsv');
assert.equal(review.length, 2650);
assert.equal(hash(JSON.stringify(review.map((row) => row.slice(0, 6)))),
  '9816d5286f3942832ebe3e84a4a8fd275aa7d3048377da674c1c99aaca61c2f5', 'Ha cambiado la revisión a ciegas');
const origins = new Map([...rows, ...secondBatch].map(([n, agent, char]) => [agent + n, char]));
for (const row of review) {
  const reference = row.at(-1);
  if (/^[A-F]\d+$/.test(reference)) assert.equal(origins.get(reference), row[2], reference);
}
const changes = independentReview(review, catalog, parts, shapes, dictionary, glyphFor);
const notes = reviewOrigins(table('revision-origenes.tsv'), catalog, parts, shapes);
const historyRows = table('revision-grafias.tsv');
const originalSelection = reviewScreening(table('cribado-grafias.tsv'), historyRows, catalog);
const history = reviewHistory(historyRows, catalog, notes,
  readdirSync(join(root, 'apps/web/src/components/origin/forms')).filter(file => file.endsWith('.svg')));
if (dictionary) {
  const candidates = dictionary.filter(row => row.etymology?.type === 'pictographic' && catalog.has(row.character));
  assert.deepEqual(originalSelection, new Set(candidates.map(row => row.character)));
}
const { members, bases } = phoneticFamilies(parts, shapes);
for (const [char, sounds] of bases) assert(!sounds.has(char), 'Enlace circular en ' + char);

function output(file, records) {
  const json = '{\n' + Object.entries(records).map(([char, value]) => '  "' + char + '": ' + JSON.stringify(value)).join(',\n') + '\n}\n';
  if (flags.includes('--generar')) writeFileSync(join(root, file), json);
  else assert(read(file) === json, 'Regenera los componentes con npm run lexico:componentes -- --generar');
}
output('apps/web/src/data/characterParts.json', parts);
output('apps/web/src/data/characterShapes.json', shapes);
output('apps/web/src/data/characterOrigins.json', notes);
output('apps/web/src/data/characterHistory.json', history);
const count = Object.keys(parts).length + Object.keys(shapes).length;
const groups = [...members.values()].filter((group) => group.size > 1).length;
console.log(`Primer lote · ${initial - corrected} aceptadas y ${corrected} corregidas.`);
console.log(`Segundo lote · ${counts.sonido} fonéticas, ${counts.sentido} de significado, ${counts.forma} gráficas, ${counts.mixto} mixtas y ${counts.sinDesglose} sin desglose.`);
console.log(`Revisión independiente · ${changes} correcciones, ${catalog.size - changes} fichas mantenidas y ${bases.size} con pista fonética.`);
console.log(`${catalog.size} caracteres revisados, ${count} desgloses y ${groups} familias con dos o más derivados.`);
const hasFamily = (char) => members.has(char) || [...bases.get(char) ?? []].some((base) => members.get(base).size > 1);
const withFamily = [...catalog.keys()].filter(hasFamily);
const familyOnly = withFamily.filter((char) => !parts[char] && !shapes[char]);
console.log(`${withFamily.length} fichas HSK con familia, incluidas ${familyOnly.length} sin desglose propio.`);

console.log(`${Object.keys(history).length} fichas con evolución de la escritura.`);
const explained = Object.keys(notes).filter(char => !parts[char] && !shapes[char]).map(char => notes[char]);
const historical = explained.filter((note) => note.type === 'origen').length;
console.log(`Sin desglose · ${historical} notas de origen, ${explained.length - historical} de forma y ${catalog.size - count - explained.length} sin nota.`);
