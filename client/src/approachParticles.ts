/**
 * Opening Approach (dark room) rainbow sparkles + tap flash.
 *
 * Flash: no whole-screen flash every tap. The flash chance
 * diminishes per physical tap — 100%, 50%, 25%, 12.5%, then 0 —
 * so it gives unmissable feedback the first few taps, adds to the
 * mystery, and then never flashes again this attempt. The count
 * resets on death / fresh approach, never on a substage change.
 *
 * Sparkles are dynamic and tap-rate driven:
 * - Passive (untouched): virtually none at first — an expected
 *   ~0.04 per heartbeat at progress 0, rising quadratically with
 *   approach progress to ~1.14/beat at the podium. They spawn
 *   only in the top-centred 90° arc above the dot (straight up
 *   ±45°), on a ~30px ring around the centre, and trend quickly
 *   to floating directly upwards.
 * - Tap ejection: a noticeably larger burst flies out across the
 *   whole top 180° (straight up ±90°, the upper half-plane),
 *   also starting on the ~30px ring. They trend to straight up
 *   more slowly than passive sparkles, so the wider arc spreads
 *   them further before they turn upward, and they live longer.
 * - Rate: the more taps per second over the trailing 3 seconds,
 *   the more sparkles each tap ejects
 *   (count = round((8 + 6 × tps₃) × (1 − 0.5r)), capped; centre
 *   taps still eject the most, outside-the-border taps only a
 *   minimal 3).
 * - Sustain: once a tap rate has been held for 3s its rate is
 *   snapshotted as the baseline. While the trailing-3s rate stays
 *   at ≥90% of that baseline the sustain clock keeps running:
 *   from 3s to 15s (12s more) the sparkles grow larger
 *   (size ×1 → ×2.6); then for every 15s maintained they step up
 *   in brightness and rotational (spin) velocity — tiers at
 *   15s / 30s / 45s / 60s, capped at 1 minute. Dropping below
 *   90% of baseline breaks the streak and re-measures from the
 *   next taps.
 * - Hue is mapped across the spawn arc (red at one edge through
 *   the rainbow to violet at the other, with jitter), so a burst
 *   reads as a rainbow fan rather than random confetti.
 *
 * Ripples originate at the tap location, not the target: a
 * relatively localised wavefront expanding to at most ¼ of the
 * phone height, so a tap farther than that from the target can
 * never reach it. The invisible award rings interact with the
 * wavefront where they cross: solid ring shimmers and blocks,
 * but each ring has holes every 5% of its circumference (the
 * middle 40% of each 18° segment is open) where the ripple
 * passes through with a rainbow glint.
 */

export const PARTICLE_CAP = 380;

/** Flash chance by physical tap number this attempt: 1, ½, ¼, ⅛, 0… */
export function flashProbability(tapNumber: number): number {
  const n = Math.max(1, Math.floor(tapNumber) || 1);
  return n >= 5 ? 0 : Math.pow(0.5, n - 1);
}

/** Sparkles spawn on a ring about 30px from the target centre. */
export const SPARKLE_SPAWN_RADIUS_MIN_PX = 27;
export const SPARKLE_SPAWN_RADIUS_MAX_PX = 33;
/** Passive arc: top-centred 90° (straight up ±45°). */
export const PASSIVE_ARC_HALF_ANGLE_RAD = Math.PI / 4;
/** Tap arc: top 180° (straight up ±90°, the upper half-plane). */
export const TAP_ARC_HALF_ANGLE_RAD = Math.PI / 2;
/** Ripples start at the tap point and expand to at most ¼ phone height. */
export const RIPPLE_START_RADIUS_PX = 6;
export const RIPPLE_MAX_HEIGHT_FRACTION = 0.25;
export const RIPPLE_SPEED_PX_PER_SEC = 260;

export function rippleMaxRadiusPx(viewportHeight: number): number {
  return Math.max(0, viewportHeight) * RIPPLE_MAX_HEIGHT_FRACTION;
}

/** A tap farther than ¼ phone height from the target cannot reach it. */
export function rippleReachesTarget(
  tapDistancePx: number,
  viewportHeight: number,
): boolean {
  return tapDistancePx <= rippleMaxRadiusPx(viewportHeight);
}

