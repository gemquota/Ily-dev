/**
 * Accuracy-weighted opening approach target.
 *
 * The accepted outer diameter is 75% of the scene/viewport width.
 * Half the rings (Dayne): the bullseye plus three rings spaced
 * evenly between it and the current largest ring — four centred
 * circles whose radii step evenly by 12.25% of width from the
 * tiny bullseye (diameter 1.5%) to the outer ring (75%):
 * diameters 1.5 / 26 / 50.5 / 75% of width (every second ring
 * of the previous seven-ring scheme). Awards are
 * approach-progress units; the triple-30 required totals are
 * unchanged.
 *
 * Soft ceilings (Dayne: "Build soft-cap scaling", then
 * "increase to +200/100 and +300/200"): each of the four
 * bonus systems saturates exponentially toward a ceiling —
 * percent = round(ceiling × (1 − e^(−raw/tau))) — so a
 * sustained streak keeps paying more, approaching the
 * ceiling without a hard plateau jump, and streak
 * milestones multiply the whole award. Zero upgrades the
 * core ceilings sum to +200% roaming (bounce hit) / +100%
 * late (no bounce): bounce 100 + bar 34 + frozen 33 +
 * charge 33. Max Prism doubles the bar/frozen/charge
 * ceilings (68/66/66) and reaches every ceiling faster,
 * for +300% roaming / +200% late (server/src/upgrades.ts).
 * Astral signs and lava-lamp heat still stack up to +10%
 * each on top where they apply. Base awards are rebalanced
 * to 0.60× the old flat +3 / +1.1 / +0.5 / +0.2 (keyboard
 * +1): +1.80 / +0.66 / +0.30 / +0.12, keyboard +0.60, so
 * the much larger bonus percents keep overall pacing —
 * early taps pay less, built-up streaks pay far more:
 *
 *   award = base × (1 + bonusPercent/100) × milestone, to
 *   hundredths, bonusPercent = bounce + bar + frozen + charge
 *   (+ signs / lamp where they apply), each read after this
 *   tap lands, where (zero upgrades)
 *   - bounce: ceiling +100%, tau 35 consecutive target hits
 *     on the roaming bouncy orb / special star / firefly
 *     (within the bounce radius; keyboard counts; a thrown
 *     ball hitting the other dot counts too): +3% on the
 *     first hit, +25% at 10, +44% at 20, +76% at 50; 0 on
 *     a miss (which resets the count) or outside roaming;
 *   - border bar: ceiling +34%, tau 90 raw units (combo
 *     units capped at the full 160, plus streak taps past
 *     160 as overflow): +14% at 50 units, +28% at a full
 *     bar, approaching +34% held longer;
 *   - frozen satellites: ceiling +33%, tau 6 scoring
 *     satellites (one per 20 streak taps; only the drawn
 *     satellites cap, 5 or 6 with Frozen II): +5% for the
 *     first, +19% at 5, +27% at 10;
 *   - ripple charge: ceiling +33%, tau 150 charge above 1:
 *     +11% at charge 60, +21% at 150, +29% at 300;
 *   - streak milestones: the whole award ×1.25 at a 50-tap
 *     streak, ×1.5 at 100, ×2 at 200 (merged-streak taps; a
 *     broken streak drops straight back to ×1).
 *
 * Outside the outer ring the base is 0, so bonuses and
 * milestones never create progress from a miss. Sustained
 * first-ring taps (base 0.66, continuous streak, no bounce
 * hits) average 0.69/tap over 10 taps, 1.07 over 100, 1.43
 * over 200 and 2.00 over 400 (approachSustainedAverages),
 * bonus +10% / +71% / +89% / +99% on those taps — the
 * average keeps rising toward the +100% late ceiling. The
 * continuous reference run (focus-mean aim, 85% roaming
 * bounce hits) takes ~194 taps for a fresh 360 approach vs
 * 241 old flat (~129 at max Prism); streaks that break
 * early run slower than before on the cut base. Shimmer
 * minting excludes the milestone multiplier and is
 * recalibrated to 1.50 bonus-progress per Shimmer
 * (upgrades.ts), so the Prism economy keeps its pacing
 * despite the larger bonus percents.
 */
