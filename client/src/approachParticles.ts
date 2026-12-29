/**
 * Opening Approach rainbow particles (Dayne, 2026-12-28):
 * - First tap flash is the good one; flash chance then halves every
 *   physical tap: p_n = 1 × 0.5^(n-1).
 * - Passive emission is 25% below the old 5/beat (3.75 avg/beat);
 *   tap bursts are much larger than the old 6–16.
 * - Burst exits the OPPOSITE side from the tap: direction is
 *   centre − tap point, cone up to ±30°.
 * - r = tap distance / outer-border radius (outer diameter 75% of
 *   width, radius 37.5%), clamped 0..1.
 *   centre (r→0): more particles, ±30° diffuse cone, slow, meandering.
 *   edge   (r→1): fewer, ±8° concentrated cone, ~2.7× velocity, straight.
 * - Total scales with the outer border: base count is proportional
 *   to outer diameter as a fraction of screen width.
 *   count = round(48 × outerDiameterFraction × (1 − 0.68r))
 *   At 75%: centre 36, mid (r=.5) 24, edge 12.
 * - Outside the border: no progress (unchanged) and only a minimal
 *   3-particle edge burst — never centre-like emission.
 */

export const FLASH_P_FIRST = 1;
export const PASSIVE_PER_BEAT_OLD = 5;
export const PASSIVE_PER_BEAT = 3.75; // 25% less, via 3 + 75% chance of 1
export const PARTICLE_CAP = 220;

export function flashProbability(tapNumber: number): number {
  const n = Math.max(1, Math.floor(tapNumber) || 1);
  return FLASH_P_FIRST * Math.pow(0.5, n - 1);
}

export interface TapBurstModel {
  r: number;
  count: number;
  coneHalfDeg: number;
  velocityPxPerSec: number;
  meander: number; // 1 centre → 0.15 edge
  directionRad: number;
  outside: boolean;
}

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function tapBurstModel(args: {
  /** Tap offset from centre in px; null = keyboard/centre-like. */
  dx: number | null;
  dy: number | null;
  viewportWidth: number;
  /** Outer border diameter as % of width (75 accepted). */
  outerDiameterPercent?: number;
  /** Direction used at exact centre / keyboard. */
  fallbackDirectionRad?: number;
}): TapBurstModel {
  const outerFraction = Math.max(0.05, (args.outerDiameterPercent ?? 75) / 100);
  const outerRadiusPx = (Math.max(1, args.viewportWidth) * outerFraction) / 2;
  const dist = args.dx === null || args.dy === null
    ? 0
    : Math.hypot(args.dx, args.dy);
  const outside = dist > outerRadiusPx;
  const r = clamp01(dist / outerRadiusPx);
  // Opposite side: direction from tap point through centre, onward.
  const directionRad = dist < 2
    ? (args.fallbackDirectionRad ?? Math.random() * Math.PI * 2)
    : Math.atan2(-(args.dy ?? 0), -(args.dx ?? 0));
  const count = outside
    ? 3
    : Math.max(4, Math.round(48 * outerFraction * (1 - 0.68 * r)));
  return {
    r,
    count,
    coneHalfDeg: lerp(30, 8, r),
    velocityPxPerSec: lerp(55, 150, r),
    meander: lerp(1, 0.15, r),
    directionRad,
    outside,
  };
}

/** Passive count for one heartbeat: averages PASSIVE_PER_BEAT. */
export function passiveEmissionCount(random: number = Math.random()): number {
  return 3 + (random < 0.75 ? 1 : 0);
}
