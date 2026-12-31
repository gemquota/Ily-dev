/**
 * The bouncy first dot (Dayne): the red-dot sequence is longer —
 * an 80-progress prelude in front of the old 280-progress staging
 * (360 total; stretched a bit longer again from 60/340), so the
 * six red-dot messages space out over the extra taps. The first dot starts smaller and red, pinking
 * gradually as it grows: by the time it jumps away it has only
 * grown half as much as it used to, and once jumping it grows
 * half as fast again, reaching the small minimalist orb (a
 * plain flat disc, a third smaller than the first orb-sized
 * version) late in the roam. It drops into the bottom half of the
 * screen and jumps around there fast and erratically — varied
 * hop heights, directions and timing, lively wall/floor
 * bounces; tapping it still advances the approach toward a
 * second red dot that appears as a single pixel at the centre
 * where the first dot was and grows through the old staging. A
 * tapped dot pulses a rainbow ripple and bounces away from the
 * tap, further the closer the tap lands (bouncyDotTapReaction:
 * no reaction at 3× its radius, normal at 2×, double tapping
 * the ball itself, triple in the centre 10%); idle hops carry
 * a thin ring at its landing shadow, bouncing to show where
 * to tap. It can also be caught: tap-and-hold (or drag) grabs
 * the ball, it follows the finger, and releasing flings it.
 * The ball bounces in 3D (Dayne): it has a real depth axis
 * (z, 0 = back wall … 1 = front, toward the viewer) with its
 * own velocity, bouncing off the back and front of the room
 * as it hops — hops, floor/wall bounces and taps all kick it
 * toward or away from the viewer. Position projects about
 * the centre vanishing point (bouncyDotProject: mid-depth is
 * identity, nearer pushes out/down and grows, farther pulls
 * in/up and shrinks), its floor shadow tracks its depth, and
 * apparent pace scales with depth. Height perspective
 * (bouncyDotDepthScale) still applies on top: thrown up it
 * shrinks and slows as it recedes. The ball is a bonus
 * activity interspersed with tapping the dot, never the
 * primary earner (Dayne), with no instruction text: once it
 * unlocks (pops out at progress 14), a little glowing dot
 * orbits it, stepping 10% of a circle per counted tap, and
 * ten taps (one full orbit) rotate two big hoops in from off
 * screen at the very top (ballHoops) — nearly 50% of the
 * screen width each at first, tilted in front of the room.
 * Catch and throw the ball up through a hoop
 * and that hoop glows and disappears; through both and the
 * ball itself disappears for 20 taps (Dayne: come back every
 * 20 taps — dot tapping earns as normal meanwhile), then it
 * returns and the cycle repeats with the
 * hoops 20% smaller each time. Hoop/direct-hit throws pay
 * only a small flat bonus and no Shimmer — tapping the dot
 * stays the way progress and Shimmer are earned
 * (grabBouncyDot / moveHeldBouncyDot / throwBouncyDot;
 * stepBouncyDot reports hoop scores and dot hits through its
 * opts callbacks).
 * At the end of the red-dot sequence it bounces back up and
 * merges into the second dot as orb depth forms.
 *
 * All staging thresholds after the prelude keep their old
 * 280-progress pacing: `stagingFraction` maps approach fraction
 * to the old staging fraction, so orb/heart/podium timing is
 * unchanged, just 60 progress later. Death restarts compress
 * proportionally, prelude included.
 */

/** Extra red-dot progress in front of the old staging
 *  (stretched 60 → 80, Dayne: start a bit longer). */
export const RED_DOT_PRELUDE_CLICKS = 80;
/** The old approach staging length (orb → heart → podium). */
export const APPROACH_STAGING_CLICKS = 280;
/** Fresh-run approach total. */
export const APPROACH_TOTAL_CLICKS =
  RED_DOT_PRELUDE_CLICKS + APPROACH_STAGING_CLICKS;
/** Fresh click where the first dot leaves the centre (the
 *  second dot's single pixel is revealed there). */
export const BOUNCY_DOT_START_CLICK = 14;
/** Fresh click where the bouncy dot starts returning/merging
 *  (end of the lengthened red-dot sequence, 0–118). */
export const BOUNCY_DOT_RETURN_CLICK = 118;
/** Fresh click where the merge completes and only the second
 *  dot (now forming orb depth) remains. */
export const BOUNCY_DOT_MERGED_CLICK = 150;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/**
 * Old-staging fraction for an approach fraction: 0 through the
 * whole prelude (the second dot is a pixel at the centre), then
 * the old 0–1 staging across the remaining progress.
 */
export function stagingFraction(approachFraction: number): number {
  return clamp01(
    (approachFraction * APPROACH_TOTAL_CLICKS - RED_DOT_PRELUDE_CLICKS) /
      APPROACH_STAGING_CLICKS,
  );
}

/**
 * Growth pacing (Dayne): the initial dot starts smaller
 * still (0.9px radius, about half the previous 1.75) and red,
 * takes longer to get bigger, and only pops out as the ball
 * at progress 14 (was 6) — still tiny there (~4px radius on a
 * 390px phone) — then keeps growing slowly through the roam,
 * reaching full orb size and full pink only at ~progress 116,
 * just before it returns (was ~87, and by click 18 in the
 * original curve). Pinking tracks growth throughout.
 */
