/**
 * Shimmer upgrade prototype (shared client/server definitions).
 *
 * Currency: bonus progress itself fills the Shimmer meter.
 * Every tapper tap credits its bonus-percent progress (base ×
 * bonus%, soft-ceiling systems in client/src/approachTarget.ts),
 * plus a flat bullseye drop; 1.50 credited bonus-progress =
 * 1 Shimmer (recalibrated from 1.00 when the bonus ceilings
 * rose to +200/+100 and base awards dropped to 0.60×, so
 * minting keeps its pacing), fractional credit carries
 * forever. The streak milestone multiplier (×1.25/×1.5/×2)
 * deliberately does NOT mint Shimmer — it accelerates
 * progress only. Under the reference run (continuous taps,
 * focus-mean aim, 85% roaming bounce hits) cumulative bonus
 * progress reaches 7.5 (= 5 Shimmer) at ~tap 36, so the
 * first 5-Shimmer tier unlocks there, and a full fresh 360
 * approach earns ~71 Shimmer.
 *
 * Six branches × three tiers, costs 5 / 15 / 40 each
 * (60 per branch; Bounce I sockets free with the Prism, so
 * 355 to max every branch ≈ 5½ fresh runs). Each branch's
 * first talent is a skill, acquired by tapping a facet
 * sparkle like the Prism's, clockwise from the top centre
 * (see SKILL_ORDER below), not bought from the tree.
 * plus the Lens at the centre (5): the Prism becomes a lens,
 * revealing the whole talent tree (before it, only each
 * branch's next talent is visible), the value each tap is
 * earning, and the streak (which only ever shows through the
 * Lens). Renamed just "Prism" (Dayne); with the Lens it is
 * the Lens, icon and border upgraded to match.
 * Tiers persist across every reset (resetWorld never touches
 * upgrade_state) and are never required. Bonus ceilings
 * (Dayne: +200/100 zero upgrades, +300/200 max Prism):
 * bounce ceiling +100% at every tier (upgrades reach it
 * faster); bar/frozen/charge ceilings 34/33/33 zero,
 * doubling to 68/66/66 at tier III (tier II raises each
 * partway), with smaller taus so ceilings are approached
 * sooner. Core total: +200% roaming / +100% late zero
 * upgrades, +300% / +200% maxed; astral signs and
 * lava-lamp heat stack up to +10% each on top.
 */

export const UPGRADE_BRANCH_IDS = [
  "bounce", "bar", "frozen", "charge", "shimmer", "ripple",
] as const;
export type UpgradeBranchId = (typeof UPGRADE_BRANCH_IDS)[number];
export type UpgradeTiers = Record<UpgradeBranchId, number> & {
  /** The Lens (centre upgrade): 0 = Prism, 1 = Lens. */
  lens: number;
};
/** Cost of the Lens, the Prism's centre upgrade. */
export const LENS_COST = 5;
export const LENS_DEF = {
  name: "Lens",
  effect: "The Prism becomes a lens: the whole talent tree is revealed (until now only each branch's next talent showed), and you can see the value every tap earns — award, bonus %, Shimmer credit — and your streak.",
} as const;

/** Development default (Dayne): while ILY was being built, the
 *  Lens was on by default for the owner — full tree, earning
 *  values and the streak visible without buying it, and branch
 *  purchases allowed before the sparkle unlock. Nothing was
 *  persisted or charged for the Lens itself. Set false for
 *  release (2027-01-01, dev UI hidden) so the Lens is
 *  earned/fitted as designed for everyone, owner included.
 *  Shared client/server so both agree. */
export const LENS_ON_BY_DEFAULT_DURING_DEVELOPMENT: boolean = false;

export const UPGRADE_COSTS = [5, 15, 40] as const;

/**
 * Skills (Dayne): each branch's first talent — the six
 * centre-ring nodes — is a skill, acquired the same way the
 * Prism is: by tapping its extra-bright rainbow facet
 * sparkle in the world, never from the tree menu. Acquiring
 * the Prism sockets the first skill (Bounce, top centre) to
 * use straight away; each further facet sparkle (appearing
 * once 5 Shimmer is held, spent on tap) sockets the next
 * skill clockwise around the centre ring: Bounce (top) →
 * Bar → Frozen → Charge → Shimmer → Ripple. Branches already
 * past tier I (bought before skills existed) are skipped.
 */
