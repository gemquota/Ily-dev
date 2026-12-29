import type { CSSProperties } from "react";

/**
 * Surgery guidance, diegetic only: an occasional metallic glint on the
 * next tool in the tray and along the seam, I / II markers for the two
 * forceps-positioning taps, a soft blur that alternates sides every
 * 650ms (the long-press threshold) while the forceps must be held open,
 * and blood hints scrawled down the left side — irregular strokes,
 * drips, smears and blood-drawn symbols instead of a clean numbered
 * instruction list.
 *
 * Blood hints keep the audited reveal economy: none for the first
 * total failure, then one more scrawl per total failure from the
 * second (count = min(9, totalFailures − 1), all nine at ten), cleared
 * only on successful extraction. What changed is presentation: each of
 * the nine sequence slots has several wording/symbol/layout variants
 * in three clarity tiers — cryptic and symbolic while few are showing,
 * plainer as more accumulate, fully explicit once eight or nine show —
 * and the variant is picked from a per-run seed (reshuffled by deaths
 * and reloads), so repeats never read as the same fixed list.
 */

export type BloodSymbol =
  | "scalpel" | "seam" | "forceps" | "position" | "hold"
  | "void-dot" | "tweezers" | "heart-tap" | "white-dot";

export interface BloodHintVariant {
  /** Fragmented scrawl, word by word; gaps and tilts are added at render. */
  fragments: string[];
}

export interface BloodHintSlot {
  id: string;
  symbol: BloodSymbol;
  /** What the symbol stands for (Dev mapping + accessible text). */
  meaning: string;
  /** Plain readable form for screen readers; never rendered as a list. */
  clear: string;
  /** [cryptic, hinting, explicit] — two wordings each. */
  tiers: [BloodHintVariant[], BloodHintVariant[], BloodHintVariant[]];
}

const v = (...fragments: string[]): BloodHintVariant => ({ fragments });

export const BLOOD_HINT_SLOTS: BloodHintSlot[] = [
  {
    id: "scalpel", symbol: "scalpel", meaning: "the scalpel (top of the tray)",
    clear: "Take the scalpel.",
    tiers: [
      [v("the", "thin", "one…"), v("sharp", "first…")],
      [v("the blade,", "top right"), v("take", "the sharp one")],
      [v("scalpel —", "take it"), v("take the", "scalpel")],
    ],
  },
  {
    id: "seam", symbol: "seam", meaning: "the incision seam down the heart",
    clear: "Trace the incision seam.",
    tiers: [
      [v("follow", "the line…"), v("where it", "wants to open")],
      [v("trace", "the seam"), v("drag along", "the pale line")],
      [v("trace the seam", "all the way"), v("follow the line", "to its end")],
    ],
  },
  {
    id: "forceps", symbol: "forceps", meaning: "the forceps (broad jaws, second in the tray)",
    clear: "Take the forceps.",
    tiers: [
      [v("the wide", "jaws…"), v("something", "to hold it with")],
      [v("forceps,", "second down"), v("take", "the broad jaws")],
      [v("forceps —", "take them"), v("take the", "forceps")],
    ],
  },
  {
    id: "position", symbol: "position", meaning: "two heart taps, I then II, to position the forceps",
    clear: "Tap the heart twice, I then II, to position the forceps.",
    tiers: [
      [v("I …", "then II"), v("twice,", "gently")],
      [v("tap the heart", "I, then II"), v("two taps", "to set them")],
      [v("tap heart:", "I, then II"), v("two heart taps", "position them")],
    ],
  },
  {
    id: "hold", symbol: "hold", meaning: "hold / keep pressure — the long-press",
    clear: "Hold the forceps open — keep holding.",
    tiers: [
      [v("don't", "let go…"), v("stay…", "stay…")],
      [v("hold them", "open"), v("press,", "and keep pressing")],
      [v("hold —", "keep holding"), v("long-press", "until it opens")],
    ],
  },
  {
    id: "void-dot", symbol: "void-dot", meaning: "the white dot inside the black interior",
    clear: "Find the white dot inside the black.",
    tiers: [
      [v("something", "white in there"), v("a star", "in the dark")],
      [v("look for", "the white dot"), v("inside:", "one white point")],
      [v("find the", "white dot"), v("the dot,", "in the black")],
    ],
  },
  {
    id: "tweezers", symbol: "tweezers", meaning: "the tweezers (slender V, third in the tray)",
    clear: "Take the tweezers.",
    tiers: [
      [v("the slender", "ones…"), v("fine tips", "for a fine thing")],
      [v("tweezers,", "third down"), v("take", "the fine V")],
      [v("tweezers —", "take them"), v("take the", "tweezers")],
    ],
  },
  {
    id: "heart-tap", symbol: "heart-tap", meaning: "tap the heart, avoiding the black interior",
    clear: "Tap the heart, avoiding the black interior.",
    tiers: [
      [v("touch it,", "not the dark"), v("the red,", "not the black")],
      [v("tap the heart,", "miss the black"), v("heart yes —", "black no")],
      [v("tap heart,", "not black"), v("tap the red,", "avoid the void")],
    ],
  },
  {
    id: "white-dot", symbol: "white-dot", meaning: "touch only the white dot",
    clear: "Touch only the white dot.",
    tiers: [
      [v("only", "the light…"), v("nothing", "but the star")],
      [v("only", "the white dot"), v("the dot.", "nothing else")],
      [v("touch only", "the white dot"), v("white dot —", "only that")],
    ],
  },
];