export const BOUNCY_DOT_START_RADIUS_PX = 0.9;
export const BOUNCY_DOT_GROWTH_AT_JUMP = 0.16;
/** Growth fraction gained per click before popping out. */
export const BOUNCY_DOT_PRE_JUMP_GROWTH_RATE =
  BOUNCY_DOT_GROWTH_AT_JUMP / BOUNCY_DOT_START_CLICK;
/** Once roaming: slow enough that full growth lands ~116. */
export const BOUNCY_DOT_JUMPING_GROWTH_RATE =
  (1 - BOUNCY_DOT_GROWTH_AT_JUMP) / (116 - BOUNCY_DOT_START_CLICK);
/** Fresh click where growth (and pink) completes. */
export const BOUNCY_DOT_FULL_GROWTH_CLICK =
  BOUNCY_DOT_START_CLICK +
  (1 - BOUNCY_DOT_GROWTH_AT_JUMP) / BOUNCY_DOT_JUMPING_GROWTH_RATE;

/** 0 = tiny red start dot, 1 = full-size pink orb. */
export function bouncyDotGrowth(clicks: number): number {
  const c = Math.max(0, clicks);
  if (c <= BOUNCY_DOT_START_CLICK) {
    return c * BOUNCY_DOT_PRE_JUMP_GROWTH_RATE;
  }
  return Math.min(
    1,
    BOUNCY_DOT_GROWTH_AT_JUMP +
      (c - BOUNCY_DOT_START_CLICK) * BOUNCY_DOT_JUMPING_GROWTH_RATE,
  );
}

/**
 * Flat-disc colour: red at the start, pinking gradually with
 * growth to pink at full size. A good tap lightens the current
 * colour toward pale pink briefly, without jumping it ahead
 * of its growth.
 */
export function bouncyDotColour(growth: number, happy = false): string {
  const g = clamp01(growth);
  const red: [number, number, number] = [220, 38, 38];
  const pink: [number, number, number] = [255, 93, 162];
  const pale: [number, number, number] = [255, 215, 232];
  const mix = (a: number, b: number, t: number) =>
    Math.round(a + (b - a) * t);
  const base = red.map((v, i) => mix(v, pink[i]!, g));
  const out = happy
    ? base.map((v, i) => mix(v, pale[i]!, 0.35))
    : base;
  return `rgb(${out[0]}, ${out[1]}, ${out[2]})`;
}

export interface BouncyDotPhase {
  /** Progress in fresh-run click equivalents. */
  clicks: number;
  /** The bouncy first dot is on screen at all. */
  present: boolean;
  /** It is roaming the bottom half and is the tap target. */
  roaming: boolean;
  /** It is bouncing back up to merge into the second dot. */
  returning: boolean;
  /** 0 = tiny centre dot, 1 = full orb size. */
  growth: number;
  /** 0 = fully itself, 1 = merged away. */
  merge: number;
  /** The second dot's pixel has been revealed at the centre. */
  secondDotRevealed: boolean;
}

export function bouncyDotPhase(step: number, requiredSteps: number): BouncyDotPhase {
  const scale = Math.max(1, requiredSteps) / APPROACH_TOTAL_CLICKS;
  const clicks = Math.max(0, step) / scale;
  return {
    clicks,
    present: clicks < BOUNCY_DOT_MERGED_CLICK,
    roaming: clicks >= BOUNCY_DOT_START_CLICK && clicks < BOUNCY_DOT_RETURN_CLICK,
    returning: clicks >= BOUNCY_DOT_RETURN_CLICK && clicks < BOUNCY_DOT_MERGED_CLICK,
    growth: bouncyDotGrowth(clicks),
    merge: smooth(BOUNCY_DOT_RETURN_CLICK, BOUNCY_DOT_MERGED_CLICK, clicks),
    secondDotRevealed: clicks >= BOUNCY_DOT_START_CLICK,
  };
}

/**
 * Orb radius (px) at full growth for a viewport: a third
 * smaller than the first orb-sized version (0.078 → 0.052 of
 * the short side, ~20px radius on a 390px phone).
 */
export function bouncyDotRadius(W: number, H: number, phase: BouncyDotPhase): number {
  const orb = Math.min(W, H) * 0.052;
  const grown = BOUNCY_DOT_START_RADIUS_PX +
    (orb - BOUNCY_DOT_START_RADIUS_PX) * phase.growth;
  return Math.max(0.5, grown * (1 - phase.merge * 0.85));
}

/** Perspective depth scale for the ball at height y: the room
 * recedes upward, so the ball is largest near the floor
 * (x1.14 at 0.82H), true size at the centre line (x1.00 at
 * 0.46H, where the dot starts), and shrinks as it is thrown
 * up and away (x0.62 at 0.12H, x0.55 at the ceiling). Hops
 * shrink as they rise and swell as they land; a high throw
 * visibly recedes. */
export function bouncyDotDepthScale(y: number, H: number): number {
  const f = H > 0 ? y / H : 0.46;
  if (f >= 0.82) return 1.14;
  if (f >= 0.46) return 1 + ((f - 0.46) / 0.36) * 0.14;
  if (f >= 0.12) return 0.62 + ((f - 0.12) / 0.34) * 0.38;
  return Math.max(0.55, 0.62 - (0.12 - f) * 0.58);
}

/** Ball radius with perspective applied at its current height. */
export function bouncyDotPerspectiveRadius(
  W: number, H: number, phase: BouncyDotPhase, y: number,
  z = 0.5,
): number {
  return Math.max(0.5,
    bouncyDotRadius(W, H, phase) * bouncyDotDepthScale(y, H) *
      (bouncyDotZScale(z) / bouncyDotZScale(0.5)));
}

