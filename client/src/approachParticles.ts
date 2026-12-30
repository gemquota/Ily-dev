/**
 * Opening Approach (dark room) rainbow sparkles.
 *
 * No screen flash on tap (Dayne: disabled — the old
 * 100/50/25/12.5/0% tap-flash decay is gone; flashProbability
 * stays exported returning 0 so checks assert it stays off).
 *
 * Sparkles are dynamic and tap-rate driven, and deliberately
 * sparse, small and faint (Dayne): roughly half as many as
 * before, both passively and per tap, at about half the size
 * and half the opacity. What few there are spread out as they
 * climb until, by the very top, they basically cover the full
 * width of the screen (shimmerSpreadTargetX /
 * shimmerSpreadDriftPxPerSec: each shimmer's arc position maps
 * to a target x across the width, left hues ending left, right
 * hues right, and its horizontal velocity trends to the drift
 * that lands it there as it reaches the top).
 * - Passive (untouched): virtually none at first — an expected
 *   ~0.02 per heartbeat at progress 0, rising quadratically with
 *   approach progress to ~0.47/beat at the podium. They spawn
 *   only in the top-centred 90° arc above the dot (straight up
 *   ±45°), on a ~30px ring around the centre, and trend quickly
 *   to floating directly upwards while drifting out to their
 *   full-width target.
 * - Tap ejection: a noticeably larger burst flies out across the
 *   whole top 180° (straight up ±90°, the upper half-plane),
 *   also starting on the ~30px ring. They trend to straight up
 *   more slowly than passive sparkles, so the wider arc spreads
 *   them further before they turn upward, and they live longer.
 * - Rate: the more taps per second over the trailing 3 seconds,
 *   the more sparkles each tap ejects
 *   (count = round((4 + 3 × tps₃) × (1 − 0.5r)), capped; centre
 *   taps still eject the most, outside-the-border taps only a
 *   minimal 1).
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
 * - Each shimmer is a crumpled faceted leaf/paper scrap
 *   (makeShimmerShape): 5–9 triangular faces at many angles,
 *   variable elongation/crumple/pointedness, rainbow hue spread
 *   across its faces. It tumbles in 3D (per-axis angular
 *   velocities, sustain tiers speed the tumble) and each face
 *   is lit by its rotated normal — diffuse shading plus a
 *   specular spike, so faces sparkle as they catch the light
 *   and go dark as they turn away. Life is sized from spawn
 *   height, rise speed and the align lag while vertical
 *   velocity trends up to the rise speed
 *   (shimmerTravelLifeSec), so shimmers reach the very top of
 *   the screen — still visible — before fading as they cross
 *   the top edge.
 * - Speed (Dayne: the shimmer needs to move 4× as fast): every
 *   translational speed is quadrupled (SHIMMER_SPEED_MULTIPLIER)
 *   — outward ejection, upward bias, terminal rise, align rate,
 *   spread drift, flow current/updraft and stream timing — so
 *   the same trajectories and full-width spread landing play out
 *   in a quarter of the time (life ~2–4s, still reaching the
 *   very top). Counts, sizes, opacity and tumble are unchanged.
 * - Flow (Dayne: make the shimmer flow more): shimmers ride a
 *   shared, slowly evolving current (shimmerFlowInto) instead
 *   of each fluttering on its own clock — a coherent sway/bob
 *   offset plus a small sideways current and gentle updraft,
 *   all functions of position and time, so neighbours stream
 *   together and the whole field bends like leaves on water.
 *   The offset is bounded (±18px sway) and the current
 *   oscillates, so the full-width spread landing is preserved.
 *   Tap ejections also stream out over ~0.05s
 *   (shimmerStreamDelaySec) rather than appearing as one clump.
 *   The renderer is allocation-free per frame (one rotation
 *   matrix per shimmer, scratch buffers, no shadowBlur) and
 *   the canvas resolution adapts to hold frame rate.
 *
 * Ripples originate at the tap location, not the target: a
 * relatively localised wavefront expanding to at most ¼ of the
 * phone height, so a tap farther than that from the target can
 * never reach it. The ripple itself is one solid line — never
 * dashed or dimmed into segments. The award rings stay
 * invisible: the wavefront actually bounces off them. Each ray
 * of the wavefront reflects off solid ring (angle in = angle
 * out about the ring's radial normal) and only passes where a
 * ring has a gap — a 2.5% gap every 7.5% of circumference
 * (5% solid between gaps; tiled as 13 gaps so the pattern
 * closes exactly around the ring: 7.69% spacing, 32.5%
 * open), adjacent rings offset by half a cycle
 * so gaps never line up into a straight radial channel.
 * Nothing is
 * drawn on the ring itself: no shimmer, no glint, no reveal.
 * You read the ring only from how the ripple folds back.
 * Ripples are faster again (100px/s, back up from the
 * 10px/s creep — a full ¼-height path takes ~2.1s on an
 * 844px-tall phone), faint and thin, and their colour/opacity
 * is crowd-driven (rippleCrowdStyle): a lone ripple starts
 * virtually transparent and greyscale (0% saturation, ~10% of
 * its already-faint peak alpha), and every ripple on screen
 * gains colour and opacity as more ripples join it, reaching
 * full colour at RIPPLE_CROWD_FULL_COUNT on screen — then
 * drains back toward grey as they expire.
 *
 * Streak merge (Dayne): taps landing within the ripple's hold
 * window of the previous tap combine into the same ripple
 * instead of spawning a new one. The combined ripple stays at
 * its minimum radius while the streak is alive, and each
 * merged tap charges it (charge += the tap's ripple weight,
 * 1–3 by award — the old staggered echoes folded into one
 * ripple). Charge raises its thickness, colour and brightness
 * strongly but its eventual speed only slightly
 * (rippleStreakStyle: ×1.5 at most, down from ×6); when the
 * streak breaks (a gap longer than the hold window) the
 * ripple is released from minimum radius at its charged
 * speed.
 *
 * The ripple is NOT visually linked to the border tap-combo
 * bar — no tether, and it keeps its own colour. Instead the
 * time before release is shown on the bar itself: a bright
 * shimmer drops from the bar's highest filled point (the fill
 * frontier — top centre at a full bar) down both branches to
 * the bottom centre at eight times the hold-window rate —
 * eight passes per hold (4× the previous two-pass drop), the
 * last arriving exactly when the ripple releases, an
 * iridescent rainbow sheen line passing
 * through it as it falls; every merged tap restarts it from
 * the new frontier. A higher bar means a longer shimmer
 * journey and so a longer hold window (rippleHoldWindowMs:
 * 350ms at an empty bar → 1600ms at a full one), letting the
 * ripple build more before it must release.
 *
 * Frozen satellites (Dayne): a ripple collects them as its
 * own streak builds — the first frozen second ripple spawns
 * at 20 combo merged into this ripple, another every further
 * 20, drawn up to 5 (rippleFrozenCount: 20/40/60/80/100
 * streak taps → 1–5 drawn; scoring satellites keep counting
 * past the visual cap, rippleFrozenScoringCount). A fresh
 * ripple always starts with none,
 * however high the border bar already is: the bar's height
 * sets the hold window, not the satellite count. They sit
 * at fixed path offsets around the main ripple while it is
 * held and travel locked at those offsets when it releases,
 * fainter and thinner the further out they sit.
 */

