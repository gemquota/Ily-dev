/**
 * Stage 4 — Astral Navigation, expanded to a journey comparable in
 * time to Stage 1 (Opening Approach) + Stage 2 (Revelation): a
 * 160-tap minimum on either branch of ILY's first fork.
 *
 *   entry drift            18 taps  (learn the pulse, trail grows)
 *   constellation clusters 36 taps  (6 clusters × 6 pulse-order stars)
 *   starfield approach     30 taps  (destination star grows nearer)
 *   THE FORK                1 tap   (tap 85: rose/memory or pearl/quiet)
 *   chosen branch          50 taps  (distinct mechanics + scenery)
 *   merge / planet approach 24 taps (tiny planet + house resolve)
 *   enter house             1 tap
 *   total                 160 taps  either branch, exactly
 *
 * Wrong/decoy/map/sound taps never count toward the minimum and never
 * reset, kill or lock out; attempts only strengthen hints. Progress,
 * fork choice and branch progress persist locally every tap and
 * server-side at milestones, so reload resumes in the astral phase —
 * never back through Surgery. The unchosen branch stays revisit-able
 * from the astral star map once the house is reached.
 */

export type AstralFork = "rose" | "pearl";

export interface AstralJourneyState {
  /** Journey step (floor of progress), 0..160 (160 = house entered). */
  step: number;
  /** Fractional tapper progress (dark-room mechanics in space). */
  progress?: number;
  fork: AstralFork | null;
  attempts: number;
  /** Branch reward flavour earned at merge ("" until then). */
  reward: string;
  /** Branches completed on a star-map revisit after reaching the house. */
  revisited: AstralFork[];
}

export const ASTRAL_SEGMENTS = [
  { id: "drift", label: "Entry drift", taps: 18 },
  { id: "clusters", label: "Constellation clusters", taps: 36 },
  { id: "approach", label: "Starfield approach", taps: 30 },
  { id: "fork", label: "The first fork", taps: 1 },
  { id: "branch", label: "Chosen branch", taps: 50 },
  { id: "merge", label: "Merge · tiny-planet approach", taps: 24 },
  { id: "house", label: "Enter the house", taps: 1 },
] as const;

export type AstralSegmentId = (typeof ASTRAL_SEGMENTS)[number]["id"];

export const ASTRAL_TOTAL_TAPS = ASTRAL_SEGMENTS.reduce((n, s) => n + s.taps, 0); // 160
/** Step at which the fork choice is offered (the 85th tap chooses). */
export const ASTRAL_FORK_STEP = 84;
/** Step at which the house is ready to enter (159 taps done). */
export const ASTRAL_HOUSE_STEP = 159;
export const ASTRAL_BRANCH_TAPS = 50;

export function segmentForStep(step: number): {
  id: AstralSegmentId; label: string; from: number; taps: number; indexInSegment: number;
} {
  let from = 0;
  for (const seg of ASTRAL_SEGMENTS) {
    if (step < from + seg.taps) {
      return { id: seg.id, label: seg.label, from, taps: seg.taps, indexInSegment: step - from };
    }
    from += seg.taps;
  }
  const last = ASTRAL_SEGMENTS[ASTRAL_SEGMENTS.length - 1]!;
  return { id: last.id, label: last.label, from: ASTRAL_TOTAL_TAPS - 1, taps: 1, indexInSegment: 0 };
}

/** Exact minimum per branch — identical by construction. */
export function astralBranchMinimum(_fork: AstralFork): number {
  return ASTRAL_TOTAL_TAPS;
}

export const FORK_INFO: Record<AstralFork, {
  title: string; whisper: string; question: string; reward: string; revisitReward: string;
}> = {
  rose: {
    title: "the rose route",
    whisper: "petals, remembering",
    question: "which memory do you carry home?",
    reward: "a rose memory for the house",
    revisitReward: "the rose route, remembered too",
  },
  pearl: {
    title: "the pearl route",
    whisper: "quiet, held gently",
    question: "what quiet wish do you carry home?",
    reward: "a pearl wish for the house",
    revisitReward: "the pearl route, wished too",
  },
};

/**
 * Star signs: the constellation system, interspersed through
 * the tapper journey as a stacking boost. Completing each
 * figure — the drift arc, each of the six clusters, the
 * approach spiral, the chosen branch figure and the merge
 * orbit — lights one sign worth +1% on every later astral
 * tap, stacking to +10%. Signs derive from progress, so
 * they persist/resume with the journey and never regress.
 */
