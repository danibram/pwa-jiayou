import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { books, extract, sources, verify } from './collect.mjs';
import { compare, csv, exercises, identify } from './compare.mjs';

const parse = (format, text, pages) => extract({ id: 'pdf', format, pages }, text);

test('cada PDF tiene una procedencia, una huella y un único identificador', () => {
  const all = sources();
  assert.equal(new Set(all.map(s => s.id)).size, all.length);
  assert.equal(new Set(all.map(s => s.sha256)).size, all.length);
  for (const s of all) {
    assert(Object.hasOwn(books, s.book));
    assert.match(s.sha256, /^[0-9a-f]{64}$/);
    assert.equal(new URL(s.url).protocol, 'https:');
    assert.equal(s.book === 'hsk', Boolean(s.level));
    parse(s.format, '');
  }
  assert.deepEqual(all.filter(s => s.level).map(s => s.level).sort(), [1, 1, 2, 2, 3, 3]);
  assert.throws(() => parse('otro', ''), /Formato/);
});

test('la descarga debe ser un PDF de la edición comprobada', () => {
  const bytes = Buffer.from('%PDF-1.6');
  const source = { sha256: createHash('sha256').update(bytes).digest('hex') };
  verify(bytes, source);
  assert.throws(() => verify(Buffer.from('<html>'), source), /PDF/);
  assert.throws(() => verify(Buffer.from('%PDF-1.7'), source), /edición/);
});

test('los diálogos conservan el turno y unen el español que ocupa varias líneas', () => {
  const rows = parse('parallel', 'Diálogo escena 3\nA   nǐ qù ma\n你 去 吗?\n¿Vas\ntú?\n4\nB  wǒ qù\n我去。\nVoy.');
  assert.deepEqual(rows.map(r => [r.speaker, r.zh, r.es, r.pinyin, r.scene]), [
    ['A', '你去吗？', '¿Vas tú?', 'nǐ qù ma', '3'], ['B', '我去。', 'Voy.', 'wǒ qù', '3'],
  ]);
});

test('el pinyin antes de la etiqueta pertenece a la frase siguiente', () => {
  const rows = parse('parallel', 'nǐ hǎo\nA: 你好！\n¡Hola!\nzài jiàn\nB: 再见！\n¡Adiós!');
  assert.deepEqual(rows.map(r => [r.es, r.pinyin]), [['¡Hola!', 'nǐ hǎo'], ['¡Adiós!', 'zài jiàn']]);
});

test('los nombres chinos de los hablantes quedan fuera de la frase', () => {
  const rows = parse('speaker', '小红：你去吗？\nxiǎo hóng: nǐ qù ma\nA: ¿Vas?\n小林：我去。\nxiǎo lín: wǒ qù\nB: Voy.');
  assert.deepEqual(rows.map(r => [r.speaker, r.zh, r.es]), [['小红', '你去吗？', '¿Vas?'], ['小林', '我去。', 'Voy.']]);
});

test('las columnas de lectura y las glosas no se pegan al diálogo', () => {
  assert.deepEqual(parse('reading', '1. 她在家。   2. 他很好。').map(r => r.zh), ['她在家。', '他很好。']);
  assert.deepEqual(parse('dialogue', 'Scenario 2: park\nA: 去公园吗？     公园 park').map(r => r.zh), ['去公园吗？']);
});

test('se descartan ejemplos e instrucciones y se respetan los límites de página', () => {
  const rows = parse('listening', '1. 你好。\f例如：你好。\n2. 男：大家好！\nnǐ hǎo\n女：早上好。\n问：现在是早上吗？\n第三部分\n女：再见。\n3. 今天天\f气很好。', [2, 3]);
  assert.deepEqual(rows.map(r => [r.item, r.page, r.speaker]), [['2', 2, '男'], ['2', 2, '女'], ['2', 2, '问']]);
  assert.equal(parse('parallel', 'A: 谢谢！\f¡Gracias!').length, 0);
});

test('un ejercicio solo agrupa turnos del mismo documento, número y página', () => {
  const ref = { source: 'a', book: 'hsk', url: 'https://example.org/a.pdf', level: 2, page: 1, item: '7', zh: '我回来了。', labels: [] };
  const items = exercises([ref, { ...ref, speaker: '问', zh: '谁回来了？' }, { ...ref, page: 2 }, { ...ref, source: 'b' }, { ...ref, item: '8' }]);
  assert.equal(items.length, 4);
  assert.deepEqual(items[0].slice(4, 6), ['我回来了。', '谁回来了？']);
  assert.equal(items[1][5], '');
});

test('se distinguen complemento potencial, resultado, duración y distribución', () => {
  assert(identify('我找不到钥匙。').includes('V + 不 + resultado'));
  assert(identify('你想好了吗？').includes('V + 好'));
  assert(identify('谁都知道。').includes('疑问词 + 都'));
  assert(identify('我等了一个小时。').includes('V + 了 + duración'));
  assert(!identify('我看了一个小孩。').includes('V + 了 + duración'));
  assert(!identify('我一边吃饭。她一边说话。').includes('一边…一边'));
});

test('se separan las fuentes bilingües de los niveles HSK explícitos', () => {
  const example = { level: 1, key: '你好吗', pairs: new Set(['你好', '好吗']), labels: ['…吗'], word: '好' };
  const refs = [{ ...example, level: 2 }, { ...example, level: undefined, es: '¿Cómo estás?' }, { ...example }];
  const matches = compare(example, refs);
  assert.deepEqual(matches.map(m => m.ref), refs.slice(1));
  assert(matches.every(m => m.exact));
});

test('el CSV protege las fórmulas, comillas y saltos de línea', () => {
  assert.equal(csv([['=1', 'A "B"\nC', null]]), '\uFEFF"\'=1";"A ""B""\nC";""\r\n');
});