/**
 * Per-array shimmer cap. Lowered from 520: emission is roughly
 * halved (passive and per tap), and at 4× speed lives are only
 * ~2–4s, so far fewer accumulate before the oldest are shed.
 */
export const PARTICLE_CAP = 300;

/**
 * Shimmer size/opacity, roughly halved (Dayne: smaller and
 * fainter). Size is the unit-space scale of the faceted scrap
 * before the sustain size multiplier and Dev glimmer size.
 */
export const PASSIVE_SHIMMER_SIZE_MIN = 0.85;
export const PASSIVE_SHIMMER_SIZE_SPAN = 1.25;
export const TAP_SHIMMER_SIZE_MIN = 1.05;
export const TAP_SHIMMER_SIZE_SPAN = 1.55;
/** Rare larger scrap: 5% chance, ×1.55 (was 8%, ×1.9). */
export const SHIMMER_LARGE_CHANCE = 0.05;
export const SHIMMER_LARGE_SCALE = 1.55;
/** Per-particle alpha scale (was passive 0.75, tap 1.3). */
export const PASSIVE_SHIMMER_ALPHA = 0.38;

/**
 * Shimmer translational speed multiplier (Dayne: move 4× as
 * fast). Applied to ejection/bias/rise/align speeds, the spread
 * drift clamp, flow current/updraft (and its clock), stream
 * timing and the travel-life bounds, so paths and the
 * full-width top landing are preserved at four times the pace.
 */
export const SHIMMER_SPEED_MULTIPLIER = 4;
export const TAP_SHIMMER_ALPHA = 0.62;

