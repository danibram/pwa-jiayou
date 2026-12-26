import assert from 'node:assert/strict';

// Each match is a path through the IDS tree. In 森 the three 木 have paths 0, 10 and 11.
export function strokeMap(entry, pieces) {
  const tokens = [...entry.decomposition];
  const leaves = new Map();
  function visit(path) {
    const token = tokens.shift();
    if (!token || token === '？') return;
    if (!/[⿰-⿻]/u.test(token)) {
      leaves.set(path, token);
      return;
    }
    const size = token === '⿲' || token === '⿳' ? 3 : 2;
    for (let i = 0; i < size; i++) visit(path + i);
  }
  visit('');
  if (tokens.length || leaves.size !== pieces.length || entry.matches.some((m) => !m?.length)) return;
  const paths = [...leaves.keys()];
  const positions = pieces.map((piece) => {
    const index = paths.findIndex((path) => leaves.get(path) === piece);
    return index === -1 ? undefined : paths.splice(index, 1)[0];
  });
  if (positions.includes(undefined)) return;
  const indices = entry.matches.map((m) => positions.indexOf(m.join('')));
  if (!indices.includes(-1)) return indices.join('');
}

function validateAnalysis(char, roles, chars, labels, strokes, glyphFor, source, label) {
  const pieces = [...chars];
  const hints = labels.split('/');
  assert(/^[svpa]{2,5}$/.test(roles), label);
  assert([...roles].filter((r) => r === 'p' || r === 'a').length <= 2, label);
  assert.equal(pieces.length, roles.length, label);
  assert.equal(hints.length, pieces.length, label);
  assert(hints.every((s) => s.trim() && s === s.trim()), label);
  assert(!pieces.includes(char) && /^[\p{Script=Han}㇀-㇯]+$/u.test(chars), label);
  const glyph = glyphFor(char);
  assert.equal(strokes.length, glyph.strokes.length, label);
  assert.deepEqual(new Set(strokes), new Set(pieces.map((_, j) => String(j))), label);
  for (const [j, piece] of pieces.entries()) {
    assert.equal(hints[j], hints[pieces.indexOf(piece)], label);
    assert.equal(roles[j], roles[pieces.indexOf(piece)], label);
    if (roles[j] === 'p' || roles[j] === 'a') {
      assert(/^[a-zü]*[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ][a-zü]*$/.test(hints[j]), label);
    }
  }
  if (source) {
    const expected = strokeMap(source, pieces);
    if (expected) assert.equal(strokes, expected, label);
    if (pieces.includes(source.radical)) {
      for (const index of glyph.radStrokes ?? []) assert.equal(pieces[strokes[index]], source.radical, label);
    }
  }
  return { pieces, hints };
}

export function extendedReview(table, catalog, previous, dictionary, glyphFor) {
  const remaining = new Set([...catalog.keys()].filter((char) => !Object.hasOwn(previous, char)));
  const shapes = {};
  const phonetics = {};
  const counts = { sonido: 0, sentido: 0, forma: 0, mixto: 0, sinDesglose: 0 };
  for (const [i, row] of table.entries()) {
    const [n, agent, char, pinyin, line, ids, roles, chars, labels, strokes, note] = row;
    const label = n + ' · ' + char;
    assert.equal(row.length, 11, label);
    assert.equal(Number(n), i + 1, label);
    assert.equal(agent, i < 430 ? 'D' : i < 861 ? 'E' : 'F', label);
    assert(remaining.delete(char), 'Carácter repetido o ajeno al segundo lote · ' + label);
    assert.equal(catalog.get(char), pinyin, label);
    assert(note.trim(), label);
    const source = dictionary?.[Number(line) - 1];
    if (dictionary) {
      assert.equal(source?.character, char, label);
      assert.equal(source.decomposition, ids, label);
    }
    if (roles === '-') {
      assert(!chars && !labels && !strokes, label);
      counts.sinDesglose++;
      continue;
    }
    assert(/^(sp|[sv]{2,5})$/.test(roles), label);
    const { pieces, hints } = validateAnalysis(char, roles, chars, labels, strokes, glyphFor, source, label);
    if (roles === 'sp') {
      const [semantic, phonetic] = pieces;
      const [hint, reading] = hints;
      assert.notEqual(semantic, phonetic, label);
      phonetics[char] = { semantic, hint, phonetic, reading, strokes: strokes.replaceAll('0', 's').replaceAll('1', 'p') };
      counts.sonido++;
    } else {
      shapes[char] = { chars, hints, roles, strokes };
      if (!roles.includes('v')) counts.sentido++;
      else if (!roles.includes('s')) counts.forma++;
      else counts.mixto++;
    }
  }
  assert.equal(remaining.size, 0, 'Sin revisar · ' + [...remaining].join(''));
  return { shapes, phonetics, counts };
}