/**
 * Invisible award-ring holes: one hole every 5% of circumference
 * (20 segments of 18°), the middle 40% of each segment open,
 * phase-offset per ring so holes don't line up radially.
 */
export const RING_HOLE_SEGMENT_FRACTION = 0.05;
export const RING_HOLE_OPEN_FRACTION = 0.4;

export function ringHoleAt(angleRad: number, ringIndex: number): boolean {
  const segment = RING_HOLE_SEGMENT_FRACTION * Math.PI * 2;
  const offset = ringIndex * segment * 0.37;
  const within = (((angleRad + offset) % segment) + segment) % segment;
  const frac = within / segment;
  const margin = (1 - RING_HOLE_OPEN_FRACTION) / 2;
  return frac >= margin && frac <= 1 - margin;
}

/**
 * Expected passive sparkles per heartbeat at approach progress p:
 * virtually none at first (0.04/beat ≈ one per ~24s), rising
 * quadratically as she approaches. Stochastic rounding turns the
 * expectation into an integer count per beat.
 */
export function passiveExpectedPerBeat(progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  return 0.04 + 1.1 * p * p;
}

export function passiveEmissionCount(
  progress: number,
  random: number = Math.random(),
): number {
  const expected = passiveExpectedPerBeat(progress);
  return Math.floor(expected) + (random < expected - Math.floor(expected) ? 1 : 0);
}

/** Taps per second over the trailing 3-second window (now−3, now]. */
export function tapsPerSecond(tapTimes: readonly number[], now: number): number {
  let count = 0;
  for (let i = tapTimes.length - 1; i >= 0; i--) {
    const at = tapTimes[i]!;
    if (at > now) continue;
    if (at <= now - 3) break;
    count += 1;
  }
  return count / 3;
}

export interface SparkleSustainState {
  /** When the current continued-rate streak began, or null. */
  streakStart: number | null;
  /** Rate snapshotted at 3s into the streak, or null while measuring. */
  baselineTps: number | null;
  /** Seconds the rate has been continued (0 when no streak). */
  sustainSec: number;
  lastTapAt: number | null;
}

export const emptySparkleSustain = (): SparkleSustainState => ({
  streakStart: null,
  baselineTps: null,
  sustainSec: 0,
  lastTapAt: null,
});

/** A measuring streak dies if taps pause longer than this. */
export const SUSTAIN_MEASURE_GAP_SEC = 1.5;
/** Seconds of continued rate before the baseline is snapshotted. */
export const SUSTAIN_BASELINE_SEC = 3;
/** Fraction of baseline that must be maintained. */
export const SUSTAIN_KEEP_FRACTION = 0.9;

/**
 * Advance the sustain state machine. Call on every tap (with
 * `tapped: true`) and once per frame (so breaks and growth are
 * seen between taps). `tps` is the trailing-3s rate at `now`.
 */
export function advanceSparkleSustain(
  state: SparkleSustainState,
  now: number,
  tps: number,
  tapped: boolean,
): SparkleSustainState {
  let { streakStart, baselineTps, lastTapAt } = state;
  if (tapped) {
    // A pause longer than the measure gap before the baseline is
    // set means this tap starts a fresh measurement, not a rate.
    if (
      baselineTps === null && lastTapAt !== null &&
      now - lastTapAt > SUSTAIN_MEASURE_GAP_SEC
    ) {
      streakStart = now;
    }
    if (streakStart === null) streakStart = now;
    lastTapAt = now;
  }
  if (streakStart === null) return emptySparkleSustain();
  const elapsed = now - streakStart;
  if (baselineTps === null) {
    // Still measuring the first 3s: a long pause is not a rate.
    if (lastTapAt === null || now - lastTapAt > SUSTAIN_MEASURE_GAP_SEC) {
      return tapped
        ? { streakStart: now, baselineTps: null, sustainSec: 0, lastTapAt: now }
        : emptySparkleSustain();
    }
    if (elapsed >= SUSTAIN_BASELINE_SEC) {
      if (tps < 0.5) {
        // Too sparse to call a rate; re-measure from here.
        return { streakStart: now, baselineTps: null, sustainSec: 0, lastTapAt };
      }
      baselineTps = tps;
    }
    return { streakStart, baselineTps, sustainSec: elapsed, lastTapAt };
  }
  if (tps >= SUSTAIN_KEEP_FRACTION * baselineTps) {
    return { streakStart, baselineTps, sustainSec: elapsed, lastTapAt };
  }
  // Rate dropped below 90% of baseline: streak broken. If she is
  // still tapping, a fresh 3s measurement starts from now.
  const stillTapping = lastTapAt !== null && now - lastTapAt <= SUSTAIN_MEASURE_GAP_SEC;
  return stillTapping
    ? { streakStart: now, baselineTps: null, sustainSec: 0, lastTapAt }
    : emptySparkleSustain();
}

