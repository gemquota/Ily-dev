import { describe, expect, test } from "bun:test";
import { isFullSha, validateConfirm, validateStageDone, type StoredStageLike } from "./syncEvidence";

const SHA = "a".repeat(40);
const OTHER = "b".repeat(40);
const stages = (pushSha: string | null = null, done: string[] = []): StoredStageLike[] =>
  (["scan", "snapshot", "push", "verify", "notify", "overlay"] as const).map((key) => ({
    key, status: done.includes(key) ? "done" : "pending",
    sha: key === "push" ? pushSha : null,
  }));

describe("validateStageDone", () => {
  test("non-done statuses need no evidence", () => {
    expect(validateStageDone("push", "waiting", {}, stages())).toBeNull();
    expect(validateStageDone("scan", "failed", {}, stages())).toBeNull();
  });
  test("scan/snapshot/notify/overlay done require their evidence", () => {
    expect(validateStageDone("scan", "done", {}, stages())).toContain("scanClean");
    expect(validateStageDone("scan", "done", { scanClean: false }, stages())).toContain("scanClean");
    expect(validateStageDone("scan", "done", { scanClean: true }, stages())).toBeNull();
    expect(validateStageDone("snapshot", "done", {}, stages())).toContain("fileCount");
    expect(validateStageDone("snapshot", "done", { fileCount: 52 }, stages())).toBeNull();
    expect(validateStageDone("notify", "done", {}, stages())).toContain("notified");
    expect(validateStageDone("overlay", "done", { detail: "drawer in snapshot" }, stages())).toBeNull();
  });
  test("push/verify done require full SHA; verify must match push", () => {
    expect(isFullSha(SHA)).toBe(true);
    expect(isFullSha(SHA.slice(0, 7))).toBe(false);
    expect(validateStageDone("push", "done", { sha: SHA.slice(0, 7) }, stages())).toContain("full");
    expect(validateStageDone("push", "done", { sha: SHA }, stages())).toBeNull();
    expect(validateStageDone("verify", "done", { sha: OTHER }, stages(SHA))).toContain("does not match");
    expect(validateStageDone("verify", "done", { sha: SHA }, stages(SHA))).toBeNull();
    expect(validateStageDone("verify", "done", {}, stages(SHA))).toContain("full");
  });
});

describe("validateConfirm", () => {
  test("honest failure always accepted", () => {
    expect(validateConfirm({ synced: false }, stages(), { scanClean: null }, null)).toBeNull();
  });
  test("synced without SHA/scan/push/verify evidence rejected", () => {
    expect(validateConfirm({ synced: true }, stages(), { scanClean: null }, null)).toContain("SHA");
    expect(validateConfirm({ synced: true, pushedSha: SHA }, stages(), { scanClean: null }, null)).toContain("scan");
    expect(validateConfirm(
      { synced: true, pushedSha: SHA, scanClean: true }, stages(), { scanClean: null }, null,
    )).toContain("push");
    expect(validateConfirm(
      { synced: true, pushedSha: SHA, scanClean: true, pushed: true }, stages(), { scanClean: null }, null,
    )).toContain("verification");
  });
  test("synced with complete bound evidence accepted (report or recorded)", () => {
    expect(validateConfirm(
      { synced: true, pushedSha: SHA, scanClean: true, pushed: true, verified: true },
      stages(SHA), { scanClean: null }, null,
    )).toBeNull();
    expect(validateConfirm(
      { synced: true }, stages(SHA, ["scan", "push", "verify"]),
      { scanClean: true }, SHA,
    )).toBeNull();
  });
  test("confirmed SHA mismatching recorded stage SHA rejected", () => {
    expect(validateConfirm(
      { synced: true, pushedSha: OTHER, scanClean: true, pushed: true, verified: true },
      stages(SHA), { scanClean: null }, null,
    )).toContain("does not match");
  });
});