/** Screen-flash chance on tap: disabled (Dayne), always 0. */
export function flashProbability(_tapNumber: number): number {
  return 0;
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
/** Wavefront speed: 100px/s — faster again (Dayne:
 * 260 → 160 → 100 → 10 → back to 100). A full ¼-height path
 * takes ~2.1s on an 844px-tall phone, so ripples sweep
 * outward and bounce off the invisible rings at a readable
 * pace while tapping. */
export const RIPPLE_SPEED_PX_PER_SEC = 100;

/** Thin solid line: 1.4px at birth tapering to 0.35px (was
 * 2.9 → 0.7px). */
export const RIPPLE_LINE_WIDTH_START_PX = 1.4;
export const RIPPLE_LINE_WIDTH_END_PX = 0.35;

/** On-screen ripple count at which colour/opacity max out. */
export const RIPPLE_CROWD_FULL_COUNT = 12;

export interface RippleCrowdStyle {
  /** 0 = lone ripple … 1 = RIPPLE_CROWD_FULL_COUNT or more. */
  crowd: number;
  /** 0% (greyscale) alone → 95% at full crowd. */
  saturationPercent: number;
  /** Duller grey alone, brighter as colour arrives. */
  lightnessPercent: number;
  /** Fraction of the ripple's peak alpha: ~0.1 alone
   * (virtually transparent) → 1 at full crowd. */
  alphaScale: number;
}

/**
 * Colour/opacity from how many ripples are on screen right
 * now. Applied live per frame to every ripple, so existing
 * ripples colour up as more appear and drain back to faint
 * grey as the screen empties. A single tap's 1–3 staggered
 * ripples stay near-grey and barely there; sustained tapping
 * (which the 100px/s wavefront sustains while tapping keeps
 * fresh ripples coming) brings the colour in and keeps it
 * there.
 */
export function rippleCrowdStyle(liveCount: number): RippleCrowdStyle {
  const count = Math.max(0, Math.floor(liveCount) || 0);
  const crowd = Math.min(
    1,
    Math.max(0, (count - 1) / (RIPPLE_CROWD_FULL_COUNT - 1)),
  );
  const eased = Math.pow(crowd, 1.15);
  return {
    crowd,
    saturationPercent: 95 * eased,
    lightnessPercent: 60 + 14 * eased,
    alphaScale: 0.1 + 0.9 * eased,
  };
}

/**
 * Base streak merge window: a tap landing within the hold
 * window of the previous tap combines into the same ripple
 * (held at minimum radius, charging) instead of spawning its
 * own. The window is this base at an empty combo bar and
 * grows with the bar's height (rippleHoldWindowMs), so a
 * higher bar lets the ripple build more. 350ms ≈ faster than
 * ~2.9 taps/s sustained; ordinary paced tapping at a low bar
 * still gets one ripple per tap, released after the window
 * lapses (at 100px/s the base hold costs ~35px of travel).
 */
export const RIPPLE_MERGE_WINDOW_MS = 350;
/** Hold window at a full combo bar (frontier at top centre). */
export const RIPPLE_HOLD_MAX_MS = 1600;

/**
 * Fraction of one combo-bar branch's path that is filled, by
 * total combo units. Segment boundaries mirror TapCombo
 * (bottom 20 + sides 40 + top 100 = 160); the weights mirror
 * a phone branch's geometry (half-width ≈ 0.16 of the branch
 * path, height ≈ 0.68, top half-width ≈ 0.16), so the
 * fraction tracks how far the shimmer must travel from the
 * bar's highest filled point back down to the bottom centre.
 */
export function comboFilledPathFraction(totalUnits: number): number {
  const total = Math.min(160, Math.max(0, totalUnits));
  const bottom = Math.min(total, 20) / 20;
  const sides = Math.min(Math.max(total - 20, 0), 40) / 40;
  const top = Math.min(Math.max(total - 60, 0), 100) / 100;
  return 0.16 * bottom + 0.68 * sides + 0.16 * top;
}

/**
 * How long a ripple is held at minimum radius after the
 * latest tap before it releases — the window the bright
 * release shimmer drops through twice (frontier → bottom
 * centre at double rate, second pass arriving at release). A higher bar means
 * a longer journey and a longer build window: 350ms empty,
 * ~550ms with the bottom filled, 1400ms with the sides
 * filled, 1600ms at a full bar.
 */
export function rippleHoldWindowMs(
  comboTotalUnits: number,
  holdBonusMs = 0,
): number {
  return Math.round(
    RIPPLE_MERGE_WINDOW_MS + Math.max(0, holdBonusMs) +
      (RIPPLE_HOLD_MAX_MS - RIPPLE_MERGE_WINDOW_MS) *
        comboFilledPathFraction(comboTotalUnits),
  );
}

/** Streak combo (taps merged into one ripple) at which the
 *  first frozen satellite ripple appears. */
export const RIPPLE_FROZEN_FIRST_COMBO = 20;
/** One more frozen satellite per this much further streak combo. */
export const RIPPLE_FROZEN_COMBO_STEP = 20;
/** Most frozen satellites drawn around a ripple (visual cap
 *  only — scoring satellites keep collecting uncapped,
 *  rippleFrozenScoringCount). */
export const RIPPLE_FROZEN_MAX = 5;
/** Path offset of each frozen satellite from the one inside it. */
export const RIPPLE_FROZEN_OFFSET_PX = 10;

/**
 * Frozen satellite ripples DRAWN around the main ripple, by
 * the combo built into this ripple's own streak (taps merged
 * into it): the first spawns at 20, another every further 20,
 * visual cap 5 (reached at 100; Frozen II draws 6).
 * Deliberately NOT the border bar's total — a fresh ripple
 * starts with none even at a full bar, then collects one per
 * 20 as its streak grows. They sit frozen at
 * RIPPLE_FROZEN_OFFSET_PX path offsets around the main ripple
 * while it builds and travel locked at those offsets when it
 * releases. Scoring satellites (rippleFrozenScoringCount)
 * use the same cadence with no cap: scoring keeps building
 * toward the frozen soft ceiling (+33% zero upgrades) long
 * after the drawing saturates.
 */
export function rippleFrozenCount(
  streakTaps: number,
  stepTaps: number = RIPPLE_FROZEN_COMBO_STEP,
  max: number = RIPPLE_FROZEN_MAX,
): number {
  const total = Math.max(0, Math.floor(streakTaps) || 0);
  const step = Math.max(1, Math.floor(stepTaps) || RIPPLE_FROZEN_COMBO_STEP);
  if (total < step) return 0;
  return Math.min(Math.max(0, Math.floor(max) || 0), Math.floor(total / step));
}

/**
 * Scoring frozen satellites: one per step of streak taps,
 * uncapped. At streak 100/200/400 that is 5/10/20
 * satellites paying +19/+27/+32% toward the +33% frozen
 * ceiling (zero upgrades), while only 5 are ever drawn.
 */
export function rippleFrozenScoringCount(
  streakTaps: number,
  stepTaps: number = RIPPLE_FROZEN_COMBO_STEP,
): number {
  const total = Math.max(0, Math.floor(streakTaps) || 0);
  const step = Math.max(1, Math.floor(stepTaps) || RIPPLE_FROZEN_COMBO_STEP);
  return Math.floor(total / step);
}

/** Charge at which a streak ripple maxes out (12 outer taps,
 *  or 4 bullseye taps at weight 3, inside the window chain). */
export const RIPPLE_STREAK_FULL_CHARGE = 12;

export interface RippleStreakStyle {
  /** 0 = single uncharged tap … 1 = full charge. */
  level: number;
  /** Line-width multiplier: ×1 → ×4. */
  thicknessMultiplier: number;
  /** Alpha multiplier on top of the crowd/streak alpha scale. */
  alphaMultiplier: number;
  /** Saturation floor (%): colour arrives with the streak
   *  even when the ripple is alone on screen. */
  saturationFloorPercent: number;
  /** Lightness boost (percentage points) for brightness. */
  lightnessBoostPercent: number;
  /** Release-speed multiplier on RIPPLE_SPEED_PX_PER_SEC:
   *  ×1 (100px/s) → ×1.5 (150px/s) at full charge. The speed
   *  effect is deliberately small (Dayne: lower it
   *  substantially — it was ×6); charge mostly buys
   *  thickness, colour and brightness, not pace. */
  speedMultiplier: number;
}

/**
 * Thickness / colour / brightness / speed from a combined
 * ripple's charge. Charge 1 (a lone tap) is exactly the old
 * ripple; every merged tap steps it up, maxing at
 * RIPPLE_STREAK_FULL_CHARGE.
 */
export function rippleStreakStyle(charge: number): RippleStreakStyle {
  const level = Math.min(
    1,
    Math.max(0, (Math.floor(charge) - 1) / (RIPPLE_STREAK_FULL_CHARGE - 1)),
  );
  return {
    level,
    thicknessMultiplier: 1 + 3 * level,
    alphaMultiplier: 1 + 1.4 * level,
    saturationFloorPercent: 95 * level,
    lightnessBoostPercent: 16 * level,
    speedMultiplier: 1 + 0.5 * Math.pow(level, 1.2),
  };
}

/**
 * Does a tap `gapMs` after the previous tap merge into its
 * ripple? The window is the held ripple's current hold window
 * (rippleHoldWindowMs at the latest tap's combo height);
 * defaults to the base window at an empty bar.
 */
export function rippleMergesWithPrevious(
  gapMs: number,
  windowMs: number = RIPPLE_MERGE_WINDOW_MS,
): boolean {
  return gapMs >= 0 && gapMs <= windowMs;
}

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
 * Invisible award-ring gaps (Dayne): a 2.5% gap every 7.5%
 * of circumference, with 5% of solid ring between gaps.
 * 7.5% does not divide the circle (13⅓ cycles would leave a
 * merged double-width gap at the seam), so it is tiled as
 * 13 gaps: cycle 1/13 ≈ 7.69% of circumference, solid
 * ≈5.19%, gap exactly 2.5%, 32.5% of the ring open.
 * Adjacent rings are offset by half a cycle, so a gap in
 * one ring faces solid ring in the next and gaps never line
 * up into a straight radial channel. The owner ◎ rings
 * display draws the same pattern (solid dash, 2.5% gap,
 * same per-ring offset).
 */
export const RING_GAP_COUNT = 13;
export const RING_CYCLE_FRACTION = 1 / RING_GAP_COUNT;
export const RING_GAP_FRACTION = 0.025;
export const RING_SOLID_FRACTION = RING_CYCLE_FRACTION - RING_GAP_FRACTION;
export const RING_OPEN_FRACTION = RING_GAP_COUNT * RING_GAP_FRACTION;

export function ringHoleAt(
  angleRad: number,
  ringIndex: number,
  gapFraction: number = RING_GAP_FRACTION,
): boolean {
  const cycle = RING_CYCLE_FRACTION;
  const solid = cycle - Math.min(cycle, Math.max(0, gapFraction));
  let phase = (angleRad / (Math.PI * 2) + ringIndex * (cycle / 2)) % cycle;
  if (phase < 0) phase += cycle;
  // Exact cycle boundaries (multiples of 1/13 of circumference)
  // start a solid stretch; keep float dust from flipping them.
  if (phase >= cycle - 1e-12) phase = 0;
  return phase >= solid - 1e-12;
}

/**
 * Reflected ripple wavefront. The ripple is traced as
 * RIPPLE_RAY_COUNT rays leaving the tap point; each ray travels
 * a total path capped by the ¼-phone-height reach (bounces
 * included), reflecting off every solid ring it meets and
 * passing only through ring holes. `ringRadiiPx` is
 * innermost-first, matching APPROACH_TARGET_RINGS order, so the
 * hole phase per ring matches ringHoleAt. The rings themselves
 * are never drawn — the bounce is the only evidence of them.
 *
 * Paths are traced once per ripple (at the tap) and sampled per
 * frame: a ray trapped bouncing inside a tiny inner ring crosses
 * it dozens of times, which is fine once but not every frame.
 * Sampling is deterministic in travelPx — same tap, same
 * wavefront, any fps.
 */
export const RIPPLE_RAY_COUNT = 360;
/** A ray trapped inside a tiny ring stops there rather than leak. */
export const RIPPLE_MAX_BOUNCES = 48;

export interface RippleWavefrontPoint {
  x: number;
  y: number;
  /** Solid-ring reflections this ray has made so far. */
  bounces: number;
}

/**
 * A ray's full piecewise path, vertices in travel order, packed
 * flat as [x, y, dist, bounces] per vertex — a centre tap's
 * rays bounce dozens of times, and packed numbers trace far
 * cheaper than a vertex object per crossing.
 */
export interface RippleRayPath {
  vertices: Float64Array;
}

function traceRippleRay(args: {
  originX: number;
  originY: number;
  centreX: number;
  centreY: number;
  angleRad: number;
  maxTravelPx: number;
  ringRadiiPx: readonly number[];
  ringGapFraction?: number;
}): RippleRayPath {
  let x = args.originX;
  let y = args.originY;
  let vx = Math.cos(args.angleRad);
  let vy = Math.sin(args.angleRad);
  let remaining = Math.max(0, args.maxTravelPx);
  let travelled = 0;
  let bounces = 0;
  const EPS = 0.02;
  const packed: number[] = [x, y, 0, bounces];
  // The rings are concentric, so the ray lives in one annulus and
  // can only meet its two boundaries next: `innerRing` (largest
  // ring inside the ray, -1 = none) and `outerRing` (smallest
  // ring outside it, length = none).
  const startDist = Math.sqrt((x - args.centreX) ** 2 + (y - args.centreY) ** 2);
  let innerRing = -1;
  let outerRing = args.ringRadiiPx.length;
  for (let ring = 0; ring < args.ringRadiiPx.length; ring++) {
    if (args.ringRadiiPx[ring]! <= startDist) innerRing = ring;
    else { outerRing = ring; break; }
  }
  // Each iteration either consumes the rest of the path or crosses
  // one ring, so the loop is bounded by crossings, not frames.
  for (let guard = 0; remaining > 0 && guard < 512; guard++) {
    // Nearest boundary crossing ahead of the ray.
    let hitT = Infinity;
    let hitRing = -1;
    const dx = x - args.centreX;
    const dy = y - args.centreY;
    const b = dx * vx + dy * vy;
    const dSq = dx * dx + dy * dy;
    for (const ring of [innerRing, outerRing]) {
      if (ring < 0 || ring >= args.ringRadiiPx.length) continue;
      const ringR = args.ringRadiiPx[ring]!;
      if (ringR <= 0) continue;
      const disc = b * b - (dSq - ringR * ringR);
      if (disc < 0) continue;
      const root = Math.sqrt(disc);
      // Smallest root strictly ahead; the crossing just made sits
      // at t≈0 behind the EPS advance and is excluded here.
      let t = -b - root;
      if (t <= EPS) t = -b + root;
      if (t > EPS && t < hitT) {
        hitT = t;
        hitRing = ring;
      }
    }
    if (hitRing < 0 || hitT > remaining) {
      x += vx * remaining;
      y += vy * remaining;
      travelled += remaining;
      remaining = 0;
      packed.push(x, y, travelled, bounces);
      break;
    }
    // Travel to the ring surface.
    x += vx * hitT;
    y += vy * hitT;
    travelled += hitT;
    remaining -= hitT;
    // Unit radial normal from the actual hit point (dividing by
    // the ring radius instead would let |v| drift off 1 by float
    // error each bounce, which the unit-speed intersection maths
    // then amplifies — badly, inside the tiny inner rings).
    const nLen = Math.sqrt((x - args.centreX) ** 2 + (y - args.centreY) ** 2) || 1;
    const nx = (x - args.centreX) / nLen;
    const ny = (y - args.centreY) / nLen;
    const dot = vx * nx + vy * ny;
    if (ringHoleAt(Math.atan2(ny, nx), hitRing, args.ringGapFraction)) {
      // Through the hole into the next annulus out or in.
      if (dot > 0) {
        innerRing = hitRing;
        outerRing = hitRing + 1;
      } else {
        outerRing = hitRing;
        innerRing = hitRing - 1;
      }
    } else {
      // Solid ring: reflect about the radial normal. The ring
      // stays invisible; only the wavefront turns back.
      if (bounces >= RIPPLE_MAX_BOUNCES) {
        packed.push(x, y, travelled, bounces);
        remaining = 0;
        break;
      }
      vx -= 2 * dot * nx;
      vy -= 2 * dot * ny;
      const vLen = Math.sqrt(vx * vx + vy * vy) || 1;
      vx /= vLen;
      vy /= vLen;
      bounces += 1;
    }
    packed.push(x, y, travelled, bounces);
    // Step just past the surface (through the hole, or back off
    // the solid ring) so the same crossing isn't found again.
    const step = Math.min(EPS, remaining);
    x += vx * step;
    y += vy * step;
    travelled += step;
    remaining -= step;
    packed.push(x, y, travelled, bounces);
  }
  return { vertices: Float64Array.from(packed) };
}

/** Trace every ray of a ripple once, at the tap. */
export function traceRippleWavefront(args: {
  originX: number;
  originY: number;
  centreX: number;
  centreY: number;
  maxTravelPx: number;
  ringRadiiPx: readonly number[];
  rayCount?: number;
  ringGapFraction?: number;
}): RippleRayPath[] {
  const rayCount = Math.max(8, Math.floor(args.rayCount ?? RIPPLE_RAY_COUNT));
  const paths: RippleRayPath[] = [];
  for (let i = 0; i < rayCount; i++) {
    paths.push(traceRippleRay({
      ...args,
      angleRad: (i / rayCount) * Math.PI * 2,
    }));
  }
  return paths;
}

/** Where one traced ray is after travelling `travelPx` of path. */
export function sampleRippleRay(
  path: RippleRayPath,
  travelPx: number,
): RippleWavefrontPoint {
  const v = path.vertices;
  const count = v.length / 4;
  const last = (count - 1) * 4;
  if (travelPx >= v[last + 2]!) {
    return { x: v[last]!, y: v[last + 1]!, bounces: v[last + 3]! };
  }
  // Binary search for the segment containing travelPx.
  let lo = 0;
  let hi = count - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (v[mid * 4 + 2]! <= travelPx) lo = mid;
    else hi = mid;
  }
  const from = lo * 4;
  const to = hi * 4;
  const span = v[to + 2]! - v[from + 2]!;
  const u = span > 0 ? (travelPx - v[from + 2]!) / span : 0;
  return {
    x: v[from]! + (v[to]! - v[from]!) * u,
    y: v[from + 1]! + (v[to + 1]! - v[from + 1]!) * u,
    bounces: v[from + 3]!,
  };
}

