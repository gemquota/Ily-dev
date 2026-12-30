/**
 * Wonderland, rebuilt abstract (Dayne: "too poor quality …
 * way better, more abstract and psychedelic" — astral is the
 * quality bar). The old scene was flat clipart — checker
 * floor, mushroom silhouettes, playing cards — laid over the
 * rainforest's canopy/mist/rain layers. This renderer is a
 * single coherent abstract space in the astral's language:
 * deep near-black ground, layered low-alpha colour fields,
 * parallax streaks and dust, diffraction sparkles, moonlets
 * on tilted rings — turned psychedelic:
 *
 * - Warped tunnel rings expand past the viewer (falling down
 *   the rabbit hole), their radius modulated by rotating
 *   harmonics so no ring is ever a plain circle.
 * - Four spiral arms of tapering dots turn slowly behind
 *   everything, hue travelling along each arm.
 * - Flowing contour ribbons cross the lower field like
 *   topographic lines in liquid.
 * - Wireframe polygon shards drift at parallax depths,
 *   counter-rotating inner and outer figures.
 * - A destination core brightens at the tunnel's heart as
 *   progress grows (the astral's destination star, abstracted):
 *   bare light in the rabbit hole, ringed at the tea party,
 *   opening into a petal rose-window in the queen's garden.
 * - The Cheshire grin is light, not cartoon: a gradient arc
 *   with echo arcs, diffraction-sparkle eyes, an orbiting
 *   moonlet ring, and a petal crown late in the journey.
 *
 * Palette and geometry morph continuously with progress —
 * violet/cyan falling, teal/gold orbiting, rose/gold/green
 * blooming — so 90 progress travels somewhere, like the
 * astral's segments. Mechanics are untouched: same target
 * path, rings, awards, bonus, Prism and Shimmer (Rainforest.tsx
 * owns those; this file only draws).
 *
 * Performance (moto g57 is the device that counts): soft
 * abstract gradients need no retina backing store, so the
 * canvas caps at 1.25x (the old scene rendered at up to 2x —
 * roughly twice the pixels for flat shapes). No shadowBlur
 * anywhere; particle fields batch by colour bucket; every
 * ambient element is a pure function of (index, time,
 * progress), so Dev checks can assert the models and a frame
 * allocates almost nothing.
 */

export const WONDERLAND_RENDERER = "abstract-v2";
/** Backing-store cap: soft gradients stay soft at 1.25x. */
export const WONDERLAND_DPR_CAP = 1.25;
export const WONDERLAND_STREAK_COUNT = 120;
export const WONDERLAND_DUST_COUNT = 72;
export const WONDERLAND_SPIRAL_ARMS = 4;
export const WONDERLAND_SPIRAL_DOTS_PER_ARM = 40;
export const WONDERLAND_TUNNEL_RINGS = 9;
export const WONDERLAND_CONTOURS = 9;
export const WONDERLAND_SHARDS = 14;

