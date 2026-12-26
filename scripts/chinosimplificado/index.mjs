import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { snapshotRevision } from '../content-publish.mjs';
import { compare, table } from './comparar.mjs';
import { readLedger } from './verificar.mjs';
import { levelPages } from './extraer.mjs';

async function main() {
  const {
    values: { nivel, local, actualizar, help },
  } = parseArgs({
    options: {
      nivel: { type: 'string' },
      local: { type: 'boolean' },
      actualizar: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const usage = 'npm run chinosimplificado -- [--nivel 1..6] [--local | --actualizar]';
  if (help) return console.log(usage);
  if ((nivel !== undefined && !/^[1-6]$/.test(nivel)) || (local && actualizar)) throw Error(usage);
  process.umask(0o077);
  const root = join(import.meta.dirname, '../..');
  const dir = join(root, '.cache/chinosimplificado');
  const output = nivel ? join(dir, 'nivel-' + nivel) : dir;
  await mkdir(output, { recursive: true });
  const levels = nivel ? [Number(nivel)] : [1, 2, 3, 4, 5, 6];
  const pages = [];
  for (const level of levels) {
    pages.push(
      ...(await levelPages(dir, level, local ? 'local' : actualizar ? 'actualizar' : 'cache'))
    );
  }
  const base = JSON.parse(await readFile(join(root, 'content/snapshot.json'), 'utf8'));
  const baseRevision = snapshotRevision(base);
  const { cards, changes } = compare(
    nivel ? base.vocabulary.filter((w) => levels.includes(w.level)) : base.vocabulary,
    pages,
    readLedger(await readFile(join(root, 'docs/data/revision-significados-v20.tsv'), 'utf8'))
  );
  const counts = Object.fromEntries(
    Object.entries(Object.groupBy(cards, (w) => w.status)).map(([status, rows]) => [
      status,
      rows.length,
    ])
  );
  const summary = {
    paginas: pages.length,
    entradas: pages.flatMap((p) => p.rows).length,
    fichas: cards.length,
    ...counts,
  };
  const save = (name, data) => writeFile(join(output, name), JSON.stringify(data, null, 2) + '\n');
  await save('informe.json', { baseRevision, summary, cards });
  await save('propuestas.json', { baseRevision, changes });
  await writeFile(join(output, 'comparacion.tsv'), table(cards, changes));
  console.log(summary, output);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
