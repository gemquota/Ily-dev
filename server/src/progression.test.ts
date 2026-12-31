import { describe, expect, test } from "bun:test";
import { mergeProgressClaim } from "./progression";

const fresh = { beat: 0, discovered: ["seed"], fragments: ["p0-0"], finale: false };

describe("mergeProgressClaim", () => {
  test("one beat at a time; skipping throws", () => {
    expect(mergeProgressClaim(fresh, { beat: 1, discovered: ["garden"], fragments: ["p1-0"], finale: false }).beat).toBe(1);
    expect(() => mergeProgressClaim(fresh, { beat: 2, discovered: [], fragments: [], finale: false })).toThrow();
    expect(() => mergeProgressClaim(fresh, { beat: 11, discovered: [], fragments: [], finale: true })).toThrow();
  });
  test("direct call cannot unlock unreached fragments/locations", () => {
    const merged = mergeProgressClaim(fresh, {
      beat: 1, discovered: ["stars", "house", "garden"],
      fragments: ["p3-3", "p4-3", "p2-0"], finale: false,
    });
    expect(merged.fragments).toEqual(["p0-0", "p2-0"]);
    expect(merged.discovered).toEqual(["seed", "garden"]);
  });
  test("finale requires beat 11 and never regresses; beat never regresses", () => {
    expect(mergeProgressClaim(fresh, { beat: 1, discovered: [], fragments: [], finale: true }).finale).toBe(false);
    const done = { beat: 11, discovered: [], fragments: [], finale: true };
    const merged = mergeProgressClaim(done, { beat: 3, discovered: [], fragments: [], finale: false });
    expect(merged.beat).toBe(11);
    expect(merged.finale).toBe(true);
  });
  test("stored fragments are preserved and deduped", () => {
    const merged = mergeProgressClaim(fresh, { beat: 0, discovered: ["seed"], fragments: ["p0-0", "p0-1"], finale: false });
    expect(merged.fragments).toEqual(["p0-0", "p0-1"]);
    expect(merged.discovered).toEqual(["seed"]);
  });
});
