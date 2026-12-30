/**
 * Sync evidence binding (card 03): a stage may only be recorded `done`,
 * and a run only confirmed `synced`, with evidence tied to the exact
 * pushed commit. Recorded progress is not proof. Pure and unit-testable;
 * sync.ts wires these checks in before any row is updated, and a rejected
 * report leaves the run (and its single-use token) untouched.
 */
export type SyncStageKey =
  | "scan" | "snapshot" | "push" | "verify" | "notify" | "overlay";

export interface StageEvidence {
  sha?: string;
  detail?: string;
  fileCount?: number;
  scanClean?: boolean;
  notified?: boolean;
}

export interface StoredStageLike {
  key: SyncStageKey;
  status: string;
  sha: string | null;
}

export function isFullSha(sha: string | undefined | null): boolean {
  return !!sha && /^[0-9a-f]{40}$/i.test(sha.trim());
}

/**
 * Returns an error string if marking `stage` done is not backed by the
 * required evidence, else null. Non-done statuses need no evidence
 * (waiting/failed are honest states, never blocked).
 */
export function validateStageDone(
  stage: SyncStageKey,
  status: string,
  ev: StageEvidence,
  stages: StoredStageLike[],
): string | null {
  if (status !== "done") return null;
  switch (stage) {
    case "scan":
      return ev.scanClean === true
        ? null
        : "scan done requires scanClean=true evidence";
    case "snapshot":
      return ev.fileCount !== undefined || !!ev.detail?.trim()
        ? null
        : "snapshot done requires fileCount or detail evidence";
    case "push":
      return isFullSha(ev.sha)
        ? null
        : "push done requires the exact full 40-char commit SHA";
    case "verify": {
      if (!isFullSha(ev.sha))
        return "verify done requires the exact full 40-char commit SHA read back";
      const push = stages.find((s) => s.key === "push");
      if (push?.sha && push.sha.toLowerCase() !== ev.sha!.trim().toLowerCase())
        return `verify SHA ${ev.sha} does not match pushed SHA ${push.sha}`;
      return null;
    }
    case "notify":
      return ev.notified === true || !!ev.detail?.trim()
        ? null
        : "notify done requires notified=true or detail evidence";
    case "overlay":
      return ev.detail?.trim()
        ? null
        : "overlay done requires detail evidence (drawer verified in pushed source)";
  }
}

export interface ConfirmEvidence {
  synced: boolean;
  pushedSha?: string;
  scanClean?: boolean;
  pushed?: boolean;
  verified?: boolean;
}

/**
 * A `synced: true` confirmation must carry (in the report itself or in
 * already-recorded stage/flag evidence) a full pushed SHA, a clean scan,
 * and push + read-back verification, all bound to the same SHA.
 * `synced: false` is always accepted — honest failure is never blocked.
 */
export function validateConfirm(
  ev: ConfirmEvidence,
  stages: StoredStageLike[],
  flags: { scanClean: boolean | null },
  recordedPushedSha: string | null,
): string | null {
  if (!ev.synced) return null;
  const sha = ev.pushedSha?.trim().toLowerCase() || recordedPushedSha?.toLowerCase();
  if (!isFullSha(sha))
    return "synced confirmation requires the exact full 40-char pushed SHA";
  const stageDone = (key: SyncStageKey) =>
    stages.find((s) => s.key === key)?.status === "done";
  if (!(ev.scanClean === true || flags.scanClean === true || stageDone("scan")))
    return "synced confirmation requires clean-scan evidence";
  if (!(ev.pushed === true || stageDone("push")))
    return "synced confirmation requires push evidence";
  if (!(ev.verified === true || stageDone("verify")))
    return "synced confirmation requires read-back verification evidence";
  for (const key of ["push", "verify"] as const) {
    const recorded = stages.find((s) => s.key === key)?.sha;
    if (recorded && recorded.toLowerCase() !== sha)
      return `confirmed SHA ${sha} does not match ${key} stage SHA ${recorded}`;
  }
  return null;
}
