import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

export const mediaSchema = 'CREATE TABLE IF NOT EXISTS study_media (path TEXT PRIMARY KEY NOT NULL, payload TEXT NOT NULL);';

export const mediaAction = {
  kind: 'query',
  access: 'authenticated',
  statement: 'SELECT path, payload FROM study_media WHERE path IN (SELECT value FROM json_each(?1)) LIMIT 24',
  bindings: [{ source: 'input', key: 'paths', type: 'string', maxLength: 2048 }],
};

export function seedMedia(database, web) {
  const db = new DatabaseSync(database);
  try {
    db.exec('BEGIN IMMEDIATE');
    db.exec(mediaSchema);
    const insert = db.prepare('INSERT INTO study_media VALUES (?, ?)');
    for (const voice of ['c', 'f', 'm']) {
      const dir = join(web, 'audio', voice);
      for (const file of readdirSync(dir).filter(name => name.endsWith('.mp3'))) {
        insert.run(`audio/${voice}/${file}`, readFileSync(join(dir, file), 'base64'));
      }
    }
    const strokes = dirname(createRequire(import.meta.url).resolve('hanzi-writer-data/package.json'));
    for (const file of readdirSync(strokes).filter(name => name.endsWith('.json') && name !== 'package.json')) {
      insert.run('strokes/' + file, readFileSync(join(strokes, file), 'utf8'));
    }
    db.exec('COMMIT');
  } finally {
    db.close();
  }
}