/** The full wavefront at `travelPx`: one point per ray, in order. */
export function sampleRippleWavefront(
  paths: readonly RippleRayPath[],
  travelPx: number,
): RippleWavefrontPoint[] {
  return paths.map((path) => sampleRippleRay(path, travelPx));
}

/**
 * Allocation-free wavefront sampling for the renderer: writes
 * [x, y] pairs into `out` (sized ≥ paths.length × 2) and
 * returns how many points were written. `stride` samples every
 * nth ray — the renderer raises it when many ripples share the
 * screen, bounding per-frame segment count (see
 * rippleRayStride). Same positions as sampleRippleWavefront.
 */
export function sampleRippleWavefrontInto(
  paths: readonly RippleRayPath[],
  travelPx: number,
  out: Float32Array,
  stride = 1,
): number {
  const step = Math.max(1, Math.floor(stride) || 1);
  let written = 0;
  for (let i = 0; i < paths.length; i += step) {
    const v = paths[i]!.vertices;
    const count = v.length / 4;
    const last = (count - 1) * 4;
    let x: number;
    let y: number;
    if (travelPx >= v[last + 2]!) {
      x = v[last]!;
      y = v[last + 1]!;
    } else {
      let lo = 0;
      let hi = count - 1;
      while (lo < hi - 1) {
        const mid = (lo + hi) >> 1;
        if (v[mid * 4 + 2]! <= travelPx) lo = mid;
        else hi = mid;
      }
      const from = lo * 4;
      const to = hi * 4;
      const span = v[to + 2]! - v[from + 2]!;
      const u = span > 0 ? (travelPx - v[from + 2]!) / span : 0;
      x = v[from]! + (v[to]! - v[from]!) * u;
      y = v[from + 1]! + (v[to + 1]! - v[from + 1]!) * u;
    }
    out[written * 2] = x;
    out[written * 2 + 1] = y;
    written += 1;
  }
  return written;
}