export function independentReview(table, catalog, parts, shapes, dictionary, glyphFor) {
  const sources = new Map(dictionary?.map((row) => [row.character, row]));
  const order = [...catalog.keys()];
  assert.equal(table.length, order.length, 'La segunda revisión debe cubrir el catálogo completo');
  let changed = 0;
  for (const [i, row] of table.entries()) {
    const [n, agent, char, pinyin, blind, before, decision, roles, chars, labels, strokes, note, reference] = row;
    const label = n + ' · ' + char;
    assert.equal(row.length, 13, label);
    assert.equal(Number(n), i + 1, label);
    assert.equal(agent, i < 883 ? 'G' : i < 1766 ? 'H' : 'I', label);
    assert.equal(char, order[i], label);
    assert.equal(pinyin, catalog.get(char), label);
    assert(/^(?:-|[=:]?[\p{Script=Han}?㇀-㇯]{1,6})$/u.test(blind), label);
    const pair = parts[char];
    const shape = shapes[char];
    const prev = pair ? pair.semantic + pair.phonetic
      : shape ? (shape.roles.includes('v') ? ':' : '=') + shape.chars : '-';
    assert.equal(before, prev, label);
    assert(note.trim(), label);
    assert(reference.trim(), 'Falta la referencia de ' + label);
    if (decision === 'mantener') {
      assert(!roles && !chars && !labels && !strokes, label);
      continue;
    }
    assert.equal(decision, 'corregir', label);
    changed++;
    delete parts[char];
    delete shapes[char];
    if (roles === '-') {
      assert((pair || shape) && !chars && !labels && !strokes, label);
      continue;
    }
    const { pieces, hints } = validateAnalysis(char, roles, chars, labels, strokes, glyphFor, sources.get(char), label);
    if (roles === 'sp') {
      const [semantic, phonetic] = pieces;
      const [hint, reading] = hints;
      parts[char] = { semantic, hint, phonetic, reading, strokes: strokes.replaceAll('0', 's').replaceAll('1', 'p') };
      assert.notDeepEqual(parts[char], pair, label);
    } else {
      shapes[char] = { chars, hints, roles, strokes };
      assert.notDeepEqual(shapes[char], shape, label);
    }
  }
  return changed;
}

export function reviewOrigins(table, catalog, parts, shapes) {
  const pending = [...catalog.keys()].filter((char) => !parts[char] && !shapes[char]);
  assert.equal(table.length, pending.length, 'Faltan decisiones sobre caracteres sin desglose');
  const notes = {};
  for (const [i, row] of table.entries()) {
    const [n, agent, char, pinyin, type, text, reason, source] = row;
    const label = n + ' · ' + char;
    assert.equal(row.length, 8, label);
    assert.equal(Number(n), i + 1, label);
    assert.equal(agent, i < 52 ? 'J' : i < 104 ? 'K' : 'L', label);
    assert.equal(char, pending[i], label);
    assert.equal(pinyin, catalog.get(char), label);
    assert(reason.trim(), label);
    assert.equal(new URL(source).protocol, 'https:', label);
    if (type === 'omitir') {
      assert.equal(text, '', label);
      continue;
    }
    assert(type === 'origen' || type === 'forma', label);
    assert(text.trim() && text === text.trim() && [...text].length <= 175, label);
    notes[char] = { type, text };
  }
  return notes;
}
