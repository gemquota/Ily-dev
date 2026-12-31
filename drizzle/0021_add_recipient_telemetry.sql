CREATE TABLE telemetry_sessions (
  id TEXT PRIMARY KEY,
  viewer_kind TEXT NOT NULL DEFAULT 'recipient',
  scene TEXT NOT NULL DEFAULT '',
  progress TEXT NOT NULL DEFAULT '',
  tap_count INTEGER NOT NULL DEFAULT 0,
  started_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE telemetry_heatmap (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  viewer_kind TEXT NOT NULL DEFAULT 'recipient',
  scene TEXT NOT NULL DEFAULT '',
  cell_x INTEGER NOT NULL,
  cell_y INTEGER NOT NULL,
  tap_count INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX telemetry_heatmap_cell
  ON telemetry_heatmap (viewer_kind, scene, cell_x, cell_y);