/** Deterministic hash rand in [0,1), matching Intro's rand style. */
function hashRand(seed: number, salt: number): number {
  const v = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (u: number) => {
  const x = clamp01(u);
  return x * x * (3 - 2 * x);
};
/** Segment easing with a plateau at each keyframe: a segment
 *  keeps its identity for its first stretch, morphs through
 *  its middle, and settles into the next — still continuous. */
const segmentEase = (u: number) => smooth((clamp01(u) - 0.15) / 0.7);
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
/** Shortest-arc hue interpolation, degrees. */
function hueLerp(a: number, b: number, u: number): number {
  const diff = ((b - a + 540) % 360) - 180;
  return ((a + diff * u) % 360 + 360) % 360;
}
const hsla = (h: number, s: number, l: number, a: number) =>
  `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`;

export interface WonderlandPalette {
  /** Primary hue: tunnel rings, spiral roots, grin gradient start. */
  a: number;
  /** Secondary hue: colour fields, core flare, grin gradient end. */
  b: number;
  /** Accent hue: shards, dust, contour depths. */
  c: number;
  /** Deep ground hue behind everything. */
  deep: number;
}

/* Segment keyframes at progress 0 / 30 / 60 / 90: rabbit hole
   violet-cyan-magenta, tea party teal-gold-rose, queen's
   garden rose-gold-green, resolving toward caldera violet. */
const PALETTE_KEYS: readonly (WonderlandPalette & { at: number })[] = [
  { at: 0, a: 272, b: 188, c: 322, deep: 258 },
  { at: 30, a: 168, b: 42, c: 318, deep: 196 },
  { at: 60, a: 338, b: 46, c: 128, deep: 322 },
  { at: 90, a: 352, b: 38, c: 286, deep: 330 },
];

/** Palette at a progress value (0..90), morphing smoothly
 *  between segment keyframes. Pure and continuous. */
export function wonderlandPalette(progress: number): WonderlandPalette {
  const p = Math.min(90, Math.max(0, progress));
  let i = 0;
  while (i < PALETTE_KEYS.length - 2 && p > PALETTE_KEYS[i + 1]!.at) i++;
  const from = PALETTE_KEYS[i]!;
  const to = PALETTE_KEYS[i + 1]!;
  const u = segmentEase((p - from.at) / Math.max(1, to.at - from.at));
  return {
    a: hueLerp(from.a, to.a, u),
    b: hueLerp(from.b, to.b, u),
    c: hueLerp(from.c, to.c, u),
    deep: hueLerp(from.deep, to.deep, u),
  };
}

export interface WonderlandMorph {
  /** Tunnel ring presence/speed: falling hard, then easing. */
  tunnel: number;
  /** Ellipse squash of rings/spiral: round hole -> tilted orbit. */
  squash: number;
  /** Ring warp amplitude (harmonic radius modulation). */
  warp: number;
  /** Petal geometry around core and grin: 0 until the garden. */
  petals: number;
  /** Destination core growth, monotonic 0.12 -> 1. */
  core: number;
  /** Contour ribbon presence. */
  contours: number;
}

const MORPH_KEYS: readonly (WonderlandMorph & { at: number })[] = [
  { at: 0, tunnel: 1, squash: 0.96, warp: 0.05, petals: 0, core: 0.12, contours: 0.35 },
  { at: 30, tunnel: 0.55, squash: 0.8, warp: 0.09, petals: 0.2, core: 0.38, contours: 0.75 },
  { at: 60, tunnel: 0.35, squash: 0.86, warp: 0.13, petals: 1, core: 0.68, contours: 1 },
  { at: 90, tunnel: 0.25, squash: 0.9, warp: 0.16, petals: 1, core: 1, contours: 0.8 },
];

/** Geometry morph at a progress value (0..90). Pure. */
export function wonderlandMorph(progress: number): WonderlandMorph {
  const p = Math.min(90, Math.max(0, progress));
  let i = 0;
  while (i < MORPH_KEYS.length - 2 && p > MORPH_KEYS[i + 1]!.at) i++;
  const from = MORPH_KEYS[i]!;
  const to = MORPH_KEYS[i + 1]!;
  const u = segmentEase((p - from.at) / Math.max(1, to.at - from.at));
  return {
    tunnel: lerp(from.tunnel, to.tunnel, u),
    squash: lerp(from.squash, to.squash, u),
    warp: lerp(from.warp, to.warp, u),
    petals: lerp(from.petals, to.petals, u),
    core: lerp(from.core, to.core, u),
    contours: lerp(from.contours, to.contours, u),
  };
}

/**
 * One point on a warped tunnel ring: radius modulated by two
 * rotating harmonics, so the ring breathes between circle,
 * rounded triangle and flower. Closed (angle 0 = 2π) and
 * bounded: radius stays within baseR * (1 ± 1.55 * warp).
 */
export function wonderlandRingPoint(
  cx: number, cy: number, baseR: number, angle: number,
  warp: number, phase: number, squash: number,
): { x: number; y: number; r: number } {
  const r = baseR * (1 +
    warp * Math.sin(3 * angle + phase) +
    warp * 0.55 * Math.sin(5 * angle - phase * 1.3));
  return {
    x: cx + Math.cos(angle) * r,
    y: cy + Math.sin(angle) * r * squash,
    r,
  };
}

export interface WonderlandStreak {
  /** Cycle position 0..1: 0 at the tunnel heart, 1 past the viewer. */
  cycle: number;
  /** Radial distance as a fraction of the field radius. */
  radius01: number;
  /** Heading, radians (slow swirl included). */
  angle: number;
  alpha: number;
  depth: number;
}

/**
 * One radial streak rushing outward as she falls/travels —
 * the astral's parallax star streaks, swirling. Pure function
 * of (index, time, progress); reduced motion freezes time
 * upstream, so the field holds still.
 */
export function wonderlandStreak(
  index: number, tSec: number, progress01: number,
): WonderlandStreak {
  const depth = 0.25 + hashRand(index, 61) * 0.75;
  const cycle = ((hashRand(index, 62) +
    tSec * 0.028 * (0.5 + depth) +
    clamp01(progress01) * depth * 0.9) % 1 + 1) % 1;
  return {
    cycle,
    radius01: Math.pow(cycle, 1.6),
    angle: hashRand(index, 63) * Math.PI * 2 +
      tSec * 0.012 * (index % 2 ? 1 : -1),
    alpha: Math.sin(Math.PI * cycle) * (0.14 + depth * 0.4),
    depth,
  };
}

export interface WonderlandFxRing { x: number; y: number; at: number; frozen: number }
export interface WonderlandFxDrop {
  x: number; y: number; vx: number; vy: number; at: number; hue: number;
}

/** Four-point diffraction sparkle (the astral's star shape). */
function sparkle(
  ctx: CanvasRenderingContext2D, x: number, y: number,
  len: number, angle: number, colour: string,
) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let k = 0; k < 4; k++) {
    const a = angle + (k / 4) * Math.PI * 2;
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
  }
  ctx.stroke();
}

