import { useEffect, useRef, useState } from "react";

/**
 * The tap-combo perimeter: a faint glowing line inset at the screen edge.
 * It fills sequentially — bottom centre outward (20 clicks), both sides
 * bottom→top together (40 clicks), then top corners inward (100 clicks) —
 * for exactly 160 uninterrupted gameplay presses. Each press is one
 * click-equivalent unit, so overflow carries proportionally into the next
 * segment (bottom +5pp, sides +2.5pp, top +1pp per press). After a grace
 * hold (bottom 1s / sides 2s / top 3s) it drains in reverse order, the
 * decay rate ramping with total inactivity. Session state only: a reload
 * starts black again.
 *
 * The bar also carries the dark-room ripple's release timer: when a
 * ripple is held building, a bright shimmer drops from the bar's
 * highest filled point (the frontier — top centre at a full bar)
 * down both branches to the bottom centre, eight times as fast
 * as the hold window (4× the previous two-pass drop) — eight
 * top-to-bottom passes per hold, the last arriving as the
 * ripple releases (beginRippleHold) — with an
 * iridescent rainbow sheen line running through it as it falls.
 * A higher bar means a longer journey and more build time. The
 * ripple itself is not visually linked to the bar.
 */

export type ComboSegment = "bottom" | "sides" | "top";

export const COMBO_SEGMENT_CLICKS: Record<ComboSegment, number> = {
  bottom: 20,
  sides: 40,
  top: 100,
};
export const COMBO_TOTAL_CLICKS = 160;
export const COMBO_GRACE_SECONDS: Record<ComboSegment, number> = {
  bottom: 1,
  sides: 2,
  top: 3,
};
/** Decay in percentage points of the draining segment per second:
 *  [at decay onset, at 10s total inactivity, cap by 20s]. */