/**
 * Ray sampling stride from how many ripples (satellites
 * included) share the screen: full 360-ray resolution while
 * the crowd is small, then every 2nd / 3rd ray so a screen
 * full of creeping ripples cannot sink the frame rate. At
 * stride 3 the wavefront is still 120 segments — smooth at
 * ripple radii, folds included.
 */
export function rippleRayStride(liveCount: number): number {
  if (liveCount <= 14) return 1;
  if (liveCount <= 28) return 2;
  return 3;
}

/**
 * One ray's position after `travelPx` of path, traced on the
 * spot. For checks and one-offs; rendering traces once and
 * samples (traceRippleWavefront + sampleRippleWavefront).
 */
export function rippleWavefrontPoint(args: {
  originX: number;
  originY: number;
  centreX: number;
  centreY: number;
  angleRad: number;
  travelPx: number;
  ringRadiiPx: readonly number[];
  ringGapFraction?: number;
}): RippleWavefrontPoint {
  const path = traceRippleRay({ ...args, maxTravelPx: args.travelPx });
  return sampleRippleRay(path, args.travelPx);
}

/**
 * Expected passive sparkles per heartbeat at approach progress p:
 * virtually none at first (0.02/beat ≈ one per ~48s), rising
 * quadratically as she approaches to 0.47/beat — under half the
 * old 0.04 → 1.14. Stochastic rounding turns the expectation
 * into an integer count per beat.
 */
export function passiveExpectedPerBeat(progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  return 0.02 + 0.45 * p * p;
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
  /** Ripple reach multiplier (Ripple branch tier 2: 1.25). */
  rippleReachMultiplier?: number;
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
  // taps eject the most. Roughly halved (Dayne: less from
  // actively clicking): 1 tap alone ≈5, sustained 3tps ≈13,
  // 5tps ≈19 at centre (before the cap); outside only 1.
  const count = outside
    ? 1
    : Math.min(22, Math.max(2, Math.round((4 + 3 * tps) * (1 - 0.5 * r))));
  // Default award mirrors the halved, evenly spaced rings'
  // BASE awards (radii step 12.25% of width; r is distance /
  // outer radius, so ring boundaries sit at r = 0.02 / 0.347 /
  // 0.673 / 1). Callers normally pass the base award, never
  // the bonus-multiplied final award, so charge weight is by
  // ring, not by bonus.
  const award = args.award ?? (outside ? 0
    : r <= 0.02 ? 1.8
    : r <= 0.347 ? 0.66
    : r <= 0.673 ? 0.3
    : 0.12);
  return {
    r,
    count,
    tapsPerSecond: tps,
    // All speeds ×4 (SHIMMER_SPEED_MULTIPLIER): centre rise
    // 54→216px/s, edge 42→168px/s, outside 38→152px/s.
    outwardVelocityPxPerSec: (outside ? 34 : lerp(52, 84, r)) *
      SHIMMER_SPEED_MULTIPLIER,
    upwardBiasPxPerSec: (outside ? 14 : lerp(20, 12, r)) *
      SHIMMER_SPEED_MULTIPLIER,
    riseSpeedPxPerSec: (outside ? 38 : lerp(54, 42, r)) *
      SHIMMER_SPEED_MULTIPLIER,
    // Trend to straight up (×4 with everything else, so the
    // wide 180° fan spreads over the same path, faster).
    alignRatePerSec: (outside ? 0.8 : lerp(0.55, 0.42, r)) *
      SHIMMER_SPEED_MULTIPLIER,
    meander: lerp(1, 0.15, r),
    arcHalfAngleRad: TAP_ARC_HALF_ANGLE_RAD,
    spawnRadiusMinPx: SPARKLE_SPAWN_RADIUS_MIN_PX,
    spawnRadiusMaxPx: SPARKLE_SPAWN_RADIUS_MAX_PX,
    // Nominal range at phone heights; the actual life is sized
    // per shimmer from spawn height / rise speed so it reaches
    // the top (shimmerTravelLifeSec).
    lifeMinSec: 6.5 / SHIMMER_SPEED_MULTIPLIER,
    lifeMaxSec: 13 / SHIMMER_SPEED_MULTIPLIER,
    // Ripple charge weight by BASE award: bullseye/first-ring
    // taps charge 3, mid ring and keyboard (0.60) charge 2,
    // outer/outside 1. One ripple per tap/streak; merged taps
    // add their weight to the combined ripple, and the total
    // charge also pays a soft-ceiling progress bonus
    // (approachTarget).
    rippleCount: outside ? 1 : award >= 0.66 ? 3 : award >= 0.3 ? 2 : 1,
    rippleStartRadiusPx: RIPPLE_START_RADIUS_PX,
    rippleMaxRadiusPx: rippleMaxRadiusPx(args.viewportHeight ?? args.viewportWidth * 2) *
      (args.rippleReachMultiplier ?? 1),
    rippleDurationSec:
      rippleMaxRadiusPx(args.viewportHeight ?? args.viewportWidth * 2) *
      (args.rippleReachMultiplier ?? 1) / RIPPLE_SPEED_PX_PER_SEC,
    // Peak alpha, roughly halved (was 0.2 / 0.58→0.3): even at
    // full crowd a ripple is fainter than it used to be, and
    // rippleCrowdStyle scales it down to ~10% when alone.
    rippleAlpha: outside ? 0.08 : lerp(0.32, 0.16, r),
    outside,
  };
}

/** Passive spawn motion: narrow arc, quick trend to straight up. */
export const PASSIVE_SPARKLE_MOTION = {
  arcHalfAngleRad: PASSIVE_ARC_HALF_ANGLE_RAD,
  // ×4 speed (SHIMMER_SPEED_MULTIPLIER): rise 38→152px/s.
  outwardVelocityPxPerSec: 22 * SHIMMER_SPEED_MULTIPLIER,
  upwardBiasPxPerSec: 16 * SHIMMER_SPEED_MULTIPLIER,
  riseSpeedPxPerSec: 38 * SHIMMER_SPEED_MULTIPLIER,
  alignRatePerSec: 1.8 * SHIMMER_SPEED_MULTIPLIER,
  lifeMinSec: 6 / SHIMMER_SPEED_MULTIPLIER,
  lifeMaxSec: 12 / SHIMMER_SPEED_MULTIPLIER,
} as const;