export interface ApproachTargetRing {
  /** Centred-circle diameter as a percentage of scene/viewport width. */
  diameterPercent: number;
  /** Progress awarded at or inside this diameter. */
  award: number;
}

/** Innermost first, so the first containing circle wins.
 *  Awards are BASE awards, before the soft-ceiling bonus. */
export const APPROACH_TARGET_RINGS: readonly ApproachTargetRing[] = [
  { diameterPercent: 1.5, award: 1.8 },
  { diameterPercent: 26, award: 0.66 },
  { diameterPercent: 50.5, award: 0.3 },
  { diameterPercent: 75, award: 0.12 },
] as const;

/** Previous flat awards, kept only for the pacing audit. */
export const APPROACH_OLD_RING_AWARDS = [3, 1.1, 0.5, 0.2] as const;
/** Base-award scale vs the old flat awards: 0.60, rebalanced
 *  for the +200/+100 soft ceilings (was 0.81 in the hard-cap
 *  bonus era, 0.6885 under the first soft caps). */
export const APPROACH_BASE_SCALE = 0.6;
/** Keyboard/assistive base award (was flat +1). */
export const APPROACH_KEYBOARD_AWARD = 0.6;
/** Bullseye base award (innermost ring). */
export const APPROACH_BULLSEYE_AWARD = 1.8;

/** Base ring awards plus 0 (outside) and keyboard. */
export const APPROACH_TARGET_AWARDS = [0, 0.12, 0.3, 0.6, 0.66, 1.8] as const;
export type ApproachAward = (typeof APPROACH_TARGET_AWARDS)[number];

/**
 * Dark-room tap scale (Dayne, 2027-01-01: halve the required
 * taps in the dark room only, messages last twice as long).
 * The opening approach handler multiplies the base award AND
 * every tap-count bonus factor (combo units, streak taps,
 * frozen satellites via the scaled streak, charge, consecutive
 * bounce hits) by this scale, so tap N of the dark room pays
 * exactly twice what tap 2N paid before: progress after N taps
 * matches the old progress after 2N taps, the 360-progress
 * choreography and narration thresholds are untouched, and
 * Shimmer minted over a full run is unchanged (twice the
 * credit per tap, half the taps). Astral / rainforest /
 * Wonderland / Caldera / Temple tappers do NOT apply the
 * scale — their required taps are unchanged.
 */
export const DARK_ROOM_TAP_SCALE = 2;

/* -------- soft-ceiling progress bonus (Dayne) -------- */

/** Bounce soft ceiling percent (roaming target hits). The
 *  same at max Prism — upgrades reach it faster (smaller
 *  tau), which is why roaming − late is +100% at both. */
export const APPROACH_BOUNCE_CEILING_PERCENT = 100;
/** Bounce tau: consecutive hits to reach ~63% of ceiling. */
export const APPROACH_BOUNCE_TAU_HITS = 35;
/** Border-bar soft ceiling percent (zero upgrades). */
export const APPROACH_BAR_CEILING_PERCENT = 34;
/** Bar tau: raw combo/overflow units to ~63% of ceiling. */
export const APPROACH_BAR_TAU_UNITS = 90;
/** Frozen-satellite soft ceiling percent (zero upgrades;
 *  scoring satellites uncapped, only drawn ones cap at 5). */
export const APPROACH_FROZEN_CEILING_PERCENT = 33;
/** Frozen tau: scoring satellites to ~63% of ceiling. */
export const APPROACH_FROZEN_TAU_SATELLITES = 6;
/** Ripple-charge soft ceiling percent (zero upgrades). */
export const APPROACH_CHARGE_CEILING_PERCENT = 33;
/** Charge tau: charge above 1 to ~63% of ceiling. */
export const APPROACH_CHARGE_TAU = 150;
/** Core bonus ceiling, late (no bounce), zero upgrades:
 *  bar 34 + frozen 33 + charge 33 = +100%. */
export const APPROACH_LATE_CEILING_PERCENT =
  APPROACH_BAR_CEILING_PERCENT + APPROACH_FROZEN_CEILING_PERCENT +
  APPROACH_CHARGE_CEILING_PERCENT;
