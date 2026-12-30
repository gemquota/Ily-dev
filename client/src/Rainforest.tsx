import { useEffect, useRef, useState } from "react";
import {
  APPROACH_KEYBOARD_AWARD, APPROACH_TARGET_RINGS,
  approachAwardForDistance, approachAwardWithBonuses,
  approachTargetDiameterPx,
} from "./approachTarget";
import {
  rippleFrozenCount, rippleFrozenScoringCount, rippleHoldWindowMs,
  rippleMergesWithPrevious, tapBurstModel, tapsPerSecond,
} from "./approachParticles";
import {
  shimmerCreditHundredths, upgradeEffects, type UpgradeTiers,
} from "../../server/src/upgrades";
import { lavaLampBonusPercent } from "../../server/src/lavaLamp";
import {
  WONDERLAND_DPR_CAP, WONDERLAND_RENDERER,
  drawWonderland, wonderlandPalette,
} from "./Wonderland";

/**
 * The rainforest tapper, after the Kafka house: the dark
 * room's mechanics in the jungle. A firefly flits erratically
 * through rain and canopy; accuracy rings (same diameters /
 * base awards) centre on it. Soft-ceiling bonus = firefly
 * hit (toward +100% by consecutive hits) + border bar
 * (overflow past full) + frozen rain-rings (scoring
 * uncapped, drawn capped) + ripple charge, times the
 * streak milestone, all upgrade-aware; bonus progress earns
 * Shimmer here too. 120 progress:
 * canopy 0–30, understory 30–70, river 70–100, clearing
 * 100–120, where the garden opens. Progress persists
 * (server + local) and never regresses.
 */
export const RAINFOREST_TOTAL = 120;

export const RAINFOREST_SEGMENTS = [
  { id: "canopy", label: "the canopy", from: 0 },
  { id: "understory", label: "the understory", from: 30 },
  { id: "river", label: "the river", from: 70 },
  { id: "clearing", label: "the clearing", from: 100 },
] as const;

export function rainforestSegment(progress: number) {
  let seg: (typeof RAINFOREST_SEGMENTS)[number] = RAINFOREST_SEGMENTS[0];
  for (const s of RAINFOREST_SEGMENTS) if (progress >= s.from) seg = s;
  return seg;
}

/** Firefly anchor: layered sines, deterministic in time. */
export function fireflyPosition(
  timeSec: number, hop: { x: number; y: number; at: number } | null,
  reduced: boolean,
): { x: number; y: number } {
  const t = reduced ? 0 : timeSec;
  let x = 0.5 + 0.3 * Math.sin(t * 0.37) + 0.12 * Math.sin(t * 1.13 + 2);
  let y = 0.46 + 0.2 * Math.sin(t * 0.53 + 1) + 0.09 * Math.cos(t * 1.71);
  if (hop && !reduced) {
    const age = timeSec - hop.at;
    if (age >= 0 && age < 0.9) {
      const k = Math.sin(Math.min(1, age / 0.9) * Math.PI) * 0.16;
      x += hop.x * k;
      y += hop.y * k;
    }
  }
  return {
    x: Math.min(0.88, Math.max(0.12, x)),
    y: Math.min(0.8, Math.max(0.18, y)),
  };
}

interface Drop { x: number; y: number; vx: number; vy: number; at: number; hue: number }
interface RingFx { x: number; y: number; at: number; frozen: number }

export type TapperTheme = "rainforest" | "wonderland" | "volcano" | "temple";
/** Wonderland (Dayne): extra psychedelic tapper between the
 *  Terrarium Rainforest and Caldera Minima. Same rings/bonus/
 *  Prism/Shimmer; the target is a Cheshire grin. Rendering is
 *  its own abstract scene (Wonderland.tsx) — this file owns
 *  the shared tapper mechanics for every theme. */
