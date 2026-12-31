CREATE TABLE lander_responses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  viewer_kind TEXT NOT NULL DEFAULT 'recipient',
  choice TEXT NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
