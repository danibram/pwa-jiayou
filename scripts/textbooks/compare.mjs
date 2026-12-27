import { readSeed } from '../seed-catalog.mjs';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { books, read, work } from './collect.mjs';

export const patterns = [
  ['…吗', /吗？/, 'Pregunta cerrada. Comprueba los signos de interrogación en español.'],
  ['…呢', /呢？/, 'Busca el antecedente antes de traducir una pregunta elíptica.'],
  ['V 不 V', /(想|能|是|要|会|去|买|看|吃|喝|好|高|来|远|对|可以)不\1/, 'En español suele bastar una pregunta de sí o no.'],
  ['多少 + precio', /多少(?:钱|块|元)/, 'Distingue el precio de la cantidad.'],
  ['几 + clasificador', /几[个杯张口本只次位件岁家]/, 'Comprueba qué se cuenta.'],
  ['几点', /几点/, 'Distingue la hora de un evento de la hora actual.'],
  ['什么时候', /什么时候/, 'Se pregunta cuándo sucede algo.'],
  ['在哪儿 / 在哪里', /在哪[儿里]/, 'Se pregunta por la ubicación.'],
  ['怎么 + verbo', /怎么[去来走写说读做用坐卖]/, 'Pregunta por la manera de hacer algo.'],
  ['怎么样', /怎么样/, 'El contexto distingue una propuesta de una valoración.'],
  ['太…了', /太[^。！？；，]{1,8}了/, 'Distingue exceso de entusiasmo.'],
  ['请 + verbo', /请(?:问|坐|进|看|说|听|给|帮|把|再|等|喝|吃|来|写|用)/, 'Mantén un trato coherente de tú o de usted.'],
  ['是…的', /(?<![不还但就])是[^。！？；，]{1,16}的[。？！]/, 'Revisa si se destaca un detalle de una acción pasada. También puede ser posesión.'],
  ['…的时候', /的时候/, 'Expresa cuándo ocurre otra acción.'],
  ['…吧', /吧[。！？]/, 'Distingue una sugerencia de una suposición.'],
  ['…过', /[去来吃喝听看住买见读学做坐玩到说]过/, 'Puede indicar experiencia previa. Comprueba si es un verbo de movimiento.'],
  ['还没…', /还没/, 'Conserva el matiz de todavía o aún.'],
  ['已经…了', /已经[^。！？；]{1,18}了/, 'Comprueba si ya expresa el cambio de estado.'],
  ['快…了', /(?:快要|就要|快)[^。！？；，]{1,10}了/, 'Ante un acontecimiento inminente, prueba estar a punto de.'],
  ['在 + acción', /(?:正在|在)[听看做写读等吃喝买学打找工作说]/, 'Distingue una acción en curso de un lugar.'],
  ['每…都', /每[^。！？；]{1,9}都/, 'Expresa habitualidad o distribución.'],
  ['比 + término', /(?<![对好相])比(?!赛|较|如|例|方)[^。！？；，]{2,12}/, 'Conserva el orden de los dos términos de la comparación.'],
  ['离 + distancia', /离[^。！？；，]{1,10}(?:远|近|公里|分钟|还有)/, 'Distingue distancia y tiempo restante.'],
  ['从…到', /从[^。！？；，]{1,10}到/, 'Conserva los dos extremos del recorrido o intervalo.'],
  ['因为…所以', /因为[^。！？；]{1,26}所以/, 'Suele bastar un solo conector causal en español.'],
  ['虽然…但', /虽然[^。！？；]{1,26}但/, 'Evita duplicar aunque y pero.'],
  ['V + 得', /[说写跑跳唱做打讲学睡吃喝用考看走来忙玩]得/, 'Traduce el modo o grado de la acción.'],
  ['V + 完', /[做看写读吃听喝买说学考]完/, 'Comprueba si se ha terminado la acción.'],
  ['V + 好', /(?:准备|收拾|[做写买洗想订放穿])好(?!好)/, 'Distingue un resultado listo de una valoración positiva.'],
  ['V + 不 + resultado', /[听看找睡买说吃做记走]不[懂到着见清完下起动]/, 'Expresa imposibilidad de alcanzar un resultado.'],
  ['V 一 V', /([看想试听说读问等吃写找走])一\1/, 'Expresa una acción breve o una petición atenuada.'],
  ['…还是…？', /[^。！？；，]还是[^。！？；]{1,15}？/, 'Comprueba si se ofrecen dos alternativas.'],
  ['或者', /或者/, 'Revisa si la alternativa aparece en una afirmación.'],
  ['一边…一边', /一边[^。！？；]{1,16}一边/, 'Las dos acciones ocurren al mismo tiempo.'],
  ['先…然后', /先[^。！？；]{1,22}然后/, 'Conserva el orden de las acciones.'],
  ['如果…就', /如果[^。！？；]{1,22}就/, 'Relaciona la condición y el resultado.'],
  ['只要…就', /只要[^。！？；]{1,22}就/, 'La primera condición es suficiente.'],
  ['越…越', /越(?!来)[^。！？；，]{1,9}越/, 'Cuanto más cambia una cosa, más cambia la otra.'],
  ['越来越', /越来越/, 'Expresa un cambio gradual.'],
  ['又…又', /又[^。！？；，]{1,8}又/, 'Comprueba las dos cualidades o acciones.'],
  ['把 + objeto', /把(?!手)[^。！？；，]{1,12}[给放拿带送还关开写卖买交找做洗吃用看弄忘说读打]/, 'Busca qué le ocurre al objeto y si se indica el resultado.'],
  ['被 + agente', /被[^。！？；，]{1,12}/, 'Decide entre una pasiva y una activa natural en español.'],
  ['除了…还 / 都', /除了[^。！？；]{1,20}[还都也]/, 'Distingue inclusión de excepción.'],
  ['跟 / 和…一样', /[跟和][^。！？；，]{1,12}一样/, 'Comprueba qué característica comparten los dos términos.'],
  ['一…就', /一(?:到|回|听|看|吃|下[课班车]|上[课班车]|出|说|来|走|进|起床|醒|坐|想|开)[^。！？；]{0,9}就/, 'Busca una reacción inmediata o habitual.'],
  ['有没有', /有没有/, 'Pregunta por la existencia o disponibilidad.'],
  ['好不好 / 好吗', /好(?:不好|吗)？/, 'Después de una propuesta pide conformidad.'],
  ['几月 / 几号', /几[月号]/, 'Distingue la fecha del día de la semana.'],
  ['星期几', /星期几/, 'Se pregunta por el día de la semana.'],
  ['多长时间 / 多久', /多长时间|多久/, 'Distingue duración y momento.'],
  ['多大 / 几岁', /多大|几岁/, 'En contexto de edad, conserva el trato adecuado.'],
  ['不但…而且', /不但[^。！？；]{1,14}而且/, 'Comprueba que se suman dos ideas.'],
  ['都…了，还…', /都[^。！？；，]{1,9}了，[^。！？；，]{0,8}还/, 'Puede expresar sorpresa por el retraso.'],
  ['V + 了 + duración', /[住学做坐等看走用吃去听]了[一二三四五六七八九十两半几\d]+个?(?:年|天|月|分钟|小时)/, 'Con otro 了 al final, comprueba si la acción continúa.'],
  ['让 + persona + V', /让(?:我|你|他|她|孩子|大家)[们]?[^，。！？；]/, 'Distingue pedir, permitir y hacer que ocurra algo.'],
  ['才 + acción', /才[起到回去来知道开始下上发]/, 'Revisa si la acción ocurre más tarde de lo esperado.'],
  ['疑问词 + 都', /(?:什么|哪里|哪儿|谁|怎么)[^。！？；，]{0,6}都/, 'Un interrogativo con 都 puede significar todo, nada o cualquiera.'],
];

