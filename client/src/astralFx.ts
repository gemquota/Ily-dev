/**
 * Astral plane visual FX — the space-themed counterpart to the
 * dark room's shimmers and ripples (Dayne: "similar love, more
 * space themed").
 *
 * - Tapping the pulsing star bursts stardust: grains and
 *   four-point diffraction sparkles ejected in every direction
 *   with a tangential swirl, so they orbit briefly as they
 *   fade — rose route in pinks/gold, pearl route in
 *   blue-white/violet, neutral astral in pink/violet/cyan.
 *   The faster she taps (trailing-3s rate) and the higher the
 *   border combo bar, the more stardust each tap throws.
 * - Each tap also launches orbital rings around the star:
 *   tilted ellipses expanding outward with a moonlet riding
 *   each ring. One ring normally; like the dark room's frozen
 *   satellites, extra rings collect one per 20 consecutive
 *   correct taps up to 5 extra (rippleFrozenCount on the
 *   streak, never the bar total — a fresh streak starts on
 *   one ring), staggered outward.
 * - A wrong/decoy star flares dull red with a few embers.
 * - Ambient space: cosmic dust motes drifting and twinkling
 *   with parallax, periodic comets with tapered tails,
 *   slowly drifting nebula wisps, and twin pulsar beams
 *   sweeping from the destination star as it brightens.
 * - A pulse of light travels the connected trail from the
 *   segment's first star to the latest, so the constellation
 *   she has drawn feels alive.
 *
 * Everything here is pure/deterministic where it can be (comet
 * and dust positions are functions of time), so Dev checks can
 * assert the models without rendering.
 */

import { rippleFrozenCount } from "./approachParticles";

export type AstralFxBranch = "rose" | "pearl" | null;

/** Ambient cosmic dust motes on screen. */
export const ASTRAL_DUST_COUNT = 80;
/** Seconds between comet passes (each seed offset within it). */
export const ASTRAL_COMET_PERIOD_SEC = 9;
/** How long one comet crossing lasts. */
export const ASTRAL_COMET_LIFE_SEC = 1.6;
/** Stardust particle cap (oldest shed first). */
export const ASTRAL_PARTICLE_CAP = 260;
/** Orbital ring cap. */
export const ASTRAL_RING_CAP = 30;

export interface AstralBurstModel {
  /** Stardust particles ejected by this tap. */
  count: number;
  /** Orbital rings launched: 1 + extra rings collected by the
   *  consecutive-correct-tap streak. */
  ringCount: number;
  /** Initial ejection speed scale, px/s. */
  speedPxPerSec: number;
  /** Particle life range, seconds. */
  lifeMinSec: number;
  lifeMaxSec: number;
  /** Hue centre/span for the branch palette, degrees. */
  hueBase: number;
  hueSpan: number;
}

/**
 * One tap's stardust burst. Count grows with taps/sec over the
 * trailing 3s (like the dark room's ejection) and with combo
 * height; milestone taps burst bigger. Ring count mirrors the
 * dark room's frozen satellites: an extra orbital ring per 20
 * consecutive correct taps (`streakTaps`, including this one),
 * up to 5 extra — never from the bar's total, so a fresh
 * streak starts on a single ring however high the bar is.
 */
export function astralBurstModel(args: {
  tapsPerSecond?: number;
  comboTotal?: number;
  streakTaps?: number;
  milestone?: boolean;
  branch?: AstralFxBranch;
  wrong?: boolean;
  frozenStepTaps?: number;
  frozenMax?: number;
  countMultiplier?: number;
}): AstralBurstModel {
  const tps = Math.max(0, args.tapsPerSecond ?? 0);
  const combo = Math.max(0, args.comboTotal ?? 0);
  if (args.wrong) {
    return {
      count: 7,
      ringCount: 1,
      speedPxPerSec: 26,
      lifeMinSec: 0.5,
      lifeMaxSec: 1.1,
      hueBase: 348,
      hueSpan: 24,
    };
  }
  const count = Math.min(
    96,
    Math.round(
      (14 + 7 * tps + combo * 0.12) * (args.milestone ? 1.9 : 1) *
      (args.countMultiplier ?? 1),
    ),
  );
  const palette = args.branch === "pearl"
    ? { hueBase: 222, hueSpan: 70 }
    : args.branch === "rose"
      ? { hueBase: 338, hueSpan: 62 }
      : { hueBase: 302, hueSpan: 110 };
  return {
    count,
    ringCount: 1 + rippleFrozenCount(
      args.streakTaps ?? 0, args.frozenStepTaps, args.frozenMax),
    speedPxPerSec: 54 + Math.min(46, tps * 9),
    lifeMinSec: 1.1,
    lifeMaxSec: 2.6,
    ...palette,
  };
}