/** Drawn-size scale from depth alone: 0.68 at the back wall,
 *  0.95 mid-room, 1.22 at the front. */
export function bouncyDotZScale(z: number): number {
  return 0.68 + 0.54 * clamp01(z);
}

/** Projection factor about the vanishing point from depth:
 *  0.82 at the back, exactly 1 mid-room (so mid-depth play,
 *  taps and hoops are unchanged), 1.18 at the front. */
export function bouncyDotProjectFactor(z: number): number {
  return 0.82 + 0.36 * clamp01(z);
}

export interface BouncyDotProjection {
  /** Screen position of the ball centre. */
  x: number;
  y: number;
  /** Screen position of its floor shadow (same x/z, floor y). */
  shadowX: number;
  shadowY: number;
  factor: number;
}

/**
 * Project the ball's room-plane position (x, y, z) to the
 * screen: nearer the viewer it pushes away from the centre
 * vanishing point (down/out) and grows; farther it pulls
 * in/up and shrinks. The shadow is the floor point at the
 * same depth, so it drops and swells as the ball comes
 * toward the viewer and rises/shrinks as it recedes.
 */
export function bouncyDotProject(
  dot: { x: number; y: number; z: number },
  W: number, H: number,
): BouncyDotProjection {
  const factor = bouncyDotProjectFactor(dot.z);
  const cx = W / 2;
  const cy = H * 0.46;
  const floorY = H * 0.82;
  return {
    x: cx + (dot.x - cx) * factor,
    y: cy + (dot.y - cy) * factor,
    shadowX: cx + (dot.x - cx) * factor,
    shadowY: cy + (floorY - cy) * factor,
    factor,
  };
}

/** Screen point back to the room plane at depth z (tap/grab
 *  conversion, so flee direction and the held ball track the
 *  finger exactly at any depth). */
export function bouncyDotUnproject(
  x: number, y: number, z: number, W: number, H: number,
): { x: number; y: number } {
  const factor = bouncyDotProjectFactor(z);
  return {
    x: W / 2 + (x - W / 2) / factor,
    y: H * 0.46 + (y - H * 0.46) / factor,
  };
}

/** Apparent-time scale for a thrown ball at height y: the
 *  same perspective factor as its drawn size, so as it rises
 *  toward the hoops it not only shrinks but visibly slows
 *  (x0.55 at the ceiling), and swells/speeds back up as it
 *  falls toward the floor (x1.14). Scaling both velocity and
 *  gravity by this factor keeps the throw's reach unchanged —
 *  only its apparent pace changes. */
export function bouncyDotPerspectiveTimeScale(y: number, H: number): number {
  return bouncyDotDepthScale(y, H);
}

/** One counted ball tap moves its glowing orbit dot this far
 *  around the ball: 20% of a full circle (72°), so the five
 *  taps that summon the hoops complete exactly one orbit
 *  (dark-room taps halved, Dayne 2027-01-01). */
export const BALL_ORBIT_STEP_RADIANS = (Math.PI * 2) / 5;

/** Ball taps (bounce hits) after it unlocks before the two
 *  hoops rotate in. Normal dot tapping earns as usual; the
 *  hoops are a bonus break, not the earner. */
export const BALL_HOOP_TAPS_TO_APPEAR = 5;
/** Exactly two hoops: through both sends the ball away. */
export const BALL_HOOP_COUNT = 2;
/** First-cycle hoop diameter as a fraction of screen width:
 *  nearly 50% each, side by side across the front. */
export const BALL_HOOP_START_WIDTH_FRACTION = 0.47;
/** Each repeat cycle the hoops are 20% smaller. */
export const BALL_HOOP_SHRINK_PER_CYCLE = 0.8;
/** Taps the ball disappears for after both hoops score,
 *  before it returns and the cycle repeats (Dayne: every
 *  20 taps, not 20 seconds). Counted approach taps while
 *  it is gone; dot tapping earns as normal meanwhile. */
export const BALL_GONE_TAPS = 10;
/** Hoop entrance: seconds spent rotating in from off screen. */
export const BALL_HOOP_ENTRANCE_SECONDS = 1.1;
/** Flat bonus progress for throwing through a hoop. Deliberately
 *  small (under half a first-ring tap's 0.66 base, no bonus
 *  multiplier, no Shimmer credit): the ball is a bonus extra,
 *  tapping the dot is the primary earner. */
export const BALL_HOOP_AWARD = 0.25;
/** Flat bonus for a thrown ball hitting the other dot directly:
 *  smaller still, likewise no Shimmer. */
export const BALL_THROW_DOT_AWARD = 0.12;

/** Hoop size scale for a repeat cycle: 1, 0.8, 0.64, … */
export function ballHoopScale(cycle: number): number {
  return Math.pow(BALL_HOOP_SHRINK_PER_CYCLE, Math.max(0, cycle));
}

export interface BallHoop {
  index: number;
  x: number;
  y: number;
  /** Ellipse radii: a hoop seen in perspective, wider than tall. */
  rx: number;
  ry: number;
  /** Tilt of the hoop's major axis (radians): the pair sit
   *  rotated in front of the room, mirrored ±18° at rest, and
   *  spin in from off screen during the entrance. */
  rotation: number;
  /** 0 = off screen, 1 = settled in place. */
  entrance01: number;
  /** Already thrown through: glowing, then gone. */
  scored: boolean;
  /** 0 = just scored (full glow), 1 = fully disappeared;
   *  null while unscored. */
  glow01: number | null;
}

