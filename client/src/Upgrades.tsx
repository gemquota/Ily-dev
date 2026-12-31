import { useEffect, useRef, useState, type CSSProperties } from "react";
import { playPrismAppear, playPrismGet } from "./openingAudio";
import {
  LENS_COST, LENS_DEF, LENS_ON_BY_DEFAULT_DURING_DEVELOPMENT,
  SKILL_COST, UPGRADE_BRANCHES, UPGRADE_COSTS, nextSkillBranch,
  type UpgradeBranchId, type UpgradeTiers,
} from "../../server/src/upgrades";
import {
  PRISM_SHARD_LIFE_SEC, makePrismShardShape,
  prismShardAppearsOnTap, samplePrismShardSpawn,
  shimmerLightFromRotatedNormal, shimmerRotationMatrix,
  type PrismShardSpawn,
} from "./approachParticles";

export { LENS_ON_BY_DEFAULT_DURING_DEVELOPMENT };

/** What the last tap earned — shown once the Prism is a Lens. */
export interface EarningView {
  award: number;
  baseAward: number;
  bonusPercent: number;
  creditHundredths: number;
  streakTaps: number;
  milestoneMultiplier: number;
}

export interface UpgradeStateView {
  balance: number;
  creditHundredths: number;
  lifetimeEarned: number;
  tiers: UpgradeTiers;
  prismUnlocked: boolean;
}

/**
 * Prism — first zone upgrade object, hidden at first
 * (Dayne): no pill, no panel, nothing. Once the first
 * Shimmer has gathered, a prism shard can appear among the
 * shimmers — each counted tap rolls a 5% chance for it to
 * rise with the rainbow shimmers from near the dot (Dayne),
 * tappable for ~9s before it drifts out of reach and later
 * taps roll again — a visually distinct, superior version
 * of them:
 * a large cut crystal of twelve ordered-spectrum faces with
 * a white-hot core and satellite mini-shards, where shimmers
 * are small faint crumpled scraps; tapping it unlocks Prism
 * (persisted server-side) and opens the talent tree: six
 * branches branching from a central prism, three icon nodes
 * each, the outer nodes joined into two triangles — a prism,
 * minimal, icons only. Tap a node for its detail. Before the
 * Lens (centre upgrade, 5 Shimmer) only each branch's next
 * talent is visible; the Lens turns Prism into a lens —
 * Skills (Dayne): each branch's first talent (centre ring)
 * is a skill, acquired the same way as the Prism — tapping
 * its prism shard in the world. Acquiring the
 * Prism sockets Bounce I (top centre) to use straight away;
 * each further prism shard is due once 5 Shimmer is held and
 * appears the same way — 5% per tap, rising from near the
 * dot — socketing the next skill clockwise (Bar, Frozen,
 * Charge, Shimmer, Ripple) for 5 Shimmer. Tier II/III are
 * still bought from the tree.
 * lens icon, aperture border — revealing the whole tree and
 * the value every tap earns. Purchases are server-validated;
 * tiers persist across every reset, never required.
 *
 * One new thing per stage: Prism · Astral Map · Teleporter ·
 * Terrarium · Wonderland · Lil' Lava Lamp · Log · Nothing ·
 * Memory Album.
 */
export const STAGE_OBJECTS = [
  "Prism", "Astral Map", "Teleporter", "Terrarium",
  "Wonderland", "Lil' Lava Lamp", "Log", "Nothing", "Memory Album",
] as const;

/** Branch arm angles (deg, 0 = up, clockwise): six spokes;
 *  alternate outer nodes join into the prism's two triangles. */
const BRANCH_ANGLES: Record<UpgradeBranchId, number> = {
  bounce: 0, bar: 60, frozen: 120,
  charge: 180, shimmer: 240, ripple: 300,
};
/** Node distance from centre, % of the tree's half-size. */
const TIER_RADII = [30, 58, 84] as const;
const RAINBOW =
  "linear-gradient(135deg,#ff5f6d,#ffc371,#f9f871,#7bed9f,#70a1ff,#a55eea)";

function nodePos(branch: UpgradeBranchId, tierIndex: number) {
  const rad = (BRANCH_ANGLES[branch] * Math.PI) / 180;
  const d = (TIER_RADII[tierIndex] ?? 84) / 2; // % of container
  return {
    left: `${50 + Math.sin(rad) * d}%`,
    top: `${50 - Math.cos(rad) * d}%`,
  };
}

/** Lens icon: aperture rings with blade ticks — Prism's
 *  upgraded form, replacing the prism ◆ once the Lens is in. */
export function LensIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true" width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="5.2" />
      {[0, 60, 120, 180, 240, 300].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        return (
          <line
            key={deg}
            x1={12 + Math.sin(rad) * 5.2} y1={12 - Math.cos(rad) * 5.2}
            x2={12 + Math.sin(rad + 0.7) * 10}
            y2={12 - Math.cos(rad + 0.7) * 10}
          />
        );
      })}
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * The prism shard itself: the shimmers' faceted geometry and
 * tumble lighting at superior scale and brightness — twelve
 * ordered-spectrum crystal faces rocking upright (shimmers
 * somersault), hard white creases, a white-hot core diamond,
 * a specular star flash on the face catching the light, and
 * three satellite mini-shards orbiting on a tilted ring.
 * One small canvas, twelve facets: trivial next to the
 * hundreds of shimmers it must stand out from. Reduced
 * motion holds one composed frame.
 */