export const COMBO_DECAY_PP: Record<ComboSegment, [number, number, number]> = {
  bottom: [2, 5, 10],
  sides: [1, 2.5, 5],
  top: [0.5, 1, 2.5],
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Segment percentages (0–100 each) for a total in click-equivalent units. */
export function comboSegmentPercents(totalUnits: number): Record<ComboSegment, number> {
  const total = clamp(totalUnits, 0, COMBO_TOTAL_CLICKS);
  return {
    bottom: clamp(total / COMBO_SEGMENT_CLICKS.bottom, 0, 1) * 100,
    sides: clamp((total - 20) / COMBO_SEGMENT_CLICKS.sides, 0, 1) * 100,
    top: clamp((total - 60) / COMBO_SEGMENT_CLICKS.top, 0, 1) * 100,
  };
}

/** Where the next press lands. At an exact boundary the frontier has
 *  already moved into the next segment (so its grace applies). */
export function comboFillFrontier(totalUnits: number): ComboSegment {
  if (totalUnits < 20) return "bottom";
  if (totalUnits < 60) return "sides";
  return "top";
}

/** Which segment decay drains: the highest segment still holding fill. */
export function comboDrainSegment(totalUnits: number): ComboSegment {
  if (totalUnits > 60) return "top";
  if (totalUnits > 20) return "sides";
  return "bottom";
}

/**
 * Decay rate (pp of `segment` per second) at `inactivity` seconds since
 * the last press. Zero during the grace hold; starts at the segment's
 * onset rate when decay begins, ramps linearly to the 10s rate, then to
 * the cap by 20s total inactivity.
 */
export function comboDecayRatePp(
  segment: ComboSegment,
  inactivity: number,
  graceSeconds: number = COMBO_GRACE_SECONDS[segment],
): number {
  const [onset, at10, cap] = COMBO_DECAY_PP[segment];
  if (inactivity < graceSeconds) return 0;
  if (inactivity <= 10) {
    return lerp(onset, at10, (inactivity - graceSeconds) / Math.max(0.001, 10 - graceSeconds));
  }
  if (inactivity <= 20) return lerp(at10, cap, (inactivity - 10) / 10);
  return cap;
}

/**
 * Advance decay from `startAt` to `endAt` (seconds, any epoch), given the
 * last press time and the grace expiry. Integrates in small midpoint
 * substeps so the draining segment, grace and rate ramp all stay
 * segment-aware as boundaries are crossed in reverse (top→sides→bottom).
 */
export function advanceComboDecay(
  totalUnits: number,
  startAt: number,
  endAt: number,
  lastClickAt: number | null,
  graceUntil: number,
  decayMultiplier = 1,
): number {
  let total = clamp(totalUnits, 0, COMBO_TOTAL_CLICKS);
  if (total <= 0 || lastClickAt === null || endAt <= startAt) return total;
  const span = endAt - startAt;
  const steps = Math.min(24000, Math.max(1, Math.ceil(span / 0.01)));
  const dt = span / steps;
  for (let i = 0; i < steps && total > 0; i++) {
    const mid = startAt + (i + 0.5) * dt;
    if (mid <= graceUntil) continue;
    const segment = comboDrainSegment(total);
    // The ramp is anchored to when decay actually began (the grace that
    // was granted), reaching each segment's 10s rate at 10s total
    // inactivity even as the frontier crosses into earlier segments.
    const ratePp = comboDecayRatePp(segment, mid - lastClickAt, Math.max(0, graceUntil - lastClickAt));
    const unitsPerSecond = (ratePp / 100) * COMBO_SEGMENT_CLICKS[segment] *
      Math.max(0, decayMultiplier);
    total = Math.max(0, total - unitsPerSecond * dt);
  }
  return total;
}

/* ---------------- colour journey ---------------- */

export interface ComboColourStop {
  /** Total click-equivalent units at which this colour is reached. */
  at: number;
  name: string;
  hex: string;
}

/**
 * Discrete palette steps (pulse offsets step through these) anchored to
 * fill: orange → yellow by bottom completion; green → turquoise → light
 * blue → dark blue → purplish blue → purple → violet → red approaching
 * the side tops; fading to rose at the top bar, peachy-pink at top 25%,
 * baby pink at 50%, then hotter and hotter pink to 100%.
 */
export const COMBO_PALETTE: ComboColourStop[] = [
  { at: 0, name: "orange", hex: "#ff7a00" },
  { at: 20, name: "yellow", hex: "#ffe600" },
  { at: 28, name: "green", hex: "#22c55e" },
  { at: 34, name: "turquoise", hex: "#14d8c4" },
  { at: 40, name: "light blue", hex: "#38bdf8" },
  { at: 46, name: "dark blue", hex: "#1e40af" },
  { at: 49, name: "purplish blue", hex: "#4f46e5" },
  { at: 52, name: "purple", hex: "#9333ea" },
  { at: 55, name: "violet", hex: "#c026d3" },
  { at: 59, name: "red", hex: "#ef1b2d" },
  { at: 85, name: "peachy pink", hex: "#ffb59e" },
  { at: 110, name: "baby pink", hex: "#ffb7d5" },
  { at: 135, name: "hot pink", hex: "#ff4fa3" },
  { at: 160, name: "hottest pink", hex: "#ff2e88" },
];

function hexRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}
function rgbHex(r: number, g: number, b: number): string {
  const part = (v: number) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

/** 14 filled colour stops (plus the black unfilled track), continuously
 *  interpolated; random pulses offset by whole stops from these. */
export function comboColourIndex(totalUnits: number): number {
  const total = clamp(totalUnits, 0, COMBO_TOTAL_CLICKS);
  for (let i = 1; i < COMBO_PALETTE.length; i++) {
    const prev = COMBO_PALETTE[i - 1]!;
    const next = COMBO_PALETTE[i]!;
    if (total <= next.at) {
      return i - 1 + (total - prev.at) / Math.max(0.001, next.at - prev.at);
    }
  }
  return COMBO_PALETTE.length - 1;
}

/** The line's current colour: continuous interpolation by fill. */
export function comboColourAt(totalUnits: number): { hex: string; name: string; index: number } {
  const index = comboColourIndex(totalUnits);
  const lo = Math.floor(index);
  const hi = Math.min(COMBO_PALETTE.length - 1, lo + 1);
  const t = index - lo;
  const [r1, g1, b1] = hexRgb(COMBO_PALETTE[lo]!.hex);
  const [r2, g2, b2] = hexRgb(COMBO_PALETTE[hi]!.hex);
  return {
    hex: rgbHex(lerp(r1, r2, t), lerp(g1, g2, t), lerp(b1, b2, t)),
    name: COMBO_PALETTE[Math.round(index)]!.name,
    index,
  };
}

/**
 * Random pulse colour offsets in palette steps, exact weights:
 * mostly the current colour, diminishing previous colours, rarer next
 * colours — +3 and beyond highly improbable but technically possible.
 */
export const COMBO_PULSE_WEIGHTS: { offset: number; weight: number }[] = [
  { offset: 0, weight: 75 },
  { offset: -1, weight: 8 },
  { offset: -2, weight: 6 },
  { offset: -3, weight: 4 },
  { offset: -4, weight: 2 },
  { offset: -5, weight: 1 },
  { offset: 1, weight: 2 },
  { offset: 2, weight: 1 },
  { offset: 3, weight: 0.5 },
  { offset: 4, weight: 0.25 },
  { offset: 5, weight: 0.17 },
  { offset: 6, weight: 0.08 },
];

export function comboPulseOffset(random01: number): number {
  const totalWeight = COMBO_PULSE_WEIGHTS.reduce((sum, w) => sum + w.weight, 0);
  let needle = clamp(random01, 0, 0.999999) * totalWeight;
  for (const { offset, weight } of COMBO_PULSE_WEIGHTS) {
    if (needle < weight) return offset;
    needle -= weight;
  }
  return 0;
}

/** Pulse colour: discrete palette step offset from the current step,
 *  clamped at the palette ends. */
export function comboPulseColour(totalUnits: number, offset: number): string {
  const step = clamp(
    Math.round(comboColourIndex(totalUnits)) + offset,
    0,
    COMBO_PALETTE.length - 1,
  );
  return COMBO_PALETTE[step]!.hex;
}

/* ---------------- engine ---------------- */

export interface TapComboSnapshot {
  totalUnits: number;
  percents: Record<ComboSegment, number>;
  fillFrontier: ComboSegment;
  drainSegment: ComboSegment;
  inactivitySeconds: number;
  graceRemainingSeconds: number;
  decayRatePpPerSecond: number;
  colourName: string;
  colourHex: string;
  colourIndex: number;
  pulseOffset: number | null;
}

export interface TapComboApi {
  getSnapshot: () => TapComboSnapshot;
  /** One gameplay press (also used by Dev simulation). */
  press: () => void;
  /**
   * Start (or restart) the ripple-release shimmer: a bright
   * pulse that drops from the bar's highest filled point
   * (the fill frontier — top centre at a full bar) down both
   * branches to the bottom centre at eight times the
   * hold-window rate — eight passes over `durationSec`, the
   * last arriving exactly when the held ripple releases.
   * Each merged tap
   * restarts it from the new frontier. A duration of 0
   * clears it.
   */
  beginRippleHold: (durationSec: number) => void;
  simulateClicks: (count: number) => void;
  simulateInactivity: (seconds: number) => void;
  setTotalUnits: (units: number) => void;
  /** Bar branch upgrades: grace hold and decay-rate multipliers. */
  setModifiers: (modifiers: { graceMultiplier?: number; decayMultiplier?: number }) => void;
  reset: () => void;
}

interface EngineState {
  total: number;
  /** Session press count, for Dev/aria diagnostics. */
  presses: number;
  lastClickAt: number | null;
  graceUntil: number;
  virtualOffset: number;
  lastTickAt: number;
  pulse: { startedAt: number; offset: number; branch: 1 | -1 } | null;
  nextPulseAt: number;
  /** Ripple-release shimmer currently travelling the bar. */
  rippleHold: { startedAt: number; durationSec: number } | null;
  graceMultiplier: number;
  decayMultiplier: number;
}

const PULSE_DURATION = 0.45;

/**
 * Top-to-bottom passes the release shimmer makes per hold window:
 * the drop runs eight times as fast as the hold itself — 4× the
 * previous two-pass rate (Dayne: the shimmer needs to move 4×
 * as fast) — so it falls frontier → bottom centre eight times,
 * the last arrival coinciding with the ripple's release. The
 * hold/merge window is unchanged; only the shimmer's drop speed
 * quadrupled. Reduced motion keeps a single pass at the
 * original rate.
 */
export const RIPPLE_HOLD_SHIMMER_PASSES = 8;

/** Which pass of the drop a hold fraction is in, and how far
 *  through that pass (0 = frontier/top, 1 = bottom centre). */
export function rippleHoldShimmerPass(
  holdU: number,
  reducedMotion = false,
): { pass: number; progress: number } {
  const u = clamp(holdU, 0, 1);
  if (reducedMotion) return { pass: 0, progress: u };
  const scaled = Math.min(u, 0.999999) * RIPPLE_HOLD_SHIMMER_PASSES;
  const pass = Math.floor(scaled);
  return { pass, progress: scaled - pass };
}

/**
 * Hue (degrees) of the iridescent sheen line running through the
 * dropping shimmer: the rainbow cycles once over each pass and
 * sweeps along the shimmer's length, so the sheen visibly passes
 * through it as it falls top to bottom. `along` is 0 at the head
 * (leading, nearest the bottom centre) to 1 at the wake's tail.
 */
export function iridescentSheenHue(progress: number, along: number): number {
  const hue = (progress * 360 + along * 300) % 360;
  return hue < 0 ? hue + 360 : hue;
}

export function createTapComboEngine(): { api: TapComboApi; state: EngineState; advanceTo: (now: number) => void; now: () => number } {
  const state: EngineState = {
    total: 0,
    presses: 0,
    lastClickAt: null,
    graceUntil: 0,
    virtualOffset: 0,
    lastTickAt: performance.now() / 1000,
    pulse: null,
    nextPulseAt: performance.now() / 1000 + 1.2,
    rippleHold: null,
    graceMultiplier: 1,
    decayMultiplier: 1,
  };
  const now = () => performance.now() / 1000 + state.virtualOffset;
  const advanceTo = (at: number) => {
    if (at > state.lastTickAt) {
      state.total = advanceComboDecay(
        state.total, state.lastTickAt, at, state.lastClickAt, state.graceUntil,
        state.decayMultiplier,
      );
      state.lastTickAt = at;
    }
    if (state.total <= 0) {
      state.pulse = null;
      // Don't let a pulse fire the instant the line first lights.
      if (state.nextPulseAt < at) state.nextPulseAt = at + 0.8 + Math.random() * 1.6;
    }
  };
  const press = () => {
    const at = now();
    advanceTo(at);
    state.presses += 1;
    state.total = Math.min(COMBO_TOTAL_CLICKS, state.total + 1);
    state.lastClickAt = at;
    state.graceUntil = at + COMBO_GRACE_SECONDS[comboFillFrontier(state.total)] *
      state.graceMultiplier;
  };
  const api: TapComboApi = {
    getSnapshot: () => {
      const at = now();
      advanceTo(at);
      const colour = comboColourAt(state.total);
      const inactivity = state.lastClickAt === null ? 0 : Math.max(0, at - state.lastClickAt);
      const drain = comboDrainSegment(state.total);
      const anchor = state.lastClickAt === null
        ? COMBO_GRACE_SECONDS[drain]
        : Math.max(0, state.graceUntil - state.lastClickAt);
      return {
        totalUnits: state.total,
        percents: comboSegmentPercents(state.total),
        fillFrontier: comboFillFrontier(state.total),
        drainSegment: drain,
        inactivitySeconds: inactivity,
        graceRemainingSeconds: Math.max(0, state.graceUntil - at),
        decayRatePpPerSecond: state.total > 0 && at > state.graceUntil
          ? comboDecayRatePp(drain, inactivity, Math.max(0, anchor))
          : 0,
        colourName: colour.name,
        colourHex: colour.hex,
        colourIndex: colour.index,
        pulseOffset: state.pulse?.offset ?? null,
      };
    },
    press,
    beginRippleHold: (durationSec) => {
      state.rippleHold = durationSec > 0
        ? { startedAt: now(), durationSec }
        : null;
    },
    simulateClicks: (count) => {
      const n = Math.max(0, Math.min(1000, Math.floor(count)));
      for (let i = 0; i < n; i++) press();
    },
    simulateInactivity: (seconds) => {
      state.virtualOffset += Math.max(0, Math.min(3600, seconds));
      advanceTo(now());
    },
    setTotalUnits: (units) => {
      const at = now();
      advanceTo(at);
      state.total = clamp(units, 0, COMBO_TOTAL_CLICKS);
      if (state.total > 0) {
        state.lastClickAt = at;
        state.graceUntil = at + COMBO_GRACE_SECONDS[comboFillFrontier(state.total)] *
          state.graceMultiplier;
      } else {
        state.lastClickAt = null;
        state.graceUntil = at;
        state.pulse = null;
      }
    },
    setModifiers: (modifiers) => {
      if (modifiers.graceMultiplier !== undefined) {
        state.graceMultiplier = Math.max(0.1, modifiers.graceMultiplier);
      }
      if (modifiers.decayMultiplier !== undefined) {
        state.decayMultiplier = Math.max(0, modifiers.decayMultiplier);
      }
    },
    reset: () => {
      state.total = 0;
      state.lastClickAt = null;
      state.graceUntil = now();
      state.pulse = null;
      state.rippleHold = null;
    },
  };
  return { api, state, advanceTo, now };
}

/**
 * Session combo state + global gameplay-press capture. A press counts
 * once, at pointer-down (long-press / trace / drag starts included, moves
 * never), when it lands inside a `data-tap-combo="gameplay"` surface and
 * not inside a nearer `data-tap-combo="exclude"` control (Dev drawer, UI
 * orbs, star-map menu). Keyboard activation (click with detail 0) inside
 * gameplay counts too.
 */
export function useTapCombo(): { api: TapComboApi; engine: ReturnType<typeof createTapComboEngine> } {
  const [engine] = useState(createTapComboEngine);

  useEffect(() => {
    const isGameplay = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return false;
      return target.closest("[data-tap-combo]")?.getAttribute("data-tap-combo") === "gameplay";
    };
    // Count at press start (long-press/trace included). The click that
    // follows a counted pointer-down is suppressed; a click with no
    // preceding pointer-down (keyboard, assistive or synthetic
    // activation) counts on its own. Either way: exactly once per press.
    let countedDownAt = -Infinity;
    let suppressTarget: Element | null = null;
    let suppressUntil = -Infinity;
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (!isGameplay(e.target)) return;
      engine.api.press();
      countedDownAt = performance.now();
      suppressTarget = e.target instanceof Element ? e.target : null;
      suppressUntil = Infinity;
    };
    const onPointerEnd = () => {
      // Keep suppressing this press's click briefly after release,
      // however long the hold was; expire it if no click follows.
      if (suppressTarget) suppressUntil = performance.now() + 1000;
    };
    const onClick = (e: MouseEvent) => {
      const nowMs = performance.now();
      if (nowMs - countedDownAt < 800) return;
      if (suppressTarget && e.target === suppressTarget && nowMs <= suppressUntil) {
        suppressTarget = null;
        return;
      }
      if (isGameplay(e.target)) engine.api.press();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("pointerup", onPointerEnd, true);
    window.addEventListener("pointercancel", onPointerEnd, true);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("pointerup", onPointerEnd, true);
      window.removeEventListener("pointercancel", onPointerEnd, true);
      window.removeEventListener("click", onClick, true);
    };
  }, [engine]);

  return { api: engine.api, engine };
}