/** The two big hoops, rotated in front of the room at the
 *  very top. At entrance01 0 they sit off screen left/right,
 *  spun up; easing to 1 rotates them in to their mirrored
 *  ±18° rest tilt, side by side with their top edge just
 *  inside the screen, bobbing gently. Diameter starts at
 *  BALL_HOOP_START_WIDTH_FRACTION of the screen width each
 *  and shrinks 20% per repeat cycle. */
export function ballHoops(
  W: number, _H: number,
  opts: {
    cycle?: number;
    entrance01?: number;
    t?: number;
    bob?: boolean;
    /** Per-hoop scored glow progress (null = unscored). */
    scoredGlow01?: readonly (number | null)[];
  } = {},
): BallHoop[] {
  const cycle = opts.cycle ?? 0;
  const entrance = clamp01(opts.entrance01 ?? 1);
  const ease = 1 - Math.pow(1 - entrance, 3);
  const t = opts.t ?? 0;
  const bob = opts.bob ?? true;
  const rx = (W * BALL_HOOP_START_WIDTH_FRACTION / 2) *
    ballHoopScale(cycle);
  const ry = rx * 0.32;
  const restTilt = Math.PI / 10; // 18°
  // Vertical half-extent of the tilted ring, so the pair can
  // sit at the very top with the whole ring just on screen.
  const verticalExtent = Math.hypot(
    rx * Math.sin(restTilt), ry * Math.cos(restTilt));
  return [0, 1].map((index) => {
    const side = index === 0 ? -1 : 1;
    const restX = W * (index === 0 ? 0.255 : 0.745);
    const restY = verticalExtent + 18 +
      (bob && entrance >= 1 ? Math.sin(t * 1.35 + index * 2.4) * 4 : 0);
    const glow = opts.scoredGlow01?.[index] ?? null;
    return {
      index,
      // Rotate in from off screen: start beyond the edge,
      // above the top and spun up, settle into place.
      x: (side < 0 ? -W * 0.34 : W * 1.34) +
        (restX - (side < 0 ? -W * 0.34 : W * 1.34)) * ease,
      y: -verticalExtent * 0.4 +
        (restY + verticalExtent * 0.4) * ease,
      rx,
      ry,
      rotation: side * (2.6 + (restTilt - 2.6) * ease) +
        (bob && entrance >= 1 ? Math.sin(t * 0.9 + index * 2.1) * 0.03 : 0),
      entrance01: entrance,
      scored: glow !== null,
      glow01: glow === null ? null : clamp01(glow),
    };
  });
}

export interface BouncyDotState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Depth in the room: 0 = back wall, 1 = front (toward the
   *  viewer), 0.5 = mid-room where projection is identity. */
  z: number;
  /** Depth velocity (room-depths per second): + toward the
   *  viewer, − away. Bounces off back/front in stepBouncyDot. */
  vz: number;
  /** Squash amount 0–1, decays; set on bounce/tap. */
  squash: number;
  /** Time until which the happy feedback (glow/heart) shows. */
  happyUntil: number;
  /** Time until which the tap-here hint ring shows. */
  hintUntil: number;
  lastHopAt: number;
  /** Has dropped from the centre into the bottom half. */
  dropped: boolean;
  /** Alternates idle-hop direction. */
  hopSide: 1 | -1;
  /** Idle hops taken; seeds the erratic hop variation. */
  hopCount: number;
  /** Seconds to wait on the floor before the next idle hop. */
  hopIntervalSec: number;
  /** Floor/wall bounces taken; seeds erratic bounce variation. */
  bounceCount: number;
  /** Caught by tap-and-hold: follows the finger, no physics. */
  held: boolean;
  /** Flung by a throw: may cross the midline until it lands
   *  back on the floor or hits the second dot. */
  thrown: boolean;
  /** This throw already scored (hoop or dot): one score per throw. */
  throwScored: boolean;
  /** Glowing orbit dot: current angle around the ball
   *  (0 = top, clockwise), easing toward orbitTargetAngle. */
  orbitAngle: number;
  /** Orbit target: +BALL_ORBIT_STEP_RADIANS (10% of a circle)
   *  per counted ball tap; ten taps complete the orbit. */
  orbitTargetAngle: number;
  /** Floating dots left around the circle: one more joins
   *  per successful (counted) ball tap, at the step position
   *  the moving dot just vacated. Ten taps ring the ball. */
  orbitDotCount: number;
}

export function createBouncyDot(W: number, H: number): BouncyDotState {
  return {
    x: W / 2,
    y: H * 0.46,
    vx: 0,
    vy: 0,
    z: 0.5,
    vz: 0,
    squash: 0,
    happyUntil: 0,
    hintUntil: 0,
    lastHopAt: 0,
    dropped: false,
    hopSide: 1,
    hopCount: 0,
    hopIntervalSec: 0.6,
    bounceCount: 0,
    held: false,
    thrown: false,
    throwScored: false,
    orbitAngle: 0,
    orbitTargetAngle: 0,
    orbitDotCount: 0,
  };
}

/** A counted ball tap: the glowing dot steps 10% of the way
 *  around the ball and one more floating dot joins the
 *  circle behind it. Ten taps complete the circle. */