export const WONDERLAND_TOTAL = 90;
export const WONDERLAND_SEGMENTS = [
  { id: "rabbit-hole", label: "down the rabbit hole", from: 0 },
  { id: "tea-party", label: "the mad tea party", from: 30 },
  { id: "queens-garden", label: "the queen's garden", from: 60 },
] as const;
export function wonderlandSegment(progress: number) {
  let seg: (typeof WONDERLAND_SEGMENTS)[number] = WONDERLAND_SEGMENTS[0];
  for (const s of WONDERLAND_SEGMENTS) if (progress >= s.from) seg = s;
  return seg;
}
export const TAPPER_THEMES: Record<TapperTheme, {
  total: number; target: string; place: string;
  segments: readonly { id: string; label: string; from: number }[];
  bg: [string, string, string]; blob: [string, string, string];
  rain: string; glow: [string, string]; status: string;
}> = {
  rainforest: {
    total: RAINFOREST_TOTAL, target: "firefly", place: "Rainforest",
    segments: RAINFOREST_SEGMENTS,
    bg: ["rgb(10,34,22)", "#071a10", "#020805"],
    blob: ["rgba(6,32,18,0.85)", "rgba(9,46,26,0.75)", "rgba(14,64,36,0.6)"],
    rain: "rgba(180,240,255,0.28)",
    glow: ["rgba(255,250,190,0.95)", "rgba(255,214,90,0.45)"],
    status: "text-emerald-100/80",
  },
  wonderland: {
    total: WONDERLAND_TOTAL, target: "cheshire grin", place: "Wonderland",
    segments: WONDERLAND_SEGMENTS,
    // Deep ground matching Wonderland.tsx (its renderer draws
    // the scene; these only stand in before the first frame).
    bg: ["rgb(34,10,52)", "#160626", "#030108"],
    blob: ["rgba(40,12,66,0.85)", "rgba(10,52,66,0.7)", "rgba(84,14,52,0.55)"],
    rain: "rgba(255,170,240,0.3)",
    glow: ["rgba(255,255,255,0.98)", "rgba(255,110,220,0.55)"],
    status: "text-fuchsia-100/85",
  },
  volcano: {
    total: 90, target: "ember mote", place: "Caldera Minima",
    segments: [
      { id: "ashfall", label: "the ashfall", from: 0 },
      { id: "lava-tubes", label: "the lava tubes", from: 30 },
      { id: "caldera", label: "the caldera", from: 60 },
    ],
    bg: ["rgb(52,16,8)", "#1c0703", "#070201"],
    blob: ["rgba(40,10,6,0.9)", "rgba(74,20,8,0.75)", "rgba(120,36,10,0.55)"],
    rain: "rgba(255,170,90,0.35)",
    glow: ["rgba(255,240,200,0.95)", "rgba(255,110,40,0.5)"],
    status: "text-orange-100/80",
  },
  temple: {
    total: 90, target: "lantern moth", place: "The Tiny Temple",
    segments: [
      { id: "steps", label: "the temple steps", from: 0 },
      { id: "hall", label: "the lantern hall", from: 30 },
      { id: "sanctum", label: "the sanctum", from: 60 },
    ],
    bg: ["rgb(34,26,52)", "#140e26", "#050310"],
    blob: ["rgba(24,18,44,0.9)", "rgba(42,32,72,0.75)", "rgba(70,54,110,0.55)"],
    rain: "rgba(255,220,160,0.25)",
    glow: ["rgba(255,246,214,0.95)", "rgba(255,190,90,0.45)"],
    status: "text-amber-100/80",
  },
};