/* ---------------- rendering ---------------- */

type Pt = { x: number; y: number };

function branchPoints(
  branch: 1 | -1,
  percents: Record<ComboSegment, number>,
  w: number,
  h: number,
  inset: number,
): Pt[] {
  const cx = w / 2;
  const cornerX = branch > 0 ? w - inset : inset;
  const bottomY = h - inset;
  const topY = inset;
  const pts: Pt[] = [{ x: cx, y: bottomY }];
  if (percents.bottom > 0) {
    pts.push({ x: cx + (cornerX - cx) * (percents.bottom / 100), y: bottomY });
  }
  if (percents.sides > 0) {
    pts.push({ x: cornerX, y: bottomY - (bottomY - topY) * (percents.sides / 100) });
  }
  if (percents.top > 0) {
    pts.push({ x: cornerX + (cx - cornerX) * (percents.top / 100), y: topY });
  }
  return pts;
}

function polylineLength(pts: Pt[]): number {
  let length = 0;
  for (let i = 1; i < pts.length; i++) {
    length += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
  }
  return length;
}

/** The sub-polyline between arc distances `from` and `to`. */
function subPolyline(pts: Pt[], from: number, to: number): Pt[] {
  const out: Pt[] = [];
  let walked = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    const segStart = walked;
    const segEnd = walked + seg;
    walked = segEnd;
    if (segEnd < from || segStart > to || seg === 0) continue;
    const t0 = clamp((from - segStart) / seg, 0, 1);
    const t1 = clamp((to - segStart) / seg, 0, 1);
    const p0 = { x: lerp(a.x, b.x, t0), y: lerp(a.y, b.y, t0) };
    const p1 = { x: lerp(a.x, b.x, t1), y: lerp(a.y, b.y, t1) };
    if (out.length === 0) out.push(p0);
    out.push(p1);
  }
  return out;
}