export interface SparkleSustainMultipliers {
  /** Size scale: ×1 until 3s, growing to ×2.6 by 15s, then held. */
  sizeScale: number;
  /** Brightness steps: tiers at 15/30/45/60s, capped at 1 minute. */
  brightnessScale: number;
  /** Rotational velocity of the sparkle star, rad/s. */
  spinRadPerSec: number;
  /** 0 before 15s, then 1..4 at each 15s tier up to 60s. */
  tier: number;
}

export function sparkleSustainMultipliers(sustainSec: number): SparkleSustainMultipliers {
  const s = Math.max(0, sustainSec);
  const growth = Math.min(1, Math.max(0, (s - 3) / 12));
  const tier = s < 15 ? 0 : Math.min(4, Math.floor(s / 15));
  return {
    sizeScale: 1 + 1.6 * growth,
    brightnessScale: 1 + 0.45 * tier,
    spinRadPerSec: 0.6 + 1.5 * tier,
    tier,
  };
}

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export interface TapBurstModel {
  r: number;
  count: number;
  tapsPerSecond: number;
  /** Initial outward speed along the spawn angle, px/s. */
  outwardVelocityPxPerSec: number;
  /** Immediate upward bias added at spawn, px/s. */
  upwardBiasPxPerSec: number;
  /** Terminal upward float speed they trend toward, px/s. */
  riseSpeedPxPerSec: number;
  /** Rate (1/s) of trending from outward flight to straight up. */
  alignRatePerSec: number;
  meander: number; // 1 centre → 0.15 edge
  arcHalfAngleRad: number;
  spawnRadiusMinPx: number;
  spawnRadiusMaxPx: number;
  lifeMinSec: number;
  lifeMaxSec: number;
  rippleCount: number;
  rippleStartRadiusPx: number;
  /** Localised reach: ¼ of phone height from the tap point. */
  rippleMaxRadiusPx: number;
  rippleDurationSec: number;
  rippleAlpha: number;
  outside: boolean;
}