export interface VisualSpawnSample {
  angleRad: number;
  /** Position across the spawn arc: −1 left edge … +1 right edge. */
  arcU: number;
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
    arcU: u,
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

/**
 * Crumpled shimmer geometry: a leaf / scrunched-paper scrap
 * made of triangular faces fanning from an offset centre to a
 * jittered ring. Every shimmer is variable — facet count,
 * elongation (round paper ball → long leaf), crumple depth
 * (how far faces tilt out of plane), pointedness (leaf taper)
 * and rainbow hue spread across its faces all vary per
 * shimmer. Points are in unit space (ring radius ~1, scaled
 * by the particle's size at draw time); z is crumple depth.
 */
export type ShimmerPoint = [number, number, number];

export interface ShimmerFacet {
  points: [ShimmerPoint, ShimmerPoint, ShimmerPoint];
  /** Unit face normal in shape space. */
  normal: ShimmerPoint;
  /** Rainbow offset from the shimmer's base hue, degrees. */
  hueOffset: number;
}

export interface ShimmerShape {
  facets: ShimmerFacet[];
  facetCount: number;
  /** Jointed-line skeleton (Dayne: rainbow particles as lines
   *  with joints, not dots): a bent chain of shape-space
   *  points through the scrap, drawn as rainbow segments
   *  with a node at each interior joint, tumbling with the
   *  facets. Empty for the prism shard, which is a crystal. */
  joints: ShimmerPoint[];
  /** 1 = round scrap … ~2.5 = long leaf. */
  elongation: number;
  /** 0.25 = nearly flat … 1 = deeply scrunched. */
  crumple: number;
  /** Degrees of rainbow spread across the faces, 140–300. */
  hueSpread: number;
}

export function makeShimmerShape(
  random: () => number = Math.random,
): ShimmerShape {
  const facetCount = 5 + Math.floor(random() * 5); // 5–9 faces
  const elongation = 1 + Math.pow(random(), 1.6) * 1.5;
  const crumple = 0.25 + random() * 0.75;
  const pointed = random();
  const hueSpread = 140 + random() * 160;
  const foldPhase = random() * Math.PI * 2;
  const centre: ShimmerPoint = [
    (random() - 0.5) * 0.35,
    (random() - 0.5) * 0.35,
    (random() - 0.5) * crumple,
  ];
  const ring: ShimmerPoint[] = [];
  for (let i = 0; i < facetCount; i++) {
    const angle =
      (i / facetCount) * Math.PI * 2 + (random() - 0.5) * 0.55;
    const radius = 0.55 + random() * 0.6;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    ring.push([
      cos * radius * elongation * (1 + pointed * 0.3 * Math.abs(cos)),
      sin * radius * (1 - pointed * 0.5 * cos * cos),
      // Random crumple plus a saddle fold, so neighbouring
      // faces sit at genuinely different angles.
      (random() * 2 - 1) * crumple * 0.65 +
        crumple * 0.4 * Math.sin(angle * 2 + foldPhase),
    ]);
  }
  const facets: ShimmerFacet[] = [];
  for (let i = 0; i < facetCount; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % facetCount]!;
    const ux = a[0] - centre[0];
    const uy = a[1] - centre[1];
    const uz = a[2] - centre[2];
    const vx = b[0] - centre[0];
    const vy = b[1] - centre[1];
    const vz = b[2] - centre[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    facets.push({
      points: [centre, a, b],
      normal: [nx, ny, nz],
      // Rainbow gradient around the scrap, jittered per face.
      hueOffset:
        (facetCount > 1 ? i / (facetCount - 1) - 0.5 : 0) * hueSpread +
        (random() * 2 - 1) * 22,
    });
  }
  // Jointed line through the scrap: four points (three
  // segments) along its long axis, alternating sideways and
  // in depth so the chain bends like a little articulated
  // ribbon as it tumbles, never a straight spoke.
  const joints: ShimmerPoint[] = [];
  const bendSide = random() < 0.5 ? -1 : 1;
  for (let j = 0; j < SHIMMER_JOINT_COUNT; j++) {
    const u = j / (SHIMMER_JOINT_COUNT - 1); // 0..1 along chain
    joints.push([
      (u - 0.5) * 2.3 * elongation,
      bendSide * Math.sin(u * Math.PI * 1.6 + foldPhase) * 0.42,
      Math.cos(u * Math.PI * 1.3 + foldPhase) * crumple * 0.55,
    ]);
  }
  return { facets, facetCount, joints, elongation, crumple, hueSpread };
}

/** Points in a shimmer's jointed-line skeleton (3 segments). */
export const SHIMMER_JOINT_COUNT = 4;
/** Jointed line drawn this much larger than the facet scrap,
 *  so the segments read as a line, not a dot, at base size. */
export const SHIMMER_JOINT_LINE_SCALE = 2.4;

/** Prism shard facets: more than any shimmer's 5–9. */
export const PRISM_SHARD_FACETS = 12;
/** Prism shard rainbow spread: wider than any shimmer's ≤300°. */
export const PRISM_SHARD_HUE_SPREAD = 320;

/**
 * Prism shard appearance (Dayne): once a shard is due (first
 * Shimmer gathered for the Prism, 5 held for a skill) it does
 * not pop in at a fixed corner — each counted tap rolls a 5%
 * chance for it to appear with the rainbow shimmers coming
 * from near the dot, rising with them for PRISM_SHARD_LIFE_SEC
 * before it drifts out of reach; untapped, later taps roll
 * again at the same 5%.
 */
export const PRISM_SHARD_APPEAR_CHANCE_PER_TAP = 0.05;
/** Seconds a risen shard stays tappable while it rides the
 *  shimmer stream up from near the dot. */
export const PRISM_SHARD_LIFE_SEC = 9;

/** One tap's appearance roll: `roll` is uniform in [0, 1). */
export function prismShardAppearsOnTap(roll: number): boolean {
  return roll >= 0 && roll < PRISM_SHARD_APPEAR_CHANCE_PER_TAP;
}

export interface PrismShardSpawn {
  /** Spawn offset from the dot centre (px): near the dot, in
   *  the shimmers' top arc, just outside their ~30px ring. */
  offsetXPx: number;
  offsetYPx: number;
  /** Sideways drift (px) over its rise, spreading out with
   *  the shimmers toward the full width. */
  driftXPx: number;
}

/**
 * Where a risen shard starts: top 180° arc around the dot at
 * 34–58px (the shimmers spawn on the 27–33px ring; the shard
 * is far larger, so it starts just outside it), drifting
 * sideways in its arc direction as it rises. `random` is
 * injectable so Dev checks can seed it.
 */
export function samplePrismShardSpawn(
  random: () => number = Math.random,
): PrismShardSpawn {
  const angle = (random() * 2 - 1) * (Math.PI * 4 / 9); // up ±80°
  const radius = 34 + random() * 24;
  return {
    offsetXPx: Math.sin(angle) * radius,
    offsetYPx: -Math.cos(angle) * radius,
    driftXPx: Math.sin(angle) * (90 + random() * 70),
  };
}

/**
 * The Prism shard (Dayne): a visually distinct, superior
 * version of the rainbow shimmers — same faceted family and
 * tumble lighting, but a cut crystal where they are crumpled
 * paper. Twelve ordered-spectrum faces (shimmers: 5–9 jittered
 * hues) fan from a raised symmetric apex (shimmers: offset
 * centre) to a tall alternating spike/valley ring, so the
 * silhouette is a pointed upright shard, never a round scrap.
 * Rendered large, near-opaque and brighter than any shimmer,
 * with hard white creases, a white-hot core and satellite
 * mini-shards orbiting it (Upgrades.tsx).
 */
export function makePrismShardShape(
  random: () => number = Math.random,
): ShimmerShape {
  const facetCount = PRISM_SHARD_FACETS;
  const centre: ShimmerPoint = [0, 0, 0.34];
  const ring: ShimmerPoint[] = [];
  for (let i = 0; i < facetCount; i++) {
    const angle = (i / facetCount) * Math.PI * 2 +
      (random() - 0.5) * 0.07;
    // Alternating spikes and valleys: six crystal points.
    const spike = i % 2 === 0;
    const radius = (spike ? 1.05 : 0.62) * (0.96 + random() * 0.08);
    ring.push([
      Math.cos(angle) * radius * 0.72,
      Math.sin(angle) * radius * 1.25,
      (spike ? 0.16 : -0.24) + (random() - 0.5) * 0.06,
    ]);
  }
  const facets: ShimmerFacet[] = [];
  for (let i = 0; i < facetCount; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % facetCount]!;
    const ux = a[0] - centre[0];
    const uy = a[1] - centre[1];
    const uz = a[2] - centre[2];
    const vx = b[0] - centre[0];
    const vy = b[1] - centre[1];
    const vz = b[2] - centre[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    facets.push({
      points: [centre, a, b],
      normal: [nx, ny, nz],
      // Ordered spectrum around the crystal, no jitter.
      hueOffset: (i / (facetCount - 1) - 0.5) * PRISM_SHARD_HUE_SPREAD,
    });
  }
  return {
    facets, facetCount,
    // A crystal, not a jointed line: no skeleton.
    joints: [],
    elongation: 1.25 / 0.72, crumple: 0.5,
    hueSpread: PRISM_SHARD_HUE_SPREAD,
  };
}

/** Per-axis tumble velocities (rad/s), variable per shimmer. */
export function sampleShimmerSpin(
  random: () => number = Math.random,
): { x: number; y: number; z: number } {
  const axis = () =>
    (random() < 0.5 ? -1 : 1) * (0.25 + Math.pow(random(), 1.4) * 1.55);
  return { x: axis(), y: axis(), z: axis() * 0.7 };
}

/** Rotate a shape-space point by Euler angles (Z, then Y, then X). */
export function rotateShimmerPoint(
  point: ShimmerPoint,
  rotX: number,
  rotY: number,
  rotZ: number,
): ShimmerPoint {
  let [x, y, z] = point;
  const cosZ = Math.cos(rotZ);
  const sinZ = Math.sin(rotZ);
  [x, y] = [x * cosZ - y * sinZ, x * sinZ + y * cosZ];
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  [x, z] = [x * cosY + z * sinY, -x * sinY + z * cosY];
  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  [y, z] = [y * cosX - z * sinX, y * sinX + z * cosX];
  return [x, y, z];
}

/**
 * The same Z→Y→X rotation as a row-major 3×3 matrix, written
 * into `out` (length ≥ 9). The renderer builds this once per
 * shimmer per frame (6 trig calls) and applies it to every
 * facet point and normal, instead of re-deriving trig per
 * point — the main per-frame cost when hundreds of shimmers
 * are on screen.
 */
export function shimmerRotationMatrix(
  rotX: number,
  rotY: number,
  rotZ: number,
  out: Float64Array,
): Float64Array {
  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const cosZ = Math.cos(rotZ);
  const sinZ = Math.sin(rotZ);
  out[0] = cosY * cosZ;
  out[1] = -cosY * sinZ;
  out[2] = sinY;
  out[3] = cosX * sinZ + sinX * sinY * cosZ;
  out[4] = cosX * cosZ - sinX * sinY * sinZ;
  out[5] = -sinX * cosY;
  out[6] = sinX * sinZ - cosX * sinY * cosZ;
  out[7] = sinX * cosZ + cosX * sinY * sinZ;
  out[8] = cosX * cosY;
  return out;
}

/** Fixed light: upper-left, in front of the screen. */
export const SHIMMER_LIGHT: ShimmerPoint = (() => {
  const v: ShimmerPoint = [-0.38, -0.72, 0.58];
  const len = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / len, v[1] / len, v[2] / len];
})();