export const SKILL_ORDER: readonly UpgradeBranchId[] = UPGRADE_BRANCH_IDS;
export const SKILL_COST = UPGRADE_COSTS[0];
/** Next skill to unlock clockwise from the top, or null. */
export function nextSkillBranch(
  tiers: UpgradeTiers,
): UpgradeBranchId | null {
  return SKILL_ORDER.find((id) => tiers[id] < 1) ?? null;
}
/** Bonus-progress credit that makes one Shimmer. */
export const BONUS_PROGRESS_PER_SHIMMER = 1.5;
/** Flat extra credit (bonus-progress units) dropped by a
 *  bullseye tap: 0.15 / 1.50 = 0.10 Shimmer. */
export const BULLSEYE_SHIMMER_DROP = 0.15;

export interface UpgradeTierDef {
  name: string;
  effect: string;
}
export interface UpgradeBranchDef {
  id: UpgradeBranchId;
  title: string;
  glyph: string;
  blurb: string;
  tiers: [UpgradeTierDef, UpgradeTierDef, UpgradeTierDef];
}

export const UPGRADE_BRANCHES: readonly UpgradeBranchDef[] = [
  {
    id: "bounce", title: "Bounce", glyph: "●",
    blurb: "The roaming orb, caught more kindly.",
    tiers: [
      { name: "Wider catch", effect: "Bounce hit radius 2.4× → 3.0× orb radius." },
      { name: "Keen bounce", effect: "Bounce ceiling +100% approached faster: half-ceiling at ~17 consecutive hits (was ~24); +33% at 10 hits." },
      { name: "Rainbow trail", effect: "Bounce half-ceiling at ~12 consecutive hits; +67% at 20 hits (was +44%). The orb leaves a rainbow trail." },
    ],
  },
  {
    id: "bar", title: "Bar", glyph: "▭",
    blurb: "The border combo bar, held longer.",
    tiers: [
      { name: "Longer grace", effect: "Combo grace hold ×1.5 (bottom 1s→1.5s, sides 2s→3s, top 3s→4.5s)." },
      { name: "Slow drain", effect: "Combo decay rate ×0.65; bar bonus ceiling +34% → +51%." },
      { name: "Bright bar", effect: "Bar bonus ceiling +51% → +68%, approached faster: ~+66% at a full bar held, toward +68%." },
    ],
  },
  {
    id: "frozen", title: "Frozen", glyph: "◎",
    blurb: "Satellite ripples, sooner and deeper.",
    tiers: [
      { name: "Early satellites", effect: "Frozen satellite every 15 streak taps (was 20); scoring satellites uncapped toward the +33% ceiling." },
      { name: "Sixth satellite", effect: "Sixth satellite drawn (visual cap 5 → 6); frozen bonus ceiling +33% → +50%." },
      { name: "Deep freeze", effect: "Frozen bonus ceiling +50% → +66%, approached faster: ~+54% at 5 satellites." },
    ],
  },
  {
    id: "charge", title: "Charge", glyph: "✦",
    blurb: "Merged taps charge the ripple harder.",
    tiers: [
      { name: "Fast charge", effect: "Each merged tap adds +1 extra charge weight." },
      { name: "Higher charge", effect: "Charge bonus ceiling +33% → +50%, approached faster." },
      { name: "Overcharge", effect: "Charge bonus ceiling +50% → +66%, approached much faster: ~+57% by charge 150." },
    ],
  },
  {
    id: "shimmer", title: "Shimmer", glyph: "❀",
    blurb: "More leaves, brighter, harvested at the top.",
    tiers: [
      { name: "More leaves", effect: "Tap shimmer ejection ×1.5." },
      { name: "Bright leaves", effect: "Tap shimmers ×1.5 brighter and ×1.15 larger." },
      { name: "Top harvest", effect: "Shimmer earnings ×1.25; leaves collect on the branch in the corner." },
    ],
  },
  {
    id: "ripple", title: "Ripple", glyph: "◐",
    blurb: "The held ripple reaches further.",
    tiers: [
      { name: "Longer merge", effect: "Ripple hold/merge window +150ms at every bar height (350→500ms empty, 1600→1750ms full)." },
      { name: "Longer reach", effect: "Ripple max travel ×1.25 (¼ → 5⁄16 of screen height)." },
      { name: "Wider holes", effect: "Award-ring gaps 2.5% → 3.5% of circumference for ripple bounce (45.5% open)." },
    ],
  },
] as const;

export function emptyUpgradeTiers(): UpgradeTiers {
  return {
    bounce: 0, bar: 0, frozen: 0, charge: 0, shimmer: 0, ripple: 0,
    lens: 0,
  };
}