/** Core bonus ceiling, roaming (bounce hit), zero upgrades:
 *  +100% late + 100% bounce = +200%. Max Prism doubles the
 *  bar/frozen/charge ceilings: +200% late / +300% roaming. */
export const APPROACH_ROAMING_CEILING_PERCENT =
  APPROACH_LATE_CEILING_PERCENT + APPROACH_BOUNCE_CEILING_PERCENT;

/**
 * Exponential soft ceiling in whole percent:
 * round(ceiling × (1 − e^(−raw/tau))). Approaches the
 * ceiling as raw grows, never exceeds it, and pays
 * diminishing returns from the first unit — no hard-cap
 * plateau jump. Whole percent keeps every term exact and
 * reportable.
 */
export function softCeilingPercent(
  ceilingPercent: number,
  raw: number,
  tau: number,
): number {
  const safeRaw = Math.max(0, raw || 0);
  if (safeRaw <= 0 || ceilingPercent <= 0) return 0;
  const safeTau = Math.max(1e-9, tau || 0);
  return Math.min(
    ceilingPercent,
    Math.round(ceilingPercent * (1 - Math.exp(-safeRaw / safeTau))),
  );
}

/**
 * Expected bounce percent while roaming at a steady hit
 * rate: current-run length given a hit is geometric, so
 * E[ceiling × (1 − e^(−K/tau))] has a closed form. At the
 * reference 85% hit rate and zero-upgrade tau 35 that is
 * ~+13.8% averaged over all roaming taps (misses pay 0);
 * max Prism (tau 18) ~+23.4%.
 */
export function expectedBouncePercent(
  tauHits: number = APPROACH_BOUNCE_TAU_HITS,
  hitRate = 0.85,
  ceilingPercent: number = APPROACH_BOUNCE_CEILING_PERCENT,
): number {
  const p = Math.min(0.999, Math.max(0, hitRate));
  const decay = Math.exp(-1 / Math.max(1e-9, tauHits));
  return ceilingPercent * p *
    (1 - ((1 - p) * decay) / (1 - p * decay));
}

/** Streak milestones: whole-award multiplier by merged-streak
 *  length, highest matching threshold wins. */
export const APPROACH_STREAK_MILESTONES = [
  { streakTaps: 50, multiplier: 1.25 },
  { streakTaps: 100, multiplier: 1.5 },
  { streakTaps: 200, multiplier: 2 },
] as const;

/** Whole-award milestone multiplier for a streak length. */
export function streakMilestoneMultiplier(streakTaps: number): number {
  const streak = Math.max(0, Math.floor(streakTaps) || 0);
  let multiplier = 1;
  for (const milestone of APPROACH_STREAK_MILESTONES) {
    if (streak >= milestone.streakTaps) multiplier = milestone.multiplier;
  }
  return multiplier;
}

export interface ApproachBonusFactors {
  /** Tap hit the roaming bouncy orb / astral special star /
   *  firefly / ember mote / lantern moth (or a thrown ball
   *  hit the other dot). */
  bounceHit: boolean;
  /** Consecutive target hits including this tap (0 on a miss;
   *  a miss resets the count). Drives the bounce soft ceiling. */
  consecutiveBounceHits?: number;
  /** Border combo bar total units, this tap's press included. */
  comboTotal: number;
  /** Merged-streak taps including this tap: drives bar
   *  overflow past 160 and the milestone multiplier. */
  streakTaps?: number;
  /** Scoring frozen satellites on the current streak
   *  (uncapped; the visual count caps separately). */
  frozenCount: number;
  /** Current streak ripple charge, this tap included. */
  charge: number;
  /** Astral star-sign stacks: +1% each (0 in the dark room). */
  signStacks?: number;
  /** Lil' Lava Lamp heat bonus percent, 0..10 (Caldera/Temple). */
  lampPercent?: number;
  /* Upgrade-tier overrides; defaults are the zero-upgrade game.
     Max Prism: bounce tau 18, bar ceiling 68/tau 45, frozen
     ceiling 66/tau 3, charge ceiling 66/tau 75 — core ceilings
     +300% roaming / +200% late. */
  bounceTauHits?: number;
  barCeilingPercent?: number;
  barTauUnits?: number;
  frozenCeilingPercent?: number;
  frozenTauSatellites?: number;
  chargeCeilingPercent?: number;
  chargeTau?: number;
}

