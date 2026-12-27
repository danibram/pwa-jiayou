import { readSeed } from '../seed-catalog.mjs';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { snapshotRevision } from '../content-publish.mjs';

export function fingerprint(word) {
  const { id, level, simplified, traditional, pinyin, senses, examples } = word;
  return createHash('sha256')
    .update(JSON.stringify([id, level, simplified, traditional, pinyin, senses, examples]))
    .digest('hex');
}

function checkCard(word, row) {
  const example = word.examples?.length
    ? word.examples.some((ex) => ex.chinese === row.Ejemplo && ex.spanish === row.Español)
    : row.Ejemplo === '' && row.Español === '';
  if (
    word.simplified !== row.Palabra ||
    word.pinyin !== row.Pinyin ||
    String(word.level ?? 'extra') !== row.HSK ||
    row.Huella !== fingerprint(word) ||
    JSON.stringify(word.senses) !== row.Después ||
    !example
  ) {
    throw Error('Revisa la ficha modificada ' + word.simplified + ' ' + word.id);
  }
  const changed = row.Antes !== row.Después;
  const before = JSON.parse(row.Antes);
  if (
    ['Motivo', 'Revisor', 'Contraste', 'Fuente', 'CC-CEDICT'].some((key) => !row[key]?.trim()) ||
    !Array.isArray(before) ||
    !before.length ||
    JSON.stringify(before) !== row.Antes ||
    row.Decisión !== (changed ? 'cambiar' : 'mantener')
  ) {
    throw Error('Falta una decisión coherente en ' + row.ID);
  }
  let decision = '-';
  if (row.Propuesta) {
    decision = !changed ? 'descartada' : row.Propuesta === row.Después ? 'aceptada' : 'ajustada';
  }
  if (row.Inicial !== decision) throw Error('Decisión inicial incoherente en ' + row.ID);
  return before;
}

export function readLedger(tsv) {
  const [header, ...lines] = tsv.trimEnd().split(/\r?\n/);
  const columns = header.split('\t');
  return lines.map((line) => {
    const cells = line.split('\t');
    if (columns.length !== cells.length) throw Error('Fila incompleta en ' + cells[0]);
    return Object.fromEntries(columns.map((name, i) => [name, cells[i]]));
  });
}

export function verify(words, tsv, checkHistory = false) {
  const active = words.filter((w) => !w.retired);
  const pending = new Map(active.map((w) => [w.id, w]));
  if (!pending.size) throw Error('Catálogo vacío');
  if (pending.size !== active.length) throw Error('ID duplicado en el catálogo');
  const counts = {};
  const initial = {};
  const before = new Map();
  const proposals = [];
  const questions = [];
  for (const row of readLedger(tsv)) {
    const word = pending.get(row.ID);
    if (!word) throw Error('ID repetido o ajeno al catálogo ' + row.ID);
    pending.delete(row.ID);
    before.set(row.ID, checkCard(word, row));
    if (row.Duda) questions.push(row.Palabra);
    const group = (counts[row.HSK] ??= { cambiar: 0, mantener: 0 });
    group[row.Decisión]++;
    if (row.Inicial !== '-') {
      proposals.push([row.ID, JSON.parse(row.Propuesta)]);
      initial[row.Inicial] = (initial[row.Inicial] ?? 0) + 1;
    }
  }
  if (pending.size)
    throw Error(
      'Faltan ' + pending.size + ' fichas. ' + [...pending.keys()].slice(0, 10).join(', ')
    );
  if (checkHistory) {
    const original = active.map(({ id }) => [id, before.get(id)]);
    if (
      snapshotRevision(original) !==
      '3fa88dcfe04f376a087d29a0aa8ef02df5738b33453bf8ee3e7f66771a9d99a6'
    )
      throw Error('Las acepciones originales no coinciden con la versión 19');
    if (
      snapshotRevision(proposals.sort()) !==
      'f4866167ff0f54924da0e1af1a1fb405e20144497f77594fa20ef9ce78a65d04'
    )
      throw Error('El lote inicial no coincide con las 33 propuestas originales');
  }
  return { counts, initial, questions, total: active.length };
}

