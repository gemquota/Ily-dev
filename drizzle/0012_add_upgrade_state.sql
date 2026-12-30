CREATE TABLE upgrade_state (
  id INTEGER PRIMARY KEY,
  balance INTEGER NOT NULL DEFAULT 0,
  credit_hundredths INTEGER NOT NULL DEFAULT 0,
  lifetime_earned INTEGER NOT NULL DEFAULT 0,
  lifetime_credit_hundredths INTEGER NOT NULL DEFAULT 0,
  tiers TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL
);
