import { markTones } from '@jiayou/chinese';
import { fingerprint } from './verificar.mjs';

const reading = (s) => markTones(s.normalize('NFC')).replace(/ r\b/g, 'r');
const normalize = (s) => s.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
const plain = /^[a-záéíóúüñ]+(?: [a-záéíóúüñ]+){0,4}$/u;
const tokens = (s) => ' ' + normalize(s).replace(/[^\p{L}]+/gu, ' ') + ' ';

function proposal(word, entry) {
  const { senses, id } = word;
  const [first] = senses;
  if (senses.length !== 1 || first.note) return;
  const spanish = normalize(entry.spanish);
  const gloss = normalize(first.text);
  const note = /^([^()]+) \(([^()]+)\)$/.exec(spanish);
  let after, reason;
  if (note && note[1] === gloss && plain.test(note[2]) && note[2].includes(' ')) {
    after = [{ ...first, note: note[2] }];
    reason =
      'La fuente precisa el uso de "' + first.text + '". Comprueba la nota con los ejemplos.';
  } else {
    if (!['sustantivo', 'verbo', 'adjetivo'].includes(first.pos)) return;
    const [head, ...parts] = spanish.split(/\s*[,;]\s*/);
    if (head !== gloss || !plain.test(head)) return;
    const supported = parts.filter(
      (s) =>
        plain.test(s) &&
        s.length >= 3 &&
        !tokens(head).includes(tokens(s)) &&
        !tokens(s).includes(tokens(head)) &&
        word.examples?.some((ex) => tokens(ex.spanish).includes(tokens(s)))
    );
    if (supported.length !== 1) return;
    after = [...senses, { pos: first.pos, text: supported[0] }];
    reason =
      'La alternativa aparece en la fuente y en un ejemplo de la ficha. Comprueba su sentido y categoría.';
  }
  return {
    id,
    field: 'senses',
    before: senses,
    after,
    reason,
    source: entry.source,
    status: 'pendiente',
  };
}

export function compare(words, pages, decisions = []) {
  const dismissed = new Map(
    decisions.filter((row) => row.Inicial === 'descartada').map((row) => [row.ID, row])
  );
  const index = new Map();
  for (const { source, rows } of pages) {
    for (const row of rows) {
      if (!index.has(row.simplified)) index.set(row.simplified, []);
      index.get(row.simplified).push({ ...row, source });
    }
  }
  const changes = [];
  const cards = words
    .filter((w) => !w.retired)
    .map((w) => {
      const entries = index.get(w.simplified) ?? [];
      const exact = entries.filter((row) => reading(row.pinyin) === reading(w.pinyin));
      const [entry] = exact;
      let status;
      if (!entries.length) status = 'sin entrada';
      else if (!exact.length) status = 'otra lectura';
      else if (exact.length > 1) status = 'varias entradas';
      else if (!entry.spanish) status = 'sin traducción';
      else if (w.senses.some((s) => normalize(s.text) === normalize(entry.spanish)))
        status = 'coincide';
      else {
        const change = proposal(w, entry);
        const previous = dismissed.get(w.id);
        if (
          change &&
          previous &&
          previous.Huella === fingerprint(w) &&
          previous.Propuesta === JSON.stringify(change.after)
        ) {
          status = 'descartada';
        } else {
          status = change ? 'propuesta' : 'comparar';
          if (change) changes.push(change);
        }
      }
      const { id, level, simplified, traditional, pinyin, senses, examples } = w;
      return {
        id,
        level,
        simplified,
        traditional,
        pinyin,
        senses,
        examples,
        status,
        exact,
        otherReadings: entries.filter((row) => !exact.includes(row)),
      };
    });
  return { cards, changes };
}

export function table(cards, changes) {
  const suggestions = new Map(changes.map((c) => [c.id, c.after]));
  const uses = (senses) =>
    senses.map((s) => [s.pos, s.text, s.note].filter(Boolean).join(' · ')).join(' / ');
  const columns = [
    'HSK',
    'Palabra',
    'Tradicional',
    'Pinyin',
    'Estado',
    'Jiayou',
    'Propuesta',
    'Chino Simplificado',
    'Otras lecturas',
    'Caracteres según la fuente',
    'Ejemplo',
    'Español',
    'Fuente',
    'ID',
  ];
  const rows = cards.map((w) => {
    const alternative = suggestions.get(w.id)?.[1]?.text;
    const example =
      w.examples?.find((ex) => alternative && tokens(ex.spanish).includes(tokens(alternative))) ??
      w.examples?.[0];
    const refs = w.exact.length ? w.exact : w.otherReadings;
    return [
      w.level ?? 'extra',
      w.simplified,
      w.traditional,
      w.pinyin,
      w.status,
      uses(w.senses),
      uses(suggestions.get(w.id) ?? []),
      w.exact.map((r) => r.spanish).join(' / '),
      w.otherReadings.map((r) => r.pinyin + ' ' + r.spanish).join(' / '),
      w.exact
        .map((r) => r.characters.map((c) => [c.character, c.pinyin, c.gloss].join(' ')).join(' · '))
        .join(' / '),
      example?.chinese,
      example?.spanish,
      refs.map((r) => r.source).join(' '),
      w.id,
    ];
  });
  const cell = (s) =>
    String(s ?? '')
      .replace(/[\r\n\t]/g, ' ')
      .replace(/^(?=[=+@-])/, "'");
  return [columns, ...rows].map((row) => row.map(cell).join('\t')).join('\n') + '\n';
}
