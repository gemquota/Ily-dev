/**
 * Accuracy-weighted opening approach target.
 *
 * The accepted outer diameter is 75% of the scene/viewport width.
 * Every ring is a centred circle whose diameter is a percentage of
 * that same width, scaled proportionally from the original
 * 50 / 10 / 5 / 2 / 1 scheme. Awards are approach-progress units;
 * the triple-30 required totals are unchanged.
 */
export interface ApproachTargetRing {
  /** Centred-circle diameter as a percentage of scene/viewport width. */
  diameterPercent: number;
  /** Progress awarded at or inside this diameter. */
  award: number;
}

/** Innermost first, so the first containing circle wins. */
export const APPROACH_TARGET_RINGS: readonly ApproachTargetRing[] = [
  { diameterPercent: 1.5, award: 3 },
  { diameterPercent: 3, award: 2 },
  { diameterPercent: 7.5, award: 1 },
  { diameterPercent: 15, award: 0.5 },
  { diameterPercent: 75, award: 0.1 },
] as const;

export const APPROACH_TARGET_AWARDS = [0, 0.1, 0.5, 1, 2, 3] as const;
export type ApproachAward = (typeof APPROACH_TARGET_AWARDS)[number];

export function approachTargetDiameterPx(
  diameterPercent: number,
  viewportWidth: number,
): number {
  return (Math.max(0, viewportWidth) * diameterPercent) / 100;
}

/**
 * Award for a tap-centre distance from the current dot/orb/heart
 * centre. Ring boundaries are inclusive; outside the 75% circle is 0.
 * A tiny epsilon keeps exact mathematical boundaries stable after
 * CSS-pixel / Dev-content coordinate mapping.
 */
export function approachAwardForDistance(
  distancePx: number,
  viewportWidth: number,
): ApproachAward {
  if (!Number.isFinite(distancePx) || !Number.isFinite(viewportWidth) || viewportWidth <= 0) {
    return 0;
  }
  const distance = Math.max(0, distancePx);
  for (const ring of APPROACH_TARGET_RINGS) {
    const radius = approachTargetDiameterPx(ring.diameterPercent, viewportWidth) / 2;
    if (distance <= radius + 1e-9) return ring.award as ApproachAward;
  }
  return 0;
}

/** Progress is stored/displayed to exact tenths. */
export function normalizeApproachProgress(progress: number, required: number): number {
  const safeRequired = Math.max(0, required);
  const safeProgress = Number.isFinite(progress) ? progress : 0;
  return Math.min(safeRequired, Math.max(0, Math.round(safeProgress * 10) / 10));
}

export interface ApproachFocusModel {
  label: string;
  progressPerTap: number;
  progressCpsAt5Taps: number;
}

/**
 * Modelled expected values at the accepted 75% outer diameter,
 * assuming five physical taps per second and aiming at the centre.
 */
export const APPROACH_FOCUS_MODEL: readonly ApproachFocusModel[] = [
  { label: "Low focus", progressPerTap: 0.774, progressCpsAt5Taps: 3.87 },
  { label: "Medium focus", progressPerTap: 1.168, progressCpsAt5Taps: 5.84 },
  { label: "High focus", progressPerTap: 1.536, progressCpsAt5Taps: 7.68 },
  { label: "Near-perfect", progressPerTap: 2.314, progressCpsAt5Taps: 11.57 },
  { label: "Literally perfect", progressPerTap: 3, progressCpsAt5Taps: 15 },
] as const;

export type ApproachAwardCounts = Record<string, number>;

export function emptyApproachAwardCounts(): ApproachAwardCounts {
  return Object.fromEntries(APPROACH_TARGET_AWARDS.map((award) => [String(award), 0]));
}

export interface ApproachTelemetry {
  progress: number;
  requiredProgress: number;
  physicalTaps: number;
  lastAward: number | null;
  lastDistancePx: number | null;
  lastDistancePercentWidth: number | null;
  centreX: number | null;
  centreY: number | null;
  viewportWidth: number | null;
  viewportHeight: number | null;
  awardCounts: ApproachAwardCounts;
  keyboardAward: boolean;
  particleTapNumber?: number;
  particleFlashProbability?: number;
  particleFlash?: boolean;
  particleR?: number | null;
  particleCount?: number;
  particleSpawnRadiusMinPx?: number;
  particleSpawnRadiusMaxPx?: number;
  particleUpwardVelocity?: number;
  particleRippleCount?: number;
  particleVelocity?: number;
  particleOutside?: boolean;
  /** Taps/sec over the trailing 3s at the last tap. */
  particleTapsPerSecond?: number;
  /** Seconds the tap rate has been continued (≥90% of baseline). */
  particleSustainSec?: number;
  particleBaselineTps?: number | null;
  particleSizeScale?: number;
  particleBrightnessScale?: number;
  particleSpinRadPerSec?: number;
  particleSustainTier?: number;
}

export function emptyApproachTelemetry(
  progress = 0,
  requiredProgress = 280,
): ApproachTelemetry {
  return {
    progress,
    requiredProgress,
    physicalTaps: 0,
    lastAward: null,
    lastDistancePx: null,
    lastDistancePercentWidth: null,
    centreX: null,
    centreY: null,
    viewportWidth: null,
    viewportHeight: null,
    awardCounts: emptyApproachAwardCounts(),
    keyboardAward: false,
  };
}
