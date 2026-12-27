import { readSeed, readSeedVersion } from '../seed-catalog.mjs';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { validateSnapshot } from '@jiayou/content';
import { planDraft } from '../content-publish.mjs';
import { audit } from './audit.mjs';
import { pendingFlags, review } from './review.mjs';

const root = join(import.meta.dirname, '../..');
const dir = join(root, '.cache/lexico');
const json = async (path) => JSON.parse(await readFile(path, 'utf8'));
const digest = (data) => createHash('sha256').update(data).digest('hex');
const write = (file, data) => writeFile(join(dir, file), JSON.stringify(data, null, 2) + '\n');
const table = (file, rows) =>
  writeFile(
    join(dir, file),
    rows
      .map((row) => row.map((field) => String(field ?? '').replace(/[\r\n\t]/g, ' ')).join('\t'))
      .join('\n') + '\n'
  );

async function load(file, url, sha256, alternative) {
  const path = join(dir, file);
  const copy = existsSync(path) ? path : alternative;
  let data;
  if (copy && existsSync(copy)) data = await readFile(copy);
  else {
    const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
    if (!response.ok) throw Error(url + ' HTTP ' + response.status);
    data = Buffer.from(await response.arrayBuffer());
  }
  const hash = digest(data);
  if (sha256 && hash !== sha256)
    throw Error('Ha cambiado la fuente ' + file + '. Revisa su versión.');
  return { data, info: { url, sha256: hash } };
}

async function run() {
  const [mode = 'auditar', file, ...extra] = process.argv.slice(2);
  if (
    extra.length ||
    !((mode === 'auditar' && !file) || (['comprobar', 'borrador'].includes(mode) && file))
  ) {
    throw Error('Uso: npm run lexico -- auditar | comprobar lote.json | borrador lote.json');
  }
  const snapshot = readSeed();
  const baseRevision = readSeedVersion().revision;
  validateSnapshot(structuredClone(snapshot));
  await mkdir(dir, { recursive: true });
  const { url } = (await json(join(root, 'scripts/textbooks/advanced.json')))['cedict.gz'];
  const cc = await load(
    'cedict.gz',
    url,
    null,
    join(root, '.scratchpad/textbooks/advanced/cedict.gz')
  );
  const mmh = await load(
    'dictionary.txt',
    'https://raw.githubusercontent.com/skishore/makemeahanzi/bddc96d41bef78427ed0e034e9f7e31d71fd1b92/dictionary.txt',
    '744bb05d5b0742e9ee35c37791f94d56a173349b3367569e7ca11e510364d203'
  );
  const sources = { cedict: cc.info, makemeahanzi: mmh.info };
  const report = audit(snapshot, gunzipSync(cc.data).toString(), mmh.data.toString());
  if (!report.words.some((w) => w.entries.length))
    throw Error('CC-CEDICT no contiene entradas reconocibles.');
  for (const [file, ref] of [
    ['cedict.gz', cc],
    ['dictionary.txt', mmh],
  ]) {
    if (!existsSync(join(dir, file))) await writeFile(join(dir, file), ref.data, { flag: 'wx' });
  }
  if (mode !== 'auditar') {
    const batch = await json(file);
    const { draft, components, changes } = review(
      { snapshot, revision: baseRevision }, report, batch, mode === 'comprobar'
    );
    const { files } = await planDraft(draft);
    console.log(
      `${changes.length} cambios, ${components.length} desgloses. El editor modificaría ${files.length} archivos.`
    );
    if (mode === 'comprobar') return;
    const folder =
      'lote-' + digest(JSON.stringify({ baseRevision, changes, sources })).slice(0, 16);
    await mkdir(join(dir, folder), { recursive: true });
    await write(join(folder, 'revision.json'), { baseRevision, sources, changes, components });
    if (files.length) await write(join(folder, 'borrador.json'), draft);
    console.log(join(dir, folder));
    return;
  }
  const { words, breakdowns, families, missing } = report;
  const flags = words.filter((w) => w.flags.some((f) => f !== 'variante documentada'));
  const pending = pendingFlags(
    snapshot,
    flags,
    await readFile(join(import.meta.dirname, 'decisiones.tsv'), 'utf8')
  );
  const links = words.flatMap((w) => w.links.map((link) => ({ w, link })));
  const summary = {
    palabras: words.length,
    avisos: flags.length,
    fichasParaRevisar: pending.length,
    caracteres: breakdowns.length,
    componentesPropuestos: breakdowns.filter((r) => r.phonetic).length,
    pistasEnCastellano: breakdowns.filter((r) => r.hintEs).length,
    familiasPropuestas: families.length,
    clasificadoresPropuestos: links.filter((r) => !r.link.reason).length,
    caracteresSinFichaHSK: missing.length,
  };
  await write('informe.json', { baseRevision, sources, summary, ...report });
  const wordTable = (rows) => [
    [
      'Palabra',
      'Pinyin',
      'HSK',
      'Motivo',
      'Jiayou',
      'Carácter',
      'CC-CEDICT',
      'ID',
      'Decisión',
      'Razón',
      'Huella',
    ],
    ...rows.map((w) => [
      w.simplified,
      w.pinyin,
      w.level,
      w.flags.join(' · '),
      w.senses.map((s) => s.text + (s.note ? ' · ' + s.note : '')).join(' / '),
      w.character && w.character.pinyin + ' ' + w.character.gloss,
      w.entries.map((e) => e.traditional + ' ' + e.pinyin + ' ' + e.meaning).join(' · '),
      w.id,
      w.decision,
      w.reason,
      w.evidenceKey,
    ]),
  ];
  await table('avisos.tsv', wordTable(flags));
  await table('pendientes.tsv', wordTable(pending));
  await table('palabras.tsv', wordTable(words));
  await table('componentes.tsv', [
    [
      'Carácter',
      'Pinyin',
      'Significado',
      'HSK',
      'Desglose',
      'Parte semántica',
      'Pista propuesta',
      'Pista en inglés',
      'Parte fonética',
      'Misma sílaba sin tono',
      'Estado',
      'Línea de Make Me a Hanzi',
    ],
    ...breakdowns.map((r) => [
      r.character,
      r.pinyin,
      r.gloss,
      r.level,
      r.ids,
      r.semantic,
      r.hintEs,
      r.hint,
      r.phonetic,
      r.sameSyllable == null ? '' : r.sameSyllable ? 'sí' : 'no',
      r.status,
      r.line,
    ]),
  ]);
  const index = new Map(breakdowns.map((r) => [r.character, r]));
  await table('familias.tsv', [
    ['Componente fonético propuesto', 'Caracteres y lecturas'],
    ...families.map((f) => [
      f.phonetic,
      f.members.map((c) => c + ' ' + index.get(c).pinyin).join(' · '),
    ]),
  ]);
  await table('clasificadores.tsv', [
    [
      'Palabra',
      'Pinyin',
      'Clasificador',
      'Lectura',
      'Estado',
      'ID origen',
      'ID destino',
      'Línea de CC-CEDICT',
    ],
    ...links.map(({ w, link }) => [
      w.simplified,
      w.pinyin,
      link.name,
      link.pinyin,
      link.reason ?? 'propuesta',
      w.id,
      link.relation?.id,
      link.line,
    ]),
  ]);
  console.log(summary, dir);
}

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