/** Half-vector between the light and the viewer at +z (specular). */
export const SHIMMER_HALF: ShimmerPoint = (() => {
  const hx = SHIMMER_LIGHT[0];
  const hy = SHIMMER_LIGHT[1];
  const hz = SHIMMER_LIGHT[2] + 1;
  const len = Math.hypot(hx, hy, hz) || 1;
  return [hx / len, hy / len, hz / len];
})();

export interface ShimmerFacetLight {
  /** 0 = face turned from the light … 1 = squarely lit. */
  diffuse: number;
  /** Specular spike as the face catches the light, 0–1. */
  specular: number;
  /** True when the back side of the face is showing. */
  back: boolean;
}

/**
 * Light one face under the shimmer's current 3D rotation.
 * Paper/leaf faces are two-sided: when the back shows it is
 * lit by its flipped normal (the renderer shifts its hue),
 * so tumbling faces brighten, sparkle at the specular angle,
 * and darken as they turn away.
 */
export function shimmerFacetLight(
  normal: ShimmerPoint,
  rotX: number,
  rotY: number,
  rotZ: number,
): ShimmerFacetLight {
  const rotated = rotateShimmerPoint(normal, rotX, rotY, rotZ);
  return shimmerLightFromRotatedNormal(rotated[0], rotated[1], rotated[2]);
}

/**
 * Light a face whose normal is already rotated (the renderer's
 * matrix path). Two-sided: a back face is lit by its flipped
 * normal. Writes [diffuse, specular, back ? 1 : 0] into `out`
 * when given, so the hot path allocates nothing.
 */
export function shimmerLightFromRotatedNormal(
  nx: number,
  ny: number,
  nz: number,
  out?: Float64Array,
): ShimmerFacetLight {
  const back = nz < 0;
  const x = back ? -nx : nx;
  const y = back ? -ny : ny;
  const z = back ? -nz : nz;
  const diffuse = Math.max(
    0,
    x * SHIMMER_LIGHT[0] + y * SHIMMER_LIGHT[1] + z * SHIMMER_LIGHT[2],
  );
  const specBase = Math.max(
    0,
    x * SHIMMER_HALF[0] + y * SHIMMER_HALF[1] + z * SHIMMER_HALF[2],
  );
  const specular = Math.pow(specBase, 24);
  if (out) {
    out[0] = diffuse;
    out[1] = specular;
    out[2] = back ? 1 : 0;
  }
  return { diffuse, specular, back };
}

/**
 * Where across the screen width a shimmer ends up by the time
 * it reaches the very top. Its arc position maps across the
 * full width — left-edge hues finish at the left edge, centre
 * hues near the centre, right-edge hues at the right edge —
 * scaled by a random 0.6–1.0 so the fan fills the width
 * without every scrap landing exactly on its mapped slot.
 * Over a climb, the shimmers therefore spread out until they
 * basically cover the full width at the top.
 */