export function advanceBouncyDotOrbit(dot: BouncyDotState): void {
  dot.orbitTargetAngle += BALL_ORBIT_STEP_RADIANS;
  dot.orbitDotCount = Math.min(5, dot.orbitDotCount + 1);
}

/** Fresh hoop cycle: the orbit dot returns to the top and
 *  the floating dots clear. */
export function resetBouncyDotOrbit(dot: BouncyDotState): void {
  dot.orbitAngle = 0;
  dot.orbitTargetAngle = 0;
  dot.orbitDotCount = 0;
}

/** Bottom-half bounds the roaming dot bounces inside. */
export function bouncyDotBounds(W: number, H: number, r: number) {
  return {
    minX: r + 10,
    maxX: W - r - 10,
    // Bottom half only: it never roams above the midline.
    minY: H * 0.52 + r,
    // Floor above the bottom chrome (Restart button) so the
    // dot never bounces behind a control.
    floorY: H * 0.82 - r,
  };
}

const GRAVITY = 2150;

/**
 * Advance depth one step: z integrates vz and bounces off
 * the back wall (z=0) and the front of the room (z=1) with
 * lively restitution, a small squash on impact — the ball
 * genuinely comes toward the viewer and recedes, growing
 * and shrinking as it does. Light drag keeps it from
 * pinballing forever; hops/bounces/taps re-kick it.
 */
function stepBouncyDotDepth(dot: BouncyDotState, step: number): void {
  dot.vz *= Math.pow(0.82, step);
  dot.z += dot.vz * step;
  if (dot.z < 0) {
    dot.z = -dot.z * 0.6;
    dot.vz = Math.abs(dot.vz) * 0.84;
    dot.squash = Math.max(dot.squash, 0.3);
    dot.bounceCount += 1;
  } else if (dot.z > 1) {
    dot.z = 1 - (dot.z - 1) * 0.6;
    dot.vz = -Math.abs(dot.vz) * 0.84;
    dot.squash = Math.max(dot.squash, 0.3);
    dot.bounceCount += 1;
  }
  dot.z = clamp01(dot.z);
}

/**
 * Deterministic 0–1 hash of a hop number: erratic-looking hop
 * height/direction/timing variation that stays reproducible
 * (Dev checks simulate the same sequence every run).
 */
