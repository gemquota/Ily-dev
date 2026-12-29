CREATE TABLE sync_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  requested_by TEXT NOT NULL DEFAULT 'dayne',
  status TEXT NOT NULL DEFAULT 'pending',
  token TEXT,
  summary TEXT NOT NULL DEFAULT '',
  detail TEXT,
  version_label TEXT,
  pushed_sha TEXT,
  pub_sha TEXT,
  file_count INTEGER,
  comparison TEXT,
  stages TEXT,
  flags TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  completed_at INTEGER
);
