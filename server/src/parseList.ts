/**
 * Persisted string-list parsing (card 03): malformed stored state must be
 * distinguishable from a legitimately empty list, instead of both silently
 * collapsing to []. Callers that only need the list can keep using
 * parseList(); callers that audit/repair state should use parseListResult().
 */
export type ParseListResult =
  | { ok: true; value: string[]; dropped: number }
  | { ok: false; value: []; error: string };

export function parseListResult(raw: string): ParseListResult {
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch (e) {
    return { ok: false, value: [], error: `invalid JSON: ${e instanceof Error ? e.message : String(e)}` };
  }
  if (!Array.isArray(v)) {
    return { ok: false, value: [], error: `expected JSON array, got ${v === null ? "null" : typeof v}` };
  }
  const value = v.filter((x): x is string => typeof x === "string");
  return { ok: true, value, dropped: v.length - value.length };
}

export function parseList(raw: string): string[] {
  return parseListResult(raw).value;
}

/**
 * Strict variant for state whose corruption must be visible, not silently
 * empty (progress). Throws naming the field; callers must not catch-and-
 * overwrite — the stored original stays put for recovery.
 */
export function parseListStrict(raw: string, label: string): string[] {
  const r = parseListResult(raw);
  if (!r.ok) throw new Error(`Corrupt stored state in ${label}: ${r.error}. Original value preserved; repair before continuing.`);
  if (r.dropped > 0) throw new Error(`Corrupt stored state in ${label}: ${r.dropped} non-string entr${r.dropped === 1 ? "y" : "ies"}. Original value preserved; repair before continuing.`);
  return r.value;
}