export function comparisonText(senses) {
  return senses
    .map(({ pos, text, note }) => [pos, text, note].filter(Boolean).join(' · '))
    .join(' / ');
}

export function version20(words, ledger) {
  const prior = new Map(readLedger(ledger).map((row) => [row.ID, row.Después]));
  return words.map((word) =>
    prior.has(word.id) ? { ...word, senses: JSON.parse(prior.get(word.id)) } : word
  );
}

export function version24(words, corrections) {
  const rows = readLedger(corrections);
  if (!rows.length || rows.some(row => !row['Chino anterior'] || !row.Motivo?.trim())) {
    throw Error('Corrección incompleta en la versión 25');
  }
  return beforeExamples(words, rows, 25);
}

export function version23(words, corrections) {
  const rows = readLedger(corrections).filter(row => row.Posición);
  return beforeExamples(words, rows, 24);
}

export function beforeAdditions(words, additions, version) {
  return beforeExamples(words, readLedger(additions), version);
}

function beforeExamples(words, rows, version) {
  const pending = Map.groupBy(rows, row => row.ID);
  const previous = words.map(word => {
    const edits = pending.get(word.id);
    if (!edits) return word;
    pending.delete(word.id);
    const examples = [...word.examples];
    let last = Infinity;
    for (const row of edits.sort((a, b) => Number(b.Posición) - Number(a.Posición))) {
      const index = Number(row.Posición) - 1;
      if (index === last) throw Error('ID y posición duplicados en la revisión de frases');
      last = index;
      const example = examples[index];
      if (
        !example ||
        word.simplified !== (row.Palabra ?? row.Ficha) ||
        String(word.level) !== row.HSK ||
        example.chinese !== row.Chino ||
        example.pinyin !== row.Pinyin ||
        example.spanish !== row.Español ||
        (example.context ?? []).join(',') !== row.Contexto
      ) throw Error(`Revisa el ejemplo de la versión ${version} en ${word.id}`);
      if (!row['Chino anterior']) {
        examples.splice(index, 1);
        continue;
      }
      examples[index] = {
        chinese: row['Chino anterior'],
        pinyin: row['Pinyin anterior'],
        spanish: row['Español anterior'],
        ...(row['Contexto anterior'] ? { context: row['Contexto anterior'].split(',') } : {}),
      };
    }
    return { ...word, examples };
  });
  if (pending.size) throw Error(`Faltan fichas de la versión ${version} en el catálogo`);
  return previous;
}

