import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { markTones, syllableKey } from '@jiayou/chinese';

const web = fileURLToPath(new URL('../apps/web', import.meta.url));
const strokes = dirname(createRequire(import.meta.url).resolve('hanzi-writer-data/package.json'));

export const mediaSchema = `CREATE TABLE IF NOT EXISTS media (
  path TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('audio', 'strokes', 'form')),
  asset_key TEXT NOT NULL,
  voice TEXT NOT NULL CHECK (
    (kind = 'audio' AND voice IN ('f','m','c','h')) OR (kind <> 'audio' AND voice = '')
  ),
  UNIQUE (kind, asset_key, voice)
);

CREATE TABLE IF NOT EXISTS syllables (
  pinyin TEXT PRIMARY KEY NOT NULL,
  syllable_key TEXT NOT NULL
);`;

function audioKeys(voice) {
  if (voice === 'h') return JSON.parse(readFileSync(join(web, 'src/data/syllable-clips-handian.json'), 'utf8'));
  return readdirSync(join(web, 'public/audio', voice)).filter(file => file.endsWith('.mp3')).map(file => file.slice(0, -4));
}

export function installMedia(db) {
  db.exec('SAVEPOINT install_media');
  try {
    db.exec(mediaSchema);
    const add = db.prepare('INSERT INTO media (path,kind,asset_key,voice) VALUES (?,?,?,?) ON CONFLICT(path) DO NOTHING');
    for (const file of readdirSync(strokes)) {
      if (/^\p{Script=Han}\.json$/u.test(file)) add.run('strokes/' + file, 'strokes', file.slice(0, -5), '');
    }
    for (const file of readdirSync(join(web, 'src/components/origin/forms'))) {
      if (file.endsWith('.svg')) add.run('forms/' + file, 'form', file.slice(0, -4), '');
    }
    const bases = new Set();
    for (const voice of ['f', 'm', 'c', 'h']) {
      const keys = audioKeys(voice);
      if (!keys.length) throw Error('Falta la voz ' + voice);
      for (const key of keys) {
        if (!/^[a-z]+[2-5]?$/.test(key)) throw Error('Clave de audio inválida: ' + key);
        add.run(`audio/${voice}/${key}.mp3`, 'audio', key, voice);
        bases.add(key.replace(/[2-5]$/, ''));
      }
    }
    const insert = db.prepare('INSERT INTO syllables (pinyin,syllable_key) VALUES (?,?) ON CONFLICT(pinyin) DO NOTHING');
    for (const base of bases) {
      for (const tone of [1, 2, 3, 4, 5]) {
        const pinyin = markTones(base + tone);
        const key = syllableKey(pinyin);
        insert.run(pinyin, key);
        // SQLite's lower() preserves uppercase vowels with tone marks.
        const title = pinyin[0].toUpperCase() + pinyin.slice(1);
        if (title[0] !== pinyin[0] && !/^[A-Z]/.test(title)) insert.run(title, key);
      }
    }
    db.exec('RELEASE install_media');
  } catch (error) {
    db.exec('ROLLBACK TO install_media; RELEASE install_media');
    throw error;
  }
}

// ?1 is the published revision. ?2 is a word ID or a character.
export const mediaQuery = `SELECT position, character, kind, asset_key, voice, path, ordinal
FROM (
  WITH glyphs(position, character) AS (
    SELECT 0, character FROM characters WHERE revision = ?1 AND character = ?2
    UNION ALL
    SELECT position, character FROM word_characters WHERE revision = ?1 AND word_id = ?2
  ),
  tokens AS (
    SELECT row_number() OVER (ORDER BY j.key) - 1 AS position, count(*) OVER () AS total,
      lower(j.value) AS pinyin
    FROM readings r, json_each('[' || replace(json_quote(trim(
      replace(replace(replace(replace(r.pinyin, ',', ' '), ';', ' '), '/', ' '), char(9), ' ')
    )), ' ', '","') || ']') j
    WHERE r.revision = ?1 AND (r.character = ?2 OR r.word_id = ?2) AND j.value <> ''
  ),
  sounds AS (
    SELECT t.position, g.character, s.syllable_key AS requested,
      CASE WHEN s.syllable_key = 'shei2' OR EXISTS (
        SELECT 1 FROM media WHERE kind = 'audio' AND asset_key = s.syllable_key AND voice = 'f'
      ) THEN s.syllable_key ELSE citation.syllable_key END AS recorded
    FROM tokens t
    LEFT JOIN syllables s ON s.pinyin = t.pinyin
    LEFT JOIN glyphs g ON g.position = t.position AND t.total = (SELECT count(*) FROM glyphs)
    LEFT JOIN readings r ON r.revision = ?1 AND r.character = g.character
    LEFT JOIN syllables citation ON citation.pinyin = lower(r.pinyin)
  )
  SELECT s.position, s.character, m.kind, m.asset_key, m.voice, m.path, 0 AS ordinal
  FROM sounds s JOIN media m ON m.kind = 'audio' AND m.asset_key = s.recorded AND m.voice <> 'h'
  UNION ALL
  SELECT s.position, s.character, m.kind, m.asset_key, m.voice, m.path, 0
  FROM sounds s JOIN media m ON m.kind = 'audio' AND m.asset_key = s.requested AND m.voice = 'h'
  UNION ALL
  SELECT g.position, g.character, m.kind, m.asset_key, m.voice, m.path, 0
  FROM glyphs g CROSS JOIN media m WHERE m.kind = 'strokes' AND m.asset_key = g.character
  UNION ALL
  SELECT g.position, g.character, m.kind, m.asset_key, m.voice, m.path, i.position
  FROM glyphs g CROSS JOIN origin_images i ON i.revision = ?1 AND i.character = g.character
  JOIN media m ON m.kind = 'form' AND m.asset_key = i.image
)
WHERE EXISTS (SELECT 1 FROM dictionary_releases WHERE revision = ?1)
ORDER BY position,kind,ordinal,voice
LIMIT 1000`;
