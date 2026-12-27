import { createRequire } from 'node:module';
import { seedPath } from './seed-catalog.mjs';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');

export function readHistory(path = seedPath) {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    const registry = { schemaVersion: 2, words: {}, characters: {} };
    const rows = db.prepare(`SELECT kind,id,status,list,hash FROM published_entries
      JOIN entry_history USING(kind,id) ORDER BY kind,id,position`);
    for (const { kind, id, status, list, hash } of rows.iterate()) {
      const entries = registry[kind];
      if (!Object.hasOwn(entries, id)) entries[id] = { status, list, revisions: [] };
      entries[id].revisions.push(hash);
    }
    return registry;
  } finally {
    db.close();
  }
}

export function storeHistory(path, registry) {
  const db = new DatabaseSync(path);
  try {
    db.exec(`BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS published_entries (
        kind TEXT NOT NULL CHECK(kind IN ('words','characters')), id TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('available','retired')), list TEXT NOT NULL,
        PRIMARY KEY(kind,id)
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS entry_history (
        kind TEXT NOT NULL, id TEXT NOT NULL, position INTEGER NOT NULL, hash TEXT NOT NULL,
        PRIMARY KEY(kind,id,position), FOREIGN KEY(kind,id) REFERENCES published_entries(kind,id)
      ) WITHOUT ROWID;`);
    const entry = db.prepare(`INSERT INTO published_entries VALUES (?,?,?,?)
      ON CONFLICT(kind,id) DO UPDATE SET status=excluded.status, list=excluded.list`);
    const add = db.prepare('INSERT INTO entry_history VALUES (?,?,?,?)');
    const history = db.prepare('SELECT hash FROM entry_history WHERE kind=? AND id=? ORDER BY position');
    for (const kind of ['words', 'characters']) {
      for (const [id, row] of Object.entries(registry[kind])) {
        entry.run(kind, id, row.status, row.list);
        const previous = history.all(kind, id);
        if (previous.some(({ hash }, i) => row.revisions[i] !== hash)) throw Error('Historial incompatible para ' + id);
        for (let i = previous.length; i < row.revisions.length; i++) add.run(kind, id, i, row.revisions[i]);
      }
    }
    db.exec('COMMIT');
  } finally {
    if (db.isTransaction) db.exec('ROLLBACK');
    db.close();
  }
}