function hopHash(n: number, salt: number): number {
  const v = Math.sin(n * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Advance the dot. Returns true on a floor bounce (the caller
 * pulses a small rainbow ripple there). While returning, the
 * dot steers up toward `mergeTarget` (the second dot) instead
 * of bouncing in the bottom half. Reduced motion parks it at
 * bottom centre with no roaming.
 */
export function stepBouncyDot(
  dot: BouncyDotState,
  dt: number,
  W: number,
  H: number,
  r: number,
  now: number,
  opts: {
    roaming: boolean;
    returning: boolean;
    reduced: boolean;
    mergeTarget?: { x: number; y: number };
    /** Second dot the thrown ball can hit (centre + hit radius). */
    throwTarget?: { x: number; y: number; r: number };
    /** Called once when a thrown ball hits the second dot. */
    onThrowHit?: () => void;
    /** Hoops the thrown ball can pass through (the main target). */
    hoops?: BallHoop[];
    /** Called once when a thrown ball passes through a hoop. */
    onHoopScore?: (hoop: BallHoop) => void;
  },
): boolean {
  dot.squash = Math.max(0, dot.squash - dt * 7);
  // Orbit dot eases to its stepped position (snaps under
  // reduced motion); it rides the ball held, thrown or roaming.
  if (opts.reduced) {
    dot.orbitAngle = dot.orbitTargetAngle;
  } else if (dot.orbitAngle !== dot.orbitTargetAngle) {
    const orbitStep = Math.min(Math.max(dt, 0), 1 / 30);
    dot.orbitAngle += (dot.orbitTargetAngle - dot.orbitAngle) *
      (1 - Math.exp(-11 * orbitStep));
    if (Math.abs(dot.orbitTargetAngle - dot.orbitAngle) < 0.001) {
      dot.orbitAngle = dot.orbitTargetAngle;
    }
  }
  if (dot.held) {
    // Caught: the finger positions it (moveHeldBouncyDot) at
    // the depth it was caught, so it tracks exactly; happy
    // feedback stays on while held.
    dot.vz = 0;
    dot.happyUntil = Math.max(dot.happyUntil, now + 0.2);
    return false;
  }
  if (!opts.roaming && !opts.returning) return false;
  if (opts.reduced) {
    dot.x = W / 2;
    dot.y = opts.returning && opts.mergeTarget ? opts.mergeTarget.y : H * 0.72;
    dot.vx = 0;
    dot.vy = 0;
    dot.z = 0.5;
    dot.vz = 0;
    dot.dropped = true;
    return false;
  }
  if (!dot.dropped) {
    // First drop: falls from the centre into the bottom half,
    // revealing the second dot's pixel behind it.
    dot.dropped = true;
    dot.vx = 175 * dot.hopSide;
    dot.vy = 90;
    // Drops in toward the viewer, so the 3D bounce reads at once.
    dot.vz = 0.55;
  }
  const step = Math.min(dt, 1 / 30);
  if (opts.returning && opts.mergeTarget) {
    // Spring up to the second dot, damped so it settles in.
    const dx = opts.mergeTarget.x - dot.x;
    const dy = opts.mergeTarget.y - dot.y;
    dot.vx += (dx * 20 - dot.vx * 5) * step;
    dot.vy += (dy * 20 - dot.vy * 5) * step;
    dot.x += dot.vx * step;
    dot.y += dot.vy * step;
    // Depth settles back to mid-room as it merges.
    dot.vz = 0;
    dot.z += (0.5 - dot.z) * (1 - Math.exp(-4 * step));
    return false;
  }
  const bounds = bouncyDotBounds(W, H, r);
  if (dot.thrown) {
    // Thrown flight: gravity + light drag, screen walls and
    // ceiling bounce, no midline bound — it can reach the
    // hoops at the very top and the second dot at the centre.
    // Perspective: apparent time scales with depth, so the
    // ball slows as it shrinks up/away and speeds back up as
    // it falls toward the floor, without losing throw reach.
    // Hitting the dot bounces the ball back off and reports
    // the hit; landing on the floor ends the throw and normal
    // roaming physics resumes.
    const prevProj = bouncyDotProject(dot, W, H);
    const prevX = prevProj.x;
    const prevY = prevProj.y;
    const flightStep = step * bouncyDotPerspectiveTimeScale(dot.y, H);
    dot.vy += GRAVITY * flightStep;
    dot.vx *= Math.pow(0.72, flightStep);
    dot.x += dot.vx * flightStep;
    dot.y += dot.vy * flightStep;
    // Depth flies too: a throw up/away recedes, down/toward
    // comes at the viewer, bouncing off back/front mid-flight.
    // Hoop/dot scoring below reads projected screen points, so
    // what the player sees pass through the ring is what scores.
    stepBouncyDotDepth(dot, flightStep);
    const proj = bouncyDotProject(dot, W, H);
    if (opts.hoops && !dot.throwScored) {
      // Through a hoop: the ball's path crosses the hoop's
      // tilted plane (its major-axis line) inside the ring —
      // interpolated along the step, so a fast throw can't
      // tunnel past, and measured in the hoop's rotated frame.
      // The net catches it a little — sideways speed dies, the
      // fall steadies — and the score reports once per throw;
      // a scored hoop is glowing/gone and can't score again.
      // Clipping the rim deflects it off the tilted plane.
      for (const hoop of opts.hoops) {
        if (hoop.scored || hoop.entrance01 < 0.7) continue;
        const ux = Math.cos(hoop.rotation);
        const uy = Math.sin(hoop.rotation);
        const nx = -uy;
        const ny = ux;
        const dPrev = (prevX - hoop.x) * nx + (prevY - hoop.y) * ny;
        const dNow = (proj.x - hoop.x) * nx + (proj.y - hoop.y) * ny;
        if (dPrev === dNow || dPrev * dNow > 0) continue;
        const u = dPrev / (dPrev - dNow);
        const xAt = prevX + (proj.x - prevX) * u;
        const yAt = prevY + (proj.y - prevY) * u;
        const local = (xAt - hoop.x) * ux + (yAt - hoop.y) * uy;
        const inner = hoop.rx - r * 0.45;
        if (Math.abs(local) <= inner) {
          dot.throwScored = true;
          dot.vx *= 0.35;
          dot.vy = dot.vy > 0
            ? Math.max(dot.vy * 0.55, 240)
            : dot.vy * 0.45;
          dot.squash = 0.7;
          dot.happyUntil = now + 0.9;
          dot.lastHopAt = now;
          opts.onHoopScore?.(hoop);
          return false;
        }
        if (Math.abs(local) <= hoop.rx + r * 0.6) {
          // Rim clip: reflect off the hoop plane, kicked
          // toward the nearer end of the ring.
          const vn = dot.vx * nx + dot.vy * ny;
          dot.vx -= 1.35 * vn * nx;
          dot.vy -= 1.35 * vn * ny;
          const dir = local >= 0 ? 1 : -1;
          dot.vx += dir * ux * 180;
          dot.vy += dir * uy * 180;
          dot.squash = Math.max(dot.squash, 0.65);
          break;
        }
      }
    }
    if (opts.throwTarget && !dot.throwScored) {
      const dx = proj.x - opts.throwTarget.x;
      const dy = proj.y - opts.throwTarget.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= r + opts.throwTarget.r) {
        dot.thrown = false;
        dot.throwScored = true;
        const speed = Math.max(520, Math.hypot(dot.vx, dot.vy) * 0.55);
        const inv = dist > 0.01 ? 1 / dist : 0;
        dot.vx = (inv ? dx * inv : dot.hopSide) * speed;
        dot.vy = Math.min((inv ? dy * inv : -0.6) * speed, -420);
        dot.squash = 0.85;
        dot.happyUntil = now + 0.7;
        dot.lastHopAt = now;
        opts.onThrowHit?.();
        return false;
      }
    }
    if (dot.x < bounds.minX || dot.x > bounds.maxX) {
      dot.x = dot.x < bounds.minX ? bounds.minX : bounds.maxX;
      dot.vx = -dot.vx * 0.78;
      dot.squash = Math.max(dot.squash, 0.4);
    }
    if (dot.y < r + 6 && dot.vy < 0) {
      dot.y = r + 6;
      dot.vy = Math.abs(dot.vy) * 0.72;
    }
    if (dot.y >= bounds.floorY) {
      dot.y = bounds.floorY;
      dot.thrown = false;
      if (dot.vy > 100) {
        dot.vy = -dot.vy * 0.62;
        dot.squash = 0.8;
        dot.lastHopAt = now;
        return true;
      }
      dot.vy = 0;
      dot.lastHopAt = now;
    }
    return false;
  }
  // 3D bounce: depth integrates and bounces back/front, and
  // apparent pace scales with depth — nearer the viewer the
  // same hop covers more screen, farther it covers less.
  stepBouncyDotDepth(dot, step);
  const paceStep = step * bouncyDotProjectFactor(dot.z);
  dot.vy += GRAVITY * paceStep;
  dot.vx *= Math.pow(0.55, paceStep); // light air drag: it keeps its speed
  dot.x += dot.vx * paceStep;
  dot.y += dot.vy * paceStep;
  let bounced = false;
  if (dot.x < bounds.minX || dot.x > bounds.maxX) {
    // Wall bounce, erratic: restitution varies and it sometimes
    // kicks upward off the wall.
    dot.bounceCount += 1;
    const n = dot.bounceCount;
    dot.x = dot.x < bounds.minX ? bounds.minX : bounds.maxX;
    const dir = dot.x <= bounds.minX ? 1 : -1;
    dot.vx = dir * Math.max(140, Math.abs(dot.vx)) *
      (0.82 + hopHash(n, 7) * 0.22);
    if (hopHash(n, 8) > 0.65) dot.vy = Math.min(dot.vy, -320);
    // Wall bounces kick it in depth too, toward or away.
    dot.vz += (hopHash(n, 12) - 0.5) * 1.1;
    dot.squash = Math.max(dot.squash, 0.35);
  }
  if (dot.y < bounds.minY && dot.vy < 0) {
    // Bounce off the midline: the bottom half is its whole world.
    dot.y = bounds.minY;
    dot.vy = Math.abs(dot.vy) * 0.7;
  }
  if (dot.y >= bounds.floorY) {
    dot.y = bounds.floorY;
    if (dot.vy > 100) {
      // Floor bounce, erratic: restitution varies bounce to
      // bounce, sideways kicks (sometimes a direction flip) keep
      // it jumping around unpredictably instead of settling into
      // a metronome — and lower-restitution bounces let it reach
      // the idle-hop state regularly.
      dot.bounceCount += 1;
      const n = dot.bounceCount;
      dot.vy = -dot.vy * (0.56 + hopHash(n, 9) * 0.34);
      dot.vx += (hopHash(n, 10) - 0.5) * 320;
      if (hopHash(n, 11) > 0.82) dot.vx = -dot.vx * 0.75;
      dot.vx = Math.max(-440, Math.min(440, dot.vx));
      // Floor bounces kick it toward/away from the viewer, so
      // consecutive bounces land at different depths.
      dot.vz += (hopHash(n, 13) - 0.5) * 1.3;
      dot.vz = Math.max(-1.15, Math.min(1.15, dot.vz));
      dot.squash = 0.8;
      bounced = true;
    } else {
      dot.vy = 0;
      dot.vx *= Math.pow(0.08, step); // floor friction
      // Idle: jump around erratically — short, varied waits
      // (0.45–1.05s), hop heights from a small skip to a near
      // midline leap, directions mostly alternating but
      // sometimes repeating or darting sideways — with the
      // hint ring showing where to tap. Near the walls it
      // always hops back toward the middle.
      if (now - dot.lastHopAt > dot.hopIntervalSec) {
        dot.lastHopAt = now;
        dot.hopCount += 1;
        const n = dot.hopCount;
        dot.hopIntervalSec = 0.45 + hopHash(n, 1) * 0.6;
        if (hopHash(n, 2) > 0.25) {
          dot.hopSide = dot.hopSide === 1 ? -1 : 1;
        }
        const dir = dot.x < W * 0.22 ? 1 : dot.x > W * 0.78 ? -1 : dot.hopSide;
        const dart = hopHash(n, 3);
        dot.vy = -(520 + hopHash(n, 4) * 380);
        dot.vx = dir * (110 + dart * 240) +
          (dart > 0.85 ? -dir * 160 : 0);
        // Idle hops jump in depth as well: toward the viewer,
        // away to the back wall, or anywhere between.
        dot.vz = (hopHash(n, 14) - 0.5) * 1.7;
        dot.hintUntil = now + 0.9;
        dot.squash = Math.max(dot.squash, 0.55);
      }
    }
  }
  return bounced;
}

/**
 * How hard the dot bounces away from a tap, by tap distance
 * in ball radii (Dayne): no reaction at 3× radius or beyond,
 * normal (×1) at 2×, double (×2) tapping the actual ball
 * (distance ≤ 1× radius), triple (×3) in the centre 10%
 * (distance ≤ 0.1× radius). Linear between the anchors:
 * 3 − d/R from 3R down to 1R, then 2 + (1 − d/R)/0.9 from
 * the ball's edge to its centre tenth.
 */
export function bouncyDotTapReaction(
  distancePx: number,
  radiusPx: number,
): number {
  if (!Number.isFinite(distancePx) || !Number.isFinite(radiusPx) ||
      radiusPx <= 0) return 0;
  const d = Math.max(0, distancePx) / radiusPx;
  if (d >= 3) return 0;
  if (d >= 1) return 3 - d;
  if (d <= 0.1) return 3;
  return 2 + (1 - d) / 0.9;
}

/**
 * A tap landed on/near the dot: it bounces away from the tap
 * point (up and away) with impulse scaled by `reaction`
 * (bouncyDotTapReaction; 1 = the old normal bounce), happy
 * feedback on. Reaction 0 is no reaction at all: velocity,
 * squash and feedback are untouched. Returns the impulse
 * direction and reaction so checks can assert it flees the
 * tap, and how hard.
 */
export function tapBouncyDot(
  dot: BouncyDotState,
  tapX: number,
  tapY: number,
  now: number,
  reaction = 1,
): { dx: number; dy: number; reaction: number } {
  let dx = dot.x - tapX;
  let dy = dot.y - tapY;
  const len = Math.hypot(dx, dy);
  if (len < 1) {
    dx = dot.hopSide;
    dy = -0.4;
  } else {
    dx /= len;
    dy /= len;
  }
  const scale = Math.max(0, reaction);
  if (scale <= 0) return { dx, dy, reaction: 0 };
  dot.vx = dx * 520 * scale + dot.vx * 0.25;
  // Always leaps up as it flees, however the tap landed.
  dot.vy = Math.min(dy * 520 * scale, -640 * scale);
  // A tap pokes it away from the viewer (harder tap, deeper
  // flee), with a sideways depth twist from the flee angle.
  dot.vz = Math.max(-1.3, Math.min(1.3,
    -0.42 * scale + dx * 0.3 * scale));
  dot.squash = 0.8;
  dot.happyUntil = now + 0.5;
  dot.hintUntil = 0;
  dot.lastHopAt = now;
  return { dx, dy, reaction: scale };
}

/** How long a press on the ball must hold before it is a
 *  grab rather than a tap (dragging grabs sooner). */
export const BOUNCY_DOT_GRAB_HOLD_MS = 160;
/** Drag distance (px) that turns a press on the ball into a grab. */
export const BOUNCY_DOT_GRAB_DRAG_PX = 14;
/** Fastest fling a throw can impart (px/s). */
export const BOUNCY_DOT_THROW_MAX_SPEED = 2600;

/** Catch the ball (tap-and-hold / drag): it stops where the
 *  finger is and follows it until thrown. */
export function grabBouncyDot(
  dot: BouncyDotState, x: number, y: number, now: number,
  W?: number, H?: number,
): void {
  dot.held = true;
  dot.thrown = false;
  dot.throwScored = false;
  dot.dropped = true;
  // x/y are screen points; store the room-plane position at
  // the caught depth so projection lands back on the finger.
  const room = W !== undefined && H !== undefined
    ? bouncyDotUnproject(x, y, dot.z, W, H)
    : { x, y };
  dot.x = room.x;
  dot.y = room.y;
  dot.vx = 0;
  dot.vy = 0;
  dot.vz = 0;
  dot.squash = 0.55;
  dot.happyUntil = now + 0.5;
  dot.hintUntil = 0;
}

/** Move the held ball with the finger, clamped on screen —
 *  it may be carried anywhere, including up to the second dot. */
export function moveHeldBouncyDot(
  dot: BouncyDotState, x: number, y: number,
  W: number, H: number, r: number,
): void {
  if (!dot.held) return;
  const room = bouncyDotUnproject(
    Math.max(r + 4, Math.min(W - r - 4, x)),
    Math.max(r + 4, Math.min(H - r - 4, y)),
    dot.z, W, H,
  );
  dot.x = room.x;
  dot.y = room.y;
}

/**
 * Release the held ball with the finger's fling velocity.
 * A slow release just drops it (normal roaming resumes); a
 * real fling marks it thrown, so it can cross the midline
 * and hit the second dot. Returns the imparted speed.
 */
export function throwBouncyDot(
  dot: BouncyDotState, vx: number, vy: number, now: number,
): number {
  dot.held = false;
  const speed = Math.hypot(vx, vy);
  const scale = speed > BOUNCY_DOT_THROW_MAX_SPEED
    ? BOUNCY_DOT_THROW_MAX_SPEED / speed : 1;
  dot.vx = vx * scale;
  dot.vy = vy * scale;
  dot.thrown = speed >= 140;
  dot.throwScored = false;
  // Depth from the fling: thrown up flies away from the
  // viewer, thrown down comes toward them.
  dot.vz = Math.max(-0.95, Math.min(0.95, (vy * scale) / 2200));
  if (!dot.thrown) dot.vy = Math.min(dot.vy, 0);
  dot.squash = 0.7;
  dot.happyUntil = now + 0.6;
  dot.lastHopAt = now;
  return Math.min(speed, BOUNCY_DOT_THROW_MAX_SPEED);
}

/** A missed tap: hop in place with the hint ring showing where
 *  to tap (the dot itself). */
export function hintBouncyDot(dot: BouncyDotState, now: number): void {
  dot.hintUntil = now + 1.2;
  if (dot.vy >= 0) {
    dot.hopCount += 1;
    dot.hopSide = dot.hopSide === 1 ? -1 : 1;
    dot.vy = -(560 + hopHash(dot.hopCount, 5) * 300);
    dot.vx = dot.hopSide * (140 + hopHash(dot.hopCount, 6) * 180);
    dot.vz = (hopHash(dot.hopCount, 15) - 0.5) * 1.4;
  }
  dot.squash = Math.max(dot.squash, 0.55);
  dot.lastHopAt = now;
}

/** Hue of a rainbow-ripple segment: cycles as the ripple
 *  expands and sweeps around its circumference. */
export function rainbowRippleHue(age01: number, segment01: number): number {
  const hue = (age01 * 360 + segment01 * 360) % 360;
  return hue < 0 ? hue + 360 : hue;
}