export interface AstralFxParticle {
  /** Spawn point, px. */
  x: number; y: number;
  /** Initial velocity, px/s (radial + tangential swirl). */
  vx: number; vy: number;
  /** Spawn time, seconds (same clock as the render loop). */
  at: number;
  life: number;
  hue: number;
  size: number;
  /** True for a four-point diffraction sparkle, false for a grain. */
  sparkle: boolean;
  /** Twinkle phase. */
  phase: number;
}

/** Spawn one tap's stardust at (x, y). `random` injectable for checks. */
export function makeAstralBurst(args: {
  x: number; y: number; at: number;
  model: AstralBurstModel;
  random?: () => number;
}): AstralFxParticle[] {
  const random = args.random ?? Math.random;
  const { model } = args;
  const particles: AstralFxParticle[] = [];
  for (let i = 0; i < model.count; i++) {
    const angle = random() * Math.PI * 2;
    const speed = model.speedPxPerSec * (0.25 + Math.pow(random(), 1.4) * 1.15);
    // Tangential swirl: stardust orbits the star briefly rather
    // than flying straight out, like debris settling into orbit.
    const swirl = speed * (0.35 + random() * 0.5);
    particles.push({
      x: args.x,
      y: args.y,
      vx: Math.cos(angle) * speed - Math.sin(angle) * swirl,
      vy: Math.sin(angle) * speed + Math.cos(angle) * swirl,
      at: args.at,
      life: model.lifeMinSec + random() * (model.lifeMaxSec - model.lifeMinSec),
      hue: model.hueBase + (random() - 0.5) * model.hueSpan,
      size: 0.8 + random() * 1.9,
      sparkle: random() < 0.3,
      phase: random() * Math.PI * 2,
    });
  }
  return particles;
}

/**
 * Where a stardust particle is at `ageSec`: exponential drag
 * (closed form, so position is a pure function of age) plus a
 * slow upward drift, as if buoyed by starlight.
 */
export function astralParticlePosition(
  particle: AstralFxParticle,
  ageSec: number,
): { x: number; y: number; alpha: number } {
  const age = Math.max(0, ageSec);
  const drag = 1.15;
  const travel = (1 - Math.exp(-drag * age)) / drag;
  const u = Math.min(1, age / Math.max(0.01, particle.life));
  return {
    x: particle.x + particle.vx * travel,
    y: particle.y + particle.vy * travel - 9 * age,
    alpha: Math.sin(Math.PI * Math.min(1, u * 1.08)) *
      (0.55 + 0.45 * Math.sin(particle.phase + age * 7)),
  };
}

export interface AstralFxRing {
  x: number; y: number;
  at: number;
  /** Stagger delay before this ring starts expanding, seconds. */
  delay: number;
  /** Ellipse tilt, radians. */
  tilt: number;
  hue: number;
  /** Dull red flare for a wrong star. */
  wrong: boolean;
}

/** Orbital rings for one tap, staggered outward. */
export function makeAstralRings(args: {
  x: number; y: number; at: number;
  model: AstralBurstModel;
  wrong?: boolean;
  random?: () => number;
}): AstralFxRing[] {
  const random = args.random ?? Math.random;
  const rings: AstralFxRing[] = [];
  const baseTilt = -0.42 + random() * 0.3;
  for (let i = 0; i < args.model.ringCount; i++) {
    rings.push({
      x: args.x,
      y: args.y,
      at: args.at,
      delay: i * 0.16,
      tilt: baseTilt + i * 0.14,
      hue: args.model.hueBase + (random() - 0.5) * 30,
      wrong: args.wrong ?? false,
    });
  }
  return rings;
}

export const ASTRAL_RING_LIFE_SEC = 2.4;

/**
 * One orbital ring's state at `ageSec` since the tap: expands
 * from the star to ~150px, easing out, fading as it goes.
 */
