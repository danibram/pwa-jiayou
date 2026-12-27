CREATE TABLE IF NOT EXISTS dictionary_editors (
  user_id TEXT PRIMARY KEY NOT NULL
);

CREATE TABLE IF NOT EXISTS dictionary_releases (
  revision TEXT PRIMARY KEY NOT NULL,
  version INTEGER NOT NULL UNIQUE CHECK (version > 0),
  date TEXT NOT NULL,
  notes TEXT NOT NULL,
  manifest TEXT NOT NULL CHECK (json_valid(manifest))
);

CREATE TABLE IF NOT EXISTS dictionary_parts (
  revision TEXT NOT NULL,
  list TEXT NOT NULL CHECK (list IN ('characters', 'charIndex', 'char1', 'char2', 'char3', 'char4', 'char5', 'char6', 'topics', 'extra', 'hsk1', 'hsk2', 'hsk3', 'hsk4', 'hsk5', 'hsk6')),
  position INTEGER NOT NULL CHECK (typeof(position) = 'integer' AND position BETWEEN 0 AND 63),
  payload TEXT NOT NULL CHECK (json_valid(payload) AND json_type(payload) = 'array'),
  staged_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (revision, list, position)
);

CREATE TABLE IF NOT EXISTS dictionary_cards (
  revision TEXT NOT NULL,
  character TEXT NOT NULL CHECK (length(character) = 1),
  list TEXT NOT NULL CHECK (list = 'characters' OR list GLOB 'char[1-6]'),
  position INTEGER NOT NULL CHECK (typeof(position) = 'integer' AND position BETWEEN 0 AND 63),
  ordinal INTEGER NOT NULL CHECK (typeof(ordinal) = 'integer' AND ordinal >= 0),
  payload TEXT NOT NULL CHECK (
    json_valid(payload) AND json_type(payload) = 'object'
    AND json_extract(payload, '$.character') IS character
    AND CASE WHEN list = 'characters' THEN json_type(payload, '$.hsk_level') IS NULL
      ELSE json_type(payload, '$.hsk_level') IS 'integer' AND list = 'char' || json_extract(payload, '$.hsk_level') END
  ),
  staged_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (revision, character),
  UNIQUE (revision, list, position, ordinal)
);

CREATE TABLE IF NOT EXISTS learning_records (
  position INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('event', 'config')),
  record_id TEXT NOT NULL CHECK (length(record_id) > 0),
  payload TEXT NOT NULL CHECK (json_valid(payload) AND json_type(payload) = 'object'),
  UNIQUE (user_id, kind, record_id)
);

CREATE INDEX IF NOT EXISTS learning_by_user ON learning_records (user_id, position);

CREATE TABLE IF NOT EXISTS study_entries (
  position INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  section TEXT NOT NULL CHECK (section = 'plan' OR section GLOB 'my-*'),
  item TEXT NOT NULL,
  value TEXT,
  UNIQUE (user_id, section, item)
);

CREATE INDEX IF NOT EXISTS study_entries_by_user ON study_entries (user_id, position);

