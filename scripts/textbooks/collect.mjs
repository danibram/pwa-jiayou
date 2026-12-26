import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const work = join(root, '.scratchpad/textbooks');
export const read = path => JSON.parse(readFileSync(path, 'utf8'));
export const sources = () => read(new URL('./sources.json', import.meta.url));
export const books = {
  mit: ['Learning Chinese', 'Julian K. Wheatley', 'El autor identifica a los docentes que revisaron textos del curso.', 'CC BY-NC-SA 4.0'],
  'eoi-a1': ['Chino A1', 'Junta de Andalucía', 'Material docente bilingüe. Sin revisor individual confirmado.', 'Comprobar la edición original.'],
  'eoi-a2': ['Chino A2', 'Junta de Andalucía', 'Material docente bilingüe. Sin revisor individual confirmado.', 'CC BY-SA 3.0 ES'],
  'eoi-b1': ['Chino B1', 'Junta de Andalucía', 'Material docente bilingüe. Los créditos varían según la unidad.', 'Comprobar la unidad. Las unidades 7 y 8 indican CC BY-NC-SA.'],
  hong: ['Beginning Chinese', 'Lin Hong', 'Autora identificada. Sin revisión independiente confirmada.', 'CC BY-NC-SA 4.0'],
  hsk: ['Guías y exámenes HSK', 'Hanban / Chinese Test', 'Material oficial de examen. Sin revisor individual confirmado.', 'Sin licencia abierta identificada.'],
};
const han = /\p{Script=Han}/u;
const clean = line => line.normalize('NFC').trim().replace(/\s+/gu, ' ');
const chinese = text => text.replace(/\s+/gu, '').replace(/[.．]/gu, '。').replaceAll('?', '？').replaceAll('!', '！').replaceAll(',', '，');
const complete = line => /[。！？][”」]?$/u.test(line) && (line.match(/\p{Script=Han}/gu) ?? []).length >= 2;

function spanishPage(lines) {
  const turns = [];
  let scene = '', turn, preceding = '';
  const flush = () => {
    if (!turn) return;
    const es = turn.es.join(' ');
    const zh = chinese(turn.zh.join(''));
    if (complete(zh) && /[.!?…]$/u.test(es) && /[a-záéíóúñ]/iu.test(es)) {
      turns.push({ zh, es, pinyin: turn.py.join(' '), scene, speaker: turn.speaker });
    }
    turn = undefined;
  };
  const content = lines.map(clean).filter(line => line && !/^\d+$/.test(line));
  for (const [i, line] of content.entries()) {
    if (/^Diálogo|^Idioma Chino/iu.test(line)) {
      flush();
      scene = line.match(/escena\s*(\d+)/iu)?.[1] ?? '';
      continue;
    }
    const inline = line.match(/^([A-F])\s*[:：]\s*(\p{Script=Han}.*)$/u);
    const label = inline ?? (han.test(content[i + 1] ?? '') && line.match(/^([A-F])\s+(\p{Ll}.*)$/u));
    if (label) {
      flush();
      turn = { speaker: label[1], zh: [], es: [], py: inline && preceding ? [preceding] : [] };
      preceding = '';
    } else if (turn?.es.length && /[.!?…]$/u.test(turn.es.at(-1)) && /^\p{Ll}/u.test(line)) {
      flush();
      preceding = line;
      continue;
    } else if (!turn && /^\p{Ll}/u.test(line)) {
      preceding = line;
    }
    if (!turn) continue;
    const text = label?.[2] ?? line;
    if (han.test(text)) {
      if (turn.es.length) { flush(); continue; }
      turn.zh.push(text);
    } else if (!turn.zh.length || !complete(chinese(turn.zh.join('')))) {
      turn.py.push(text);
    } else turn.es.push(text);
  }
  flush();
  return turns;
}

function speakerPage(lines) {
  const rows = [];
  const blocks = lines.map(clean).join('\n').split(/(?=^\p{Script=Han}{1,5}：)/mu);
  for (const block of blocks) {
    const turn = block.match(/^(\p{Script=Han}{1,5})：([^a-z]+?)\n([^\n]*?[:：][^]*?)\n[A-F][:：]\s*([^]*?)(?:\n\s*\n|$)/iu);
    if (!turn) continue;
    const zh = chinese(turn[2]), es = clean(turn[4]);
    if (complete(zh) && /[.!?…]$/u.test(es) && !han.test(es + turn[3])) {
      rows.push({ speaker: turn[1], zh, es, pinyin: clean(turn[3].split(/[:：]/u).slice(1).join('：')) });
    }
  }
  return rows;
}