export function astralRingState(
  ring: AstralFxRing,
  ageSec: number,
): { radiusPx: number; alpha: number; done: boolean } {
  const age = ageSec - ring.delay;
  if (age < 0) return { radiusPx: 0, alpha: 0, done: false };
  const u = Math.min(1, age / ASTRAL_RING_LIFE_SEC);
  const eased = 1 - Math.pow(1 - u, 2.2);
  return {
    radiusPx: 8 + eased * (ring.wrong ? 52 : 142),
    alpha: Math.pow(1 - u, 1.5) * (ring.wrong ? 0.5 : 0.75),
    done: u >= 1,
  };
}

/** Deterministic hash rand in [0,1), matching Intro's rand style. */
function hashRand(seed: number, salt: number): number {
  const v = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export interface AstralCometState {
  x: number; y: number;
  /** Unit travel direction. */
  dx: number; dy: number;
  /** Tail length, px. */
  tailPx: number;
  alpha: number;
}

/**
 * A comet crossing, as a pure function of time: each seed gets
 * one pass per ASTRAL_COMET_PERIOD_SEC, entering from a
 * deterministic edge point on a shallow diagonal, head bright
 * mid-crossing and fading at both ends. Null between passes.
 */
export function astralCometState(
  tSec: number,
  seed: number,
  viewportWidth: number,
  viewportHeight: number,
): AstralCometState | null {
  const period = ASTRAL_COMET_PERIOD_SEC;
  const cycle = Math.floor(tSec / period);
  const offset = hashRand(seed, 7) * (period - ASTRAL_COMET_LIFE_SEC);
  const age = tSec - cycle * period - offset;
  if (age < 0 || age > ASTRAL_COMET_LIFE_SEC) return null;
  const u = age / ASTRAL_COMET_LIFE_SEC;
  // Each pass re-rolls its lane from (seed, cycle).
  const lane = hashRand(seed * 31 + cycle, 11);
  const fromLeft = hashRand(seed * 17 + cycle, 13) < 0.72;
  const startX = fromLeft ? -40 : viewportWidth + 40;
  const endX = fromLeft ? viewportWidth + 40 : -40;
  const startY = viewportHeight * (0.04 + lane * 0.4);
  const drop = viewportHeight * (0.16 + hashRand(seed * 13 + cycle, 17) * 0.2);
  const x = startX + (endX - startX) * u;
  const y = startY + drop * u;
  const len = Math.hypot(endX - startX, drop) || 1;
  return {
    x,
    y,
    dx: (endX - startX) / len,
    dy: drop / len,
    tailPx: 70 + hashRand(seed * 7 + cycle, 19) * 80,
    alpha: Math.sin(Math.PI * u),
  };
}

export interface AstralDustMote {
  x: number; y: number;
  radiusPx: number;
  alpha: number;
  /** Parallax depth 0.25–1 (nearer motes drift more). */
  depth: number;
}

/**
 * One ambient cosmic dust mote at time `tSec`: seeded position
 * drifting slowly up and sideways, wrapping around the screen,
 * twinkling. Pure function of (index, t) — no state to keep.
 */
export function astralDustMote(
  index: number,
  tSec: number,
  viewportWidth: number,
  viewportHeight: number,
): AstralDustMote {
  const depth = 0.25 + hashRand(index, 23) * 0.75;
  const driftX = (hashRand(index, 29) - 0.5) * 7 * depth;
  const driftY = -(3 + hashRand(index, 31) * 8) * depth;
  const wrap = (v: number, span: number) =>
    span > 0 ? ((v % span) + span) % span : 0;
  const x = wrap(hashRand(index, 37) * viewportWidth + driftX * tSec, viewportWidth);
  const y = wrap(hashRand(index, 41) * viewportHeight + driftY * tSec, viewportHeight);
  const twinkle = 0.5 + 0.5 * Math.sin(tSec * (0.6 + depth) + index * 2.39);
  return {
    x,
    y,
    radiusPx: 0.6 + depth * 1.5,
    alpha: 0.08 + twinkle * 0.3 * depth,
    depth,
  };
}

/**
 * Pulsar beam strength from journey progress: beams wake as
 * the destination star brightens through the approach and
 * sweep until the planet resolves over them.
 */
export function astralPulsarStrength(progress: number, resolve: number): number {
  const p = Math.min(1, Math.max(0, progress));
  const r = Math.min(1, Math.max(0, resolve));
  return Math.pow(p, 1.4) * (1 - r);
}
