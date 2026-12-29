CREATE TABLE progression_routes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ckey TEXT NOT NULL UNIQUE,
  from_destination TEXT NOT NULL,
  to_destination TEXT NOT NULL,
  direction TEXT NOT NULL DEFAULT 'one-way',
  lock_condition TEXT NOT NULL DEFAULT 'open',
  travel_type TEXT NOT NULL DEFAULT 'star-map',
  status TEXT NOT NULL DEFAULT 'ready',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