export interface ApproachBonus {
  bouncePercent: number;
  barPercent: number;
  frozenPercent: number;
  chargePercent: number;
  /** Astral star-sign stack percent (0 in the dark room). */
  signPercent: number;
  /** Lil' Lava Lamp heat percent (0 outside Caldera/Temple). */
  lampPercent: number;
  /** Sum of the percent factors. Core (bounce+bar+frozen+
   *  charge) approaches coreCeilingPercent; signs/lamp stack
   *  up to +10% each on top where they apply. */
  totalPercent: number;
  /** Core soft ceiling for this tap: +200% roaming / +100%
   *  late at zero upgrades, +300% / +200% at max Prism. */
  coreCeilingPercent: number;
  /** Streak milestone whole-award multiplier (1 / 1.25 / 1.5 / 2). */
  milestoneMultiplier: number;
  /** Streak taps the milestone was read from. */
  streakTaps: number;
  /** Consecutive target hits the bounce bonus was read from. */
  consecutiveBounceHits: number;
  /** (1 + totalPercent/100) × milestoneMultiplier. */
  multiplier: number;
}

/**
 * The soft-ceiling progress bonuses, in whole percent so
 * every term is exact and reportable. Each factor is read
 * after this tap lands: the bar includes this tap's press,
 * and the charge/frozen/streak counts include this tap
 * merged into the streak — the state the tap itself created
 * is what pays. Each core system saturates exponentially
 * toward its ceiling (softCeilingPercent); astral signs
 * (+10%) and lamp heat (+10%) stack on top, bounded by
 * their own systems.
 */
export function approachBonus(factors: ApproachBonusFactors): ApproachBonus {
  const streakTaps = Math.max(0, Math.floor(factors.streakTaps ?? 0) || 0);
  const consecutiveBounceHits = factors.bounceHit
    ? Math.max(1, Math.floor(factors.consecutiveBounceHits ?? 1) || 1)
    : 0;
  const bouncePercent = factors.bounceHit
    ? softCeilingPercent(
        APPROACH_BOUNCE_CEILING_PERCENT,
        consecutiveBounceHits,
        factors.bounceTauHits ?? APPROACH_BOUNCE_TAU_HITS)
    : 0;
  const barCeiling =
    factors.barCeilingPercent ?? APPROACH_BAR_CEILING_PERCENT;
  // Raw bar units: combo capped at a full 160 bar, plus one
  // overflow unit per streak tap past 160 held at full.
  const barRaw = Math.min(160, Math.max(0, factors.comboTotal || 0)) +
    Math.max(0, streakTaps - 160);
  const barPercent = softCeilingPercent(
    barCeiling, barRaw, factors.barTauUnits ?? APPROACH_BAR_TAU_UNITS);
  const frozenCeiling =
    factors.frozenCeilingPercent ?? APPROACH_FROZEN_CEILING_PERCENT;
  const frozenPercent = softCeilingPercent(
    frozenCeiling,
    Math.max(0, Math.floor(factors.frozenCount) || 0),
    factors.frozenTauSatellites ?? APPROACH_FROZEN_TAU_SATELLITES);
  const chargeCeiling =
    factors.chargeCeilingPercent ?? APPROACH_CHARGE_CEILING_PERCENT;
  const chargePercent = softCeilingPercent(
    chargeCeiling,
    Math.max(0, (factors.charge || 0) - 1),
    factors.chargeTau ?? APPROACH_CHARGE_TAU);
  const signPercent = Math.min(10,
    Math.max(0, Math.floor(factors.signStacks ?? 0) || 0));
  const lampPercent = Math.min(10,
    Math.max(0, Math.floor(factors.lampPercent ?? 0) || 0));
  const totalPercent = bouncePercent + barPercent + frozenPercent +
    chargePercent + signPercent + lampPercent;
  const coreCeilingPercent = barCeiling + frozenCeiling + chargeCeiling +
    (factors.bounceHit ? APPROACH_BOUNCE_CEILING_PERCENT : 0);
  const milestoneMultiplier = streakMilestoneMultiplier(streakTaps);
  return {
    bouncePercent,
    barPercent,
    frozenPercent,
    chargePercent,
    signPercent,
    lampPercent,
    totalPercent,
    coreCeilingPercent,
    milestoneMultiplier,
    streakTaps,
    consecutiveBounceHits,
    multiplier: (1 + totalPercent / 100) * milestoneMultiplier,
  };
}