export interface AstralSign {
  id: string;
  glyph: string;
  title: string;
  /** Progress at which the figure completes and the sign lights. */
  atProgress: number;
}
export const ASTRAL_SIGNS: readonly AstralSign[] = [
  { id: "drift", glyph: "♈", title: "Drift sign", atProgress: 18 },
  { id: "cluster-1", glyph: "♉", title: "First cluster sign", atProgress: 24 },
  { id: "cluster-2", glyph: "♊", title: "Second cluster sign", atProgress: 30 },
  { id: "cluster-3", glyph: "♋", title: "Third cluster sign", atProgress: 36 },
  { id: "cluster-4", glyph: "♌", title: "Fourth cluster sign", atProgress: 42 },
  { id: "cluster-5", glyph: "♍", title: "Fifth cluster sign", atProgress: 48 },
  { id: "cluster-6", glyph: "♎", title: "Sixth cluster sign", atProgress: 54 },
  { id: "approach", glyph: "♏", title: "Approach sign", atProgress: 84 },
  { id: "branch", glyph: "♐", title: "Branch sign", atProgress: 135 },
  { id: "merge", glyph: "♑", title: "Merge sign", atProgress: 159 },
] as const;
export const ASTRAL_SIGN_BONUS_PERCENT_EACH = 1;
export function astralSignStacks(progress: number): number {
  return ASTRAL_SIGNS.filter((sign) => progress >= sign.atProgress).length;
}
export function astralLitSigns(progress: number): AstralSign[] {
  return ASTRAL_SIGNS.filter((sign) => progress >= sign.atProgress);
}

/** The special star the tapper rings centre on, by segment. */
export function astralSpecialStarKind(
  step: number, fork: AstralFork | null, revisit = false,
): { id: string; title: string } {
  if (revisit) {
    return fork === "pearl"
      ? { id: "pearl", title: "pearl star" }
      : { id: "rose", title: "rose bloom star" };
  }
  switch (segmentForStep(step).id) {
    case "drift": return { id: "drift", title: "drift star" };
    case "clusters": return { id: "sign", title: "sign star" };
    case "approach": return { id: "destination", title: "destination star" };
    case "fork": return { id: "fork", title: "fork star" };
    case "branch": return fork === "pearl"
      ? { id: "pearl", title: "pearl star" }
      : { id: "rose", title: "rose bloom star" };
    case "merge": return { id: "orbit", title: "orbit star" };
    case "house": return { id: "house", title: "house star" };
  }
}

/**
 * Special-star position: the journey anchor plus a small
 * orbit, so the star drifts/bounces in space the way the
 * orb roamed the dark room — tap accuracy is judged from
 * where it visibly is. Reduced motion holds it on anchor.
 */
export function astralSpecialStarPosition(args: {
  step: number;
  fork: AstralFork | null;
  timeSec: number;
  viewportWidth: number;
  viewportHeight: number;
  reduced?: boolean;
  revisitBranch?: AstralFork | null;
  revisitTaps?: number;
}): AstralPoint {
  const anchor = args.revisitBranch
    ? branchPosition(args.revisitBranch,
        Math.min(ASTRAL_BRANCH_TAPS - 1, Math.floor(args.revisitTaps ?? 0)))
    : astralTargetPosition(args.step, args.fork);
  if (args.reduced) return anchor;
  const orbitPx = 16;
  const dx = Math.cos(args.timeSec * 1.7 + args.step) * orbitPx;
  const dy = Math.sin(args.timeSec * 2.3 + args.step * 0.7) * orbitPx * 0.72;
  return astralSafePoint({
    x: anchor.x + dx / Math.max(1, args.viewportWidth),
    y: anchor.y + dy / Math.max(1, args.viewportHeight),
  });
}

/** Sparse narration fragments at journey milestones (step reached → line). */
export const ASTRAL_MILESTONES: Record<number, string> = {
  1: "follow the heartbeat",
  9: "the dark is kind here",
  18: "stars, learning your name",
  36: "halfway through the clusters",
  54: "something bright, far away",
  69: "closer. it knows you",
  84: "two ways home",
  86: "this way, then",
  110: "keep going, love",
  135: "the routes agree again",
  147: "a little house…",
  159: "there you are",
};

export function milestoneForStep(step: number, fork: AstralFork | null): string {
  if (step === 110 && fork) return FORK_INFO[fork].question;
  if (step === 135 && fork) return FORK_INFO[fork].reward;
  return ASTRAL_MILESTONES[step] ?? "";
}

/* ---------------- deterministic geometry ---------------- */

function hash(n: number, salt: number): number {
  let h = (n * 2654435761 + salt * 40503) >>> 0;
  h ^= h >> 13;
  h = (h * 1274126177) >>> 0;
  h ^= h >> 16;
  return (h >>> 0) / 4294967296;
}

const clampFrac = (v: number) => Math.min(0.9, Math.max(0.1, v));

