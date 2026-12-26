import { foldPinyin, markTones } from '@jiayou/chinese';

const reading = (text) =>
  markTones(text.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ')).replace(/ r\b/g, 'r');
const key = (word, pinyin) => word + ':' + reading(pinyin);

const hints = new Map(
  Object.entries({
    hand: 'mano',
    water: 'agua',
    mouth: 'boca',
    heart: 'corazón',
    speech: 'habla',
    person: 'persona',
    walk: 'caminar',
    earth: 'tierra',
    thread: 'hilo',
    flesh: 'carne',
    wood: 'madera',
    fire: 'fuego',
    tree: 'árbol',
    woman: 'mujer',
    money: 'dinero',
    sun: 'sol',
    plant: 'planta',
    foot: 'pie',
    grain: 'grano',
    knife: 'cuchillo',
    metal: 'metal',
    eye: 'ojo',
    sickness: 'enfermedad',
    bamboo: 'bambú',
    roof: 'techo',
    dog: 'perro',
    silk: 'seda',
    stone: 'piedra',
    grass: 'hierba',
    strength: 'fuerza',
    place: 'lugar',
    head: 'cabeza',
    horse: 'caballo',
    food: 'comida',
    cart: 'carro',
    ear: 'oreja',
    clothes: 'ropa',
    ice: 'hielo',
    rain: 'lluvia',
    spirit: 'espíritu',
    wine: 'vino',
    mountain: 'montaña',
    mind: 'mente',
    building: 'edificio',
    jade: 'jade',
    bird: 'ave',
    insect: 'insecto',
    step: 'paso',
    hill: 'colina',
    body: 'cuerpo',
    cloth: 'tela',
    wings: 'alas',
    rock: 'roca',
    animal: 'animal',
    ox: 'buey',
    cave: 'cueva',
    bow: 'arco',
    ship: 'barco',
    moon: 'luna',
    door: 'puerta',
    child: 'niño',
    rice: 'arroz',
    leather: 'cuero',
    hair: 'pelo',
    hole: 'agujero',
    wheel: 'rueda',
    wall: 'pared',
  })
);

function group(rows, by) {
  const groups = new Map();
  for (const row of rows) {
    const id = by(row);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(row);
  }
  return groups;
}

export function dictionary(text, wanted) {
  const entries = [];
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    const row = /^(\S+) (\S+) \[([^\]]+)\] \/(.+)\/$/.exec(line);
    if (!row || !wanted.has(row[2])) continue;
    const [, traditional, simplified, pinyin, meaning] = row;
    entries.push({ line: index + 1, simplified, traditional, pinyin: reading(pinyin), meaning });
  }
  return group(entries, (entry) => entry.simplified);
}

function classifiers(entries) {
  const results = new Map();
  for (const { meaning, line } of entries) {
    for (const block of meaning.matchAll(/CL:\s*((?:[\p{Script=Han}|]+\[[^\]]+\](?:,\s*)?)+)/gu)) {
      for (const part of block[1].matchAll(/([\p{Script=Han}|]+)\[([^\]]+)\]/gu)) {
        const name = part[1].split('|').at(-1);
        results.set(key(name, part[2]), { name, pinyin: reading(part[2]), line });
      }
    }
  }
  return [...results.values()];
}

const glosses = (text) =>
  text
    .toLowerCase()
    .split(/[;,]/)
    .map((s) => s.trim())
    .filter(Boolean);
const hasPos = (word, pos) => word.senses.some((sense) => sense.pos === pos);