/** Plain readable slot texts (Dev editor defaults / accessible label). */
export const BLOOD_HINT_CLEAR: string[] = BLOOD_HINT_SLOTS.map((s) => s.clear);

/** Audited reveal economy, unchanged: 0,0,1,2,…,9 at ten failures. */
export function bloodHintCount(totalFailures: number): number {
  return totalFailures >= 2
    ? Math.min(BLOOD_HINT_SLOTS.length, totalFailures - 1)
    : 0;
}

/** Clarity grows with how much blood is already on the wall. */
export function bloodClarityTier(revealed: number): 0 | 1 | 2 {
  return revealed >= 8 ? 2 : revealed >= 5 ? 1 : 0;
}

/** Small deterministic hash so a seed gives a stable scrawl per run. */
export function scrawlHash(seed: number, slot: number, salt = 0): number {
  let h = (seed * 2654435761 + slot * 40503 + salt * 65599) >>> 0;
  h ^= h >> 13;
  h = (h * 1274126177) >>> 0;
  h ^= h >> 16;
  return (h >>> 0) / 4294967296;
}

export interface PickedBloodHint {
  slot: BloodHintSlot;
  variant: BloodHintVariant;
  tier: 0 | 1 | 2;
  variantIndex: number;
}

export function pickBloodHint(
  slotIndex: number, revealed: number, seed: number,
): PickedBloodHint {
  const slot = BLOOD_HINT_SLOTS[Math.min(BLOOD_HINT_SLOTS.length - 1, Math.max(0, slotIndex))]!;
  const tier = bloodClarityTier(revealed);
  const options = slot.tiers[tier];
  const variantIndex = Math.floor(scrawlHash(seed, slotIndex, tier * 7 + 1) * options.length) % options.length;
  return { slot, variant: options[variantIndex]!, tier, variantIndex };
}

/* ---------------- glints, markers, blur cue ---------------- */

export type GuidanceStage =
  | "scalpel" | "trace" | "forceps" | "position" | "longpress"
  | "tweezers" | "tapHeart" | "dot" | "done";

/** The tray tool that is next to take, if any — the only one that glints. */
export function glintTargetTool(stage: GuidanceStage): "scalpel" | "forceps" | "tweezers" | null {
  switch (stage) {
    case "scalpel": return "scalpel";
    case "forceps": return "forceps";
    case "tweezers": return "tweezers";
    default: return null;
  }
}

/** Seam glints before the cut (scalpel next) and while tracing. */
export function seamGlints(stage: GuidanceStage): boolean {
  return stage === "scalpel" || stage === "trace";
}