export function Rainforest({
  theme = "rainforest",
  initialProgress,
  upgradeTiers,
  showRings,
  reducedMotion,
  onComboPress,
  getComboSnapshot,
  onRippleHold,
  onShimmerCredit,
  onEarning,
  onProgress,
  onComplete,
  lampFound = false,
  lampHeat = 0,
  onLampTap,
}: {
  theme?: TapperTheme;
  initialProgress: number;
  upgradeTiers: UpgradeTiers;
  showRings: boolean;
  reducedMotion: boolean;
  onComboPress: () => void;
  getComboSnapshot: () => { totalUnits: number } | null;
  onRippleHold: (durationSec: number) => void;
  onShimmerCredit: (creditHundredths: number) => void;
  /** Last tap's earning values (Lens readout). */
  onEarning?: (earning: {
    award: number; baseAward: number; bonusPercent: number;
    creditHundredths: number; streakTaps: number;
    milestoneMultiplier: number;
  }) => void;
  onProgress: (progress: number) => void;
  onComplete: () => void;
  /** Lil' Lava Lamp (Caldera item): carried light + heat bonus. */
  lampFound?: boolean;
  lampHeat?: number;
  /** Caldera taps stoke the lamp; called with the tap award. */
  onLampTap?: (award: number) => void;
}) {
  const cfg = TAPPER_THEMES[theme];
  const total = cfg.total;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [progress, setProgress] = useState(
    Math.min(total, Math.max(0, initialProgress)));
  const progressRef = useRef(progress);
  const hopRef = useRef<{ x: number; y: number; at: number } | null>(null);
  const dropsRef = useRef<Drop[]>([]);
  const ringsRef = useRef<RingFx[]>([]);
  const streakRef = useRef<{
    lastTapAt: number; holdWindowMs: number; charge: number; taps: number;
    consecutiveBounceHits: number;
  } | null>(null);
  const [streakView, setStreakView] = useState(
    { taps: 0, milestoneMultiplier: 1 });
  const tapTimesRef = useRef<number[]>([]);
  const doneRef = useRef(false);
  const fxRef = useRef(upgradeEffects(upgradeTiers));
  fxRef.current = upgradeEffects(upgradeTiers);
  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;
  const lampRef = useRef({ found: lampFound, heat: lampHeat });
  lampRef.current = { found: lampFound, heat: lampHeat };
  const showRingsRef = useRef(showRings);
  showRingsRef.current = showRings;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Opaque canvas: every frame fills the whole scene.
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;
    // Cached viewport (no per-frame layout reads) and a
    // backing store that preserves the current frame across
    // resizes — a cleared canvas presented early is a flash.
    // Wonderland's soft abstract gradients cap at 1.25x; the
    // other themes keep up to 2x as before.
    const dprCap = theme === "wonderland" ? WONDERLAND_DPR_CAP : 2;
    let viewW = 0;
    let viewH = 0;
    let viewDpr = 0;
    const scratch = document.createElement("canvas");
    const applySize = () => {
      const nextW = canvas.clientWidth;
      const nextH = canvas.clientHeight;
      const nextDpr = Math.min(dprCap, window.devicePixelRatio || 1);
      if (nextW === viewW && nextH === viewH && nextDpr === viewDpr) return;
      viewW = nextW;
      viewH = nextH;
      viewDpr = nextDpr;
      const nextCanvasW = Math.max(2, Math.round(viewW * viewDpr));
      const nextCanvasH = Math.max(2, Math.round(viewH * viewDpr));
      if (canvas.width === nextCanvasW && canvas.height === nextCanvasH) {
        ctx.setTransform(viewDpr, 0, 0, viewDpr, 0, 0);
        return;
      }
      const hadFrame = canvas.width > 2 && canvas.height > 2;
      if (hadFrame) {
        scratch.width = canvas.width;
        scratch.height = canvas.height;
        scratch.getContext("2d")?.drawImage(canvas, 0, 0);
      }
      canvas.width = nextCanvasW;
      canvas.height = nextCanvasH;
      ctx.setTransform(viewDpr, 0, 0, viewDpr, 0, 0);
      if (hadFrame && viewW > 0 && viewH > 0) {
        ctx.drawImage(scratch, 0, 0, viewW, viewH);
      }
      canvas.dataset.renderScale = viewDpr.toFixed(2);
    };
    applySize();
    const ro = new ResizeObserver(applySize);
    ro.observe(canvas);
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const W = viewW;
      const H = viewH;
      if (W === 0 || H === 0) return;
      const now = performance.now() / 1000;
      const reduced = reducedRef.current;
      const p = progressRef.current / total;
      if (theme === "wonderland") {
        // Abstract psychedelic scene (Wonderland.tsx); the
        // grin rides the same target path as every tapper.
        const fly = fireflyPosition(now, hopRef.current, reduced);
        drawWonderland(ctx, {
          width: W, height: H, now,
          progress: progressRef.current, total, reduced,
          targetX: fly.x * W, targetY: fly.y * H,
          showRings: showRingsRef.current,
          targetRingRadii: APPROACH_TARGET_RINGS.map((ring) =>
            approachTargetDiameterPx(ring.diameterPercent, W) / 2),
          rings: ringsRef.current,
          drops: dropsRef.current,
        });
        return;
      }
      // Jungle depth: deep green dark, clearing light grows.
      const bg = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, Math.max(W, H) * 0.8);
      bg.addColorStop(0, cfg.bg[0]);
      bg.addColorStop(0.55, cfg.bg[1]);
      bg.addColorStop(1, cfg.bg[2]);
      const rand = (i: number, k: number) => {
        const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
        return v - Math.floor(v);
      };
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      // Canopy silhouettes: layered leaf blobs top and sides.
      for (let layer = 0; layer < 3; layer++) {
        ctx.fillStyle = cfg.blob[layer]!;
        for (let i = 0; i < 26; i++) {
          const sway = reduced ? 0 : Math.sin(now * 0.4 + i * 1.7 + layer) * 4;
          const x = rand(i, layer + 1) * W + sway;
          const edge = i % 3;
          const y = edge === 0 ? rand(i, layer + 9) * H * 0.2
            : edge === 1 ? H - rand(i, layer + 9) * H * 0.16
            : (i % 2 ? rand(i, layer + 9) * H : rand(i, layer + 5) * H);
          const xx = edge === 2 ? (i % 2 ? rand(i, layer + 3) * W * 0.14 : W - rand(i, layer + 3) * W * 0.14) : x;
          const r = 26 + rand(i, layer + 7) * 54 - layer * 8;
          ctx.beginPath();
          ctx.ellipse(xx, y, r, r * 0.55, rand(i, layer + 11) * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Mist bands drifting.
      for (let i = 0; i < 4; i++) {
        const y = H * (0.24 + i * 0.19) + (reduced ? 0 : Math.sin(now * 0.12 + i * 2) * 10);
        const g = ctx.createLinearGradient(0, y - 34, 0, y + 34);
        g.addColorStop(0, "rgba(190,255,220,0)");
        g.addColorStop(0.5, `rgba(190,255,220,${0.05 + p * 0.04})`);
        g.addColorStop(1, "rgba(190,255,220,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, y - 34, W, 68);
      }
      // Rain streaks.
      ctx.strokeStyle = cfg.rain;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const rainN = reduced ? 24 : 90;
      for (let i = 0; i < rainN; i++) {
        const speed = 0.55 + rand(i, 21) * 0.5;
        const x = ((rand(i, 22) + now * 0.03) % 1) * W;
        const y = ((rand(i, 23) + now * speed) % 1) * H;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 3, y + 13);
      }
      ctx.stroke();
      // Ambient fireflies.
      for (let i = 0; i < 22; i++) {
        const x = (rand(i, 31) + (reduced ? 0 : Math.sin(now * 0.3 + i * 2.4) * 0.02)) * W;
        const y = (rand(i, 32) + (reduced ? 0 : Math.cos(now * 0.24 + i * 1.9) * 0.02)) * H;
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(now * 1.3 + i * 2.7));
        ctx.fillStyle = `rgba(255,240,160,${0.16 * tw + p * 0.1})`;
        ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
      }
      // Tap rings: rain ripples + frozen held rings.
      ringsRef.current = ringsRef.current.filter((r) => now - r.at < 1.6);
      for (const ring of ringsRef.current) {
        const age = now - ring.at;
        for (let k = 0; k <= ring.frozen; k++) {
          const rr = 8 + age * 130 + k * 12;
          ctx.strokeStyle = `rgba(160,255,205,${Math.max(0, 0.5 - age * 0.34) * (k === 0 ? 1 : 0.55)})`;
          ctx.lineWidth = k === 0 ? 2 : 1.4;
          ctx.beginPath();
          ctx.ellipse(ring.x, ring.y, rr, rr * 0.42, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      // Leaf-drop shimmers from taps.
      dropsRef.current = dropsRef.current.filter((d) => now - d.at < 1.5);
      for (const d of dropsRef.current) {
        const age = now - d.at;
        const x = d.x + d.vx * age;
        const y = d.y + d.vy * age + 90 * age * age;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(age * 4 + d.hue);
        ctx.fillStyle = `hsla(${d.hue},85%,68%,${Math.max(0, 0.9 - age * 0.6)})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, 5, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Lil' Lava Lamp light: warm spill from the bottom-right
      // corner where the lamp sits, swelling with its heat.
      const lamp = lampRef.current;
      if (lamp.found && (theme === "volcano" || theme === "temple")) {
        const heatK = lamp.heat / 100;
        const flicker = reduced ? 1 : 1 + Math.sin(now * 2.3) * 0.05;
        const lampR = (120 + heatK * 340) * flicker;
        const spill = ctx.createRadialGradient(
          W - 52, H - 158, 0, W - 52, H - 158, lampR);
        spill.addColorStop(0, `rgba(255,150,60,${0.16 + heatK * 0.3})`);
        spill.addColorStop(0.55, `rgba(255,90,40,${0.07 + heatK * 0.14})`);
        spill.addColorStop(1, "rgba(255,80,30,0)");
        ctx.fillStyle = spill;
        ctx.fillRect(0, 0, W, H);
      }
      // The firefly.
      const fly = fireflyPosition(now, hopRef.current, reduced);
      const fxPx = fly.x * W;
      const fyPx = fly.y * H;
      if (showRingsRef.current) {
        ctx.strokeStyle = "rgba(190,255,220,0.5)";
        ctx.lineWidth = 1;
        for (const ring of APPROACH_TARGET_RINGS) {
          ctx.beginPath();
          ctx.arc(fxPx, fyPx, approachTargetDiameterPx(ring.diameterPercent, W) / 2, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      const pulse = 0.5 + 0.5 * Math.sin(now * 4.2);
      const lampGlowBoost = lamp.found && (theme === "volcano" || theme === "temple")
        ? lamp.heat * 0.35 : 0;
      const glow = ctx.createRadialGradient(fxPx, fyPx, 0, fxPx, fyPx, 46 + pulse * 16 + lampGlowBoost);
      glow.addColorStop(0, cfg.glow[0]);
      glow.addColorStop(0.3, cfg.glow[1]);
      glow.addColorStop(1, "rgba(255,214,90,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(fxPx, fyPx, 46 + pulse * 16 + lampGlowBoost, 0, Math.PI * 2); ctx.fill();
      // Wings.
      ctx.fillStyle = "rgba(220,255,240,0.55)";
      const flap = reduced ? 0.5 : Math.abs(Math.sin(now * 26));
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(fxPx + side * 8, fyPx - 4 - flap * 3, 9, 3.6, side * -0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#fffbe8";
      ctx.beginPath(); ctx.arc(fxPx, fyPx, 5.5 + pulse * 1.6, 0, Math.PI * 2); ctx.fill();
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const tap = (e?: { clientX: number; clientY: number; detail: number }) => {
    if (doneRef.current) return;
    onComboPress();
    const W = window.innerWidth;
    const H = window.innerHeight;
    const now = performance.now() / 1000;
    const fx = fxRef.current;
    const keyboard = !e || e.detail === 0;
    const fly = fireflyPosition(now, hopRef.current, reducedRef.current);
    const centre = { x: fly.x * W, y: fly.y * H };
    const point = keyboard ? centre : { x: e.clientX, y: e.clientY };
    const distancePx = keyboard ? 0
      : Math.hypot(point.x - centre.x, point.y - centre.y);
    const baseAward = keyboard
      ? APPROACH_KEYBOARD_AWARD
      : approachAwardForDistance(distancePx, W);
    const flyHit = keyboard ||
      distancePx <= 14 * fx.bounceHitRadiusMultiplier;
    const burst = tapBurstModel({
      dx: keyboard ? null : point.x - centre.x,
      dy: keyboard ? null : point.y - centre.y,
      viewportWidth: W, viewportHeight: H,
      award: baseAward,
      tapsPerSecond: tapsPerSecond(tapTimesRef.current, now),
      rippleReachMultiplier: fx.rippleReachMultiplier,
    });
    tapTimesRef.current.push(now);
    while (tapTimesRef.current[0] !== undefined &&
      tapTimesRef.current[0] <= now - 3) tapTimesRef.current.shift();
    const comboTotal = getComboSnapshot()?.totalUnits ?? 0;
    const holdWindowMs = rippleHoldWindowMs(comboTotal, fx.rippleHoldBonusMs);
    const prev = streakRef.current;
    const merged = prev !== null &&
      rippleMergesWithPrevious((now - prev.lastTapAt) * 1000, prev.holdWindowMs);
    const streakTaps = merged ? prev.taps + 1 : 1;
    const charge = merged
      ? prev.charge + burst.rippleCount + fx.chargeWeightBonusPerMergedTap
      : burst.rippleCount;
    const frozen = rippleFrozenCount(
      streakTaps, fx.frozenStepTaps, fx.frozenVisualMax);
    const frozenScoring = rippleFrozenScoringCount(
      streakTaps, fx.frozenStepTaps);
    const consecutiveBounceHits = flyHit
      ? (prev?.consecutiveBounceHits ?? 0) + 1 : 0;
    streakRef.current = {
      lastTapAt: now, holdWindowMs, charge, taps: streakTaps,
      consecutiveBounceHits,
    };
    onRippleHold(holdWindowMs / 1000);
    const { award, bonus, bonusProgress } = approachAwardWithBonuses(baseAward, {
      bounceHit: flyHit,
      consecutiveBounceHits,
      comboTotal,
      streakTaps,
      frozenCount: frozenScoring,
      charge,
      bounceTauHits: fx.bounceTauHits,
      barCeilingPercent: fx.barCeilingPercent,
      barTauUnits: fx.barTauUnits,
      frozenCeilingPercent: fx.frozenCeilingPercent,
      frozenTauSatellites: fx.frozenTauSatellites,
      chargeCeilingPercent: fx.chargeCeilingPercent,
      chargeTau: fx.chargeTau,
      lampPercent: lampFound && (theme === "volcano" || theme === "temple")
        ? lavaLampBonusPercent(lampHeat) : 0,
    });
    setStreakView({
      taps: streakTaps, milestoneMultiplier: bonus.milestoneMultiplier,
    });
    if (theme === "volcano" && lampFound) onLampTap?.(award);
    const credit = shimmerCreditHundredths({
      baseAward, award, bonusProgress,
      earningsMultiplier: fx.shimmerEarningsMultiplier,
    });
    if (credit > 0) onShimmerCredit(credit);
    onEarning?.({
      award, baseAward, bonusPercent: bonus.totalPercent,
      creditHundredths: credit, streakTaps,
      milestoneMultiplier: bonus.milestoneMultiplier,
    });
    // FX: leaf shimmers + rain rings; firefly hops away on a hit.
    // Wonderland drops take the segment palette's hues, not
    // random rainbow — the scene stays one colour story.
    const leafCount = Math.round(burst.count * fx.shimmerCountMultiplier);
    const wonderPalette = theme === "wonderland"
      ? wonderlandPalette(progressRef.current) : null;
    for (let i = 0; i < leafCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * 110;
      dropsRef.current.push({
        x: point.x, y: point.y,
        vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed - 70,
        at: now, hue: wonderPalette
          ? (Math.random() < 0.3 ? wonderPalette.b : wonderPalette.a) +
            (Math.random() - 0.5) * 56
          : 90 + Math.random() * 160,
      });
    }
    if (dropsRef.current.length > 220) {
      dropsRef.current.splice(0, dropsRef.current.length - 220);
    }
    ringsRef.current.push({ x: point.x, y: point.y, at: now, frozen });
    if (flyHit && !reducedRef.current) {
      const away = Math.atan2(centre.y - point.y, centre.x - point.x);
      hopRef.current = {
        x: Math.cos(away) * (0.7 + Math.random() * 0.6),
        y: Math.sin(away) * (0.7 + Math.random() * 0.6),
        at: now,
      };
    }
    const next = Math.min(total,
      Math.round((progressRef.current + award) * 100) / 100);
    progressRef.current = next;
    setProgress(next);
    onProgress(next);
    try {
      window.localStorage.setItem(`ily-${theme}-progress`, String(next));
    } catch { /* server copy is authoritative */ }
    if (next >= total) {
      doneRef.current = true;
      window.setTimeout(onComplete, 900);
    }
  };

  const seg = cfg.segments.reduce(
    (acc, segDef) => (progress >= segDef.from ? segDef : acc),
    cfg.segments[0]!);
  return (
    <div className={`relative h-[100dvh] w-full overflow-hidden ${
      theme === "wonderland" ? "bg-[#030108]" : "bg-[#020805]"}`}>
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
        data-tapper-renderer={theme === "wonderland"
          ? WONDERLAND_RENDERER : undefined}
      />
      <button
        type="button"
        data-tap-combo="exclude"
        aria-label={`${cfg.place}: tap near the ${cfg.target} in ${seg.label}; closer taps earn more. ${progress.toFixed(1)} of ${total}.`}
        data-rainforest-progress={progress.toFixed(2)}
        data-tapper-streak-taps={streakView.taps}
        data-lens={upgradeTiers.lens >= 1 ? "on" : "off"}
        data-tapper-milestone={streakView.milestoneMultiplier}
        data-tapper-theme={theme}
        data-rainforest-segment={seg.id}
        data-lamp-heat={lampFound ? lampHeat.toFixed(1) : undefined}
        data-lamp-bonus={lampFound && (theme === "volcano" || theme === "temple")
          ? lavaLampBonusPercent(lampHeat) : undefined}
        onClick={tap}
        className="absolute inset-0 z-10 bg-transparent outline-none [-webkit-tap-highlight-color:transparent] [@media(hover:hover)]:focus-visible:ring-1 [@media(hover:hover)]:focus-visible:ring-inset [@media(hover:hover)]:focus-visible:ring-emerald-300/40"
      />
      <p role="status" className={`pointer-events-none absolute inset-x-0 bottom-[10%] z-10 text-center text-xs font-semibold tracking-[0.3em] ${cfg.status}`}>
        {seg.label} · follow the {cfg.target} · {progress.toFixed(1)}/{total}
        {/* The streak only shows through the Lens. */}
        {upgradeTiers.lens >= 1 && streakView.milestoneMultiplier > 1
          ? ` · streak ${streakView.taps} · ×${streakView.milestoneMultiplier}` : ""}
        {lampFound && (theme === "volcano" || theme === "temple") && lavaLampBonusPercent(lampHeat) > 0
          ? ` · 🪔 +${lavaLampBonusPercent(lampHeat)}%` : ""}
      </p>
    </div>
  );
}