export function tapBurstModel(args: {
  /** Tap offset from centre in px; null = keyboard/centre-like. */
  dx: number | null;
  dy: number | null;
  viewportWidth: number;
  viewportHeight?: number;
  /** Outer border diameter as % of width (75 accepted). */
  outerDiameterPercent?: number;
  /** Award earned by this tap; scales ripple count. */
  award?: number;
  /** Taps per second over the trailing 3s, including this tap. */
  tapsPerSecond?: number;
}): TapBurstModel {
  const outerFraction = Math.max(0.05, (args.outerDiameterPercent ?? 75) / 100);
  const outerRadiusPx = (Math.max(1, args.viewportWidth) * outerFraction) / 2;
  const dist = args.dx === null || args.dy === null
    ? 0
    : Math.hypot(args.dx, args.dy);
  const outside = dist > outerRadiusPx;
  const r = clamp01(dist / outerRadiusPx);
  const tps = Math.max(0, args.tapsPerSecond ?? 0);
  // More taps/sec over the last 3s → more ejected per tap; centre
  // taps eject the most. 1 tap alone ≈10, sustained 3tps ≈26,
  // 5tps ≈38 at centre (before the cap).
  const count = outside
    ? 3
    : Math.min(44, Math.max(4, Math.round((8 + 6 * tps) * (1 - 0.5 * r))));
  const award = args.award ?? (outside ? 0 : r <= 0.04 ? 2 : r <= 0.2 ? 0.5 : 0.1);
  return {
    r,
    count,
    tapsPerSecond: tps,
    outwardVelocityPxPerSec: outside ? 34 : lerp(52, 84, r),
    upwardBiasPxPerSec: outside ? 14 : lerp(20, 12, r),
    riseSpeedPxPerSec: outside ? 38 : lerp(54, 42, r),
    // Slow trend to straight up: the wide 180° fan spreads first.
    alignRatePerSec: outside ? 0.8 : lerp(0.55, 0.42, r),
    meander: lerp(1, 0.15, r),
    arcHalfAngleRad: TAP_ARC_HALF_ANGLE_RAD,
    spawnRadiusMinPx: SPARKLE_SPAWN_RADIUS_MIN_PX,
    spawnRadiusMaxPx: SPARKLE_SPAWN_RADIUS_MAX_PX,
    lifeMinSec: 1.8,
    lifeMaxSec: 3.0,
    rippleCount: outside ? 1 : award >= 2 ? 3 : award >= 0.5 ? 2 : 1,
    rippleStartRadiusPx: RIPPLE_START_RADIUS_PX,
    rippleMaxRadiusPx: rippleMaxRadiusPx(args.viewportHeight ?? args.viewportWidth * 2),
    rippleDurationSec:
      rippleMaxRadiusPx(args.viewportHeight ?? args.viewportWidth * 2) /
      RIPPLE_SPEED_PX_PER_SEC,
    rippleAlpha: outside ? 0.2 : lerp(0.58, 0.3, r),
    outside,
  };
}

/** Passive spawn motion: narrow arc, quick trend to straight up. */
export const PASSIVE_SPARKLE_MOTION = {
  arcHalfAngleRad: PASSIVE_ARC_HALF_ANGLE_RAD,
  outwardVelocityPxPerSec: 22,
  upwardBiasPxPerSec: 16,
  riseSpeedPxPerSec: 38,
  alignRatePerSec: 1.8,
  lifeMinSec: 1.4,
  lifeMaxSec: 2.4,
} as const;

export interface VisualSpawnSample {
  angleRad: number;
  radiusPx: number;
  offsetX: number;
  offsetY: number;
  vx: number;
  vy: number;
  alignRatePerSec: number;
  riseSpeedPxPerSec: number;
  /** Rainbow hue mapped across the arc, red → violet, plus jitter. */
  hue: number;
}

/**
 * One sparkle spawn: angle uniform in the top-centred arc
 * (straight up ± arcHalfAngle), radius on the ~30px ring,
 * velocity outward along the angle plus an upward bias. The
 * align/rise pair then trends the flight to directly upwards —
 * fast for passive sparkles, slow for tap ejections.
 * `random` is injectable so Dev checks can seed it.
 */
export function sampleVisualSpawn(args: {
  random?: () => number;
  arcHalfAngleRad: number;
  outwardVelocityPxPerSec: number;
  upwardBiasPxPerSec: number;
  alignRatePerSec: number;
  riseSpeedPxPerSec: number;
}): VisualSpawnSample {
  const random = args.random ?? Math.random;
  const u = random() * 2 - 1; // −1 left edge … +1 right edge of arc
  const angleRad = -Math.PI / 2 + u * args.arcHalfAngleRad;
  const radiusPx =
    SPARKLE_SPAWN_RADIUS_MIN_PX +
    (SPARKLE_SPAWN_RADIUS_MAX_PX - SPARKLE_SPAWN_RADIUS_MIN_PX) * random();
  const outward = args.outwardVelocityPxPerSec * (0.65 + random() * 0.7);
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  return {
    angleRad,
    radiusPx,
    offsetX: cos * radiusPx,
    offsetY: sin * radiusPx,
    vx: cos * outward,
    vy: sin * outward - args.upwardBiasPxPerSec * (0.7 + random() * 0.6),
    alignRatePerSec: args.alignRatePerSec * (0.8 + random() * 0.4),
    riseSpeedPxPerSec: args.riseSpeedPxPerSec * (0.8 + random() * 0.45),
    hue: ((u + 1) / 2) * 300 + (random() * 2 - 1) * 18,
  };
}
