CREATE TABLE IF NOT EXISTS posts (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL,
 category TEXT NOT NULL, tags TEXT NOT NULL, cover TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('draft','published')),
 published TEXT, updated TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS publication ON posts(status,published);
CREATE TABLE IF NOT EXISTS admin_sessions (
 digest TEXT PRIMARY KEY, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_limits (
 id INTEGER PRIMARY KEY, attempts INTEGER NOT NULL, until_ms INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS media_chunks (
  media_id TEXT NOT NULL,
  part INTEGER NOT NULL,
  mime TEXT NOT NULL,
  bytes BLOB NOT NULL,
  PRIMARY KEY(media_id,part)
) WITHOUT ROWID;