export const identify = text => patterns.filter(([, rule]) => rule.test(text)).map(([label]) => label);
const key = text => text.replace(/[^\p{Script=Han}\d]/gu, '');
const pairs = text => new Set([...text].slice(1).map((_, i) => text.slice(i, i + 2)));
const distinct = rows => new Set(rows.map(row => key(row.zh))).size;
const cite = row => row.url + '#page=' + row.page;

export function compare(example, references) {
  const candidates = [];
  for (const ref of references) {
    if (ref.level && ref.level > example.level) continue;
    const exact = example.key === ref.key;
    const shared = example.labels.filter(label => ref.labels.includes(label));
    if (!exact && !shared.length && !(ref.key.includes(example.word) && example.word.length >= 2)) continue;
    const overlap = [...example.pairs].filter(pair => ref.pairs.has(pair)).length;
    if (!exact && (overlap < (shared.length ? 1 : 2) || example.key.length < 3)) continue;
    const similarity = (2 * overlap) / (example.pairs.size + ref.pairs.size);
    candidates.push({ ref, exact, shared, score: (exact ? 10 : 0) + similarity + Math.min(shared.length, 3) * .1 });
  }
  const ranked = candidates.sort((a, b) => b.score - a.score);
  return [ranked.find(({ ref }) => ref.es), ranked.find(({ ref }) => ref.book === 'mit'),
    ranked.find(({ ref }) => ref.level), ranked.find(({ ref }) => ref.book === 'hong')].filter(Boolean);
}