/**
 * Final progress for a tap: base ring award × (1 + bonus%) ×
 * streak milestone, rounded to exact hundredths. A 0 base
 * (outside the outer ring) stays 0 however large the bonus.
 * `bonusProgress` is the bonus-percent part alone (base ×
 * bonus%), deliberately excluding the milestone multiplier:
 * it is what mints Shimmer, so milestone streaks accelerate
 * progress without inflating the upgrade economy.
 */
export function approachAwardWithBonuses(
  baseAward: number,
  factors: ApproachBonusFactors,
): { award: number; bonus: ApproachBonus; bonusProgress: number } {
  const bonus = approachBonus(factors);
  const award = baseAward > 0
    ? Math.round(baseAward * bonus.multiplier * 100) / 100
    : 0;
  const bonusProgress = baseAward > 0
    ? baseAward * bonus.totalPercent / 100
    : 0;
  return { award, bonus, bonusProgress };
}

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

/**
 * Expected award per tap aiming at the centre with Gaussian
 * aim error of `sigmaPercentWidth` (per-axis standard
 * deviation, % of scene width): radial error is Rayleigh, so
 * P(inside radius r) = 1 − exp(−r²/2σ²) per ring zone.
 */
export function approachExpectedAward(
  sigmaPercentWidth: number,
  awards: readonly number[] = APPROACH_TARGET_RINGS.map((ring) => ring.award),
): number {
  const sigma = Math.max(1e-9, sigmaPercentWidth);
  let previousRadius = 0;
  let expected = 0;
  APPROACH_TARGET_RINGS.forEach((ring, i) => {
    const radius = ring.diameterPercent / 2;
    const zoneProbability =
      Math.exp(-(previousRadius ** 2) / (2 * sigma * sigma)) -
      Math.exp(-(radius ** 2) / (2 * sigma * sigma));
    expected += zoneProbability * (awards[i] ?? 0);
    previousRadius = radius;
  });
  return expected;
}

/** Progress is stored to exact hundredths (bonus-multiplied
 *  awards); display still rounds to tenths. */
export function normalizeApproachProgress(progress: number, required: number): number {
  const safeRequired = Math.max(0, required);
  const safeProgress = Number.isFinite(progress) ? progress : 0;
  return Math.min(safeRequired, Math.max(0, Math.round(safeProgress * 100) / 100));
}

export interface ApproachFocusModel {
  label: string;
  /** Gaussian aim-error sigma, % of scene width (0 = perfect). */
  aimSigmaPercentWidth: number;
  progressPerTap: number;
  progressCpsAt5Taps: number;
}

/**
 * Modelled expected BASE award per tap at the accepted 75%
 * outer diameter, aiming at the centre (before the
 * soft-ceiling bonus and milestones). Sigmas are the ones
 * that reproduced the old ring scheme's modelled values;
 * with the halved rings and old flat awards they gave
 * 1.14 / 1.22 / 1.35 / 1.93 (mean 1.41); the 0.60 base
 * scale for the +200/+100 ceilings gives 0.68 / 0.73 /
 * 0.81 / 1.16 (mean 0.85), and the soft-ceiling bonuses
 * plus milestones more than restore sustained pacing
 * (reference run below). Computed from the rings, never
 * hand-typed.
 */
const focusModel = (
  label: string,
  aimSigmaPercentWidth: number,
): ApproachFocusModel => {
  const progressPerTap = aimSigmaPercentWidth === 0
    ? APPROACH_TARGET_RINGS[0]!.award
    : approachExpectedAward(aimSigmaPercentWidth);
  return {
    label,
    aimSigmaPercentWidth,
    progressPerTap,
    progressCpsAt5Taps: progressPerTap * 5,
  };
};