export const TOOL_GLINT_PERIOD_S = 4.9;
export const TOOL_GLINT_ACTIVE_S = 0.95;
export const SEAM_GLINT_PERIOD_S = 5.7;
export const SEAM_GLINT_ACTIVE_S = 1.15;

/**
 * Occasional glint envelope: mostly dark, one brief travelling catch of
 * light per period. Reduced motion stretches the period and softens the
 * peak (the caller also stops the travel, leaving a gentle fade).
 */
export function glintEnvelope(
  t: number, period: number, active: number, offset: number, reduced: boolean,
): { active: boolean; progress: number; alpha: number } {
  const p = reduced ? period * 1.9 : period;
  const a = reduced ? active * 1.5 : active;
  const local = (((t + offset) % p) + p) % p;
  if (local >= a) return { active: false, progress: 0, alpha: 0 };
  const progress = local / a;
  const alpha = Math.sin(progress * Math.PI) * (reduced ? 0.45 : 1);
  return { active: true, progress, alpha };
}

/** The long-press threshold the blur cue breathes on. */
export const LONG_PRESS_CUE_MS = 650;

/**
 * Blur alternation: focus swaps sides every 650ms, crossfading over
 * the first 200ms of each interval so it reads as pressure shifting,
 * not a strobe. `left`/`right` are the two ghost weights.
 */
export function blurAlternation(elapsedMs: number): {
  side: 0 | 1; left: number; right: number;
} {
  const interval = Math.floor(Math.max(0, elapsedMs) / LONG_PRESS_CUE_MS);
  const within = Math.max(0, elapsedMs) - interval * LONG_PRESS_CUE_MS;
  const fade = Math.min(1, within / 200);
  const eased = fade * fade * (3 - 2 * fade);
  const side = (interval % 2) as 0 | 1;
  // side 0 favours the left ghost, side 1 the right; weights crossfade.
  const favoured = 0.35 + 0.65 * eased;
  const other = 1 - 0.65 * eased;
  return side === 0
    ? { side, left: favoured, right: other * 0.35 }
    : { side, left: other * 0.35, right: favoured };
}

export type MarkerState = "next" | "waiting" | "done" | "resolving" | "hidden";

/** I / II marker states by stage and positioning taps so far. */
export function forcepsMarkerStates(
  stage: GuidanceStage, forcepsPosition: number,
): [MarkerState, MarkerState] {
  if (stage === "position") {
    return forcepsPosition >= 1 ? ["done", "next"] : ["next", "waiting"];
  }
  if (stage === "longpress") return ["resolving", "resolving"];
  return ["hidden", "hidden"];
}

/* ---------------- blood-drawn symbols ---------------- */

/**
 * Hand-scrawled symbol strokes in a 40x40 box. Every path is drawn
 * twice, slightly offset, so it looks finger-painted rather than
 * typeset; drips hang from a few strokes.
 */
