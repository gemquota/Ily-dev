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
    expect(files.length).toBe(21);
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
    // The row survives; migration 0020 (fresh start at the red
    // dot, Dayne 2027-01-01) intentionally resets its progress.
    const row = db.query("SELECT beat, approach_step FROM progress WHERE id=1").get() as
      { beat: number; approach_step: number };
    expect(row.beat).toBe(0);
    expect(row.approach_step).toBe(0);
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
