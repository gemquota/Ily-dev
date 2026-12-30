import { describe, expect, test } from "bun:test";
import { parseList, parseListResult, parseListStrict } from "./parseList";

describe("parseListResult", () => {
  test("valid list", () => {
    expect(parseListResult('["a","b"]')).toEqual({ ok: true, value: ["a", "b"], dropped: 0 });
  });
  test("legitimately empty is ok, malformed is not", () => {
    expect(parseListResult("[]")).toEqual({ ok: true, value: [], dropped: 0 });
    const bad = parseListResult("{not json");
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toContain("invalid JSON");
  });
  test("non-array JSON is malformed, not empty", () => {
    for (const raw of ['"a"', "42", "null", '{"a":1}']) {
      const r = parseListResult(raw);
      expect(r.ok).toBe(false);
      expect(r.value).toEqual([]);
    }
  });
  test("non-string entries are dropped and counted", () => {
    expect(parseListResult('["a",1,null,"b"]')).toEqual({ ok: true, value: ["a", "b"], dropped: 2 });
  });
  test("parseList preserves legacy list-only behaviour", () => {
    expect(parseList('["x"]')).toEqual(["x"]);
    expect(parseList("garbage")).toEqual([]);
  });
  test("parseListStrict throws naming the field; valid empty passes", () => {
    expect(parseListStrict("[]", "progress.fragments")).toEqual([]);
    expect(parseListStrict('["a"]', "progress.fragments")).toEqual(["a"]);
    expect(() => parseListStrict("{bad", "progress.fragments")).toThrow("progress.fragments");
    expect(() => parseListStrict('["a",1]', "progress.discovered")).toThrow("non-string");
  });
});