/**
 * Keep targets/decoys clear of fixed chrome: window-star (top-left),
 * sound (top-right), Restart + skip (bottom-right). A target centre
 * under Restart is untappable — found live at step 49.
 */
export function astralSafePoint(p: { x: number; y: number }): { x: number; y: number } {
  let { x, y } = p;
  if (x > 0.6 && y > 0.7) y = 0.7;
  if (x < 0.2 && y < 0.15) y = 0.17;
  if (x > 0.8 && y < 0.15) y = 0.17;
  return { x, y };
}

export interface AstralPoint { x: number; y: number }

/** Cluster centres for the 6×6 constellation segment. */
export const CLUSTER_CENTRES: AstralPoint[] = [
  { x: 0.24, y: 0.26 }, { x: 0.62, y: 0.2 }, { x: 0.82, y: 0.42 },
  { x: 0.2, y: 0.58 }, { x: 0.52, y: 0.52 }, { x: 0.78, y: 0.74 },
];

/**
 * Where the next counted tap lives, by step. Every position is a
 * fraction of the screen, kept inside thumb-safe margins, and moves
 * every tap so the journey visibly travels: drift arc → cluster stars
 * in pulse order → inward spiral → fork → branch geometry → orbit
 * around the resolving planet.
 */
export function astralTargetPosition(step: number, fork: AstralFork | null): AstralPoint {
  return astralSafePoint(astralTargetPositionRaw(step, fork));
}

function astralTargetPositionRaw(step: number, fork: AstralFork | null): AstralPoint {
  const seg = segmentForStep(step);
  const i = seg.indexInSegment;
  switch (seg.id) {
    case "drift": {
      const u = i / 17;
      return {
        x: clampFrac(0.16 + u * 0.62 + Math.sin(i * 1.7) * 0.07),
        y: clampFrac(0.74 - u * 0.44 + Math.cos(i * 2.3) * 0.06),
      };
    }
    case "clusters": {
      const centre = CLUSTER_CENTRES[Math.floor(i / 6)]!;
      const k = i % 6;
      const ang = (k / 6) * Math.PI * 2 - Math.PI / 2 + Math.floor(i / 6) * 0.5;
      const rad = 0.085 + (k % 2) * 0.035;
      return {
        x: clampFrac(centre.x + Math.cos(ang) * rad),
        y: clampFrac(centre.y + Math.sin(ang) * rad * 1.25),
      };
    }
    case "approach": {
      const u = i / 29;
      const ang = i * 2.39996; // golden angle spiral inward
      const rad = 0.38 * (1 - u * 0.72);
      return {
        x: clampFrac(0.5 + Math.cos(ang) * rad),
        y: clampFrac(0.47 + Math.sin(ang) * rad * 1.15),
      };
    }
    case "fork":
      return { x: 0.5, y: 0.47 };
    case "branch":
      return branchPosition(fork ?? "rose", i);
    case "merge": {
      const u = i / 23;
      const ang = i * 2.39996 + 1.2;
      const rad = 0.34 * (1 - u * 0.55);
      return {
        x: clampFrac(0.5 + Math.cos(ang) * rad),
        y: clampFrac(0.47 + Math.sin(ang) * rad * 1.1),
      };
    }
    case "house":
      return { x: 0.5, y: 0.47 };
  }
}

/**
 * Branch geometry — mechanically distinct, not a recolour:
 * rose = blooming petal-stars on an opening spiral (tap each bloom);
 * pearl = pearls strung on expanding concentric rings (tap each pearl
 * as its ring carries it outward).
 */
export function branchPosition(fork: AstralFork, i: number): AstralPoint {
  return astralSafePoint(branchPositionRaw(fork, i));
}

function branchPositionRaw(fork: AstralFork, i: number): AstralPoint {
  if (fork === "rose") {
    const u = i / 49;
    const ang = i * 0.62;
    const rad = 0.1 + u * 0.3;
    return {
      x: clampFrac(0.5 + Math.cos(ang) * rad),
      y: clampFrac(0.47 + Math.sin(ang) * rad * 1.18),
    };
  }
  const ring = Math.floor(i / 10); // 5 rings × 10 pearls
  const k = i % 10;
  const ang = (k / 10) * Math.PI * 2 + ring * 0.63;
  const rad = 0.13 + ring * 0.065;
  return {
    x: clampFrac(0.5 + Math.cos(ang) * rad),
    y: clampFrac(0.47 + Math.sin(ang) * rad * 1.18),
  };
}

export const FORK_POSITIONS: Record<AstralFork, AstralPoint> = {
  rose: { x: 0.26, y: 0.46 },
  pearl: { x: 0.74, y: 0.46 },
};