const SYMBOL_PATHS: Record<BloodSymbol, { paths: string[]; drips: [number, number, number][]; dot?: boolean }> = {
  scalpel: {
    paths: [
      "M9 31 L24 16", "M24 16 C28 12 31 8 32 5 C28 7 24 11 21 15",
      "M12 34 L8 30", "M15 28 l3 3",
    ],
    drips: [[10, 32, 6]],
  },
  seam: {
    paths: [
      "M20 4 C17 12 23 18 20 26 C18 31 20 34 20 37",
      "M13 10 l6 2", "M27 16 l-6 2", "M13 24 l6 2", "M27 30 l-6 2",
    ],
    drips: [[20, 37, 0]],
  },
  forceps: {
    paths: [
      "M14 5 C15 14 16 22 15 30", "M27 5 C26 14 25 22 26 30",
      "M12 8 l6 1", "M23 8 l6 -1", "M15 30 c-4 1 -5 6 -1 7 c4 1 6 -3 4 -6",
      "M26 30 c4 1 5 6 1 7 c-4 1 -6 -3 -4 -6",
    ],
    drips: [[14, 36, 4]],
  },
  position: {
    paths: [
      "M12 8 C6 8 4 14 6 20 C8 26 14 27 17 22 C20 17 18 8 12 8",
      "M29 8 C23 8 21 14 23 20 C25 26 31 27 34 22 C37 17 35 8 29 8",
      "M11 13 l1 9", "M27 13 l1 9", "M32 13 l1 9",
    ],
    drips: [[12, 26, 5], [30, 26, 3]],
  },
  hold: {
    paths: [
      "M8 12 C14 6 26 6 32 12", "M11 20 C16 15 24 15 29 20",
      "M20 22 l0 10", "M14 27 l6 6 l6 -6",
    ],
    drips: [[20, 34, 4]],
  },
  "void-dot": {
    paths: [
      "M20 5 C10 5 5 13 6 21 C7 30 13 35 21 35 C29 35 35 29 34 20 C33 11 28 5 20 5",
      "M9 12 C13 8 27 8 31 12",
    ],
    drips: [[13, 33, 5]],
    dot: true,
  },
  tweezers: {
    paths: [
      "M15 36 C16 24 18 13 20 5", "M26 36 C25 24 22 13 20 5",
      "M15 27 l5 1", "M15 31 l5 1", "M21 28 l5 -1",
    ],
    drips: [[20, 6, 5]],
  },
  "heart-tap": {
    paths: [
      "M20 33 C9 25 7 16 11 11 C14 7 19 9 20 13 C21 9 26 7 29 11 C33 16 31 25 20 33",
      "M30 27 c4 0 6 3 5 6", "M27 24 c6 -1 10 3 9 8",
    ],
    drips: [[16, 29, 6]],
  },
  "white-dot": {
    paths: [
      "M20 7 C13 7 8 13 8 20 C8 27 13 33 20 33 C27 33 32 27 32 20 C32 13 27 7 20 7",
      "M6 34 L13 27", "M13 34 L6 27",
    ],
    drips: [[27, 31, 5]],
    dot: true,
  },
};

export function BloodSymbolSvg({
  symbol, size = 24, seed = 0, slot = 0, opacity = 1,
}: {
  symbol: BloodSymbol; size?: number; seed?: number; slot?: number; opacity?: number;
}) {
  const spec = SYMBOL_PATHS[symbol];
  const jitter = (scrawlHash(seed, slot, 31) - 0.5) * 1.6;
  const blood = "#9d1020";
  return (
    <svg
      width={size} height={size} viewBox="0 0 40 40" aria-hidden="true"
      style={{ opacity, transform: `rotate(${jitter * 3}deg)`, flex: "none" }}
    >
      {spec.paths.map((d, i) => (
        <g key={i}>
          <path d={d} fill="none" stroke={blood} strokeWidth={2.6} strokeLinecap="round"
            opacity={0.45} transform={`translate(${0.8 + jitter * 0.3} ${0.7})`} />
          <path d={d} fill="none" stroke={blood} strokeWidth={1.9} strokeLinecap="round"
            opacity={0.92} />
        </g>
      ))}
      {spec.dot && (
        <>
          <circle cx={20} cy={20} r={5.5} fill="rgba(255,240,247,0.28)" />
          <circle cx={20} cy={20} r={2.6} fill="#fff7fa" />
        </>
      )}
      {spec.drips.filter(([, , len]) => len > 0).map(([x, y, len], i) => (
        <path key={`drip-${i}`}
          d={`M${x} ${y} c0.6 ${len * 0.5} -0.6 ${len * 0.8} 0 ${len}`}
          fill="none" stroke={blood} strokeWidth={1.5} strokeLinecap="round" opacity={0.75} />
      ))}
    </svg>
  );
}

/* ---------------- the scrawled wall ---------------- */

const BLOOD_INKS = ["#a41623", "#8f0f1e", "#b01a2b", "#7d0a18", "#9d1020"];

