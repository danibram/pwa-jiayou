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
