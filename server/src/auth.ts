/**
 * Pure viewer-authorization rules (card 03), extracted from actions.ts so
 * owner / authorized-viewer / unauthorized / spoofed-identity cases are
 * unit-testable without the Space SDK.
 *
 * Fail-closed invariant: an unconfigured (empty) authorized id authorizes
 * NOBODY. The public snapshot redacts RISS_MUSE_ID to ""; a viewer whose
 * museId is also "" (or missing) must not match it.
 */
export type ViewerLike = {
  isOwner?: boolean;
  source?: string;
  museId?: string;
  onBehalfOf?: { museId?: string } | null;
} | null | undefined;

export function viewerIsOwner(v: ViewerLike): boolean {
  return v?.isOwner === true;
}

export function viewerIsRissOrOwner(v: ViewerLike, rissMuseId: string): boolean {
  if (!v) return false;
  if (v.isOwner === true) return true;
  if (!rissMuseId) return false; // unconfigured/redacted id matches no one
  if (v.source === "peer") return v.museId === rissMuseId;
  if (v.source === "local") return v.onBehalfOf?.museId === rissMuseId;
  return false;
}