function ScrawledWords({
  fragments, seed, slot,
}: { fragments: string[]; seed: number; slot: number }) {
  return (
    <span aria-hidden="true">
      {fragments.map((fragment, fi) => (
        <span key={fi} style={{ display: "inline-block", marginRight: "0.32em" }}>
          {fragment.split("").map((ch, ci) => {
            const h = scrawlHash(seed, slot, fi * 17 + ci + 3);
            const style: CSSProperties = {
              display: "inline-block",
              transform: `rotate(${(h - 0.5) * 13}deg) translateY(${(scrawlHash(seed, slot, fi * 23 + ci + 9) - 0.5) * 3.4}px)`,
              fontSize: `${0.9 + h * 0.24}em`,
              opacity: 0.78 + h * 0.22,
            };
            return <span key={ci} style={style}>{ch === " " ? " " : ch}</span>;
          })}
        </span>
      ))}
    </span>
  );
}

/**
 * The blood-hint wall: up to nine scrawls down the left side, each a
 * blood-drawn symbol plus fragmented words on an uneven baseline, with
 * a smear underneath. Sized to stay clear of the heart, tray, seam and
 * I / II markers at 390px. `overrides` (Dev editor) replace the
 * explicit wording while keeping symbol and scrawl.
 */
export function BloodHints({
  count, seed, overrides = null, preview = false,
}: {
  count: number;
  seed: number;
  overrides?: string[] | null;
  preview?: boolean;
}) {
  if (count <= 0) return null;
  const shown = BLOOD_HINT_SLOTS.slice(0, count);
  const readable = shown.map((s, i) => overrides?.[i] ?? s.clear).join(" ");
  return (
    <div
      role="note"
      aria-label={`Hints scrawled in blood: ${readable}`}
      data-blood-hints={count}
      data-blood-seed={seed}
      className={preview
        ? "pointer-events-none relative w-[150px]"
        : "pointer-events-none absolute left-1 top-[7%] z-20 w-[26vw] max-w-[240px] sm:left-4"}
      style={{
        fontFamily: "'Segoe Print','Bradley Hand','Comic Sans MS',cursive",
        fontSize: "clamp(10px, 2.7vw, 13px)",
        lineHeight: 1.08,
        fontWeight: 700,
      }}
    >
      {shown.map((slotDef, i) => {
        const picked = pickBloodHint(i, count, seed);
        const h = scrawlHash(seed, i, 41);
        const override = overrides?.[i];
        const fragments = override ? override.split(/\s+/).filter(Boolean) : picked.variant.fragments;
        return (
          <div
            key={slotDef.id}
            data-blood-hint={slotDef.id}
            data-blood-tier={picked.tier}
            data-blood-variant={picked.variantIndex}
            className="relative flex items-start"
            style={{
              gap: 3,
              marginTop: i === 0 ? 0 : 1 + h * 4,
              marginLeft: h * 12,
              transform: `rotate(${(h - 0.5) * 6.5}deg) scale(${0.94 + h * 0.12})`,
              transformOrigin: "left center",
              opacity: 0.8 + h * 0.2,
              color: BLOOD_INKS[Math.floor(scrawlHash(seed, i, 53) * BLOOD_INKS.length) % BLOOD_INKS.length],
              textShadow: "0 1px 0 rgba(70,0,8,.85), 1px 0 3px rgba(164,22,35,.5), 0 0 8px rgba(120,5,20,.45)",
              minHeight: 27,
            }}
          >
            <BloodSymbolSvg symbol={slotDef.symbol} size={23} seed={seed} slot={i}
              opacity={0.85 + h * 0.15} />
            <span className="relative" style={{ paddingTop: 2 }}>
              <ScrawledWords fragments={fragments} seed={seed} slot={i} />
              {/* smear dragged under the words */}
              <svg aria-hidden="true" width="100%" height="7" viewBox="0 0 80 7"
                preserveAspectRatio="none"
                style={{ display: "block", marginTop: -1, opacity: 0.5 }}>
                <path
                  d={`M1 ${3 + h * 2} C 22 ${1 + h * 3}, 48 ${5 - h * 2}, 79 ${2 + h * 2.5}`}
                  fill="none" stroke="#8f0f1e" strokeWidth={2.4} strokeLinecap="round" />
              </svg>
            </span>
          </div>
        );
      })}
    </div>
  );
}