export function normalizeUpgradeTiers(raw: unknown): UpgradeTiers {
  const tiers = emptyUpgradeTiers();
  if (raw && typeof raw === "object") {
    for (const id of UPGRADE_BRANCH_IDS) {
      const value = (raw as Record<string, unknown>)[id];
      tiers[id] = Math.min(3, Math.max(0, Math.floor(Number(value) || 0)));
    }
    tiers.lens = Math.min(1, Math.max(0,
      Math.floor(Number((raw as Record<string, unknown>).lens) || 0)));
  }
  return tiers;
}

export interface UpgradeEffects {
  bounceHitRadiusMultiplier: number;
  /** Bounce soft-ceiling tau (consecutive hits); ceiling is
   *  always +100%, upgrades approach it faster. */
  bounceTauHits: number;
  bounceTrail: boolean;
  barGraceMultiplier: number;
  barDecayMultiplier: number;
  /** Bar soft ceiling percent: 34 zero, 51 at II, 68 at III. */
  barCeilingPercent: number;
  barTauUnits: number;
  frozenStepTaps: number;
  /** Drawn satellite cap (scoring satellites are uncapped). */
  frozenVisualMax: number;
  /** Frozen soft ceiling percent: 33 zero, 50 at II, 66 at III. */
  frozenCeilingPercent: number;
  frozenTauSatellites: number;
  chargeWeightBonusPerMergedTap: number;
  /** Charge soft ceiling percent: 33 zero, 50 at II, 66 at III. */
  chargeCeilingPercent: number;
  chargeTau: number;
  shimmerCountMultiplier: number;
  shimmerAlphaMultiplier: number;
  shimmerSizeMultiplier: number;
  shimmerEarningsMultiplier: number;
  rippleHoldBonusMs: number;
  rippleReachMultiplier: number;
  rippleRingGapFraction: number;
  /** Lens owned: full tree + earning values visible. */
  lens: boolean;
}

export function upgradeEffects(tiers: UpgradeTiers): UpgradeEffects {
  return {
    bounceHitRadiusMultiplier: tiers.bounce >= 1 ? 3 : 2.4,
    bounceTauHits: tiers.bounce >= 3 ? 18 : tiers.bounce >= 2 ? 25 : 35,
    bounceTrail: tiers.bounce >= 3,
    barGraceMultiplier: tiers.bar >= 1 ? 1.5 : 1,
    barDecayMultiplier: tiers.bar >= 2 ? 0.65 : 1,
    barCeilingPercent: tiers.bar >= 3 ? 68 : tiers.bar >= 2 ? 51 : 34,
    barTauUnits: tiers.bar >= 3 ? 45 : tiers.bar >= 2 ? 70 : 90,
    frozenStepTaps: tiers.frozen >= 1 ? 15 : 20,
    frozenVisualMax: tiers.frozen >= 2 ? 6 : 5,
    frozenCeilingPercent: tiers.frozen >= 3 ? 66 : tiers.frozen >= 2 ? 50 : 33,
    frozenTauSatellites: tiers.frozen >= 3 ? 3 : tiers.frozen >= 2 ? 4.5 : 6,
    chargeWeightBonusPerMergedTap: tiers.charge >= 1 ? 1 : 0,
    chargeCeilingPercent: tiers.charge >= 3 ? 66 : tiers.charge >= 2 ? 50 : 33,
    chargeTau: tiers.charge >= 3 ? 75 : tiers.charge >= 2 ? 110 : 150,
    shimmerCountMultiplier: tiers.shimmer >= 1 ? 1.5 : 1,
    shimmerAlphaMultiplier: tiers.shimmer >= 2 ? 1.5 : 1,
    shimmerSizeMultiplier: tiers.shimmer >= 2 ? 1.15 : 1,
    shimmerEarningsMultiplier: tiers.shimmer >= 3 ? 1.25 : 1,
    rippleHoldBonusMs: tiers.ripple >= 1 ? 150 : 0,
    rippleReachMultiplier: tiers.ripple >= 2 ? 1.25 : 1,
    rippleRingGapFraction: tiers.ripple >= 3 ? 0.035 : 0.025,
    lens: tiers.lens >= 1,
  };
}

/**
 * Shimmer credit (in hundredths) one tap earns: its
 * bonus-percent progress, plus the bullseye drop, scaled by
 * the Shimmer branch earnings multiplier. Callers pass
 * `bonusProgress` (base × bonus%) so the streak milestone
 * multiplier never mints Shimmer; without it, the credit
 * falls back to award − base. Outside-ring taps (base 0,
 * award 0) earn nothing.
 */