function hskPage(lines) {
  const rows = [];
  let number, current;
  const flush = () => {
    if (current && complete(current.zh)) rows.push(current);
    current = undefined;
  };
  for (const raw of lines) {
    const line = raw.replace(/\s/gu, '');
    const mark = line.match(/^(\d{1,2})[.．、]/u);
    if (mark || /^(?:例如|现在开始|一共|第.部分|听力考试|HSK)/u.test(line)) {
      flush();
      number = mark?.[1];
    }
    if (!number || !han.test(line)) continue;
    const text = line.slice(mark?.[0].length ?? 0);
    const role = text.match(/^([男女问])[:：]/u);
    if (mark || role) {
      flush();
      current = { item: number, speaker: role?.[1] ?? '', zh: '' };
    }
    if (!current || /[a-z★]/iu.test(text)) continue;
    current.zh += chinese(text.slice(role?.[0].length ?? 0));
    if (complete(current.zh)) flush();
  }
  flush();
  return rows;
}

function textbookPage(lines, dialogue) {
  const rows = [];
  let speaker = '', buffer = '', scene = '';
  for (const raw of lines) {
    if (/^\s*Scenario\s+/i.test(raw)) scene = raw.trim().split(':')[0].trim();
    if (dialogue) {
      const match = raw.match(/^\s*([A-Za-z]{1,5})\s*[:：]\s*(.*)$/u);
      if (match) { speaker = match[1]; buffer = ''; }
      if (!speaker || (!match && (!buffer || raw.search(/\S/) > 18))) continue;
      const column = (match?.[2] ?? raw.trim()).split(/\s{3,}/)[0];
      if (!han.test(column)) continue;
      buffer += chinese(column);
      if (complete(buffer)) {
        rows.push({ zh: buffer, speaker, scene });
        speaker = buffer = '';
      }
    } else {
      for (const cell of raw.trim().split(/\s{3,}/)) {
        const text = chinese(cell.replace(/^\d+[.．。)]\s*/u, '').replace(/^[\p{Script=Han}A-D][:：]\s*/u, ''));
        if (/^[\p{Script=Han}，。！？、”“「」；：\d]+$/u.test(text) && complete(text)) rows.push({ zh: text });
      }
    }
  }
  return rows;
}

export function extract(source, text) {
  if (!['speaker', 'parallel', 'listening', 'dialogue', 'reading'].includes(source.format))
    throw new Error('Formato desconocido.');
  const rows = [];
  for (const [index, page] of text.split('\f').entries()) {
    const n = index + 1;
    if (source.pages && (n < source.pages[0] || n > source.pages[1])) continue;
    const lines = page.split(/\r?\n/);
    const turns = source.format === 'speaker' ? speakerPage(lines)
      : source.format === 'parallel' ? spanishPage(lines)
      : source.format === 'listening' ? hskPage(lines)
      : textbookPage(lines, source.format === 'dialogue');
    for (const row of turns) {
      if (!/^[\p{Script=Han}，。！？、”“「」；：‘’\d…]+$/u.test(row.zh)) continue;
      const kind = row.speaker === '问' ? 'pregunta de comprensión'
        : source.format === 'listening' ? 'audición' : row.speaker ? 'diálogo' : 'lectura';
      rows.push({ id: source.id + ':' + n + ':' + (rows.length + 1), source: source.id, page: n, kind, ...row });
    }
  }
  return rows;
}

export function verify(bytes, source) {
  if (bytes.subarray(0, 5).toString() !== '%PDF-') throw new Error('El servidor no entregó un PDF.');
  if (createHash('sha256').update(bytes).digest('hex') !== source.sha256)
    throw new Error('Ha cambiado la edición. Comprueba los créditos, las páginas y el formato antes de actualizar la huella.');
}

function collect() {
  const offline = process.argv.includes('--offline');
  const cache = join(work, 'pdf');
  mkdirSync(cache, { recursive: true });
  const result = [], failures = [];
  for (const source of sources()) {
    try {
      if (!Object.hasOwn(books, source.book) || !/^[a-z0-9-]+$/.test(source.id) || !source.url.startsWith('https://'))
        throw new Error('Comprueba la procedencia, el identificador y el enlace del PDF.');
      const path = join(cache, source.id + '.pdf');
      const cached = existsSync(path);
      if (offline && !cached) throw new Error('Falta el PDF local.');
      const bytes = cached ? readFileSync(path) : execFileSync('curl', [
        '--proto', '=https', '--proto-redir', '=https', '-fsSL', '--max-time', '60', '--retry', '2',
        '--max-filesize', '20000000', source.url,
      ], { maxBuffer: 20_000_000 });
      verify(bytes, source);
      if (!cached) writeFileSync(path, bytes);
      const text = execFileSync('pdftotext', ['-layout', '-enc', 'UTF-8', path, '-'], { encoding: 'utf8', maxBuffer: 8_000_000 });
      const entries = extract(source, text);
      if (!entries.length) throw new Error('Sin texto utilizable. Revisa el formato o si es un escaneo.');
      result.push(...entries);
      console.log(source.id, entries.length);
    } catch (error) {
      failures.push({ id: source.id, error: error.message });
      console.error(source.id, error.message);
    }
  }
  writeFileSync(join(work, 'collection.json'), JSON.stringify({ sources: sources(), failures, rows: result }, null, 2) + '\n');
  console.log(result.length, 'pasajes candidatos.', failures.length, 'fuentes con incidencias.');
  if (failures.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) collect();
