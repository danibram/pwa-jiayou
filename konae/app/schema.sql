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
  list TEXT NOT NULL CHECK (list IN ('characters', 'topics', 'extra', 'hsk1', 'hsk2', 'hsk3', 'hsk4', 'hsk5', 'hsk6')),
  position INTEGER NOT NULL CHECK (typeof(position) = 'integer' AND position BETWEEN 0 AND 63),
  payload TEXT NOT NULL CHECK (json_valid(payload) AND json_type(payload) = 'array'),
  staged_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (revision, list, position)
);
