ALTER TABLE astral_journey ADD COLUMN checkpoint INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE house_journey (
  id INTEGER PRIMARY KEY,
  room INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT '{}',
  attempts INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