export const APPROACH_FOCUS_MODEL: readonly ApproachFocusModel[] = [
  focusModel("Low focus", 3.6),
  focusModel("Medium focus", 2.1),
  focusModel("High focus", 1.4),
  focusModel("Near-perfect", 0.7),
  focusModel("Literally perfect", 0),
] as const;

export interface ApproachReferenceRun {
  /** Taps for a fresh 360 approach under the old flat awards. */
  oldTaps: number;
  /** Taps under base × soft-ceiling bonus × milestone. */
  newTaps: number;
  /** Mean bonus percent across the new run's taps. */
  meanBonusPercent: number;
  /** Bonus percent at tap 50 (late: bar/frozen/charge). */
  bonusAtTap50: number;
  /** Milestone multiplier at tap 50 (×1.5 under the dark-room scale). */
  milestoneAtTap50: number;
}

export interface ApproachSustainedAverage {
  taps: number;
  /** Cumulative progress over the first `taps` taps. */
  cumulative: number;
  /** Cumulative / taps: keeps rising toward the ceiling. */
  averagePerTap: number;
  /** Bonus percent on tap `taps` itself. */
  bonusPercent: number;
  /** Milestone multiplier on tap `taps` itself. */
  milestoneMultiplier: number;
  /** Progress tap `taps` itself paid. */
  awardAtTap: number;
}

/**
 * Sustained-streak averages (the soft-ceiling report):
 * continuous taps at one base award, streak never breaks,
 * bar fills 1/tap to 160 and holds, frozen scoring
 * satellites collect per 20 streak taps uncapped, charge
 * weight 3/tap (bullseye/first-ring), no bounce hits.
 * First-ring base 0.66: cumulative 6.94 / 106.68 / 286.31 /
 * 801.93 over 10 / 100 / 200 / 400 taps — averages 0.69 /
 * 1.07 / 1.43 / 2.00 per tap, bonus on those taps +10% /
 * +71% / +89% / +99% approaching the +100% late ceiling.
 * Computed from approachAwardWithBonuses, never hand-typed.
 */
export function approachSustainedAverages(
  baseAward: number = APPROACH_TARGET_RINGS[1]!.award,
  checkpoints: readonly number[] = [10, 100, 200, 400],
): ApproachSustainedAverage[] {
  const wanted = new Set(checkpoints);
  const results: ApproachSustainedAverage[] = [];
  let cumulative = 0;
  const last = Math.max(...checkpoints);
  for (let taps = 1; taps <= last; taps += 1) {
    const { award, bonus } = approachAwardWithBonuses(baseAward, {
      bounceHit: false,
      comboTotal: Math.min(160, taps),
      streakTaps: taps,
      frozenCount: Math.floor(taps / 20),
      charge: 3 * taps,
    });
    cumulative = Math.round((cumulative + award) * 100) / 100;
    if (wanted.has(taps)) {
      results.push({
        taps,
        cumulative,
        averagePerTap: cumulative / taps,
        bonusPercent: bonus.totalPercent,
        milestoneMultiplier: bonus.milestoneMultiplier,
        awardAtTap: award,
      });
    }
  }
  return results;
}

/**
 * Pacing audit for the +200/+100 rebalance. Reference run:
 * continuous tapping (streak never breaks, bar fills 1/tap
 * to 160 and holds), aim at the focus-model mean (old flat
 * mean base 1.410/tap, new mean base 0.846/tap), ripple
 * weight 3/tap (the focus model lands in the bullseye/first
 * ring ~99.96% of taps, so charge grows 3/tap), frozen
 * scoring satellites per 20 streak taps uncapped, milestones
 * at streak 50/100/200, and the roaming orb (progress 14–118
 * of 360) hit on 85% of taps, bounce counted at its exact
 * geometric-run expectation (expectedBouncePercent, ~+13.8%
 * averaged over roaming taps). Dark-room tap scale ×2
 * (DARK_ROOM_TAP_SCALE) applies to the base and every
 * tap-count factor, halving the old ~194-tap reference run
 * to ~97 taps vs 255.3 old flat.
 */