export function verifySecond(words, previous, ledger) {
  const active = words.filter((w) => !w.retired);
  const pending = new Map(active.map((w) => [w.id, w]));
  const original = new Map(readLedger(previous).map((row) => [row.ID, row]));
  if (!pending.size || pending.size !== active.length)
    throw Error('Catálogo vacío o con ID duplicados');
  const counts = {};
  const reviewers = {};
  const blocks = new Map();
  const questions = [];
  let senses = 0,
    notes = 0;
  for (const row of readLedger(ledger)) {
    const word = pending.get(row.ID);
    const old = original.get(row.ID);
    if (!word || !old) throw Error('ID repetido o ajeno al catálogo ' + row.ID);
    pending.delete(row.ID);
    const number = Number(row.Número);
    const [start, end] = row.Bloque.split('-').map(Number);
    const index = Math.floor((number - 1) / 1683);
    if (
      !Number.isInteger(number) ||
      number < 1 ||
      number > active.length ||
      active[number - 1]?.id !== row.ID ||
      !/^\d+-\d+$/.test(row.Bloque) ||
      row.Revisor !== ['A', 'B', 'C'][index] ||
      !(start > index * 1683 && start <= number && number <= end && end <= (index + 1) * 1683)
    )
      throw Error('Revisa la asignación de ' + row.ID);
    if (!blocks.has(row.Bloque)) {
      blocks.set(row.Bloque, { expected: end - start + 1, seen: 0 });
    }
    blocks.get(row.Bloque).seen++;
    const before = JSON.parse(old.Después);
    const changed = old.Después !== JSON.stringify(word.senses);
    const labels = (list) => JSON.stringify(list.map((s) => [s.pos, s.text]));
    const decision = !changed
      ? 'mantener'
      : labels(before) === labels(word.senses)
        ? 'notas'
        : 'acepciones';
    if (
      row.Palabra !== word.simplified ||
      row.Pinyin !== word.pinyin ||
      row.HSK !== String(word.level ?? 'extra') ||
      row.Huella !== fingerprint(word) ||
      row.Antes !== (changed ? comparisonText(before) : '') ||
      row.Resultado !== comparisonText(word.senses)
    )
      throw Error('Revisa la ficha modificada ' + word.id);
    if (row.Decisión !== decision || (changed && !row.Motivo?.trim()))
      throw Error('Decisión incoherente en ' + word.id);
    if (row.Duda) questions.push(word.simplified);
    senses += before.length;
    notes += before.filter((s) => s.note).length;
    const group = (counts[row.HSK] ??= { acepciones: 0, notas: 0, mantener: 0 });
    group[decision]++;
    reviewers[row.Revisor] = (reviewers[row.Revisor] ?? 0) + 1;
  }
  if (pending.size)
    throw Error(
      'Faltan ' +
        pending.size +
        ' fichas en la segunda revisión. ' +
        [...pending.keys()].slice(0, 10).join(', ')
    );
  for (const [span, { expected, seen }] of blocks) {
    if (seen !== expected) throw Error('Bloque incompleto o solapado ' + span);
  }
  return { counts, reviewers, questions, senses, notes, total: active.length };
}

if (import.meta.main) {
  const root = join(import.meta.dirname, '../..');
  const snapshot = readSeed();
  const ledger = await readFile(join(root, 'docs/data/revision-significados-v20.tsv'), 'utf8');
  const second = await readFile(join(root, 'docs/data/revision-significados-v21.tsv'), 'utf8');
  const additions = await readFile(join(root, 'docs/data/revision-chinoesfera-v22.tsv'), 'utf8');
  const xindongfang = await readFile(join(root, 'docs/data/revision-xindongfang-v23.tsv'), 'utf8');
  const corrections = await readFile(join(root, 'docs/data/revision-frases-v24.tsv'), 'utf8');
  const remaining = await readFile(join(root, 'docs/data/revision-frases-v25.tsv'), 'utf8');
  function reviewedWords(words) {
    // Reproduce the fields and key order used by the v25 review ledger.
    const previous = words.map(word => {
      if (word.id === 'word-554a-a4') return { ...word, examples: undefined };
      const examples = word.examples?.map(({ sentenceId, ...text }, i) => {
        if (i !== 1 || !['抱歉', '恶心'].includes(word.simplified)) return text;
        const { chinese, spanish, ...rest } = text;
        return { chinese, spanish, ...rest };
      });
      return { ...word, examples };
    });
    const original = version23(version24(previous, remaining), corrections);
    return beforeAdditions(beforeAdditions(original, xindongfang, 23), additions, 22);
  }
  const reviewed = reviewedWords(snapshot.vocabulary);
  verify(version20(reviewed, ledger), ledger, true);
  const { counts, reviewers, senses, notes, questions, total } = verifySecond(
    reviewed,
    ledger,
    second
  );
  console.table(counts);
  console.log(total + ' fichas activas con decisión, 0 pendientes en el registro de Codex.');
  console.log('Fichas por subagente', reviewers);
  console.log(senses + ' acepciones y ' + notes + ' notas de uso en la versión revisada.');
  console.log('Consultas lingüísticas abiertas', questions.join(', ') || '0');
}
