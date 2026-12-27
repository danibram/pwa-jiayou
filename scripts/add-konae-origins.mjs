import { deepStrictEqual } from 'node:assert';
import { randomUUID } from 'node:crypto';
import { mkdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import {
  characterKey, characterLists, dictionaryCounts, dictionaryParts, parseCharacterIndex, parseCharacterLevel,
  parseDictionaryRelease, validateSnapshot,
} from '@jiayou/content';
import { readSeed } from './seed-catalog.mjs';

export async function addOrigins(project) {
  const path = realpathSync(join(project, 'data/database.sqlite'));
  const db = new DatabaseSync(path);
  try {
    const current = db.prepare('SELECT * FROM dictionary_releases ORDER BY version DESC LIMIT 1');
    const base = parseDictionaryRelease(current.get());
    if (base.manifest.charIndex?.cards) return { added: 0, version: base.version };
    if (!base.manifest.charIndex) throw new Error('Ejecuta primero npm run migrate:konae-characters.');
    const read = db.prepare('SELECT position, payload FROM dictionary_parts WHERE revision = ? AND list = ? ORDER BY position');
    const rows = (revision, manifest, list) => {
      const parts = read.all(revision, list);
      const entries = parts.flatMap(part => JSON.parse(part.payload));
      if (parts.some((part, i) => part.position !== i) || parts.length !== dictionaryCounts(manifest, list).parts
        || entries.length !== dictionaryCounts(manifest, list).count) throw new Error('Lista incompleta ' + list);
      return entries;
    };
    const previous = list => rows(base.revision, base.manifest, list);
    const index = parseCharacterIndex(previous('charIndex'));
    const levels = characterLists.flatMap((list, i) => parseCharacterLevel(previous(list), i + 1));
    const byChar = new Map(levels.map(row => [row.character, row]));
    if (levels.length !== index.length || byChar.size !== index.length) throw new Error('Las fichas no coinciden con el índice.');
    const original = index.map(row => byChar.get(row.character));
    deepStrictEqual(original.map(characterKey), index.map(characterKey));
    const origins = new Map(readSeed().characters.map(row => [row.character, row.origin]));
    const characters = original.map(row => {
      const origin = origins.get(row.character);
      return origin && !row.origin ? { ...row, origin } : row;
    });
    const added = characters.filter((row, i) => row !== original[i]).length;
    if (!added) return { added, version: base.version };
    const snapshot = { schemaVersion: 1, characters, topics: [], vocabulary: [] };
    validateSnapshot(snapshot);
    const next = dictionaryParts(snapshot);
    const manifest = { ...base.manifest };
    for (const list of characterLists) manifest[list] = next.manifest[list];
    const lists = Object.keys(manifest);
    if (manifest.charIndex.common) lists.push('characters');
    for (const list of lists) if (!characterLists.includes(list)) previous(list);

    const folder = join(project, '.konae/backups');
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    const copy = join(folder, 'before-character-origins-' + Date.now() + '.sqlite');
    await backup(db, copy);
    db.exec('BEGIN IMMEDIATE');
    if (current.get().revision !== base.revision) throw new Error('La publicación ha cambiado. Vuelve a ejecutar el comando.');
    const revision = randomUUID();
    const version = base.version + 1;
    const insert = db.prepare('INSERT INTO dictionary_parts (revision, list, position, payload) VALUES (?, ?, ?, ?)');
    const duplicate = db.prepare(`INSERT INTO dictionary_parts (revision, list, position, payload)
      SELECT ?, list, position, payload FROM dictionary_parts WHERE revision = ? AND list = ?`);
    for (const list of lists) {
      if (characterLists.includes(list)) {
        for (const part of next.parts.filter(part => part.list === list)) insert.run(revision, list, part.position, part.payload);
        deepStrictEqual(rows(revision, manifest, list), characters.filter(row => 'char' + row.hsk_level === list));
      } else {
        duplicate.run(revision, base.revision, list);
        deepStrictEqual(rows(revision, manifest, list), previous(list));
      }
    }
    const notes = 'Añadimos notas sobre el origen de los caracteres y comparaciones de grafías históricas.';
    db.prepare("INSERT INTO dictionary_releases (revision, version, date, notes, manifest) VALUES (?, ?, date('now'), ?, ?)")
      .run(revision, version, notes, JSON.stringify(manifest));
    parseDictionaryRelease(current.get());
    db.exec('COMMIT');
    return { added, version, copy };
  } finally {
    if (db.isTransaction) db.exec('ROLLBACK');
    db.close();
  }
}

if (import.meta.main) {
  const result = await addOrigins(fileURLToPath(new URL('../konae', import.meta.url)));
  console.log(`Diccionario local v${result.version}. Notas añadidas: ${result.added}.`);
  if (result.copy) console.log('Copia previa: ' + result.copy);
}