/**
 * Draw one Wonderland frame. `rings`/`drops` are the tap FX
 * state owned by Rainforest.tsx; finished entries are pruned
 * in place (the astral FX convention). Target position comes
 * from the shared tapper path — drawing never moves it.
 */
export function drawWonderland(
  ctx: CanvasRenderingContext2D,
  view: {
    width: number; height: number;
    /** Wall-clock seconds (tap FX ages). */
    now: number;
    progress: number; total: number;
    reduced: boolean;
    targetX: number; targetY: number;
    showRings: boolean;
    targetRingRadii: readonly number[];
    rings: WonderlandFxRing[];
    drops: WonderlandFxDrop[];
  },
) {
  const W = view.width;
  const H = view.height;
  const reduced = view.reduced;
  // Ambient time freezes under reduced motion at a composed
  // instant; tap FX still age in real time.
  const t = reduced ? 12.5 : view.now;
  const p = clamp01(view.progress / Math.max(1, view.total));
  const palette = wonderlandPalette(view.progress);
  const morph = wonderlandMorph(view.progress);
  // Slow hue breathing, never a strobe: ±14° over ~2 minutes.
  const drift = reduced ? 0 : Math.sin(view.now * 0.05) * 14;
  const hueA = palette.a + drift;
  const hueB = palette.b - drift * 0.6;
  const hueC = palette.c + drift * 0.8;
  const cx = W / 2 + (reduced ? 0 : Math.sin(t * 0.07) * W * 0.02);
  const cy = H * 0.42 + (reduced ? 0 : Math.cos(t * 0.055) * H * 0.015);
  const fieldR = Math.max(W, H) * 0.62;
  const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(view.now * 4.2);

  // Deep ground: near-black violet, lit faintly at the heart.
  const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.78);
  bg.addColorStop(0, hsla(palette.deep, 62, 11, 1));
  bg.addColorStop(0.52, hsla(palette.deep + 18, 68, 6, 1));
  bg.addColorStop(1, "#030108");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Colour fields: large soft nebula washes drifting at
  // parallax depths, tinted by the segment palette.
  const fieldHues = [hueA, hueB, hueC];
  for (let i = 0; i < 7; i++) {
    const depth = 0.3 + hashRand(i, 71) * 0.7;
    const x = hashRand(i, 72) * W +
      (reduced ? 0 : Math.sin(t * 0.021 * depth + i * 1.7) * W * 0.05);
    const y = hashRand(i, 73) * H +
      (reduced ? 0 : Math.cos(t * 0.017 * depth + i * 2.3) * H * 0.035);
    const rr = Math.min(W, H) * (0.24 + hashRand(i, 74) * 0.3) *
      (1 + 0.06 * Math.sin(t * 0.11 + i * 2.1));
    const hue = fieldHues[i % 3]!;
    const alpha = 0.07 + hashRand(i, 75) * 0.065;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, hsla(hue, 88, 56, alpha));
    g.addColorStop(1, hsla(hue, 88, 56, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill();
  }

  // Contour ribbons: topographic lines flowing through liquid,
  // stronger toward the bottom of the field.
  ctx.lineCap = "round";
  for (let i = 0; i < WONDERLAND_CONTOURS; i++) {
    const u = i / (WONDERLAND_CONTOURS - 1);
    const baseY = H * (0.16 + u * 0.8);
    const amp = (4 + u * 16) * (0.5 + morph.contours * 0.7);
    const phase = t * 0.16 + i * 1.35;
    ctx.strokeStyle = hsla(
      hueLerp(hueC, hueA, u), 85, 68,
      (0.035 + u * 0.075) * morph.contours);
    ctx.lineWidth = 1 + u * 0.8;
    ctx.beginPath();
    for (let x = -12; x <= W + 12; x += 14) {
      const y = baseY +
        Math.sin(x * 0.012 + phase) * amp +
        Math.sin(x * 0.0042 - phase * 0.7) * amp * 1.5;
      if (x === -12) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Spiral arms: tapering dot ribbons turning behind the
  // tunnel, hue travelling root to tip. Batched by hue bucket.
  const spiralR = Math.min(W, H) * 0.54;
  for (let bucket = 0; bucket < 6; bucket++) {
    ctx.fillStyle = hsla(hueA + bucket * 22, 92, 74, 0.42 - bucket * 0.04);
    ctx.beginPath();
    for (let arm = 0; arm < WONDERLAND_SPIRAL_ARMS; arm++) {
      for (let j = 0; j < WONDERLAND_SPIRAL_DOTS_PER_ARM; j++) {
        const u = j / (WONDERLAND_SPIRAL_DOTS_PER_ARM - 1);
        if (Math.floor(u * 6) !== bucket) continue;
        const angle = arm * (Math.PI * 2 / WONDERLAND_SPIRAL_ARMS) +
          u * 4.6 + t * 0.07;
        const r = 16 + Math.pow(u, 1.35) * spiralR;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r * morph.squash;
        const size = 0.8 + u * 2.6;
        ctx.moveTo(x + size, y);
        ctx.arc(x, y, size, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  }

  // Tunnel rings expanding past the viewer, warped and
  // counter-rotating in pairs; they ease as the journey
  // settles from falling to orbiting to blooming.
  for (let i = 0; i < WONDERLAND_TUNNEL_RINGS; i++) {
    const u = ((i / WONDERLAND_TUNNEL_RINGS +
      t * 0.045 * (0.4 + morph.tunnel) + p * 0.35) % 1 + 1) % 1;
    const baseR = (0.035 + Math.pow(u, 1.7) * 0.82) * fieldR;
    const alpha = Math.pow(Math.sin(Math.PI * u), 1.5) *
      (0.08 + morph.tunnel * 0.3);
    if (alpha < 0.004) continue;
    const hue = fieldHues[i % 3]! + u * 42;
    ctx.strokeStyle = hsla(hue, 92, 72, alpha);
    ctx.lineWidth = 1 + u * 2.6;
    const phase = t * 0.22 * (i % 2 ? 1 : -1) + i * 1.7;
    ctx.beginPath();
    const points = 56;
    for (let j = 0; j <= points; j++) {
      const angle = (j / points) * Math.PI * 2;
      const pt = wonderlandRingPoint(
        cx, cy, baseR, angle, morph.warp, phase, morph.squash);
      if (j === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
  }

  // Radial streaks rushing outward with a swirl, batched by
  // alpha bucket (the astral's approach streaks, psychedelic).
  for (let bucket = 0; bucket < 4; bucket++) {
    ctx.strokeStyle = hsla(hueB + bucket * 16, 90, 86, 0.1 + bucket * 0.11);
    ctx.lineWidth = 0.8 + bucket * 0.45;
    ctx.beginPath();
    for (let i = 0; i < WONDERLAND_STREAK_COUNT; i++) {
      const streak = wonderlandStreak(i, t, p);
      if (Math.min(3, Math.floor(streak.alpha * 7)) !== bucket) continue;
      if (streak.radius01 < 0.015) continue;
      const r = streak.radius01 * fieldR;
      const x = cx + Math.cos(streak.angle) * r;
      const y = cy + Math.sin(streak.angle) * r * morph.squash;
      const len = (3 + streak.cycle * streak.cycle * 40) * streak.depth;
      const heading = streak.angle + 0.32;
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(heading) * len,
        y + Math.sin(heading) * len * morph.squash);
    }
    ctx.stroke();
  }

  // Dust motes drifting and twinkling at parallax depths.
  for (let i = 0; i < WONDERLAND_DUST_COUNT; i++) {
    const depth = 0.25 + hashRand(i, 81) * 0.75;
    const wrap = (v: number, span: number) =>
      span > 0 ? ((v % span) + span) % span : 0;
    const x = wrap(hashRand(i, 82) * W +
      (reduced ? 0 : t * (hashRand(i, 83) - 0.5) * 8 * depth), W);
    const y = wrap(hashRand(i, 84) * H -
      (reduced ? 0 : t * (2 + hashRand(i, 85) * 7) * depth), H);
    const twinkle = 0.5 + 0.5 * Math.sin(t * (0.6 + depth) + i * 2.39);
    ctx.fillStyle = hsla(fieldHues[i % 3]!, 92, 86,
      0.06 + twinkle * 0.26 * depth);
    ctx.beginPath();
    ctx.arc(x, y, 0.6 + depth * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wireframe shards: counter-rotating inscribed polygons
  // drifting at depth — abstract geometry, no props.
  for (let i = 0; i < WONDERLAND_SHARDS; i++) {
    const depth = 0.3 + hashRand(i, 91) * 0.7;
    const x = hashRand(i, 92) * W +
      (reduced ? 0 : Math.sin(t * 0.05 * depth + i * 2.1) * 22 * depth);
    const y = hashRand(i, 93) * H +
      (reduced ? 0 : Math.cos(t * 0.04 * depth + i * 1.6) * 18 * depth);
    const r = (9 + hashRand(i, 94) * 24) * (0.6 + depth * 0.6);
    const sides = 3 + (i % 4);
    const rot = (reduced ? i : t * (0.05 + hashRand(i, 95) * 0.09) *
      (i % 2 ? 1 : -1) + i);
    ctx.strokeStyle = hsla(fieldHues[i % 3]!, 90, 76, 0.08 + depth * 0.14);
    ctx.lineWidth = 1.1;
    for (const [scale, spin] of [[1, rot], [0.55, -rot * 1.4]] as const) {
      ctx.beginPath();
      for (let k = 0; k <= sides; k++) {
        const angle = spin + (k / sides) * Math.PI * 2;
        const px = x + Math.cos(angle) * r * scale;
        const py = y + Math.sin(angle) * r * scale;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.fillStyle = hsla(fieldHues[i % 3]!, 92, 88, 0.25 + depth * 0.3);
    ctx.beginPath(); ctx.arc(x, y, 1.4, 0, Math.PI * 2); ctx.fill();
  }

  // Destination core at the tunnel's heart: bare light, then
  // a petal rose-window opening as the garden nears.
  const coreR = (6 + morph.core * 30) * (1 + pulse * 0.08);
  if (morph.petals > 0.02) {
    const petalCount = 8 + Math.round(morph.petals * 4);
    for (let k = 0; k < petalCount; k++) {
      const angle = (k / petalCount) * Math.PI * 2 +
        (reduced ? 0 : t * 0.06);
      const px = cx + Math.cos(angle) * coreR * 1.55;
      const py = cy + Math.sin(angle) * coreR * 1.55 * morph.squash;
      ctx.fillStyle = hsla(k % 2 ? hueA : hueB, 90, 66,
        morph.petals * 0.3);
      ctx.beginPath();
      ctx.ellipse(px, py, coreR * 0.62, coreR * 0.3, angle, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const coreGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 5.2);
  coreGlow.addColorStop(0, hsla(hueB, 95, 90, 0.38 + morph.core * 0.32));
  coreGlow.addColorStop(0.3, hsla(hueA, 92, 66, 0.18 + morph.core * 0.16));
  coreGlow.addColorStop(1, hsla(hueA, 92, 66, 0));
  ctx.fillStyle = coreGlow;
  ctx.beginPath(); ctx.arc(cx, cy, coreR * 5.2, 0, Math.PI * 2); ctx.fill();
  const flareAngle = reduced ? 0.4 : t * 0.14;
  const flare = coreR * (2.6 + pulse * 0.9);
  ctx.strokeStyle = hsla(hueB, 95, 90, 0.3 + morph.core * 0.4);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let k = 0; k < 4; k++) {
    const angle = flareAngle + (k / 4) * Math.PI * 2;
    ctx.moveTo(cx + Math.cos(angle) * coreR * 0.5,
      cy + Math.sin(angle) * coreR * 0.5);
    ctx.lineTo(cx + Math.cos(angle) * flare,
      cy + Math.sin(angle) * flare);
  }
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  ctx.beginPath(); ctx.arc(cx, cy, coreR * 0.42, 0, Math.PI * 2); ctx.fill();

  // Tap rings: warped contour echoes expanding from the tap,
  // frozen satellites riding at fixed offsets (shared streak
  // mechanics, drawn in Wonderland's geometry).
  for (let i = view.rings.length - 1; i >= 0; i--) {
    if (view.now - view.rings[i]!.at >= 1.6) view.rings.splice(i, 1);
  }
  for (const ring of view.rings) {
    const age = view.now - ring.at;
    for (let k = 0; k <= ring.frozen; k++) {
      const rr = 8 + age * 130 + k * 12;
      const alpha = Math.max(0, 0.55 - age * 0.37) * (k === 0 ? 1 : 0.55);
      if (alpha < 0.004) continue;
      ctx.strokeStyle = hsla(hueA + k * 26, 92, 78, alpha);
      ctx.lineWidth = k === 0 ? 2 : 1.4;
      ctx.beginPath();
      const points = 44;
      for (let j = 0; j <= points; j++) {
        const angle = (j / points) * Math.PI * 2;
        const pt = wonderlandRingPoint(
          ring.x, ring.y, rr, angle, 0.09,
          ring.at * 2 + k * 1.3, 0.62);
        if (j === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
    }
  }

  // Tap drops: sparkle grains thrown from the tap, falling
  // and fading (palette hues assigned at spawn).
  for (let i = view.drops.length - 1; i >= 0; i--) {
    if (view.now - view.drops[i]!.at >= 1.5) view.drops.splice(i, 1);
  }
  for (const drop of view.drops) {
    const age = view.now - drop.at;
    const x = drop.x + drop.vx * age;
    const y = drop.y + drop.vy * age + 90 * age * age;
    const alpha = Math.max(0, 0.9 - age * 0.6);
    if (alpha < 0.01) continue;
    sparkle(ctx, x, y, 4.5 + alpha * 3.5,
      age * 4 + drop.hue, hsla(drop.hue, 92, 82, alpha));
    ctx.fillStyle = hsla(drop.hue, 95, 92, alpha);
    ctx.beginPath(); ctx.arc(x, y, 1.5, 0, Math.PI * 2); ctx.fill();
  }

  /* The Cheshire grin, as light. A dark soft disc keeps it
     readable over the field; halo, diffraction spikes and a
     moonlet ring borrow the astral target's language. */
  const tx = view.targetX;
  const ty = view.targetY;
  const disc = ctx.createRadialGradient(tx, ty, 0, tx, ty, 60);
  disc.addColorStop(0, "rgba(3,1,8,0.55)");
  disc.addColorStop(1, "rgba(3,1,8,0)");
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.arc(tx, ty, 60, 0, Math.PI * 2); ctx.fill();

  const haloR = 46 + pulse * 16;
  const halo = ctx.createRadialGradient(tx, ty, 0, tx, ty, haloR);
  halo.addColorStop(0, hsla(hueB, 95, 92, 0.75));
  halo.addColorStop(0.32, hsla(hueA, 92, 68, 0.4));
  halo.addColorStop(1, hsla(hueA, 92, 68, 0));
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(tx, ty, haloR, 0, Math.PI * 2); ctx.fill();

  if (view.showRings) {
    ctx.strokeStyle = hsla(hueB, 90, 88, 0.5);
    ctx.lineWidth = 1;
    for (const radius of view.targetRingRadii) {
      ctx.beginPath(); ctx.arc(tx, ty, radius, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // Tilted orbit ring with two moonlets, as on the astral star.
  const orbitR = 36 + pulse * 4;
  ctx.strokeStyle = hsla(hueB, 90, 88, 0.2 + pulse * 0.14);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(tx, ty, orbitR, orbitR * 0.38, -0.42, 0, Math.PI * 2);
  ctx.stroke();
  for (let k = 0; k < 2; k++) {
    const angle = reduced ? k * Math.PI
      : view.now * (0.9 - k * 0.35) + k * Math.PI;
    const mx = tx + Math.cos(angle) * orbitR * Math.cos(-0.42) -
      Math.sin(angle) * orbitR * 0.38 * Math.sin(-0.42);
    const my = ty + Math.cos(angle) * orbitR * Math.sin(-0.42) +
      Math.sin(angle) * orbitR * 0.38 * Math.cos(-0.42);
    ctx.fillStyle = hsla(k === 0 ? hueB : hueC, 92, 90, 0.92);
    ctx.beginPath(); ctx.arc(mx, my, 2.1 - k * 0.5, 0, Math.PI * 2); ctx.fill();
  }

  // Diffraction spikes slowly rotating behind the grin.
  sparkle(ctx, tx, ty, 30 + pulse * 9,
    reduced ? 0.4 : view.now * 0.22,
    hsla(hueB, 92, 90, 0.3 + pulse * 0.3));

  // Petal crown in the queen's garden.
  if (morph.petals > 0.02) {
    for (let k = 0; k < 7; k++) {
      const angle = Math.PI * (0.08 + (k / 6) * 0.84) + Math.PI;
      const px = tx + Math.cos(angle) * 40;
      const py = ty + Math.sin(angle) * 40;
      ctx.fillStyle = hsla(k % 2 ? hueA : hueB, 90, 70,
        morph.petals * 0.4);
      ctx.beginPath();
      ctx.ellipse(px, py, 9, 4.2, angle + Math.PI / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const grinAlpha = reduced ? 0.95
    : 0.72 + 0.28 * Math.sin(view.now * 1.7);
  // Echo arcs: the grin trailing through colour.
  for (const [offset, alpha, hue] of [
    [8, 0.2, hueA], [-6, 0.14, hueC],
  ] as const) {
    ctx.strokeStyle = hsla(hue, 92, 76, alpha * grinAlpha);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(tx, ty - 4, 25 + pulse * 3 + offset,
      Math.PI * 0.12, Math.PI * 0.88);
    ctx.stroke();
  }
  // Eyes: diffraction sparkles with a small orbiting arc.
  for (const side of [-1, 1]) {
    const ex = tx + side * 14;
    const ey = ty - 13;
    sparkle(ctx, ex, ey, 7.5 + pulse * 2.4,
      (reduced ? 0.4 : view.now * 0.5) + side,
      hsla(hueB, 95, 92, 0.9 * grinAlpha));
    ctx.fillStyle = `rgba(255,255,255,${0.95 * grinAlpha})`;
    ctx.beginPath(); ctx.arc(ex, ey, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = hsla(hueA, 92, 78, 0.55 * grinAlpha);
    ctx.lineWidth = 1.3;
    const arcStart = reduced ? side : view.now * 1.1 * side;
    ctx.beginPath();
    ctx.arc(ex, ey, 8.5, arcStart, arcStart + Math.PI * 1.25);
    ctx.stroke();
  }
  // The grin itself: gradient arc, tooth ticks along it.
  const grinR = 25 + pulse * 3;
  const grinGrad = ctx.createLinearGradient(tx - grinR, ty, tx + grinR, ty);
  grinGrad.addColorStop(0, hsla(hueA, 95, 82, grinAlpha));
  grinGrad.addColorStop(0.5, `rgba(255,255,255,${grinAlpha})`);
  grinGrad.addColorStop(1, hsla(hueB, 95, 82, grinAlpha));
  ctx.strokeStyle = grinGrad;
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(tx, ty - 4, grinR, Math.PI * 0.12, Math.PI * 0.88);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,255,255,${0.8 * grinAlpha})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let tooth = -3; tooth <= 3; tooth++) {
    const toothX = tx + tooth * 6.4;
    const toothY = ty - 4 + Math.sqrt(Math.max(0,
      grinR * grinR - (tooth * 6.4) ** 2));
    ctx.moveTo(toothX, toothY - 7);
    ctx.lineTo(toothX, toothY);
  }
  ctx.stroke();

  // Vignette: the field falls away at the edges.
  const vignette = ctx.createRadialGradient(
    W / 2, H * 0.46, Math.min(W, H) * 0.34,
    W / 2, H * 0.46, Math.max(W, H) * 0.74);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.44)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
}
