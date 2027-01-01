import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { StarMap, type StarMapNode } from "./StarMap";
import {
  openingNarrationCueForStep, openingNarrationSetForDeaths,
  scaledOpeningNarrationThresholds,
} from "../../server/src/openingNarration";
import { requiredForDeaths } from "./approachDecay";
import {
  ASTRAL_BRANCH_TAPS, ASTRAL_FORK_STEP, ASTRAL_HOUSE_STEP, ASTRAL_TOTAL_TAPS,
  FORK_INFO, FORK_POSITIONS, astralDecoyPositions, astralLitSigns,
  astralSignStacks, astralSpecialStarKind, astralSpecialStarPosition,
  astralTargetPosition,
  branchPosition, isAstralMilestone, mergeAstralJourney, milestoneForStep,
  normalizeAstralJourney, readLocalAstralJourney, saveLocalAstralJourney,
  segmentForStep, type AstralFork, type AstralJourneyState,
} from "./astralJourney";
import {
  BLOOD_HINT_CLEAR, BloodHints, SEAM_GLINT_ACTIVE_S, SEAM_GLINT_PERIOD_S,
  TOOL_GLINT_ACTIVE_S, TOOL_GLINT_PERIOD_S, bloodHintCount, blurAlternation,
  forcepsMarkerStates, glintEnvelope, glintTargetTool, seamGlints,
} from "./surgeryGuidance";
import {
  APPROACH_KEYBOARD_AWARD, APPROACH_TARGET_RINGS, DARK_ROOM_TAP_SCALE,
  approachAwardForDistance,
  approachAwardWithBonuses, approachTargetDiameterPx,
  emptyApproachAwardCounts, emptyApproachTelemetry, normalizeApproachProgress,
  type ApproachTelemetry,
} from "./approachTarget";
import {
  PARTICLE_CAP, PASSIVE_SHIMMER_ALPHA, PASSIVE_SHIMMER_SIZE_MIN,
  PASSIVE_SHIMMER_SIZE_SPAN, PASSIVE_SPARKLE_MOTION,
  RING_CYCLE_FRACTION, RING_GAP_FRACTION, RING_SOLID_FRACTION,
  RIPPLE_FROZEN_OFFSET_PX,
  RIPPLE_LINE_WIDTH_END_PX, RIPPLE_LINE_WIDTH_START_PX,
  RIPPLE_RAY_COUNT, RIPPLE_SPEED_PX_PER_SEC,
  SHIMMER_FLOW_UPDRAFT_PX_PER_SEC,
  SHIMMER_JOINT_LINE_SCALE, SHIMMER_LARGE_CHANCE,
  SHIMMER_LARGE_SCALE, TAP_SHIMMER_ALPHA,
  TAP_SHIMMER_SIZE_MIN, TAP_SHIMMER_SIZE_SPAN, advanceSparkleSustain,
  emptySparkleSustain, makeShimmerShape,
  passiveEmissionCount, rippleCrowdStyle, rippleFrozenCount,
  rippleFrozenScoringCount,
  rippleHoldWindowMs, rippleMergesWithPrevious, rippleRayStride,
  rippleStreakStyle, sampleRippleWavefrontInto,
  sampleShimmerSpin, sampleVisualSpawn,
  shimmerFlowInto, shimmerLightFromRotatedNormal,
  shimmerRotationMatrix, shimmerSpreadDriftPxPerSec,
  shimmerSpreadTargetX, shimmerStreamDelaySec, shimmerTravelLifeSec,
  sparkleSustainMultipliers, tapBurstModel, tapsPerSecond,
  traceRippleWavefront,
  type RippleRayPath, type ShimmerShape,
  type SparkleSustainMultipliers, type SparkleSustainState,
} from "./approachParticles";
import {
  APPROACH_TOTAL_CLICKS, BALL_GONE_TAPS, BALL_HOOP_AWARD,
  BALL_HOOP_COUNT, BALL_HOOP_ENTRANCE_SECONDS,
  BALL_HOOP_TAPS_TO_APPEAR, BALL_ORBIT_STEP_RADIANS,
  BALL_THROW_DOT_AWARD,
  BOUNCY_DOT_GRAB_DRAG_PX, BOUNCY_DOT_GRAB_HOLD_MS,
  advanceBouncyDotOrbit, ballHoopScale,
  ballHoops, bouncyDotColour,
  bouncyDotPerspectiveRadius, bouncyDotPhase, bouncyDotRadius,
  bouncyDotTapReaction, createBouncyDot, grabBouncyDot,
  bouncyDotProject, bouncyDotUnproject, moveHeldBouncyDot,
  rainbowRippleHue, resetBouncyDotOrbit,
  stagingFraction,
  stepBouncyDot, tapBouncyDot, throwBouncyDot,
  type BallHoop, type BouncyDotState,
} from "./bouncyDot";
import {
  emptyUpgradeTiers, shimmerCreditHundredths, upgradeEffects,
  type UpgradeTiers,
} from "../../server/src/upgrades";
import { resolveStoryCue, type StoryOverride } from "../../server/src/story";
import {
  ensureOpeningAudio, playBallAppear, playBallDisappear, playBallRelease,
  playBallTap, playDotTap, playHeartLayDown, playHeartSettled,
  playHoopScore, playHoopsAppear, playOrbTransform, playRippleCollide,
  playRippleRelease, startBallHold, stopBallHold, stopOpeningAudio,
  updateAmbientMusic, updateRevelationSwell,
} from "./openingAudio";
import {
  ASTRAL_DUST_COUNT, ASTRAL_PARTICLE_CAP, ASTRAL_RING_CAP,
  astralBurstModel, astralCometState, astralDustMote,
  astralParticlePosition, astralPulsarStrength, astralRingState,
  makeAstralBurst, makeAstralRings,
  type AstralFxParticle, type AstralFxRing,
} from "./astralFx";

/**
 * The approach: 360 progress units — an 80-progress bouncy red-dot
 * prelude (the first dot swells to a small minimalist orb, jumps erratically around the bottom half
 * bouncing away from taps with rainbow ripples, while a second
 * dot grows from a single pixel at the centre; see bouncyDot.ts)
 * in front of the old 280-progress staging — earned by
 * accuracy-weighted taps
 * against centred circles (bullseye plus three rings spaced
 * evenly out to the largest ring: diameters 75 / 50.5 / 26 /
 * 1.5% of scene width with base awards 0.12 / 0.30 / 0.66 /
 * 1.80 — the old flat 0.2 / 0.5 / 1.1 / 3 scaled by 0.60 —
 * multiplied by the soft-ceiling bonus (core ceilings
 * +200% roaming / +100% late zero upgrades, +300% / +200%
 * max Prism: bounce ceiling 100 approached by consecutive
 * hits, bar 34, frozen 33, charge 33, each saturating
 * exponentially), and streak milestones ×1.25/×1.5/×2 at
 * 50/100/200 streak taps; sustained reference run ~186
 * taps; outside 75% awards 0). The roaming ball is a bonus
 * extra interspersed with tapping the dot, never the primary
 * earner, with no instruction text: a little glowing dot
 * orbits the ball, stepping 10% of a circle per counted ball
 * tap, and ten taps (one full orbit) rotate two big hoops in
 * from off screen at the very top; catch and throw it through
 * each hoop (shrinking and slowing with perspective as it
 * rises; a scored hoop glows and disappears) for a small flat
 * bonus with no Shimmer;
 * through both, the ball disappears for 20 taps while dot tapping
 * earns as normal, then returns and repeats with hoops 20%
 * smaller each cycle. A 2.5% gap every 7.5% of circumference for
 * ripple bounce (5% solid between gaps, tiled as 13 gaps,
 * 32.5% open). A tiny flat
 * red circle pulses in blackness,
 * gains spherical depth, reveals a perspective room, transforms at a distance
 * into a heart that settles onto a rising podium, then ILY flashes into
 * surgery. The nine-step operation must be performed in exact order; failures
 * destabilize the patient, a second failure in an attempt flatlines and
 * restarts the full approach under triple-30 decay: clicks drop 30%
 * on Reset 1, the drop-rate decay starts at 30% and itself drops 30%
 * per reset (drop rates 30%, 21%, 16.59%, …), with no click floor —
 * see approachDecay.ts. Narration follows decay A, one fewer line
 * every reset through Reset 20 (23 → 4, then a four-line floor).
 * Deaths and cumulative
 * blood hints persist (scrawled, variable — see surgeryGuidance.tsx:
 * tray/seam glints, I/II forceps markers, 650ms blur hold cue).
 * Success extracts the tiny white dot into the astral plane and tiny planet.
 * All procedural canvas art; audio is synthesized and starts only on a tap.
 */

type Phase = "approach" | "ily" | "explode" | "white" | "really" | "surgeryFade" | "surgery" | "dying" | "opening" | "astral" | "entering";
type SurgeryStage =
  | "scalpel" | "trace" | "forceps" | "position" | "longpress"
  | "tweezers" | "tapHeart" | "dot" | "done";
type Tool = "scalpel" | "forceps" | "tweezers" | "clamp" | "scissors";

/** Old staging length; approach total is STEPS + the 80-progress
 *  red-dot prelude (360, bouncyDot.ts). Staging fractions are
 *  mapped through stagingFraction so orb/heart/podium timing is
 *  unchanged, just later. */
const STEPS = 280;
const BEAT_PERIOD = 0.95;

/**
 * Opening staging in staging click counts (after the 80-progress
 * red-dot prelude; add 80 for fresh-run progress, so death
 * restarts compress proportionally): tiny circle 1–38 (fresh
 * 81–118, the bouncy dot returning/merging through it), orb depth
 * 39–112, clear-orb dwell 113–150, heart transform 151–208
 * (complete click 208), podium begins rising at click 200 and
 * is fully risen by click 250, clear upright dwell 42 clicks
 * (209–250), lay-down 20 clicks (251–270), laid-down final
 * approach 271–280 before top-down ILY; the explosion tap is
 * separate.
 */
export const OPENING_TIMING = {
  totalClicks: 280,
  transformCompleteClick: 208,
  podiumRiseStartClick: 200,
  podiumFullyRisenClick: 250,
  uprightDwellStartClick: 209,
  uprightDwellEndClick: 250,
  layDownStartClick: 251,
  layDownEndClick: 270,
  finalApproachStartClick: 271,
} as const;

/** Podium rise progress at approach fraction p: begins on click 200
 *  (zero through click 199), fully risen by click 250. */
export function podiumProgress(p: number): number {
  return smooth(199 / STEPS, OPENING_TIMING.podiumFullyRisenClick / STEPS, p);
}
/** Lay-down pitch progress at approach fraction p: upright through the
 *  42-click dwell (to click 250), flat by click 270. */
export function layDownProgress(p: number): number {
  return smooth(
    (OPENING_TIMING.layDownStartClick - 1) / STEPS,
    OPENING_TIMING.layDownEndClick / STEPS,
    p,
  );
}
// Plain readable forms of the nine blood-hint slots (Dev editor
// defaults, accessible text). On screen they are scrawled symbols and
// fragmented variant wordings, never this list — see surgeryGuidance.
const BLOOD_HINTS = BLOOD_HINT_CLEAR;
export type DevParams = {
  baseTaps: number; glimmerRate: number; glimmerBrightness: number;
  glimmerSize: number; glimmerLifetime: number;
  heartScale: number; roomDepth: number; podiumHeight: number;
  volume: number; heartbeatVolume: number; ecgVolume: number; noiseVolume: number;
  explosionSeed: number; explosionIntensity: number;
  explosionSegments: number; explosionOctaves: number; explosionWarp: number;
  explosionPalette: number; explosionSpeed: number;
  noiseScale: number; breathingRate: number; starDensity: number; lavenderDensity: number;
  traceTolerance: number; longPressMs: number; dotSize: number; ecgRate: number;
  outerDiameterPercent: number;
  hints: string[] | null;
  reducedMotion: boolean; showHitboxes: boolean;
  /** Display the approach target rings in the dark room (owner toggle). */
  showTargetRings: boolean;
};
export const DEFAULT_DEV_PARAMS: DevParams = {
  baseTaps: 360, glimmerRate: 1, glimmerBrightness: 1,
  glimmerSize: 1, glimmerLifetime: 1,
  heartScale: 1, roomDepth: 1, podiumHeight: 1,
  volume: 1, heartbeatVolume: 1, ecgVolume: 1, noiseVolume: 1,
  explosionSeed: -1, explosionIntensity: 1,
  explosionSegments: 12, explosionOctaves: 3, explosionWarp: 1,
  explosionPalette: 0, explosionSpeed: 1,
  noiseScale: 1, breathingRate: 1, starDensity: 1, lavenderDensity: 1,
  traceTolerance: 1, longPressMs: 650, dotSize: 1, ecgRate: 1,
  outerDiameterPercent: 75,
  hints: null,
  reducedMotion: false, showHitboxes: false, showTargetRings: false,
};
export { requiredForDeaths, BLOOD_HINTS };
const TOOLS: { id: Tool; label: string }[] = [
  { id: "scalpel", label: "Take the scalpel from the instrument tray" },
  { id: "forceps", label: "Take the forceps from the instrument tray" },
  { id: "tweezers", label: "Take the tweezers from the instrument tray" },
  { id: "clamp", label: "Take the clamp from the instrument tray" },
  { id: "scissors", label: "Take the scissors from the instrument tray" },
];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Revelation (Stage 2) timing, single source for the phase machine,
 * shader, canvas fallback and Dev audit checks. The explosion itself
 * is unchanged at 2.3s (1.2s reduced motion); the solid-white hold
 * doubled from 0.55s to 1.1s. “I really do” runs about 20% faster
 * than the old 8.2s (Dayne) while the words still fade slowly:
 * each word keeps its slow 1.6s fade-in but the next begins after
 * a 0.7s stagger, overlapping the fade; the complete phrase holds
 * 1.4s, then fades out slowly over 2.0s into the gradual, blurry
 * surgery fade — 6.4s total for the really phase.
 */
export const REVELATION_TIMING = {
  explosionSeconds: 2.3,
  explosionReducedSeconds: 1.2,
  whiteSeconds: 1.1,
  wordFadeSeconds: 1.6,
  wordStaggerSeconds: 0.7,
  words: ["I", "really", "do"],
  reallyHoldSeconds: 1.4,
  reallyFadeOutSeconds: 2,
  get reallySeconds() {
    return this.wordStaggerSeconds * (this.words.length - 1) +
      this.wordFadeSeconds +
      this.reallyHoldSeconds + this.reallyFadeOutSeconds;
  },
} as const;

/**
 * Explosion wavefront radius in shader uv units (uv spans ±1 across
 * the shorter screen edge, centred on the heart). Colour begins at
 * the heart centre and the reveal front travels radially outward,
 * reaching past the farthest corner (≤2.75 uv) by 65% of the
 * explosion, before the white bloom takes over.
 */
export function explosionWavefrontRadius(progress: number): number {
  return 2.75 * Math.pow(clamp01(progress / 0.65), 0.85);
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Patient logarithmic/exponential approach scale: tiny early, close late. */
function approachVisual(p: number): number {
  return (Math.exp(3 * clamp01(p)) - 1) / (Math.exp(3) - 1);
}
/** Orb distance factor: starts twice as far away (half the angular
 *  size) and closes gradually to the unchanged close framing by the
 *  time the heart transform completes. */
export function orbDistanceFactor(p: number): number {
  return lerp(2, 1, smooth(0, 0.74, p));
}
function heartRadius(p: number, W: number, H: number): number {
  return lerp(1.7, Math.min(W, H) * 0.21, approachVisual(p)) / orbDistanceFactor(p);
}

/** Subtle walking-gait camera offset: tap-synced bob/sway (one
 *  footfall per tap) plus gentle continuous motion. Translation
 *  only — no camera roll/rotation (Dayne: the room is a standard
 *  cube in the distance and nothing rotates it). Eases in after
 *  the tiny-circle opening and out as the heart lays down, so the
 *  top-down ILY reveal is stable. Reduced motion disables it. */
export function cameraGait(
  p: number, steps: number, t: number, reduced: boolean,
): { x: number; y: number; envelope: number } {
  const envelope = reduced
    ? 0
    : smooth(0.015, 0.1, p) * (1 - layDownProgress(p));
  const phase = (steps + 0.5) * Math.PI;
  return {
    x: (Math.sin(phase) * 4 + Math.sin(t * 1.7) * 1.5) * envelope,
    y: (-Math.abs(Math.sin(phase)) * 5 + Math.sin(t * 3.2) * 1.2) * envelope,
    envelope,
  };
}

/**
 * Exact current dot/orb/heart centre in scene coordinates — the
 * same centre drawRoom draws at (no camera roll/rotation):
 * pointer parallax, walking gait, podium rise, lay-down shift and
 * the Dev heart-scale all move it. `x/y` are the scoring centre;
 * `rawX/rawY` are the same point, kept for existing callers.
 */
export function approachTargetCentre(args: {
  W: number; H: number; p: number; gaitSteps: number; t: number;
  reduced: boolean; pointerX: number; pointerY: number; heartScale: number;
}): {
  x: number; y: number; rawX: number; rawY: number; cx: number; cy: number;
  r: number; visual: number;
  gait: { x: number; y: number; envelope: number };
} {
  const { W, H, p, gaitSteps, t, reduced, pointerX, pointerY, heartScale } = args;
  const visual = approachVisual(p);
  const gait = cameraGait(p, gaitSteps, t, reduced);
  const cx = W / 2 + pointerX * 14 * visual + gait.x;
  const cy = H * 0.46 + pointerY * 10 * visual + gait.y;
  const r = heartRadius(p, W, H) * heartScale;
  const podiumQ = podiumProgress(p);
  const lay = layDownProgress(p);
  const rawY = cy + r * 0.05 * podiumQ + r * 0.22 * lay + r * 0.035 * Math.sin(lay * Math.PI);
  const rawX = cx;
  return {
    x: rawX, y: rawY,
    rawX, rawY, cx, cy, r, visual, gait,
  };
}

/**
 * Map a client pointer position into unscaled scene coordinates.
 * The canvas bounding rect includes the Dev drawer's 70% x 70%
 * content transform, so the same mapping serves normal play and
 * the scaled Dev scene.
 */
export function mapClientPointToScene(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  sceneWidth: number,
  sceneHeight: number,
): { x: number; y: number } {
  if (rect.width === 0 || rect.height === 0) return { x: clientX, y: clientY };
  return {
    x: ((clientX - rect.left) / rect.width) * sceneWidth,
    y: ((clientY - rect.top) / rect.height) * sceneHeight,
  };
}

function hexRgb(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mix(c1: string, c2: string, t: number, alpha = 1): string {
  const [r1, g1, b1] = hexRgb(c1);
  const [r2, g2, b2] = hexRgb(c2);
  return `rgba(${Math.round(lerp(r1, r2, t))},${Math.round(lerp(g1, g2, t))},${Math.round(lerp(b1, b2, t))},${alpha})`;
}

/** Lub-dub pulse envelope, phase 0..1 within one beat. */
function beatPulse(phase: number): number {
  const lub = Math.exp(-Math.pow(phase / 0.075, 2));
  const dub = 0.62 * Math.exp(-Math.pow((phase - 0.19) / 0.06, 2));
  return Math.min(1, lub + dub);
}

/** Deterministic pseudo-random from an index, for dust / speckles / petals. */
function rand(i: number, salt = 0): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

interface IntroState {
  phase: Phase;
  step: number;
  requiredSteps: number;
  deaths: number;
  /** Dev-only narration preview override; null follows actual deaths. */
  narrationResetOverride: number | null;
  p: number;
  pTarget: number;
  phaseStart: number;
  startedAt: number;
  pointerX: number;
  pointerY: number;
  stage: SurgeryStage;
  incision: number;
  openAmt: number;
  openTarget: number;
  forcepsPosition: number;
  attemptFailures: number;
  totalFailures: number;
  rapidUntil: number;
  astralP: number;
  astralTarget: number;
  /** Stage 4 journey step (floor of navProgress), 0..160. */
  navStep: number;
  /** Fractional astral tapper progress, 0..160. */
  navProgress: number;
  navAttempts: number;
  navWrong: number;
  navWrongAt: number;
  fork: AstralFork | null;
  reward: string;
  revisited: AstralFork[];
  revisit: { branch: AstralFork; taps: number; progress: number } | null;
  /** Owner Dev preview jumps never persist over Riss's journey. */
  astralDevPreview: boolean;
  toolX: number;
  toolY: number;
  toolDown: boolean;
  toolSeenAt: number;
  beatStart: number;
  beatPeriod: number;
  beatCount: number;
  surgeryAt: number;
  stageAt: number;
  done: boolean;
}

function readLocalApproach(replay: boolean): number {
  if (replay || typeof window === "undefined") return 0;
  try {
    const raw = Number(window.localStorage.getItem("ily-approach-step") ?? 0);
    let value = Number.isFinite(raw) ? Math.max(0, raw) : 0;
    // One-time 140 -> 280 doubling: preserve the fraction of the
    // approach already walked instead of sending her backwards.
    if (!window.localStorage.getItem("ily-approach-280-migrated")) {
      if (value > 0 && value <= 140) {
        value = Math.min(STEPS, value * 2);
        window.localStorage.setItem("ily-approach-step", String(value));
      }
      window.localStorage.setItem("ily-approach-280-migrated", "1");
    }
    // One-time 280 -> 340 lengthening: the 60-progress bouncy
    // red-dot prelude sits in front of the old staging, so an
    // in-progress approach shifts +60 and resumes at the same
    // staging point instead of replaying the prelude.
    if (!window.localStorage.getItem("ily-approach-340-migrated")) {
      if (value > 0 && value <= STEPS) {
        value = value + 60;
        window.localStorage.setItem("ily-approach-step", String(value));
      }
      window.localStorage.setItem("ily-approach-340-migrated", "1");
    }
    // One-time 340 -> 360 stretch (start a bit longer): the
    // prelude grew 60 -> 80 in front of the staging, so an
    // in-progress approach shifts +20 and resumes at the same
    // staging point instead of replaying the stretched start.
    if (!window.localStorage.getItem("ily-approach-360-migrated")) {
      if (value > 0 && value <= 340) {
        value = value + 20;
        window.localStorage.setItem("ily-approach-step", String(value));
      }
      window.localStorage.setItem("ily-approach-360-migrated", "1");
    }
    // Fractional awards persist as exact hundredths; an old
    // whole value such as 160 therefore resumes as 160.00.
    return normalizeApproachProgress(value, APPROACH_TOTAL_CLICKS);
  } catch {
    return 0;
  }
}

function readLocalDeaths(): number {
  if (typeof window === "undefined") return 0;
  try {
    const value = Number(window.localStorage.getItem("ily-surgery-deaths") ?? 0);
    return Number.isFinite(value) ? Math.min(30, Math.max(0, Math.floor(value))) : 0;
  } catch {
    return 0;
  }
}

function readLocalFailures(): number {
  if (typeof window === "undefined") return 0;
  try {
    const value = Number(window.localStorage.getItem("ily-surgery-failures") ?? 0);
    return Number.isFinite(value) ? Math.min(30, Math.max(0, Math.floor(value))) : 0;
  } catch {
    return 0;
  }
}

export function Intro({
  soundOn,
  onToggleSound,
  onDone,
  onSkip,
  persistedStep = 0,
  persistedAstral = null,
  checkpoint = false,
  onCheckpoint,
  replay = false,
  onApproachProgress,
  onAstralProgress,
  onApproachTap,
  getComboSnapshot,
  onRippleHold,
  onApproachTelemetry,
  upgradeTiers = emptyUpgradeTiers(),
  storyOverrides = [],
  onShimmerCredit,
  onEarning,
  devParams = DEFAULT_DEV_PARAMS,
  devJump = null,
  onDevState,
}: {
  soundOn: boolean;
  onToggleSound: () => void;
  onDone: () => void;
  onSkip: () => void;
  persistedStep?: number;
  persistedAstral?: AstralJourneyState | null;
  checkpoint?: boolean;
  onCheckpoint?: () => void;
  replay?: boolean;
  onApproachProgress?: (step: number, reset?: boolean, force?: boolean) => void;
  onAstralProgress?: (journey: AstralJourneyState) => void;
  /** Exactly one tap-combo unit per physical approach tap, any award. */
  onApproachTap?: () => void;
  /** Border tap-combo bar state, read after each tap's press: the
   *  bar's height sets the ripple's hold window (and astral
   *  stardust count). Frozen satellites / orbital rings collect
   *  per 20 combo built into the streak itself, never from the
   *  bar's total. The ripple is not visually linked to the bar. */
  getComboSnapshot?: () => { totalUnits: number; colourHex: string };
  /** Start the bar's release shimmer for a held ripple: it drops
   *  from the bar's highest filled point to the bottom centre
   *  twice per hold window, the second pass arriving as the
   *  ripple releases. */
  onRippleHold?: (durationSec: number) => void;
  onApproachTelemetry?: (telemetry: ApproachTelemetry) => void;
  /** Shimmer upgrade tiers (persist across resets; zero = base game). */
  upgradeTiers?: UpgradeTiers;
  /** Story narration overrides from dev_content (story:<cue-id>). */
  storyOverrides?: readonly StoryOverride[];
  /** Shimmer credit earned by a tap, in hundredths. */
  onShimmerCredit?: (creditHundredths: number) => void;
  /** Last tap's earning values (Lens readout). */
  onEarning?: (earning: {
    award: number; baseAward: number; bonusPercent: number;
    creditHundredths: number; streakTaps: number;
    milestoneMultiplier: number;
  }) => void;
  devParams?: DevParams;
  devJump?: { scene: string; nonce: number } | null;
  onDevState?: (state: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const shaderCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const explosionSeed = useRef(Math.random() * 100);
  // Per-run blood-scrawl seed; deaths reshuffle the variants.
  const bloodSeed = useRef(Math.floor(Math.random() * 100000));
  const [shaderMode, setShaderMode] = useState<"webgl" | "canvas-fallback">("webgl");
  const audioRef = useRef<AudioContext | null>(null);
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;
  const devRef = useRef(devParams);
  devRef.current = devParams;
  const progressRef = useRef(onApproachProgress);
  progressRef.current = onApproachProgress;
  const telemetryRef = useRef(onApproachTelemetry);
  telemetryRef.current = onApproachTelemetry;
  const approachTapRef = useRef(onApproachTap);
  approachTapRef.current = onApproachTap;
  const comboSnapshotRef = useRef(getComboSnapshot);
  comboSnapshotRef.current = getComboSnapshot;
  const rippleHoldRef = useRef(onRippleHold);
  rippleHoldRef.current = onRippleHold;
  const upgradeEffectsRef = useRef(upgradeEffects(upgradeTiers));
  upgradeEffectsRef.current = upgradeEffects(upgradeTiers);
  const storyOverridesRef = useRef(storyOverrides);
  storyOverridesRef.current = storyOverrides;
  const shimmerCreditRef = useRef(onShimmerCredit);
  shimmerCreditRef.current = onShimmerCredit;
  const earningRef = useRef(onEarning);
  earningRef.current = onEarning;
  const approachTouched = useRef(false);
  const reducedRef = useRef(false);
  reducedRef.current =
    devParams.reducedMotion ||
    (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const initialDeaths = readLocalDeaths();
  const initialRequired = requiredForDeaths(initialDeaths, devParams.baseTaps);
  const initialStep = normalizeApproachProgress(readLocalApproach(replay), initialRequired);
  const initialFailures = readLocalFailures();
  const localCheckpoint = (() => {
    try { return window.localStorage.getItem("ily-checkpoint") === "1"; }
    catch { return false; }
  })();
  const hasCheckpoint = checkpoint || localCheckpoint;
  const initialJourney = mergeAstralJourney(
    readLocalAstralJourney(),
    persistedAstral ? normalizeAstralJourney(persistedAstral) : readLocalAstralJourney(),
  );
  const st = useRef<IntroState>({
    // Reload mid-Stage-4 resumes in the astral phase, never Surgery.
    phase: !replay && (hasCheckpoint || initialJourney.step > 0)
      ? "astral"
      : initialStep >= initialRequired ? "surgery" : "approach",
    step: initialStep,
    requiredSteps: initialRequired,
    deaths: initialDeaths,
    narrationResetOverride: null,
    p: initialStep / initialRequired,
    pTarget: initialStep / initialRequired,
    phaseStart: performance.now() / 1000,
    startedAt: performance.now() / 1000,
    pointerX: 0,
    pointerY: 0,
    stage: "scalpel",
    incision: 0,
    openAmt: 0,
    openTarget: 0,
    forcepsPosition: 0,
    attemptFailures: 0,
    totalFailures: initialFailures,
    rapidUntil: 0,
    astralP: initialJourney.step / ASTRAL_TOTAL_TAPS,
    astralTarget: initialJourney.step / ASTRAL_TOTAL_TAPS,
    navStep: initialJourney.step,
    navProgress: initialJourney.progress ?? initialJourney.step,
    navAttempts: initialJourney.attempts,
    navWrong: -1,
    navWrongAt: 0,
    fork: initialJourney.fork,
    reward: initialJourney.reward,
    revisited: initialJourney.revisited,
    revisit: null,
    astralDevPreview: false,
    toolX: 0,
    toolY: 0,
    toolDown: false,
    toolSeenAt: 0,
    beatStart: performance.now() / 1000,
    beatPeriod: BEAT_PERIOD,
    beatCount: 0,
    surgeryAt: performance.now() / 1000,
    stageAt: performance.now() / 1000,
    done: false,
  });
  const [phase, setPhase] = useState<Phase>(st.current.phase);
  const [step, setStep] = useState(initialStep);
  const [requiredSteps, setRequiredSteps] = useState(initialRequired);
  const [approachTelemetry, setApproachTelemetry] = useState<ApproachTelemetry>(
    () => emptyApproachTelemetry(initialStep, initialRequired),
  );
  const approachTelemetryRef = useRef(approachTelemetry);
  const publishApproachTelemetry = (next: ApproachTelemetry) => {
    approachTelemetryRef.current = next;
    setApproachTelemetry(next);
    telemetryRef.current?.(next);
  };
  const resetApproachTelemetry = (progress: number, required: number) => {
    publishApproachTelemetry(emptyApproachTelemetry(progress, required));
  };
  const [deaths, setDeaths] = useState(initialDeaths);
  const [stage, setStage] = useState<SurgeryStage>("scalpel");
  const [forcepsPosition, setForcepsPosition] = useState(0);
  const [totalFailures, setTotalFailures] = useState(initialFailures);
  const [navStep, setNavStep] = useState(initialJourney.step);
  const [navProgress, setNavProgress] = useState(
    initialJourney.progress ?? initialJourney.step);
  const [navAttempts, setNavAttempts] = useState(initialJourney.attempts);
  const [fork, setFork] = useState<AstralFork | null>(initialJourney.fork);
  const [revisit, setRevisit] = useState<
    { branch: AstralFork; taps: number; progress: number } | null>(null);
  const navDone = navStep >= ASTRAL_HOUSE_STEP && !revisit;
  const humRef = useRef<{ osc: OscillatorNode; gain: GainNode } | null>(null);
  // Previous frame's staging fraction, for one-shot opening
  // sounds on threshold crossings (orb transform, lay-down).
  const prevStagingRef = useRef(0);
  const flatRef = useRef<{ osc: OscillatorNode; gain: GainNode } | null>(null);
  const noiseRef = useRef<{ source: AudioBufferSourceNode; gain: GainNode } | null>(null);
  const [hint, setHint] = useState("");
  const [narrationCues, setNarrationCues] = useState<
    { key: number; text: string; out: boolean; cueId?: string; long?: boolean }[]
  >([]);
  const narrationCuesRef = useRef<
    { key: number; text: string; out: boolean; cueId?: string; long?: boolean }[]>([]);
  const shownStoryCues = useRef(new Set<string>());
  const narrationKeyRef = useRef(0);
  const narrationTimersRef = useRef(new Map<number, number>());
  const [mapOpen, setMapOpen] = useState(false);
  const heartPointer = useRef<{
    x: number; y: number; startedAt: number; moved: boolean;
    longFired: boolean; strokeFailed: boolean;
  } | null>(null);
  const longPressTimer = useRef<number | null>(null);
  const suppressToolClick = useRef(false);
  type SparkleParticle = {
    x: number; y: number; vx: number; vy: number;
    age: number; life: number; hue: number; size: number;
    phase: number; wander?: number;
    /** Trend-to-straight-up rate (1/s) and terminal rise speed. */
    align: number; rise: number;
    /** Eventual sideways drift (px/s): lands it across the full
     *  width by the time it reaches the very top. */
    driftX: number;
    /** Crumpled faceted leaf/paper geometry for this shimmer. */
    shape: ShimmerShape;
    /** Current 3D tumble angles and per-axis angular velocities. */
    rotX: number; rotY: number; rotZ: number;
    spinX: number; spinY: number; spinZ: number;
    /** Leaf flutter: sideways sway amplitude/frequency. */
    flutterAmp: number; flutterFreq: number;
    alphaScale: number;
  };
  // Passive shimmers sit behind the room; tap-ejected shimmers and
  // ripples draw in front of it. Both spawn on a ~30px ring above
  // the dot — passive in the top-centred 90° arc, tap ejections
  // across the top 180° — trend to floating directly upwards while
  // spreading out to basically cover the full width by the very
  // top, and live long enough to reach that top edge. Sparse,
  // small and faint. Each is a crumpled faceted leaf/paper scrap
  // tumbling in 3D, its faces sparkling as they catch the light.
  const sparkles = useRef<SparkleParticle[]>([]);
  const tapSparkles = useRef<SparkleParticle[]>([]);
  // Tap-rate sustain: trailing-3s rate drives ejection count;
  // holding ≥90% of the 3s baseline grows sparkles (3–15s) then
  // steps brightness/spin every 15s up to 1 minute.
  const approachTapTimes = useRef<number[]>([]);
  const sparkleSustain = useRef<SparkleSustainState>(emptySparkleSustain());
  const sparkleMultipliers = useRef<SparkleSustainMultipliers>(
    sparkleSustainMultipliers(0),
  );
  const ripples = useRef<{
    /** Origin: the streak's first tap location (centre only for
     *  keyboard taps); merged taps charge this same ripple. */
    x: number; y: number;
    /** Target centre the invisible award rings are centred on. */
    cx: number; cy: number;
    /** First tap of the streak. */
    at: number;
    /** Most recent tap merged into this ripple. While taps keep
     *  landing within the hold window of it, the ripple is held
     *  at minimum radius and keeps charging. */
    lastTapAt: number;
    /** Current hold window (ms): grows with the combo bar's
     *  height at the latest tap; the bar shimmer travels it. */
    holdWindowMs: number;
    /** Frozen satellite ripples collected around this one
     *  (1 at 20 taps merged into this streak, +1 every 20,
     *  max 5; a fresh ripple starts at 0 whatever the bar
     *  says); never decreases during the streak. */
    frozenCount: number;
    /** When the streak broke and the ripple was released from
     *  minimum radius; null while still held/charging. */
    releasedAt: number | null;
    /** Combined charge: sum of merged taps' ripple weights. */
    charge: number;
    /** Taps combined into this ripple (1 = no merge yet). */
    taps: number;
    /** Release speed: base × streak speed multiplier. */
    speedPxPerSec: number;
    startRadius: number; maxRadius: number; alpha: number;
    hue: number;
    /**
     * Ray paths traced once at the streak's first tap: the
     * wavefront bounces off the invisible rings (through their
     * holes only), and each frame just samples where the rays
     * have got to.
     */
    paths: RippleRayPath[];
    /** One-shot sound flags: release whoosh / target collide. */
    soundedRelease?: boolean;
    soundedCollide?: boolean;
  }[]>([]);
  // Scoring streak: the charge/frozen state that pays the
  // progress bonus, tracked on every approach tap whether or
  // not the visual ripple is drawn (reduced motion earns the
  // same bonuses). The visual ripple mirrors these numbers.
  const scoringStreak = useRef<{
    lastTapAt: number;
    holdWindowMs: number;
    charge: number;
    taps: number;
    /** Drawn frozen satellites (visual cap); scoring is uncapped. */
    frozenCount: number;
    /** Consecutive target hits; a miss resets it to 0. */
    consecutiveBounceHits: number;
  } | null>(null);
  // Physical approach taps this attempt (telemetry). Reset on
  // death/fresh mount, never on substage. No screen flash on
  // tap (Dayne: disabled).
  const approachTapCount = useRef(0);
  // Bouncy first dot (red-dot prelude): physics state + its
  // rainbow ripples. The second dot is the staged centre dot.
  const bouncyDot = useRef<BouncyDotState | null>(null);
  const rainbowRipples = useRef<
    { x: number; y: number; at: number; strength: number }[]
  >([]);
  // Bounce tier 3 rainbow trail positions.
  const orbTrail = useRef<{ x: number; y: number; at: number }[]>([]);
  const ensureBouncyDot = (W: number, H: number): BouncyDotState => {
    if (!bouncyDot.current) bouncyDot.current = createBouncyDot(W, H);
    return bouncyDot.current;
  };
  // Grab-and-throw (Dayne): press on the roaming ball and
  // hold (or drag) to catch it, release to fling it at the
  // other dot. A quick press stays a normal tap.
  const ballGrab = useRef<{
    pointerId: number;
    startX: number; startY: number;
    samples: { x: number; y: number; t: number }[];
    grabbed: boolean;
    timer: number;
    target: HTMLElement | null;
  } | null>(null);
  const suppressApproachClickUntil = useRef(0);
  const [ballHeld, setBallHeld] = useState(false);
  // Hoop cycle (Dayne): the ball is a bonus extra between dot
  // taps. "tapping": count ball taps toward the hoops;
  // "hoops": two big hoops rotated in, throw through each;
  // "gone": both scored, ball disappeared for 20s (dot tapping
  // earns as normal), then it returns, taps reset, and the
  // next cycle's hoops are 20% smaller.
  type BallHoopCycle = {
    phase: "tapping" | "hoops" | "gone";
    taps: number;
    cycle: number;
    appearedAt: number;
    scoredAt: (number | null)[];
    goneAt: number;
    /** Counted taps since it disappeared; returns at 20. */
    goneTaps: number;
    returnGlowAt: number;
    announced: boolean;
    lastCountdown: number;
  };
  const freshBallHoopCycle = (cycle = 0): BallHoopCycle => ({
    phase: "tapping", taps: 0, cycle, appearedAt: 0,
    scoredAt: Array.from({ length: BALL_HOOP_COUNT }, () => null),
    goneAt: 0, goneTaps: 0, returnGlowAt: 0, announced: false,
    lastCountdown: -1,
  });
  const ballHoopCycle = useRef<BallHoopCycle>(freshBallHoopCycle());
  const [ballHoopSnapshot, setBallHoopSnapshot] =
    useState<BallHoopCycle>(() => ({ ...ballHoopCycle.current }));
  const [hoopScores, setHoopScores] = useState(0);
  const [ballGoneTapsLeft, setBallGoneTapsLeft] =
    useState<number | null>(null);
  const publishBallHoopCycle = () =>
    setBallHoopSnapshot({ ...ballHoopCycle.current,
      scoredAt: [...ballHoopCycle.current.scoredAt] });
  const clearBallGrab = () => {
    if (ballGrab.current) window.clearTimeout(ballGrab.current.timer);
    ballGrab.current = null;
    setBallHeld(false);
    stopBallHold();
  };
  const resetBallHoopCycle = (cycle = 0) => {
    ballHoopCycle.current = freshBallHoopCycle(cycle);
    if (bouncyDot.current) resetBouncyDotOrbit(bouncyDot.current);
    setBallGoneTapsLeft(null);
    clearBallGrab();
    publishBallHoopCycle();
  };
  // Astral FX: stardust bursts + orbital rings from star taps,
  // space-themed counterpart to the dark room's shimmers/ripples.
  const astralFx = useRef<{
    particles: AstralFxParticle[];
    rings: AstralFxRing[];
    tapTimes: number[];
    /** Consecutive correct star taps: extra orbital rings
     *  collect one per 20 of these, never from the bar total;
     *  a wrong star breaks the streak back to 0. */
    streakTaps: number;
  }>({ particles: [], rings: [], tapTimes: [], streakTaps: 0 });

  const setPhaseBoth = (next: Phase, now: number) => {
    st.current.phase = next;
    st.current.phaseStart = now;
    setPhase(next);
  };

  /* Opening narration: at most two layers exist briefly while the old
     line crossfades out under the new one; neither can stack further. */
  const setNarrationCuesBoth = (
    next: { key: number; text: string; out: boolean; cueId?: string; long?: boolean }[],
  ) => {
    narrationCuesRef.current = next;
    setNarrationCues(next);
  };
  const scheduleNarrationRemoval = (key: number, delay: number) => {
    const existing = narrationTimersRef.current.get(key);
    if (existing) window.clearTimeout(existing);
    narrationTimersRef.current.set(key, window.setTimeout(() => {
      narrationTimersRef.current.delete(key);
      setNarrationCuesBoth(narrationCuesRef.current.filter((cue) => cue.key !== key));
    }, delay));
  };
  // Dark-room (opening) messages last twice as long (Dayne,
  // 2027-01-01): 7.3s removal + the ily-narration-long 7.2s
  // fade, vs 3.65s/3.6s for every later stage's cue.
  const showNarration = (text: string, cueId?: string, long = false) => {
    const key = narrationKeyRef.current + 1;
    narrationKeyRef.current = key;
    const previous = narrationCuesRef.current[narrationCuesRef.current.length - 1];
    if (previous) scheduleNarrationRemoval(previous.key, 500);
    setNarrationCuesBoth([
      ...(previous ? [{ ...previous, out: true }] : []),
      { key, text, out: false, cueId, long },
    ]);
    scheduleNarrationRemoval(key, long ? 7300 : 3650);
  };
  const fadeNarrationOut = () => {
    const next = narrationCuesRef.current.map((cue) => ({ ...cue, out: true }));
    next.forEach((cue) => scheduleNarrationRemoval(cue.key, 500));
    setNarrationCuesBoth(next);
  };
  const clearNarration = () => {
    narrationTimersRef.current.forEach((timer) => window.clearTimeout(timer));
    narrationTimersRef.current.clear();
    setNarrationCuesBoth([]);
  };
  useEffect(() => () => {
    narrationTimersRef.current.forEach((timer) => window.clearTimeout(timer));
    narrationTimersRef.current.clear();
  }, []);
  /**
   * Stage narration (story registry): show a cue once per
   * session instance key, honouring overrides/disabled.
   * Opening cues keep their threshold system; every other
   * stage enters through here.
   */
  const showStoryCue = (cueId: string, instanceKey = cueId, suffix = "") => {
    if (shownStoryCues.current.has(instanceKey)) return;
    const text = resolveStoryCue(cueId, storyOverridesRef.current);
    if (!text) return;
    shownStoryCues.current.add(instanceKey);
    setHint("");
    showNarration(text + suffix, cueId);
  };
  useEffect(() => {
    telemetryRef.current?.(approachTelemetryRef.current);
    // Publish the resumed fractional progress to Dev on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- audio: synthesized, only after a user gesture ----------
     One shared context (openingAudio.ts) carries the heartbeat,
     ambient progressive music, dark-room effects and the
     Revelation swells, so the cut to silence silences all of it. */
  const ensureAudio = () => {
    const shared = ensureOpeningAudio();
    if (shared) audioRef.current = shared;
  };
  const rippleSound = (kind: "release" | "collide", charge01: number) => {
    if (!soundRef.current) return;
    const volume = devRef.current.volume;
    if (kind === "release") playRippleRelease(charge01, { volume });
    else playRippleCollide(charge01, { volume });
  };

  const thump = (when: number, freq: number, rawVol: number) => {
    const vol = rawVol * devRef.current.volume * devRef.current.heartbeatVolume;
    const ctxA = audioRef.current;
    if (!ctxA || vol <= 0.003) return;
    const osc = ctxA.createOscillator();
    const gain = ctxA.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.62), when + 0.14);
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.2);
    osc.connect(gain).connect(ctxA.destination);
    osc.start(when);
    osc.stop(when + 0.24);
  };

  const ecgBeep = (when: number, freq: number, rawVol: number) => {
    const vol = rawVol * devRef.current.volume * devRef.current.ecgVolume;
    const ctxA = audioRef.current;
    if (!ctxA || vol <= 0.003) return;
    const osc = ctxA.createOscillator();
    const gain = ctxA.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.008);
    gain.gain.setValueAtTime(vol, when + 0.055);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.11);
    osc.connect(gain).connect(ctxA.destination);
    osc.start(when);
    osc.stop(when + 0.13);
  };

  const vibrate = (ms: number) => {
    if (reducedRef.current) return;
    try { navigator.vibrate?.(ms); } catch { /* unsupported */ }
  };

  /**
   * One crumpled shimmer: variable faceted shape, random 3D
   * tumble, leaf flutter, a life sized from spawn height / rise
   * speed / align lag so it reaches the very top of the screen
   * before fading across the top edge, and a sideways drift
   * that spreads it out to its full-width target x by then.
   */
  const makeShimmerParticle = (args: {
    x: number; y: number; vx: number; vy: number; hue: number;
    size: number; wander: number; align: number; rise: number;
    alphaScale: number; targetX: number;
    /** Stream delay: held at negative age until its turn, so a
     *  tap burst flows out as a ribbon instead of one clump. */
    delaySec?: number;
  }): SparkleParticle => {
    const spin = sampleShimmerSpin();
    // Life sized against rise + the flow's updraft, so the
    // current carries it to the very top right as it fades
    // instead of blowing it off the top early.
    const life = shimmerTravelLifeSec({
      spawnY: args.y,
      riseSpeedPxPerSec:
        args.rise + SHIMMER_FLOW_UPDRAFT_PX_PER_SEC * Math.min(1, args.wander),
      spawnUpPxPerSec: -args.vy,
      alignRatePerSec: args.align,
    }) * devRef.current.glimmerLifetime;
    return {
      x: args.x,
      y: args.y,
      vx: args.vx,
      vy: args.vy,
      age: -(args.delaySec ?? 0),
      life,
      hue: args.hue,
      size: args.size,
      phase: Math.random() * Math.PI * 2,
      wander: args.wander,
      align: args.align,
      rise: args.rise,
      driftX: shimmerSpreadDriftPxPerSec({
        spawnX: args.x,
        targetX: args.targetX,
        vx: args.vx,
        alignRatePerSec: args.align,
        lifeSec: life,
      }),
      shape: makeShimmerShape(),
      rotX: Math.random() * Math.PI * 2,
      rotY: Math.random() * Math.PI * 2,
      rotZ: Math.random() * Math.PI * 2,
      spinX: spin.x,
      spinY: spin.y,
      spinZ: spin.z,
      flutterAmp: 5 + Math.random() * 15,
      flutterFreq: 1.6 + Math.random() * 2.6,
      alphaScale: args.alphaScale,
    };
  };

  /**
   * Passive sparkles for one heartbeat: virtually none at first
   * (expected ~0.02/beat at progress 0, rising with approach to
   * ~0.47/beat — roughly half the old rate), only in the
   * top-centred 90° arc above the dot, starting on the ~30px
   * ring, trending quickly to straight up and spreading out to
   * cover the full width by the very top. Small and faint.
   */
  const emitSparkles = (progress: number) => {
    if (reducedRef.current) return;
    const count = Math.round(
      passiveEmissionCount(progress) * devRef.current.glimmerRate,
    );
    if (count <= 0) return;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const s = st.current;
    const centre = approachTargetCentre({
      W, H, p: s.phase === "ily" ? 1 : stagingFraction(s.p),
      gaitSteps: s.p * s.requiredSteps,
      t: performance.now() / 1000 - s.startedAt,
      reduced: reducedRef.current || s.phase === "ily",
      pointerX: s.phase === "ily" ? 0 : s.pointerX,
      pointerY: s.phase === "ily" ? 0 : s.pointerY,
      heartScale: devRef.current.heartScale,
    });
    // While the first dot roams the bottom half, passive
    // shimmers rise from it; the second dot is still a pixel.
    const roaming = s.phase === "approach" &&
      bouncyDotPhase(s.step, s.requiredSteps).roaming &&
      bouncyDot.current !== null;
    const ballProj = roaming
      ? bouncyDotProject(bouncyDot.current!, W, H) : null;
    const cx = ballProj ? ballProj.x : centre.x;
    const cy = s.phase === "ily" ? H * 0.56
      : ballProj ? ballProj.y : centre.y;
    for (let i = 0; i < count; i++) {
      const spawn = sampleVisualSpawn({ ...PASSIVE_SPARKLE_MOTION });
      sparkles.current.push(makeShimmerParticle({
        x: cx + spawn.offsetX,
        y: cy + spawn.offsetY,
        vx: spawn.vx,
        vy: spawn.vy,
        hue: spawn.hue,
        size: (PASSIVE_SHIMMER_SIZE_MIN +
          Math.random() * PASSIVE_SHIMMER_SIZE_SPAN) *
          (Math.random() < SHIMMER_LARGE_CHANCE ? SHIMMER_LARGE_SCALE : 1) *
          devRef.current.glimmerSize,
        wander: 0.35,
        align: spawn.alignRatePerSec,
        rise: spawn.riseSpeedPxPerSec,
        alphaScale: PASSIVE_SHIMMER_ALPHA,
        targetX: shimmerSpreadTargetX({
          centreX: cx, viewportWidth: W, arcU: spawn.arcU,
        }),
      }));
    }
    if (sparkles.current.length > PARTICLE_CAP) {
      sparkles.current.splice(0, sparkles.current.length - PARTICLE_CAP);
    }
  };

  /* ---------- interactions ---------- */
  const setStageBoth = (next: SurgeryStage) => {
    st.current.stage = next;
    st.current.stageAt = performance.now() / 1000;
    setStage(next);
  };

  const resetSurgery = (now: number) => {
    const s = st.current;
    s.stage = "scalpel";
    s.incision = 0;
    s.openAmt = 0;
    s.openTarget = 0;
    s.forcepsPosition = 0;
    s.attemptFailures = 0;
    s.rapidUntil = 0;
    s.surgeryAt = now;
    s.stageAt = now;
    setStage("scalpel");
    setForcepsPosition(0);
    setHint("");
    clearNarration();
  };

  const registerFailure = (message: string) => {
    const s = st.current;
    if (s.phase !== "surgery" || s.stage === "done") return;
    const now = performance.now() / 1000;
    s.attemptFailures += 1;
    s.totalFailures += 1;
    setTotalFailures(s.totalFailures);
    try {
      window.localStorage.setItem("ily-surgery-failures", String(s.totalFailures));
    } catch { /* hints still persist for this session */ }
    if (s.attemptFailures >= 2) {
      setHint("");
      showStoryCue("surgery-death", `surgery-death-${s.totalFailures}`);
      setPhaseBoth("dying", now);
      vibrate(80);
    } else {
      s.rapidUntil = now + 6;
      showStoryCue("surgery-failure", `surgery-failure-${s.totalFailures}`);
      setHint(message);
      vibrate(45);
    }
  };

  /**
   * Map a client pointer position into unscaled scene coordinates.
   * The canvas bounding rect already includes the Dev drawer's
   * 70% x 70% content transform, so this is the hitbox mapping for
   * both normal play and the scaled Dev scene.
   */
  const scenePoint = (clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: clientX, y: clientY };
    return mapClientPointToScene(
      clientX, clientY, rect, window.innerWidth, window.innerHeight,
    );
  };

  const tapHeart = (
    e?: { clientX: number; clientY: number; detail: number },
  ) => {
    const s = st.current;
    ensureAudio();
    if (s.phase !== "approach" || s.step >= s.requiredSteps) return;
    // Explicit single combo unit for this physical tap. The button is
    // excluded from the global combo listener below, so the award
    // (including 0 outside the target) can never multiply or double it.
    approachTapRef.current?.();
    const W = window.innerWidth;
    const H = window.innerHeight;
    const now = performance.now() / 1000;
    const t = now - s.startedAt;
    // Match drawRoom's animated/idle approach fraction exactly, so
    // scoring follows the visible centre rather than the target
    // fraction the camera is still easing toward.
    const idle = s.step === 0 && !replay ? Math.min(0.006, t * 0.00035) : 0;
    const drawP = Math.max(s.p, idle);
    const stagedCentre = approachTargetCentre({
      W, H, p: stagingFraction(drawP), gaitSteps: s.p * s.requiredSteps, t,
      reduced: reducedRef.current,
      pointerX: s.pointerX, pointerY: s.pointerY,
      heartScale: devRef.current.heartScale,
    });
    // Red-dot prelude: the bouncy first dot roaming the bottom
    // half is the tap target — tapping it advances toward the
    // second dot growing from a pixel at the staged centre.
    // Scoring rings, shimmers and ripples centre on it. While
    // the ball has disappeared (both hoops scored), the rings
    // centre on the staged dot again: tapping the dot is the
    // primary earner, the ball just intersperses it.
    const dotPhase = bouncyDotPhase(s.step, s.requiredSteps);
    const dot = ensureBouncyDot(W, H);
    const hoopCycle = ballHoopCycle.current;
    const ballActive = dotPhase.roaming && hoopCycle.phase !== "gone";
    // Scoring centre is the ball's projected screen position:
    // it bounces in 3D, nearer growing/pushing down-out,
    // farther shrinking/pulling up-in (bouncyDotProject).
    const ballProj = bouncyDotProject(dot, W, H);
    const centre = ballActive
      ? { ...stagedCentre, x: ballProj.x, y: ballProj.y,
          rawX: ballProj.x, rawY: ballProj.y }
      : stagedCentre;
    const keyboardAward = !e || e.detail === 0;
    const point = keyboardAward || !e
      ? null : scenePoint(e.clientX, e.clientY);
    const distancePx = point ? Math.hypot(point.x - centre.x, point.y - centre.y) : null;
    // Base ring award. Keyboard/assistive activation has no tap
    // centre; preserve the accessibility path (base 0.60, was
    // flat 1) instead of scoring it as a miss. The final award
    // multiplies this by the soft-ceiling bonus and streak
    // milestone below, once the bounce/bar/charge/frozen state
    // for this tap is known.
    const baseAward = keyboardAward
      ? APPROACH_KEYBOARD_AWARD
      : approachAwardForDistance(distancePx ?? Infinity, W);
    const previousStep = s.step;
    // Bounce factor: hitting the roaming orb (within 2.4× its
    // radius; keyboard and thrown-ball direct hits count)
    // builds toward the +100% bounce ceiling by consecutive
    // hits (tracked with the streak below).
    const fx = upgradeEffectsRef.current;
    const bounceHit = ballActive && (keyboardAward ||
      (distancePx !== null &&
        distancePx <= bouncyDotPerspectiveRadius(
          W, H, dotPhase, dot.y, dot.z) *
          fx.bounceHitRadiusMultiplier));
    // Hoop unlock count: a bounce hit on the unlocked ball
    // counts toward the 10 taps that rotate the hoops in.
    // Applied after this tap's award lands (below), so a tap
    // that ends the roaming phase never summons hoops.
    const hoopTapPending = ballActive &&
      hoopCycle.phase === "tapping" && bounceHit
      ? hoopCycle.taps + 1 : null;
    // Tap sound (Dayne): hitting the ball boings; tapping the
    // dot (or near it) pings, pitch shifted down and dulled
    // the further from the target centre the tap lands.
    if (soundRef.current) {
      const volume = devRef.current.volume;
      if (bounceHit) {
        playBallTap({ volume });
      } else {
        const distance01 = distancePx === null
          ? 0.15
          : Math.min(1, distancePx / (W * 0.375));
        playDotTap(distance01, { volume });
      }
    }
    if (ballActive) {
      const dotR = bouncyDotPerspectiveRadius(W, H, dotPhase, dot.y, dot.z);
      // Bounce-away reaction scales with tap closeness (Dayne):
      // none at 3× radius, normal at 2×, double tapping the
      // ball, triple in its centre 10%. Keyboard taps have no
      // aim point, so they get the normal reaction. A tap at
      // 3× radius or further gets no reaction at all — no
      // flee, no hint hop (idle hops still show the ring).
      const reaction = keyboardAward
        ? 1
        : bouncyDotTapReaction(distancePx ?? Infinity, dotR);
      if (reaction > 0) {
        // Flee direction in room-plane coords: unproject the
        // tap at the ball's depth first.
        const roomTap = point
          ? bouncyDotUnproject(point.x, point.y, dot.z, W, H)
          : { x: dot.x - dot.hopSide * dotR, y: dot.y + dotR };
        tapBouncyDot(dot, roomTap.x, roomTap.y, now, reaction);
        if (bounceHit) {
          // Caught: rainbow ripple pulses out, happy feedback
          // on — that was right.
          rainbowRipples.current.push({
            x: ballProj.x, y: ballProj.y, at: now, strength: 1,
          });
          if (rainbowRipples.current.length > 12) {
            rainbowRipples.current.splice(0, rainbowRipples.current.length - 12);
          }
          vibrate(8);
        }
      }
    }
    // Particles: every physical/keyboard tap counts once, even
    // outside the border (minimal edge burst only). No screen
    // flash on tap (Dayne: disabled).
    approachTapCount.current += 1;
    const tapNumber = approachTapCount.current;
    // Ball gone (both hoops scored): it comes back every 20
    // taps (Dayne), counted here; the render loop returns it
    // once the count lands. Dot tapping earns as normal.
    if (hoopCycle.phase === "gone" && dotPhase.roaming) {
      hoopCycle.goneTaps += 1;
      setBallGoneTapsLeft(
        Math.max(0, BALL_GONE_TAPS - hoopCycle.goneTaps));
    }
    // Tap rate over the trailing 3s drives how many sparkles this
    // tap ejects; holding ≥90% of the 3s baseline sustains growth.
    approachTapTimes.current.push(now);
    while (
      approachTapTimes.current.length > 0 &&
      approachTapTimes.current[0]! <= now - 3
    ) {
      approachTapTimes.current.shift();
    }
    const tps = tapsPerSecond(approachTapTimes.current, now);
    sparkleSustain.current = advanceSparkleSustain(
      sparkleSustain.current, now, tps, true,
    );
    sparkleMultipliers.current = sparkleSustainMultipliers(
      sparkleSustain.current.sustainSec,
    );
    const burst = tapBurstModel({
      dx: point ? point.x - centre.x : null,
      dy: point ? point.y - centre.y : null,
      viewportWidth: W,
      outerDiameterPercent: devRef.current.outerDiameterPercent,
      // Charge weight is by base ring award, not the final
      // bonus-multiplied award.
      award: baseAward,
      tapsPerSecond: tps,
      viewportHeight: H,
      rippleReachMultiplier: fx.rippleReachMultiplier,
    });
    // Scoring streak + border bar, read after this tap lands:
    // the combo press above already counted, so the bar total
    // includes this tap; a tap within the held streak's hold
    // window merges (charge += weight, frozen satellites
    // collect per 20 streak taps), otherwise a fresh streak
    // starts with no satellites however high the bar is.
    // Tracked even under reduced motion so the charge/frozen
    // progress bonuses pay identically without the visuals.
    const comboTotal = comboSnapshotRef.current?.().totalUnits ?? 0;
    // Dark-room tap scale (Dayne): required taps halved here
    // only. The bar's hold window reads the scaled total so
    // the ripple builds as it did at twice the tap count.
    const scaledComboTotal = comboTotal * DARK_ROOM_TAP_SCALE;
    const holdWindowMs = rippleHoldWindowMs(scaledComboTotal, fx.rippleHoldBonusMs);
    const prevStreak = scoringStreak.current;
    const rippleMerged = prevStreak !== null &&
      rippleMergesWithPrevious(
        (now - prevStreak.lastTapAt) * 1000, prevStreak.holdWindowMs,
      );
    const streakTaps = rippleMerged ? prevStreak.taps + 1 : 1;
    const rippleCharge = rippleMerged
      ? prevStreak.charge + burst.rippleCount +
        fx.chargeWeightBonusPerMergedTap
      : burst.rippleCount;
    // Drawn satellites cap at 5/6; scoring satellites don't.
    // Satellites collect on the scaled streak (one per 10
    // physical dark-room taps at the zero-upgrade step of 20).
    const scaledStreakTaps = streakTaps * DARK_ROOM_TAP_SCALE;
    const rippleFrozen = rippleFrozenCount(
      scaledStreakTaps, fx.frozenStepTaps, fx.frozenVisualMax);
    const rippleFrozenScoring = rippleFrozenScoringCount(
      scaledStreakTaps, fx.frozenStepTaps);
    const consecutiveBounceHits = bounceHit
      ? (prevStreak?.consecutiveBounceHits ?? 0) + 1 : 0;
    const rippleHoldMs = holdWindowMs;
    scoringStreak.current = {
      lastTapAt: now,
      holdWindowMs,
      charge: rippleCharge,
      taps: streakTaps,
      frozenCount: rippleFrozen,
      consecutiveBounceHits,
    };
    // Soft caps pay on this tap: award = base ×
    // (1 + (bounce + bar + frozen + charge)%/100) × milestone.
    const { award, bonus, bonusProgress } = approachAwardWithBonuses(
      baseAward * DARK_ROOM_TAP_SCALE, {
      bounceHit,
      consecutiveBounceHits: consecutiveBounceHits * DARK_ROOM_TAP_SCALE,
      comboTotal: scaledComboTotal,
      streakTaps: scaledStreakTaps,
      frozenCount: rippleFrozenScoring,
      charge: rippleCharge * DARK_ROOM_TAP_SCALE,
      bounceTauHits: fx.bounceTauHits,
      barCeilingPercent: fx.barCeilingPercent,
      barTauUnits: fx.barTauUnits,
      frozenCeilingPercent: fx.frozenCeilingPercent,
      frozenTauSatellites: fx.frozenTauSatellites,
      chargeCeilingPercent: fx.chargeCeilingPercent,
      chargeTau: fx.chargeTau,
    });
    // Shimmer currency: bonus-percent progress fills the meter
    // (the milestone multiplier does not mint).
    const creditHundredths = shimmerCreditHundredths({
      baseAward: baseAward * DARK_ROOM_TAP_SCALE, award, bonusProgress,
      earningsMultiplier: fx.shimmerEarningsMultiplier,
    });
    if (creditHundredths > 0) shimmerCreditRef.current?.(creditHundredths);
    earningRef.current?.({
      award, baseAward: baseAward * DARK_ROOM_TAP_SCALE,
      bonusPercent: bonus.totalPercent,
      creditHundredths, streakTaps,
      milestoneMultiplier: bonus.milestoneMultiplier,
    });
    s.step = normalizeApproachProgress(previousStep + award, s.requiredSteps);
    s.pTarget = s.step / s.requiredSteps;
    setStep(s.step);
    if (!reducedRef.current) {
      // Tap ejection: flies out across the top 180° from the ~30px
      // ring, trending to straight up slowly so the wide fan
      // spreads further, each scrap drifting out to cover the
      // full width by the very top. Centre taps eject the most;
      // counts are roughly halved, scraps small and faint. The
      // burst streams out over ~0.2s (shimmerStreamDelaySec) so
      // it flows as a ribbon rather than appearing as one clump.
      const ejectCount = Math.round(
        burst.count * devRef.current.glimmerRate * fx.shimmerCountMultiplier);
      for (let i = 0; i < ejectCount; i++) {
        const spawn = sampleVisualSpawn({
          arcHalfAngleRad: burst.arcHalfAngleRad,
          outwardVelocityPxPerSec: burst.outwardVelocityPxPerSec,
          upwardBiasPxPerSec: burst.upwardBiasPxPerSec,
          alignRatePerSec: burst.alignRatePerSec,
          riseSpeedPxPerSec: burst.riseSpeedPxPerSec,
        });
        tapSparkles.current.push(makeShimmerParticle({
          x: centre.x + spawn.offsetX,
          y: centre.y + spawn.offsetY,
          vx: spawn.vx,
          vy: spawn.vy,
          hue: spawn.hue,
          size: (TAP_SHIMMER_SIZE_MIN +
            Math.random() * TAP_SHIMMER_SIZE_SPAN) *
            (Math.random() < SHIMMER_LARGE_CHANCE ? SHIMMER_LARGE_SCALE : 1) *
            devRef.current.glimmerSize * fx.shimmerSizeMultiplier,
          wander: burst.meander,
          align: spawn.alignRatePerSec,
          rise: spawn.riseSpeedPxPerSec,
          alphaScale: TAP_SHIMMER_ALPHA * fx.shimmerAlphaMultiplier,
          targetX: shimmerSpreadTargetX({
            centreX: centre.x, viewportWidth: W, arcU: spawn.arcU,
          }),
          delaySec: shimmerStreamDelaySec(i, ejectCount),
        }));
      }
      if (tapSparkles.current.length > PARTICLE_CAP) {
        tapSparkles.current.splice(0, tapSparkles.current.length - PARTICLE_CAP);
      }
      // Ripples originate at the tap location (not the target
      // zones) and travel at most ¼ phone height of path. The
      // wavefront actually bounces off the invisible award
      // rings — solid ring reflects it, only the holes
      // let it through, and the rings themselves are never
      // drawn. Trace the rays once here; frames sample them.
      //
      // Streak merge: a tap within the held ripple's hold
      // window combines into that ripple — held at minimum
      // radius, charging by this tap's ripple weight (1–3 by
      // base award) — instead of spawning a new one. Charge
      // thickens/brightens/colours it strongly, raises its
      // release speed only slightly (×1.5 max), and pays
      // soft-ceiling progress (charge toward its +33%
      // ceiling); frozen satellites (toward +33%, scoring
      // uncapped) collect one per 20 taps
      // merged into THIS streak, drawn up to 5 — a fresh ripple
      // starts with none however high the bar already is.
      //
      // The ripple is not visually linked to the border combo
      // bar (no tether, own colour). Instead the bar's height
      // sets the hold window — a higher bar lets the ripple
      // build more, and pays toward its +34% ceiling — and
      // the time before release is a bright shimmer dropping
      // down the bar from its highest filled point to the
      // bottom centre eight times per hold, restarted by each
      // tap, its last pass arriving exactly at release.
      //
      // The visual ripple mirrors the scoring streak computed
      // above (same charge/taps/frozen), so what pays is what
      // is drawn, even after a reduced-motion toggle.
      const lastRipple = ripples.current[ripples.current.length - 1];
      if (
        rippleMerged && lastRipple && lastRipple.releasedAt === null &&
        rippleMergesWithPrevious(
          (now - lastRipple.lastTapAt) * 1000, lastRipple.holdWindowMs,
        )
      ) {
        lastRipple.charge = rippleCharge;
        lastRipple.taps = streakTaps;
        lastRipple.lastTapAt = now;
        lastRipple.holdWindowMs = holdWindowMs;
        lastRipple.frozenCount = rippleFrozen;
        lastRipple.alpha = Math.max(lastRipple.alpha, burst.rippleAlpha);
        lastRipple.speedPxPerSec =
          RIPPLE_SPEED_PX_PER_SEC *
          rippleStreakStyle(lastRipple.charge).speedMultiplier;
      } else {
        const ripplePaths = traceRippleWavefront({
          originX: point ? point.x : centre.x,
          originY: point ? point.y : centre.y,
          centreX: centre.x,
          centreY: centre.y,
          maxTravelPx: burst.rippleMaxRadiusPx,
          ringRadiiPx: APPROACH_TARGET_RINGS.map(
            (ring) => approachTargetDiameterPx(ring.diameterPercent, W) / 2,
          ),
          ringGapFraction: fx.rippleRingGapFraction,
        });
        ripples.current.push({
          x: point ? point.x : centre.x,
          y: point ? point.y : centre.y,
          cx: centre.x,
          cy: centre.y,
          at: now,
          lastTapAt: now,
          holdWindowMs,
          // Mirrors the scoring streak: a fresh streak has no
          // satellites yet, whatever the bar total is.
          frozenCount: rippleFrozen,
          releasedAt: null,
          charge: rippleCharge,
          taps: streakTaps,
          speedPxPerSec:
            RIPPLE_SPEED_PX_PER_SEC *
            rippleStreakStyle(rippleCharge).speedMultiplier,
          startRadius: burst.rippleStartRadiusPx,
          maxRadius: burst.rippleMaxRadiusPx,
          alpha: burst.rippleAlpha,
          hue: 322,
          paths: ripplePaths,
        });
      }
      // Start the bar shimmer: highest filled point → bottom
      // centre, eight passes over this hold window, the last
      // arriving at release.
      rippleHoldRef.current?.(holdWindowMs / 1000);
      // Cap 36: at 100px/s an uncharged ripple lives ~2.1s;
      // the cap only binds under frantic tapping. A held
      // streak ripple is the newest, never shed first.
      if (ripples.current.length > 36) {
        ripples.current.splice(0, ripples.current.length - 36);
      }
    }
    if (award > 0) {
      approachTouched.current = true;
      progressRef.current?.(s.step, false, s.step >= s.requiredSteps);
    }
    const previousTelemetry = approachTelemetryRef.current;
    // Counts are by BASE ring award; lastAward is the final
    // bonus-multiplied progress this tap actually paid.
    const awardCounts = { ...emptyApproachAwardCounts(), ...previousTelemetry.awardCounts };
    awardCounts[String(baseAward)] = (awardCounts[String(baseAward)] ?? 0) + 1;
    publishApproachTelemetry({
      progress: s.step,
      requiredProgress: s.requiredSteps,
      physicalTaps: previousTelemetry.physicalTaps + (keyboardAward ? 0 : 1),
      lastAward: award,
      lastBaseAward: baseAward * DARK_ROOM_TAP_SCALE,
      lastBonus: bonus,
      lastStreakTaps: streakTaps,
      lastBounceHit: bounceHit,
      lastComboTotal: comboTotal,
      lastDistancePx: distancePx,
      lastDistancePercentWidth: distancePx === null ? null : (distancePx / W) * 100,
      centreX: centre.x,
      centreY: centre.y,
      viewportWidth: W,
      viewportHeight: H,
      awardCounts,
      keyboardAward,
      particleTapNumber: tapNumber,
      particleR: burst.r,
      particleCount: burst.count,
      particleSpawnRadiusMinPx: burst.spawnRadiusMinPx,
      particleSpawnRadiusMaxPx: burst.spawnRadiusMaxPx,
      particleUpwardVelocity: burst.riseSpeedPxPerSec,
      particleRippleCount: burst.rippleCount,
      particleRippleCharge: rippleCharge,
      particleRippleMerged: rippleMerged,
      particleRippleFrozen: rippleFrozen,
      particleRippleHoldMs: rippleHoldMs,
      particleVelocity: burst.outwardVelocityPxPerSec,
      particleOutside: burst.outside,
      particleTapsPerSecond: tps,
      particleSustainSec: sparkleSustain.current.sustainSec,
      particleBaselineTps: sparkleSustain.current.baselineTps,
      particleSizeScale: sparkleMultipliers.current.sizeScale,
      particleBrightnessScale: sparkleMultipliers.current.brightnessScale,
      particleSpinRadPerSec: sparkleMultipliers.current.spinRadPerSec,
      particleSustainTier: sparkleMultipliers.current.tier,
      lastShimmerCreditHundredths: creditHundredths,
    });
    // Exact opening narration, one sparse line at a time. Fractional
    // progress cues when it crosses a threshold; if one award crosses
    // several, the cue helper returns only the latest crossed line.
    const cue = award > 0
      ? openingNarrationCueForStep(
          previousStep,
          s.step,
          s.requiredSteps,
          s.narrationResetOverride ?? s.deaths,
        )
      : null;
    if (cue) {
      const overrideText = cue.set.resetCount === 0
        ? resolveStoryCue(
            `opening-original-${cue.index + 1}`, storyOverridesRef.current)
        : cue.text;
      if (overrideText) {
        setHint("");
        showNarration(overrideText, `opening-original-${cue.index + 1}`, true);
      }
    }
    if (award > 0 && stagingFraction(s.pTarget) > 0.75) vibrate(5);
    // Hoop unlock, no instruction text: each counted ball tap
    // steps the glowing orbit dot 10% of the way around the
    // ball, and the 10th (one full orbit) rotates the two
    // hoops in from off screen at the very top (entrance timed
    // from now). If this tap ended the roaming phase, the
    // merge takes over and no hoops come.
    if (hoopTapPending !== null) {
      advanceBouncyDotOrbit(dot);
      if (!bouncyDotPhase(s.step, s.requiredSteps).roaming) {
        resetBallHoopCycle();
      } else if (hoopTapPending >= BALL_HOOP_TAPS_TO_APPEAR) {
        hoopCycle.phase = "hoops";
        hoopCycle.taps = BALL_HOOP_TAPS_TO_APPEAR;
        hoopCycle.appearedAt = now;
        hoopCycle.scoredAt =
          Array.from({ length: BALL_HOOP_COUNT }, () => null);
        publishBallHoopCycle();
        setHint("");
        if (soundRef.current) {
          playHoopsAppear({ volume: devRef.current.volume });
        }
        vibrate(14);
      } else {
        hoopCycle.taps = hoopTapPending;
        publishBallHoopCycle();
      }
    }
  };


  // Ball bonus awards (hoop / direct hit): a small flat
  // progress bonus only — no combo unit, no streak, no bonus
  // multiplier and no Shimmer credit. Tapping the dot stays
  // the primary way progress and Shimmer are earned; the ball
  // is an extra activity interspersed with it.
  const awardBallBonus = (rawAmount: number) => {
    // Dark-room tap scale: hoop/direct-hit bonuses double with
    // every other dark-room award (constants stay the unscaled
    // design values).
    const amount = rawAmount * DARK_ROOM_TAP_SCALE;
    const s = st.current;
    if (s.phase !== "approach" || s.step >= s.requiredSteps) return;
    s.step = normalizeApproachProgress(s.step + amount, s.requiredSteps);
    s.pTarget = s.step / s.requiredSteps;
    setStep(s.step);
    approachTouched.current = true;
    progressRef.current?.(s.step, false, s.step >= s.requiredSteps);
    earningRef.current?.({
      award: amount, baseAward: amount, bonusPercent: 0,
      creditHundredths: 0, streakTaps: 0, milestoneMultiplier: 1,
    });
    publishApproachTelemetry({
      ...approachTelemetryRef.current,
      progress: s.step,
      requiredProgress: s.requiredSteps,
      lastAward: amount,
      lastBaseAward: amount,
      lastBonus: null,
      lastShimmerCreditHundredths: 0,
    });
  };
  // A hoop was thrown through: it glows and disappears (drawn
  // from scoredAt), pays the small flat bonus, and when both
  // are done the ball itself disappears for 20s — then returns
  // for the next cycle, hoops 20% smaller.
  const scoreHoop = (index: number, hoop?: BallHoop) => {
    const cycle = ballHoopCycle.current;
    if (cycle.phase !== "hoops" || cycle.scoredAt[index] !== null) return;
    const now = performance.now() / 1000;
    cycle.scoredAt[index] = now;
    setHoopScores((n) => n + 1);
    if (hoop) {
      rainbowRipples.current.push({
        x: hoop.x, y: hoop.y, at: now, strength: 1.7,
      });
      if (rainbowRipples.current.length > 12) {
        rainbowRipples.current.splice(0, rainbowRipples.current.length - 12);
      }
    }
    awardBallBonus(BALL_HOOP_AWARD);
    if (soundRef.current) {
      playHoopScore(
        cycle.scoredAt.every((at) => at !== null),
        { volume: devRef.current.volume },
      );
    }
    const s = st.current;
    if (!bouncyDotPhase(s.step, s.requiredSteps).roaming) {
      // The bonus ended the roaming phase: merge takes over.
      resetBallHoopCycle();
      return;
    }
    if (cycle.scoredAt.every((at) => at !== null)) {
      cycle.phase = "gone";
      cycle.goneAt = now;
      cycle.goneTaps = 0;
      cycle.cycle += 1;
      cycle.taps = 0;
      cycle.lastCountdown = BALL_GONE_TAPS;
      const dot = bouncyDot.current;
      if (dot) { dot.held = false; dot.thrown = false; dot.vx = 0; dot.vy = 0; }
      clearBallGrab();
      setBallGoneTapsLeft(BALL_GONE_TAPS);
      setHint("");
      if (soundRef.current) {
        playBallDisappear({ volume: devRef.current.volume, delay: 0.3 });
      }
      vibrate(18);
    } else {
      setHint("");
      vibrate(12);
    }
    publishBallHoopCycle();
  };
  const scoreHoopRef = useRef(scoreHoop);
  scoreHoopRef.current = scoreHoop;
  const awardBallBonusRef = useRef(awardBallBonus);
  awardBallBonusRef.current = awardBallBonus;

  /* Grab-and-throw handlers for the approach button. Press
     on/near the roaming ball: a quick release is a normal
     tap (click scores it); holding BOUNCY_DOT_GRAB_HOLD_MS
     or dragging BOUNCY_DOT_GRAB_DRAG_PX catches the ball,
     which then follows the finger; release flings it with
     the finger's velocity and suppresses the click, so a
     throw never also scores as a tap. The ball can only be
     caught once the hoops are in (after 10 ball taps);
     through a hoop or hitting the other dot pays the small
     flat ball bonus via the render loop's callbacks. */
  const engageBallGrab = () => {
    const grab = ballGrab.current;
    if (!grab || grab.grabbed) return;
    const s = st.current;
    if (s.phase !== "approach" ||
        !bouncyDotPhase(s.step, s.requiredSteps).roaming ||
        ballHoopCycle.current.phase !== "hoops") {
      clearBallGrab();
      return;
    }
    grab.grabbed = true;
    const last = grab.samples[grab.samples.length - 1] ??
      { x: grab.startX, y: grab.startY, t: performance.now() };
    const dot = ensureBouncyDot(window.innerWidth, window.innerHeight);
    grabBouncyDot(dot, last.x, last.y, performance.now() / 1000,
      window.innerWidth, window.innerHeight);
    try {
      grab.target?.setPointerCapture(grab.pointerId);
    } catch { /* capture is best-effort */ }
    setBallHeld(true);
    setHint("");
    if (soundRef.current) {
      startBallHold({ volume: devRef.current.volume });
    }
    vibrate(8);
  };
  const approachPointerDown = (
    e: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    const s = st.current;
    if (s.phase !== "approach" || reducedRef.current || e.button > 0) return;
    const dotPhase = bouncyDotPhase(s.step, s.requiredSteps);
    if (!dotPhase.roaming || ballGrab.current ||
        ballHoopCycle.current.phase !== "hoops") return;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const dot = ensureBouncyDot(W, H);
    if (dot.held || dot.thrown) return;
    const point = scenePoint(e.clientX, e.clientY);
    const dotR = bouncyDotPerspectiveRadius(W, H, dotPhase, dot.y, dot.z);
    const grabRadius = Math.max(
      36, dotR * upgradeEffectsRef.current.bounceHitRadiusMultiplier);
    const ballProj = bouncyDotProject(dot, W, H);
    if (Math.hypot(point.x - ballProj.x, point.y - ballProj.y) >
        grabRadius) return;
    ballGrab.current = {
      pointerId: e.pointerId,
      startX: point.x, startY: point.y,
      samples: [{ x: point.x, y: point.y, t: performance.now() }],
      grabbed: false,
      timer: window.setTimeout(engageBallGrab, BOUNCY_DOT_GRAB_HOLD_MS),
      target: e.currentTarget,
    };
  };
  const approachPointerMove = (
    e: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    const grab = ballGrab.current;
    if (!grab || e.pointerId !== grab.pointerId) return;
    const point = scenePoint(e.clientX, e.clientY);
    const nowMs = performance.now();
    grab.samples.push({ x: point.x, y: point.y, t: nowMs });
    grab.samples = grab.samples.filter((sample) => nowMs - sample.t <= 140);
    if (!grab.grabbed &&
        Math.hypot(point.x - grab.startX, point.y - grab.startY) >
          BOUNCY_DOT_GRAB_DRAG_PX) {
      engageBallGrab();
    }
    if (grab.grabbed) {
      const W = window.innerWidth;
      const H = window.innerHeight;
      const dot = ensureBouncyDot(W, H);
      const dotR = bouncyDotPerspectiveRadius(
        W, H, bouncyDotPhase(st.current.step, st.current.requiredSteps),
        dot.y, dot.z);
      moveHeldBouncyDot(dot, point.x, point.y, W, H, dotR);
    }
  };
  const approachPointerUp = (
    e: ReactPointerEvent<HTMLButtonElement>,
    cancelled = false,
  ) => {
    const grab = ballGrab.current;
    if (!grab || e.pointerId !== grab.pointerId) return;
    window.clearTimeout(grab.timer);
    if (grab.grabbed) {
      const dot = ensureBouncyDot(window.innerWidth, window.innerHeight);
      let vx = 0;
      let vy = 0;
      if (!cancelled && grab.samples.length >= 2) {
        const last = grab.samples[grab.samples.length - 1]!;
        const first = grab.samples.find(
          (sample) => last.t - sample.t <= 110) ?? grab.samples[0]!;
        const dt = Math.max(16, last.t - first.t) / 1000;
        vx = (last.x - first.x) / dt;
        vy = (last.y - first.y) / dt;
      }
      throwBouncyDot(dot, vx, vy, performance.now() / 1000);
      // The release click must not also score as a tap.
      suppressApproachClickUntil.current = performance.now() + 600;
      setHint("");
      stopBallHold();
      if (soundRef.current) {
        playBallRelease(
          Math.min(1, Math.hypot(vx, vy) / 1400),
          { volume: devRef.current.volume },
        );
      }
      vibrate(5);
    }
    ballGrab.current = null;
    setBallHeld(false);
  };
  const approachClick = (
    e: { clientX: number; clientY: number; detail: number },
  ) => {
    if (performance.now() < suppressApproachClickUntil.current) {
      suppressApproachClickUntil.current = 0;
      return;
    }
    // Reduced-motion / keyboard equivalent of the throw: with
    // the hoops in, tapping a hoop (or pressing the key) puts
    // the ball through it, so the cycle can always complete.
    const cycle = ballHoopCycle.current;
    if (cycle.phase === "hoops" &&
        bouncyDotPhase(st.current.step, st.current.requiredSteps).roaming &&
        (reducedRef.current || e.detail === 0)) {
      const W = window.innerWidth;
      const H = window.innerHeight;
      const now = performance.now() / 1000;
      const hoops = ballHoops(W, H, {
        cycle: cycle.cycle,
        entrance01: reducedRef.current ? 1
          : (now - cycle.appearedAt) / BALL_HOOP_ENTRANCE_SECONDS,
        t: now - st.current.startedAt,
        bob: !reducedRef.current,
        scoredGlow01: cycle.scoredAt.map((at) =>
          at === null ? null : (now - at) / 0.9),
      });
      let index = -1;
      if (e.detail === 0) {
        index = hoops.findIndex((hoop) => !hoop.scored);
      } else {
        const point = scenePoint(e.clientX, e.clientY);
        index = hoops.findIndex((hoop) => {
          if (hoop.scored) return false;
          const dx = point.x - hoop.x;
          const dy = point.y - hoop.y;
          const cos = Math.cos(-hoop.rotation);
          const sin = Math.sin(-hoop.rotation);
          const localX = dx * cos - dy * sin;
          const localY = dx * sin + dy * cos;
          return (localX / hoop.rx) ** 2 + (localY / hoop.ry) ** 2 <= 1;
        });
      }
      if (index >= 0) {
        scoreHoop(index, hoops[index]);
        return;
      }
    }
    tapHeart(e);
  };

  const cameraDuration = reducedRef.current ? 0.9 : 1.8;
  const tapIly = () => {
    const s = st.current;
    ensureAudio();
    if (s.phase !== "ily") return;
    const elapsed = performance.now() / 1000 - s.phaseStart;
    // Camera move first, then "ILY" held a minimum of 2 seconds.
    if (elapsed < cameraDuration + 2) return;
    explosionSeed.current = devRef.current.explosionSeed >= 0 ? devRef.current.explosionSeed : Math.random() * 100;
    setHint("");
    clearNarration();
    setPhaseBoth("explode", performance.now() / 1000);
    vibrate(24);
  };

  const heartGeometry = () => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const phone = W < 640;
    const cx = W * (phone ? 0.38 : 0.42);
    const R = Math.min(W, H) * (phone ? 0.29 : 0.31);
    const cy = H * 0.52 - R * 0.06;
    const heartR = R * 0.54;
    return { W, H, cx, cy, R, heartR, dotX: cx, dotY: cy + heartR * 0.05 };
  };

  const seamPoint = (u: number) => {
    const { cx, cy, heartR } = heartGeometry();
    const p0 = [0, -0.82], p1 = [-0.1, -0.3], p2 = [0.06, 0.3], p3 = [0, 0.98];
    const v = 1 - u;
    const x = (v * v * v * p0[0]! + 3 * v * v * u * p1[0]! + 3 * v * u * u * p2[0]! + u * u * u * p3[0]!) * heartR;
    const y = (v * v * v * p0[1]! + 3 * v * v * u * p1[1]! + 3 * v * u * u * p2[1]! + u * u * u * p3[1]!) * heartR;
    const cos = Math.cos(-0.1), sin = Math.sin(-0.1);
    return { x: cx + x * cos - y * sin, y: cy + x * sin + y * cos };
  };

  const pointInHeart = (x: number, y: number) => {
    const { cx, cy, heartR } = heartGeometry();
    const nx = (x - cx) / (heartR * 1.08);
    const ny = (y - cy) / (heartR * 1.16);
    return nx * nx + ny * ny <= 1.18;
  };

  const pointInBlack = (x: number, y: number) => {
    const s = st.current;
    if (s.openAmt < 0.45) return false;
    const { cx, cy, heartR, dotX, dotY } = heartGeometry();
    const nx = (x - cx) / (heartR * 0.42);
    const ny = (y - (cy + heartR * 0.05)) / (heartR * 0.94);
    return nx * nx + ny * ny <= 1 && Math.hypot(x - dotX, y - dotY) > 30;
  };

  const advanceIncision = (next: number) => {
    const s = st.current;
    s.incision = clamp01(Math.max(s.incision, next));
    if (s.incision >= 0.98) {
      setStageBoth("forceps");
      setHint("forceps");
      vibrate(14);
    }
  };

  const tracePoint = (x: number, y: number, isTap: boolean) => {
    const s = st.current;
    if (s.phase !== "surgery" || s.stage !== "trace") return;
    let nearest = { dist: Infinity, u: 0 };
    for (let i = 0; i <= 48; i++) {
      const u = i / 48;
      const pt = seamPoint(u);
      const dist = Math.hypot(x - pt.x, y - pt.y);
      if (dist < nearest.dist) nearest = { dist, u };
    }
    const { heartR } = heartGeometry();
    const tolerance = Math.max(38, heartR * 0.46) * devRef.current.traceTolerance;
    if (nearest.dist <= tolerance) {
      advanceIncision(isTap ? Math.max(nearest.u, s.incision + 0.18) : nearest.u);
    } else if (pointInHeart(x, y) && !heartPointer.current?.strokeFailed) {
      if (heartPointer.current) heartPointer.current.strokeFailed = true;
      registerFailure("off the line");
    }
  };

  const openHeart = () => {
    const s = st.current;
    if (s.phase !== "surgery" || s.stage !== "longpress") return;
    s.openTarget = 1;
    setStageBoth("tweezers");
    setHint("something white");
    vibrate(28);
  };

  const selectTool = (tool: Tool) => {
    const s = st.current;
    ensureAudio();
    if (s.phase !== "surgery" || s.stage === "done") return;
    if (suppressToolClick.current) {
      suppressToolClick.current = false;
      return;
    }
    switch (s.stage) {
      case "scalpel":
        if (tool === "scalpel") {
          setStageBoth("trace");
          setHint("trace the incision");
          vibrate(12);
        } else registerFailure("wrong tool");
        break;
      case "trace":
        registerFailure("wrong tool");
        break;
      case "forceps":
        if (tool === "forceps") {
          s.forcepsPosition = 0;
          setForcepsPosition(0);
          setStageBoth("position");
          setHint("position the forceps");
          vibrate(12);
        } else registerFailure("wrong tool");
        break;
      case "position":
        if (tool !== "forceps") registerFailure("wrong tool");
        else setHint("tap the heart");
        break;
      case "longpress":
        if (tool !== "forceps") registerFailure("wrong tool");
        else setHint("hold them open");
        break;
      case "tweezers":
        if (tool === "tweezers") {
          setStageBoth("tapHeart");
          setHint("tap the heart");
          vibrate(12);
        } else registerFailure("wrong tool");
        break;
      case "tapHeart":
      case "dot":
        registerFailure("wrong tool");
        break;
      default:
        break;
    }
  };

  const handleHeartTap = (x: number, y: number) => {
    const s = st.current;
    if (s.phase !== "surgery" || s.stage === "done") return;
    if (!pointInHeart(x, y)) return;
    const black = pointInBlack(x, y);
    switch (s.stage) {
      case "scalpel":
      case "forceps":
        registerFailure("wrong order");
        break;
      case "trace":
        tracePoint(x, y, true);
        break;
      case "position": {
        s.forcepsPosition = Math.min(2, s.forcepsPosition + 1);
        setForcepsPosition(s.forcepsPosition);
        if (s.forcepsPosition >= 2) {
          setStageBoth("longpress");
          setHint("hold them open");
        } else {
          setHint("once more");
        }
        vibrate(10);
        break;
      }
      case "longpress":
        setHint("hold them open");
        break;
      case "tweezers":
        registerFailure(black ? "not the black" : "wrong order");
        break;
      case "tapHeart":
        if (black) registerFailure("not the black");
        else {
          setStageBoth("dot");
          setHint("only the white dot");
          vibrate(10);
        }
        break;
      case "dot":
        registerFailure(black ? "not the black" : "only the white dot");
        break;
      default:
        break;
    }
  };

  const handleDotTap = () => {
    const s = st.current;
    ensureAudio();
    if (s.phase !== "surgery") return;
    if (s.stage === "dot") {
      setStageBoth("done");
      s.totalFailures = 0;
      s.deaths = 0;
      setTotalFailures(0);
      setDeaths(0);
      try {
        window.localStorage.removeItem("ily-surgery-failures");
        window.localStorage.removeItem("ily-surgery-deaths");
      } catch { /* ignore */ }
      setHint("checkpoint — the astral star is lit");
      try { window.localStorage.setItem("ily-checkpoint", "1"); } catch { /* server copy below */ }
      onCheckpoint?.();
      setPhaseBoth("opening", performance.now() / 1000);
      vibrate(30);
    } else if (s.stage === "tweezers" || s.stage === "tapHeart") {
      registerFailure("wrong order");
    }
  };

  const clearLongPress = () => {
    if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
    longPressTimer.current = null;
  };

  /** The tool currently in her hand, by surgery stage. */
  const selectedTool = (): Tool | null => {
    switch (st.current.stage) {
      case "trace": return "scalpel";
      case "position": case "longpress": return "forceps";
      case "tapHeart": case "dot": return "tweezers";
      default: return null;
    }
  };
  /** Show the selected tool at the exact press point, following her finger. */
  const trackToolPress = (clientX: number, clientY: number, down: boolean) => {
    const pt = scenePoint(clientX, clientY);
    const s = st.current;
    s.toolX = pt.x;
    s.toolY = pt.y;
    s.toolDown = down;
    s.toolSeenAt = performance.now() / 1000;
  };

  const heartPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    ensureAudio();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = scenePoint(e.clientX, e.clientY);
    trackToolPress(e.clientX, e.clientY, true);
    heartPointer.current = {
      x: pt.x, y: pt.y, startedAt: performance.now(),
      moved: false, longFired: false, strokeFailed: false,
    };
    if (st.current.stage === "trace") tracePoint(pt.x, pt.y, false);
    clearLongPress();
    longPressTimer.current = window.setTimeout(() => {
      const pointer = heartPointer.current;
      if (!pointer || pointer.moved) return;
      const s = st.current;
      if (s.phase !== "surgery") return;
      if (s.stage === "longpress") {
        pointer.longFired = true;
        openHeart();
      } else if (
        (s.stage === "scalpel" || s.stage === "forceps" || s.stage === "position") &&
        pointInHeart(pointer.x, pointer.y)
      ) {
        pointer.longFired = true;
        registerFailure("not positioned yet");
      }
    }, devRef.current.longPressMs);
  };

  const heartPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    trackToolPress(e.clientX, e.clientY, e.buttons > 0);
    const pointer = heartPointer.current;
    if (!pointer || e.buttons === 0) return;
    const pt = scenePoint(e.clientX, e.clientY);
    if (Math.hypot(pt.x - pointer.x, pt.y - pointer.y) > 14) {
      pointer.moved = true;
      if (st.current.stage !== "trace") clearLongPress();
    }
    if (st.current.stage === "trace") tracePoint(pt.x, pt.y, false);
  };

  const heartPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    trackToolPress(e.clientX, e.clientY, false);
    clearLongPress();
    const pointer = heartPointer.current;
    heartPointer.current = null;
    if (!pointer || pointer.longFired) return;
    const duration = performance.now() - pointer.startedAt;
    const pt = scenePoint(e.clientX, e.clientY);
    if (duration < devRef.current.longPressMs && !pointer.moved && st.current.stage !== "trace") {
      handleHeartTap(pt.x, pt.y);
    } else if (duration < devRef.current.longPressMs && !pointer.moved && st.current.stage === "trace") {
      tracePoint(pt.x, pt.y, true);
    }
  };

  const toolPointerDown = (tool: Tool) => {
    ensureAudio();
    clearLongPress();
    longPressTimer.current = window.setTimeout(() => {
      const s = st.current;
      if (s.phase !== "surgery" || tool !== "forceps") return;
      if (s.stage === "longpress") {
        suppressToolClick.current = true;
        openHeart();
      } else if (
        s.stage === "scalpel" || s.stage === "trace" ||
        s.stage === "forceps" || s.stage === "position"
      ) {
        suppressToolClick.current = true;
        registerFailure("not positioned yet");
      }
    }, devRef.current.longPressMs);
  };

  const astralChime = (index: number) => {
    const ctxA = audioRef.current;
    if (!soundRef.current || !ctxA || ctxA.state !== "running") return;
    const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    const osc = ctxA.createOscillator();
    const gain = ctxA.createGain();
    osc.type = "sine";
    osc.frequency.value = notes[Math.min(notes.length - 1, index)] ?? 523.25;
    const at = ctxA.currentTime;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.08, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 1.4);
    osc.connect(gain).connect(ctxA.destination);
    osc.start(at);
    osc.stop(at + 1.5);
  };

  /**
   * Stage 4 — the 160-tap astral journey (see astralJourney.ts):
   * drift 18 → clusters 36 → approach 30 → fork (tap 85, rose/memory
   * or pearl/quiet) → branch 50 → merge 24 → house 1. Every counted
   * tap moves the target, grows the trail and shifts the scenery;
   * decoys only raise attempts and strengthen hints. Progress persists
   * locally every tap, server-side at milestones; the unchosen branch
   * is revisit-able from the star map once the house is reached.
   */
  const journeyState = (): AstralJourneyState => {
    const s = st.current;
    return {
      step: s.navStep, progress: s.navProgress, fork: s.fork,
      attempts: s.navAttempts, reward: s.reward, revisited: s.revisited,
    };
  };
  const persistJourney = (server: boolean) => {
    const s = st.current;
    if (s.astralDevPreview) return;
    const state = journeyState();
    saveLocalAstralJourney(state);
    if (server) onAstralProgress?.(state);
  };
  /**
   * Advance fractional astral progress by a tapper award.
   * Gates: progress clamps just below the fork (84) until a
   * route is chosen and just below the house (159) until it
   * is entered, so no award can skip either choice.
   */
  const advanceAstralProgress = (award: number) => {
    const s = st.current;
    const previous = s.navProgress;
    const cap = !s.fork ? ASTRAL_FORK_STEP + 0.99
      : ASTRAL_HOUSE_STEP + 0.99;
    s.navProgress = Math.min(cap, Math.max(previous,
      Math.round((previous + award) * 100) / 100));
    s.navStep = Math.min(ASTRAL_TOTAL_TAPS, Math.floor(s.navProgress));
    s.navWrong = -1;
    s.astralTarget = s.navProgress / ASTRAL_TOTAL_TAPS;
    setNavStep(s.navStep);
    setNavProgress(s.navProgress);
    astralChime(s.navStep % 12);
    vibrate(6 + (s.navStep % 5));
    if (s.navProgress >= 135 && s.fork) s.reward = FORK_INFO[s.fork].reward;
    const crossedStep = Math.floor(s.navProgress) > Math.floor(previous)
      ? Math.floor(s.navProgress) : null;
    const line = crossedStep !== null ? milestoneForStep(crossedStep, s.fork) : "";
    const signsBefore = astralSignStacks(previous);
    const signsAfter = astralSignStacks(s.navProgress);
    setHint(line || (signsAfter > signsBefore
      ? `a sign lights · +${signsAfter}% stacking`
      : s.navAttempts >= 3
        ? `${segmentForStep(s.navStep).label.toLowerCase()} · ${s.navProgress.toFixed(1)} of ${ASTRAL_TOTAL_TAPS}`
        : ""));
    persistJourney(
      signsAfter > signsBefore ||
      (crossedStep !== null && isAstralMilestone(crossedStep)) ||
      s.navStep >= ASTRAL_HOUSE_STEP);
  };
  /**
   * Astral tap FX: stardust burst + orbital rings at the
   * tapped special star. Ring count is 1 + frozen satellites
   * from the shared scoring streak (same mechanics as the
   * dark room, Frozen branch included); stardust grows with
   * tap rate, combo height and the Shimmer branch. A wrong
   * star flares dull red and breaks the streak.
   */
  const spawnAstralFx = (
    pos: { x: number; y: number },
    opts: {
      milestone?: boolean; wrong?: boolean; branch?: AstralFork | null;
      frozenCount?: number;
    } = {},
  ) => {
    const now = performance.now() / 1000;
    const fxState = astralFx.current;
    const fx = upgradeEffectsRef.current;
    fxState.tapTimes.push(now);
    while (fxState.tapTimes.length > 0 && fxState.tapTimes[0]! <= now - 3) {
      fxState.tapTimes.shift();
    }
    fxState.streakTaps = opts.wrong ? 0 : fxState.streakTaps + 1;
    const model = astralBurstModel({
      tapsPerSecond: tapsPerSecond(fxState.tapTimes, now),
      comboTotal: comboSnapshotRef.current?.().totalUnits ?? 0,
      streakTaps: opts.frozenCount !== undefined
        ? opts.frozenCount * fx.frozenStepTaps
        : fxState.streakTaps,
      frozenStepTaps: fx.frozenStepTaps,
      frozenMax: fx.frozenVisualMax,
      countMultiplier: fx.shimmerCountMultiplier,
      milestone: opts.milestone,
      branch: opts.branch ?? st.current.fork,
      wrong: opts.wrong,
    });
    if (reducedRef.current) {
      model.count = Math.max(3, Math.ceil(model.count * 0.25));
      model.ringCount = 1;
      model.speedPxPerSec *= 0.55;
    }
    const W = canvasRef.current?.clientWidth || window.innerWidth;
    const H = canvasRef.current?.clientHeight || window.innerHeight;
    const x = pos.x * W;
    const y = pos.y * H;
    fxState.particles.push(...makeAstralBurst({ x, y, at: now, model }));
    if (fxState.particles.length > ASTRAL_PARTICLE_CAP) {
      fxState.particles.splice(0, fxState.particles.length - ASTRAL_PARTICLE_CAP);
    }
    fxState.rings.push(...makeAstralRings({ x, y, at: now, model, wrong: opts.wrong }));
    if (fxState.rings.length > ASTRAL_RING_CAP) {
      fxState.rings.splice(0, fxState.rings.length - ASTRAL_RING_CAP);
    }
  };
  /**
   * The merged astral tapper: the dark room's mechanics in
   * space. Accuracy rings (same diameters/base awards) centre
   * on the special star — drift/sign/destination/rose/pearl/
   * orbit star by segment — which orbits its journey anchor
   * instead of bouncing like the orb. Soft-ceiling bonus =
   * special-star hit (toward +100% by consecutive hits) +
   * border bar (overflow past full) + frozen orbital rings
   * (scoring uncapped, drawn capped) + ripple charge + lit
   * star signs (+1% each, stacking to
   * +10%), times the streak milestone, all upgrade-aware;
   * bonus progress earns Shimmer here too.
   * The constellation journey (segments, clusters, fork,
   * branches, merge, decoys) is retained and interspersed:
   * signs light as each figure completes.
   */
  const tapAstralTapper = (
    e?: { clientX: number; clientY: number; detail: number },
  ) => {
    const s = st.current;
    ensureAudio();
    if (s.phase !== "astral") return;
    if (!s.revisit && s.navStep === ASTRAL_FORK_STEP) return;
    if (!s.revisit && s.navStep >= ASTRAL_HOUSE_STEP) return;
    approachTapRef.current?.();
    const W = window.innerWidth;
    const H = window.innerHeight;
    const now = performance.now() / 1000;
    const fx = upgradeEffectsRef.current;
    const keyboardAward = !e || e.detail === 0;
    const point = keyboardAward ? null : scenePoint(e.clientX, e.clientY);
    const special = astralSpecialStarPosition({
      step: s.navStep, fork: s.fork, timeSec: now,
      viewportWidth: W, viewportHeight: H, reduced: reducedRef.current,
      revisitBranch: s.revisit?.branch ?? null,
      revisitTaps: s.revisit?.progress ?? 0,
    });
    const centre = { x: special.x * W, y: special.y * H };
    const distancePx = point
      ? Math.hypot(point.x - centre.x, point.y - centre.y) : null;
    // Decoy stars: a tap landing on one (and nearer it than
    // the special star) is a wrong star — attempt, streak
    // broken, no award. Keyboard taps never hit decoys.
    if (point && distancePx !== null) {
      const decoys = astralDecoyPositions(
        s.revisit
          ? 85 + Math.min(ASTRAL_BRANCH_TAPS - 1, Math.floor(s.revisit.progress))
          : s.navStep,
        s.revisit?.branch ?? s.fork,
      );
      const decoyIndex = decoys.findIndex((pos) => {
        const d = Math.hypot(point.x - pos.x * W, point.y - pos.y * H);
        return d <= 34 && d < distancePx;
      });
      if (decoyIndex >= 0) {
        scoringStreak.current = null;
        rippleHoldRef.current?.(0);
        tapDecoy(decoyIndex, true);
        return;
      }
    }
    const baseAward = keyboardAward
      ? APPROACH_KEYBOARD_AWARD
      : approachAwardForDistance(distancePx ?? Infinity, W);
    // Special-star hit: within the bounce radius of the star
    // itself (star radius ~14px, Bounce branch widens it).
    const starHit = keyboardAward ||
      (distancePx !== null &&
        distancePx <= 14 * fx.bounceHitRadiusMultiplier);
    const burst = tapBurstModel({
      dx: point ? point.x - centre.x : null,
      dy: point ? point.y - centre.y : null,
      viewportWidth: W, viewportHeight: H,
      outerDiameterPercent: devRef.current.outerDiameterPercent,
      award: baseAward,
      tapsPerSecond: tapsPerSecond(astralFx.current.tapTimes, now),
      rippleReachMultiplier: fx.rippleReachMultiplier,
    });
    const comboTotal = comboSnapshotRef.current?.().totalUnits ?? 0;
    const holdWindowMs = rippleHoldWindowMs(comboTotal, fx.rippleHoldBonusMs);
    const prevStreak = scoringStreak.current;
    const merged = prevStreak !== null &&
      rippleMergesWithPrevious((now - prevStreak.lastTapAt) * 1000, prevStreak.holdWindowMs);
    const streakTaps = merged ? prevStreak.taps + 1 : 1;
    const charge = merged
      ? prevStreak.charge + burst.rippleCount + fx.chargeWeightBonusPerMergedTap
      : burst.rippleCount;
    const frozen = rippleFrozenCount(
      streakTaps, fx.frozenStepTaps, fx.frozenVisualMax);
    const frozenScoring = rippleFrozenScoringCount(
      streakTaps, fx.frozenStepTaps);
    const consecutiveBounceHits = starHit
      ? (prevStreak?.consecutiveBounceHits ?? 0) + 1 : 0;
    scoringStreak.current = {
      lastTapAt: now, holdWindowMs, charge, taps: streakTaps,
      frozenCount: frozen, consecutiveBounceHits,
    };
    rippleHoldRef.current?.(holdWindowMs / 1000);
    const signStacks = astralSignStacks(
      s.revisit ? ASTRAL_TOTAL_TAPS : s.navProgress);
    const { award, bonus, bonusProgress } = approachAwardWithBonuses(baseAward, {
      bounceHit: starHit,
      consecutiveBounceHits,
      comboTotal,
      streakTaps,
      frozenCount: frozenScoring,
      charge,
      signStacks,
      bounceTauHits: fx.bounceTauHits,
      barCeilingPercent: fx.barCeilingPercent,
      barTauUnits: fx.barTauUnits,
      frozenCeilingPercent: fx.frozenCeilingPercent,
      frozenTauSatellites: fx.frozenTauSatellites,
      chargeCeilingPercent: fx.chargeCeilingPercent,
      chargeTau: fx.chargeTau,
    });
    const creditHundredths = shimmerCreditHundredths({
      baseAward, award, bonusProgress,
      earningsMultiplier: fx.shimmerEarningsMultiplier,
    });
    if (creditHundredths > 0) shimmerCreditRef.current?.(creditHundredths);
    earningRef.current?.({
      award, baseAward, bonusPercent: bonus.totalPercent,
      creditHundredths, streakTaps,
      milestoneMultiplier: bonus.milestoneMultiplier,
    });
    spawnAstralFx(
      point ? { x: point.x / W, y: point.y / H } : special,
      {
        branch: s.revisit?.branch ?? s.fork,
        frozenCount: frozen,
        milestone: baseAward >= 1.8 || bonus.signPercent >= 10 ||
          bonus.milestoneMultiplier > 1,
      },
    );
    if (s.revisit) {
      const progress = Math.min(ASTRAL_BRANCH_TAPS,
        Math.round((s.revisit.progress + award) * 100) / 100);
      s.revisit = {
        branch: s.revisit.branch,
        taps: Math.floor(progress),
        progress,
      };
      setRevisit(s.revisit);
      astralChime(s.revisit.taps % 12);
      vibrate(6);
      if (progress >= ASTRAL_BRANCH_TAPS) {
        const branch = s.revisit.branch;
        if (!s.revisited.includes(branch)) s.revisited = [...s.revisited, branch];
        s.revisit = null;
        setRevisit(null);
        setHint(FORK_INFO[branch].revisitReward);
        persistJourney(true);
      } else if (progress >= 25 && s.revisit.progress - award < 25) {
        setHint(FORK_INFO[s.revisit.branch].question);
      }
      // The streak only shows through the Lens.
      if (upgradeEffectsRef.current.lens &&
          (streakTaps === 50 || streakTaps === 100 || streakTaps === 200)) {
        setHint(`streak ${streakTaps} · ×${bonus.milestoneMultiplier} progress`);
      }
      return;
    }
    advanceAstralProgress(award);
    // The streak only shows through the Lens.
    if (upgradeEffectsRef.current.lens &&
        (streakTaps === 50 || streakTaps === 100 || streakTaps === 200)) {
      setHint(`streak ${streakTaps} · ×${bonus.milestoneMultiplier} progress`);
    }
  };
  const tapFork = (choice: AstralFork) => {
    const s = st.current;
    ensureAudio();
    if (s.phase !== "astral" || s.navStep !== ASTRAL_FORK_STEP || s.revisit) return;
    approachTapRef.current?.();
    spawnAstralFx(FORK_POSITIONS[choice], { milestone: true, branch: choice });
    s.fork = choice;
    setFork(choice);
    // The fork tap carries her from 84 to 85 progress.
    s.navProgress = Math.max(s.navProgress, ASTRAL_FORK_STEP);
    advanceAstralProgress(1);
    setHint(FORK_INFO[choice].whisper);
    persistJourney(true);
  };
  const tapDecoy = (index: number, comboCounted = false) => {
    const s = st.current;
    ensureAudio();
    if (s.phase !== "astral") return;
    if (!comboCounted) approachTapRef.current?.();
    const decoyPos = astralDecoyPositions(
      s.revisit
        ? 85 + Math.min(ASTRAL_BRANCH_TAPS - 1, Math.floor(s.revisit.progress))
        : s.navStep,
      s.revisit?.branch ?? s.fork,
    )[index];
    if (decoyPos) spawnAstralFx(decoyPos, { wrong: true });
    s.navAttempts += 1;
    s.navWrong = 100 + index;
    s.navWrongAt = performance.now() / 1000;
    setNavAttempts(s.navAttempts);
    vibrate(18);
    const seg = segmentForStep(
      s.revisit ? 85 + Math.floor(s.revisit.progress) : s.navStep);
    setHint(
      s.navAttempts >= 4
        ? `the pulsing one · ${seg.label.toLowerCase()} · ${s.navProgress.toFixed(1)} of ${ASTRAL_TOTAL_TAPS}`
        : s.navAttempts >= 2 ? "follow the strongest pulse" : "not that star",
    );
    persistJourney(false);
  };
  const startRevisit = (branch: AstralFork) => {
    const s = st.current;
    if (s.navStep < ASTRAL_HOUSE_STEP) return;
    s.revisit = { branch, taps: 0, progress: 0 };
    setRevisit(s.revisit);
    setHint(FORK_INFO[branch].whisper);
  };

  const tapAstral = () => {
    const s = st.current;
    ensureAudio();
    if (s.phase !== "astral") return;
    if (s.navStep < ASTRAL_HOUSE_STEP || s.revisit) {
      setHint("follow the heartbeat first");
      return;
    }
    approachTapRef.current?.();
    spawnAstralFx({ x: 0.5, y: 0.47 }, { milestone: true });
    s.navProgress = ASTRAL_TOTAL_TAPS;
    s.navStep = ASTRAL_TOTAL_TAPS;
    setNavProgress(ASTRAL_TOTAL_TAPS);
    setNavStep(ASTRAL_TOTAL_TAPS);
    persistJourney(true);
    setHint("");
    setPhaseBoth("entering", performance.now() / 1000);
    vibrate(24);
  };

  // Server-persisted approach progress resumes if it is ahead of this device.
  useEffect(() => {
    if (replay || approachTouched.current) return;
    const s = st.current;
    const next = normalizeApproachProgress(persistedStep, s.requiredSteps);
    if (next <= s.step) return;
    s.step = next;
    s.p = next / s.requiredSteps;
    s.pTarget = next / s.requiredSteps;
    setStep(next);
    publishApproachTelemetry({
      ...approachTelemetryRef.current,
      progress: next,
      requiredProgress: s.requiredSteps,
    });
    try {
      window.localStorage.setItem("ily-approach-step", String(next));
    } catch { /* ignore */ }
    if (next >= s.requiredSteps && s.phase === "approach") {
      resetSurgery(performance.now() / 1000);
      setPhaseBoth("surgery", performance.now() / 1000);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persistedStep, replay]);

  // Transient hints only: they fade in if she lingers, then
  // leave. The approach carries no instruction text (Dayne):
  // the dot, the orbiting glow and the hoops say it visually.
  useEffect(() => {
    if (phase === "surgery" && stage === "scalpel" && totalFailures < 2) {
      const t = window.setTimeout(() => setHint("the scalpel, to the right"), 4500);
      return () => window.clearTimeout(t);
    }
    if (phase === "astral" && !navDone && navStep === 0) {
      const t = window.setTimeout(() => setHint("follow the heartbeat"), 2200);
      return () => window.clearTimeout(t);
    }
  }, [phase, step, stage, totalFailures, navDone, navStep]);

  /* Stage narration: every stage speaks in the opening's
     voice (story registry). Opening keeps its thresholds;
     revelation/surgery/astral enter here, once per instance. */
  useEffect(() => {
    if (phase === "ily") showStoryCue("revelation-ily");
    else if (phase === "explode") showStoryCue("revelation-explosion");
    else if (phase === "white") showStoryCue("revelation-white");
    else if (phase === "surgeryFade") showStoryCue("surgery-fade");
    else if (phase === "opening") showStoryCue("surgery-extraction");
    else if (phase === "surgery") {
      const cueByStage: Record<string, string> = {
        scalpel: "surgery-scalpel", trace: "surgery-trace",
        forceps: "surgery-forceps", position: "surgery-position",
        longpress: "surgery-longpress", tweezers: "surgery-tweezers",
        tapHeart: "surgery-tap-heart", dot: "surgery-dot",
      };
      const cueId = cueByStage[stage];
      if (cueId) showStoryCue(cueId, `${cueId}-${totalFailures}`);
    } else if (phase === "astral") {
      if (revisit) showStoryCue("astral-revisit", `astral-revisit-${revisit.branch}`);
      else if (navStep >= ASTRAL_HOUSE_STEP) showStoryCue("astral-house");
      else if (navStep === ASTRAL_FORK_STEP) showStoryCue("astral-fork");
      else if (fork && navProgress >= 85 && navProgress < 86) {
        showStoryCue(fork === "rose" ? "astral-rose" : "astral-pearl");
      } else if (navProgress >= 136) showStoryCue("astral-merge");
      else if (navProgress >= 55) showStoryCue("astral-approach");
      else if (navProgress >= 19) showStoryCue("astral-clusters");
      else if (navProgress >= 1) showStoryCue("astral-drift");
      // A sign lighting is its own small narration beat.
      const lit = astralLitSigns(navProgress);
      const latest = lit[lit.length - 1];
      if (latest && navProgress < ASTRAL_HOUSE_STEP) {
        showStoryCue("astral-sign-lit", `sign-lit-${latest.id}`,
          ` ${latest.glyph} +1%`);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, stage, navStep, navProgress, fork, revisit?.branch, totalFailures]);

  /* ---------- render loop ---------- */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Opaque canvas: every frame fills the whole scene, so the
    // compositor never blends this layer against what's behind.
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;
    let raf = 0;
    let last = performance.now() / 1000;
    const reduced = reducedRef.current;

    // Cached viewport size (no per-frame layout reads) and an
    // adaptive render resolution: full DPR while frames are
    // cheap, stepping down only while the device is missing
    // vsync, and back up after sustained headroom — higher fps
    // on moto-class phones without softening fast ones.
    let viewW = 0;
    let viewH = 0;
    let baseDpr = 1;
    const SCALE_STEPS = [1, 0.85, 0.72, 0.6, 0.5];
    let scaleStep = 0;
    let intervalEmaMs = 16.7;
    let workEmaMs = 8;
    let framesSinceAdjust = 0;
    // Resizing a canvas backing store clears it to opaque
    // black; presented before the next frame draws, that is a
    // whole-screen flash. Preserve the current frame across
    // every resize (drawn back scaled, same task), and never
    // resize to the size it already is.
    const scratch = document.createElement("canvas");
    const applyScale = () => {
      const dpr = baseDpr * (SCALE_STEPS[scaleStep] ?? 1);
      const nextW = Math.max(2, Math.round(viewW * dpr));
      const nextH = Math.max(2, Math.round(viewH * dpr));
      if (canvas.width === nextW && canvas.height === nextH) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return;
      }
      const hadFrame = canvas.width > 2 && canvas.height > 2;
      if (hadFrame) {
        scratch.width = canvas.width;
        scratch.height = canvas.height;
        scratch.getContext("2d")?.drawImage(canvas, 0, 0);
      }
      canvas.width = nextW;
      canvas.height = nextH;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (hadFrame && viewW > 0 && viewH > 0) {
        ctx.drawImage(scratch, 0, 0, viewW, viewH);
      }
      canvas.dataset.renderScale = dpr.toFixed(2);
    };
    const resize = () => {
      const nextViewW = canvas.clientWidth;
      const nextViewH = canvas.clientHeight;
      const nextBaseDpr = Math.min(2, window.devicePixelRatio || 1);
      if (nextViewW === viewW && nextViewH === viewH &&
          nextBaseDpr === baseDpr) return;
      viewW = nextViewW;
      viewH = nextViewH;
      baseDpr = nextBaseDpr;
      applyScale();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const frame = () => {
      raf = requestAnimationFrame(frame);
      const frameStartMs = performance.now();
      const now = frameStartMs / 1000;
      const rawDtMs = (now - last) * 1000;
      const dt = Math.min(0.05, now - last);
      last = now;
      const s = st.current;
      const W = viewW;
      const H = viewH;
      if (W === 0 || H === 0) return;
      const t = now - s.startedAt;
      let phaseT = now - s.phaseStart;
      // One rhythm drives visual pulse, ECG trace and audio: late lub-dub in
      // the room, clinical beeps in surgery, rapid destabilization after a
      // first failure, then flatline through death or the opened heart.
      const rapid = s.phase === "surgery" && now < s.rapidUntil;
      const heartOpen =
        s.phase === "surgery" &&
        (s.stage === "tweezers" || s.stage === "tapHeart" || s.stage === "dot" || s.stage === "done");
      const stageDestabilize =
        s.stage === "trace" ? s.incision * 0.35
        : s.stage === "forceps" ? 0.38
        : s.stage === "position" ? 0.48
        : s.stage === "longpress" ? 0.62
        : heartOpen ? 1
        : 0;
      const destabilize = rapid ? 1 : stageDestabilize;
      if (now >= s.beatStart + s.beatPeriod) {
        s.beatStart = Math.max(s.beatStart + s.beatPeriod, now - 0.05);
        s.beatCount += 1;
        let period = BEAT_PERIOD;
        if (s.phase === "surgery" || s.phase === "surgeryFade") {
          period = (rapid ? 0.42 : heartOpen ? 2.4 : lerp(0.85, 1.55, Math.pow(destabilize, 1.2))) / Math.max(0.2, devRef.current.ecgRate);
        }
        if (s.phase === "dying" || s.phase === "opening") period = 2.4;
        if (s.phase === "astral" || s.phase === "entering") period = 1.6;
        const jitter =
          1 + (rand(s.beatCount, 99) - 0.5) * (rapid ? 0.24 : 0.2 * destabilize);
        s.beatPeriod = period * jitter;
        if (soundRef.current && audioRef.current && audioRef.current.state === "running") {
          const at = audioRef.current.currentTime + 0.01;
          if (s.phase === "approach" || s.phase === "ily") {
            const late = smooth(0.72, 1, s.phase === "ily" ? 1 : stagingFraction(s.p));
            const vol = late * late * 0.5;
            thump(at, 62, vol);
            thump(at + s.beatPeriod * 0.19, 50, vol * 0.68);
          } else if (s.phase === "really") {
            // Low-volume surgery opening audio blending in under
            // the quiet pink noise as the words fade (Dayne):
            // a faint heartbeat and ECG, building slightly.
            const q = clamp01(phaseT / REVELATION_TIMING.reallySeconds);
            const vol = 0.035 + 0.065 * q;
            thump(at, 58, vol);
            thump(at + s.beatPeriod * 0.19, 48, vol * 0.68);
            ecgBeep(at, 990, 0.01 + 0.028 * q);
          } else if ((s.phase === "surgery" || s.phase === "surgeryFade") && !heartOpen) {
            const cf = smooth(0, 2.2, now - s.surgeryAt);
            // Through the fade the surgery audio stays low under
            // the second reverse swell; on the cut to surgery it
            // switches to full volume alone, sounding louder.
            const fadeScale = s.phase === "surgeryFade" ? 0.35 : 1;
            thump(at, 58, 0.3 * fadeScale * (1 - cf) * (1 - destabilize * 0.6));
            thump(at + s.beatPeriod * 0.19, 48, 0.2 * fadeScale * (1 - cf) * (1 - destabilize * 0.6));
            ecgBeep(
              at,
              rapid ? 1180 : lerp(990, 860, destabilize),
              (rapid ? 0.14 : 0.11) * fadeScale * cf * (1 - destabilize * 0.25),
            );
          }
        }
        // Passive: virtually none at first, rising with progress.
        if (s.phase === "approach") emitSparkles(stagingFraction(s.p));
        if ((s.phase === "approach" && stagingFraction(s.p) > 0.86) || (s.phase === "surgery" && !heartOpen)) {
          vibrate(rapid ? 10 : 5);
        }
      }
      const beatPhase = clamp01((now - s.beatStart) / s.beatPeriod);
      let pulseAmp = 1;
      if (s.phase === "surgery") pulseAmp = rapid ? 1.3 : heartOpen ? 0.06 : 1 - destabilize * 0.45;
      if (s.phase === "dying") pulseAmp = clamp01(1 - phaseT / 0.85);
      if (s.phase === "opening") pulseAmp = clamp01(1 - phaseT / 1.05);
      if (s.phase === "astral") pulseAmp = 0.55;
      if (s.phase === "entering") pulseAmp = 0.3;
      if (s.phase === "explode") pulseAmp = 0.7;
      const pulse = beatPulse(beatPhase) * pulseAmp * (reduced ? 0.4 : 1);
      const flatAmt =
        s.phase === "dying" ? smooth(0.12, 0.8, phaseT)
        : heartOpen || s.phase === "opening" ? 1
        : 0;

      // Patient approach easing; idle growth is barely a tap's worth.
      s.p += (s.pTarget - s.p) * Math.min(1, dt * (reduced ? 5 : 3.4));
      const idle = s.step === 0 && !replay ? Math.min(0.006, t * 0.00035) : 0;
      const p = Math.max(s.p, idle);
      s.openAmt += (s.openTarget - s.openAmt) * Math.min(1, dt * 1.9);
      if (s.phase === "approach" && s.step >= s.requiredSteps && s.p > 0.995) {
        fadeNarrationOut();
        setPhaseBoth("ily", now);
      }
      // ILY waits for a tap after camera move + minimum 2s text hold.
      if (s.phase === "explode" && phaseT > (reduced
        ? REVELATION_TIMING.explosionReducedSeconds
        : REVELATION_TIMING.explosionSeconds)) {
        setPhaseBoth("white", now);
      } else if (s.phase === "white" && phaseT > REVELATION_TIMING.whiteSeconds) {
        setPhaseBoth("really", now);
      } else if (s.phase === "really" && phaseT > REVELATION_TIMING.reallySeconds) {
        resetSurgery(now);
        setPhaseBoth("surgeryFade", now);
      } else if (s.phase === "surgeryFade" && phaseT > 4) {
        setPhaseBoth("surgery", now);
      }
      if (s.phase === "dying" && phaseT > 2.45) {
        // Premature death restarts the full approach under triple-30
        // decay (30% drop, drop-rate decay 30% dropping 30%/reset),
        // with no click floor; narration drops one line per reset
        // through Reset 20. Hints and death count persist.
        s.deaths += 1;
        s.narrationResetOverride = null;
        s.requiredSteps = requiredForDeaths(s.deaths, devRef.current.baseTaps);
        s.step = 0;
        s.p = 0;
        s.pTarget = 0;
        approachTouched.current = false;
        approachTapCount.current = 0;
        approachTapTimes.current = [];
        sparkleSustain.current = emptySparkleSustain();
        sparkleMultipliers.current = sparkleSustainMultipliers(0);
        ripples.current = [];
        scoringStreak.current = null;
        bouncyDot.current = null;
        resetBallHoopCycle();
        rainbowRipples.current = [];
        rippleHoldRef.current?.(0);
        setDeaths(s.deaths);
        setRequiredSteps(s.requiredSteps);
        setStep(0);
        resetApproachTelemetry(0, s.requiredSteps);
        try {
          window.localStorage.setItem("ily-surgery-deaths", String(s.deaths));
          window.localStorage.setItem("ily-approach-step", "0");
        } catch { /* ignore */ }
        progressRef.current?.(0, true, true);
        resetSurgery(now);
        setPhaseBoth("approach", now);
        setHint("");
      }
      if (s.phase === "opening" && phaseT > 2.3) {
        setPhaseBoth("astral", now);
        if (soundRef.current && audioRef.current && audioRef.current.state === "running") {
          const at = audioRef.current.currentTime + 0.05;
          thump(at, 55, 0.13);
          thump(at + 0.18, 46, 0.08);
        }
        vibrate(10);
      }
      if (s.phase === "entering" && phaseT > 1.5 && !s.done) {
        s.done = true;
        onDone();
        return;
      }
      // Recompute phaseT after the transitions above. It was
      // measured against the previous phase's start, so on the
      // approach -> ily transition frame the camera tilt read
      // phaseT as huge and drew one frame already looking at
      // the heart from above before the actual rotation
      // (Dayne's one-frame flicker). Every phase now draws
      // from its own start, transition frame included.
      phaseT = now - s.phaseStart;

      // Ambient progressive music + reverse-swell choreography
      // (openingAudio.ts): music layers build with approach
      // progress, duck under the camera swell, peak through
      // the kaleidoscope, cut to silence on the white, pink
      // noise builds under the words and the subtler second
      // swell peaks through the surgery fade.
      updateAmbientMusic({
        enabled: soundRef.current,
        phase: s.phase,
        progress01: p,
        volume: devRef.current.volume,
        reduced,
      });
      updateRevelationSwell({
        enabled: soundRef.current,
        phase: s.phase,
        phaseT,
        cameraSeconds: reduced ? 0.9 : 1.8,
        explodeSeconds: reduced
          ? REVELATION_TIMING.explosionReducedSeconds
          : REVELATION_TIMING.explosionSeconds,
        reallySeconds: REVELATION_TIMING.reallySeconds,
        surgeryFadeSeconds: 4,
        volume: devRef.current.volume,
        reduced,
      });
      // One-shot staging sounds on gradual threshold crossings
      // (the window keeps Dev jumps from firing them): the orb
      // transforming into the heart, the heart laying down,
      // and it settling flat.
      {
        const stagingNow = stagingFraction(p);
        if (s.phase === "approach" && soundRef.current) {
          const prev = prevStagingRef.current;
          const crossed = (th: number) =>
            prev < th && stagingNow >= th && prev > th - 0.08;
          const volume = devRef.current.volume;
          if (crossed(0.54)) playOrbTransform({ volume });
          if (crossed((OPENING_TIMING.layDownStartClick - 1) / STEPS)) {
            playHeartLayDown({ volume });
          }
          if (crossed(OPENING_TIMING.layDownEndClick / STEPS)) {
            playHeartSettled({ volume });
          }
        }
        prevStagingRef.current = stagingNow;
      }

      s.astralP += (s.astralTarget - s.astralP) * Math.min(1, dt * (reduced ? 4 : 1.7));

      const ctxA = audioRef.current;
      if (ctxA && ctxA.state === "running" && (s.phase === "astral" || s.phase === "entering")) {
        if (!humRef.current) {
          const osc = ctxA.createOscillator();
          const gain = ctxA.createGain();
          osc.type = "sine";
          osc.frequency.value = 196;
          gain.gain.value = 0;
          osc.connect(gain).connect(ctxA.destination);
          osc.start();
          humRef.current = { osc, gain };
        }
        const target = soundRef.current ? 0.015 + s.astralP * 0.035 : 0;
        humRef.current.gain.gain.setTargetAtTime(target, ctxA.currentTime, 0.4);
        humRef.current.osc.frequency.setTargetAtTime(196 + s.astralP * 98, ctxA.currentTime, 0.6);
      } else if (humRef.current && ctxA) {
        humRef.current.gain.gain.setTargetAtTime(0, ctxA.currentTime, 0.2);
      }

      // Flatline through premature death and the opened heart, fading into
      // astral silence as the extracted dot expands.
      const flatPhase =
        s.phase === "dying" || s.phase === "opening" || s.phase === "astral" || heartOpen;
      if (ctxA && ctxA.state === "running" && flatPhase) {
        if (!flatRef.current) {
          const osc = ctxA.createOscillator();
          const gain = ctxA.createGain();
          osc.type = "sine";
          osc.frequency.value = 880;
          gain.gain.value = 0;
          osc.connect(gain).connect(ctxA.destination);
          osc.start();
          flatRef.current = { osc, gain };
        }
        let target = 0;
        if (soundRef.current && s.phase === "dying") {
          target = 0.04 * smooth(0.15, 0.7, phaseT) * (1 - smooth(1.7, 2.45, phaseT));
        } else if (soundRef.current && heartOpen) {
          target = 0.032;
        } else if (soundRef.current && s.phase === "opening") {
          target = 0.036 * (1 - smooth(0.7, 2.1, phaseT));
        }
        if (reduced) target *= 0.5;
        flatRef.current.gain.gain.setTargetAtTime(target, ctxA.currentTime, 0.12);
      } else if (flatRef.current && ctxA) {
        flatRef.current.gain.gain.setTargetAtTime(0, ctxA.currentTime, 0.1);
      }

      // Surgery fade noise: specified curve, safe-capped, settling to room tone.
      if (ctxA && ctxA.state === "running" && (s.phase === "surgeryFade" || s.phase === "surgery" || s.phase === "dying" || s.phase === "opening")) {
        if (!noiseRef.current) {
          const buffer = ctxA.createBuffer(1, ctxA.sampleRate * 2, ctxA.sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
          const source = ctxA.createBufferSource();
          source.buffer = buffer;
          source.loop = true;
          const filter = ctxA.createBiquadFilter();
          filter.type = "lowpass";
          filter.frequency.value = 1100;
          const gain = ctxA.createGain();
          gain.gain.value = 0;
          source.connect(filter).connect(gain).connect(ctxA.destination);
          source.start();
          noiseRef.current = { source, gain };
        }
        let level = 0.08; // settled room tone relative level
        if (s.phase === "surgeryFade") level = noiseCurve(clamp01(phaseT / 4));
        const target = soundRef.current ? level * devRef.current.noiseScale * devRef.current.noiseVolume * 0.045 * (reduced ? 0.4 : 1) * (s.phase === "surgeryFade" ? 0.35 : 1) : 0;
        noiseRef.current.gain.gain.setTargetAtTime(target, ctxA.currentTime, 0.18);
      } else if (noiseRef.current && ctxA) {
        noiseRef.current.gain.gain.setTargetAtTime(0, ctxA.currentTime, 0.25);
      }

      ctx.fillStyle = "#050203";
      ctx.fillRect(0, 0, W, H);

      if (s.phase === "approach") {
        // Sustain clock runs between taps too: growth/tiers/breaks
        // are time-based, not tap-count based.
        sparkleSustain.current = advanceSparkleSustain(
          sparkleSustain.current, now,
          tapsPerSecond(approachTapTimes.current, now), false,
        );
        sparkleMultipliers.current = sparkleSustainMultipliers(
          sparkleSustain.current.sustainSec,
        );
        const sparkleOpts = {
          brightness: devRef.current.glimmerBrightness *
            sparkleMultipliers.current.brightnessScale,
          sizeScale: sparkleMultipliers.current.sizeScale,
          spinRadPerSec: sparkleMultipliers.current.spinRadPerSec,
        };
        drawSparkles(ctx, sparkles.current, dt, t, { ...sparkleOpts, viewportHeight: H, viewportWidth: W });
        // Staged room/second dot: prelude holds staging at 0, so
        // the second dot is a single pixel at the centre where
        // the first dot was, then grows through the old staging.
        const stagingP = stagingFraction(p);
        drawRoom(ctx, W, H, t, stagingP, pulse, s.pointerX, s.pointerY, 0, devRef.current, s.p * s.requiredSteps, reduced);
        // Bouncy first dot: small minimalist orb, jumping erratically around the bottom half,
        // bouncing away from taps with rainbow ripples; returns
        // and merges into the second dot as orb depth forms.
        const dotPhase = bouncyDotPhase(s.step, s.requiredSteps);
        if (dotPhase.present) {
          const dot = ensureBouncyDot(W, H);
          if (!dotPhase.roaming && !dotPhase.returning) {
            // Still the tiny centre dot, swelling toward orb size.
            dot.x = W / 2;
            dot.y = H * 0.46;
            dot.z = 0.5;
            dot.vz = 0;
            dot.dropped = false;
          }
          // Hoop cycle transitions. The merge always wins: if
          // roaming ends mid-cycle the ball comes back to merge.
          const cycle = ballHoopCycle.current;
          if (dotPhase.returning && cycle.phase !== "tapping") {
            resetBallHoopCycle();
          }
          if (dotPhase.roaming && cycle.phase === "gone") {
            const remaining = BALL_GONE_TAPS - cycle.goneTaps;
            if (remaining <= 0) {
              // 20 taps up: the ball returns with a glow pop, taps
              // reset, next hoops 20% smaller (cycle already
              // incremented when it disappeared).
              cycle.phase = "tapping";
              cycle.taps = 0;
              cycle.scoredAt =
                Array.from({ length: BALL_HOOP_COUNT }, () => null);
              cycle.returnGlowAt = now;
              cycle.announced = true;
              cycle.goneTaps = 0;
              cycle.lastCountdown = -1;
              dot.x = W / 2;
              dot.y = H * 0.72;
              dot.vx = dot.hopSide * 170;
              dot.vy = -540;
              dot.z = 0.35;
              dot.vz = 0.7; // returns bouncing toward the viewer
              dot.dropped = true;
              dot.held = false;
              dot.thrown = false;
              dot.happyUntil = now + 0.8;
              dot.lastHopAt = now;
              resetBouncyDotOrbit(dot);
              setBallGoneTapsLeft(null);
              publishBallHoopCycle();
              setHint("");
              if (soundRef.current) {
                playBallAppear({ volume: devRef.current.volume });
              }
              vibrate(10);
            } else if (remaining !== cycle.lastCountdown) {
              // Tap countdown stays in state/aria only — no
              // instruction text on screen.
              cycle.lastCountdown = remaining;
              setBallGoneTapsLeft(remaining);
            }
          }
          if (dotPhase.roaming && cycle.phase === "tapping" &&
              !cycle.announced) {
            // The ball just unlocked (popped out) with its
            // glowing orbit dot at the top — no instructions.
            cycle.announced = true;
            if (soundRef.current) {
              playBallAppear({
                volume: devRef.current.volume, strength: 0.65,
              });
            }
          }
          const dotR = bouncyDotPerspectiveRadius(
            W, H, dotPhase, dot.y, dot.z) * (1 + pulse * 0.05);
          const hoops = dotPhase.roaming && cycle.phase !== "tapping"
            ? ballHoops(W, H, {
                cycle: cycle.phase === "gone"
                  ? Math.max(0, cycle.cycle - 1) : cycle.cycle,
                entrance01: reduced ? 1
                  : (now - cycle.appearedAt) / BALL_HOOP_ENTRANCE_SECONDS,
                t,
                bob: !reduced,
                scoredGlow01: cycle.scoredAt.map((at) =>
                  at === null ? null : (now - at) / 0.9),
              })
            : [];
          const stagedCentre = approachTargetCentre({
            W, H, p: stagingP, gaitSteps: s.p * s.requiredSteps, t,
            reduced, pointerX: s.pointerX, pointerY: s.pointerY,
            heartScale: devRef.current.heartScale,
          });
          // While the ball is disappeared it neither moves nor
          // scores; dot tapping carries the earning.
          const bounced = cycle.phase === "gone" ? false
            : stepBouncyDot(dot, dt, W, H, dotR, now, {
            roaming: dotPhase.roaming,
            returning: dotPhase.returning,
            reduced,
            mergeTarget: { x: stagedCentre.x, y: stagedCentre.y },
            // Bonus throws only: through a hoop pays the small
            // flat BALL_HOOP_AWARD with no Shimmer (scoreHoop),
            // a direct hit on the other dot less still. Neither
            // is a tap; tapping the dot earns.
            hoops,
            onHoopScore: (hoop) => scoreHoopRef.current(hoop.index, hoop),
            throwTarget: cycle.phase === "hoops" ? {
              x: stagedCentre.x, y: stagedCentre.y,
              r: Math.max(26, dotR * 1.4),
            } : undefined,
            onThrowHit: () => {
              awardBallBonusRef.current(BALL_THROW_DOT_AWARD);
              setHint("");
              if (soundRef.current) {
                const volume = devRef.current.volume;
                playBallTap({ volume, strength: 0.9 });
                playDotTap(0, { volume, strength: 0.7, delay: 0.02 });
              }
            },
          });
          if (bounced) {
            const bounceProj = bouncyDotProject(dot, W, H);
            rainbowRipples.current.push({
              x: bounceProj.shadowX, y: bounceProj.shadowY,
              at: now, strength: 0.45,
            });
            if (rainbowRipples.current.length > 12) {
              rainbowRipples.current.splice(
                0, rainbowRipples.current.length - 12);
            }
          }
          if (upgradeEffectsRef.current.bounceTrail && dotPhase.roaming &&
              cycle.phase !== "gone" && !reduced) {
            const trailProj = bouncyDotProject(dot, W, H);
            orbTrail.current.push({ x: trailProj.x, y: trailProj.y, at: now });
            orbTrail.current = orbTrail.current.filter((pt) => now - pt.at < 0.55);
            orbTrail.current.forEach((pt, i) => {
              const age = (now - pt.at) / 0.55;
              ctx.fillStyle = `hsla(${rainbowRippleHue(age, i / 12).toFixed(0)}, 100%, 72%, ${(1 - age) * 0.5})`;
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, Math.max(1, dotR * (1 - age) * 0.55), 0, Math.PI * 2);
              ctx.fill();
            });
          } else if (orbTrail.current.length) {
            orbTrail.current = [];
          }
          drawBouncyDot(ctx, W, H, now, t, pulse, reduced, dot,
            dotPhase, rainbowRipples.current, stagedCentre, hoops, {
              // Glowing orbit dot around the ball (10% of a
              // circle per counted tap; full orbit = hoops).
              showOrbit: dotPhase.roaming && cycle.phase !== "gone",
              // Vanish glow/fade after both hoops; return pop glow.
              ballAlpha: cycle.phase === "gone"
                ? Math.max(0, 1 - (now - cycle.goneAt) / 0.7) : 1,
              ballGlow01: cycle.phase === "gone"
                ? Math.min(1, (now - cycle.goneAt) / 0.7)
                : cycle.returnGlowAt > 0 &&
                    now - cycle.returnGlowAt < 0.6
                  ? 1 - (now - cycle.returnGlowAt) / 0.6 : 0,
            });
        }
        // Tap ripples + ejected sparkles in front of the room.
        drawRipples(ctx, ripples.current, now, W, H, reduced, rippleSound);
        drawSparkles(ctx, tapSparkles.current, dt, t, { ...sparkleOpts, viewportHeight: H, viewportWidth: W });
      } else if (s.phase === "ily") {
        // Camera ascends/tilts to directly above heart on podium; existing
        // glimmers finish, no new ones are released.
        const cameraDur = reduced ? 0.9 : 1.8;
        const q = smooth(0, cameraDur, phaseT);
        const ilySparkleOpts = {
          brightness: devRef.current.glimmerBrightness *
            sparkleMultipliers.current.brightnessScale,
          sizeScale: sparkleMultipliers.current.sizeScale,
          spinRadPerSec: sparkleMultipliers.current.spinRadPerSec,
        };
        drawSparkles(ctx, sparkles.current, dt, t, { ...ilySparkleOpts, viewportHeight: H, viewportWidth: W });
        drawRoom(ctx, W, H, t, 1, pulse, s.pointerX * (1 - q), s.pointerY * (1 - q), q, devRef.current);
        drawRipples(ctx, ripples.current, now, W, H, reduced, rippleSound);
        drawSparkles(ctx, tapSparkles.current, dt, t, { ...ilySparkleOpts, viewportHeight: H, viewportWidth: W });
        if (phaseT > cameraDur) drawIly(ctx, W, H, phaseT - cameraDur, pulse, reduced);
      } else if (s.phase === "explode") {
        drawExplosion(ctx, W, H, t, clamp01(phaseT / (reduced
          ? REVELATION_TIMING.explosionReducedSeconds
          : REVELATION_TIMING.explosionSeconds)), pulse, reduced);
      } else if (s.phase === "white") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, W, H);
      } else if (s.phase === "really") {
        drawReally(ctx, W, H, phaseT);
      } else if (s.phase === "astral" || s.phase === "entering") {
        const enterQ = s.phase === "entering" ? smooth(0, 1.4, phaseT) : 0;
        drawAstral(ctx, W, H, t, s.astralP, pulse, s.pointerX, s.pointerY, enterQ, reduced,
          { step: s.navStep, progress: s.navProgress, fork: s.fork, attempts: s.navAttempts, wrong: s.navWrong, wrongAt: s.navWrongAt, revisit: s.revisit, now, showTargetRings: devRef.current.showTargetRings },
          astralFx.current);
      } else {
        const fadeIn = 1;
        const surgeryView = {
          stage: s.stage,
          incision: s.incision,
          openAmt: s.phase === "opening" ? 1 : s.openAmt,
          forcepsPosition: s.forcepsPosition,
          rapid,
          dotExpand: s.phase === "opening" ? smooth(0.05, 1.9, phaseT) : 0,
          dotScale: devRef.current.dotSize,
          tool: s.phase === "surgery" ? selectedTool() : null,
          toolX: s.toolX, toolY: s.toolY, toolDown: s.toolDown,
          toolAge: now - s.toolSeenAt,
          guidance: s.phase === "surgery",
          reduced,
          stageAge: Math.max(0, now - s.stageAt),
        };
        if (s.phase === "opening") {
          // The extracted white dot expands; camera enters it into astral space.
          const q = smooth(0.15, 2.1, phaseT);
          const hx = W * (W < 640 ? 0.38 : 0.42);
          const R = Math.min(W, H) * (W < 640 ? 0.29 : 0.31);
          const hy = H * 0.52 - R * 0.06 + R * 0.54 * 0.05;
          ctx.save();
          ctx.translate(hx, hy);
          const zoom = 1 + q * q * 3.2;
          ctx.scale(zoom, zoom);
          ctx.translate(-hx, -hy);
          drawSurgery(ctx, W, H, t, pulse, 1, beatPhase, s.beatPeriod, flatAmt, surgeryView);
          ctx.restore();
          const vig = ctx.createRadialGradient(hx, hy, Math.min(W, H) * (0.34 - q * 0.2), hx, hy, Math.max(W, H) * 0.72);
          vig.addColorStop(0, "rgba(20,2,8,0)");
          vig.addColorStop(1, `rgba(8,0,4,${0.45 + q * 0.55})`);
          ctx.fillStyle = vig;
          ctx.fillRect(0, 0, W, H);
          const starA = smooth(0.9, 2.2, phaseT);
          if (starA > 0) {
            ctx.save();
            ctx.globalAlpha = starA;
            drawAstral(ctx, W, H, t, 0, pulse, 0, 0, 0, reduced,
              { step: 0, fork: null, attempts: 0, wrong: -1, wrongAt: 0, revisit: null, now });
            ctx.restore();
          }
        } else if (s.phase === "surgeryFade") {
          // Gradual fade in to the surgery (Dayne): blurry at
          // first, shifting into focus as the second reverse
          // swell crescendos to its peak at the cut, the white
          // lifting gradually over it.
          const q = clamp01(phaseT / 4);
          const blurPx = (reduced ? 6 : 13) * (1 - smooth(0.04, 0.96, q));
          ctx.save();
          if (blurPx > 0.2) ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
          drawSurgery(ctx, W, H, t, pulse, fadeIn, beatPhase, s.beatPeriod, flatAmt, surgeryView);
          ctx.restore();
          ctx.fillStyle = `rgba(255,255,255,${Math.pow(1 - q, 1.6)})`;
          ctx.fillRect(0, 0, W, H);
          drawGrain(ctx, W, H, noiseCurve(q) * devRef.current.noiseScale * (reduced ? 0.5 : 1), t);
        } else {
          drawSurgery(ctx, W, H, t, pulse, fadeIn, beatPhase, s.beatPeriod, flatAmt, surgeryView);
          if (s.phase === "dying") {
            ctx.fillStyle = `rgba(0,0,0,${smooth(0.45, 2.2, phaseT)})`;
            ctx.fillRect(0, 0, W, H);
          }
        }
      }

      // Adaptive resolution: interval EMA catches GPU-bound
      // frames, work EMA catches JS/canvas-bound ones. Step
      // down promptly when vsync is being missed — and never
      // back up within a mount: stepping up under tap load
      // re-missed vsync, stepped down again, and every
      // backing-store resize risked a presented blank frame
      // (the whole-screen tap flash). Monotonic down only.
      // Spikes (tab switch, GC) are ignored.
      if (rawDtMs > 0 && rawDtMs < 100) {
        intervalEmaMs = intervalEmaMs * 0.92 + rawDtMs * 0.08;
      }
      const workMs = performance.now() - frameStartMs;
      if (workMs < 100) workEmaMs = workEmaMs * 0.92 + workMs * 0.08;
      framesSinceAdjust += 1;
      if (framesSinceAdjust >= 45) {
        framesSinceAdjust = 0;
        if (
          (intervalEmaMs > 20 || workEmaMs > 14) &&
          scaleStep < SCALE_STEPS.length - 1
        ) {
          scaleStep += 1;
          intervalEmaMs = 16.7;
          applyScale();
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => {
    stopOpeningAudio();
  }, []);

  // First encounter with the star map: only the destination star is bright;
  // every other place is a dim, unnamed constellation waiting to be found.
  const firstEncounterNodes: StarMapNode[] = [
    {
      id: "astral", name: "The Astral Plane", icon: "astral", x: 350, y: 90,
      discovered: true, bright: false, current: true, completed: false,
      progress: ["you are here", navDone ? "the house is waiting" : `${segmentForStep(navStep).label} · ${navStep}/${ASTRAL_TOTAL_TAPS} taps`],
      tooltip: {
        title: "The Astral Plane",
        what: "The starry interior of the heart.",
        how: "A 160-tap journey: drift, constellation clusters, the approach, the first fork, your chosen route, then the tiny planet house.",
        why: "This is ILY's closest thing to a menu — and it is made of stars.",
      },
      travelLabel: "Travel",
    },
    {
      id: "house",
      name: navDone ? "Tiny Planet House" : "The Destination Star",
      icon: "house", x: 350, y: 430,
      discovered: true, bright: true, current: false, completed: false,
      progress: [
        navDone
          ? "the little house is waiting"
          : "revealed at the end of the journey",
        navDone ? `journey complete${fork ? ` via ${FORK_INFO[fork].title}` : ""}` : `${navStep}/${ASTRAL_TOTAL_TAPS} taps`,
      ],
      tooltip: {
        title: navDone ? "Tiny Planet House" : "The Destination Star",
        what: "The destination at the end of the heartbeat constellation.",
        how: navDone
          ? "Tap it to preview, tap again to go inside the little house."
          : "Follow the pulsing stars through drift, clusters and the first fork; the planet reveals itself.",
        why: "Every discovered place will one day shine like this.",
      },
      travelLabel: navDone ? "Go inside" : "Navigate",
    },
    ...(["rose", "pearl"] as AstralFork[]).map((branch) => ({
      id: `fork-${branch}`,
      name: branch === "rose" ? "The Rose Route" : "The Pearl Route",
      icon: "astral" as StarMapNode["icon"],
      x: branch === "rose" ? 175 : 525, y: 265,
      discovered: navStep >= ASTRAL_FORK_STEP,
      bright: navStep >= ASTRAL_FORK_STEP,
      current: revisit?.branch === branch,
      completed: fork === branch && navStep >= 135 || st.current.revisited.includes(branch),
      progress: [
        fork === branch
          ? `chosen at the first fork${navStep >= 135 ? ` · ${FORK_INFO[branch].reward}` : ""}`
          : navStep >= ASTRAL_HOUSE_STEP
            ? "unchosen — travel to revisit it"
            : "one of two ways home",
        FORK_INFO[branch].whisper,
      ],
      tooltip: {
        title: branch === "rose" ? "The Rose Route" : "The Pearl Route",
        what: branch === "rose"
          ? "Blooming petal-stars on an opening spiral; a memory route."
          : "Pearls strung on expanding quiet rings; a wish route.",
        how: navStep >= ASTRAL_HOUSE_STEP
          ? "Travel here to walk this route again — nothing is missed forever."
          : "At tap 85 the journey forks. Either route merges at the tiny planet house.",
        why: FORK_INFO[branch].question,
      },
      travelLabel: navStep >= ASTRAL_HOUSE_STEP ? "Revisit" : "The fork",
    })),
    ...(
      [
        ["heart", "heart", 350, 900],
        ["garden", "garden", 190, 390],
        ["lungs", "lungs", 145, 760],
        ["eyes", "eyes", 545, 610],
        ["stomach", "stomach", 525, 790],
        ["reef", "reef", 300, 610],
        ["memories", "memories", 135, 210],
        ["coupons", "coupons", 565, 210],
      ] as [string, StarMapNode["icon"], number, number][]
    ).map(([id, icon, x, y]) => ({
      id, name: "Undiscovered", icon, x, y,
      discovered: false, bright: false, current: false, completed: false,
      progress: ["not yet discovered"],
      tooltip: {
        title: "A dim star",
        what: "A place that has not been discovered yet.",
        how: "Follow the bright star first.",
        why: "It will brighten when your heart arrives there.",
      },
      travelLabel: "Travel",
    })),
  ];
  const firstEncounterConnections: [string, string][] = [
    ["astral", "fork-rose"], ["astral", "fork-pearl"],
    ["fork-rose", "house"], ["fork-pearl", "house"], ["house", "heart"], ["house", "garden"], ["house", "eyes"],
    ["garden", "lungs"], ["lungs", "heart"], ["heart", "stomach"], ["reef", "stomach"],
    ["memories", "astral"], ["astral", "coupons"], ["coupons", "eyes"], ["garden", "reef"],
  ];

  // Genuine WebGL fragment-shader explosion; canvas fallback if unavailable.
  // The shader compiles/warms during the ILY hold (canvas hidden) so the
  // tap into the explosion never hitches on shader compilation.
  const shaderActive = phase === "ily" || phase === "explode";
  useEffect(() => {
    if (!shaderActive) return;
    const canvas = shaderCanvasRef.current;
    if (!canvas) return;
    // alpha:true so that before the first shader frame (or if WebGL fails)
    // the canvas is transparent and the colourful 2D explosion underneath
    // shows through instead of an opaque black rectangle/disc.
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false, preserveDrawingBuffer: true });
    if (!gl) {
      setShaderMode("canvas-fallback");
      return;
    }
    const vertexSource = `
      attribute vec2 a_position;
      void main() { gl_Position = vec4(a_position, 0.0, 1.0); }
    `;
    const fragmentSource = `
      precision highp float;
      uniform vec2 u_resolution;
      uniform float u_time;
      uniform float u_progress;
      uniform float u_seed;
      uniform float u_reduced;
      uniform float u_intensity;
      uniform float u_segments;
      uniform float u_octaves;
      uniform float u_warp;
      uniform float u_palette;
      uniform float u_speed;
      float hash(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float value = 0.0;
        float amplitude = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 6; i++) {
          if (float(i) >= u_octaves) break;
          value += amplitude * noise(p);
          p = rot * p * 1.9 + vec2(1.7, 0.9);
          amplitude *= 0.52;
        }
        return value;
      }
      vec3 palette(float t) {
        return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
      }
      void main() {
        // Every input is clamped/bounded before use: an out-of-range
        // progress or time must never be able to drive pow()/coordinates
        // into undefined territory (that produced a black central disc
        // with pixel-grain instead of billowing colour).
        float progress = clamp(u_progress, 0.0, 1.0);
        float time = clamp(u_time, 0.0, 4.0);
        float intensity = clamp(u_intensity, 0.2, 2.0);
        vec2 uv = (gl_FragCoord.xy * 2.0 - u_resolution) / min(u_resolution.x, u_resolution.y);
        // Centre on the heart (screen centre-x, 56% down), matching the
        // canvas fallback: GL y is up, so shift uv up by 0.12 of height.
        uv.y += 0.12 * u_resolution.y / min(u_resolution.x, u_resolution.y);
        float radius = length(uv);
        // Radial reveal: colour begins at the heart and the wavefront
        // travels outward, covering the farthest corner by progress
        // 0.65. Outside the front the shader is transparent, so the
        // dark room (and equally confined canvas layer) shows through.
        float front = 2.75 * pow(clamp(progress / 0.65, 0.0, 1.0), 0.85);
        float feather = mix(0.34, 0.6, u_reduced);
        float reveal = 1.0 - smoothstep(max(front - feather, 0.0), front + 0.001, radius);
        float rim = exp(-abs(radius - front) * mix(5.0, 3.0, u_reduced)) *
          smoothstep(0.01, 0.08, progress) * (1.0 - smoothstep(0.6, 0.75, progress));
        // Epsilon keeps atan() defined at the exact centre pixel.
        float angle = atan(uv.y + 0.0001, uv.x + 0.0001);
        float segments = clamp(u_segments, 3.0, 36.0);
        float sector = 6.28318 / segments;
        float folded = mod(angle + time * 0.07, sector);
        folded = abs(folded - sector * 0.5);
        vec2 kaleido = vec2(cos(folded), sin(folded)) * radius;
        // Zooming out as it explodes: pattern billows outward from centre.
        float expansion = mix(1.15, 0.38, pow(progress, 0.72));
        vec2 seedOffset = vec2(
          fract(u_seed * 0.137) * 4.0,
          fract(u_seed * 0.271) * 4.0
        );
        vec2 p = kaleido * expansion * 1.6 + seedOffset;
        float speed = mix(0.22, 0.07, u_reduced) * clamp(u_speed, 0.1, 3.0);
        // Domain-warped fBm: organic billows, coordinates stay small.
        vec2 q = vec2(
          fbm(p + vec2(0.0, time * speed)),
          fbm(p + vec2(3.1, 1.3) - vec2(time * speed * 0.7, 0.0))
        );
        float f = fbm(p + 1.9 * clamp(u_warp, 0.0, 3.0) * q + vec2(1.7, 4.2) + time * speed * 0.4);
        float billow = smoothstep(0.05, 0.95, f + length(q) * 0.42);
        // Palette phase travels outward from the heart as progress grows.
        vec3 colour = palette(
          f * 0.85 + length(q) * 0.38 + radius * 0.45 - progress * 0.9 -
          time * mix(0.11, 0.035, u_reduced) * clamp(u_speed, 0.1, 3.0) + fract(u_seed * 0.01) + u_palette
        );
        // Brightness floor: no term can subtract colour, so the centre
        // (and everywhere else) always carries saturated fractal colour.
        colour *= (0.55 + billow * 0.75) * intensity;
        colour = max(colour, palette(radius * 0.45 - progress * 0.9 + 0.15) * 0.38);
        // Heart core glow, purely additive, blooming toward white.
        float core = max(0.0, 1.0 - radius * 1.3);
        colour += vec3(1.0, 0.55, 0.8) * core * core * (0.35 + progress * 0.85);
        // Glowing wavefront rim, purely additive.
        colour += vec3(1.0, 0.45, 0.75) * rim * mix(0.55, 0.3, u_reduced);
        // The white bloom also travels outward from the heart: it
        // starts later the farther a pixel is from the centre.
        float whiteMix = smoothstep(0.52 + radius * 0.13, 0.98, progress);
        float luminance = dot(colour, vec3(0.299, 0.587, 0.114));
        colour = mix(colour, vec3(luminance), whiteMix * 0.5);
        colour = mix(colour, vec3(1.0), whiteMix);
        float alpha = clamp(reveal + rim * 0.6, 0.0, 1.0);
        gl_FragColor = vec4(clamp(colour, 0.0, 1.0) * alpha, alpha);
      }
    `;
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
    };
    const vertex = compile(gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
    const program = gl.createProgram();
    if (!vertex || !fragment || !program) {
      setShaderMode("canvas-fallback");
      return;
    }
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setShaderMode("canvas-fallback");
      return;
    }
    setShaderMode("webgl");
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const uniforms = {
      resolution: gl.getUniformLocation(program, "u_resolution"),
      time: gl.getUniformLocation(program, "u_time"),
      progress: gl.getUniformLocation(program, "u_progress"),
      seed: gl.getUniformLocation(program, "u_seed"),
      reduced: gl.getUniformLocation(program, "u_reduced"),
      intensity: gl.getUniformLocation(program, "u_intensity"),
      segments: gl.getUniformLocation(program, "u_segments"),
      octaves: gl.getUniformLocation(program, "u_octaves"),
      warp: gl.getUniformLocation(program, "u_warp"),
      palette: gl.getUniformLocation(program, "u_palette"),
      speed: gl.getUniformLocation(program, "u_speed"),
    };
    const duration = (reducedRef.current
      ? REVELATION_TIMING.explosionReducedSeconds
      : REVELATION_TIMING.explosionSeconds) * 1000;
    let raf = 0;
    let lastFrame = 0;
    // Soft fractal billows upscale cleanly; rendering below device
    // resolution keeps the explosion fluid on moto-class GPUs.
    let scale = Math.min(window.devicePixelRatio || 1, 1) * 0.55;
    const render = (now: number) => {
      raf = requestAnimationFrame(render);
      // No fps cap (was ~30fps): run at display rate and let
      // adaptive resolution hold it — soft billows upscale
      // cleanly, so resolution is the right thing to trade.
      const frameMs = lastFrame === 0 ? 16.7 : now - lastFrame;
      lastFrame = now;
      if (frameMs > 26 && frameMs < 100 && scale > 0.3) scale *= 0.8;
      const width = Math.max(2, Math.floor(canvas.clientWidth * scale));
      const height = Math.max(2, Math.floor(canvas.clientHeight * scale));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      // Progress runs from the explode phase start; while warming during
      // the ILY hold it stays at 0. Never feed the shader a negative or
      // runaway elapsed/progress.
      const explodeStartMs = st.current.phase === "explode" ? st.current.phaseStart * 1000 : now;
      const elapsed = Math.max(0, Math.min(duration + 500, now - explodeStartMs));
      gl.uniform2f(uniforms.resolution, width, height);
      gl.uniform1f(uniforms.time, elapsed / 1000);
      gl.uniform1f(uniforms.progress, Math.max(0, Math.min(1, elapsed / duration)));
      gl.uniform1f(uniforms.seed, explosionSeed.current);
      gl.uniform1f(uniforms.reduced, reducedRef.current ? 1 : 0);
      gl.uniform1f(uniforms.intensity, devRef.current.explosionIntensity);
      gl.uniform1f(uniforms.segments, devRef.current.explosionSegments);
      gl.uniform1f(uniforms.octaves, devRef.current.explosionOctaves);
      gl.uniform1f(uniforms.warp, devRef.current.explosionWarp);
      gl.uniform1f(uniforms.palette, devRef.current.explosionPalette);
      gl.uniform1f(uniforms.speed, devRef.current.explosionSpeed);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
    };
  }, [shaderActive]);

  useEffect(() => {
    if (!devJump) return;
    const now = performance.now() / 1000;
    const s = st.current;
    const approachTo = (fraction: number) => {
      s.narrationResetOverride = null;
      s.requiredSteps = requiredForDeaths(s.deaths, devRef.current.baseTaps);
      s.step = normalizeApproachProgress(s.requiredSteps * fraction, s.requiredSteps);
      s.p = s.step / s.requiredSteps; s.pTarget = s.p;
      setRequiredSteps(s.requiredSteps); setStep(s.step);
      resetApproachTelemetry(s.step, s.requiredSteps);
      bouncyDot.current = null;
      resetBallHoopCycle();
      rainbowRipples.current = [];
      clearNarration(); setHint("");
      setPhaseBoth("approach", now);
    };
    const surgeryTo = (nextStage: SurgeryStage) => {
      clearNarration(); setHint("");
      s.stage = nextStage; setStage(nextStage); s.stageAt = now;
      s.incision = ["forceps", "position", "longpress", "tweezers", "tapHeart", "dot"].includes(nextStage) ? 1 : 0;
      s.openAmt = ["tweezers", "tapHeart", "dot"].includes(nextStage) ? 1 : 0;
      s.openTarget = s.openAmt;
      s.forcepsPosition = nextStage === "longpress" ? 2 : nextStage === "position" ? 1 : 0;
      setForcepsPosition(s.forcepsPosition);
      setPhaseBoth("surgery", now);
    };
    const narrationMatch =
      /^narration-(original|reset-(20|1[0-9]|[1-9]))(?:-line-(\d{1,2}))?$/.exec(devJump.scene);
    if (narrationMatch) {
      // Preview/select a narration reset count without rewriting the
      // actual death count. A line preview lands 0.1 progress before
      // its scaled threshold, so any positive award reveals that line.
      const resetCount = narrationMatch[1] === "original" ? 0 : Number(narrationMatch[2]);
      const lineNumber = narrationMatch[3] ? Number(narrationMatch[3]) : null;
      s.narrationResetOverride = resetCount;
      s.requiredSteps = requiredForDeaths(resetCount, devRef.current.baseTaps);
      const narrationSet = openingNarrationSetForDeaths(resetCount);
      const scaledThresholds = scaledOpeningNarrationThresholds(s.requiredSteps, narrationSet);
      const lineIndex = lineNumber
        ? Math.min(narrationSet.lines.length - 1, Math.max(0, lineNumber - 1))
        : 0;
      s.step = lineNumber
        ? normalizeApproachProgress((scaledThresholds[lineIndex] ?? 1) - 0.1, s.requiredSteps)
        : 0;
      s.p = s.step / s.requiredSteps;
      s.pTarget = s.p;
      approachTouched.current = true;
      setRequiredSteps(s.requiredSteps);
      setStep(s.step);
      resetApproachTelemetry(s.step, s.requiredSteps);
      bouncyDot.current = null;
      resetBallHoopCycle();
      clearNarration();
      setHint("");
      setPhaseBoth("approach", now);
    } else switch (devJump.scene) {
      case "circle": approachTo(0); break;
      case "orb": approachTo((80 + 132) / 360); break; // clear-orb dwell, pre-transform
      case "room": approachTo((80 + 168) / 360); break;
      case "clear-heart": approachTo((80 + 230) / 360); break; // upright dwell, podium rising
      case "mid-pitch": approachTo((80 + 260) / 360); break; // lay-down
      case "laid-down": approachTo((80 + 276) / 360); break; // laid-down final approach
      case "ily":
        s.step = s.requiredSteps; s.p = 1; s.pTarget = 1; setStep(s.step);
        resetApproachTelemetry(s.step, s.requiredSteps);
        setPhaseBoth("ily", now - 10); break;
      case "explosion":
        explosionSeed.current = devRef.current.explosionSeed >= 0 ? devRef.current.explosionSeed : Math.random() * 100;
        setPhaseBoth("explode", now); break;
      case "white": setPhaseBoth("white", now); break;
      case "really": setPhaseBoth("really", now); break;
      case "surgery-fade": setPhaseBoth("surgeryFade", now); break;
      case "surgery-scalpel": surgeryTo("scalpel"); break;
      case "surgery-trace": surgeryTo("trace"); break;
      case "surgery-forceps": surgeryTo("forceps"); break;
      case "surgery-position": surgeryTo("position"); break;
      case "surgery-longpress": surgeryTo("longpress"); break;
      case "surgery-tweezers": surgeryTo("tweezers"); break;
      case "surgery-tap-heart": surgeryTo("tapHeart"); break;
      case "surgery-dot": surgeryTo("dot"); break;
      case "astral": case "astral-clusters": case "astral-approach":
      case "astral-fork": case "astral-rose": case "astral-pearl":
      case "astral-merge": case "planet": {
        // Owner preview only: never persists over Riss's journey.
        s.astralDevPreview = true;
        const jumpStep = devJump.scene === "astral" ? 0
          : devJump.scene === "astral-clusters" ? 18
          : devJump.scene === "astral-approach" ? 54
          : devJump.scene === "astral-fork" ? ASTRAL_FORK_STEP
          : devJump.scene === "astral-merge" ? 135
          : devJump.scene === "planet" ? ASTRAL_HOUSE_STEP : 85;
        s.navStep = jumpStep;
        s.navProgress = jumpStep;
        setNavProgress(jumpStep);
        s.fork = devJump.scene === "astral-rose" ? "rose"
          : devJump.scene === "astral-pearl" ? "pearl"
          : jumpStep > ASTRAL_FORK_STEP ? (s.fork ?? "rose") : null;
        if (jumpStep >= 135 && s.fork) s.reward = FORK_INFO[s.fork].reward;
        s.revisit = null; setRevisit(null);
        s.navWrong = -1;
        s.astralP = jumpStep / ASTRAL_TOTAL_TAPS;
        s.astralTarget = s.astralP;
        setNavStep(jumpStep); setFork(s.fork);
        setPhaseBoth("astral", now);
        break;
      }
      case "force-failure":
        if (s.phase !== "surgery") surgeryTo("scalpel");
        registerFailure("dev forced failure");
        break;
      case "force-death":
        if (s.phase !== "surgery") surgeryTo("scalpel");
        s.attemptFailures = 1;
        registerFailure("dev forced death");
        break;
      case "force-success":
        s.astralDevPreview = true;
        s.navStep = ASTRAL_HOUSE_STEP; s.revisit = null; setRevisit(null);
        s.astralP = ASTRAL_HOUSE_STEP / ASTRAL_TOTAL_TAPS;
        s.astralTarget = s.astralP;
        setNavStep(ASTRAL_HOUSE_STEP);
        setPhaseBoth("astral", now);
        break;
      case "reset-surgery":
        s.attemptFailures = 0; surgeryTo("scalpel"); break;
      case "clear-failures":
        s.totalFailures = 0; s.deaths = 0; s.attemptFailures = 0;
        s.narrationResetOverride = null;
        setTotalFailures(0); setDeaths(0);
        try {
          window.localStorage.removeItem("ily-surgery-failures");
          window.localStorage.removeItem("ily-surgery-deaths");
        } catch { /* ignore */ }
        break;
      default: break;
    }
    onDevState?.(
      `scene=${devJump.scene} phase=${st.current.phase} progress=${st.current.step.toFixed(1)}/${st.current.requiredSteps} lastAward=${approachTelemetryRef.current.lastAward ?? "—"} deaths=${st.current.deaths} narration=${openingNarrationSetForDeaths(st.current.narrationResetOverride ?? st.current.deaths).label}${st.current.narrationResetOverride === null ? "" : " (preview)"} surgery=${st.current.stage} failures=${st.current.totalFailures}`,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [devJump?.nonce]);

  const keyboardHeartAction = () => {
    ensureAudio();
    if (stage === "trace") {
      advanceIncision(st.current.incision + 0.25);
    } else if (stage === "longpress") {
      openHeart();
    } else if (stage === "tapHeart") {
      const { cx, cy, heartR } = heartGeometry();
      handleHeartTap(cx + heartR * 0.78, cy);
    } else {
      const { cx, cy } = heartGeometry();
      handleHeartTap(cx, cy);
    }
  };
  const shownBloodHints = bloodHintCount(totalFailures);
  const astralSeg = segmentForStep(navStep);
  const astralSpecial = astralSpecialStarKind(navStep, fork, Boolean(revisit));
  const astralSignsLit = astralLitSigns(revisit ? ASTRAL_TOTAL_TAPS : navProgress);
  const astralTargetLabel = revisit
    ? `Pulsing ${revisit.branch} star ${revisit.taps + 1} of ${ASTRAL_BRANCH_TAPS} on the revisit`
    : astralSeg.id === "drift" ? `Pulsing drift star ${navStep + 1} of ${ASTRAL_TOTAL_TAPS}`
    : astralSeg.id === "clusters" ? `Pulsing constellation star, cluster ${Math.floor(astralSeg.indexInSegment / 6) + 1} of 6, tap ${navStep + 1} of ${ASTRAL_TOTAL_TAPS}`
    : astralSeg.id === "approach" ? `Approach star ${navStep + 1} of ${ASTRAL_TOTAL_TAPS}, drawing nearer the destination`
    : astralSeg.id === "branch" ? `Pulsing ${fork ?? ""} route star ${navStep + 1} of ${ASTRAL_TOTAL_TAPS}`
    : `Merge star ${navStep + 1} of ${ASTRAL_TOTAL_TAPS}, the tiny planet resolving`;
  const heartLabel =
    stage === "trace" ? "Trace the incision line on the heart"
    : stage === "position" ? `Tap the heart to position the forceps, ${forcepsPosition} of 2`
    : stage === "longpress" ? "Long-press the positioned forceps to open the heart"
    : stage === "tapHeart" ? "Tap the heart, avoiding the black interior"
    : stage === "dot" ? "Tap the heart without touching the black interior"
    : "Tap the anatomical heart";

  return (
    <div
      data-tap-combo={
        phase === "approach" || phase === "ily" || phase === "surgery" || phase === "astral"
          ? "gameplay"
          : "exclude"
      }
      className="fixed inset-0 z-[60] overflow-hidden bg-[#050203]"
      onPointerDown={(e) => {
        if (st.current.phase === "surgery") trackToolPress(e.clientX, e.clientY, true);
      }}
      onPointerUp={(e) => {
        if (st.current.phase === "surgery") trackToolPress(e.clientX, e.clientY, false);
      }}
      onPointerMove={(e) => {
        if (st.current.phase === "surgery" && e.buttons > 0) {
          trackToolPress(e.clientX, e.clientY, true);
        }
        // Hover parallax only: a touch/drag must not pull the
        // approach bullseye toward the tapping finger before scoring.
        if (e.pointerType === "mouse" && e.buttons === 0) {
          const rect = e.currentTarget.getBoundingClientRect();
          st.current.pointerX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
          st.current.pointerY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
        }
      }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      {(phase === "ily" || phase === "explode") && (
        <canvas
          ref={shaderCanvasRef}
          className={`pointer-events-none absolute inset-0 z-20 h-full w-full ${phase === "explode" && shaderMode === "webgl" ? "" : "opacity-0"}`}
          aria-hidden="true"
          data-renderer={shaderMode === "webgl" ? "webgl-fragment-shader" : "canvas-fallback"}
        />
      )}

      {phase === "approach" && (
        <button
          type="button"
          aria-label={step === 0 ? "Tap the red dot"
            : bouncyDotPhase(step, requiredSteps).roaming
              ? ballHoopSnapshot.phase === "gone"
                ? `Tap the dot; the ball returns in ${ballGoneTapsLeft ?? BALL_GONE_TAPS} taps`
                : ballHoopSnapshot.phase === "hoops"
                  ? "Tap the dot, or hold and throw the ball through both hoops"
                  : `Tap the dot; tap the ball ${BALL_HOOP_TAPS_TO_APPEAR - ballHoopSnapshot.taps} more times to reveal the hoops`
              : "Tap the heart to come closer"}
          data-tap-combo="exclude"
          data-approach-target="75"
          data-approach-progress={step.toFixed(2)}
          data-approach-required={requiredSteps}
          data-approach-last-award={approachTelemetry.lastAward ?? ""}
          data-approach-last-base-award={approachTelemetry.lastBaseAward ?? ""}
          data-approach-last-bonus-percent={approachTelemetry.lastBonus?.totalPercent ?? ""}
          data-approach-last-bonus-breakdown={approachTelemetry.lastBonus
            ? `bounce${approachTelemetry.lastBonus.bouncePercent}/bar${approachTelemetry.lastBonus.barPercent}/frozen${approachTelemetry.lastBonus.frozenPercent}/charge${approachTelemetry.lastBonus.chargePercent}/sign${approachTelemetry.lastBonus.signPercent}`
            : ""}
          data-approach-streak-taps={approachTelemetry.lastStreakTaps ?? ""}
          data-approach-milestone={approachTelemetry.lastBonus?.milestoneMultiplier ?? ""}
          data-approach-consecutive-hits={approachTelemetry.lastBonus?.consecutiveBounceHits ?? ""}
          data-approach-last-distance-px={approachTelemetry.lastDistancePx?.toFixed(2) ?? ""}
          data-approach-physical-taps={approachTelemetry.physicalTaps}
          data-hoop-scores={hoopScores}
          data-hoop-state={ballHoopSnapshot.phase}
          data-hoop-taps={ballHoopSnapshot.taps}
          data-ball-orbit-degrees={ballHoopSnapshot.taps * 36}
          data-ball-orbit-dots={Math.min(10, ballHoopSnapshot.taps + 1)}
          data-lens={upgradeTiers.lens >= 1 ? "on" : "off"}
          data-hoop-cycle={ballHoopSnapshot.cycle}
          data-hoop-scale={ballHoopScale(ballHoopSnapshot.cycle).toFixed(3)}
          data-hoops-remaining={ballHoopSnapshot.scoredAt
            .filter((at) => at === null).length}
          data-ball-gone-taps={ballGoneTapsLeft ?? ""}
          data-bouncy-dot={ballHeld ? "held"
            : ballHoopSnapshot.phase === "gone" &&
                bouncyDotPhase(step, requiredSteps).roaming
              ? "gone"
              : bouncyDotPhase(step, requiredSteps).roaming
                ? "roaming"
                : bouncyDotPhase(step, requiredSteps).returning
                  ? "returning" : ""}
          onPointerDown={approachPointerDown}
          onPointerMove={approachPointerMove}
          onPointerUp={(e) => approachPointerUp(e)}
          onPointerCancel={(e) => approachPointerUp(e, true)}
          onClick={approachClick}
          style={{ touchAction: "none" }}
          className="absolute inset-0 z-10 bg-transparent outline-none [-webkit-tap-highlight-color:transparent] [@media(hover:hover)]:focus-visible:ring-1 [@media(hover:hover)]:focus-visible:ring-inset [@media(hover:hover)]:focus-visible:ring-pink-300/40"
        />
      )}
      {/* The streak only shows through the Lens. */}
      {phase === "approach" && upgradeTiers.lens >= 1 &&
        (approachTelemetry.lastBonus?.milestoneMultiplier ?? 1) > 1 && (
        <p
          role="status"
          data-approach-milestone-pill={approachTelemetry.lastBonus!.milestoneMultiplier}
          className="ily-rise pointer-events-none absolute inset-x-0 bottom-[9%] z-20 text-center text-[13px] font-bold tracking-[0.35em] text-[#ffd166]"
          style={{ textShadow: "0 0 14px rgba(255,209,102,0.55)" }}
        >
          streak {approachTelemetry.lastStreakTaps} · ×
          {approachTelemetry.lastBonus!.milestoneMultiplier}
        </p>
      )}
      {phase === "ily" && (
        <button
          type="button"
          aria-label="Tap the heart to continue"
          onClick={tapIly}
          className="absolute left-1/2 top-[56%] z-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-transparent outline-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-1 focus-visible:ring-pink-300/40"
          style={{ width: "min(88vmin, 440px)", height: "min(88vmin, 440px)" }}
        />
      )}
      {phase === "astral" && (
        <>
          {/* Star-map access from a visible glowing star, always. */}
          <button
            type="button"
            data-tap-combo="exclude"
            aria-label="Look through the glowing star — open the astral star map"
            onClick={() => setMapOpen(true)}
            className="absolute left-3 top-safe z-30 mt-[3.25rem] flex h-12 w-12 items-center justify-center rounded-full text-2xl text-pink-200 outline-none focus-visible:ring-2 focus-visible:ring-pink-300/70"
            style={{ textShadow: "0 0 14px rgba(255,46,136,0.95)" }}
          >
            <span aria-hidden="true" className="ily-beat block">✦</span>
          </button>
          {revisit ? (
            <>
              <button type="button" aria-label={`${astralTargetLabel}. Tap near the ${astralSpecial.title}; closer taps earn more.`}
                data-tap-combo="exclude"
                data-astral-step={navStep} data-astral-revisit={revisit.taps}
                data-astral-progress={revisit.progress.toFixed(2)}
                data-astral-special-star={astralSpecial.id}
                data-astral-sign-stacks={astralSignsLit.length}
                onClick={tapAstralTapper}
                className="absolute inset-0 z-10 bg-transparent outline-none [-webkit-tap-highlight-color:transparent] [@media(hover:hover)]:focus-visible:ring-1 [@media(hover:hover)]:focus-visible:ring-inset [@media(hover:hover)]:focus-visible:ring-pink-300/40"
              />
              <p role="status" className="pointer-events-none absolute inset-x-0 bottom-[10%] z-10 text-center text-xs font-semibold tracking-[0.3em] text-pink-100/70">
                {FORK_INFO[revisit.branch].title} · revisit {revisit.progress.toFixed(1)}/{ASTRAL_BRANCH_TAPS} · signs +{astralSignsLit.length}%
              </p>
            </>
          ) : navStep === ASTRAL_FORK_STEP ? (
            <>
              {(["rose", "pearl"] as AstralFork[]).map((choice) => (
                <button key={choice} type="button" data-tap-combo="exclude"
                  aria-label={choice === "rose"
                    ? "Choose the rose route — petals, remembering (tap 85 of 160)"
                    : "Choose the pearl route — quiet, held gently (tap 85 of 160)"}
                  data-astral-fork={choice}
                  onClick={() => tapFork(choice)}
                  className="absolute z-20 flex h-36 w-36 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-1 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-pink-200"
                  style={{
                    left: `${FORK_POSITIONS[choice].x * 100}%`,
                    top: `${FORK_POSITIONS[choice].y * 100}%`,
                  }}
                >
                  <span aria-hidden="true" className="rounded-full bg-black/55 px-3 py-0.5 text-sm font-semibold tracking-[0.22em] text-pink-50"
                    style={{ textShadow: "0 0 16px rgba(255,46,136,0.9)" }}>
                    {choice}
                  </span>
                  <span aria-hidden="true" className="rounded-full bg-black/45 px-3 py-0.5 text-center text-[11px] tracking-[0.14em] text-pink-100/90">
                    {FORK_INFO[choice].whisper}
                  </span>
                </button>
              ))}
              <p role="status" className="pointer-events-none absolute inset-x-0 bottom-[10%] z-10 text-center text-xs font-semibold tracking-[0.3em] text-pink-100/70">
                two ways home · {navStep}/{ASTRAL_TOTAL_TAPS}
              </p>
            </>
          ) : !navDone ? (
            <>
              <button type="button" aria-label={`${astralTargetLabel}. Tap near the ${astralSpecial.title}; closer taps earn more. ${astralSignsLit.length} star signs lit, plus ${astralSignsLit.length} percent.`}
                data-tap-combo="exclude"
                data-astral-step={navStep} data-astral-segment={astralSeg.id}
                data-astral-progress={navProgress.toFixed(2)}
                data-astral-special-star={astralSpecial.id}
                data-astral-sign-stacks={astralSignsLit.length}
                onClick={tapAstralTapper}
                className="absolute inset-0 z-10 bg-transparent outline-none [-webkit-tap-highlight-color:transparent] [@media(hover:hover)]:focus-visible:ring-1 [@media(hover:hover)]:focus-visible:ring-inset [@media(hover:hover)]:focus-visible:ring-pink-300/40"
              />
              <p role="status" className="pointer-events-none absolute inset-x-0 bottom-[10%] z-10 text-center text-xs font-semibold tracking-[0.3em] text-pink-100/70">
                {astralSeg.label.toLowerCase()} · {astralSpecial.title} · {navProgress.toFixed(1)}/{ASTRAL_TOTAL_TAPS}
                {astralSignsLit.length > 0 && (
                  <> · <span aria-hidden="true">{astralSignsLit.map((sign) => sign.glyph).join(" ")}</span> +{astralSignsLit.length}%</>
                )}
              </p>
            </>
          ) : (
            <button
              type="button" data-tap-combo="exclude"
              aria-label="Tap the little house to go inside"
              data-astral-step={navStep}
              onClick={tapAstral}
              className="absolute left-1/2 top-[47%] z-20 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-pink-300/70"
            />
          )}
        </>
      )}
      {(phase === "surgery" || phase === "dying") && (
        <>
          <button
            type="button"
            aria-label={heartLabel}
            onPointerDown={heartPointerDown}
            onPointerMove={heartPointerMove}
            onPointerUp={heartPointerUp}
            onPointerCancel={() => {
              clearLongPress();
              heartPointer.current = null;
            }}
            onClick={(e) => {
              if (e.detail === 0) keyboardHeartAction();
            }}
            className="absolute left-[38%] top-[51%] z-10 h-[52%] max-h-[460px] w-[58%] max-w-[360px] -translate-x-1/2 -translate-y-1/2 touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-pink-300/70 sm:left-[42%]"
          />
          {(stage === "tweezers" || stage === "tapHeart" || stage === "dot") && (
            <button
              type="button"
              aria-label="Tap the tiny white dot inside the heart"
              onClick={handleDotTap}
              className="absolute left-[38%] top-[51%] z-20 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/80 sm:left-[42%]"
            />
          )}
          {TOOLS.map((tool, i) => (
            <button
              key={tool.id}
              type="button"
              aria-label={tool.label}
              onPointerDown={() => toolPointerDown(tool.id)}
              onPointerUp={clearLongPress}
              onPointerCancel={clearLongPress}
              onClick={() => selectTool(tool.id)}
              className="absolute right-0 z-10 w-[27%] max-w-72 outline-none [@media(hover:hover)]:focus-visible:ring-2 [@media(hover:hover)]:focus-visible:ring-inset [@media(hover:hover)]:focus-visible:ring-pink-300/70"
              style={{ top: `calc(15% + ${i * 14}%)`, height: "14%" }}
            />
          ))}
          {shownBloodHints > 0 && (
            <BloodHints
              count={shownBloodHints}
              seed={bloodSeed.current + deaths * 101}
              overrides={devParams.hints}
            />
          )}
        </>
      )}

      {/* minimal sound toggle; solid white / formal text stay empty */}
      {phase !== "white" && phase !== "really" && (
      <button
        type="button"
        data-tap-combo="exclude"
        aria-label={soundOn ? "Mute the heartbeat" : "Unmute the heartbeat"}
        aria-pressed={soundOn}
        onClick={() => { ensureAudio(); onToggleSound(); }}
        className="absolute right-3 top-safe z-30 mt-2 flex h-14 w-14 items-center justify-center rounded-full border border-pink-300/30 bg-black/50 text-2xl text-pink-100 shadow-[0_0_16px_rgba(255,46,136,0.25)] backdrop-blur transition active:scale-90 focus-visible:ring-2 focus-visible:ring-pink-300/80"
      >
        <span aria-hidden="true">{soundOn ? "♪" : "∅"}</span>
      </button>
      )}

      {/* tiny dot: skip / leave, concealed while only the flat circle exists */}
      {phase !== "explode" && phase !== "white" && phase !== "really" && phase !== "surgeryFade" &&
        (phase !== "approach" || step >= Math.round(requiredSteps * 0.16)) && (
      <button
        type="button"
        data-tap-combo="exclude"
        aria-label="Skip the approach"
        onClick={onSkip}
        className="absolute bottom-safe-offset-2 right-2 z-30 flex h-11 w-11 items-center justify-center rounded-full"
      >
        <span aria-hidden="true" className="block h-2 w-2 rounded-full bg-pink-200/50" />
      </button>
      )}

      {narrationCues.length > 0 && phase !== "really" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 z-20 flex justify-center px-16"
          style={{ top: "max(3.5rem, 9dvh)" }}
        >
          <div className="relative h-9 w-full max-w-2xl">
            {narrationCues.map((cue) => (
              <p
                key={cue.key}
                data-opening-narration={cue.out ? "out" : "in"}
                data-story-cue={cue.cueId ?? ""}
                className={`ily-narration ${cue.long ? "ily-narration-long" : ""} ${cue.out ? "ily-narration-out" : ""} absolute inset-0 flex items-center justify-center text-center font-medium tracking-[0.06em] ${phase === "white" ? "text-[#3b1454]" : "text-pink-50/90"}`}
                style={{
                  fontSize: "clamp(17px, 2.2vw, 24px)",
                  textShadow: phase === "white" ? "none"
                    : "0 0 18px rgba(255,46,136,0.45), 0 1px 12px rgba(0,0,0,0.9)",
                }}
              >
                {cue.text}
              </p>
            ))}
          </div>
        </div>
      )}
      {hint && narrationCues.length === 0 && phase !== "white" && phase !== "really" && (
        <p
          role="status"
          className="ily-rise pointer-events-none absolute inset-x-0 bottom-[16%] z-20 text-center text-[13px] font-medium tracking-[0.35em] text-pink-100/60"
        >
          {hint}
        </p>
      )}
      <span className="sr-only" role="status">
        {phase === "approach"
          ? `Approaching the heart, progress ${step.toFixed(1)} of ${requiredSteps}. ${deaths > 0 ? `Deaths: ${deaths}.` : ""} ${narrationCues[narrationCues.length - 1]?.text ?? ""}`
          : phase === "surgery" || phase === "dying"
            ? phase === "dying"
              ? "Flatline. The approach will restart, shorter than before."
              : `Surgery stage: ${stage}. Forceps position ${forcepsPosition} of 2. Blood hints shown: ${shownBloodHints}.`
            : phase === "astral"
              ? revisit
                ? `Revisiting ${FORK_INFO[revisit.branch].title} from the star map. ${revisit.taps} of ${ASTRAL_BRANCH_TAPS} stars. The house waits when you return.`
                : navStep === ASTRAL_FORK_STEP
                  ? `The first fork, tap 85 of ${ASTRAL_TOTAL_TAPS}. Choose the rose route, petals remembering, or the pearl route, quiet held gently. Both merge at the tiny planet house.`
                  : !navDone
                    ? `Astral journey, ${astralSeg.label}. Follow the pulsing star. ${navStep} of ${ASTRAL_TOTAL_TAPS} taps. Attempts: ${navAttempts}.${fork ? ` Route: ${FORK_INFO[fork].title}.` : ""}`
                    : "Journey complete. The tiny planet and little house are revealed. Tap the house to go inside, or open the star map to revisit the other route."
              : phase === "explode"
                ? shaderMode === "webgl"
                  ? "Rainbow explosion, WebGL fragment shader."
                  : "Rainbow explosion, canvas fallback."
              : phase === "ily" ? "I L Y"
              : phase === "really" ? "I really do"
              : phase === "surgeryFade" ? "The surgery scene fades in through faint noise."
              : "I L Y"}
      </span>

      {mapOpen && phase === "astral" && (
        <StarMap
          nodes={firstEncounterNodes}
          connections={firstEncounterConnections}
          firstEncounter
          zIndex={70}
          onClose={() => setMapOpen(false)}
          onTravel={(node) => {
            setMapOpen(false);
            if (node.id === "fork-rose" || node.id === "fork-pearl") {
              if (navStep >= ASTRAL_HOUSE_STEP) {
                startRevisit(node.id === "fork-rose" ? "rose" : "pearl");
              } else setHint("the fork is still ahead");
            } else if (navDone) tapAstral();
            else setHint("follow the heartbeat first");
          }}
        />
      )}
    </div>
  );
}

/* ================= the room ================= */

type Sparkle = {
  x: number; y: number; vx: number; vy: number;
  age: number; life: number; hue: number; size: number;
  phase: number; wander?: number;
  align: number; rise: number; driftX: number;
  shape: ShimmerShape;
  rotX: number; rotY: number; rotZ: number;
  spinX: number; spinY: number; spinZ: number;
  flutterAmp: number; flutterFreq: number;
  alphaScale: number;
};

type Ripple = {
  x: number; y: number; cx: number; cy: number;
  at: number; lastTapAt: number; releasedAt: number | null;
  holdWindowMs: number; frozenCount: number;
  charge: number; taps: number; speedPxPerSec: number;
  startRadius: number; maxRadius: number; alpha: number;
  hue: number;
  paths: RippleRayPath[];
  /** One-shot sound flags: release whoosh / target collide. */
  soundedRelease?: boolean;
  soundedCollide?: boolean;
};

/**
 * Tap ripples originate at the tap location and travel at most
 * ¼ phone height of path — a tap farther than that from the
 * target never reaches it. The wavefront is one solid line that
 * actually bounces off the invisible award rings: solid ring
 * reflects it back, only the gaps let it through (every
 * 2.5% gap every 7.5% of circumference (13 gaps tiled),
 * adjacent rings offset by half a cycle). The rings are never made visible — no shimmer, no
 * glint, no arc drawn on them; the fold in the ripple is the
 * only evidence they are there. The line breaks only where
 * neighbouring rays have genuinely separated (one through a
 * hole, one reflected) rather than stretching a spoke across
 * the discontinuity.
 *
 * Faster again (100px/s), faint and thin, crowd-coloured:
 * the style is recomputed every frame from how many ripples
 * are on screen, so a lone ripple is virtually transparent
 * greyscale and every ripple gains colour and opacity as
 * more join it (full at RIPPLE_CROWD_FULL_COUNT), draining
 * back toward grey as they expire.
 *
 * Streak merge: taps within the hold window of the previous
 * tap combine into the same ripple, which stays at minimum
 * radius while the streak is alive and charges with every
 * merged tap — thicker, more coloured, brighter, and only
 * slightly faster when it releases (rippleStreakStyle, speed
 * ×1.5 at most). The ripple is NOT visually linked to the
 * border combo bar: no tether, and it keeps its own colour.
 * The bar's height sets the hold window instead (a higher
 * bar lets it build more), and the time before release is a
 * bright shimmer dropping down the bar from its highest
 * filled point to the bottom centre twice per hold, an
 * iridescent sheen running through it (TapCombo
 * beginRippleHold).
 *
 * Frozen satellites: from 20 taps merged into the streak the
 * ripple spawns a second ripple frozen around itself,
 * collecting another every further 20 up to 5 — a fresh
 * ripple always starts with none. They sit at fixed path offsets
 * (RIPPLE_FROZEN_OFFSET_PX apart) around the main ripple
 * while it builds and travel locked at those offsets when it
 * releases, fainter and thinner further out, bouncing off
 * the invisible rings along the same traced paths.
 */
function drawRipples(
  ctx: CanvasRenderingContext2D, ripples: Ripple[], now: number,
  W: number, H: number, reduced: boolean,
  onSound?: (kind: "release" | "collide", charge01: number) => void,
) {
  void W; void H; void reduced;
  // Release streaks whose hold window has lapsed (the bar
  // shimmer has reached the bottom centre), prune ripples
  // that have travelled their full path, then count what is
  // actually on screen for the crowd style — frozen
  // satellites are ripples on screen too, so they count.
  let liveCount = 0;
  for (let i = ripples.length - 1; i >= 0; i--) {
    const ripple = ripples[i]!;
    const windowSec = ripple.holdWindowMs / 1000;
    if (ripple.releasedAt === null && now - ripple.lastTapAt > windowSec) {
      ripple.releasedAt = ripple.lastTapAt + windowSec;
      if (!ripple.soundedRelease) {
        ripple.soundedRelease = true;
        onSound?.("release", clamp01(ripple.charge / 18));
      }
    }
    const travel = rippleTravelPx(ripple, now);
    // Colliding with the target: the released wavefront
    // reaching the target centre it was aimed around. A
    // ripple born on the centre never travels to it, and one
    // whose path ends short never arrives — neither sounds.
    if (ripple.releasedAt !== null && !ripple.soundedCollide) {
      const distToCentre = Math.hypot(ripple.x - ripple.cx, ripple.y - ripple.cy);
      if (distToCentre > ripple.startRadius + 4 && travel >= distToCentre) {
        ripple.soundedCollide = true;
        onSound?.("collide", clamp01(ripple.charge / 18));
      }
    }
    if (ripple.releasedAt !== null && travel >= ripple.maxRadius) {
      ripples.splice(i, 1);
    } else {
      liveCount += 1 + ripple.frozenCount;
    }
  }
  const crowdStyle = rippleCrowdStyle(liveCount);
  // Frame-rate guard: full ray resolution while the crowd is
  // small, strided sampling when the screen fills with
  // creeping ripples (rippleRayStride). Points land in a
  // reusable buffer — no per-frame allocation — and the glow
  // is a wide faint under-stroke of the same Path2D instead
  // of shadowBlur, which is the single most expensive canvas
  // operation on moto-class GPUs.
  const stride = rippleRayStride(liveCount);
  const gapBreakPx = 10 * stride;
  for (let i = ripples.length - 1; i >= 0; i--) {
    const ripple = ripples[i]!;
    const age = now - ripple.at;
    if (age < 0) continue;
    const travel = rippleTravelPx(ripple, now);
    const span = Math.max(1, ripple.maxRadius - ripple.startRadius);
    const streak = rippleStreakStyle(ripple.charge);
    // Fade in over ~0.4s of wall time, a fifth of the
    // 100px/s ripple's ~2.1s life.
    // Held at minimum radius u stays 0, so a charging ripple
    // does not fade while the streak is alive.
    const fadeIn = Math.min(1, age / 0.4);
    // Charge lifts the alpha scale off the lone-ripple floor
    // and multiplies brightness, so a streak reads even alone.
    const alphaScale = Math.max(
      crowdStyle.alphaScale, 0.1 + 0.9 * streak.level,
    );
    const saturation = Math.round(Math.max(
      crowdStyle.saturationPercent, streak.saturationFloorPercent,
    ));
    const lightness = Math.round(Math.min(
      88, crowdStyle.lightnessPercent + streak.lightnessBoostPercent,
    ));
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash([]);
    // Outermost frozen satellite first, main ripple last (on
    // top). Satellites are frozen at fixed path offsets around
    // the main ripple: while held they ring it at minimum
    // radius + offset; on release they travel locked ahead of
    // it, fading by their own progress along the path.
    for (let k = ripple.frozenCount; k >= 0; k--) {
      const satTravel = Math.min(
        ripple.maxRadius, travel + k * RIPPLE_FROZEN_OFFSET_PX,
      );
      const u = Math.min(1, Math.max(0, (satTravel - ripple.startRadius) / span));
      const alpha = Math.min(0.95,
        ripple.alpha * alphaScale * streak.alphaMultiplier *
        fadeIn * Math.pow(1 - u, 1.35) *
        (k === 0 ? 1 : Math.max(0.22, 0.62 - k * 0.09)));
      if (alpha <= 0.004) continue;
      const pointCount = sampleRippleWavefrontInto(
        ripple.paths, satTravel, ripplePointBuffer, stride,
      );
      if (pointCount < 2) continue;
      // Solid line: never dashed or dimmed into segments. The
      // only breaks are real wavefront discontinuities at holes.
      const path = new Path2D();
      for (let j = 0; j < pointCount; j++) {
        const x = ripplePointBuffer[j * 2]!;
        const y = ripplePointBuffer[j * 2 + 1]!;
        const prevIndex = (j + pointCount - 1) % pointCount;
        const gap = Math.hypot(
          x - ripplePointBuffer[prevIndex * 2]!,
          y - ripplePointBuffer[prevIndex * 2 + 1]!,
        );
        if (j === 0 || gap > gapBreakPx) {
          path.moveTo(x, y);
        } else {
          path.lineTo(x, y);
        }
      }
      // Close the loop if the seam is continuous.
      const firstX = ripplePointBuffer[0]!;
      const firstY = ripplePointBuffer[1]!;
      const lastX = ripplePointBuffer[(pointCount - 1) * 2]!;
      const lastY = ripplePointBuffer[(pointCount - 1) * 2 + 1]!;
      if (Math.hypot(firstX - lastX, firstY - lastY) <= gapBreakPx) {
        path.lineTo(firstX, firstY);
      }
      const lineWidth =
        lerp(RIPPLE_LINE_WIDTH_START_PX, RIPPLE_LINE_WIDTH_END_PX, u) *
        streak.thicknessMultiplier * (k === 0 ? 1 : Math.max(0.45, 0.85 - k * 0.1));
      // Glow under-stroke (was shadowBlur): same halo, a
      // fraction of the cost, stroked from the same path.
      const glow = (5 * (1 - u) * (0.3 + 0.7 * crowdStyle.crowd) +
        14 * streak.level) * (k === 0 ? 1 : 0.55);
      if (glow > 1.5) {
        ctx.strokeStyle =
          `hsla(${ripple.hue}, ${saturation}%, ${lightness - 9}%, ${alpha * 0.26})`;
        ctx.lineWidth = lineWidth + glow * 1.5;
        ctx.stroke(path);
      }
      ctx.strokeStyle =
        `hsla(${ripple.hue}, ${saturation}%, ${lightness}%, ${alpha})`;
      ctx.lineWidth = lineWidth;
      ctx.stroke(path);
    }
    ctx.restore();
  }
}

/** Reusable wavefront point buffer: [x, y] per ray, no alloc. */
const ripplePointBuffer = new Float32Array(RIPPLE_RAY_COUNT * 2);

/** Path travelled: minimum radius while the streak is held,
 *  then expanding from there at the charged speed. */
function rippleTravelPx(ripple: Ripple, now: number): number {
  if (ripple.releasedAt === null) return ripple.startRadius;
  return Math.min(
    ripple.maxRadius,
    ripple.startRadius +
      ripple.speedPxPerSec * Math.max(0, now - ripple.releasedAt),
  );
}

/**
 * Shimmers: crumpled faceted leaves / scrunched paper scraps,
 * rainbow-coloured across their faces, tumbling in 3D. Each
 * face is shaded by its rotated normal
 * (shimmerLightFromRotatedNormal): faces brighten as they
 * turn toward the light, flash with a specular sparkle as
 * they catch it, and darken as they turn away; the back side
 * of a face shows in a shifted hue, like the underside of a
 * leaf. Small and faint. They ride a shared current
 * (shimmerFlowInto — coherent sway/bob, sideways current and
 * gentle updraft, so neighbours stream together and the
 * field bends as a whole) while trending to floating
 * directly upwards and drifting sideways, spreading out
 * until they basically cover the full width by the very top
 * of the screen, which they reach still visible before
 * fading across the top edge. Tap bursts stream out over
 * ~0.05s as a ribbon. Translational speed is 4× the original
 * (SHIMMER_SPEED_MULTIPLIER): same paths, quarter the time. Sustain tiers scale size, brightness
 * and tumble speed (spinRadPerSec relative to its 0.6 base).
 * Allocation-free: one rotation matrix per shimmer, scratch
 * buffers, no shadowBlur — hundreds on screen at display
 * rate.
 */
function drawSparkles(
  ctx: CanvasRenderingContext2D, particles: Sparkle[], dt: number, t: number,
  opts: {
    brightness?: number; sizeScale?: number; spinRadPerSec?: number;
    viewportHeight?: number; viewportWidth?: number;
  } = {},
) {
  const brightness = opts.brightness ?? 1;
  const sizeScale = opts.sizeScale ?? 1;
  const tumbleScale = (opts.spinRadPerSec ?? 0.6) / 0.6;
  const viewW = opts.viewportWidth ?? Infinity;
  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i]!;
    particle.age += dt;
    // Streamed tap ejection: held at negative age until its
    // turn in the ribbon, then it joins the flow.
    if (particle.age < 0) continue;
    if (particle.age >= particle.life || particle.y < -26) {
      particles.splice(i, 1);
      continue;
    }
    // The shared current (shimmerFlowInto): neighbours ride
    // the same field, so the whole shimmer field streams and
    // bends together instead of each scrap fluttering alone.
    const wander = particle.wander ?? 1;
    shimmerFlowInto(
      particle.x, particle.y, t, wander, particle.phase, flowScratch,
    );
    // Trend to floating directly upwards on the current:
    // vertical velocity eases to the rise speed plus the
    // flow's gentle updraft, horizontal velocity eases to
    // the sideways drift (sized to land it on its full-width
    // target at the very top) plus the oscillating current,
    // at the particle's align rate (fast passive, slow tap
    // ejection, so the wide tap fan spreads further first).
    const alignFactor = 1 - Math.exp(-particle.align * dt);
    particle.vx += (particle.driftX + flowScratch[2]! - particle.vx) * alignFactor;
    particle.vy += (-particle.rise + flowScratch[3]! - particle.vy) * alignFactor;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    // 3D tumble: independent per-axis angular velocities,
    // eased by the current's gust so scraps turn faster as a
    // band of flow catches them.
    const gustScale = tumbleScale * (0.82 + 0.4 * (0.5 + 0.5 * flowScratch[4]!));
    particle.rotX += particle.spinX * gustScale * dt;
    particle.rotY += particle.spinY * gustScale * dt;
    particle.rotZ += particle.spinZ * gustScale * dt;
    // Envelope: quick fade-in, held for the whole climb, and
    // only fading right at the end of life / as it crosses the
    // very top edge (full strength until y=10, gone by y=-8),
    // so shimmers visibly reach the top instead of dissolving
    // below it.
    // Envelope quartered with the 4× speed, or fade-in/out
    // would eat most of the shorter climb.
    const fadeIn = Math.min(1, particle.age / 0.11);
    const fadeOut = Math.min(1, Math.max(0, particle.life - particle.age) / 0.13);
    const topFade = Math.min(1, Math.max(0, (particle.y + 8) / 18));
    const envelope = fadeIn * fadeOut * topFade;
    if (envelope <= 0.01) continue;
    // Draw position rides the flow offset; physics position
    // (and its spread landing) is untouched by the sway.
    const drawX = particle.x + flowScratch[0]!;
    const drawY = particle.y + flowScratch[1]!;
    if (drawX < -32 || drawX > viewW + 32 || drawY < -32) continue;
    const size = particle.size * sizeScale;
    // One rotation matrix per shimmer (6 trig calls), applied
    // to every facet point and normal into scratch buffers —
    // no per-point trig, no allocation, painter-sorted
    // far-to-near by an insertion sort over ≤9 facets.
    shimmerRotationMatrix(particle.rotX, particle.rotY, particle.rotZ, matrixScratch);
    const m0 = matrixScratch[0]!, m1 = matrixScratch[1]!, m2 = matrixScratch[2]!;
    const m3 = matrixScratch[3]!, m4 = matrixScratch[4]!, m5 = matrixScratch[5]!;
    const m6 = matrixScratch[6]!, m7 = matrixScratch[7]!, m8 = matrixScratch[8]!;
    const facets = particle.shape.facets;
    const facetCount = facets.length;
    for (let f = 0; f < facetCount; f++) {
      const facet = facets[f]!;
      let depthSum = 0;
      for (let p = 0; p < 3; p++) {
        const point = facet.points[p]!;
        const px = point[0], py = point[1], pz = point[2];
        const base = (f * 3 + p) * 3;
        facetPointScratch[base] = m0 * px + m1 * py + m2 * pz;
        facetPointScratch[base + 1] = m3 * px + m4 * py + m5 * pz;
        const rz = m6 * px + m7 * py + m8 * pz;
        facetPointScratch[base + 2] = rz;
        depthSum += rz;
      }
      facetDepthScratch[f] = depthSum / 3;
      facetOrderScratch[f] = f;
    }
    for (let a = 1; a < facetCount; a++) {
      const order = facetOrderScratch[a]!;
      const depth = facetDepthScratch[order]!;
      let b = a - 1;
      while (b >= 0 && facetDepthScratch[facetOrderScratch[b]!]! > depth) {
        facetOrderScratch[b + 1] = facetOrderScratch[b]!;
        b -= 1;
      }
      facetOrderScratch[b + 1] = order;
    }
    let bestSpecular = 0;
    let bestX = drawX;
    let bestY = drawY;
    let bestHue = particle.hue;
    // Crease strokes only where the scrap is big enough for
    // them to read; at base size they are sub-pixel cost.
    const drawCreases = size >= 2.2;
    for (let o = 0; o < facetCount; o++) {
      const f = facetOrderScratch[o]!;
      const facet = facets[f]!;
      const normal = facet.normal;
      shimmerLightFromRotatedNormal(
        m0 * normal[0] + m1 * normal[1] + m2 * normal[2],
        m3 * normal[0] + m4 * normal[1] + m5 * normal[2],
        m6 * normal[0] + m7 * normal[1] + m8 * normal[2],
        lightScratch,
      );
      const diffuse = lightScratch[0]!;
      const specular = lightScratch[1]!;
      const hue = Math.round(
        particle.hue + facet.hueOffset + (lightScratch[2]! > 0 ? 36 : 0),
      );
      const lightness = Math.round(Math.min(
        88, 14 + diffuse * 40 + specular * 28,
      ));
      const alpha = Math.min(
        0.8,
        envelope * particle.alphaScale * brightness *
          (0.3 + 0.7 * diffuse + specular * 0.5),
      );
      if (alpha <= 0.01) continue;
      const b0 = f * 9;
      const x0 = drawX + facetPointScratch[b0]! * size;
      const y0 = drawY + facetPointScratch[b0 + 1]! * size;
      const x1 = drawX + facetPointScratch[b0 + 3]! * size;
      const y1 = drawY + facetPointScratch[b0 + 4]! * size;
      const x2 = drawX + facetPointScratch[b0 + 6]! * size;
      const y2 = drawY + facetPointScratch[b0 + 7]! * size;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fillStyle =
        `hsla(${hue}, ${Math.round(88 - specular * 34)}%, ${lightness}%, ${alpha})`;
      ctx.fill();
      // Crease line where a lit face meets its neighbours.
      if (drawCreases && diffuse > 0.25) {
        ctx.strokeStyle = `hsla(${hue}, 90%, 86%, ${alpha * 0.32})`;
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }
      if (specular > bestSpecular) {
        bestSpecular = specular;
        bestX = (x0 + x1 + x2) / 3;
        bestY = (y0 + y1 + y2) / 3;
        bestHue = hue;
      }
    }
    // Jointed line (Dayne: rainbow particles as lines with
    // joints, not dots): the scrap's bent skeleton drawn over
    // its facets as rainbow segments with a bright node at
    // each interior joint, tumbling in the same 3D rotation
    // and scaled up so it reads as an articulated line at
    // base size instead of a speck.
    const joints = particle.shape.joints;
    if (joints.length > 1) {
      const lineScale = size * SHIMMER_JOINT_LINE_SCALE;
      const lineAlpha = Math.min(
        0.85, envelope * particle.alphaScale * brightness * 1.15);
      if (lineAlpha > 0.01) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = Math.max(1, size * 0.62);
        let prevX = 0;
        let prevY = 0;
        for (let j = 0; j < joints.length; j++) {
          const point = joints[j]!;
          const jx = drawX +
            (m0 * point[0] + m1 * point[1] + m2 * point[2]) * lineScale;
          const jy = drawY +
            (m3 * point[0] + m4 * point[1] + m5 * point[2]) * lineScale;
          if (j > 0) {
            const segU = (j - 1) / (joints.length - 2);
            const segHue = Math.round(
              particle.hue + (segU - 0.5) * particle.shape.hueSpread);
            ctx.strokeStyle =
              `hsla(${segHue}, 92%, 72%, ${lineAlpha})`;
            ctx.beginPath();
            ctx.moveTo(prevX, prevY);
            ctx.lineTo(jx, jy);
            ctx.stroke();
          }
          // Joint node: interior joints get a pale bead so the
          // articulation reads; ends stay plain line caps.
          if (j > 0 && j < joints.length - 1) {
            ctx.fillStyle =
              `hsla(${Math.round(particle.hue)}, 85%, 90%, ${lineAlpha})`;
            ctx.beginPath();
            ctx.arc(jx, jy, Math.max(0.9, size * 0.5), 0, Math.PI * 2);
            ctx.fill();
          }
          prevX = jx;
          prevY = jy;
        }
      }
    }
    // The sparkle: a brief star flash on whichever face is
    // catching the light hardest right now. As the scrap
    // tumbles, different faces take turns flashing.
    if (bestSpecular > 0.5) {
      const strength = (bestSpecular - 0.5) * 2;
      const arm = size * (0.9 + strength * 1.7);
      const cos = Math.cos(particle.rotZ);
      const sin = Math.sin(particle.rotZ);
      ctx.strokeStyle =
        `hsla(${bestHue}, 70%, 92%, ${Math.min(0.55, strength * envelope * brightness * 0.55)})`;
      ctx.lineWidth = Math.max(0.7, size * 0.22);
      ctx.beginPath();
      ctx.moveTo(bestX - cos * arm, bestY - sin * arm);
      ctx.lineTo(bestX + cos * arm, bestY + sin * arm);
      ctx.moveTo(bestX + sin * arm, bestY - cos * arm);
      ctx.lineTo(bestX - sin * arm, bestY + cos * arm);
      ctx.stroke();
    }
  }
}

/** Scratch buffers for the allocation-free shimmer renderer. */
const flowScratch = new Float64Array(5);
const matrixScratch = new Float64Array(9);
const lightScratch = new Float64Array(3);
/** 9 facets × 3 points × xyz, rotated shape-space. */
const facetPointScratch = new Float64Array(9 * 3 * 3);
const facetDepthScratch = new Float64Array(9);
const facetOrderScratch = new Int32Array(9);

/**
 * Room perspective: a standard cube-shaped room, in the
 * distance. The back wall is a true rectangle (horizontal top
 * and bottom, vertical sides, right angles) smaller than the
 * old 30%/30% framing (24% width / 23.5% height half-extents,
 * so it sits farther away), the near opening is a symmetric
 * rectangle overflowing the frame evenly on both sides, and
 * intermediate depth frames are rectangles between them, so
 * the walls converge as a plain cube room's would. No skew,
 * no lowered orthogonality, no rotation of the room or the
 * camera (Dayne). The heart/target centre is untouched.
 */
export const ROOM_PERSPECTIVE = {
  backHalfWidthFraction: 0.24,
  backHalfHeightFraction: 0.235,
  /** Old orthogonal back-wall half-extent, for Dev comparison. */
  previousBackFraction: 0.3,
} as const;

export type RoomQuad = [number, number][];

export function roomBackCorners(args: {
  cx: number; cy: number; backHW: number; backHH: number; tilt: number;
}): RoomQuad {
  const { cx, cy, backHW, backHH } = args;
  return [
    [cx - backHW, cy - backHH],
    [cx + backHW, cy - backHH],
    [cx + backHW, cy + backHH],
    [cx - backHW, cy + backHH],
  ];
}

export function roomNearCorners(W: number, H: number, _tilt: number): RoomQuad {
  // Symmetric near opening of the cube room, overflowing the
  // frame evenly left/right and top/bottom.
  return [
    [-0.08 * W, -0.04 * H],
    [1.08 * W, -0.04 * H],
    [1.08 * W, 1.04 * H],
    [-0.08 * W, 1.04 * H],
  ];
}

function interpolateQuad(a: RoomQuad, b: RoomQuad, u: number): RoomQuad {
  return a.map(([x, y], i) => {
    const [bx, by] = b[i]!;
    return [lerp(x, bx, u), lerp(y, by, u)] as [number, number];
  });
}


/**
 * The bouncy first dot, drawn over the staged room (whose centre
 * heart is the second dot, a single pixel through the prelude).
 * Minimalist (Dayne): one small flat disc — no gradient, gloss,
 * glow halo, chevrons or heart pop — with a slight squash on
 * bounces, a thin landing shadow, a hint ring only while
 * hinting, and the rainbow ripple still pulsing out when tapped
 * (smaller ones on floor bounces) so a good tap still reads.
 */
function drawBouncyDot(
  ctx: CanvasRenderingContext2D, W: number, H: number,
  now: number, t: number, pulse: number, reduced: boolean,
  dot: BouncyDotState,
  phase: ReturnType<typeof bouncyDotPhase>,
  ripples: { x: number; y: number; at: number; strength: number }[],
  stagedCentre: { x: number; y: number },
  hoops: BallHoop[] = [],
  ballFx: {
    /** Glowing orbit dot around the ball (10% per counted tap). */
    showOrbit: boolean;
    /** 1 = present, 0 = disappeared (vanish fade). */
    ballAlpha: number;
    /** Vanish/return glow strength 0–1. */
    ballGlow01: number;
  } = { showOrbit: false, ballAlpha: 1, ballGlow01: 0 },
) {
  // 3D bounce: project the room-plane position about the
  // centre vanishing point — nearer the viewer the ball
  // pushes down/out and grows, farther it pulls up/in and
  // shrinks; height perspective applies on top.
  const proj = bouncyDotProject(dot, W, H);
  const r = bouncyDotPerspectiveRadius(W, H, phase, dot.y, dot.z) *
    (1 + pulse * 0.02);
  const baseR = bouncyDotRadius(W, H, phase);
  const alpha = 1 - smooth(0.75, 1, phase.merge);
  ctx.save();
  ctx.globalAlpha = alpha;

  // Second dot's revealed pixel: a bright single point at the
  // centre where the first dot was, with a faint halo so it
  // reads before the staged heart grows over it.
  if (phase.secondDotRevealed && phase.merge < 0.5) {
    const halo = ctx.createRadialGradient(
      stagedCentre.x, stagedCentre.y, 0,
      stagedCentre.x, stagedCentre.y, 9);
    halo.addColorStop(0, "rgba(255,120,170,0.3)");
    halo.addColorStop(1, "rgba(255,46,136,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(stagedCentre.x, stagedCentre.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd7e8";
    ctx.beginPath();
    ctx.arc(stagedCentre.x, stagedCentre.y, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rainbow ripples: expanding segmented rings, hue cycling as
  // they grow and sweeping around the circumference.
  for (let i = ripples.length - 1; i >= 0; i--) {
    const ripple = ripples[i]!;
    const age = (now - ripple.at) / 0.95;
    if (age >= 1) {
      ripples.splice(i, 1);
      continue;
    }
    const radius = r * 0.7 + age * (46 + 54 * ripple.strength);
    const segments = 18;
    ctx.lineWidth = 2.2 * (1 - age) + 0.6;
    for (let seg = 0; seg < segments; seg++) {
      const a0 = (seg / segments) * Math.PI * 2;
      const a1 = ((seg + 1) / segments) * Math.PI * 2 + 0.02;
      ctx.strokeStyle =
        `hsla(${rainbowRippleHue(age, seg / segments).toFixed(0)}, 100%, 72%, ` +
        `${(reduced ? 0.4 : 0.8) * ripple.strength * (1 - age)})`;
      ctx.beginPath();
      ctx.arc(ripple.x, ripple.y, radius, a0, a1);
      ctx.stroke();
    }
  }

  // Hoops, back half first so the ball passes *through* the
  // ring: top arc behind the ball, bottom arc in front of it
  // (drawn after the body below) — rotated in front of the
  // room. Both hoops glow rainbow; a scored hoop flares
  // brighter, expands and fades away (glow01 0→1).
  const drawHoopArc = (hoop: BallHoop, front: boolean) => {
    const glow = hoop.glow01 ?? 0;
    if (hoop.scored && glow >= 1) return;
    ctx.save();
    ctx.globalAlpha = alpha * (hoop.scored ? 1 - glow : 1);
    ctx.shadowColor = "rgba(255,46,136,0.95)";
    ctx.shadowBlur = reduced ? 8
      : hoop.scored ? 34 * (1 - glow) + 10
      : 16 + Math.sin(t * 5 + hoop.index * 2) * 6;
    ctx.strokeStyle =
      `hsl(${((t * 110 + hoop.index * 180) % 360).toFixed(0)}, 100%, ${hoop.scored ? 84 : 76}%)`;
    ctx.lineWidth = hoop.scored ? 6 * (1 - glow) + 1.5 : 4.5;
    const grow = hoop.scored ? 1 + glow * 0.4 : 1;
    ctx.beginPath();
    ctx.ellipse(hoop.x, hoop.y, hoop.rx * grow, hoop.ry * grow,
      hoop.rotation,
      front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };
  if (phase.roaming) {
    for (const hoop of hoops) {
      if (!hoop.scored) {
        ctx.save();
        ctx.fillStyle = "rgba(255,46,136,0.07)";
        ctx.beginPath();
        ctx.ellipse(hoop.x, hoop.y, hoop.rx, hoop.ry,
          hoop.rotation, 0, Math.PI * 2);
        ctx.fill();
        if (!reduced && hoop.entrance01 >= 1) {
          const pulse01 = (t * 0.9 + hoop.index * 0.5) % 1;
          ctx.strokeStyle =
            `hsla(${((t * 110 + hoop.index * 180) % 360).toFixed(0)}, 100%, 78%, ${(1 - pulse01) * 0.5})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(hoop.x, hoop.y,
            hoop.rx + pulse01 * 18, hoop.ry + pulse01 * 8,
            hoop.rotation, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
      drawHoopArc(hoop, false);
    }
  }

  if (phase.roaming && ballFx.ballAlpha > 0) {
    // Thin landing shadow on the floor at the ball's depth:
    // it drops/swells as the ball bounces toward the viewer
    // and rises/shrinks as it recedes. A hint ring only while
    // hinting (idle hop / missed tap): where it will land is
    // where to tap.
    const floorY = H * 0.82;
    const height01 = clamp01((floorY - dot.y) / (H * 0.36));
    const shadowRx = baseR * proj.factor * (0.95 - height01 * 0.4);
    ctx.fillStyle = `rgba(0,0,0,${0.35 - height01 * 0.2})`;
    ctx.beginPath();
    ctx.ellipse(proj.shadowX, proj.shadowY + 4, shadowRx,
      shadowRx * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    const hinting = now < dot.hintUntil || reduced;
    if (hinting) {
      const ringPulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * 5.2);
      ctx.strokeStyle = `rgba(255,182,224,${0.3 + ringPulse * 0.45})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(proj.shadowX, proj.shadowY + 4,
        shadowRx * (1.25 + ringPulse * 0.3),
        shadowRx * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Held (caught for a throw): bright dotted aim lines to both
  // remaining hoops, a faint one to the other dot, and a ring
  // around the ball, so the throw reads.
  if (dot.held && phase.roaming) {
    ctx.save();
    ctx.strokeStyle = "rgba(255,182,224,0.22)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 7]);
    ctx.beginPath();
    ctx.moveTo(proj.x, proj.y);
    ctx.lineTo(stagedCentre.x, stagedCentre.y);
    ctx.stroke();
    for (const hoop of hoops) {
      if (hoop.scored) continue;
      ctx.strokeStyle =
        `hsla(${((t * 110 + hoop.index * 180) % 360).toFixed(0)}, 100%, 80%, 0.85)`;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(proj.x, proj.y);
      ctx.lineTo(hoop.x, hoop.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(255,215,232,0.85)";
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, r + 7 + Math.sin(t * 6) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Minimalist body: one flat disc, red at the start and
  // pinking gradually with growth, briefly lighter on a good
  // tap, with a slight squash-and-stretch on bounces/flight.
  const happy = now < dot.happyUntil || dot.held;
  const stretch = reduced ? 0 : clamp01(Math.abs(dot.vy) / 1100) * 0.1;
  const squashX = 1 + dot.squash * 0.14 - stretch * 0.5;
  const squashY = 1 - dot.squash * 0.12 + stretch;
  if (ballFx.ballAlpha > 0) {
    // Vanish/return glow: a rainbow halo flaring as the ball
    // disappears (both hoops done) or pops back after 20s.
    if (ballFx.ballGlow01 > 0) {
      ctx.save();
      ctx.globalAlpha = alpha * ballFx.ballGlow01;
      const haloR = r * (2.6 + ballFx.ballGlow01 * 2.2);
      const halo = ctx.createRadialGradient(
        proj.x, proj.y, 0, proj.x, proj.y, haloR);
      halo.addColorStop(0, "rgba(255,255,255,0.9)");
      halo.addColorStop(0.35,
        `hsla(${((t * 160) % 360).toFixed(0)}, 100%, 76%, 0.65)`);
      halo.addColorStop(1, "rgba(255,46,136,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, haloR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = alpha * ballFx.ballAlpha;
    ctx.translate(proj.x, proj.y);
    const pop = 1 + Math.sin(Math.min(1, ballFx.ballGlow01) * Math.PI) * 0.3;
    ctx.scale(squashX * pop, squashY * pop);
    ctx.fillStyle = bouncyDotColour(phase.growth, happy);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Glowing orbit dot: a faint circle around the ball, a
    // brighter arc for the orbit travelled, and the dot itself
    // stepping 10% of the circle per counted ball tap — one
    // full orbit (10 taps) rotates the hoops in. No text.
    if (ballFx.showOrbit && phase.roaming) {
      ctx.save();
      ctx.globalAlpha = alpha * ballFx.ballAlpha;
      const orbitR = r + Math.max(9, r * 0.55);
      const startAngle = -Math.PI / 2;
      const angle = startAngle + dot.orbitAngle;
      ctx.strokeStyle = "rgba(255,182,224,0.2)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, orbitR, 0, Math.PI * 2);
      ctx.stroke();
      if (dot.orbitAngle > 0.001) {
        ctx.strokeStyle = "rgba(255,111,165,0.75)";
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, orbitR, startAngle,
          startAngle + Math.min(dot.orbitAngle, Math.PI * 2));
        ctx.stroke();
      }
      const pulseGlow = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * 5.2);
      // One more floating dot around the circle per successful
      // tap: each counted tap leaves a dot at the step position
      // the moving dot vacated, gently bobbing in place, so
      // the ring fills dot by dot until ten taps ring the ball.
      for (let i = 0; i < dot.orbitDotCount; i++) {
        const dotAngle = startAngle + i * BALL_ORBIT_STEP_RADIANS;
        const bob = reduced ? 0 : Math.sin(t * 2.2 + i * 1.7) * 1.6;
        const fx = proj.x + Math.cos(dotAngle) * (orbitR + bob);
        const fy = proj.y + Math.sin(dotAngle) * (orbitR + bob);
        ctx.shadowColor = "rgba(255,111,165,0.8)";
        ctx.shadowBlur = 7;
        ctx.fillStyle = "rgba(255,240,247,0.92)";
        ctx.beginPath();
        ctx.arc(fx, fy, Math.max(2, r * 0.13), 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#ff2e88";
        ctx.beginPath();
        ctx.arc(fx, fy, Math.max(1.1, r * 0.07), 0, Math.PI * 2);
        ctx.fill();
      }
      const orbitX = proj.x + Math.cos(angle) * orbitR;
      const orbitY = proj.y + Math.sin(angle) * orbitR;
      ctx.shadowColor = "rgba(255,111,165,0.95)";
      ctx.shadowBlur = 10 + pulseGlow * 8;
      ctx.fillStyle = "#fff0f7";
      ctx.beginPath();
      ctx.arc(orbitX, orbitY,
        Math.max(2.6, r * 0.17) * (1 + pulseGlow * 0.12),
        0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ff2e88";
      ctx.beginPath();
      ctx.arc(orbitX, orbitY, Math.max(1.4, r * 0.09), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  // Hoop front arcs over the ball: it threads the ring.
  if (phase.roaming) {
    for (const hoop of hoops) drawHoopArc(hoop, true);
  }
  ctx.restore();
}

function drawRoom(
  ctx: CanvasRenderingContext2D, W: number, H: number, t: number,
  p: number, pulse: number, pointerX: number, pointerY: number, tilt: number,
  dev: DevParams = DEFAULT_DEV_PARAMS, gaitSteps = p * STEPS, reduced = false,
) {
  // Staging: flat circle -> orb depth -> CLEAR-ORB DWELL (beating,
  // glimmering, room fading in very slowly) -> heart transform ->
  // CLEAR UPRIGHT DWELL -> lay down on circular podium -> close.
  // All thresholds are fractions of the current required tap count, so
  // death restarts compress proportionally.
  const visual = approachVisual(p);
  const ease = visual * visual * (3 - 2 * visual);
  // Walking-gait camera: subtle bob/sway translation only, gone
  // by lay-down/top-down. No roll/rotation of the room.
  const gait = cameraGait(p, gaitSteps, t, reduced || tilt > 0);
  ctx.save();
  const targetCentre = tilt === 0
    ? approachTargetCentre({
        W, H, p, gaitSteps, t, reduced, pointerX, pointerY,
        heartScale: dev.heartScale,
      })
    : null;
  const cx = targetCentre?.cx ?? W / 2 + pointerX * 14 * visual + gait.x;
  const cy = targetCentre?.cy ??
    lerp(H * 0.46, H * 0.56, tilt) + pointerY * 10 * visual + gait.y;
  const roomScale = Math.pow(orbDistanceFactor(p), 0.7);
  // Standard cube room in the distance: smaller back wall,
  // longer walls, all orthogonal.
  const backHW =
    lerp(1, W * ROOM_PERSPECTIVE.backHalfWidthFraction * dev.roomDepth, ease) / roomScale;
  const backHH =
    (lerp(1, H * ROOM_PERSPECTIVE.backHalfHeightFraction * dev.roomDepth, ease) / roomScale) *
    (1 - tilt * 0.72);
  const lineA = smooth(0.16, 0.94, p); // much slower room fade
  const planeA = smooth(0.26, 0.98, p);
  // Podium rises clicks 200–250 under the 42-click upright dwell
  // (209–250); lay-down is clicks 251–270, final approach 271–280.
  const podiumQ = podiumProgress(p);
  const lay = layDownProgress(p) * (1 - tilt);
  const r = targetCentre?.r ?? heartRadius(p, W, H) * dev.heartScale;

  // Near opening overflows the frame symmetrically; back wall
  // is a true rectangle — a standard cube-shaped room.
  const corners = roomNearCorners(W, H, tilt);
  const roomCy = cy - H * 0.07 * lay;
  const back = roomBackCorners({ cx, cy: roomCy, backHW, backHH, tilt });
  const plane = (pts: [number, number][], fill: string) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  if (planeA > 0) {
    plane([corners[3]!, corners[2]!, back[2]!, back[3]!], `rgba(255,92,168,${0.055 * planeA})`);
    plane([corners[0]!, corners[1]!, back[1]!, back[0]!], `rgba(255,255,255,${0.02 * planeA})`);
    plane([corners[0]!, back[0]!, back[3]!, corners[3]!], `rgba(255,255,255,${0.03 * planeA})`);
    plane([corners[1]!, corners[2]!, back[2]!, back[1]!], `rgba(255,255,255,${0.018 * planeA})`);
    plane(back, `rgba(255,143,171,${0.05 * planeA})`);
  }

  if (lineA > 0) {
    ctx.lineWidth = 1;
    const strokeQuad = (quad: RoomQuad, style: string, width = 1) => {
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.beginPath();
      quad.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
      ctx.stroke();
    };
    corners.forEach(([x, y], i) => {
      const [bx, by] = back[i]!;
      ctx.strokeStyle = `rgba(255,214,232,${0.5 * lineA})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(bx, by); ctx.stroke();
    });
    // Intermediate depth frames: perspective-spaced rectangles
    // between the near opening and the distant back wall — the
    // long walls of the cube room.
    for (const depth of [0.34, 0.58, 0.8]) {
      const u = Math.pow(depth, 0.72);
      strokeQuad(
        interpolateQuad(corners, back, u),
        `rgba(255,182,224,${(0.1 + depth * 0.16) * lineA})`,
      );
    }
    // Floor/ceiling ribs converge along the back wall's top and
    // bottom edges, spread wider at the near end.
    const edgePoint = (a: [number, number], b: [number, number], u: number) =>
      [lerp(a[0], b[0], u), lerp(a[1], b[1], u)] as [number, number];
    for (let i = -4; i <= 4; i++) {
      const u = (i + 4) / 8;
      const floorEnd = edgePoint(back[3]!, back[2]!, u);
      const ceilEnd = edgePoint(back[0]!, back[1]!, u);
      ctx.strokeStyle = `rgba(255,182,224,${0.16 * lineA})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + i * W * 0.23, H + 10 + Math.abs(i) * 6);
      ctx.lineTo(floorEnd[0], floorEnd[1]);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${0.08 * lineA})`;
      ctx.beginPath();
      ctx.moveTo(cx + i * W * 0.23, -10 - Math.abs(i) * 6);
      ctx.lineTo(ceilEnd[0], ceilEnd[1]);
      ctx.stroke();
    }
    strokeQuad(back, `rgba(255,143,171,${0.65 * lineA})`, 1.2);
    // Inner back-wall frames: smaller concentric rectangles.
    const centroid: [number, number] = [
      back.reduce((sum, [x]) => sum + x, 0) / 4,
      back.reduce((sum, [, y]) => sum + y, 0) / 4,
    ];
    for (let i = 1; i <= 2; i++) {
      const inset = i * 0.16;
      strokeQuad(
        back.map(([x, y]) => [
          lerp(x, centroid[0], inset),
          lerp(y, centroid[1], inset),
        ] as [number, number]),
        `rgba(255,255,255,${0.1 * lineA})`,
      );
    }
  }
  if (tilt > 0) {
    for (let i = 1; i <= 3; i++) {
      ctx.strokeStyle = `rgba(255,143,171,${0.28 * tilt})`;
      ctx.beginPath();
      const ringRx = backHW * (0.5 + i * 0.34);
      ctx.ellipse(cx, lerp(cy + backHH * 0.4, cy, tilt), ringRx,
        lerp(backHW * (0.16 + i * 0.11), ringRx, tilt), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const dustA = smooth(0.24, 0.95, p);
  if (dustA > 0) {
    for (let i = 0; i < 64; i++) {
      const depth = rand(i, 3);
      const x = ((rand(i, 1) + t * 0.004 * (depth + 0.3)) % 1) * W + pointerX * depth * 26 * visual;
      const y = rand(i, 2) * H + Math.sin(t * 0.5 + i) * 6 + pointerY * depth * 18 * visual;
      ctx.fillStyle = `rgba(255,214,232,${(0.05 + depth * 0.3) * dustA})`;
      ctx.beginPath(); ctx.arc(x, y, 0.8 + depth * 1.6, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Minimal podium rises from the floor; heart settles onto it.
  const heartCy = targetCentre?.rawY ??
    cy + r * 0.05 * podiumQ + r * 0.22 * lay + r * 0.035 * Math.sin(lay * Math.PI);
  if (podiumQ > 0) {
    const floorY = lerp(cy + backHH * 0.82, heartCy + r * 0.98, tilt * 0.55) + H * 0.1 * lay;
    // Top-down (tilt=1) the podium top centres exactly on the heart.
    const topY = lerp(
      lerp(floorY, heartCy + r * lerp(0.88, 0.34, lay) * dev.podiumHeight, podiumQ),
      heartCy, tilt,
    );
    const topW = lerp(r * 0.8, r * lerp(1.5, 2.05, lay), podiumQ);
    const baseW = topW * 1.38;
    ctx.beginPath();
    ctx.moveTo(cx - topW, topY);
    ctx.lineTo(cx + topW, topY);
    ctx.lineTo(cx + baseW, floorY);
    ctx.lineTo(cx - baseW, floorY);
    ctx.closePath();
    ctx.fillStyle = `rgba(24,4,16,${0.82 * podiumQ * (1 - tilt * 0.88)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(255,182,224,${0.42 * podiumQ * (1 - tilt * 0.88)})`;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.lineTo(cx, floorY);
    ctx.strokeStyle = `rgba(255,255,255,${0.1 * podiumQ})`;
    ctx.stroke();
    // Podium top: ellipse only as natural low-angle perspective; from
    // directly above it is a TRUE CIRCLE (ry === rx), heart centred.
    const podiumRx = topW * (1 + tilt * 0.18);
    const podiumRy = lerp(Math.max(2, r * lerp(0.13, 0.045, lay)), podiumRx, tilt);
    ctx.beginPath();
    ctx.ellipse(cx, topY, podiumRx, podiumRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,92,168,${0.1 * podiumQ})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(255,214,232,${0.5 * podiumQ})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    if (tilt > 0.02) {
      ctx.beginPath();
      ctx.ellipse(cx, topY, podiumRx * 0.78, podiumRy * 0.78, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,182,224,${0.3 * podiumQ * tilt})`;
      ctx.stroke();
    }
    // soft contact shadow where heart meets podium
    const shadow = ctx.createRadialGradient(cx, topY, 0, cx, topY, r * 1.25);
    shadow.addColorStop(0, `rgba(0,0,0,${(0.52 + 0.22 * lay) * podiumQ})`);
    shadow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = shadow;
    ctx.beginPath();
    const shadowRx = r * lerp(0.95, 1.28, lay);
    ctx.ellipse(cx, topY, shadowRx,
      lerp(Math.max(3, r * lerp(0.16, 0.22, lay)), shadowRx * 0.8, tilt), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawHeart(ctx, cx, heartCy, p, pulse, W, H, tilt, lay, dev.heartScale);
  if ((dev.showHitboxes || dev.showTargetRings) && tilt === 0) {
    // Owner-only accuracy target rings (toggle: ◎ rings button
    // on the DEV/SYNC sidebar / Dev → State), exact centred
    // circles at the scoring centre, drawn as they physically
    // are for ripple bounce: a 2.5% gap every 7.5% of
    // circumference (13 gaps tiled, ~5.19% solid between),
    // adjacent rings offset by half a cycle,
    // matching ringHoleAt. The outer 75% ring is
    // brighter/thicker so it is actually noticeable; labels and
    // the centre dot stay hitbox-only.
    ctx.save();
    ctx.font = "600 10px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    const ringEntries = APPROACH_TARGET_RINGS.map((ring, index) => ({ ring, index }));
    for (const { ring, index } of [...ringEntries].reverse()) {
      const radius = approachTargetDiameterPx(ring.diameterPercent, W) / 2;
      const isBullseye = index === 0;
      const isOuter = index === APPROACH_TARGET_RINGS.length - 1;
      ctx.beginPath();
      ctx.arc(cx, heartCy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = isBullseye
        ? "rgba(255,255,255,0.9)"
        : isOuter
          ? "rgba(255,92,168,0.95)"
          : "rgba(255,46,136,0.78)";
      ctx.lineWidth = isBullseye ? 1.4 : isOuter ? 1.8 : 1.1;
      const circumferencePx = 2 * Math.PI * radius;
      ctx.setLineDash([
        RING_SOLID_FRACTION * circumferencePx,
        RING_GAP_FRACTION * circumferencePx,
      ]);
      ctx.lineDashOffset = index * (RING_CYCLE_FRACTION / 2) * circumferencePx;
      ctx.stroke();
      if (dev.showHitboxes) {
        ctx.fillStyle = "rgba(255,214,232,0.9)";
        ctx.fillText(
          `${ring.diameterPercent}% · base +${ring.award}`,
          cx + radius * 0.72,
          heartCy - radius * 0.72,
        );
      }
    }
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    if (dev.showHitboxes) {
      ctx.beginPath();
      ctx.arc(cx, heartCy, 2, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawHeart(
  ctx: CanvasRenderingContext2D, cx: number, cy: number,
  p: number, pulse: number, W: number, H: number, _tilt: number, lay = 0,
  heartScale = 1,
) {
  const depth = smooth(0.14, 0.4, p); // flat circle -> shaded orb
  const morph = smooth(0.54, 0.74, p); // clear-orb dwell (0.40-0.54), then transform
  const colourT = Math.pow(p, 1.35);
  const r = heartRadius(p, W, H) * heartScale * (1 + pulse * lerp(0.11, 0.055, p));

  if (depth > 0) {
    const glowR = r * (3 + pulse * 0.7);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowR);
    g.addColorStop(0, mix("#e1061b", "#ff5ca8", colourT, (0.1 + 0.34 * p) * depth));
    g.addColorStop(1, "rgba(255,46,136,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, glowR, 0, Math.PI * 2); ctx.fill();

    // cast shadow fades as the podium contact shadow takes over
    const castA = depth * (1 - smooth(0.7, 0.94, p));
    if (castA > 0.02) {
      ctx.fillStyle = `rgba(0,0,0,${0.34 * castA})`;
      ctx.beginPath();
      ctx.ellipse(cx + r * 0.18, cy + r * 1.22, r * 0.82, Math.max(2, r * 0.18), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (p > 0.88) {
    const ringPhase = ((performance.now() / 1000) % BEAT_PERIOD) / BEAT_PERIOD;
    ctx.strokeStyle = `rgba(255,143,171,${0.35 * (1 - ringPhase) * smooth(0.88, 1, p)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const ringR = r * (1.25 + ringPhase * 1.1);
    ctx.ellipse(cx, cy, ringR, ringR * (1 - 0.62 * lay), 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // The SAME volumetric heart the whole way: an extruded, bevelled solid
  // (back cap + shaded side walls + front cap), never a flat sprite.
  // Laying down is a PITCH backward around the horizontal axis — front face
  // turns up, lobes move away from camera, apex comes toward camera.
  // There is deliberately no roll around the screen/Z axis at any point.
  // Camera tilt (ascend overhead) unwinds the pitch relative to camera, so
  // top-down the same solid reads front-on: lobes far/top, apex near/bottom.
  const pitch = lay * (Math.PI / 2) * 0.92; // 0 upright -> ~83deg flat on its back, top face just readable
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const halfThick = r * lerp(0.55, 0.3, morph) * lerp(0.08, 1, depth);

  // Outline in heart-local coords: x right, y up (lobes +y, apex -y), z out
  // of the front face toward the camera when upright.
  const N = 96;
  const outline: { x: number; y: number }[] = [];
  for (let i = 0; i < N; i++) {
    const th = (i / N) * Math.PI * 2;
    const sTh = Math.sin(th);
    const heartX = (16 * sTh * sTh * sTh) / 17;
    const heartY =
      -(13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th)) / 17 + 0.08;
    outline.push({
      x: lerp(Math.cos(th), heartX, morph) * r,
      y: -lerp(Math.sin(th), heartY, morph) * r * lerp(1, 0.92, morph),
    });
  }
  const centroid = outline.reduce(
    (acc, pt) => ({ x: acc.x + pt.x / N, y: acc.y + pt.y / N }),
    { x: 0, y: 0 },
  );
  const project = (x: number, y: number, z: number): [number, number] => {
    const up = y * cosP + z * sinP;
    const toward = -y * sinP + z * cosP;
    const persp = 1 / (1 - toward / (r * 6 + 80));
    return [cx + x * persp, cy - up * persp];
  };
  // Bevel profile: outline shrinks toward the centroid near the front/back
  // faces, so the rim is rounded. Orb morph shrinks far more (spherical).
  const layerScale = (s: number) =>
    lerp(
      Math.sqrt(Math.max(0.04, 1 - s * s * 0.92)),
      1 - 0.17 * Math.pow(Math.abs(s), 2.2),
      morph,
    );
  const layerPts = (s: number): [number, number][] => {
    const sc = layerScale(s);
    return outline.map((pt) =>
      project(
        centroid.x + (pt.x - centroid.x) * sc,
        centroid.y + (pt.y - centroid.y) * sc,
        s * halfThick,
      ),
    );
  };
  const tracePts = (pts: [number, number][]) => {
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
  };
  const pathOf = (pts: [number, number][]) => {
    ctx.beginPath();
    tracePts(pts);
  };

  if (depth < 0.02) {
    // At first: only a tiny flat red circle in blackness.
    pathOf(layerPts(0));
    ctx.fillStyle = mix("#d90418", "#ff2e55", colourT);
    ctx.fill();
    return;
  }

  const rgbOf = (c1: string, c2: string): [number, number, number] => {
    const a = hexRgb(c1);
    const b = hexRgb(c2);
    return [lerp(a[0], b[0], colourT), lerp(a[1], b[1], colourT), lerp(a[2], b[2], colourT)];
  };
  const shaded = (rgb: [number, number, number], f: number, alpha = 1) =>
    `rgba(${Math.round(Math.min(255, rgb[0] * f))},${Math.round(Math.min(255, rgb[1] * f))},${Math.round(Math.min(255, rgb[2] * f))},${alpha})`;
  const midRgb = rgbOf("#e1061b", "#ff5ca8");
  const lightRgb = rgbOf("#ff4d5e", "#ffc7e0");
  const darkRgb = rgbOf("#65000c", "#a3134e");
  // Directional light: upper-left, slightly toward camera.
  const light: [number, number, number] = [-0.42, 0.62, 0.66];
  const diffuse = (nx: number, ny: number, nz: number) => {
    const nUp = ny * cosP + nz * sinP;
    const nToward = -ny * sinP + nz * cosP;
    return Math.max(0, nx * light[0] + nUp * light[1] + nToward * light[2]);
  };

  const layers = [-1, -0.9, -0.78, -0.62, -0.42, -0.2, 0, 0.2, 0.42, 0.62, 0.78, 0.9, 1];
  const layerPoints = layers.map(layerPts);

  // Back cap (the underside resting on the podium once flat).
  pathOf(layerPoints[0]!);
  ctx.fillStyle = shaded(darkRgb, 0.55 + 0.5 * diffuse(0, 0, -1));
  ctx.fill();

  // Side walls between bevel layers, shaded per segment from the light.
  // Back layers are occluded by the podium contact shadow; front rim
  // catches the light. This is the thickness seen edge-on while flat.
  for (let li = 0; li < layers.length - 1; li++) {
    const s0 = layers[li]!;
    const s1 = layers[li + 1]!;
    const dScale = layerScale(s1) - layerScale(s0);
    const dz = Math.max(0.001, ((s1 - s0) * halfThick) / Math.max(1, r));
    const nz = (-dScale / dz) * 0.55;
    const ao = 0.66 + 0.34 * (((s0 + s1) / 2 + 1) / 2); // occlusion toward underside
    const inner = layerPoints[li]!;
    const outer = layerPoints[li + 1]!;
    for (let j = 0; j < N; j++) {
      const k = (j + 1) % N;
      const a = outline[j]!;
      const b = outline[k]!;
      let nx = (a.x + b.x) / 2 - centroid.x;
      let ny = (a.y + b.y) / 2 - centroid.y;
      const len = Math.hypot(nx, ny) || 1;
      nx /= len;
      ny /= len;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      const f = (0.3 + 0.85 * diffuse(nx / nLen, ny / nLen, nz / nLen)) * ao;
      ctx.beginPath();
      ctx.moveTo(inner[j]![0], inner[j]![1]);
      ctx.lineTo(inner[k]![0], inner[k]![1]);
      ctx.lineTo(outer[k]![0], outer[k]![1]);
      ctx.lineTo(outer[j]![0], outer[j]![1]);
      ctx.closePath();
      ctx.fillStyle = shaded(midRgb, f);
      ctx.strokeStyle = shaded(midRgb, f);
      ctx.lineWidth = 1;
      ctx.fill();
      ctx.stroke();
    }
  }

  // Front cap: the face that turns upward as it lays flat, and faces the
  // camera again from directly above.
  const frontPts = layerPoints[layerPoints.length - 1]!;
  const frontF = 0.5 + 0.62 * diffuse(0, 0, 1);
  const [hlX, hlY] = project(-r * 0.36, r * 0.4, halfThick);
  const fill = ctx.createRadialGradient(hlX, hlY, r * 0.08, cx, cy, r * 1.3);
  fill.addColorStop(0, shaded(lightRgb, frontF));
  fill.addColorStop(0.55, shaded(midRgb, frontF));
  fill.addColorStop(1, shaded(darkRgb, frontF));
  pathOf(frontPts);
  ctx.fillStyle = fill;
  ctx.shadowColor = mix("#e1061b", "#ff2e88", colourT, 0.75 * depth);
  ctx.shadowBlur = (10 + 30 * p + pulse * 14) * depth;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Terminator + specular highlight, clipped to the front cap. The
  // highlight foreshortens with the pitch instead of sliding sideways.
  ctx.save();
  pathOf(frontPts);
  ctx.clip();
  const [tmX, tmY] = project(r * 0.58, -r * 0.52, halfThick);
  const terminator = ctx.createRadialGradient(tmX, tmY, r * 0.1, tmX, tmY, r * 1.5);
  terminator.addColorStop(0, `rgba(20,0,4,${0.55 * depth})`);
  terminator.addColorStop(0.58, `rgba(20,0,4,${0.22 * depth})`);
  terminator.addColorStop(1, "rgba(20,0,4,0)");
  ctx.fillStyle = terminator;
  ctx.fillRect(cx - r * 1.4, cy - r * 1.4, r * 2.8, r * 2.8);
  const highlight = ctx.createRadialGradient(hlX, hlY, 0, hlX, hlY, r * 0.52);
  highlight.addColorStop(0, `rgba(255,255,255,${0.72 * depth})`);
  highlight.addColorStop(0.35, `rgba(255,214,232,${0.28 * depth})`);
  highlight.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = highlight;
  ctx.beginPath();
  ctx.ellipse(hlX, hlY, r * 0.34, r * 0.34 * lerp(0.6, 0.2, sinP), -0.65 * cosP, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Underside occlusion while flat: darkens toward the podium, clipped to
  // the union silhouette of the whole solid.
  if (lay > 0.02) {
    ctx.save();
    ctx.beginPath();
    layerPoints.forEach(tracePts);
    ctx.clip();
    const under = ctx.createLinearGradient(cx, cy - r * 0.42, cx, cy + r * 0.5);
    under.addColorStop(0, "rgba(255,190,215,0)");
    under.addColorStop(1, `rgba(45,0,14,${0.5 * lay})`);
    ctx.fillStyle = under;
    ctx.fillRect(cx - r * 1.4, cy - r, r * 2.8, r * 2);
    ctx.restore();
  }

  // Rim definition: mid-plane silhouette + front-cap edge.
  if (morph > 0.35) {
    pathOf(layerPoints[6]!);
    ctx.strokeStyle = `rgba(255,205,226,${0.22 * morph + 0.3 * lay})`;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    pathOf(frontPts);
    ctx.strokeStyle = `rgba(255,255,255,${0.32 * morph})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}
function drawIly(
  ctx: CanvasRenderingContext2D, W: number, H: number,
  phaseT: number, pulse: number, reduced: boolean,
) {
  // Centred in the heart (Dayne): the top-down heart centre is
  // (W/2, H*0.56) and the letters sit exactly on it, slightly
  // smaller than before and transparent, the heart showing
  // through them.
  const cx = W / 2;
  const cy = H * 0.56;
  const r = Math.min(W, H) * 0.21;
  const letters = ["I", "L", "Y"];
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  letters.forEach((letter, i) => {
    const appearAt = reduced ? 0.1 + i * 0.15 : 0.18 + i * 0.28;
    const a = smooth(appearAt, appearAt + 0.45, phaseT);
    if (a <= 0) return;
    const pop = 1 + pulse * 0.05;
    ctx.font = `600 ${Math.round(r * 0.5 * pop)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.shadowColor = "rgba(255,46,136,0.55)";
    ctx.shadowBlur = 9;
    ctx.fillStyle = `rgba(255,244,249,${a * 0.38})`;
    ctx.fillText(letter, cx + (i - 1) * r * 0.55, cy);
    ctx.shadowBlur = 0;
  });
}

/** Specified surgery-fade noise curve by fade-in progress. */
function noiseCurve(q: number): number {
  const points: [number, number][] = [
    [0, 0], [0.1, 0.2], [0.2, 0.35], [0.3, 0.45], [0.4, 0.5],
    [0.5, 0.55], [0.6, 0.6], [0.7, 0.65], [0.8, 0.7], [0.9, 0.75], [1, 0.8],
  ];
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i]!;
    if (q <= x1) {
      const [x0, y0] = points[i - 1]!;
      return lerp(y0, y1, (q - x0) / (x1 - x0));
    }
  }
  return 0.8;
}

function drawExplosion(
  ctx: CanvasRenderingContext2D, W: number, H: number, t: number,
  q: number, pulse: number, reduced: boolean,
) {
  const cx = W / 2;
  const cy = H * 0.56;
  const maxR = Math.max(W, H) * 0.85;
  const ease = 1 - Math.pow(1 - q, 3);
  ctx.fillStyle = "#050203";
  ctx.fillRect(0, 0, W, H);

  // Radial reveal matching the shader: everything is confined inside
  // a wavefront expanding outward from the heart centre, covering
  // the farthest corner by q = 0.65.
  const frontPx = explosionWavefrontRadius(q) * Math.min(W, H) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(0.5, frontPx), 0, Math.PI * 2);
  ctx.clip();

  // Kaleidoscopic wedges, slowly rotating — fluid, never strobing.
  const wedges = reduced ? 8 : 14;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * (reduced ? 0.08 : 0.22));
  for (let i = 0; i < wedges; i++) {
    const hue = (i * (360 / wedges) + t * (reduced ? 18 : 55)) % 360;
    ctx.fillStyle = `hsla(${hue}, 92%, 62%, ${(reduced ? 0.1 : 0.17) * Math.sin(q * Math.PI)})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, maxR * ease, (i / wedges) * Math.PI * 2, ((i + 0.62) / wedges) * Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Organic blooming fluid blobs travelling outward.
  const blobs = reduced ? 36 : 90;
  for (let i = 0; i < blobs; i++) {
    const angle = rand(i, 71) * Math.PI * 2 + q * (rand(i, 72) - 0.5) * 1.6;
    const dist = ease * maxR * (0.18 + rand(i, 73) * 0.82);
    const x = cx + Math.cos(angle) * dist + Math.sin(t * 1.7 + i) * 18 * q;
    const y = cy + Math.sin(angle) * dist * 0.82 + Math.cos(t * 1.4 + i * 1.3) * 14 * q;
    const radius = (10 + rand(i, 74) * 54) * (0.35 + ease) * (1 + pulse * 0.08);
    const hue = (rand(i, 75) * 360 + t * (reduced ? 24 : 80)) % 360;
    const alpha = Math.sin(Math.min(1, q * 1.15) * Math.PI) * (reduced ? 0.28 : 0.46);
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, `hsla(${hue}, 96%, 72%, ${alpha})`);
    g.addColorStop(0.55, `hsla(${(hue + 70) % 360}, 94%, 58%, ${alpha * 0.55})`);
    g.addColorStop(1, `hsla(${(hue + 140) % 360}, 94%, 52%, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, radius, radius * (0.55 + rand(i, 76) * 0.5), angle, 0, Math.PI * 2);
    ctx.fill();
  }

  // Heart core blooms white and blends organically into the flash.
  const coreR = Math.min(W, H) * (0.12 + ease * 0.75);
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR);
  core.addColorStop(0, `rgba(255,255,255,${0.35 + q * 0.65})`);
  core.addColorStop(0.45, `rgba(255,214,240,${q * 0.55})`);
  core.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(cx, cy, coreR, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Glowing wavefront rim travelling outward from the heart.
  const rimAlpha = smooth(0.01, 0.08, q) * (1 - smooth(0.6, 0.75, q)) * (reduced ? 0.3 : 0.55);
  if (rimAlpha > 0.01 && frontPx > 1) {
    ctx.save();
    ctx.strokeStyle = `rgba(255,115,191,${rimAlpha})`;
    ctx.lineWidth = reduced ? 10 : 6;
    ctx.shadowColor = "rgba(255,46,136,0.8)";
    ctx.shadowBlur = reduced ? 24 : 16;
    ctx.beginPath(); ctx.arc(cx, cy, frontPx, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // White bloom expands outward from the heart too, reaching the
  // farthest corner exactly as the explosion completes.
  const cornerDist = Math.hypot(W / 2, Math.max(cy, H - cy));
  const whiteR = cornerDist * smooth(0.52, 1, q);
  if (whiteR > 0.5) {
    const white = ctx.createRadialGradient(cx, cy, 0, cx, cy, whiteR);
    white.addColorStop(0, `rgba(255,255,255,${smooth(0.52, 0.9, q)})`);
    white.addColorStop(0.75, `rgba(255,255,255,${smooth(0.52, 1, q) * 0.85})`);
    white.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = white;
    ctx.beginPath(); ctx.arc(cx, cy, whiteR, 0, Math.PI * 2); ctx.fill();
  }
}

function drawReally(ctx: CanvasRenderingContext2D, W: number, H: number, phaseT: number) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  // One word at a time, in order, each fading in slowly over
  // 1.6s with the next beginning after a 0.7s stagger, so the
  // fades overlap and the phrase runs about 20% faster while
  // still fading slowly (Dayne); every word sits in its final
  // phrase position from the start. The complete phrase holds
  // 1.4s, then fades out slowly over 2.0s.
  const { words, wordFadeSeconds, wordStaggerSeconds, reallyHoldSeconds, reallyFadeOutSeconds } = REVELATION_TIMING;
  const fadeInDone = wordStaggerSeconds * (words.length - 1) + wordFadeSeconds;
  const fadeOut = 1 - smooth(
    fadeInDone + reallyHoldSeconds,
    fadeInDone + reallyHoldSeconds + reallyFadeOutSeconds,
    phaseT,
  );
  if (fadeOut <= 0) return;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `500 ${Math.round(Math.min(W, H) * 0.085)}px Georgia, "Times New Roman", serif`;
  const gap = ctx.measureText("  ").width;
  const widths = words.map((word) => ctx.measureText(word).width);
  const totalWidth = widths.reduce((sum, w) => sum + w, 0) + gap * (words.length - 1);
  let x = W / 2 - totalWidth / 2;
  words.forEach((word, i) => {
    const alpha = smooth(
      i * wordStaggerSeconds,
      i * wordStaggerSeconds + wordFadeSeconds,
      phaseT,
    ) * fadeOut;
    if (alpha > 0) {
      ctx.fillStyle = `rgba(8,8,10,${alpha})`;
      ctx.fillText(word, x, H / 2);
    }
    x += (widths[i] ?? 0) + gap;
  });
}

function drawGrain(
  ctx: CanvasRenderingContext2D, W: number, H: number, level: number, t: number,
) {
  if (level <= 0.01) return;
  const frame = Math.floor(t * 24);
  const count = Math.min(900, Math.round(level * 900));
  for (let i = 0; i < count; i++) {
    const x = rand(i + frame * 131, 81) * W;
    const y = rand(i + frame * 197, 82) * H;
    const light = rand(i, 83) > 0.5;
    ctx.fillStyle = light
      ? `rgba(255,255,255,${level * 0.16})`
      : `rgba(0,0,0,${level * 0.16})`;
    ctx.fillRect(x, y, 1.2, 1.2);
  }
}

/* ================= surgery ================= */

interface SurgeryView {
  dotScale?: number;
  tool?: Tool | null;
  toolX?: number;
  toolY?: number;
  toolDown?: boolean;
  toolAge?: number;
  stage: SurgeryStage;
  incision: number;
  openAmt: number;
  forcepsPosition: number;
  rapid: boolean;
  dotExpand: number;
  /** Diegetic guidance (glints, I/II, blur) only during live surgery. */
  guidance?: boolean;
  reduced?: boolean;
  /** Seconds since the current stage was entered. */
  stageAge?: number;
}

function drawSurgery(
  ctx: CanvasRenderingContext2D, W: number, H: number, t: number,
  pulse: number, alpha: number,
  beatPhase: number, beatPeriod: number, flatAmt: number, view: SurgeryView,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const phone = W < 640;
  const cx = W * (phone ? 0.38 : 0.42);
  const cy = H * 0.52;
  const R = Math.min(W, H) * (phone ? 0.29 : 0.31);
  const heartR = R * 0.54;

  // theatre drape + spotlight
  const bg = ctx.createRadialGradient(cx, cy - R * 0.4, R * 0.2, cx, cy, Math.max(W, H) * 0.75);
  bg.addColorStop(0, "#17403d");
  bg.addColorStop(0.55, "#0b2726");
  bg.addColorStop(1, "#04100f");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) {
    ctx.strokeStyle = `rgba(255,255,255,${0.025 + rand(i, 7) * 0.03})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const x = rand(i, 5) * W;
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 30 * (rand(i, 6) - 0.5), H * 0.35, x + 40 * (rand(i, 8) - 0.5), H * 0.7, x, H);
    ctx.stroke();
  }
  const spot = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 2.1);
  spot.addColorStop(0, "rgba(255,246,230,0.20)");
  spot.addColorStop(1, "rgba(255,246,230,0)");
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, W, H);

  // torso, top-down
  const skin = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.4, R * 0.2, cx, cy, R * 1.5);
  skin.addColorStop(0, "#d69a76");
  skin.addColorStop(0.6, "#b97a58");
  skin.addColorStop(1, "#7c4a33");
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(cx, cy, R * 1.22, R * 1.42, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 90; i++) {
    const a = rand(i, 11) * Math.PI * 2;
    const d = Math.sqrt(rand(i, 12));
    ctx.fillStyle = `rgba(90,45,30,${0.05 + rand(i, 13) * 0.08})`;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * d * R * 1.15, cy + Math.sin(a) * d * R * 1.34, 1 + rand(i, 14) * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // blue paper drape edges framing the field
  ctx.strokeStyle = "rgba(56,110,140,0.85)";
  ctx.lineWidth = R * 0.09;
  ctx.beginPath();
  ctx.ellipse(cx, cy, R * 0.94, R * 1.16, 0, 0, Math.PI * 2);
  ctx.stroke();

  // chest cavity
  const cavity = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.05);
  cavity.addColorStop(0, "#57060f");
  cavity.addColorStop(0.7, "#38030a");
  cavity.addColorStop(1, "#1c0104");
  ctx.fillStyle = cavity;
  ctx.beginPath();
  ctx.ellipse(cx, cy, R * 0.64, R * 0.98, 0, 0, Math.PI * 2);
  ctx.fill();

  // ribs, pale arcs either side
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 6; i++) {
      const yy = cy - R * 0.78 + i * R * 0.3;
      ctx.strokeStyle = "rgba(40,8,8,0.55)";
      ctx.lineWidth = R * 0.085;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx + side * R * 0.34, yy + 3);
      ctx.quadraticCurveTo(cx + side * R * 0.86, yy - R * 0.1 + 3, cx + side * R * 0.8, yy + R * 0.24 + 3);
      ctx.stroke();
      ctx.strokeStyle = i % 2 ? "#e3d3b8" : "#efe2c9";
      ctx.lineWidth = R * 0.07;
      ctx.beginPath();
      ctx.moveTo(cx + side * R * 0.34, yy);
      ctx.quadraticCurveTo(cx + side * R * 0.86, yy - R * 0.1, cx + side * R * 0.8, yy + R * 0.24);
      ctx.stroke();
    }
  }

  // pooled blood with a pulse ripple
  const pool = ctx.createRadialGradient(cx, cy + R * 0.62, 0, cx, cy + R * 0.62, R * 0.6);
  pool.addColorStop(0, "rgba(150,10,28,0.9)");
  pool.addColorStop(1, "rgba(60,2,10,0)");
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(cx, cy + R * 0.62, R * 0.58, R * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(255,120,140,${0.18 + pulse * 0.22})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(cx, cy + R * 0.62, R * (0.2 + pulse * 0.16), R * (0.1 + pulse * 0.08), 0, 0, Math.PI * 2);
  ctx.stroke();

  drawAnatomicalHeart(ctx, cx, cy - R * 0.06, heartR, t, pulse, view);

  // retractor: steel bars + teeth holding the chest open
  for (let side = -1; side <= 1; side += 2) {
    const x = cx + side * R * 0.7;
    const steel = ctx.createLinearGradient(x - 6, 0, x + 6, 0);
    steel.addColorStop(0, "#6b7280");
    steel.addColorStop(0.5, "#e5e7eb");
    steel.addColorStop(1, "#4b5563");
    ctx.fillStyle = steel;
    ctx.beginPath();
    ctx.roundRect(x - R * 0.035, cy - R * 0.92, R * 0.07, R * 1.84, R * 0.03);
    ctx.fill();
    ctx.fillStyle = "#9ca3af";
    for (let i = 0; i < 7; i++) {
      const yy = cy - R * 0.78 + i * R * 0.26;
      ctx.beginPath();
      ctx.moveTo(x - side * R * 0.03, yy);
      ctx.lineTo(x - side * R * 0.13, yy + R * 0.05);
      ctx.lineTo(x - side * R * 0.03, yy + R * 0.1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "#d1d5db";
    ctx.beginPath(); ctx.arc(x, cy - R * 0.92, R * 0.045, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x, cy + R * 0.92, R * 0.045, 0, Math.PI * 2); ctx.fill();
  }

  if (view.guidance) {
    drawHoldBlur(ctx, cx, cy - R * 0.06, heartR, view);
    drawForcepsMarkers(ctx, cx, cy - R * 0.06, heartR, t, view);
  }
  drawFloatingTools(ctx, W, H, cx, cy - R * 0.06, heartR, view);
  drawTray(ctx, W, H, t, view);
  drawToolAtPress(ctx, heartR, view, pulse);
  drawEcg(ctx, W, H, beatPhase, beatPeriod, flatAmt, pulse);
  ctx.restore();
}

function heartBodyPath(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  ctx.moveTo(-r * 0.18, -r * 0.86);
  ctx.bezierCurveTo(-r * 0.95, -r * 0.78, -r * 1.02, -r * 0.05, -r * 0.78, r * 0.42);
  ctx.bezierCurveTo(-r * 0.58, r * 0.82, -r * 0.3, r * 1.08, -r * 0.05, r * 1.14);
  ctx.bezierCurveTo(r * 0.34, r * 0.98, r * 0.78, r * 0.66, r * 0.88, r * 0.18);
  ctx.bezierCurveTo(r * 0.98, -r * 0.34, r * 0.66, -r * 0.8, r * 0.18, -r * 0.88);
  ctx.bezierCurveTo(r * 0.02, -r * 0.92, -r * 0.06, -r * 0.9, -r * 0.18, -r * 0.86);
  ctx.closePath();
}

function drawAnatomicalHeart(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number,
  t: number, pulse: number, view: SurgeryView,
) {
  const { stage, incision, openAmt, rapid, dotExpand } = view;
  ctx.save();
  const shake = rapid ? r * 0.028 : 0;
  ctx.translate(
    cx + Math.sin(t * 47) * shake,
    cy + Math.cos(t * 39) * shake * 0.7,
  );
  ctx.rotate(-0.1 + (rapid ? Math.sin(t * 31) * 0.018 : 0));

  // great vessels behind the body
  const vessel = (pts: [number, number][], width: number, colour: string, hi: string) => {
    ctx.lineCap = "round";
    ctx.strokeStyle = colour;
    ctx.lineWidth = width * (1 + pulse * 0.05);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x * r, y * r) : ctx.lineTo(x * r, y * r)));
    ctx.stroke();
    ctx.strokeStyle = hi;
    ctx.lineWidth = width * 0.34;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo((x - 0.05) * r, (y - 0.04) * r) : ctx.lineTo((x - 0.05) * r, (y - 0.04) * r)));
    ctx.stroke();
  };
  // aorta arching up and over
  ctx.lineCap = "round";
  ctx.strokeStyle = "#9e2b3e";
  ctx.lineWidth = r * 0.34 * (1 + pulse * 0.06);
  ctx.beginPath();
  ctx.moveTo(r * 0.05, -r * 0.7);
  ctx.bezierCurveTo(r * 0.02, -r * 1.28, r * 0.62, -r * 1.34, r * 0.72, -r * 0.92);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,190,200,0.4)";
  ctx.lineWidth = r * 0.1;
  ctx.beginPath();
  ctx.moveTo(-r * 0.04, -r * 0.78);
  ctx.bezierCurveTo(-r * 0.06, -r * 1.24, r * 0.5, -r * 1.3, r * 0.62, -r * 0.98);
  ctx.stroke();
  vessel([[0.28, -1.24], [0.3, -1.5]], r * 0.13, "#9e2b3e", "rgba(255,190,200,0.35)");
  vessel([[0.52, -1.18], [0.62, -1.42]], r * 0.11, "#93303f", "rgba(255,190,200,0.3)");
  vessel([[-0.42, -0.72], [-0.72, -1.05], [-0.98, -1.02]], r * 0.26, "#7d4460", "rgba(240,200,220,0.3)"); // pulmonary
  vessel([[0.62, -0.66], [0.78, -1.12]], r * 0.24, "#5f3350", "rgba(230,190,215,0.28)"); // vena cava
  // cut vessel mouths
  for (const [x, y, rr] of [[0.3, -1.52, 0.075], [0.64, -1.45, 0.06], [-1.0, -1.02, 0.13]] as [number, number, number][]) {
    ctx.fillStyle = "#d8a7a0";
    ctx.beginPath(); ctx.ellipse(x * r, y * r, rr * r, rr * r * 0.72, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#4a0a14";
    ctx.beginPath(); ctx.ellipse(x * r, y * r, rr * r * 0.62, rr * r * 0.44, 0.4, 0, Math.PI * 2); ctx.fill();
  }

  // Light only when the extracted white dot expands; opened heart is black.
  if (dotExpand > 0) {
    const g = ctx.createRadialGradient(0, r * 0.05, 0, 0, r * 0.05, r * (0.3 + dotExpand * 1.8));
    g.addColorStop(0, `rgba(255,255,255,${0.92 * dotExpand})`);
    g.addColorStop(0.35, `rgba(255,214,240,${0.72 * dotExpand})`);
    g.addColorStop(1, "rgba(255,92,168,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, r * 0.05, r * (0.3 + dotExpand * 1.8), 0, Math.PI * 2); ctx.fill();
  }

  const beatScale = 1 + pulse * 0.065;
  const halves = openAmt > 0.01 ? [-1, 1] : [0];
  for (const side of halves) {
    ctx.save();
    if (side !== 0) {
      ctx.beginPath();
      ctx.rect(side < 0 ? -r * 1.6 : 0, -r * 1.7, r * 1.6, r * 3.2);
      ctx.clip();
      ctx.translate(side * openAmt * r * 0.5, openAmt * r * 0.06);
      ctx.rotate(side * openAmt * 0.16);
    }
    ctx.scale(beatScale, beatScale * (1 - pulse * 0.02));

    heartBodyPath(ctx, r);
    const body = ctx.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.15, 0, r * 0.1, r * 1.45);
    body.addColorStop(0, "#c22540");
    body.addColorStop(0.45, "#8f0f27");
    body.addColorStop(0.8, "#5c0716");
    body.addColorStop(1, "#38030d");
    ctx.fillStyle = body;
    ctx.shadowColor = "rgba(0,0,0,0.65)";
    ctx.shadowBlur = r * 0.22;
    ctx.shadowOffsetY = r * 0.08;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    ctx.save();
    heartBodyPath(ctx, r);
    ctx.clip();
    // muscle striations
    for (let i = 0; i < 22; i++) {
      ctx.strokeStyle = `rgba(255,130,150,${0.05 + rand(i, 21) * 0.1})`;
      ctx.lineWidth = r * 0.02;
      ctx.beginPath();
      const yy = -r * 0.8 + i * r * 0.085;
      ctx.moveTo(-r, yy);
      ctx.bezierCurveTo(-r * 0.3, yy + r * 0.16, r * 0.3, yy - r * 0.1, r, yy + r * 0.12);
      ctx.stroke();
    }
    // epicardial fat
    for (const [x, y, rr] of [[0.42, -0.62, 0.3], [-0.55, -0.55, 0.22], [0.15, 0.55, 0.18]] as [number, number, number][]) {
      const fat = ctx.createRadialGradient(x * r, y * r, 0, x * r, y * r, rr * r);
      fat.addColorStop(0, "rgba(232,201,138,0.75)");
      fat.addColorStop(1, "rgba(232,201,138,0)");
      ctx.fillStyle = fat;
      ctx.beginPath(); ctx.arc(x * r, y * r, rr * r, 0, Math.PI * 2); ctx.fill();
    }
    // coronary vessels branching down the front
    const branch = (pts: [number, number][], w: number) => {
      ctx.lineCap = "round";
      ctx.strokeStyle = "#6d0a24";
      ctx.lineWidth = w;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x * r, y * r) : ctx.lineTo(x * r, y * r)));
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,170,185,0.35)";
      ctx.lineWidth = w * 0.36;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo((x - 0.018) * r, (y - 0.014) * r) : ctx.lineTo((x - 0.018) * r, (y - 0.014) * r)));
      ctx.stroke();
    };
    branch([[-0.05, -0.78], [-0.14, -0.3], [-0.1, 0.2], [-0.02, 0.72], [0.04, 1.02]], r * 0.055);
    branch([[-0.13, -0.34], [-0.48, -0.12], [-0.72, 0.14]], r * 0.04);
    branch([[-0.11, 0.12], [-0.5, 0.34], [-0.66, 0.58]], r * 0.036);
    branch([[-0.05, 0.5], [0.34, 0.66], [0.58, 0.6]], r * 0.034);
    branch([[0.3, -0.72], [0.52, -0.34], [0.6, 0.1], [0.52, 0.48]], r * 0.042);
    branch([[0.55, -0.2], [0.82, -0.08]], r * 0.03);
    // wet specular highlights, breathing with the beat
    for (const [x, y, rr, a] of [[-0.38, -0.42, 0.42, 0.32], [0.34, 0.08, 0.3, 0.2], [-0.1, 0.62, 0.24, 0.16]] as [number, number, number, number][]) {
      const hi = ctx.createRadialGradient(x * r, y * r, 0, x * r, y * r, rr * r);
      hi.addColorStop(0, `rgba(255,235,240,${a + pulse * 0.12})`);
      hi.addColorStop(1, "rgba(255,235,240,0)");
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.ellipse(x * r, y * r, rr * r, rr * r * 0.55, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  // Incision guide while tracing; cut portion darkens as she traces.
  // Before the cut (scalpel next) only an occasional glint travels the
  // seam — a catch of light, not a drawn instruction.
  if (openAmt < 0.98 && (stage === "trace" || incision > 0 ||
      (view.guidance && seamGlints(stage)))) {
    const seamPath = (until: number) => {
      ctx.beginPath();
      const steps = Math.max(2, Math.round(48 * until));
      for (let i = 0; i <= steps; i++) {
        const u = (i / steps) * until;
        const v = 1 - u;
        const x =
          (3 * v * v * u * -0.1 + 3 * v * u * u * 0.06) * r;
        const y =
          (v * v * v * -0.82 + 3 * v * v * u * -0.3 +
            3 * v * u * u * 0.3 + u * u * u * 0.98) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
    };
    if (stage === "trace") {
      const a = 0.5 + 0.4 * Math.sin(t * 3.2);
      ctx.strokeStyle = `rgba(255,143,171,${a})`;
      ctx.lineWidth = Math.max(1.6, r * 0.022);
      ctx.setLineDash([r * 0.09, r * 0.07]);
      ctx.shadowColor = "rgba(255,46,136,0.95)";
      ctx.shadowBlur = 14;
      seamPath(1);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;
    }
    if (view.guidance && seamGlints(stage)) {
      const g = glintEnvelope(t, SEAM_GLINT_PERIOD_S, SEAM_GLINT_ACTIVE_S, 2.3, !!view.reduced);
      if (g.active) {
        const head = view.reduced ? 0.5 : g.progress;
        const from = Math.max(0, head - 0.16);
        const seg = (until: number, start: number) => {
          ctx.beginPath();
          const steps = 14;
          for (let i = 0; i <= steps; i++) {
            const u = start + (i / steps) * (until - start);
            const v = 1 - u;
            const x = (3 * v * v * u * -0.1 + 3 * v * u * u * 0.06) * r;
            const y = (v * v * v * -0.82 + 3 * v * v * u * -0.3 +
              3 * v * u * u * 0.3 + u * u * u * 0.98) * r;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
        };
        ctx.lineCap = "round";
        ctx.strokeStyle = `rgba(255,190,215,${0.35 * g.alpha})`;
        ctx.lineWidth = Math.max(4, r * 0.055);
        ctx.shadowColor = "rgba(255,120,175,0.9)";
        ctx.shadowBlur = 16;
        seg(Math.min(1, head + 0.04), from);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255,250,252,${0.9 * g.alpha})`;
        ctx.lineWidth = Math.max(1.4, r * 0.018);
        seg(Math.min(1, head + 0.04), from);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
    }
    if (incision > 0) {
      ctx.strokeStyle = "rgba(35,0,5,0.94)";
      ctx.lineWidth = Math.max(3, r * 0.045);
      ctx.lineCap = "round";
      seamPath(incision);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,92,120,0.72)";
      ctx.lineWidth = Math.max(1.2, r * 0.016);
      seamPath(incision);
      ctx.stroke();
    }
  }

  // Inside the opened heart: pure black interior, one tiny white dot.
  if (openAmt > 0.02) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(
      0, r * 0.05,
      r * 0.42 * openAmt + r * 0.03,
      r * 0.94,
      0, 0, Math.PI * 2,
    );
    ctx.clip();
    ctx.fillStyle = "#000000";
    ctx.fillRect(-r, -r * 1.2, r * 2, r * 2.4);

    if (dotExpand > 0) {
      const deep = ctx.createRadialGradient(0, r * 0.05, 0, 0, r * 0.05, r * 1.15);
      deep.addColorStop(0, `rgba(74,16,74,${0.88 * dotExpand})`);
      deep.addColorStop(0.55, `rgba(22,4,15,${0.9 * dotExpand})`);
      deep.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = deep;
      ctx.fillRect(-r, -r * 1.2, r * 2, r * 2.4);
      for (let i = 0; i < 80; i++) {
        const x = (rand(i, 61) - 0.5) * r * 0.95;
        const y = (rand(i, 62) - 0.5) * r * 2;
        const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.6 + i * 1.7));
        ctx.fillStyle = `rgba(255,214,240,${dotExpand * tw * (0.35 + rand(i, 63) * 0.65)})`;
        ctx.beginPath();
        ctx.arc(x, y, 0.7 + rand(i, 64) * 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const dotR = (Math.max(2.6, r * 0.035) * (view.dotScale ?? 1)) + dotExpand * r * 0.5;
    const dotGlow = ctx.createRadialGradient(0, r * 0.05, 0, 0, r * 0.05, dotR * (4 + dotExpand * 3));
    dotGlow.addColorStop(0, `rgba(255,255,255,${0.9 * openAmt})`);
    dotGlow.addColorStop(0.28, `rgba(255,214,240,${0.42 * openAmt})`);
    dotGlow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = dotGlow;
    ctx.beginPath();
    ctx.arc(0, r * 0.05, dotR * (4 + dotExpand * 3), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, r * 0.05, dotR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawForcepsAt(
  ctx: CanvasRenderingContext2D, x: number, y: number, len: number, angle: number, open: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineCap = "round";
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 5;
  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = Math.max(4, len * 0.045);
    ctx.beginPath();
    ctx.moveTo(side * len * (0.08 + open * 0.08), len / 2);
    ctx.quadraticCurveTo(side * len * 0.06, 0, side * len * (0.015 + open * 0.1), -len / 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(71,85,105,0.75)";
    ctx.lineWidth = Math.max(1.2, len * 0.014);
    for (let i = 0; i < 4; i++) {
      const yy = -len * 0.42 + i * len * 0.07;
      ctx.beginPath();
      ctx.moveTo(side * len * (0.015 + open * 0.1) - 4, yy);
      ctx.lineTo(side * len * (0.015 + open * 0.1) + 4, yy);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTweezersAt(
  ctx: CanvasRenderingContext2D, x: number, y: number, len: number, angle: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineCap = "round";
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 5;
  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#f1f5f9";
    ctx.lineWidth = Math.max(2.6, len * 0.028);
    ctx.beginPath();
    ctx.moveTo(side * len * 0.055, len / 2);
    ctx.quadraticCurveTo(side * len * 0.045, 0, side * len * 0.006, -len / 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(100,116,139,0.8)";
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 5; i++) {
      const yy = len * 0.08 + i * len * 0.07;
      ctx.beginPath();
      ctx.moveTo(side * len * 0.045 - 3, yy);
      ctx.lineTo(side * len * 0.045 + 3, yy);
      ctx.stroke();
    }
  }
  ctx.fillStyle = "#cbd5e1";
  ctx.beginPath();
  ctx.roundRect(-len * 0.055, len * 0.43, len * 0.11, len * 0.09, 4);
  ctx.fill();
  ctx.restore();
}

function drawFloatingTools(
  ctx: CanvasRenderingContext2D, W: number, H: number,
  cx: number, cy: number, heartR: number, view: SurgeryView,
) {
  const { stage, forcepsPosition } = view;
  const toolAtPress = view.tool && (view.toolAge ?? 99) < 4;
  if (!toolAtPress && (stage === "position" || stage === "longpress")) {
    const positions = [
      { x: W * 0.68, y: H * 0.38, angle: 0.72, open: 0.25 },
      { x: cx + heartR * 1.18, y: cy - heartR * 0.42, angle: 0.38, open: 0.45 },
      { x: cx + heartR * 0.3, y: cy, angle: 0.08, open: 1 },
    ];
    const pos = positions[Math.min(2, forcepsPosition)]!;
    drawForcepsAt(ctx, pos.x, pos.y, heartR * 1.55, pos.angle, pos.open);
  } else if (stage === "tweezers" || stage === "tapHeart" || stage === "dot") {
    drawForcepsAt(
      ctx, cx + heartR * 1.08, cy + heartR * 0.58,
      heartR * 1.35, 0.52, 0.55,
    );
  }
  if (!toolAtPress && stage === "tapHeart") {
    drawTweezersAt(ctx, cx + heartR * 1.22, cy - heartR * 0.2, heartR * 1.45, -0.72);
  } else if (!toolAtPress && (stage === "dot" || stage === "done")) {
    drawTweezersAt(ctx, cx + heartR * 0.74, cy - heartR * 0.08, heartR * 1.45, -0.96);
  }
}

/**
 * The selected tool in her hand: blade/jaws/tips exactly at the press
 * point, handle angled up-right, following tap/press/drag through
 * trace, position, long-press and extraction. Contact ring + press
 * squash show the touch; it lingers briefly after release.
 */
function drawToolAtPress(
  ctx: CanvasRenderingContext2D, heartR: number, view: SurgeryView, pulse: number,
) {
  const tool = view.tool;
  if (!tool || view.toolX === undefined || view.toolY === undefined) return;
  const age = view.toolAge ?? 99;
  if (age > 4) return;
  const alpha = view.toolDown ? 1 : Math.max(0, 1 - Math.max(0, age - 1.6) / 2.4);
  if (alpha <= 0) return;
  const x = view.toolX;
  const y = view.toolY;
  const len = heartR * 1.5;
  const press = view.toolDown ? 1 : 0;
  ctx.save();
  ctx.globalAlpha = alpha;
  // contact point: exact press location
  ctx.strokeStyle = `rgba(255,214,240,${0.55 + pulse * 0.35})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y, 7 + press * 4 + pulse * 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();

  ctx.translate(x, y);
  ctx.rotate(0.62); // handle up-right, tip at origin (press point)
  ctx.scale(1, 1 - press * 0.045);
  ctx.lineCap = "round";
  ctx.shadowColor = `rgba(0,0,0,${0.45 + press * 0.25})`;
  ctx.shadowBlur = 8 + press * 8;
  ctx.shadowOffsetY = 4 + press * 3;

  if (tool === "scalpel") {
    // blade: tip at press point, widening up to the handle
    const blade = ctx.createLinearGradient(-9, 0, 9, 0);
    blade.addColorStop(0, "#aeb8c2");
    blade.addColorStop(0.55, "#f7fafc");
    blade.addColorStop(1, "#7d8894");
    ctx.fillStyle = blade;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(8, -len * 0.1, 7, -len * 0.24, 5, -len * 0.34);
    ctx.lineTo(-5, -len * 0.34);
    ctx.bezierCurveTo(-6, -len * 0.18, -3, -len * 0.06, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(8, -len * 0.1, 7, -len * 0.24, 5, -len * 0.34);
    ctx.stroke();
    if (view.incision > 0) {
      ctx.fillStyle = "rgba(150,6,28,0.85)";
      ctx.beginPath();
      ctx.ellipse(1, -len * 0.14, 4, len * 0.07, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    const handle = ctx.createLinearGradient(-8, 0, 8, 0);
    handle.addColorStop(0, "#5b6470");
    handle.addColorStop(0.5, "#eef2f6");
    handle.addColorStop(1, "#4b5563");
    ctx.fillStyle = handle;
    ctx.beginPath();
    ctx.roundRect(-7, -len, 14, len * 0.68, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(30,40,50,0.55)";
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 6; i++) {
      const yy = -len + 10 + i * (len * 0.09);
      ctx.beginPath(); ctx.moveTo(-6, yy); ctx.lineTo(6, yy); ctx.stroke();
    }
  } else if (tool === "forceps") {
    const open = view.stage === "longpress" ? 0.16 + press * 0.1 : 0.07 + press * 0.05;
    for (const side of [-1, 1]) {
      ctx.strokeStyle = "#e8edf2";
      ctx.lineWidth = Math.max(5, len * 0.038);
      ctx.beginPath();
      ctx.moveTo(side * len * open, 0); // jaw tip at press point
      ctx.quadraticCurveTo(side * len * 0.05, -len * 0.45, side * len * 0.09, -len * 0.78);
      ctx.stroke();
      ctx.strokeStyle = "rgba(71,85,105,0.8)";
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        const yy = -len * (0.06 + i * 0.07);
        ctx.beginPath();
        ctx.moveTo(side * len * open - 5, yy);
        ctx.lineTo(side * len * open + 5, yy);
        ctx.stroke();
      }
      // ring handle
      ctx.strokeStyle = "#dde5ec";
      ctx.lineWidth = Math.max(3.5, len * 0.026);
      ctx.beginPath();
      ctx.ellipse(side * len * 0.11, -len * 0.9, len * 0.055, len * 0.075, side * 0.2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#9aa3ad";
    ctx.beginPath(); ctx.arc(0, -len * 0.52, Math.max(4, len * 0.032), 0, Math.PI * 2); ctx.fill();
  } else {
    // tweezers: slender tips meeting at the press point
    for (const side of [-1, 1]) {
      ctx.strokeStyle = "#f4f7fa";
      ctx.lineWidth = Math.max(3, len * 0.022);
      ctx.beginPath();
      ctx.moveTo(side * len * (0.006 + press * 0.004), 0);
      ctx.quadraticCurveTo(side * len * 0.045, -len * 0.5, side * len * 0.05, -len * 0.92);
      ctx.stroke();
      ctx.strokeStyle = "rgba(100,116,139,0.85)";
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 5; i++) {
        const yy = -len * (0.42 + i * 0.08);
        ctx.beginPath();
        ctx.moveTo(side * len * 0.045 - 4, yy);
        ctx.lineTo(side * len * 0.045 + 4, yy);
        ctx.stroke();
      }
    }
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.roundRect(-len * 0.055, -len, len * 0.11, len * 0.1, 4);
    ctx.fill();
  }
  ctx.restore();
}

function drawTray(
  ctx: CanvasRenderingContext2D, W: number, H: number, t: number, view: SurgeryView,
) {
  const scalpelLift = view.stage === "trace" ? 1 : 0;
  const forcepsTaken = !["scalpel", "trace", "forceps"].includes(view.stage);
  const tweezersTaken = view.stage === "tapHeart" || view.stage === "dot" || view.stage === "done";
  const trayW = Math.min(W * 0.26, 300);
  const trayX = W - trayW - 12;
  const trayY = H * 0.15;
  const trayH = H * 0.7;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  const steel = ctx.createLinearGradient(trayX, trayY, trayX + trayW, trayY + trayH);
  steel.addColorStop(0, "#9aa3ad");
  steel.addColorStop(0.45, "#cfd6dd");
  steel.addColorStop(0.72, "#8b95a1");
  steel.addColorStop(1, "#6e7885");
  ctx.fillStyle = steel;
  ctx.beginPath();
  ctx.roundRect(trayX, trayY, trayW, trayH, 16);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(trayX + 7, trayY + 7, trayW - 14, trayH - 14, 12);
  ctx.stroke();
  ctx.fillStyle = "rgba(40,55,60,0.16)";
  ctx.beginPath();
  ctx.roundRect(trayX + 12, trayY + 12, trayW - 24, trayH - 24, 10);
  ctx.fill();
  // a few blood flecks on the steel
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = `rgba(120,8,24,${0.25 + rand(i, 51) * 0.4})`;
    ctx.beginPath();
    ctx.arc(trayX + 16 + rand(i, 52) * (trayW - 32), trayY + 16 + rand(i, 53) * (trayH - 32), 1 + rand(i, 54) * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const cxT = trayX + trayW / 2;
  const slotH = trayH / 5;
  // slot separators align with the five generous tool hitboxes
  ctx.strokeStyle = "rgba(51,65,85,0.22)";
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(trayX + 14, trayY + slotH * i);
    ctx.lineTo(trayX + trayW - 14, trayY + slotH * i);
    ctx.stroke();
  }

  /* scalpel — top slot; dims in the tray once taken (it is at her press point) */
  ctx.save();
  ctx.globalAlpha = scalpelLift ? 0.16 : 1;
  ctx.translate(cxT, trayY + slotH * 0.52 - scalpelLift * 16);
  ctx.rotate(-0.1 - scalpelLift * 0.14);
  const sLen = slotH * 0.9;
  ctx.shadowColor = `rgba(0,0,0,${0.35 + scalpelLift * 0.3})`;
  ctx.shadowBlur = 8 + scalpelLift * 14;
  ctx.shadowOffsetY = 4 + scalpelLift * 10;
  // handle
  const handle = ctx.createLinearGradient(-7, 0, 7, 0);
  handle.addColorStop(0, "#5b6470");
  handle.addColorStop(0.5, "#e8edf2");
  handle.addColorStop(1, "#4b5563");
  ctx.fillStyle = handle;
  ctx.beginPath();
  ctx.roundRect(-6, -sLen / 2, 12, sLen * 0.68, 6);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = "rgba(30,40,50,0.5)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const yy = -sLen / 2 + 8 + i * 7;
    ctx.beginPath(); ctx.moveTo(-5, yy); ctx.lineTo(5, yy); ctx.stroke();
  }
  // blade
  const blade = ctx.createLinearGradient(-8, 0, 9, 0);
  blade.addColorStop(0, "#aeb8c2");
  blade.addColorStop(0.55, "#f4f8fb");
  blade.addColorStop(1, "#7d8894");
  ctx.fillStyle = blade;
  ctx.beginPath();
  ctx.moveTo(-5, sLen * 0.18);
  ctx.lineTo(6, sLen * 0.18);
  ctx.bezierCurveTo(9, sLen * 0.36, 4, sLen * 0.46, -2, sLen / 2);
  ctx.bezierCurveTo(-6, sLen * 0.4, -6, sLen * 0.28, -5, sLen * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(6, sLen * 0.2);
  ctx.bezierCurveTo(8.5, sLen * 0.36, 3.5, sLen * 0.46, -2, sLen / 2);
  ctx.stroke();
  if (view.incision > 0) {
    ctx.fillStyle = "rgba(122,4,22,0.82)";
    ctx.beginPath();
    ctx.ellipse(1, sLen * 0.38, 4.5, sLen * 0.1, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  /* forceps — broad hinged/serrated jaws */
  ctx.save();
  ctx.globalAlpha = forcepsTaken ? 0.16 : 1;
  ctx.translate(cxT, trayY + slotH * 1.52);
  ctx.rotate(0.06);
  const fLen = slotH * 0.86;
  ctx.strokeStyle = "#d7dee6";
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(side * 11, fLen / 2);
    ctx.quadraticCurveTo(side * 8, 0, side * 3.5, -fLen / 2);
    ctx.stroke();
    ctx.strokeStyle = "#8b95a1";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(side * 11, fLen / 2);
    ctx.quadraticCurveTo(side * 9, 0, side * 4.5, -fLen / 2);
    ctx.stroke();
    ctx.strokeStyle = "#d7dee6";
  }
  ctx.restore();

  /* tweezers — slender V, ridged grip, pointed tips */
  ctx.save();
  ctx.globalAlpha = tweezersTaken ? 0.16 : 1;
  ctx.translate(cxT, trayY + slotH * 2.52);
  ctx.rotate(-0.04);
  const tLen = slotH * 0.88;
  ctx.strokeStyle = "#f1f5f9";
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(side * 6, tLen / 2);
    ctx.quadraticCurveTo(side * 5, 0, side * 0.8, -tLen / 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(100,116,139,0.85)";
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 5; i++) {
      const yy = tLen * 0.08 + i * tLen * 0.07;
      ctx.beginPath();
      ctx.moveTo(side * 5 - 3, yy);
      ctx.lineTo(side * 5 + 3, yy);
      ctx.stroke();
    }
    ctx.strokeStyle = "#f1f5f9";
  }
  ctx.fillStyle = "#cbd5e1";
  ctx.beginPath();
  ctx.roundRect(-6, tLen * 0.43, 12, tLen * 0.09, 4);
  ctx.fill();
  ctx.restore();

  /* clamp with ring handles */
  ctx.save();
  ctx.translate(cxT, trayY + slotH * 3.52);
  ctx.rotate(-0.05);
  const cLen = slotH * 0.86;
  ctx.strokeStyle = "#dde5ec";
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(side * 4, -cLen / 2);
    ctx.lineTo(side * 1.5, -cLen * 0.08);
    ctx.quadraticCurveTo(side * 8, cLen * 0.16, side * 11, cLen * 0.3);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(side * 12, cLen * 0.42, 9, 12, side * 0.2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#9aa3ad";
  ctx.beginPath(); ctx.arc(0, -cLen * 0.06, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  /* scissors */
  ctx.save();
  ctx.translate(cxT, trayY + slotH * 4.52);
  ctx.rotate(0.08);
  const xLen = slotH * 0.84;
  ctx.strokeStyle = "#e6edf3";
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(side * 10, -xLen / 2);
    ctx.lineTo(-side * 3, xLen * 0.14);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(-side * 10, xLen * 0.36, 8.5, 11, -side * 0.25, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#8b95a1";
  ctx.beginPath(); ctx.arc(0, xLen * 0.02, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Occasional metallic glint on the next tool only — sparse, brief,
  // travelling along the steel; no outline, no strobe. Reduced motion
  // makes it rarer, softer and stationary.
  const target = view.guidance ? glintTargetTool(view.stage) : null;
  if (target) {
    const slotIndex = target === "scalpel" ? 0 : target === "forceps" ? 1 : 2;
    const g = glintEnvelope(
      t, TOOL_GLINT_PERIOD_S, TOOL_GLINT_ACTIVE_S, slotIndex * 1.7, !!view.reduced,
    );
    if (g.active) {
      const slotY = trayY + slotH * slotIndex;
      const travel = view.reduced ? 0.5 : g.progress;
      const gy = slotY + slotH * (0.14 + travel * 0.72);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(trayX + 8, slotY + 4, trayW - 16, slotH - 8, 10);
      ctx.clip();
      const band = ctx.createLinearGradient(0, gy - slotH * 0.34, 0, gy + slotH * 0.34);
      band.addColorStop(0, "rgba(255,255,255,0)");
      band.addColorStop(0.5, `rgba(255,252,246,${0.34 * g.alpha})`);
      band.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = band;
      ctx.save();
      ctx.translate(cxT, gy);
      ctx.rotate(-0.32);
      ctx.fillRect(-trayW, -slotH * 0.34, trayW * 2, slotH * 0.68);
      ctx.restore();
      // four-point catch of light on the tool itself
      const sparkR = (10 + 9 * Math.sin(g.progress * Math.PI)) * (view.reduced ? 0.7 : 1);
      ctx.strokeStyle = `rgba(255,255,255,${0.95 * g.alpha})`;
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.shadowColor = "rgba(255,214,240,0.95)";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(cxT, gy - sparkR); ctx.lineTo(cxT, gy + sparkR);
      ctx.moveTo(cxT - sparkR * 0.62, gy); ctx.lineTo(cxT + sparkR * 0.62, gy);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${g.alpha})`;
      ctx.beginPath(); ctx.arc(cxT, gy, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * I / II markers flanking the heart once the forceps are taken: two
 * small circles, one each side of the seam, for the two positioning
 * taps in order. I fills with a check after the first tap; after the
 * second both resolve (fill, swell, fade) as the blur cue takes over.
 * Purely visual — canvas under the heart button, never blocking taps.
 */
function drawForcepsMarkers(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, heartR: number,
  t: number, view: SurgeryView,
) {
  const states = forcepsMarkerStates(view.stage, view.forcepsPosition);
  if (states[0] === "hidden") return;
  const age = view.stageAge ?? 0;
  const labels = ["I", "II"];
  for (let i = 0; i < 2; i++) {
    const state = states[i]!;
    const side = i === 0 ? -1 : 1;
    const x = cx + side * heartR * 1.3;
    const y = cy - heartR * 0.1;
    const pop = view.stage === "position"
      ? smooth(0, 0.45, age) : 1;
    const resolve = state === "resolving" ? clamp01(age / 0.9) : 0;
    const alpha = pop * (1 - resolve);
    if (alpha <= 0.01) continue;
    const pulse = state === "next" && !view.reduced
      ? 1 + Math.sin(t * 3.4) * 0.07 : 1;
    const r = Math.max(13, heartR * 0.24) * pulse * (0.7 + 0.3 * pop) * (1 + resolve * 0.35);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (state === "next") {
      ctx.strokeStyle = "rgba(255,143,171,0.4)";
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(x, y, r + 3.5, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = state === "done" || state === "resolving"
      ? "rgba(255,46,136,0.5)" : "rgba(20,2,10,0.55)";
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = state === "waiting"
      ? "rgba(255,214,232,0.45)" : "rgba(255,214,232,0.92)";
    ctx.lineWidth = 1.8;
    ctx.shadowColor = "rgba(255,46,136,0.75)";
    ctx.shadowBlur = state === "next" ? 12 : 5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = state === "waiting" ? "rgba(255,240,247,0.55)" : "#fff0f7";
    ctx.font = `600 ${Math.round(r * 0.82)}px ui-rounded, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(labels[i]!, x, y + 0.5);
    if (state === "done" || state === "resolving") {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x - r * 0.42, y + r * 0.52);
      ctx.lineTo(x - r * 0.12, y + r * 0.78);
      ctx.lineTo(x + r * 0.46, y + r * 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * Hold cue after the two positioning taps: a slight blur over the
 * heart — two soft ghost outlines whose focus alternates sides every
 * 650ms, the long-press threshold itself — suggesting sustained
 * pressure with no text and no progress ring. Stops the moment the
 * stage changes, and pauses while a failure's rapid heartbeat runs.
 * Reduced motion keeps the 650ms cadence as a gentle opacity swap.
 */
function drawHoldBlur(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, heartR: number,
  view: SurgeryView,
) {
  if (view.stage !== "longpress" || view.rapid) return;
  const age = view.stageAge ?? 0;
  const settle = smooth(0.15, 0.75, age);
  if (settle <= 0.01) return;
  const { left, right } = blurAlternation(age * 1000);
  const ghosts: [number, number][] = [[-1, left], [1, right]];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.1);
  for (const [side, weight] of ghosts) {
    const offset = view.reduced ? 0 : side * heartR * 0.075;
    ctx.save();
    ctx.translate(offset, heartR * 0.02);
    ctx.scale(1.045, 1.045);
    try { ctx.filter = `blur(${Math.max(3, heartR * 0.07)}px)`; } catch { /* shadow fallback */ }
    ctx.strokeStyle = `rgba(255,150,190,${0.34 * weight * settle})`;
    ctx.lineWidth = Math.max(3, heartR * 0.06);
    ctx.shadowColor = "rgba(255,92,168,0.8)";
    ctx.shadowBlur = heartR * 0.16;
    heartBodyPath(ctx, heartR);
    ctx.stroke();
    ctx.restore();
  }
  // pressure ghost along the seam, breathing with the same swap
  const seamWeight = Math.max(left, right);
  ctx.save();
  try { ctx.filter = `blur(${Math.max(4, heartR * 0.1)}px)`; } catch { /* ignore */ }
  ctx.fillStyle = `rgba(255,190,215,${0.16 * seamWeight * settle})`;
  ctx.beginPath();
  ctx.ellipse(0, heartR * 0.08, heartR * 0.2, heartR * 0.82, 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawEcg(
  ctx: CanvasRenderingContext2D, W: number, H: number,
  beatPhase: number, beatPeriod: number, flatAmt: number, pulse: number,
) {
  const y0 = H - 30;
  const width = W * 0.68;
  ctx.save();
  ctx.strokeStyle = "rgba(255,143,171,0.16)";
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(10, y0); ctx.lineTo(10 + width, y0); ctx.stroke();
  ctx.strokeStyle = `rgba(255,92,168,${0.65 + pulse * 0.3})`;
  ctx.lineWidth = 2;
  ctx.shadowColor = "rgba(255,46,136,0.8)";
  ctx.shadowBlur = 8;
  ctx.beginPath();
  const pxPerSec = 130;
  for (let x = 0; x <= width; x += 3) {
    // time ago for this point of the trace; spacing stretches as beats slow
    const ago = (width - x) / pxPerSec;
    const ph = (((beatPhase - ago / beatPeriod) % 1) + 1) % 1;
    let y = 0;
    if (ph > 0.8 && ph < 0.9) y = -4 * Math.sin(((ph - 0.8) / 0.1) * Math.PI); // P wave
    if (ph >= 0.95 && ph < 0.985) y = 5; // Q dip
    if (ph >= 0.985 || ph < 0.03) {
      const u = ph >= 0.985 ? (ph - 0.985) / 0.045 : (ph + 0.015) / 0.045;
      y = -30 * Math.sin(clamp01(u) * Math.PI); // R spike, synced to the beep
    }
    if (ph >= 0.03 && ph < 0.08) y = 8 * Math.sin(((ph - 0.03) / 0.05) * Math.PI); // S
    if (ph > 0.2 && ph < 0.38) y = -7 * Math.sin(((ph - 0.2) / 0.18) * Math.PI); // T wave
    y *= 1 - flatAmt;
    if (x === 0) ctx.moveTo(10 + x, y0 + y); else ctx.lineTo(10 + x, y0 + y);
  }
  ctx.stroke();
  // sweep dot at the live edge
  ctx.fillStyle = "rgba(255,214,240,0.95)";
  ctx.beginPath(); ctx.arc(10 + width, y0, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/* ================= the astral plane ================= */

/**
 * Stage 4 astral journey scenery: drift trail, constellation clusters,
 * inward approach spiral, the first fork (rose petals vs pearl rings),
 * branch scenery, then merge orbit as the destination resolves into a
 * tiny planet with a cute house on top. Scenery hue/parallax shift by
 * segment and branch so 160 taps travel somewhere, not in place.
 *
 * Space FX (astralFx.ts, the astral counterpart to the dark room's
 * shimmers/ripples): tapping a star bursts stardust and launches
 * orbital rings with moonlets riding them (extra rings collect
 * one per 20 consecutive correct taps, up to 5 extra); a wrong
 * star flares dull red and breaks the streak.
 * Ambient: drifting nebula wisps, cosmic dust motes, periodic
 * comets, twin pulsar beams sweeping from the destination star,
 * a light pulse travelling the connected trail, and diffraction
 * spikes + orbiting moonlets on the target star.
 */
interface AstralNavView {
  step: number; progress?: number; fork: AstralFork | null; attempts: number;
  wrong: number; wrongAt: number;
  revisit: { branch: AstralFork; taps: number; progress: number } | null; now: number;
  showTargetRings?: boolean;
}
function drawAstral(
  ctx: CanvasRenderingContext2D, W: number, H: number, t: number,
  p: number, pulse: number, pointerX: number, pointerY: number,
  enterQ: number, reduced: boolean,
  nav: AstralNavView = { step: 159, fork: null, attempts: 0, wrong: -1, wrongAt: 0, revisit: null, now: 0 },
  fx: { particles: AstralFxParticle[]; rings: AstralFxRing[] } =
    { particles: [], rings: [] },
) {
  const cx = W / 2 + pointerX * 10;
  const cy = H * 0.47 + pointerY * 8;
  const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.78);
  bg.addColorStop(0, "#22071c");
  bg.addColorStop(0.5, "#12030e");
  bg.addColorStop(1, "#030104");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Nebula wisps drifting slowly, tinted by branch with violet /
  // cyan / gold variety so space has weather, not just pink fog.
  const nebulaDrift = reduced ? 0.25 : 1;
  for (let i = 0; i < 7; i++) {
    const x = rand(i, 71) * W +
      Math.sin(t * 0.021 * nebulaDrift + i * 1.7) * W * 0.045 +
      pointerX * (6 + i * 2);
    const y = rand(i, 72) * H +
      Math.cos(t * 0.017 * nebulaDrift + i * 2.3) * H * 0.03 +
      pointerY * (4 + i);
    const rr = Math.min(W, H) * (0.2 + rand(i, 73) * 0.32) *
      (1 + 0.06 * Math.sin(t * 0.11 + i * 2.1));
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
    const branchTint = nav.revisit?.branch ?? nav.fork;
    const alpha = 0.045 + rand(i, 74) * 0.05;
    const tint = branchTint === "pearl"
      ? (i % 3 === 0 ? `rgba(140,220,255,${alpha})`
        : i % 3 === 1 ? `rgba(196,214,255,${alpha})`
        : `rgba(167,139,250,${alpha})`)
      : branchTint === "rose"
        ? (i % 3 === 0 ? `rgba(255,209,102,${alpha * 0.8})`
          : i % 3 === 1 ? `rgba(255,64,110,${alpha + 0.01})`
          : `rgba(192,38,211,${alpha})`)
        : (i % 4 === 0 ? `rgba(103,232,249,${alpha * 0.75})`
          : i % 4 === 1 ? `rgba(167,139,250,${alpha})`
          : i % 4 === 2 ? `rgba(255,209,102,${alpha * 0.65})`
          : `rgba(255,46,136,${alpha})`);
    g.addColorStop(0, tint);
    g.addColorStop(1, "rgba(255,46,136,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill();
  }

  // dim undiscovered constellations
  for (let c = 0; c < 6; c++) {
    const baseX = (0.08 + rand(c, 81) * 0.84) * W;
    const baseY = (0.08 + rand(c, 82) * 0.8) * H;
    if (Math.hypot(baseX - cx, baseY - cy) < Math.min(W, H) * 0.24) continue;
    const pts: [number, number][] = [];
    const n = 4 + Math.floor(rand(c, 83) * 3);
    for (let i = 0; i < n; i++) {
      pts.push([
        baseX + (rand(c * 10 + i, 84) - 0.5) * W * 0.16 + pointerX * (4 + c),
        baseY + (rand(c * 10 + i, 85) - 0.5) * H * 0.16 + pointerY * (3 + c),
      ]);
    }
    ctx.strokeStyle = "rgba(255,182,224,0.14)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
    pts.forEach(([x, y], i) => {
      const tw = 0.5 + 0.5 * Math.sin(t * 1.4 + c * 7 + i * 2.1);
      ctx.fillStyle = `rgba(255,214,240,${0.22 + tw * 0.3})`;
      ctx.beginPath(); ctx.arc(x, y, 1.4 + rand(c * 10 + i, 86) * 1.6, 0, Math.PI * 2); ctx.fill();
    });
  }

  // parallax star streaks rushing past as she approaches
  const speed = reduced ? 0.25 : 1;
  for (let i = 0; i < 150; i++) {
    const ang = rand(i, 91) * Math.PI * 2;
    const depth = 0.25 + rand(i, 92) * 0.75;
    const cycle = (rand(i, 93) + p * depth * 1.6 + t * 0.008 * depth * speed) % 1;
    const rad = Math.pow(cycle, 1.7) * Math.max(W, H) * 0.72;
    const x = cx + Math.cos(ang) * rad + pointerX * depth * 18;
    const y = cy + Math.sin(ang) * rad * 0.82 + pointerY * depth * 14;
    if (rad < Math.min(W, H) * 0.05) continue;
    const streak = (2 + cycle * cycle * 46 * (0.25 + p)) * depth * speed;
    ctx.strokeStyle = `rgba(255,214,240,${0.12 + cycle * 0.55})`;
    ctx.lineWidth = 0.8 + cycle * 1.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * streak, y + Math.sin(ang) * streak * 0.82);
    ctx.stroke();
  }

  // Cosmic dust motes drifting and twinkling with parallax.
  for (let i = 0; i < ASTRAL_DUST_COUNT; i++) {
    const mote = astralDustMote(i, reduced ? t * 0.25 : t, W, H);
    ctx.fillStyle = `hsla(${300 + (i % 5) * 18}, 90%, 88%, ${mote.alpha})`;
    ctx.beginPath();
    ctx.arc(
      mote.x + pointerX * mote.depth * 12,
      mote.y + pointerY * mote.depth * 9,
      mote.radiusPx, 0, Math.PI * 2,
    );
    ctx.fill();
  }

  // Comets: periodic shooting stars with tapered glowing tails.
  if (!reduced) {
    for (let seed = 1; seed <= 2; seed++) {
      const comet = astralCometState(t, seed, W, H);
      if (!comet) continue;
      const tailX = comet.x - comet.dx * comet.tailPx;
      const tailY = comet.y - comet.dy * comet.tailPx;
      const grad = ctx.createLinearGradient(tailX, tailY, comet.x, comet.y);
      grad.addColorStop(0, "rgba(167,220,255,0)");
      grad.addColorStop(0.7, `rgba(196,230,255,${0.35 * comet.alpha})`);
      grad.addColorStop(1, `rgba(255,255,255,${0.9 * comet.alpha})`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.shadowColor = "rgba(167,220,255,0.9)";
      ctx.shadowBlur = 10 * comet.alpha;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(comet.x, comet.y);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = `rgba(255,255,255,${comet.alpha})`;
      ctx.beginPath(); ctx.arc(comet.x, comet.y, 2.1, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Journey constellation: connected trail through this segment's
  // tapped stars, next star pulsing with the heartbeat, decoys dim,
  // wrong star flashing. Hints strengthen with attempts (guide line).
  const seg = segmentForStep(nav.step);
  const effectiveStep = nav.revisit ? 85 + nav.revisit.taps : nav.step;
  const effectiveFork = nav.revisit?.branch ?? nav.fork;
  const houseReady = nav.step >= ASTRAL_HOUSE_STEP && !nav.revisit;
  if (!houseReady || enterQ === 0) {
    const wrongAge = nav.now - nav.wrongAt;
    const toPx = (pt: { x: number; y: number }): [number, number] => [pt.x * W, pt.y * H];
    const posAt = (step: number) => nav.revisit
      ? branchPosition(nav.revisit.branch, Math.max(0, Math.min(ASTRAL_BRANCH_TAPS - 1, step - 85)))
      : astralTargetPosition(step, nav.fork);

    // fork scenery: two arcs diverging from centre, rose vs pearl
    if (nav.step >= 78 && nav.step <= ASTRAL_FORK_STEP && !nav.revisit) {
      const forkGlow = smooth(78, ASTRAL_FORK_STEP, nav.step);
      for (const choice of ["rose", "pearl"] as AstralFork[]) {
        const [fx, fy] = toPx(FORK_POSITIONS[choice]);
        ctx.strokeStyle = choice === "rose"
          ? `rgba(255,92,140,${0.25 + forkGlow * 0.5})`
          : `rgba(210,226,255,${0.25 + forkGlow * 0.5})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 9]);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.quadraticCurveTo((cx + fx) / 2, Math.min(cy, fy) - H * 0.12, fx, fy);
        ctx.stroke();
        ctx.setLineDash([]);
        const r = 12 + pulse * 7;
        const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, r * 4.5);
        g.addColorStop(0, choice === "rose" ? "rgba(255,214,228,0.95)" : "rgba(240,246,255,0.95)");
        g.addColorStop(0.35, choice === "rose" ? "rgba(255,64,110,0.5)" : "rgba(170,196,255,0.45)");
        g.addColorStop(1, "rgba(255,92,168,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(fx, fy, r * 4.5, 0, Math.PI * 2); ctx.fill();
        if (choice === "rose") {
          // petal ring
          ctx.fillStyle = "rgba(255,120,165,0.85)";
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2 + t * 0.25;
            ctx.beginPath();
            ctx.ellipse(fx + Math.cos(ang) * 17, fy + Math.sin(ang) * 17, 8, 4.5, ang, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          // pearl rings
          ctx.strokeStyle = "rgba(226,238,255,0.8)";
          ctx.lineWidth = 1.6;
          for (const rr of [13, 21, 30]) {
            ctx.beginPath(); ctx.arc(fx, fy, rr + pulse * 2, 0, Math.PI * 2); ctx.stroke();
          }
        }
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(fx, fy, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    }

    if (nav.step !== ASTRAL_FORK_STEP || nav.revisit) {
      // decoys (clusters/branch/revisit only)
      astralDecoyPositions(effectiveStep, effectiveFork).forEach((pos, i) => {
        const [x, y] = toPx(pos);
        const isWrong = nav.wrong === 100 + i && wrongAge < 0.8;
        const tw = 0.5 + 0.5 * Math.sin(t * 1.3 + i * 2.4);
        ctx.fillStyle = isWrong
          ? "rgba(127,29,58,0.9)"
          : `rgba(255,214,240,${0.28 + tw * 0.3})`;
        ctx.beginPath();
        ctx.arc(x, y, isWrong ? 3.4 : 2.2, 0, Math.PI * 2);
        ctx.fill();
      });
      // connected trail: this segment's already-tapped stars
      const trailFrom = nav.revisit ? 85 : seg.from;
      const trailTo = effectiveStep;
      if (trailTo > trailFrom) {
        ctx.strokeStyle = effectiveFork === "pearl" && (seg.id === "branch" || nav.revisit)
          ? "rgba(214,230,255,0.9)" : "rgba(255,214,240,0.9)";
        ctx.lineWidth = 2;
        ctx.shadowColor = effectiveFork === "pearl" ? "rgba(150,180,255,0.9)" : "rgba(255,46,136,0.9)";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        for (let stp = trailFrom; stp < trailTo; stp++) {
          const [x, y] = toPx(posAt(stp));
          if (stp === trailFrom) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
        for (let stp = trailFrom; stp < trailTo; stp++) {
          const [x, y] = toPx(posAt(stp));
          ctx.fillStyle = "rgba(255,240,247,0.9)";
          ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
          if (effectiveFork === "rose" && (seg.id === "branch" || nav.revisit) && stp % 5 === 0) {
            ctx.fillStyle = "rgba(255,120,165,0.55)";
            for (let k = 0; k < 5; k++) {
              const ang = (k / 5) * Math.PI * 2 + stp;
              ctx.beginPath();
              ctx.ellipse(x + Math.cos(ang) * 8, y + Math.sin(ang) * 8, 5, 2.8, ang, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          if (effectiveFork === "pearl" && (seg.id === "branch" || nav.revisit) && stp % 10 === 0) {
            ctx.strokeStyle = "rgba(226,238,255,0.5)";
            ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.stroke();
          }
        }
      }
      // Energy pulse travelling the connected trail from the
      // segment's first star to the latest, so the constellation
      // she has drawn feels alive.
      if (trailTo > trailFrom + 1) {
        const trailPts: [number, number][] = [];
        for (let stp = trailFrom; stp < trailTo; stp++) {
          trailPts.push(toPx(posAt(stp)));
        }
        let trailLen = 0;
        for (let j = 1; j < trailPts.length; j++) {
          trailLen += Math.hypot(
            trailPts[j]![0] - trailPts[j - 1]![0],
            trailPts[j]![1] - trailPts[j - 1]![1],
          );
        }
        if (trailLen > 8) {
          const pulseU = reduced ? 1 : (t * 0.13) % 1;
          let remaining = trailLen * pulseU;
          let px = trailPts[0]![0];
          let py = trailPts[0]![1];
          for (let j = 1; j < trailPts.length; j++) {
            const [ax, ay] = trailPts[j - 1]!;
            const [bx, by] = trailPts[j]!;
            const segLen = Math.hypot(bx - ax, by - ay);
            if (remaining <= segLen) {
              const u = segLen > 0 ? remaining / segLen : 0;
              px = ax + (bx - ax) * u;
              py = ay + (by - ay) * u;
              break;
            }
            remaining -= segLen;
            px = bx; py = by;
          }
          const fade = reduced ? 0.35 : Math.sin(Math.PI * pulseU);
          const pg = ctx.createRadialGradient(px, py, 0, px, py, 16);
          pg.addColorStop(0, `rgba(255,255,255,${0.85 * fade})`);
          pg.addColorStop(0.4, effectiveFork === "pearl"
            ? `rgba(170,196,255,${0.45 * fade})`
            : `rgba(255,143,171,${0.45 * fade})`);
          pg.addColorStop(1, "rgba(255,92,168,0)");
          ctx.fillStyle = pg;
          ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.fill();
        }
      }
      // Special star: pulsing with the heartbeat and orbiting
      // its journey anchor (the tapper rings centre here).
      if (!houseReady) {
        const specialPos = astralSpecialStarPosition({
          step: nav.step, fork: nav.fork, timeSec: nav.now,
          viewportWidth: W, viewportHeight: H, reduced,
          revisitBranch: nav.revisit?.branch ?? null,
          revisitTaps: nav.revisit?.progress ?? 0,
        });
        const [x, y] = toPx(specialPos);
        if (nav.showTargetRings) {
          ctx.save();
          ctx.strokeStyle = "rgba(255,214,240,0.55)";
          ctx.lineWidth = 1;
          for (const ring of APPROACH_TARGET_RINGS) {
            ctx.beginPath();
            ctx.arc(x, y, approachTargetDiameterPx(ring.diameterPercent, W) / 2, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }
        // Lit star signs orbit the special star, one glyph
        // per stacking +1%.
        const litSigns = astralLitSigns(
          nav.revisit ? ASTRAL_TOTAL_TAPS : (nav.progress ?? nav.step));
        litSigns.forEach((sign, i) => {
          const ang = (i / Math.max(1, litSigns.length)) * Math.PI * 2 +
            (reduced ? 0 : t * 0.35);
          const orbitR = 34 + pulse * 4;
          ctx.fillStyle = "rgba(255,209,102,0.92)";
          ctx.font = "700 13px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(sign.glyph,
            x + Math.cos(ang) * orbitR, y + Math.sin(ang) * orbitR * 0.72);
        });
        if (nav.attempts >= 2 && trailTo > trailFrom) {
          const [x0, y0] = toPx(posAt(trailTo - 1));
          ctx.strokeStyle = `rgba(255,182,224,${0.3 + pulse * 0.4})`;
          ctx.lineWidth = 1.4;
          ctx.setLineDash([5, 7]);
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke();
          ctx.setLineDash([]);
        }
        const r = 7 + pulse * 5;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
        g.addColorStop(0, "rgba(255,240,247,0.9)");
        g.addColorStop(0.3, effectiveFork === "pearl" && (seg.id === "branch" || nav.revisit)
          ? "rgba(170,196,255,0.5)" : "rgba(255,143,171,0.5)");
        g.addColorStop(1, "rgba(255,92,168,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r * 5, 0, Math.PI * 2); ctx.fill();
        if (effectiveFork === "rose" && (seg.id === "branch" || nav.revisit)) {
          ctx.fillStyle = "rgba(255,140,180,0.9)";
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2 + t * 0.4;
            ctx.beginPath();
            ctx.ellipse(x + Math.cos(ang) * (10 + pulse * 3), y + Math.sin(ang) * (10 + pulse * 3), 7, 4, ang, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (effectiveFork === "pearl" && (seg.id === "branch" || nav.revisit)) {
          ctx.strokeStyle = `rgba(226,238,255,${0.55 + pulse * 0.4})`;
          ctx.lineWidth = 1.6;
          for (const rr of [11, 18]) {
            ctx.beginPath(); ctx.arc(x, y, rr + pulse * 3, 0, Math.PI * 2); ctx.stroke();
          }
        }
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `rgba(255,214,240,${0.5 + pulse * 0.5})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x, y, r + 7 + pulse * 7, 0, Math.PI * 2);
        ctx.stroke();
        // Diffraction spikes slowly rotating + two moonlets
        // orbiting the target star on a tilted ring.
        const spikeAng = reduced ? 0.4 : t * 0.22;
        const spikeLen = r * (2.6 + pulse * 1.1);
        ctx.strokeStyle = `rgba(255,240,247,${0.35 + pulse * 0.4})`;
        ctx.lineWidth = 1.3;
        ctx.lineCap = "round";
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const ang = spikeAng + (k / 4) * Math.PI * 2;
          ctx.moveTo(x + Math.cos(ang) * r * 0.7, y + Math.sin(ang) * r * 0.7);
          ctx.lineTo(x + Math.cos(ang) * spikeLen, y + Math.sin(ang) * spikeLen);
        }
        ctx.stroke();
        ctx.strokeStyle = `rgba(255,214,240,${0.18 + pulse * 0.16})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(x, y, r + 16 + pulse * 4, (r + 16 + pulse * 4) * 0.38, -0.42, 0, Math.PI * 2);
        ctx.stroke();
        for (let k = 0; k < 2; k++) {
          const ang = (reduced ? k * Math.PI : t * (0.9 - k * 0.35) + k * Math.PI);
          const orbitR = r + 16 + pulse * 4;
          const mx = x + Math.cos(ang) * orbitR * Math.cos(-0.42) -
            Math.sin(ang) * orbitR * 0.38 * Math.sin(-0.42);
          const my = y + Math.cos(ang) * orbitR * Math.sin(-0.42) +
            Math.sin(ang) * orbitR * 0.38 * Math.cos(-0.42);
          ctx.fillStyle = k === 0
            ? "rgba(255,240,247,0.95)" : "rgba(196,230,255,0.9)";
          ctx.beginPath(); ctx.arc(mx, my, 2 - k * 0.5, 0, Math.PI * 2); ctx.fill();
        }
        if (nav.attempts >= 4) {
          ctx.fillStyle = "rgba(255,240,247,0.95)";
          ctx.font = "700 13px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(String(effectiveStep + 1), x, y - r - 16);
        }
      }
    }
  }

  const planetR = lerp(3.5, Math.min(W, H) * 0.3, Math.pow(p, 1.25)) * (1 + enterQ * 2.6);
  // Destination star brightens through the approach; the planet itself
  // resolves across the 24 merge taps (steps 135–159).
  const resolve = nav.revisit ? 0 : smooth(135, ASTRAL_HOUSE_STEP, nav.step);

  // Twin pulsar beams sweeping from the destination star as it
  // brightens, fading as the planet resolves over them.
  const pulsar = astralPulsarStrength(p, resolve);
  if (pulsar > 0.02) {
    const beamAng = (reduced ? 0.7 : t * 0.35) + 0.7;
    const beamLen = Math.max(W, H) * 0.62;
    for (const side of [0, Math.PI]) {
      const ang = beamAng + side;
      const spread = 0.055 + pulse * 0.012;
      const grad = ctx.createLinearGradient(
        cx, cy, cx + Math.cos(ang) * beamLen, cy + Math.sin(ang) * beamLen,
      );
      grad.addColorStop(0, `rgba(255,240,247,${0.34 * pulsar})`);
      grad.addColorStop(0.35, `rgba(196,220,255,${0.14 * pulsar})`);
      grad.addColorStop(1, "rgba(167,139,250,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(
        cx + Math.cos(ang - spread) * beamLen,
        cy + Math.sin(ang - spread) * beamLen,
      );
      ctx.lineTo(
        cx + Math.cos(ang + spread) * beamLen,
        cy + Math.sin(ang + spread) * beamLen,
      );
      ctx.closePath();
      ctx.fill();
    }
  }

  if (resolve < 1) {
    const starR = lerp(4, Math.min(W, H) * 0.05, p) * (1 + pulse * 0.14);
    const a = (1 - resolve) * (0.22 + Math.min(0.78, nav.step / ASTRAL_HOUSE_STEP));
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, starR * 7);
    g.addColorStop(0, `rgba(255,244,249,${0.95 * a})`);
    g.addColorStop(0.22, `rgba(255,143,171,${0.7 * a})`);
    g.addColorStop(1, "rgba(255,92,168,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, starR * 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(255,214,240,${0.75 * a})`;
    ctx.lineWidth = 1.4;
    const flare = starR * (4.2 + pulse * 1.1);
    ctx.beginPath();
    ctx.moveTo(cx - flare, cy); ctx.lineTo(cx + flare, cy);
    ctx.moveTo(cx, cy - flare); ctx.lineTo(cx, cy + flare);
    ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.beginPath(); ctx.arc(cx, cy, starR * 0.62, 0, Math.PI * 2); ctx.fill();
  }

  if (resolve > 0) {
    ctx.save();
    ctx.globalAlpha = resolve;
    drawTinyPlanet(ctx, cx, cy, planetR, t, pulse, enterQ);
    ctx.restore();
  }

  // Tap FX on top of the scenery: orbital rings + stardust.
  drawAstralFx(ctx, fx, nav.now, reduced);

  if (enterQ > 0) {
    const hx = cx;
    const hy = cy - planetR - planetR * 0.1;
    const R = Math.max(W, H) * enterQ * 0.9;
    const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, R);
    g.addColorStop(0, `rgba(255,240,247,${0.96 * enterQ})`);
    g.addColorStop(0.5, `rgba(255,182,224,${0.8 * enterQ})`);
    g.addColorStop(1, "rgba(255,143,171,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
}

/**
 * Astral tap FX: orbital rings expanding from the tapped star
 * (tilted ellipses, a moonlet riding each ring) and stardust —
 * grains plus four-point diffraction sparkles — swirling out
 * and fading. Prunes finished particles/rings in place.
 */
function drawAstralFx(
  ctx: CanvasRenderingContext2D,
  fx: { particles: AstralFxParticle[]; rings: AstralFxRing[] },
  now: number, reduced: boolean,
) {
  for (let i = fx.rings.length - 1; i >= 0; i--) {
    const ring = fx.rings[i]!;
    const state = astralRingState(ring, now - ring.at);
    if (state.done) {
      fx.rings.splice(i, 1);
      continue;
    }
    if (state.alpha <= 0.004) continue;
    const rx = state.radiusPx;
    const ry = rx * 0.38;
    ctx.save();
    ctx.strokeStyle = ring.wrong
      ? `hsla(348, 72%, 52%, ${state.alpha})`
      : `hsla(${ring.hue}, 95%, 84%, ${state.alpha})`;
    ctx.lineWidth = ring.wrong ? 1.6 : 1.4;
    ctx.shadowColor = ring.wrong
      ? "rgba(190,30,60,0.8)" : `hsla(${ring.hue}, 95%, 72%, 0.85)`;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.ellipse(ring.x, ring.y, rx, ry, ring.tilt, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (!ring.wrong) {
      // Moonlet riding the ring.
      const ang = (reduced ? 0.8 : (now - ring.at) * 2.6) + ring.tilt * 3;
      const mx = ring.x + Math.cos(ang) * rx * Math.cos(ring.tilt) -
        Math.sin(ang) * ry * Math.sin(ring.tilt);
      const my = ring.y + Math.cos(ang) * rx * Math.sin(ring.tilt) +
        Math.sin(ang) * ry * Math.cos(ring.tilt);
      ctx.fillStyle = `hsla(${ring.hue}, 95%, 92%, ${Math.min(1, state.alpha + 0.25)})`;
      ctx.beginPath(); ctx.arc(mx, my, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  for (let i = fx.particles.length - 1; i >= 0; i--) {
    const particle = fx.particles[i]!;
    const age = now - particle.at;
    if (age > particle.life) {
      fx.particles.splice(i, 1);
      continue;
    }
    if (age < 0) continue;
    const pos = astralParticlePosition(particle, age);
    const alpha = Math.max(0, Math.min(0.95, pos.alpha));
    if (alpha <= 0.01) continue;
    if (particle.sparkle) {
      const len = particle.size * (3.4 + alpha * 2.4);
      const ang = particle.phase + (reduced ? 0 : age * 1.7);
      ctx.strokeStyle = `hsla(${particle.hue}, 95%, 90%, ${alpha})`;
      ctx.lineWidth = 1.1;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = ang + (k / 4) * Math.PI * 2;
        ctx.moveTo(pos.x, pos.y);
        ctx.lineTo(pos.x + Math.cos(a) * len, pos.y + Math.sin(a) * len);
      }
      ctx.stroke();
      ctx.fillStyle = `hsla(${particle.hue}, 95%, 96%, ${alpha})`;
      ctx.beginPath(); ctx.arc(pos.x, pos.y, particle.size * 0.55, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = `hsla(${particle.hue}, 92%, 84%, ${alpha})`;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTinyPlanet(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number,
  t: number, pulse: number, enterQ: number,
) {
  const halo = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 1.9);
  halo.addColorStop(0, "rgba(255,143,171,0.34)");
  halo.addColorStop(1, "rgba(255,92,168,0)");
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, r * 1.9, 0, Math.PI * 2); ctx.fill();

  const body = ctx.createRadialGradient(cx - r * 0.38, cy - r * 0.42, r * 0.12, cx, cy, r * 1.12);
  body.addColorStop(0, "#ffd6e8");
  body.addColorStop(0.42, "#ff8fab");
  body.addColorStop(0.78, "#c94f86");
  body.addColorStop(1, "#6d1f4d");
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  for (let i = 0; i < 9; i++) {
    const x = cx + (rand(i, 101) - 0.5) * r * 1.6;
    const y = cy + (rand(i, 102) - 0.28) * r * 1.5;
    const rr = r * (0.1 + rand(i, 103) * 0.2);
    ctx.fillStyle = i % 3 === 0 ? "rgba(126,219,166,0.34)" : "rgba(160,40,95,0.28)";
    ctx.beginPath();
    ctx.ellipse(x, y, rr, rr * 0.62, rand(i, 104) * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 7; i++) {
    const x = cx + (rand(i, 111) - 0.5) * r * 1.5;
    const y = cy + (rand(i, 112) - 0.2) * r * 1.4;
    const rr = r * (0.045 + rand(i, 113) * 0.07);
    ctx.fillStyle = "rgba(120,30,75,0.35)";
    ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,230,242,0.4)";
    ctx.lineWidth = Math.max(1, r * 0.012);
    ctx.beginPath(); ctx.arc(x, y, rr, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();
  }
  const night = ctx.createLinearGradient(cx - r, cy, cx + r, cy + r * 0.4);
  night.addColorStop(0.55, "rgba(30,4,28,0)");
  night.addColorStop(1, "rgba(30,4,28,0.55)");
  ctx.fillStyle = night;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();

  ctx.strokeStyle = `rgba(255,214,240,${0.55 + pulse * 0.2})`;
  ctx.lineWidth = Math.max(1.2, r * 0.018);
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.95, Math.PI * 1.85); ctx.stroke();

  /* the little house: height ≈ 1/10 of the planet diameter (= r/5) */
  const houseH = r * 0.2;
  const houseW = houseH * 1.05;
  const baseY = cy - r + houseH * 0.06;
  ctx.save();
  ctx.translate(cx, baseY);
  const hg = ctx.createRadialGradient(0, -houseH * 0.5, 0, 0, -houseH * 0.5, houseH * 1.7);
  hg.addColorStop(0, `rgba(255,209,102,${0.4 + pulse * 0.18 + enterQ * 0.4})`);
  hg.addColorStop(1, "rgba(255,209,102,0)");
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(0, -houseH * 0.5, houseH * 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff1e6";
  ctx.beginPath();
  ctx.roundRect(-houseW / 2, -houseH * 0.62, houseW, houseH * 0.62, houseH * 0.05);
  ctx.fill();
  ctx.fillStyle = "rgba(201,79,134,0.18)";
  ctx.fillRect(houseW * 0.18, -houseH * 0.62, houseW * 0.32, houseH * 0.62);
  ctx.fillStyle = "#a85a72";
  ctx.fillRect(houseW * 0.24, -houseH * 1.02, houseW * 0.16, houseH * 0.34);
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.16 + i / 3) % 1;
    ctx.fillStyle = `rgba(255,182,224,${(1 - u) * 0.75})`;
    ctx.beginPath();
    ctx.arc(houseW * 0.32 + Math.sin(t * 1.4 + i * 2) * houseH * 0.08, -houseH * (1.08 + u * 0.55), houseH * (0.045 + u * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#d81b60";
  ctx.beginPath();
  ctx.moveTo(-houseW * 0.66, -houseH * 0.6);
  ctx.lineTo(0, -houseH * 1.06);
  ctx.lineTo(houseW * 0.66, -houseH * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,214,232,0.75)";
  ctx.lineWidth = Math.max(1, houseH * 0.03);
  ctx.beginPath();
  ctx.moveTo(-houseW * 0.66, -houseH * 0.6);
  ctx.lineTo(0, -houseH * 1.06);
  ctx.stroke();
  const doorGlow = 0.75 + pulse * 0.25 + enterQ;
  ctx.fillStyle = `rgba(255,${Math.round(190 + pulse * 40)},110,${Math.min(1, doorGlow)})`;
  ctx.beginPath();
  ctx.roundRect(-houseW * 0.14, -houseH * 0.42, houseW * 0.28, houseH * 0.42, houseH * 0.13);
  ctx.fill();
  ctx.fillStyle = "#7a1042";
  ctx.beginPath(); ctx.arc(houseW * 0.08, -houseH * 0.2, Math.max(1, houseH * 0.025), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffe9a8";
  ctx.beginPath(); ctx.arc(-houseW * 0.3, -houseH * 0.4, houseH * 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#a85a72";
  ctx.lineWidth = Math.max(1, houseH * 0.028);
  ctx.beginPath(); ctx.arc(-houseW * 0.3, -houseH * 0.4, houseH * 0.1, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#ff2e88";
  ctx.beginPath();
  ctx.arc(-houseW * 0.335, -houseH * 0.425, houseH * 0.032, 0, Math.PI * 2);
  ctx.arc(-houseW * 0.265, -houseH * 0.425, houseH * 0.032, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-houseW * 0.37, -houseH * 0.41);
  ctx.lineTo(-houseW * 0.3, -houseH * 0.335);
  ctx.lineTo(-houseW * 0.23, -houseH * 0.41);
  ctx.closePath();
  ctx.fill();
  for (const side of [-1, 1]) {
    const tx = side * houseW * 0.85;
    ctx.strokeStyle = "#7c4a33";
    ctx.lineWidth = Math.max(1.2, houseH * 0.045);
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(tx, 0); ctx.lineTo(tx, -houseH * 0.3); ctx.stroke();
    ctx.fillStyle = side < 0 ? "#ff8fab" : "#7edba6";
    ctx.beginPath(); ctx.arc(tx, -houseH * 0.44, houseH * 0.17, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(tx - houseH * 0.12, -houseH * 0.32, houseH * 0.12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(tx + houseH * 0.12, -houseH * 0.32, houseH * 0.12, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  for (let i = 0; i < 14; i++) {
    const ang = t * 0.22 * (i % 2 ? 1 : -1) + i * 0.9;
    const rr = r * (1.16 + rand(i, 121) * 0.3);
    const x = cx + Math.cos(ang) * rr;
    const y = cy + Math.sin(ang) * rr * 0.42;
    ctx.fillStyle = `rgba(255,214,240,${0.35 + 0.4 * Math.abs(Math.sin(t * 1.8 + i))})`;
    ctx.beginPath(); ctx.arc(x, y, 1.3 + rand(i, 122) * 1.8, 0, Math.PI * 2); ctx.fill();
  }
}
