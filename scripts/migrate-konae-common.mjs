import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { parseCharacterIndex, parseCommonCharacters, parseDictionaryRelease, publicationParts } from '@jiayou/content';

export function commonEntries() {
  const file = new URL('../apps/web/src/data/commonCharacters.json', import.meta.url);
  const rows = JSON.parse(readFileSync(file, 'utf8'));
  return parseCommonCharacters(rows.map(row => ({ ...row, frequency_rank: row.frequency_rank ?? 0 })));
}

export async function planCommon(db) {
  const base = parseDictionaryRelease(db.prepare('SELECT * FROM dictionary_releases ORDER BY version DESC LIMIT 1').get());
  if (!base.manifest.charIndex) throw new Error('Primero separa las fichas HSK por nivel.');
  if (base.manifest.charIndex.common) return { base, added: 0 };
  const existing = db.prepare('SELECT list, position, payload FROM dictionary_parts WHERE revision = ? ORDER BY list, position').all(base.revision);
  for (const [list, counts] of Object.entries(base.manifest)) {
    const parts = existing.filter(part => part.list === list);
    if (parts.length !== counts.parts || parts.some((part, i) => part.position !== i)
      || parts.reduce((n, part) => n + JSON.parse(part.payload).length, 0) !== counts.count) throw new Error('Datos incompletos en ' + list);
  }
  const index = parseCharacterIndex(existing.filter(p => p.list === 'charIndex').flatMap(p => JSON.parse(p.payload)));
  const hsk = new Set(index.map(c => c.character));
  const characters = commonEntries().filter(c => !hsk.has(c.character));
  const next = await publicationParts({ schemaVersion: 1, characters, topics: [], vocabulary: [] });
  const manifest = structuredClone(base.manifest);
  manifest.charIndex.common = next.manifest.charIndex.common;
  return { base, revision: randomUUID(), manifest, added: characters.length, existing,
    notes: 'Añadimos al editor las fichas de los caracteres sin nivel HSK.',
    parts: next.parts.filter(p => p.list === 'characters') };
}

export async function migrateCommon(project) {
  const db = new DatabaseSync(realpathSync(join(project, 'data/database.sqlite')));
  try {
    const plan = await planCommon(db);
    if (!plan.added) return { added: 0, version: plan.base.version };
    const dir = join(project, '.konae/backups');
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const copy = join(dir, 'before-common-' + Date.now() + '.sqlite');
    await backup(db, copy);
    db.exec('BEGIN IMMEDIATE');
    const { revision, base, manifest, notes, added } = plan;
    if (db.prepare('SELECT revision FROM dictionary_releases ORDER BY version DESC LIMIT 1').get().revision !== base.revision) {
      throw new Error('El diccionario ha cambiado. Repite la migración.');
    }
    const insert = db.prepare('INSERT INTO dictionary_parts (revision,list,position,payload) VALUES (?,?,?,?)');
    for (const row of [...plan.existing, ...plan.parts]) insert.run(revision, row.list, row.position, row.payload);
    db.prepare("INSERT INTO dictionary_releases (revision,version,date,notes,manifest) VALUES (?,?,date('now'),?,?)")
      .run(revision, base.version + 1, notes, JSON.stringify(manifest));
    db.exec('COMMIT');
    return { added, copy, version: base.version + 1 };
  } finally {
    if (db.isTransaction) db.exec('ROLLBACK');
    db.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(await migrateCommon(process.argv[2] ?? 'konae'));