export function shimmerSpreadTargetX(args: {
  centreX: number;
  viewportWidth: number;
  /** Spawn arc position, −1 left edge … +1 right edge. */
  arcU: number;
  random?: () => number;
}): number {
  const random = args.random ?? Math.random;
  const width = Math.max(1, args.viewportWidth);
  const margin = Math.min(14, width * 0.04);
  const halfSpan = Math.max(0, width / 2 - margin);
  const u = Math.min(1, Math.max(-1, args.arcU));
  const reach = 0.6 + random() * 0.4;
  const target = args.centreX + u * halfSpan * reach;
  return Math.min(width - margin, Math.max(margin, target));
}

/**
 * Eventual sideways drift (px/s) that lands a shimmer on its
 * spread target as it reaches the top. Horizontal velocity
 * trends exponentially from its spawn value to this drift at
 * the align rate, so displacement over the life is
 * drift × life + (vx − drift) / align; solving for the drift
 * that makes displacement = target − spawn gives the formula
 * below. Clamped so a short life or a far target cannot fling
 * a scrap sideways faster than it climbs.
 */
export function shimmerSpreadDriftPxPerSec(args: {
  spawnX: number;
  targetX: number;
  vx: number;
  alignRatePerSec: number;
  lifeSec: number;
}): number {
  const align = Math.max(0.05, args.alignRatePerSec);
  const life = Math.max(0.5, args.lifeSec);
  const denom = life - 1 / align;
  const drift = denom > 0.25
    ? (args.targetX - args.spawnX - args.vx / align) / denom
    : (args.targetX - args.spawnX) / life;
  // Clamp scaled ×4 with the speeds, or the spread could not
  // land across the full width inside the quarter-length life.
  const driftCap = 48 * SHIMMER_SPEED_MULTIPLIER;
  return Math.min(driftCap, Math.max(-driftCap, drift));
}

/**
 * Life sized so the shimmer reaches the very top of the
 * screen, still visible, and fades crossing the top edge.
 * Vertical velocity trends from its spawn value up to the rise
 * speed at the align rate, so the climb lags a constant-rise
 * climb by (rise − spawnUp) / align px; that lag is added to
 * the spawn height before dividing by the rise speed (edge
 * spawns start nearly horizontal and used to expire well
 * below the top). A small 0–15% extra carries it across the
 * edge rather than expiring exactly on it.
 */
export function shimmerTravelLifeSec(args: {
  spawnY: number;
  riseSpeedPxPerSec: number;
  /** Upward speed at spawn (px/s, positive = up). */
  spawnUpPxPerSec?: number;
  /** Rate vertical velocity trends to the rise speed (1/s). */
  alignRatePerSec?: number;
  random?: () => number;
}): number {
  const random = args.random ?? Math.random;
  const rise = Math.max(8, args.riseSpeedPxPerSec);
  const spawnUp = args.spawnUpPxPerSec ?? rise;
  const align = Math.max(0.05, args.alignRatePerSec ?? 1);
  const lagPx = Math.max(0, rise - spawnUp) / align;
  const toTopSec = Math.max(0, args.spawnY + 10 + lagPx) / rise;
  // Bounds quartered with the 4× speeds: a 3.5s floor would
  // keep fast shimmers alive long past the top edge.
  return Math.min(
    24 / SHIMMER_SPEED_MULTIPLIER,
    Math.max(3.5 / SHIMMER_SPEED_MULTIPLIER,
      toTopSec * (1 + random() * 0.15)),
  );
}

/**
 * The shared current shimmers ride (Dayne: make the shimmer
 * flow more). One coherent field for the whole screen —
 * functions of position and time, not per-particle clocks —
 * so neighbours stream together and the field bends as a
 * whole, like leaves carried on slow water, instead of each
 * scrap jittering independently.
 *
 * Writes into `out` (length ≥ 5):
 *   [0] swayX  positional offset, px, bounded ±18 × wander
 *   [1] bobY   positional offset, px, bounded ±7 × wander
 *   [2] currentVx  sideways current added to the drift target,
 *       px/s, oscillating so its net displacement stays small
 *       and the full-width spread landing is preserved
 *   [3] currentVy  gentle updraft (negative = up) with a slow
 *       breathing variation, px/s
 *   [4] gust   −1..1, the field's main wave, for easing the
 *       tumble speed with the current
 *
 * `wander` is the particle's flow susceptibility (1 centre
 * tap, less at the edge, ~0.35 passive); `phase` adds a small
 * individual offset so the field never looks lockstep.
 */
export const SHIMMER_FLOW_SWAY_MAX_PX = 18;
export const SHIMMER_FLOW_BOB_MAX_PX = 7;
export const SHIMMER_FLOW_CURRENT_MAX_PX_PER_SEC =
  4 * SHIMMER_SPEED_MULTIPLIER;
export const SHIMMER_FLOW_UPDRAFT_PX_PER_SEC =
  3.5 * SHIMMER_SPEED_MULTIPLIER;

export function shimmerFlowInto(
  x: number,
  y: number,
  t: number,
  wander: number,
  phase: number,
  out: Float64Array,
): Float64Array {
  const w = Math.min(1.2, Math.max(0, wander));
  // Main wave: long spatial wavelength (~450px); its clock
  // runs 4× with the shimmer speed (amplitudes unchanged, so
  // sway/bob bounds and the spread landing are preserved and
  // the current's net displacement stays the same).
  const ft = t * SHIMMER_SPEED_MULTIPLIER;
  const gust = Math.sin(y * 0.014 + ft * 1.15);
  out[0] = w * (
    10 * gust +
    5 * Math.sin(y * 0.005 - ft * 0.5 + x * 0.004) +
    3 * Math.sin(ft * 1.9 + phase)
  );
  out[1] = w * (
    4.5 * Math.sin(x * 0.011 - ft * 0.65 + phase * 0.3) +
    2.5 * Math.sin(ft * 1.1 + phase * 1.7)
  );
  out[2] = w * SHIMMER_FLOW_CURRENT_MAX_PX_PER_SEC * gust;
  out[3] = w * (
    -SHIMMER_FLOW_UPDRAFT_PX_PER_SEC +
    2 * SHIMMER_SPEED_MULTIPLIER * Math.sin(x * 0.009 - ft * 0.8)
  );
  out[4] = gust;
  return out;
}

/**
 * Tap ejections stream out over ~0.05s instead of appearing as
 * one clump: the i-th of `count` shimmers waits its slice of
 * the stream plus a little jitter. The renderer holds a
 * shimmer at negative age until its turn, so the burst reads
 * as a flowing ribbon leaving the tap.
 */
export const SHIMMER_STREAM_SPAN_SEC = 0.2 / SHIMMER_SPEED_MULTIPLIER;

export function shimmerStreamDelaySec(
  index: number,
  count: number,
  random: () => number = Math.random,
): number {
  const n = Math.max(1, Math.floor(count) || 1);
  const i = Math.min(n - 1, Math.max(0, Math.floor(index) || 0));
  return (i / n) * SHIMMER_STREAM_SPAN_SEC +
    random() * (0.04 / SHIMMER_SPEED_MULTIPLIER);
}