export function PrismShard() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const shapeRef = useRef(makePrismShardShape());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const shape = shapeRef.current;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)").matches;
    const matrix = new Float64Array(9);
    const light = new Float64Array(3);
    let raf = 0;

    const draw = (nowMs: number) => {
      const t = reduced ? 2.2 : nowMs / 1000;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const size = 96;
      if (canvas.width !== Math.round(size * dpr)) {
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2 + (reduced ? 0 : Math.sin(t * 1.4) * 3);
      const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * 3.1);

      // Diffraction spikes behind the crystal.
      const spikeAngle = reduced ? 0.4 : t * 0.18;
      ctx.strokeStyle = `rgba(255,240,247,${0.16 + pulse * 0.14})`;
      ctx.lineWidth = 1.1;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const angle = spikeAngle + (k / 4) * Math.PI * 2;
        ctx.moveTo(cx + Math.cos(angle) * 16, cy + Math.sin(angle) * 16);
        ctx.lineTo(cx + Math.cos(angle) * (36 + pulse * 5),
          cy + Math.sin(angle) * (36 + pulse * 5));
      }
      ctx.stroke();

      // Crystal facets, painter-sorted far to near, lit by
      // the same model as the shimmers but brighter: near-
      // opaque, lightness to 94 (shimmers cap at 88/0.8).
      const rotX = 0.42 + (reduced ? 0 : Math.sin(t * 0.34) * 0.3);
      const rotY = reduced ? 0.7 : t * 0.55;
      const rotZ = reduced ? 0.12 : Math.sin(t * 0.4) * 0.2;
      shimmerRotationMatrix(rotX, rotY, rotZ, matrix);
      const m0 = matrix[0]!, m1 = matrix[1]!, m2 = matrix[2]!;
      const m3 = matrix[3]!, m4 = matrix[4]!, m5 = matrix[5]!;
      const m6 = matrix[6]!, m7 = matrix[7]!, m8 = matrix[8]!;
      const scale = 31;
      const projected = shape.facets.map((facet) => {
        const points = facet.points.map((point) => ({
          x: cx + (m0 * point[0] + m1 * point[1] + m2 * point[2]) * scale,
          y: cy + (m3 * point[0] + m4 * point[1] + m5 * point[2]) * scale,
          z: m6 * point[0] + m7 * point[1] + m8 * point[2],
        }));
        return {
          facet, points,
          depth: (points[0]!.z + points[1]!.z + points[2]!.z) / 3,
        };
      }).sort((a, b) => a.depth - b.depth);
      const hueDrift = reduced ? 0 : Math.sin(t * 0.3) * 18;
      let bestSpecular = 0;
      let bestX = cx;
      let bestY = cy;
      for (const { facet, points } of projected) {
        const normal = facet.normal;
        shimmerLightFromRotatedNormal(
          m0 * normal[0] + m1 * normal[1] + m2 * normal[2],
          m3 * normal[0] + m4 * normal[1] + m5 * normal[2],
          m6 * normal[0] + m7 * normal[1] + m8 * normal[2],
          light,
        );
        const diffuse = light[0]!;
        const specular = light[1]!;
        const hue = Math.round(190 + facet.hueOffset + hueDrift +
          (light[2]! > 0 ? 36 : 0));
        const lightness = Math.round(Math.min(
          94, 30 + diffuse * 44 + specular * 30));
        ctx.beginPath();
        ctx.moveTo(points[0]!.x, points[0]!.y);
        ctx.lineTo(points[1]!.x, points[1]!.y);
        ctx.lineTo(points[2]!.x, points[2]!.y);
        ctx.closePath();
        ctx.fillStyle = `hsla(${hue}, ${Math.round(94 - specular * 36)}%, ${lightness}%, 0.96)`;
        ctx.fill();
        // Hard crystal creases, brighter than any shimmer's.
        ctx.strokeStyle = `hsla(${hue}, 95%, 93%, 0.55)`;
        ctx.lineWidth = 1;
        ctx.stroke();
        if (specular > bestSpecular) {
          bestSpecular = specular;
          bestX = (points[0]!.x + points[1]!.x + points[2]!.x) / 3;
          bestY = (points[0]!.y + points[1]!.y + points[2]!.y) / 3;
        }
      }

      // White-hot core diamond at the projected apex.
      const apexX = cx + m2 * 0.34 * scale;
      const apexY = cy + m5 * 0.34 * scale;
      const coreGlow = ctx.createRadialGradient(
        apexX, apexY, 0, apexX, apexY, 12 + pulse * 4);
      coreGlow.addColorStop(0, "rgba(255,255,255,0.95)");
      coreGlow.addColorStop(0.4, "rgba(255,240,200,0.45)");
      coreGlow.addColorStop(1, "rgba(255,240,200,0)");
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(apexX, apexY, 12 + pulse * 4, 0, Math.PI * 2);
      ctx.fill();
      const coreR = 3.6 + pulse * 1.2;
      ctx.fillStyle = "rgba(255,255,255,0.97)";
      ctx.beginPath();
      ctx.moveTo(apexX, apexY - coreR * 1.5);
      ctx.lineTo(apexX + coreR, apexY);
      ctx.lineTo(apexX, apexY + coreR * 1.5);
      ctx.lineTo(apexX - coreR, apexY);
      ctx.closePath();
      ctx.fill();

      // Specular star flash, longer-armed than a shimmer's.
      if (bestSpecular > 0.35) {
        const strength = (bestSpecular - 0.35) / 0.65;
        const arm = 10 + strength * 13;
        const angle = reduced ? 0.5 : t * 0.9;
        ctx.strokeStyle =
          `rgba(255,255,255,${0.3 + strength * 0.45})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = angle + (k / 4) * Math.PI * 2;
          ctx.moveTo(bestX, bestY);
          ctx.lineTo(bestX + Math.cos(a) * arm,
            bestY + Math.sin(a) * arm);
        }
        ctx.stroke();
      }

      // Satellite mini-shards orbiting on a tilted ring:
      // four-facet crystals, not sparkle glyphs.
      const satelliteHues = [355, 52, 222];
      for (let k = 0; k < 3; k++) {
        const angle = (reduced ? k * 2.1 : t * 0.85) + k * (Math.PI * 2 / 3);
        const orbitR = 40;
        const sx = cx + Math.cos(angle) * orbitR * Math.cos(-0.42) -
          Math.sin(angle) * orbitR * 0.42 * Math.sin(-0.42);
        const sy = cy + Math.cos(angle) * orbitR * Math.sin(-0.42) +
          Math.sin(angle) * orbitR * 0.42 * Math.cos(-0.42);
        const spin = reduced ? k : t * 2.2 + k * 2.1;
        // Elongated diamond ring, four facets from its centre.
        const ringPts = [0, 1, 2, 3].map((f) => {
          const a = spin + (f / 4) * Math.PI * 2;
          return {
            x: sx + Math.cos(a) * (f % 2 ? 3.4 : 4.6),
            y: sy + Math.sin(a) * (f % 2 ? 6.4 : 4.6),
          };
        });
        for (let f = 0; f < 4; f++) {
          const p0 = ringPts[f]!;
          const p1 = ringPts[(f + 1) % 4]!;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.closePath();
          ctx.fillStyle =
            `hsla(${satelliteHues[k]! + f * 42}, 94%, ${54 + f * 11}%, 0.95)`;
          ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,0.6)";
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }
    };

    if (reduced) {
      draw(0);
      return;
    }
    const frame = (nowMs: number) => {
      raf = requestAnimationFrame(frame);
      draw(nowMs);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-prism-shard="crystal"
      className="relative h-24 w-24"
    />
  );
}

export function UpgradeChrome({
  state,
  soundOn = true,
  lensDevDefault = false,
  earning,
  tapCount,
  pendingCreditHundredths,
  isOwner,
  onOpen,
  onUnlock,
  onUnlockSkill,
  onBuy,
  onDevGrant,
  onDevRefund,
  onDevReset,
  error,
}: {
  state: UpgradeStateView;
  /** Prism shard tinkles follow the global sound toggle. */
  soundOn?: boolean;
  /** Lens is on by development default, not bought (owner). */
  lensDevDefault?: boolean;
  /** Last tap's earning values; visible only with the Lens. */
  earning: EarningView | null;
  /** Counted taps across every tapper layer; each increment
   *  rolls the due prism shard's 5% appearance chance. */
  tapCount: number;
  pendingCreditHundredths: number;
  isOwner: boolean;
  onOpen: () => void;
  onUnlock: () => Promise<void>;
  /** Tap a prism shard: sockets the next skill clockwise. */
  onUnlockSkill: () => Promise<UpgradeBranchId>;
  onBuy: (branch: UpgradeBranchId | "lens") => Promise<void>;
  onDevGrant: () => Promise<void>;
  onDevRefund: () => Promise<void>;
  onDevReset: () => Promise<void>;
  error: string;
}) {
  const [open, setOpen] = useState(false);
  const [buying, setBuying] = useState<UpgradeBranchId | "lens" | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockingSkill, setUnlockingSkill] = useState(false);
  const [selected, setSelected] = useState<
    { branch: UpgradeBranchId; tierIndex: number } | { lens: true }
  >({ branch: "bounce", tierIndex: 0 });
  const totalCredit = state.creditHundredths + pendingCreditHundredths;
  const displayBalance = state.balance + Math.floor(totalCredit / 100);
  const creditFraction = (totalCredit % 100) / 100;
  const totalTiers = UPGRADE_BRANCHES.reduce(
    (sum, branch) => sum + state.tiers[branch.id], 0);
  const lensOwned = state.tiers.lens >= 1;
  const nextSkill = nextSkillBranch(state.tiers);
  const nextSkillDef = UPGRADE_BRANCHES.find((b) => b.id === nextSkill);
  const skillSparkleReady = state.prismUnlocked && nextSkill !== null &&
    displayBalance >= SKILL_COST;
  const affordable = skillSparkleReady ||
    (!lensOwned && displayBalance >= LENS_COST) ||
    UPGRADE_BRANCHES.some((branch) => {
      const tier = state.tiers[branch.id];
      return tier >= 1 && tier < 3 &&
        displayBalance >= (UPGRADE_COSTS[tier] ?? Infinity);
    });
  const leaves = Math.min(9, Math.max(totalTiers, Math.floor(displayBalance / 5)));

  // Prism shard appearance (Dayne): a due shard — the Prism
  // itself once the first Shimmer has gathered, or the next
  // skill once 5 Shimmer is held — has a 5% chance per counted
  // tap to appear with the rainbow shimmers coming from near
  // the dot. It rises with them for PRISM_SHARD_LIFE_SEC,
  // tappable the whole climb; untapped it drifts out of reach
  // and later taps roll again. No fixed corner, no pop-in.
  const shardKey = !state.prismUnlocked
    ? (displayBalance >= 1 || totalTiers > 0 ? "prism" : null)
    : skillSparkleReady && nextSkill ? `skill-${nextSkill}` : null;
  const [shard, setShard] = useState<{
    key: string; spawn: PrismShardSpawn; bornAt: number;
  } | null>(null);
  const shardBusyRef = useRef(false);
  shardBusyRef.current = unlocking || unlockingSkill;
  const lastTapCountRef = useRef(tapCount);
  useEffect(() => {
    const delta = tapCount - lastTapCountRef.current;
    lastTapCountRef.current = tapCount;
    if (delta <= 0 || !shardKey) return;
    if (shard?.key === shardKey) return;
    for (let i = 0; i < delta; i++) {
      if (prismShardAppearsOnTap(Math.random())) {
        setShard({
          key: shardKey,
          spawn: samplePrismShardSpawn(),
          bornAt: Date.now(),
        });
        // The shard tinkles as it appears among the shimmers.
        if (soundOn) playPrismAppear();
        break;
      }
    }
  }, [tapCount, shardKey, shard, soundOn]);
  // A shard for a key that is no longer due (unlocked, next
  // skill moved on, balance spent) leaves at once.
  useEffect(() => {
    if (shard && shard.key !== shardKey) setShard(null);
  }, [shard, shardKey]);
  // Expiry: out of reach after its climb, unless it is being
  // tapped right then — unlocking holds it in place.
  useEffect(() => {
    if (!shard) return;
    const id = window.setInterval(() => {
      if (
        Date.now() - shard.bornAt >= PRISM_SHARD_LIFE_SEC * 1000 &&
        !shardBusyRef.current
      ) {
        setShard((cur) => (cur === shard ? null : cur));
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [shard]);
  const shardRisen = shard !== null && shard.key === shardKey;

  const buy = async (branch: UpgradeBranchId | "lens") => {
    setBuying(branch);
    try { await onBuy(branch); } finally { setBuying(null); }
  };
  const unlock = async () => {
    if (unlocking) return;
    if (soundOn) playPrismGet();
    setUnlocking(true);
    try {
      await onUnlock();
      setSelected({ branch: "bounce", tierIndex: 0 });
      setOpen(true);
    } catch { /* error surfaces beside the shard */ }
    finally { setUnlocking(false); }
  };
  const unlockSkill = async () => {
    if (unlockingSkill) return;
    if (soundOn) playPrismGet();
    setUnlockingSkill(true);
    try {
      const branch = await onUnlockSkill();
      setSelected({ branch, tierIndex: 0 });
      setOpen(true);
    } catch { /* error surfaces beside the shard */ }
    finally { setUnlockingSkill(false); }
  };

  // The prism shard, shared by the Prism itself and by each
  // facet that sockets the next skill clockwise: a superior
  // crystal among the rainbow shimmers, never a glyph. It
  // spawns near the dot (scene centre, where the shimmers
  // spawn) and rises with them; only rendered once its 5%
  // per-tap roll has landed.
  const facetSparkle = (
    label: string, dataAttr: string, busy: boolean,
    onTap: () => void,
  ) => shard && (
    <div data-tap-combo="exclude">
      <button
        type="button"
        aria-label={label}
        data-prism-sparkle={dataAttr}
        data-prism-shard-state="risen"
        disabled={busy}
        onClick={onTap}
        className="ily-prism-shard-rise fixed z-[70] flex h-24 w-24 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        style={{
          left: `calc(50% + ${shard.spawn.offsetXPx - 48}px)`,
          top: `calc(46% + ${shard.spawn.offsetYPx - 48}px)`,
          "--shard-drift-x": `${shard.spawn.driftXPx}px`,
          animationPlayState: busy ? "paused" : "running",
        } as CSSProperties}
      >
        <span
          aria-hidden="true"
          className="ily-prism-halo absolute inset-0 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(255,255,255,0.5) 0%, rgba(255,209,102,0.38) 26%, rgba(255,46,136,0.34) 48%, rgba(112,161,255,0.24) 66%, transparent 74%)",
          }}
        />
        <PrismShard />
      </button>
      {error && (
        <p
          role="alert"
          className="fixed left-1/2 top-[58%] z-[71] w-40 -translate-x-1/2 rounded-2xl bg-[#c2185b]/85 px-3 py-2 text-center text-xs font-semibold text-white"
        >{error}</p>
      )}
    </div>
  );

  // Hidden at first: nothing at all until the first Shimmer
  // gathers, then only the prism shard once its 5% per-tap
  // roll lands and it rises from near the dot — no pill, no
  // numbers, no hint of what it is until it is tapped.
  if (!state.prismUnlocked) {
    if (!shardRisen) return null;
    return facetSparkle(
      "Tap the prism shard",
      "locked", unlocking, () => void unlock());
  }

  const selLens = "lens" in selected;
  const selBranch = UPGRADE_BRANCHES.find(
    (b) => !selLens && b.id === selected.branch) ?? UPGRADE_BRANCHES[0]!;
  const selTier = state.tiers[selBranch.id];
  const selTierIndex = selLens ? 0 : selected.tierIndex;
  const selDef = selBranch.tiers[selTierIndex]!;
  const selCost = UPGRADE_COSTS[selTierIndex] ?? 0;
  const selState = selTierIndex < selTier
    ? "owned"
    : selTierIndex === selTier ? "next" : "locked";
  const selAffordable = selState === "next" && displayBalance >= selCost;

  return (
    <div data-tap-combo="exclude">
      {shardRisen && nextSkillDef && facetSparkle(
        `Tap the prism shard to socket the ${nextSkillDef.title} skill: ${nextSkillDef.tiers[0].name}, for ${SKILL_COST} Shimmer`,
        `skill-${nextSkillDef.id}`, unlockingSkill,
        () => void unlockSkill())}
      <button
        type="button"
        aria-label={`${lensOwned ? "Lens" : "Prism"} upgrades: ${displayBalance} Shimmer, ${totalTiers} of 18 tiers${lensDevDefault ? ", Lens on by default during development" : lensOwned ? ", Lens fitted" : ""}${shardRisen && nextSkillDef ? `, a prism shard has risen to socket the ${nextSkillDef.title} skill` : affordable ? ", an upgrade is affordable" : ""}`}
        aria-haspopup="dialog"
        data-shimmer-balance={displayBalance}
        data-shimmer-credit={creditFraction.toFixed(2)}
        data-upgrade-tiers={totalTiers}
        data-next-skill={nextSkill ?? ""}
        data-skill-sparkle={shardRisen ? "risen" : skillSparkleReady ? "ready" : "waiting"}
        data-lens={lensDevDefault ? "dev-default" : lensOwned ? "owned" : "locked"}
        data-last-award={lensOwned && earning ? earning.award.toFixed(2) : ""}
        data-last-bonus-percent={lensOwned && earning ? earning.bonusPercent : ""}
        data-last-shimmer-credit={lensOwned && earning
          ? (earning.creditHundredths / 100).toFixed(2) : ""}
        onClick={() => { onOpen(); setOpen(true); }}
        className={`fixed bottom-safe-offset-4 left-3 z-[70] mb-12 flex min-h-11 items-center gap-2 rounded-full border bg-black/75 py-1.5 pl-3 pr-3.5 backdrop-blur transition active:scale-95 ${
          lensOwned
            ? "border-[#ffd166] shadow-[0_0_0_2px_rgba(0,0,0,0.85),0_0_0_4px_rgba(255,209,102,0.85),0_0_26px_rgba(255,209,102,0.55)]"
            : affordable
              ? "border-[#ff2e88] shadow-[0_0_22px_rgba(255,46,136,0.65)]"
              : "border-pink-300/40 shadow-[0_0_14px_rgba(255,46,136,0.3)]"
        }`}
      >
        <span aria-hidden="true" className="relative flex items-end text-[#ffd166]">
          {lensOwned ? <LensIcon size={22} /> : (
            <span className="text-lg leading-none" style={{
              background: RAINBOW,
              WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
            }}>◆</span>
          )}
          {leaves > 0 && (
            <span className="absolute -right-2 -top-1 text-[9px] leading-none text-pink-200">
              {"✿".repeat(Math.min(3, leaves))}
            </span>
          )}
        </span>
        <span className="text-left leading-tight">
          <span className="block font-display text-sm font-black tabular-nums text-pink-50">
            {displayBalance} Shimmer
          </span>
          <span className="block h-1 w-16 overflow-hidden rounded-full bg-white/15">
            <span
              className="block h-full rounded-full bg-gradient-to-r from-[#ff8fbc] to-[#ffd166]"
              style={{ width: `${Math.round(creditFraction * 100)}%` }}
            />
          </span>
          {lensOwned && earning && (
            <span className="mt-0.5 block text-[10px] font-bold tabular-nums text-[#ffd166]">
              +{earning.award.toFixed(2)} · +{earning.bonusPercent}% · +{(earning.creditHundredths / 100).toFixed(2)}❀
            </span>
          )}
        </span>
        {affordable && (
          <span aria-hidden="true" className="ily-beat text-xs font-black text-[#ffd166]">✦</span>
        )}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[86] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center"
          role="dialog" aria-modal="true"
          aria-label={`${lensOwned ? "Lens" : "Prism"} upgrades`}
        >
          <button
            type="button" aria-label={`Close ${lensOwned ? "Lens" : "Prism"} upgrades`}
            onClick={() => setOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default"
          />
          <div className={`ily-rise relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border bg-[#0d040c]/95 p-5 pb-safe text-pink-50 sm:rounded-3xl sm:p-6 ${
            lensOwned
              ? "border-[#ffd166]/80 shadow-[0_0_0_2px_rgba(0,0,0,0.9),0_0_0_4px_rgba(255,209,102,0.55),0_0_40px_rgba(255,209,102,0.35)]"
              : "border-white/10"
          }`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
                  {lensOwned ? (
                    <span aria-hidden="true" className="text-[#ffd166]">
                      <LensIcon size={26} />
                    </span>
                  ) : (
                    <span aria-hidden="true" style={{
                      background: RAINBOW, WebkitBackgroundClip: "text",
                      backgroundClip: "text", color: "transparent",
                    }}>◆</span>
                  )}
                  {lensOwned ? "Lens" : "Prism"}
                  {lensOwned && (
                    <span className="rounded-full border border-[#ffd166]/70 px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.18em] text-[#ffd166]">
                      upgraded
                    </span>
                  )}
                </h2>
                <p role="status" className="mt-0.5 text-sm font-bold text-pink-100">
                  {displayBalance} Shimmer · meter {creditFraction.toFixed(2)}/1.00 ·
                  {" "}{totalTiers}/18
                </p>
              </div>
              <button
                type="button" aria-label={`Close ${lensOwned ? "Lens" : "Prism"} upgrades`}
                onClick={() => setOpen(false)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-xl font-bold transition active:scale-90"
              >✕</button>
            </div>
            {error && (
              <p role="alert" className="mt-3 rounded-2xl bg-[#c2185b]/25 px-4 py-2.5 text-sm font-semibold">
                {error}
              </p>
            )}

            {/* Talent tree: six icon branches from the central
                prism/lens, outer nodes joined into two triangles.
                Before the Lens only owned + next talents show;
                beyond-next nodes are faint placeholders. */}
            <div
              className="relative mx-auto mt-2 aspect-square w-full max-w-[400px]"
              role="group"
              aria-label={`${lensOwned ? "Lens" : "Prism"} talent tree`}
              data-prism-tree="true"
              data-tree-revealed={lensOwned ? "full" : "next-only"}
            >
              <svg
                aria-hidden="true" viewBox="0 0 200 200"
                className="absolute inset-0 h-full w-full"
              >
                <defs>
                  <linearGradient id="ily-prism-line" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#ff5f6d" />
                    <stop offset="35%" stopColor="#f9f871" />
                    <stop offset="65%" stopColor="#7bed9f" />
                    <stop offset="100%" stopColor="#a55eea" />
                  </linearGradient>
                </defs>
                {/* The prism: two triangles through alternate
                    outer nodes. */}
                <polygon
                  points="100,16 172.7,142 27.3,142"
                  fill="rgba(255,46,136,0.05)"
                  stroke="url(#ily-prism-line)" strokeOpacity="0.55"
                  strokeWidth="1.2"
                />
                <polygon
                  points="172.7,58 100,184 27.3,58"
                  fill="none"
                  stroke="url(#ily-prism-line)" strokeOpacity="0.35"
                  strokeWidth="1.2"
                />
                {/* Branch spokes, lit as far as they are socketed. */}
                {UPGRADE_BRANCHES.map((branch) => {
                  const rad = (BRANCH_ANGLES[branch.id] * Math.PI) / 180;
                  const tier = state.tiers[branch.id];
                  const litTo = tier === 0 ? 12
                    : (TIER_RADII[tier - 1] ?? 84);
                  return (
                    <g key={branch.id}>
                      <line
                        x1="100" y1="100"
                        x2={100 + Math.sin(rad) *
                          (lensOwned || tier >= 3 ? 84
                            : (TIER_RADII[tier] ?? 84))}
                        y2={100 - Math.cos(rad) *
                          (lensOwned || tier >= 3 ? 84
                            : (TIER_RADII[tier] ?? 84))}
                        stroke="rgba(255,214,232,0.16)" strokeWidth="1.4"
                      />
                      <line
                        x1="100" y1="100"
                        x2={100 + Math.sin(rad) * litTo}
                        y2={100 - Math.cos(rad) * litTo}
                        stroke="url(#ily-prism-line)" strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })}
              </svg>
              {/* Centre: Prism ◆, or the Lens once upgraded —
                  aperture icon, gold double border, upgraded
                  symbol. Tap for the Lens detail/buy. */}
              <button
                type="button"
                aria-label={lensDevDefault
                  ? "Lens, on by default during development: whole tree, earning values and streak revealed"
                  : lensOwned
                  ? "Lens, fitted: whole tree, earning values and streak revealed"
                  : `Lens upgrade: ${LENS_COST} Shimmer, reveals the whole talent tree and earning values`}
                aria-pressed={selLens}
                data-prism-node="lens"
                onClick={() => setSelected({ lens: true })}
                className={`ily-glow absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border bg-black/80 text-3xl transition active:scale-90 ${
                  lensOwned
                    ? "border-[#ffd166] text-[#ffd166] shadow-[0_0_0_2px_rgba(0,0,0,0.9),0_0_0_4px_rgba(255,209,102,0.8),0_0_30px_rgba(255,209,102,0.65)]"
                    : displayBalance >= LENS_COST
                      ? "ily-beat border-[#ffd166]/80 shadow-[0_0_22px_rgba(255,209,102,0.65)]"
                      : "border-white/30"
                } ${selLens ? "ring-2 ring-white ring-offset-2 ring-offset-black" : ""}`}
                style={{
                  backgroundImage:
                    "radial-gradient(circle, rgba(255,255,255,0.22), rgba(0,0,0,0.85) 70%)",
                }}
              >
                {lensOwned ? <LensIcon size={38} /> : (
                  <span aria-hidden="true" style={{
                    background: RAINBOW, WebkitBackgroundClip: "text",
                    backgroundClip: "text", color: "transparent",
                  }}>◆</span>
                )}
                {!lensOwned && (
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-black/85 px-1.5 text-[10px] font-black tabular-nums text-[#ffd166]"
                  >{LENS_COST}</span>
                )}
              </button>
              {UPGRADE_BRANCHES.map((branch) => {
                const tier = state.tiers[branch.id];
                return branch.tiers.map((tierDef, tierIndex) => {
                  const pos = nodePos(branch.id, tierIndex);
                  const owned = tierIndex < tier;
                  const next = tierIndex === tier;
                  const cost = UPGRADE_COSTS[tierIndex] ?? 0;
                  const canAfford = next && tierIndex > 0 &&
                    displayBalance >= cost;
                  const isSelected = !selLens &&
                    selected.branch === branch.id &&
                    selected.tierIndex === tierIndex;
                  if (!lensOwned && !owned && !next) {
                    // Beyond the next talent: hidden until the
                    // Lens reveals the whole tree.
                    return (
                      <span
                        key={`${branch.id}-${tierIndex}`}
                        aria-hidden="true"
                        data-prism-node-hidden={`${branch.id}-${tierIndex + 1}`}
                        className="absolute flex aspect-square w-[12.5%] -translate-x-1/2 -translate-y-1/2 items-center justify-center"
                        style={pos}
                      >
                        <span className="h-2 w-2 rounded-full bg-pink-100/15" />
                      </span>
                    );
                  }
                  return (
                    <button
                      key={`${branch.id}-${tierIndex}`}
                      type="button"
                      aria-label={`${branch.title} tier ${tierIndex + 1}: ${tierDef.name}, ${
                        owned ? "socketed"
                        : tierIndex === 0
                          ? branch.id === nextSkill
                            ? `skill, socket it by tapping the prism shard for ${SKILL_COST} Shimmer${skillSparkleReady ? ", shard ready" : ""}`
                            : `skill, unlocks clockwise from the top centre after ${nextSkillDef?.title ?? "the earlier skills"}`
                          : next ? `${cost} Shimmer${canAfford ? ", affordable" : ""}`
                          : "locked"}`}
                      aria-pressed={isSelected}
                      data-prism-node={`${branch.id}-${tierIndex + 1}`}
                      onClick={() => setSelected(
                        { branch: branch.id, tierIndex })}
                      className={`absolute flex aspect-square w-[12.5%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border text-[clamp(15px,4.5vw,20px)] leading-none transition active:scale-90 ${
                        owned
                          ? "border-white/70 text-white shadow-[0_0_16px_rgba(255,46,136,0.75)]"
                          : next
                            ? canAfford
                              ? "ily-beat border-[#ffd166] bg-[#ff2e88]/30 text-white shadow-[0_0_18px_rgba(255,209,102,0.8)]"
                              : "border-pink-300/70 bg-white/[0.06] text-pink-100"
                            : "border-white/15 bg-black/60 text-pink-100/35"
                      } ${isSelected ? "ring-2 ring-white ring-offset-2 ring-offset-black" : ""}`}
                      style={{
                        ...pos,
                        ...(owned ? { backgroundImage: RAINBOW } : {}),
                      }}
                    >
                      <span aria-hidden="true">{branch.glyph}</span>
                      {next && (
                        <span
                          aria-hidden="true"
                          className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-black/85 px-1.5 text-[10px] font-black tabular-nums text-[#ffd166]"
                        >{cost}</span>
                      )}
                    </button>
                  );
                });
              })}
            </div>

            {/* Earning values: only through the Lens. */}
            {lensOwned && (
              <section
                aria-label="Earning values"
                data-earning-values="true"
                className="mt-1 rounded-3xl border border-[#ffd166]/50 bg-[#ffd166]/[0.06] p-4"
              >
                <h3 className="flex items-center justify-center gap-2 text-center font-display text-base font-bold text-[#ffd166]">
                  <LensIcon size={18} /> Earning values
                </h3>
                {earning ? (
                  <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
                    {[
                      ["last tap", `+${earning.award.toFixed(2)}`],
                      ["base", earning.baseAward.toFixed(2)],
                      ["bonus", `+${earning.bonusPercent}%`],
                      ["Shimmer/tap", `+${(earning.creditHundredths / 100).toFixed(2)}❀`],
                      ["streak", `${earning.streakTaps}`],
                      ["milestone", `×${earning.milestoneMultiplier}`],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-2xl bg-black/40 px-2 py-2">
                        <dt className="text-[10px] font-bold uppercase tracking-wide text-pink-200/70">
                          {label}
                        </dt>
                        <dd className="font-display text-base font-black tabular-nums text-pink-50">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="mt-1 text-center text-sm font-medium text-pink-100/85">
                    Tap the dot — the Lens will show what each tap earns.
                  </p>
                )}
                <p className="mt-2 text-center text-xs font-medium text-pink-200/80">
                  Meter {creditFraction.toFixed(2)}/1.00 · lifetime{" "}
                  {state.lifetimeEarned} Shimmer gathered.
                </p>
              </section>
            )}

            {/* Selected node detail. */}
            <section
              aria-label={selLens
                ? "Lens detail"
                : `${selBranch.title} tier ${selTierIndex + 1} detail`}
              className="mt-3 rounded-3xl border border-white/10 bg-white/[0.04] p-4 text-center"
            >
              {selLens ? (
                <>
                  <h3 className="flex items-center justify-center gap-2 font-display text-lg font-bold">
                    <span aria-hidden="true" className="text-[#ffd166]">
                      <LensIcon size={22} />
                    </span>
                    {LENS_DEF.name}
                    {lensOwned && (
                      <span className="rounded-full border border-[#ffd166]/70 px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.18em] text-[#ffd166]">
                        upgraded
                      </span>
                    )}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-pink-100/80">
                    Prism, focused.
                  </p>
                  <p className="mt-1.5 text-sm font-medium text-pink-50">
                    {LENS_DEF.effect}
                  </p>
                  {lensOwned ? (
                    <p className="mt-3 text-sm font-bold text-[#ffd166]">
                      {lensDevDefault
                        ? "◎ Lens on by default during development — whole tree revealed"
                        : "◎ Lens fitted — whole tree revealed"}
                    </p>
                  ) : (
                    <button
                      type="button"
                      disabled={displayBalance < LENS_COST || buying !== null}
                      aria-label={`Buy the Lens for ${LENS_COST} Shimmer`}
                      onClick={() => void buy("lens")}
                      className="mt-3 w-full rounded-full bg-[#ff2e88] px-4 py-2.5 font-display font-bold text-white transition active:scale-95 disabled:bg-white/10 disabled:text-pink-200/60"
                    >
                      {buying === "lens"
                        ? "Focusing…"
                        : `Fit the Lens · ${LENS_COST} ❀`}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <h3 className="font-display text-lg font-bold">
                    <span aria-hidden="true" className="mr-1.5 text-[#ff8fbc]">
                      {selBranch.glyph}
                    </span>
                    {selBranch.title} · {selDef.name}
                    <span aria-hidden="true" className="ml-2 text-sm tracking-[0.2em] text-[#ffd166]">
                      {"✿".repeat(selTier)}{"·".repeat(3 - selTier)}
                    </span>
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-pink-100/80">
                    {selBranch.blurb}
                  </p>
                  <p className="mt-1.5 text-sm font-medium text-pink-50">
                    {selDef.effect}
                  </p>
                  {selState === "owned" ? (
                    <p className="mt-3 text-sm font-bold text-[#ffd166]">
                      ◆ Socketed{selTierIndex === 0 ? " skill" : ""}
                    </p>
                  ) : selTierIndex === 0 ? (
                    <p className="mt-3 text-sm font-semibold text-pink-100">
                      {selBranch.id === nextSkill
                        ? skillSparkleReady
                          ? `◆ A prism shard is shining — tap it to socket this skill for ${SKILL_COST} ❀.`
                          : `◆ Skills socket by tapping a prism shard, like the Prism itself. Hold ${SKILL_COST} ❀ (${displayBalance} now) and the shard will appear.`
                        : `✦ Skills unlock clockwise from the top centre — ${nextSkillDef?.title ?? "an earlier skill"} is next.`}
                    </p>
                  ) : selState === "locked" ? (
                    <p className="mt-3 text-sm font-semibold text-pink-200/70">
                      Socket {selBranch.title} tier {selTierIndex} first · {selCost} ❀
                    </p>
                  ) : (
                    <button
                      type="button"
                      disabled={!selAffordable || buying !== null}
                      aria-label={`Buy ${selBranch.title} tier ${selTierIndex + 1}: ${selDef.name} for ${selCost} Shimmer`}
                      onClick={() => void buy(selBranch.id)}
                      className="mt-3 w-full rounded-full bg-[#ff2e88] px-4 py-2.5 font-display font-bold text-white transition active:scale-95 disabled:bg-white/10 disabled:text-pink-200/60"
                    >
                      {buying === selBranch.id
                        ? "Blooming…"
                        : `Socket ${selDef.name} · ${selCost} ❀`}
                    </button>
                  )}
                </>
              )}
            </section>

            <p className="mt-3 text-center text-xs font-medium text-pink-200/75">
              {!lensOwned && "Only each branch's next talent shows — fit the Lens at the centre to reveal the whole tree and your earning values. "}
              Centre-ring first talents are skills: Bounce socketed
              with the Prism, then one prism shard per skill,
              clockwise from the top. Bonus progress mints Shimmer (1.50 = 1 ❀, bullseyes
              +0.10). Ceilings +200/+100%, +300/+200% maxed. Every
              tapper layer earns and benefits; tiers persist across
              resets, never required.
            </p>
            <p className="mt-2 border-t border-white/10 pt-3 text-xs font-semibold text-pink-200/80">
              One new thing per stage: {STAGE_OBJECTS.join(" · ")}.
              Caldera Minima's is Lil' Lava Lamp 🪔 — its tiny
              beads count the tiers socketed here.
            </p>
            {isOwner && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-3">
                <span className="w-full text-xs font-bold uppercase tracking-wide text-pink-300">
                  Dev prototype controls
                </span>
                <button
                  type="button" onClick={() => void onDevGrant()}
                  className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold transition active:scale-95"
                >Grant +40 Shimmer</button>
                <button
                  type="button" onClick={() => void onDevRefund()}
                  className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold transition active:scale-95"
                >Refund all tiers</button>
                <button
                  type="button" onClick={() => void onDevReset()}
                  className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold transition active:scale-95"
                >Reset + hide Prism</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