function wordAudit(word, character, entries, targets) {
  const pronunciation = reading(word.pinyin);
  const exact = entries.filter((row) => row.pinyin === pronunciation);
  const alternate = entries.some(
    (row) =>
      row.traditional === word.traditional &&
      [...row.meaning.matchAll(/also pr\. \[([^\]]+)\]/g)].some(
        (m) => reading(m[1].replace(/([1-5])(?=[a-z])/gi, '$1 ')) === pronunciation
      )
  );
  const matches = exact.filter((row) => row.traditional === word.traditional);
  const flags = [];
  if (!entries.length) flags.push('sin entrada');
  else if (!exact.length && alternate) flags.push('variante documentada');
  else if (!exact.length) flags.push('revisar lectura');
  else if (!matches.length) flags.push('revisar tradicional');

  if (character && reading(character.pinyin) !== reading(word.pinyin)) {
    const meanings = glosses(character.gloss ?? character.definition);
    if (
      word.senses.some(
        ({ text, note }) =>
          !note?.toLowerCase().includes(reading(character.pinyin)) &&
          glosses(text).some((part) => meanings.includes(part))
      )
    )
      flags.push('misma glosa con otra lectura sin indicar');
  }
  if (word.senses.some(({ text }) => /\bclasif\./i.test(text))) flags.push('abreviatura');
  if (
    matches.some(({ meaning }) => /\bclassifier for\b/i.test(meaning)) &&
    !hasPos(word, 'clasificador')
  ) {
    flags.push('posible uso como clasificador');
  }

  const links = [];
  if (hasPos(word, 'sustantivo')) {
    for (const cl of classifiers(matches)) {
      const candidates = targets.get(key(cl.name, cl.pinyin)) ?? [];
      const target = candidates.length === 1 ? candidates[0] : undefined;
      if (target && word.relations?.some((r) => r.kind === 'classifier' && r.id === target.id))
        continue;
      const reason = !candidates.length
        ? 'sin ficha con esa lectura'
        : !target
          ? 'varias fichas'
          : !hasPos(target, 'clasificador')
            ? 'falta la acepción de clasificador'
            : target.id === word.id
              ? 'misma ficha'
              : null;
      links.push({
        ...cl,
        reason,
        targetId: target?.id,
        ...(!reason && { relation: { kind: 'classifier', id: target.id } }),
      });
    }
  }
  const { id, simplified, traditional, pinyin, level, senses: current } = word;
  return {
    id,
    simplified,
    traditional,
    pinyin,
    level,
    senses: current,
    flags,
    links,
    character: character && { pinyin: character.pinyin, gloss: character.gloss },
    entries,
  };
}

function structure(entry) {
  if (!entry || entry.decomposition.includes('？')) return { status: 'sin desglose completo' };
  const ids = entry.decomposition;
  const e = entry.etymology;
  if (e?.type !== 'pictophonetic') return { ids, status: 'solo forma' };
  const { semantic, phonetic } = e;
  const parts = [...ids].slice(1);
  if (
    !/^[⿰⿱⿴-⿻]\p{Script=Han}\p{Script=Han}$/u.test(ids) ||
    !parts.includes(semantic) ||
    !parts.includes(phonetic) ||
    semantic === phonetic
  ) {
    return { ids, status: 'revisar componentes' };
  }
  return { ids, semantic, phonetic, hint: e.hint, hintEs: hints.get(e.hint), status: 'propuesta' };
}

export function audit(snapshot, cedict, hanzi) {
  const active = snapshot.vocabulary.filter((w) => !w.retired);
  const characters = new Map(snapshot.characters.map((c) => [c.character, c]));
  const targets = group(active, (w) => key(w.simplified, w.pinyin));
  const byChar = group(
    active.flatMap((w) => [...new Set(w.characters)].map((char) => ({ char, id: w.id }))),
    (r) => r.char
  );
  const refs = dictionary(cedict, new Set(active.map((w) => w.simplified)));
  const words = active.map((w) =>
    wordAudit(w, characters.get(w.simplified), refs.get(w.simplified) ?? [], targets)
  );
  const glyphs = new Map(
    hanzi
      .trim()
      .split(/\r?\n/)
      .map((line, i) => {
        const entry = JSON.parse(line);
        return [entry.character, { ...entry, line: i + 1 }];
      })
  );
  const breakdowns = snapshot.characters.map(({ character, pinyin, gloss, hsk_level }) => {
    const entry = glyphs.get(character);
    const parts = structure(entry);
    const base = glyphs.get(parts.phonetic)?.pinyin ?? [];
    return {
      character,
      pinyin,
      gloss,
      level: hsk_level,
      line: entry?.line,
      ...parts,
      ...(parts.phonetic && {
        base,
        sameSyllable: base.length ? base.some((s) => foldPinyin(s) === foldPinyin(pinyin)) : null,
      }),
      words: (byChar.get(character) ?? []).map((r) => r.id),
    };
  });
  const families = [
    ...group(
      breakdowns.filter((r) => r.phonetic),
      (r) => r.phonetic
    ),
  ]
    .filter(([, rows]) => rows.length > 1)
    .map(([phonetic, rows]) => ({ phonetic, members: rows.map((r) => r.character) }));
  const missing = [...byChar.keys()].filter((char) => !characters.has(char));
  return { words, breakdowns, families, missing };
}