export function csv(rows) {
  const cell = value => {
    const text = String(value ?? '');
    const safe = /^\s*[=+@-]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  return '\uFEFF' + rows.map(row => row.map(cell).join(';')).join('\r\n') + '\r\n';
}

export function exercises(refs) {
  const groups = new Map();
  for (const ref of refs) {
    if (!ref.item || ref.book !== 'hsk') continue;
    const id = [ref.source, ref.page, ref.item].join(':');
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(ref);
  }
  return [...groups.values()].map(group => {
    const first = group[0];
    const lines = group.filter(r => r.speaker !== '问');
    const questions = group.filter(r => r.speaker === '问');
    return [first.level, first.source, first.item, first.page,
      lines.map(r => (r.speaker ? r.speaker + '：' : '') + r.zh).join('\n'),
      questions.map(r => r.zh).join('\n'), [...new Set(group.flatMap(r => r.labels))].join(' · '), cite(first)];
  });
}

function run() {
  const { sources, failures, rows } = read(join(work, 'collection.json'));
  if (!rows.length || failures.length) throw new Error('Resuelve las incidencias de la recogida antes de comparar.');
  const { vocabulary, characters } = readSeed();
  const simplified = new Map(characters.map(c => [c.traditional, c.character]));
  const tag = item => {
    const text = [...item.zh].map(c => simplified.get(c) ?? c).join('');
    return { ...item, key: key(text), pairs: pairs(key(text)), labels: identify(text) };
  };
  const meta = new Map(sources.map(s => [s.id, s]));
  const refs = rows.map(row => tag({ ...meta.get(row.source), ...row }));
  const lessons = vocabulary.filter(w => w.level && w.level <= 3).flatMap(w =>
    w.examples.map(e => tag({ word: w.simplified, level: w.level, zh: e.chinese, es: e.spanish, py: e.pinyin })));
  const write = (name, data) => writeFileSync(join(work, name + '.csv'), csv(data));
  write('fuentes', [['PDF', 'Serie', 'Autoría o institución', 'Revisión documentada', 'Uso', 'HSK explícito', 'Pasajes', 'Enlace', 'SHA-256'], ...sources.map(s =>
    [s.id, ...books[s.book], s.level, refs.filter(r => r.source === s.id).length, s.url, s.sha256])]);
  write('pasajes', [['ID', 'Tipo', 'Página', 'Ejercicio', 'Escena', 'Voz', 'Chino extraído', 'Pinyin extraído', 'Español de la fuente', 'Patrones posibles', 'Enlace'],
    ...refs.map(r => [r.id, r.kind, r.page, r.item, r.scene, r.speaker, r.zh, r.pinyin, r.es, r.labels.join(' · '), cite(r)])]);
  const items = exercises(refs);
  write('ejercicios', [['HSK', 'PDF', 'Número', 'Página', 'Transcripción', 'Pregunta explícita', 'Patrones posibles', 'Enlace'], ...items]);
  const structures = [['Patrón', 'Criterio de revisión', 'Manuales', 'Con español', 'HSK 1 oficial', 'HSK 2 oficial', 'HSK 3 oficial', 'Jiayou 1', 'Jiayou 2', 'Jiayou 3', 'Primera referencia HSK', 'Referencia bilingüe', 'Referencia MIT']];
  for (const [label, , hint] of patterns) {
    const matches = refs.filter(r => r.labels.includes(label));
    const local = lessons.filter(r => r.labels.includes(label));
    const link = condition => matches.some(condition) ? cite(matches.find(condition)) : '';
    structures.push([label, hint, distinct(matches.filter(r => !r.level)), distinct(matches.filter(r => r.es)),
      ...[matches, local].flatMap(list => [1, 2, 3].map(n => distinct(list.filter(r => r.level === n)))),
      link(r => r.level), link(r => r.es), link(r => r.book === 'mit')]);
  }
  write('estructuras', structures);
  const review = [['HSK', 'Ficha', 'Chino de Jiayou', 'Español de Jiayou', 'Coincidencia', 'Patrones compartidos', 'Fuente', 'Pasaje', 'Español de la fuente', 'Página', 'Enlace']];
  const counts = { total: lessons.length, exact: 0, related: 0, none: 0, bilingual: 0 };
  for (const lesson of lessons) {
    const suggestions = compare(lesson, refs);
    if (suggestions.some(s => s.exact)) counts.exact++;
    else if (suggestions.length) counts.related++;
    else counts.none++;
    if (suggestions.some(s => s.ref.es)) counts.bilingual++;
    if (!suggestions.length) review.push([lesson.level, lesson.word, lesson.zh, lesson.es, 'Sin referencia', '', '', '', '', '', '']);
    for (const { ref, exact, shared } of suggestions) {
      review.push([lesson.level, lesson.word, lesson.zh, lesson.es, exact ? 'Mismos caracteres normalizados' : shared.length ? 'Patrón similar' : 'Léxico similar',
        shared.join(' · '), ref.source, ref.zh, ref.es, ref.page, cite(ref)]);
    }
  }
  write('contraste', review);
  console.log({ pdf: sources.length, passages: refs.length, parallel: refs.filter(r => r.es).length,
    exercises: items.length, questions: refs.filter(r => r.kind === 'pregunta de comprensión').length, patterns: patterns.length, ...counts });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run();