/** Dim decoy stars around the current target (clusters/branch only). */
export function astralDecoyPositions(step: number, fork: AstralFork | null): AstralPoint[] {
  const seg = segmentForStep(step);
  if (seg.id !== "clusters" && seg.id !== "branch") return [];
  const target = astralTargetPosition(step, fork);
  const out: AstralPoint[] = [];
  for (let d = 0; d < 5; d++) {
    const ang = hash(step, 700 + d) * Math.PI * 2;
    const dist = 0.17 + hash(step, 760 + d) * 0.16;
    const p = {
      x: clampFrac(target.x + Math.cos(ang) * dist),
      y: clampFrac(target.y + Math.sin(ang) * dist * 1.2),
    };
    const safe = astralSafePoint(p);
    if (Math.hypot(safe.x - target.x, safe.y - target.y) > 0.13) out.push(safe);
  }
  return out;
}

/* ---------------- persistence / migration ---------------- */

export const ASTRAL_LOCAL_KEY = "ily-astral-journey";
const LEGACY_LOCAL_KEY = "ily-astral-nav";

export const emptyAstralJourney = (): AstralJourneyState => ({
  step: 0, progress: 0, fork: null, attempts: 0, reward: "", revisited: [],
});

export function normalizeAstralJourney(raw: unknown): AstralJourneyState {
  const base = emptyAstralJourney();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Record<string, unknown>;
  // Legacy 7-tap shape {step:0..6, attempts, done}: a finished legacy
  // run keeps its house; partial stars map into the cluster segment
  // (each old route star ≈ one cluster) so no progress is erased.
  if (typeof r.done === "boolean" && !("fork" in r)) {
    const oldStep = Math.min(6, Math.max(0, Math.floor(Number(r.step ?? 0)) || 0));
    const legacyStep = r.done ? ASTRAL_HOUSE_STEP : oldStep === 0 ? 0 : 18 + oldStep * 6;
    return {
      step: legacyStep,
      progress: legacyStep,
      fork: null,
      attempts: Math.min(999, Math.max(0, Math.floor(Number(r.attempts ?? 0)) || 0)),
      reward: "",
      revisited: [],
    };
  }
  const step = Math.min(ASTRAL_TOTAL_TAPS, Math.max(0, Math.floor(Number(r.step ?? 0)) || 0));
  const progress = Math.min(ASTRAL_TOTAL_TAPS,
    Math.max(step, Number(r.progress ?? step) || step));
  return {
    step,
    progress,
    fork: r.fork === "rose" || r.fork === "pearl" ? r.fork : null,
    attempts: Math.min(999, Math.max(0, Math.floor(Number(r.attempts ?? 0)) || 0)),
    reward: typeof r.reward === "string" ? r.reward.slice(0, 120) : "",
    revisited: Array.isArray(r.revisited)
      ? [...new Set(r.revisited.filter((x): x is AstralFork => x === "rose" || x === "pearl"))]
      : [],
  };
}

export function readLocalAstralJourney(): AstralJourneyState {
  if (typeof window === "undefined") return emptyAstralJourney();
  try {
    const raw = window.localStorage.getItem(ASTRAL_LOCAL_KEY);
    if (raw) return normalizeAstralJourney(JSON.parse(raw) as unknown);
    const legacy = window.localStorage.getItem(LEGACY_LOCAL_KEY);
    if (legacy) {
      const migrated = normalizeAstralJourney(JSON.parse(legacy) as unknown);
      saveLocalAstralJourney(migrated);
      return migrated;
    }
  } catch { /* fresh journey */ }
  return emptyAstralJourney();
}

export function saveLocalAstralJourney(state: AstralJourneyState): void {
  try {
    window.localStorage.setItem(ASTRAL_LOCAL_KEY, JSON.stringify(state));
  } catch { /* session progress still holds */ }
}

/** Furthest progress wins; fork/reward/revisits union — never regress. */
export function mergeAstralJourney(
  a: AstralJourneyState, b: AstralJourneyState,
): AstralJourneyState {
  const lead = (a.progress ?? a.step) >= (b.progress ?? b.step) ? a : b;
  const other = lead === a ? b : a;
  return {
    step: lead.step,
    progress: Math.max(a.progress ?? a.step, b.progress ?? b.step),
    fork: lead.fork ?? other.fork,
    attempts: Math.max(a.attempts, b.attempts),
    reward: lead.reward || other.reward,
    revisited: [...new Set([...a.revisited, ...b.revisited])],
  };
}

/** Server saves at milestones (and fork/house), local saves every tap. */
export function isAstralMilestone(step: number): boolean {
  return step % 10 === 0 || step === ASTRAL_FORK_STEP + 1 ||
    step === 135 || step === ASTRAL_HOUSE_STEP || step === ASTRAL_TOTAL_TAPS;
}
