import { describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Migration tests (card 03) against a disposable in-memory SQLite DB —
 * never the live app.db. Covers fresh install (all migrations in order),
 * upgrade (data written under an early schema survives later migrations),
 * and rollback (a failed migration inside a transaction leaves the prior
 * schema/data intact).
 */
const DRIZZLE = join(import.meta.dir, "..", "..", "drizzle");
const files = readdirSync(DRIZZLE).filter((f) => f.endsWith(".sql")).sort();

function apply(db: Database, file: string) {
  const sql = readFileSync(join(DRIZZLE, file), "utf8");
  for (const stmt of sql.split("--> statement-breakpoint")) {
    if (stmt.trim()) db.exec(stmt);
  }
}
const tables = (db: Database) =>
  (db.query("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[])
    .map((r) => r.name);

describe("drizzle migrations", () => {
  test("fresh install: all migrations apply, core tables exist", () => {
    expect(files.length).toBe(22);
    const db = new Database(":memory:");
    for (const f of files) apply(db, f);
    for (const t of ["progress", "answers", "coupons", "photos", "sync_runs",
      "progression_scenes", "progression_routes", "astral_journey",
      "house_journey", "upgrade_state", "dev_content", "grown",
      "telemetry_sessions", "telemetry_heatmap"])
      expect(tables(db)).toContain(t);
    db.close();
  });
  test("upgrade: progress row written early survives later migrations", () => {
    const db = new Database(":memory:");
    apply(db, files[0]!); apply(db, files[1]!); // through world tables (progress)
    db.exec("INSERT INTO progress (id, beat, updated_at) VALUES (1, 3, 0)");
    for (const f of files.slice(2)) apply(db, f);
    // The row survives; migrations 0020/0022 (fresh start at
    // the red dot, Dayne 2027-01-01) intentionally reset it.
    const row = db.query("SELECT beat, approach_step FROM progress WHERE id=1").get() as
      { beat: number; approach_step: number };
    expect(row.beat).toBe(0);
    expect(row.approach_step).toBe(0);
    db.close();
  });
  test("0022: her row resets to red dot, preview cleared, telemetry kept", () => {
    const db = new Database(":memory:");
    for (const f of files.slice(0, -1)) apply(db, f); // through 0021
    // Polluted shared state: opening at the cap (Surgery),
    // checkpoint set, plus an owner preview row.
    db.exec(`INSERT INTO progress (id, beat, approach_step, updated_at)
      VALUES (1, 1, 36000, 0), (2, 11, 36000, 0)`);
    db.exec(`INSERT INTO astral_journey (id, step, checkpoint, updated_at)
      VALUES (1, 90, 1, 0), (2, 160, 1, 0)`);
    db.exec(`INSERT INTO telemetry_sessions
      (id, viewer_kind, scene, progress, tap_count, started_at, last_seen_at)
      VALUES ('s1', 'recipient', 'opening', 'approach 360/360', 42, 0, 0)`);
    apply(db, files[files.length - 1]!); // 0022
    const her = db.query(
      "SELECT beat, approach_step FROM progress WHERE id=1").get() as
      { beat: number; approach_step: number };
    expect(her.beat).toBe(0);
    expect(her.approach_step).toBe(0);
    expect(db.query("SELECT COUNT(*) AS n FROM progress WHERE id=2")
      .get()).toEqual({ n: 0 });
    expect(db.query("SELECT COUNT(*) AS n FROM astral_journey")
      .get()).toEqual({ n: 0 });
    expect(db.query("SELECT tap_count FROM telemetry_sessions WHERE id='s1'")
      .get()).toEqual({ tap_count: 42 });
    db.close();
  });
  test("rollback: failed migration in a transaction leaves prior state intact", () => {
    const db = new Database(":memory:");
    for (const f of files) apply(db, f);
    db.exec("INSERT INTO progress (id, beat, updated_at) VALUES (1, 5, 0)");
    expect(() => db.transaction(() => {
      db.exec("UPDATE progress SET beat=9 WHERE id=1");
      db.exec("CREATE TABLE progress (id INTEGER)"); // duplicate -> throws
    })()).toThrow();
    const row = db.query("SELECT beat FROM progress WHERE id=1").get() as { beat: number };
    expect(row.beat).toBe(5);
    db.close();
  });
});
