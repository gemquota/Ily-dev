/**
 * Server-side journey map (card 03): progress can only ever claim
 * fragments and places from beats actually reached, one beat at a time.
 * Pure so direct-call skip/unlock attempts are unit-testable.
 */
export const BEAT_FRAGMENTS: string[][] = [
  ["p0-0", "p0-1"], ["p1-0", "p2-0"], ["p0-2", "p1-1", "p2-1"],
  ["p0-3", "p4-0"], ["p3-0", "p3-1"], ["p4-1", "p1-2"],
  ["p2-2", "p1-3"], ["p2-3", "p4-2", "p3-2"], ["p3-3"],
  ["p4-3"], [],
];
export const BEAT_LOCATIONS = [
  "seed", "garden", "garden", "reef", "kaleidoscope", "house",
  "garden", "stars", "kaleidoscope", "reef", "stars",
];
export const MAX_BEAT = 11;

export interface ProgressClaim {
  beat: number;
  discovered: string[];
  fragments: string[];
  finale: boolean;
}

/**
 * Merge a client progress claim into stored progress. Throws if the claim
 * skips a beat; fragments/locations beyond the claimed beat are dropped,
 * never stored; beat and finale never regress.
 */
export function mergeProgressClaim(
  stored: ProgressClaim,
  claim: ProgressClaim,
): ProgressClaim {
  if (claim.beat > stored.beat + 1)
    throw new Error("The garden grows one bloom at a time.");
  const reachable = Math.min(claim.beat, BEAT_FRAGMENTS.length - 1);
  const allowedFragments = new Set(BEAT_FRAGMENTS.slice(0, reachable + 1).flat());
  const knownFragments = new Set(BEAT_FRAGMENTS.flat());
  const allowedLocations = new Set(BEAT_LOCATIONS.slice(0, reachable + 1));
  return {
    beat: Math.max(stored.beat, claim.beat),
    fragments: [...new Set([
      // Stored fragments for removed photos (p5/p6) drop out.
      ...stored.fragments.filter((f) => knownFragments.has(f)),
      ...claim.fragments.filter((f) => allowedFragments.has(f)),
    ])],
    discovered: [...new Set([
      ...stored.discovered,
      ...claim.discovered.filter((d) => allowedLocations.has(d)),
    ])],
    finale: (claim.finale && claim.beat >= MAX_BEAT) || stored.finale,
  };
}
