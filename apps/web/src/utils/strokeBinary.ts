import type { CharacterJson } from 'hanzi-writer';

const commands = ['M', 'L', 'Q', 'C', 'Z'];
const coordinates = [2, 2, 4, 6, 0];

// Most coordinates are integers close to the previous point. Unusual glyphs retain the original JSON.
export function encodeStrokes(glyphs: CharacterJson[]) {
  const bytes: number[] = [];
  function write(value: number) {
    if (!Number.isSafeInteger(value) || value < 0 || value > 0x7fffffff) throw Error('Invalid stroke coordinate');
    while (value > 127) {
      bytes.push((value & 127) | 128);
      value >>>= 7;
    }
    bytes.push(value);
  }
  function delta(value: number) {
    write(value < 0 ? -2 * value - 1 : 2 * value);
  }
  for (const glyph of glyphs) {
    const { strokes, medians, radStrokes } = glyph;
    if (strokes.some(s => s.includes('.')) || medians.some(m => m.some(p => p.some(n => !Number.isInteger(n))))) {
      const raw = new TextEncoder().encode(JSON.stringify(glyph));
      write(0);
      write(raw.length);
      bytes.push(...raw);
      continue;
    }
    write(strokes.length);
    write(radStrokes ? radStrokes.length + 1 : 0);
    radStrokes?.forEach(write);
    for (const stroke of strokes) {
      let x = 0, y = 0;
      const tokens = stroke.split(' ');
      for (let i = 0; i < tokens.length;) {
        const op = commands.indexOf(tokens[i++]);
        write(op);
        for (let j = 0; j < coordinates[op]; j += 2) {
          const a = Number(tokens[i++]), b = Number(tokens[i++]);
          delta(a - x);
          delta(b - y);
          x = a;
          y = b;
        }
      }
    }
    for (const line of medians) {
      write(line.length);
      let x = 0, y = 0;
      for (const [a, b] of line) {
        delta(a - x);
        delta(b - y);
        x = a;
        y = b;
      }
    }
  }
  return Uint8Array.from(bytes);
}

export function decodeStrokes(bytes: Uint8Array, count: number): CharacterJson[] {
  let offset = 0;
  function read() {
    let n = 0;
    for (let shift = 0; shift <= 28 && offset < bytes.length; shift += 7) {
      const byte = bytes[offset++];
      n |= (byte & 127) << shift;
      if (byte < 128) return n;
    }
    throw Error('Paquete de trazos incompleto.');
  }
  function delta() {
    const n = read();
    return n % 2 ? -(n + 1) / 2 : n / 2;
  }
  const glyphs: CharacterJson[] = [];
  for (let i = 0; i < count; i++) {
    const size = read();
    if (!size) {
      const length = read();
      glyphs.push(JSON.parse(new TextDecoder().decode(bytes.subarray(offset, offset + length))));
      offset += length;
      continue;
    }
    const radicals = read();
    const radStrokes = [];
    for (let j = 1; j < radicals; j++) radStrokes.push(read());
    const strokes = [], medians = [];
    for (let j = 0; j < size; j++) {
      let x = 0, y = 0;
      const tokens = [];
      for (;;) {
        const op = read();
        if (op >= commands.length) throw Error('Trazo inválido.');
        tokens.push(commands[op]);
        if (commands[op] === 'Z') break;
        for (let k = 0; k < coordinates[op]; k += 2) tokens.push(x += delta(), y += delta());
      }
      strokes.push(tokens.join(' '));
    }
    for (let j = 0; j < size; j++) {
      let x = 0, y = 0;
      const line = [];
      for (let k = read(); k > 0; k--) line.push([x += delta(), y += delta()]);
      medians.push(line);
    }
    glyphs.push({ strokes, medians, ...(radicals && { radStrokes }) });
  }
  if (offset !== bytes.length) throw Error('Longitud del paquete de trazos incorrecta.');
  return glyphs;
}