export function shimmerCreditHundredths(args: {
  baseAward: number;
  award: number;
  bonusProgress?: number;
  earningsMultiplier?: number;
}): number {
  const bonusProgress = Math.max(0,
    args.bonusProgress ?? (args.award - args.baseAward));
  const drop = args.baseAward >= 1.8 ? BULLSEYE_SHIMMER_DROP : 0;
  return Math.round(
    ((bonusProgress + drop) / BONUS_PROGRESS_PER_SHIMMER) *
      (args.earningsMultiplier ?? 1) * 100,
  );
}

export interface UpgradePacing {
  /** Reference-run taps to first afford a 5-Shimmer tier. */
  firstUnlockTap: number;
  /** Shimmer earned over one fresh 360 reference run. */
  shimmerPerRun: number;
  /** Reference taps for the whole approach, zero upgrades. */
  tapsPerRun: number;
  /** Total cost to max every branch. */
  totalCost: number;
  /** Fresh runs to max everything at reference earnings. */
  runsToMaxAll: number;
}

/**
 * Pacing audit mirroring approachTarget's reference run:
 * continuous taps, focus-mean base 0.846/tap (0.60 base
 * scale), charge weight 3/tap, frozen scoring satellites
 * per 20 uncapped, soft ceilings bar 34/tau 90 (combo capped
 * at 160 plus streak overflow), frozen 33/tau 6, charge
 * 33/tau 150, bounce ceiling 100/tau 35 at its exact 85%
 * hit-rate expectation (~+13.8% while roaming, progress
 * 14–118), streak milestones ×1.25/×1.5/×2 at 50/100/200.
 * Zero upgrades throughout, so earnings are the un-upgraded
 * baseline. Shimmer credit is bonus-percent progress only —
 * milestones move progress, not the meter — at 1.50
 * bonus-progress per Shimmer: first tier ~tap 36, ~71
 * Shimmer per fresh run, ~5.1 runs to max all 360.
 */
export function upgradePacing(): UpgradePacing {
  const meanBase = 0.846;
  const soft = (ceiling: number, raw: number, tau: number) =>
    raw <= 0 ? 0 : Math.min(ceiling,
      Math.round(ceiling * (1 - Math.exp(-raw / tau))));
  // Exact geometric-run expectation of the bounce ceiling at
  // an 85% hit rate (approachTarget.expectedBouncePercent).
  const bounceDecay = Math.exp(-1 / 35);
  const expectedBounce = 100 * 0.85 *
    (1 - (0.15 * bounceDecay) / (1 - 0.85 * bounceDecay));
  let progress = 0;
  let taps = 0;
  let credit = 0;
  let firstUnlockTap = 0;
  // Dark-room tap scale x2 (Dayne, 2027-01-01): base and every
  // tap-count factor double in the dark room only, so the
  // reference run halves (~194 -> ~97 taps, first tier ~tap
  // 18) while Shimmer minted per full run is unchanged.
  const scale = 2;
  while (progress < 360 && taps < 10000) {
    taps += 1;
    const scaledTaps = taps * scale;
    const roaming = progress >= 14 && progress < 118;
    const percent =
      (roaming ? expectedBounce : 0) +
      soft(34, Math.min(160, scaledTaps) +
        Math.max(0, scaledTaps - 160), 90) +
      soft(33, Math.floor(scaledTaps / 20), 6) +
      soft(33, 3 * scaledTaps - 1, 150);
    const milestone = scaledTaps >= 200 ? 2 : scaledTaps >= 100 ? 1.5
      : scaledTaps >= 50 ? 1.25 : 1;
    const bonusProgress = meanBase * scale * percent / 100;
    credit += bonusProgress;
    if (!firstUnlockTap &&
        credit >= UPGRADE_COSTS[0] * BONUS_PROGRESS_PER_SHIMMER) {
      firstUnlockTap = taps;
    }
    progress += Math.round(
      (meanBase * scale + bonusProgress) * milestone * 100) / 100;
  }
  // Bounce I sockets free with the Prism; the other five
  // skills cost SKILL_COST per facet sparkle.
  const totalCost = UPGRADE_BRANCH_IDS.length *
    (UPGRADE_COSTS[1] + UPGRADE_COSTS[2]) +
    (UPGRADE_BRANCH_IDS.length - 1) * SKILL_COST + LENS_COST;
  const shimmerEarned = credit / BONUS_PROGRESS_PER_SHIMMER;
  return {
    firstUnlockTap,
    shimmerPerRun: Math.floor(shimmerEarned),
    tapsPerRun: taps,
    totalCost,
    runsToMaxAll: totalCost / shimmerEarned,
  };
}