export function approachReferenceRun(
  basePerTap?: number,
  oldPerTap?: number,
): ApproachReferenceRun {
  const sigmas = APPROACH_FOCUS_MODEL.slice(0, 4).map(
    (model) => model.aimSigmaPercentWidth,
  );
  const meanBase = basePerTap ??
    sigmas.reduce((sum, sigma) => sum + approachExpectedAward(sigma), 0) / 4;
  const meanOld = oldPerTap ??
    sigmas.reduce(
      (sum, sigma) => sum + approachExpectedAward(sigma, APPROACH_OLD_RING_AWARDS),
      0,
    ) / 4;
  let progress = 0;
  let taps = 0;
  let bonusSum = 0;
  let bonusAtTap50 = 0;
  let milestoneAtTap50 = 1;
  const scale = DARK_ROOM_TAP_SCALE;
  while (progress < 360 && taps < 10000) {
    taps += 1;
    const scaledTaps = taps * scale;
    const roaming = progress >= 14 && progress < 118;
    // 85% bounce-hit rate while roaming, as a fractional term.
    const bonus = approachBonus({
      bounceHit: false,
      comboTotal: Math.min(160, scaledTaps),
      streakTaps: scaledTaps,
      frozenCount: Math.floor(scaledTaps / 20),
      charge: 3 * scaledTaps,
    });
    const totalPercent = bonus.totalPercent +
      (roaming ? expectedBouncePercent() : 0);
    if (taps === 50) {
      bonusAtTap50 = totalPercent;
      milestoneAtTap50 = bonus.milestoneMultiplier;
    }
    bonusSum += totalPercent;
    progress += Math.round(
      meanBase * scale * (1 + totalPercent / 100) *
        bonus.milestoneMultiplier * 100) / 100;
  }
  return {
    oldTaps: 360 / meanOld,
    newTaps: taps,
    meanBonusPercent: bonusSum / taps,
    bonusAtTap50,
    milestoneAtTap50,
  };
}

export type ApproachAwardCounts = Record<string, number>;

export function emptyApproachAwardCounts(): ApproachAwardCounts {
  return Object.fromEntries(APPROACH_TARGET_AWARDS.map((award) => [String(award), 0]));
}

export interface ApproachTelemetry {
  progress: number;
  requiredProgress: number;
  physicalTaps: number;
  /** Final progress awarded by the last tap (base × bonus × milestone). */
  lastAward: number | null;
  /** Base ring award before the soft-ceiling bonus. */
  lastBaseAward?: number | null;
  /** Soft-ceiling bonus breakdown for the last tap. */
  lastBonus?: ApproachBonus | null;
  /** Merged-streak taps after the last tap. */
  lastStreakTaps?: number;
  /** True when the last tap hit the roaming bouncy orb. */
  lastBounceHit?: boolean;
  /** Border combo bar total after the last tap's press. */
  lastComboTotal?: number;
  lastDistancePx: number | null;
  lastDistancePercentWidth: number | null;
  centreX: number | null;
  centreY: number | null;
  viewportWidth: number | null;
  viewportHeight: number | null;
  awardCounts: ApproachAwardCounts;
  keyboardAward: boolean;
  particleTapNumber?: number;
  particleR?: number | null;
  particleCount?: number;
  particleSpawnRadiusMinPx?: number;
  particleSpawnRadiusMaxPx?: number;
  particleUpwardVelocity?: number;
  particleRippleCount?: number;
  /** Combined charge of the ripple this tap fed (streak merge). */
  particleRippleCharge?: number;
  /** True when this tap merged into the previous tap's ripple. */
  particleRippleMerged?: boolean;
  /** Drawn frozen satellite ripples around it (visual cap 5/6;
   *  scoring satellites are uncapped). */
  particleRippleFrozen?: number;
  /** Hold window before release, ms (grows with combo height). */
  particleRippleHoldMs?: number;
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
  /** Shimmer credit (hundredths) the last tap earned. */
  lastShimmerCreditHundredths?: number;
}

export function emptyApproachTelemetry(
  progress = 0,
  requiredProgress = 360,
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