CREATE TABLE IF NOT EXISTS study_media (path TEXT PRIMARY KEY NOT NULL, payload TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS dictionary_resources (
  digest TEXT NOT NULL CHECK (length(digest) = 64),
  position INTEGER NOT NULL CHECK (position BETWEEN 0 AND 127),
  payload TEXT NOT NULL,
  PRIMARY KEY (digest, position)
);

CREATE TABLE IF NOT EXISTS dictionary_drafts (
  user_id TEXT NOT NULL,
  base TEXT NOT NULL,
  revision TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY (user_id, base)
);

CREATE TABLE IF NOT EXISTS dictionary_draft_parts (
  user_id TEXT NOT NULL,
  revision TEXT NOT NULL,
  position INTEGER NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY (user_id, revision, position)
);

CREATE TABLE IF NOT EXISTS catalog_builds (revision TEXT PRIMARY KEY NOT NULL, staged_at INTEGER NOT NULL DEFAULT (unixepoch()));

CREATE TABLE IF NOT EXISTS characters (
  revision TEXT NOT NULL,
  character TEXT NOT NULL,
  traditional TEXT NOT NULL,
  radical TEXT NOT NULL,
  stroke_count INTEGER,
  hsk_level INTEGER,
  general_standard INTEGER,
  frequency_rank INTEGER,
  definition TEXT NOT NULL,
  gloss TEXT,
  position INTEGER NOT NULL CHECK(position>=0),
  PRIMARY KEY(revision,character),
  UNIQUE(revision,position),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS words (
  revision TEXT NOT NULL,
  id TEXT NOT NULL,
  simplified TEXT NOT NULL,
  traditional TEXT NOT NULL,
  level INTEGER,
  source_id TEXT NOT NULL,
  retired INTEGER NOT NULL,
  position INTEGER NOT NULL CHECK(position>=0),
  example_mode TEXT,
  PRIMARY KEY(revision,id),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS topics (
  revision TEXT NOT NULL,
  id TEXT NOT NULL,
  title TEXT NOT NULL,
  glyph TEXT NOT NULL,
  kind TEXT NOT NULL,
  parent_id TEXT,
  listed INTEGER,
  position INTEGER NOT NULL CHECK(position>=0),
  PRIMARY KEY(revision,id),
  FOREIGN KEY(revision,parent_id) REFERENCES topics(revision,id),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sentences (
  revision TEXT NOT NULL,
  id TEXT NOT NULL,
  chinese TEXT NOT NULL,
  pinyin TEXT,
  spanish TEXT NOT NULL,
  PRIMARY KEY(revision,id),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS readings (
  revision TEXT NOT NULL,
  character TEXT,
  word_id TEXT,
  pinyin TEXT NOT NULL,
  FOREIGN KEY(revision,character) REFERENCES characters(revision,character),
  FOREIGN KEY(revision,word_id) REFERENCES words(revision,id),
  CHECK((character IS NULL) != (word_id IS NULL)),
  UNIQUE(revision,character),
  UNIQUE(revision,word_id),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS word_characters (
  revision TEXT NOT NULL,
  word_id TEXT NOT NULL,
  position INTEGER NOT NULL CHECK(position>=0),
  character TEXT NOT NULL,
  PRIMARY KEY(revision,word_id,position),
  FOREIGN KEY(revision,word_id) REFERENCES words(revision,id),
  FOREIGN KEY(revision,character) REFERENCES characters(revision,character),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS meanings (
  revision TEXT NOT NULL,
  word_id TEXT NOT NULL,
  position INTEGER NOT NULL CHECK(position>=0),
  pos TEXT,
  text TEXT NOT NULL,
  note TEXT,
  PRIMARY KEY(revision,word_id,position),
  FOREIGN KEY(revision,word_id) REFERENCES words(revision,id),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS word_relations (
  revision TEXT NOT NULL,
  word_id TEXT NOT NULL,
  position INTEGER NOT NULL CHECK(position>=0),
  kind TEXT NOT NULL,
  target_id TEXT NOT NULL,
  PRIMARY KEY(revision,word_id,position),
  FOREIGN KEY(revision,word_id) REFERENCES words(revision,id),
  FOREIGN KEY(revision,target_id) REFERENCES words(revision,id),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS word_topics (
  revision TEXT NOT NULL,
  word_id TEXT NOT NULL,
  position INTEGER NOT NULL CHECK(position>=0),
  topic_id TEXT NOT NULL,
  PRIMARY KEY(revision,word_id,position),
  FOREIGN KEY(revision,word_id) REFERENCES words(revision,id),
  FOREIGN KEY(revision,topic_id) REFERENCES topics(revision,id),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS topic_characters (
  revision TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  position INTEGER NOT NULL CHECK(position>=0),
  character TEXT NOT NULL,
  PRIMARY KEY(revision,topic_id,position),
  FOREIGN KEY(revision,topic_id) REFERENCES topics(revision,id),
  FOREIGN KEY(revision,character) REFERENCES characters(revision,character),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS list_words (
  revision TEXT NOT NULL,
  list_id TEXT NOT NULL,
  position INTEGER NOT NULL CHECK(position>=0),
  word_id TEXT NOT NULL,
  PRIMARY KEY(revision,list_id,position),
  FOREIGN KEY(revision,word_id) REFERENCES words(revision,id),
  FOREIGN KEY(revision,list_id) REFERENCES topics(revision,id),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS learning_order (
  revision TEXT NOT NULL,
  word_id TEXT NOT NULL,
  position INTEGER NOT NULL CHECK(position>0),
  PRIMARY KEY(revision,word_id),
  FOREIGN KEY(revision,word_id) REFERENCES words(revision,id),
  UNIQUE(revision,position),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sentence_words (
  revision TEXT NOT NULL,
  sentence_id TEXT NOT NULL,
  word_id TEXT NOT NULL,
  position INTEGER NOT NULL CHECK(position>=0),
  PRIMARY KEY(revision,word_id,position),
  FOREIGN KEY(revision,word_id) REFERENCES words(revision,id),
  FOREIGN KEY(revision,sentence_id) REFERENCES sentences(revision,id),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sentence_context (
  revision TEXT NOT NULL,
  word_id TEXT NOT NULL,
  example_position INTEGER NOT NULL,
  position INTEGER NOT NULL CHECK(position>=0),
  piece TEXT NOT NULL,
  PRIMARY KEY(revision,word_id,example_position,position),
  FOREIGN KEY(revision,word_id,example_position) REFERENCES sentence_words(revision,word_id,position),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sentence_characters (
  revision TEXT NOT NULL,
  sentence_id TEXT NOT NULL,
  character TEXT NOT NULL,
  PRIMARY KEY(revision,character),
  FOREIGN KEY(revision,character) REFERENCES characters(revision,character),
  FOREIGN KEY(revision,sentence_id) REFERENCES sentences(revision,id),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS character_examples (
  revision TEXT NOT NULL,
  character TEXT NOT NULL,
  word TEXT NOT NULL,
  pinyin TEXT NOT NULL,
  es TEXT NOT NULL,
  word_id TEXT,
  PRIMARY KEY(revision,character),
  FOREIGN KEY(revision,character) REFERENCES characters(revision,character),
  FOREIGN KEY(revision,word_id) REFERENCES words(revision,id),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS origins (
  revision TEXT NOT NULL,
  character TEXT NOT NULL,
  type TEXT NOT NULL,
  text TEXT NOT NULL,
  reference TEXT,
  traditional TEXT,
  extra TEXT,
  PRIMARY KEY(revision,character),
  FOREIGN KEY(revision,character) REFERENCES characters(revision,character),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS origin_images (
  revision TEXT NOT NULL,
  character TEXT NOT NULL,
  position INTEGER NOT NULL CHECK(position>=0),
  image TEXT NOT NULL,
  description TEXT,
  PRIMARY KEY(revision,character,position),
  FOREIGN KEY(revision,character) REFERENCES origins(revision,character),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS origin_credits (
  revision TEXT NOT NULL,
  character TEXT NOT NULL,
  image TEXT NOT NULL,
  url TEXT NOT NULL,
  PRIMARY KEY(revision,character,image),
  FOREIGN KEY(revision,character) REFERENCES origins(revision,character),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS components (
  revision TEXT NOT NULL,
  character TEXT NOT NULL,
  position INTEGER NOT NULL CHECK(position>=0),
  glyph TEXT NOT NULL,
  role TEXT NOT NULL,
  hint TEXT,
  reading TEXT,
  card TEXT,
  PRIMARY KEY(revision,character,position),
  FOREIGN KEY(revision,character) REFERENCES characters(revision,character),
  FOREIGN KEY(revision,card) REFERENCES characters(revision,character),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS component_strokes (
  revision TEXT NOT NULL,
  character TEXT NOT NULL,
  position INTEGER NOT NULL CHECK(position>=0),
  component INTEGER NOT NULL,
  PRIMARY KEY(revision,character,position),
  FOREIGN KEY(revision,character,component) REFERENCES components(revision,character,position),
  FOREIGN KEY(revision) REFERENCES catalog_builds(revision) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS words_by_character ON word_characters(revision,character,word_id);

CREATE INDEX IF NOT EXISTS words_by_sentence ON sentence_words(revision,sentence_id);

CREATE INDEX IF NOT EXISTS characters_by_sentence ON sentence_characters(revision,sentence_id);

CREATE INDEX IF NOT EXISTS characters_by_component ON components(revision,card);

CREATE INDEX IF NOT EXISTS words_by_topic ON word_topics(revision,topic_id);

CREATE INDEX IF NOT EXISTS lists_by_word ON list_words(revision,word_id);

CREATE TABLE IF NOT EXISTS media (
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
);
