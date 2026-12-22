import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { mediaAction, mediaSchema, seedMedia } from './beta-media.mjs';

const web = fileURLToPath(new URL('../apps/web/public/', import.meta.url));

test('the private media query covers the six packs and resolves shared clips without a network', t => {
  const temp = mkdtempSync(join(tmpdir(), 'jy09-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const dbPath = join(temp, 'database.sqlite');
  seedMedia(dbPath, web);
  const db = new DatabaseSync(dbPath);
  t.after(() => db.close());
  db.exec(mediaSchema);
  const query = db.prepare(mediaAction.statement);
  const read = paths => query.all(JSON.stringify(paths));
  assert.deepEqual(read(['audio/c/absent.mp3']), []);
  assert.equal(read(['strokes/鑫.json', 'strokes/你.json', 'audio/c/ni3.mp3']).length, 3);
  const clips = new Map(db.prepare("SELECT * FROM study_media WHERE path LIKE 'audio/%'").all()
    .map(row => [row.path, Buffer.from(row.payload, 'base64')]));
  assert.equal(read([...clips.keys()].slice(0, 25)).length, 24);
  for (let level = 1; level <= 6; level++) {
    const dir = level === 1 ? web : join(web, 'packs', 'hsk' + level);
    for (const voice of ['c', 'f', 'm']) {
      const prefix = 'audio/' + voice + '/';
      for (const file of readdirSync(join(dir, prefix)).filter(name => name.endsWith('.mp3'))) {
        const path = prefix + file;
        assert.ok(clips.get(path)?.equals(readFileSync(join(dir, path))), 'HSK ' + level + ' ' + path);
      }
    }
    for (const file of readdirSync(join(dir, 'strokes')).filter(name => name.endsWith('.json'))) {
      const path = 'strokes/' + file;
      const [row] = read([path]);
      assert.ok(row, path);
      const data = JSON.parse(row.payload);
      const source = JSON.parse(readFileSync(join(dir, path)));
      assert.ok(data.strokes.length > 0 && data.strokes.length === data.medians.length, path);
      assert.deepEqual(data.strokes, source.strokes, path);
      assert.deepEqual(data.medians, source.medians, path);
    }
  }
});