function strokePts(ctx: CanvasRenderingContext2D, pts: Pt[]) {
  if (pts.length < 2) return;
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
}

/**
 * The perimeter line itself: black track, faint glowing fill in the
 * current colour, occasional soft travelling colour pulse, and the
 * bright iridescent release-shimmer drop. Purely decorative —
 * pointer-events none, hidden from assistive tech.
 */
export function TapComboLine({
  engine,
  reducedMotion = false,
}: {
  engine: ReturnType<typeof createTapComboEngine>;
  reducedMotion?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let w = 0;
    let h = 0;
    // Frame-rate: this is a soft glow line, so cap the backing
    // store at 1.25× instead of 2× (under 40% of the pixels),
    // cache the static track+fill in an offscreen base that only
    // redraws when the fill actually changes, skip presenting
    // entirely while nothing is animating, and throttle the
    // dataset/aria writes. The per-frame work left is one
    // drawImage plus the pulse/shimmer strokes, so the drop can
    // run at display rate alongside the main scene canvas.
    const base = document.createElement("canvas");
    const baseCtx = base.getContext("2d");
    let baseKey = "";
    let presentedKey = "";
    let branchCache: { key: string; left: Pt[]; right: Pt[] } | null = null;
    let lastDatasetAt = -Infinity;
    let lastDatasetKey = "";
    const scratch = document.createElement("canvas");
    const resize = () => {
      const dpr = Math.min(1.25, window.devicePixelRatio || 1);
      const nextW = canvas.clientWidth;
      const nextH = canvas.clientHeight;
      const nextCanvasW = Math.max(2, Math.round(nextW * dpr));
      const nextCanvasH = Math.max(2, Math.round(nextH * dpr));
      // Same size: a backing-store resize would blank the
      // border for a presented frame — skip it entirely.
      if (nextW === w && nextH === h &&
          canvas.width === nextCanvasW && canvas.height === nextCanvasH) {
        return;
      }
      w = nextW;
      h = nextH;
      const hadFrame = canvas.width > 2 && canvas.height > 2;
      if (hadFrame) {
        scratch.width = canvas.width;
        scratch.height = canvas.height;
        scratch.getContext("2d")?.drawImage(canvas, 0, 0);
      }
      canvas.width = nextCanvasW;
      canvas.height = nextCanvasH;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (hadFrame && w > 0 && h > 0) ctx.drawImage(scratch, 0, 0, w, h);
      base.width = canvas.width;
      base.height = canvas.height;
      baseCtx?.setTransform(dpr, 0, 0, dpr, 0, 0);
      baseKey = "";
      presentedKey = "";
      branchCache = null;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const reducedMedia = window.matchMedia("(prefers-reduced-motion: reduce)");

    const frame = () => {
      raf = requestAnimationFrame(frame);
      const at = engine.now();
      engine.advanceTo(at);
      const { state } = engine;
      const reduced = reducedRef.current || reducedMedia.matches;

      // Occasional colour pulse along the filled line.
      if (state.total > 0 && !state.pulse && at >= state.nextPulseAt) {
        state.pulse = {
          startedAt: at,
          offset: comboPulseOffset(Math.random()),
          branch: Math.random() < 0.5 ? -1 : 1,
        };
        state.nextPulseAt = at + 0.8 + Math.random() * 1.6;
      }
      if (state.pulse && at - state.pulse.startedAt > PULSE_DURATION) {
        state.pulse = null;
      }
      // Expire a finished release shimmer before deciding whether
      // anything is animating this frame.
      if (state.rippleHold) {
        const holdU = (at - state.rippleHold.startedAt) /
          state.rippleHold.durationSec;
        if (holdU >= 1 || state.total <= 0) state.rippleHold = null;
      }

      const inset = 5.5;
      const percents = comboSegmentPercents(state.total);
      const colour = comboColourAt(state.total);
      const fillKey = `${w}x${h}|${state.total.toFixed(2)}`;
      const animating = state.pulse !== null || state.rippleHold !== null;
      // Nothing moving and the fill is unchanged (held during
      // grace, or empty): the canvas already shows this frame.
      if (!animating && presentedKey === fillKey) return;

      if (!branchCache || branchCache.key !== fillKey) {
        branchCache = {
          key: fillKey,
          left: branchPoints(-1, percents, w, h, inset),
          right: branchPoints(1, percents, w, h, inset),
        };
      }
      const branches = [branchCache.left, branchCache.right];

      // Static base: black track + glowing fill, redrawn only
      // when the fill (or size) changes.
      if (baseCtx && baseKey !== fillKey) {
        baseKey = fillKey;
        baseCtx.clearRect(0, 0, w, h);
        baseCtx.lineCap = "round";
        baseCtx.lineJoin = "round";
        // Black unfilled track, barely visible.
        baseCtx.strokeStyle = "rgba(0,0,0,0.72)";
        baseCtx.lineWidth = 3;
        baseCtx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
        baseCtx.strokeStyle = "rgba(255,255,255,0.045)";
        baseCtx.lineWidth = 1;
        baseCtx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
        if (state.total > 0) {
          for (const pts of branches) {
            baseCtx.strokeStyle = colour.hex;
            baseCtx.globalAlpha = 0.14;
            baseCtx.lineWidth = 9;
            strokePts(baseCtx, pts);
            baseCtx.globalAlpha = 0.34;
            baseCtx.lineWidth = 4.5;
            strokePts(baseCtx, pts);
            baseCtx.globalAlpha = 0.82;
            baseCtx.lineWidth = 2;
            strokePts(baseCtx, pts);
            baseCtx.globalAlpha = 1;
          }
        }
      }
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (baseCtx) ctx.drawImage(base, 0, 0, w, h);
      presentedKey = animating ? "" : fillKey;

      if (state.total > 0 && state.pulse) {
        const u = clamp((at - state.pulse.startedAt) / PULSE_DURATION, 0, 1);
        const pts = state.pulse.branch < 0 ? branchCache.left : branchCache.right;
        const filled = polylineLength(pts);
        if (filled > 4) {
          const pulseColour = comboPulseColour(state.total, state.pulse.offset);
          const segLen = clamp(filled * 0.18, 34, 120);
          // Reduced motion: a gentle static glow at the frontier.
          const centre = reduced
            ? filled
            : (u * u * (3 - 2 * u)) * filled;
          const seg = subPolyline(
            pts,
            Math.max(0, centre - segLen / 2),
            Math.min(filled, centre + segLen / 2),
          );
          const pulseAlpha = (reduced ? 0.32 : 0.55) *
            Math.sin(Math.PI * clamp(u, 0.02, 0.98));
          ctx.strokeStyle = pulseColour;
          ctx.globalAlpha = pulseAlpha * 0.35;
          ctx.lineWidth = reduced ? 7 : 9;
          strokePts(ctx, seg);
          ctx.globalAlpha = pulseAlpha;
          ctx.lineWidth = reduced ? 3 : 4;
          strokePts(ctx, seg);
          ctx.globalAlpha = 1;
        }
      }

      // Ripple-release shimmer: the time before the held ripple
      // releases, shown on the bar itself. A bright pulse drops
      // from the bar's highest filled point (the frontier — top
      // centre at a full bar) down both branches to the bottom
      // centre at eight times the hold-window rate (4× the
      // previous drop): eight passes per hold, the last
      // arriving exactly at release, with an
      // iridescent rainbow sheen line running through it as it
      // falls. The ripple itself is not visually linked to the
      // bar; this only times its hold, and a higher bar means a
      // longer journey and more build time.
      let rippleHoldProgress: number | null = null;
      if (state.rippleHold) {
        const holdU = clamp(
          (at - state.rippleHold.startedAt) / state.rippleHold.durationSec,
          0, 1,
        );
        rippleHoldProgress = holdU;
        const { pass, progress } = rippleHoldShimmerPass(holdU, reduced);
        // Ease slightly so it leaves the frontier gently and
        // settles into the bottom centre.
        const eased = progress * progress * (3 - 2 * progress);
        // Mask the jump back to the frontier between passes:
        // fade out at the bottom of each pass, fade in at the
        // top of the next; the final arrival stays bright.
        const envelope = reduced
          ? 0.55
          : clamp(progress / 0.07, 0, 1) *
            (pass < RIPPLE_HOLD_SHIMMER_PASSES - 1
              ? clamp((1 - progress) / 0.07, 0, 1)
              : 1);
        for (const pts of branches) {
          const filled = polylineLength(pts);
          if (filled < 4) continue;
          // Arc distance from bottom centre: frontier at start,
          // bottom centre (0) at the end of each pass.
          const head = filled * (1 - eased);
          const segLen = clamp(filled * 0.16, 30, 110);
          // Glowing wake trailing back toward the frontier…
          const wake = subPolyline(
            pts, head, Math.min(filled, head + segLen),
          );
          ctx.strokeStyle = colour.hex;
          ctx.globalAlpha = 0.2 * envelope;
          ctx.lineWidth = 11;
          strokePts(ctx, wake);
          ctx.globalAlpha = 0.38 * envelope;
          ctx.lineWidth = 5;
          strokePts(ctx, wake);
          // …a brighter, whiter head leading it down…
          const headSeg = subPolyline(
            pts,
            Math.max(0, head - segLen * 0.22),
            Math.min(filled, head + segLen * 0.22),
          );
          ctx.strokeStyle = colour.hex;
          ctx.globalAlpha = (reduced ? 0.25 : 0.55) * envelope;
          ctx.lineWidth = 10;
          strokePts(ctx, headSeg);
          ctx.strokeStyle = "#ffffff";
          ctx.globalAlpha = (reduced ? 0.45 : 0.92) * envelope;
          ctx.lineWidth = 3;
          strokePts(ctx, headSeg);
          // …and the iridescent sheen: a thin rainbow line
          // through the centre of the drop, its hue cycling as
          // it falls and sweeping head-to-tail, so the sheen
          // visibly passes through the shimmer top to bottom.
          const sheenFrom = Math.max(0, head - segLen * 0.1);
          const sheenTo = Math.min(filled, head + segLen);
          const sheenSegments = 10;
          ctx.lineWidth = 1.7;
          for (let i = 0; i < sheenSegments; i++) {
            const a0 = sheenFrom + (sheenTo - sheenFrom) * (i / sheenSegments);
            const a1 = sheenFrom +
              (sheenTo - sheenFrom) * ((i + 1) / sheenSegments);
            const along = i / sheenSegments;
            ctx.strokeStyle =
              `hsl(${iridescentSheenHue(progress, along).toFixed(0)}, 100%, 74%)`;
            ctx.globalAlpha = (reduced ? 0.4 : 0.9) * envelope *
              (1 - along * 0.55);
            strokePts(ctx, subPolyline(pts, a0, a1));
          }
          ctx.globalAlpha = 1;
        }
      }
      if (at - lastDatasetAt >= 0.1 ||
          (!animating && lastDatasetKey !== fillKey)) {
        lastDatasetAt = at;
        lastDatasetKey = fillKey;
        canvas.dataset.rippleHoldProgress = rippleHoldProgress === null
          ? ""
          : rippleHoldProgress.toFixed(3);
        const comboLabel =
          `Tap combo ${Math.round(state.total)} of 160, ${comboFillFrontier(state.total)} segment, ${colour.name}, ${state.presses} presses`;
        if (canvas.getAttribute("aria-label") !== comboLabel) {
          canvas.setAttribute("aria-label", comboLabel);
        }
        canvas.dataset.comboTotal = state.total.toFixed(2);
        canvas.dataset.comboPresses = String(state.presses);
        canvas.dataset.comboBottom = percents.bottom.toFixed(1);
        canvas.dataset.comboSides = percents.sides.toFixed(1);
        canvas.dataset.comboTop = percents.top.toFixed(1);
        canvas.dataset.comboFrontier = comboFillFrontier(state.total);
        canvas.dataset.comboColour = colour.name;
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [engine]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={`Tap combo ${Math.round(engine.state.total)} of 160, ${comboFillFrontier(engine.state.total)} segment, ${comboColourAt(engine.state.total).name}`}
      data-tap-combo-line=""
      data-combo-total={engine.state.total.toFixed(2)}
      className="pointer-events-none absolute inset-0 z-[76] h-full w-full"
    />
  );
}
