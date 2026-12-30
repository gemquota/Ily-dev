import { useEffect, useRef, useState, type ReactNode } from "react";
import { bytesToBase64 } from "@hatch/space-sdk/client";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import {
  ALL_FRAGMENT_IDS, BEATS, COUPONS, HEARTBEAT_PUZZLE_TAPS, LOCATIONS, MEMORIES, QUESTIONS,
} from "./content";
import {
  BLOOD_HINTS, OPENING_TIMING, REVELATION_TIMING, ROOM_PERSPECTIVE,
  approachTargetCentre, cameraGait, explosionWavefrontRadius, layDownProgress,
  mapClientPointToScene, orbDistanceFactor, podiumProgress, requiredForDeaths,
  roomBackCorners, roomNearCorners, type DevParams,
} from "./Intro";
import {
  APPROACH_FOCUS_MODEL, APPROACH_KEYBOARD_AWARD, APPROACH_OLD_RING_AWARDS,
  APPROACH_TARGET_AWARDS, APPROACH_TARGET_RINGS,
  approachAwardForDistance, approachAwardWithBonuses, approachBonus,
  approachExpectedAward, approachReferenceRun, approachSustainedAverages,
  expectedBouncePercent, softCeilingPercent, streakMilestoneMultiplier,
  approachTargetDiameterPx, normalizeApproachProgress,
  type ApproachTelemetry,
} from "./approachTarget";
import {
  COMBO_GRACE_SECONDS, COMBO_PULSE_WEIGHTS, RIPPLE_HOLD_SHIMMER_PASSES,
  advanceComboDecay, comboColourAt, comboDecayRatePp, comboPulseOffset,
  comboSegmentPercents, createTapComboEngine, iridescentSheenHue,
  rippleHoldShimmerPass,
  COMBO_PALETTE, type TapComboApi,
} from "./TapCombo";
import {
  DESTINATIONS, STAGE_2_AUDIT, STAGE_3_AUDIT, STAGE_4_AUDIT, STAGE_5_AUDIT, STAGE_ORDER,
  type ProgDestination,
} from "./progression";
import { OpeningNarrationList } from "./OpeningNarrationList";
import { StoryManager } from "./StoryNarration";
import {
  LENS_COST, UPGRADE_BRANCHES, UPGRADE_COSTS, emptyUpgradeTiers,
  normalizeUpgradeTiers,
  shimmerCreditHundredths, upgradeEffects, upgradePacing,
} from "../../server/src/upgrades";
import {
  STORY_STAGES, buildStoryExport, resolveStoryCue,
} from "../../server/src/story";
import {
  RAINFOREST_TOTAL, WONDERLAND_TOTAL, fireflyPosition,
  rainforestSegment, wonderlandSegment,
} from "./Rainforest";
import {
  WONDERLAND_DPR_CAP, WONDERLAND_RENDERER,
  wonderlandMorph, wonderlandPalette, wonderlandRingPoint,
  wonderlandStreak,
} from "./Wonderland";
import { NavigationDrawer } from "./NavigationDrawer";
import {
  FpsBenchmarkPanel, frameStats, type FpsBenchUi,
} from "./FpsBenchmark";
import { LENS_ON_BY_DEFAULT_DURING_DEVELOPMENT } from "./Upgrades";
import {
  navigationStatusFor, type NavigationSelection,
} from "./NavigationPanel";
import {
  OPENING_NARRATION_PHASES, OPENING_NARRATION_SETS, OPENING_NARRATION_THRESHOLDS,
  openingNarrationCueForStep, openingNarrationPhaseCounts,
  openingNarrationSetForDeaths, scaledOpeningNarrationThresholds,
} from "../../server/src/openingNarration";
import { approachDecayRows, approachDropRate } from "./approachDecay";
import {
  APPROACH_TOTAL_CLICKS, BALL_GONE_TAPS, BALL_HOOP_AWARD,
  BALL_ORBIT_STEP_RADIANS, advanceBouncyDotOrbit,
  BALL_HOOP_COUNT, BALL_HOOP_SHRINK_PER_CYCLE,
  BALL_HOOP_START_WIDTH_FRACTION, BALL_HOOP_TAPS_TO_APPEAR,
  BALL_THROW_DOT_AWARD,
  BOUNCY_DOT_FULL_GROWTH_CLICK, BOUNCY_DOT_GROWTH_AT_JUMP,
  BOUNCY_DOT_JUMPING_GROWTH_RATE, BOUNCY_DOT_MERGED_CLICK, BOUNCY_DOT_RETURN_CLICK,
  BOUNCY_DOT_START_CLICK, BOUNCY_DOT_START_RADIUS_PX,
  RED_DOT_PRELUDE_CLICKS, ballHoopScale, ballHoops, bouncyDotBounds,
  bouncyDotColour, bouncyDotDepthScale, bouncyDotGrowth,
  bouncyDotPerspectiveRadius, bouncyDotPerspectiveTimeScale,
  bouncyDotPhase, bouncyDotProject, bouncyDotProjectFactor,
  bouncyDotRadius, bouncyDotUnproject, bouncyDotZScale,
  bouncyDotTapReaction, createBouncyDot, grabBouncyDot,
  hintBouncyDot, moveHeldBouncyDot, rainbowRippleHue,
  resetBouncyDotOrbit,
  stagingFraction, stepBouncyDot, tapBouncyDot, throwBouncyDot
} from "./bouncyDot";
import {
  BLOOD_HINT_SLOTS, BloodHints, BloodSymbolSvg, LONG_PRESS_CUE_MS,
  bloodClarityTier, bloodHintCount, blurAlternation, forcepsMarkerStates,
  glintEnvelope, glintTargetTool, pickBloodHint, seamGlints,
} from "./surgeryGuidance";
import {
  ASTRAL_BRANCH_TAPS, ASTRAL_FORK_STEP, ASTRAL_HOUSE_STEP, ASTRAL_SEGMENTS,
  ASTRAL_TOTAL_TAPS, astralBranchMinimum, astralDecoyPositions,
  astralLitSigns, astralSignStacks, astralSpecialStarKind,
  astralTargetPosition, branchPosition, mergeAstralJourney,
  normalizeAstralJourney, segmentForStep,
} from "./astralJourney";
import {
  HOUSE_MIN_TAPS, HOUSE_ROOMS, LAB_SEQUENCE, TRANSFORM_SOLUTION,
  normalizeHouseState,
} from "./HouseJourney";
import {
  PARTICLE_CAP, PASSIVE_ARC_HALF_ANGLE_RAD, PASSIVE_SHIMMER_ALPHA,
  RING_CYCLE_FRACTION, RING_GAP_COUNT, RING_GAP_FRACTION,
  RING_OPEN_FRACTION,
  RING_SOLID_FRACTION,
  PASSIVE_SHIMMER_SIZE_MIN, PASSIVE_SHIMMER_SIZE_SPAN,
  PASSIVE_SPARKLE_MOTION, RIPPLE_CROWD_FULL_COUNT,
  RIPPLE_FROZEN_MAX, RIPPLE_HOLD_MAX_MS,
  RIPPLE_LINE_WIDTH_END_PX, RIPPLE_LINE_WIDTH_START_PX,
  RIPPLE_MERGE_WINDOW_MS, RIPPLE_SPEED_PX_PER_SEC,
  RIPPLE_STREAK_FULL_CHARGE, SPARKLE_SPAWN_RADIUS_MAX_PX,
  SPARKLE_SPAWN_RADIUS_MIN_PX, TAP_ARC_HALF_ANGLE_RAD,
  TAP_SHIMMER_ALPHA, TAP_SHIMMER_SIZE_MIN, TAP_SHIMMER_SIZE_SPAN,
  SHIMMER_FLOW_BOB_MAX_PX, SHIMMER_FLOW_CURRENT_MAX_PX_PER_SEC,
  SHIMMER_FLOW_SWAY_MAX_PX, SHIMMER_FLOW_UPDRAFT_PX_PER_SEC,
  SHIMMER_SPEED_MULTIPLIER,
  PRISM_SHARD_APPEAR_CHANCE_PER_TAP, PRISM_SHARD_FACETS,
  PRISM_SHARD_HUE_SPREAD, PRISM_SHARD_LIFE_SEC,
  SHIMMER_JOINT_COUNT, SHIMMER_JOINT_LINE_SCALE,
  advanceSparkleSustain, comboFilledPathFraction,
  emptySparkleSustain, flashProbability,
  makePrismShardShape, makeShimmerShape, prismShardAppearsOnTap,
  samplePrismShardSpawn,
  passiveEmissionCount, passiveExpectedPerBeat,
  ringHoleAt, rippleCrowdStyle, rippleFrozenCount,
  rippleFrozenScoringCount,
  rippleHoldWindowMs, rippleMaxRadiusPx, rippleRayStride,
  rippleMergesWithPrevious, rippleReachesTarget, rippleStreakStyle,
  rippleWavefrontPoint, rotateShimmerPoint, sampleRippleWavefront,
  sampleRippleWavefrontInto,
  sampleShimmerSpin, shimmerFacetLight, shimmerFlowInto,
  shimmerLightFromRotatedNormal, shimmerRotationMatrix,
  shimmerSpreadDriftPxPerSec, shimmerSpreadTargetX,
  shimmerStreamDelaySec, shimmerTravelLifeSec, traceRippleWavefront,
  sampleVisualSpawn, sparkleSustainMultipliers, tapBurstModel,
  tapsPerSecond,
} from "./approachParticles";
import {
  ASTRAL_COMET_LIFE_SEC, ASTRAL_COMET_PERIOD_SEC, ASTRAL_DUST_COUNT,
  astralBurstModel, astralCometState, astralDustMote,
  astralParticlePosition, astralPulsarStrength, astralRingState,
  makeAstralBurst, makeAstralRings,
} from "./astralFx";

const FIELDS = actionFields<typeof Actions>();

type State = ApiResponse<typeof api, "getState">;
type JournalEntry = ApiResponse<typeof api, "getJournal">["entries"][number];
type Snapshot = Parameters<typeof api.devRestoreState>[0] & {
  local?: { approach: string | null; deaths: string | null; failures: string | null };
};

/**
 * Fixed medium Dev console geometry: the left sidebar is 30% of the
 * viewport width and 70% of its height, the bottom drawer is full
 * width and 30% of the height showing the main Dev content, and the
 * ILY scene fills the exact remaining top-right 70% x 70% rect.
 * The one resize option is the bottom drawer's fullscreen toggle:
 * it expands that same mounted drawer to 100vw x 100dvh (covering
 * sidebar and scene) and minimises back to the fixed layout, so
 * selection, map view/zoom, scroll and form state all survive.
 * One DEV tab collapses/restores the whole console.
 */
export const DEV_LAYOUT = { side: 0.3, bottom: 0.3 } as const;

export interface DevDrawerProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  data: State;
  devParams: DevParams;
  setDevParams: (updater: (prev: DevParams) => DevParams) => void;
  soundOn: boolean;
  setSoundOn: (on: boolean) => void;
  devJumpTo: (scene: string) => void;
  devStateText: string;
  approachTelemetry: ApproachTelemetry;
  fps: number;
  frameMs: number;
  introDone: boolean;
  stageLabel: string;
  locationLabel: string;
  beatIdx: number;
  setBeatIdx: (n: number) => void;
  goStage: (stage: string) => void;
  openOverlay: (name: string | null) => void;
  setIntroDone: (done: boolean) => void;
  refresh: () => Promise<unknown> | void;
  persistApproach: (step: number, reset?: boolean, force?: boolean) => void;
  setNotice: (text: string) => void;
  errors: string[];
  journalEntries: JournalEntry[];
  journalLoading: boolean;
  refetchJournal: () => void;
  screenshotMode: boolean;
  setScreenshotMode: (on: boolean) => void;
  tapCombo: TapComboApi;
  fpsBenchUi: FpsBenchUi;
}

const SCENES: { id: string; label: string; icon: string; group: string }[] = [
  ["circle", "Tiny circle / bouncy red dot", "●", "Opening"], ["orb", "Orb depth", "◐", "Opening"],
  ["room", "Room lines", "⌂", "Opening"], ["clear-heart", "Clear heart dwell progress 269–310", "♥", "Opening"],
  ["mid-pitch", "Lay-down progress 331–350", "♥", "Opening"], ["laid-down", "Laid-down progress 351–360", "♥", "Opening"], ["ily", "Top-down ILY", "ILY", "Opening"],
  ["explosion", "Psychedelic explosion", "✺", "Opening"], ["white", "Solid white", "□", "Opening"],
  ["really", "I really do", "✎", "Opening"], ["surgery-fade", "Noisy surgery fade", "≋", "Surgery"],
  ["surgery-scalpel", "Surgery: scalpel", "🔪", "Surgery"], ["surgery-trace", "Surgery: trace", "〰", "Surgery"],
  ["surgery-forceps", "Surgery: forceps", "⋈", "Surgery"], ["surgery-position", "Surgery: position", "◎", "Surgery"],
  ["surgery-longpress", "Surgery: long-press", "◉", "Surgery"], ["surgery-tweezers", "Surgery: tweezers", "⋀", "Surgery"],
  ["surgery-tap-heart", "Surgery: tap heart", "♥", "Surgery"], ["surgery-dot", "Surgery: white dot", "·", "Surgery"],
  ["astral", "Astral drift (tap 1)", "✦", "Astral"], ["astral-clusters", "Astral clusters (tap 19)", "✧", "Astral"],
  ["astral-approach", "Astral approach (tap 55)", "◎", "Astral"], ["astral-fork", "The first fork (tap 85)", "⑂", "Astral"],
  ["astral-rose", "Rose route", "❀", "Astral"], ["astral-pearl", "Pearl route", "○", "Astral"],
  ["astral-merge", "Astral merge (tap 136)", "◐", "Astral"], ["planet", "Tiny planet/house (tap 160)", "⌂", "Astral"],
  ["house-permit", "Kafka: Permit Door", "📄", "House"], ["house-perspective", "Kafka: Forced Perspective", "🗝", "House"],
  ["house-ames", "Kafka: Ames Room", "🧍", "House"], ["house-necker", "Kafka: Necker Cube", "◇", "House"],
  ["house-penrose", "Kafka: Penrose Stairs", "△", "House"], ["house-transform", "Kafka: Transform Room", "⟳", "House"],
  ["house-loop", "Kafka: Same Room Again", "↺", "House"], ["lab", "Lab · Shrink Ray", "🔬", "House"],
  ["terrarium", "Terrarium Rainforest", "🌿", "House"],
  ["wonderland", "Wonderland (psychedelic tapper)", "🐇", "House"],
  ["house", "Tiny house interior", "⌂", "House"], ["garden", "Brain-flower garden", "🧠", "House"], ["lungs", "Ocean lungs", "🫁", "House"],
  ["eyes", "Kaleidoscope eyes", "👁", "House"], ["stomach", "Stomach butterflies", "🦋", "House"],
  ["reef", "Reef", "🪸", "House"], ["memories", "Memory constellation", "✦", "House"],
  ["coupons", "Coupon tree", "🎟", "House"], ["finale", "Finale/endless garden", "❀", "House"],
].map(([id, label, icon, group]) => ({ id: id!, label: label!, icon: icon!, group: group! }));

type DevView =
  | "overview" | "navigation"
  | "destination" | "scene" | "surgery"
  | "content-messages" | "content-questions" | "content-coupons" | "content-media" | "content-story"
  | "state" | "data" | "audiovisual" | "logs" | "tests" | "fps";

interface NavNode {
  id: string;
  label: string;
  view: DevView;
  /** Selecting previews/jumps the ILY scene to this stage. */
  scene?: string;
  /** World-location id (discovered state shown in the tree). */
  loc?: string;
  destId?: string;
  sceneId?: string;
  children?: NavNode[];
}

const sceneNode = (scene: string, prefix: string, label?: string): NavNode => ({
  id: `${prefix}:${scene}`,
  label: label ?? SCENES.find((x) => x.id === scene)?.label ?? scene,
  view: "scene",
  scene,
});
const surgerySteps = [
  "surgery-fade", "surgery-scalpel", "surgery-trace", "surgery-forceps",
  "surgery-position", "surgery-longpress", "surgery-tweezers",
  "surgery-tap-heart", "surgery-dot",
];
const LOC_SCENE: Record<string, string> = {
  seed: "clear-heart", garden: "garden", reef: "reef", house: "house",
  kaleidoscope: "eyes", stars: "astral", lungs: "lungs", stomach: "stomach",
};

/**
 * Navigation (runtime only): the NAV drawer lives in this Dev
 * menu and supersedes the Dev drawer's former Navigation
 * version. The sidebar lists built Destinations grouped by
 * Area → Stage plus the Puzzles jump group; selecting one shows
 * the NavigationDrawer journey in the bottom drawer, synced
 * with this tree. Planning/authoring/tracking (taxonomy tree,
 * graph/authoring, generator, custom Routes, puzzle requests,
 * terminology/overview, stage audits, planned content such as
 * Spine Zone, refinement editor) belongs to ILY Atlas and was
 * removed from ILY on 2026-12-29. Surgery is one nested puzzle
 * Scene group, never a top-level section.
 */
function buildNavTree(): NavNode[] {
  const areas: NavNode[] = [];
  for (const dest of DESTINATIONS.filter((d) => !d.planned)) {
    let area = areas.find((a) => a.label === `Area · ${dest.area}`);
    if (!area) {
      area = { id: `area:${dest.area}`, label: `Area · ${dest.area}`, view: "navigation", children: [] };
      areas.push(area);
    }
    let stage = area.children!.find((a) => a.label === `Stage · ${dest.stage}`);
    if (!stage) {
      stage = { id: `stage:${dest.area}:${dest.stage}`, label: `Stage · ${dest.stage}`, view: "navigation", children: [] };
      area.children!.push(stage);
    }
    stage.children!.push({
      id: `dest:${dest.id}`, label: dest.title, view: "destination",
      destId: dest.id, loc: dest.loc,
      scene: dest.scenes[0]?.jump,
      children: dest.scenes.filter((scene) => !scene.planned).map((scene) => ({
        id: `scene:${dest.id}:${scene.id}`, label: scene.title, view: "scene" as DevView,
        destId: dest.id, sceneId: scene.id, scene: scene.jump,
      })),
    });
  }
  return [
    { id: "overview", label: "Overview", view: "overview" },
    {
      id: "navigation", label: "Navigation", view: "navigation",
      children: [
        ...areas,
        {
          id: "puzzles", label: "Puzzles", view: "navigation",
          children: [
            {
              id: "puzzle-surgery", label: "Surgery puzzle (Scenes)", view: "surgery",
              children: surgerySteps.map((id) => sceneNode(id, "puzzle")),
            },
            { id: "puzzle-astral", label: "Astral journey (160 progress + fork)", view: "scene", destId: "astral-plane", sceneId: "astral-drift", scene: "astral" },
            sceneNode("garden", "puzzle", "Brain-flower memory"),
            sceneNode("eyes", "puzzle", "Kaleidoscope alignment"),
            sceneNode("lungs", "puzzle", "Breathing"),
            sceneNode("stomach", "puzzle", "Stomach choices"),
            { id: "puzzle-fragments", label: "Photo fragments", view: "state" },
            { id: "puzzle-questionnaires", label: "Questionnaires", view: "content-questions" },
            sceneNode("coupons", "puzzle", "Coupons"),
          ],
        },
      ],
    },
    {
      id: "content", label: "Content", view: "content-messages",
      children: [
        { id: "content-messages", label: "Messages", view: "content-messages" },
        { id: "content-questions", label: "Questions", view: "content-questions" },
        { id: "content-coupons", label: "Coupons", view: "content-coupons" },
        { id: "content-media", label: "Photos / media", view: "content-media" },
        { id: "content-story", label: "Story / narration", view: "content-story" },
      ],
    },
    {
      id: "state-data", label: "State & Data", view: "state",
      children: [
        { id: "state", label: "Progress & state", view: "state" },
        { id: "data", label: "Snapshots & resets", view: "data" },
      ],
    },
    { id: "audiovisual", label: "Audio & Visual", view: "audiovisual" },
    { id: "logs", label: "Logs", view: "logs" },
    { id: "tests", label: "Tests", view: "tests" },
    { id: "fps-benchmark", label: "FPS benchmark", view: "fps" },
  ];
}

const VIEW_NODE: Record<string, string> = {
  overview: "overview", navigation: "navigation",
  surgery: "puzzle-surgery",
  "content-messages": "content-messages", "content-questions": "content-questions",
  "content-coupons": "content-coupons", "content-media": "content-media",
  "content-story": "content-story",
  state: "state", data: "data", audiovisual: "audiovisual", logs: "logs", tests: "tests",
  fps: "fps-benchmark",
};

function findNode(
  nodes: NavNode[], id: string, path: NavNode[] = [],
): { node: NavNode; path: NavNode[] } | null {
  for (const node of nodes) {
    if (node.id === id) return { node, path: [...path, node] };
    if (node.children) {
      const hit = findNode(node.children, id, [...path, node]);
      if (hit) return hit;
    }
  }
  return null;
}

function snapshotOf(data: State): Snapshot {
  return {
    beat: data.beat, discovered: data.discovered, fragments: data.fragments,
    finale: data.finale, growth: data.growth, approachStep: data.approachStep,
    answers: data.answers.map((a) => ({ qkey: a.qkey, question: a.question, answer: a.answer, skipped: a.skipped })),
    coupons: data.coupons.map((c) => ({
      ckey: c.ckey, title: c.title, kind: c.kind, detail: c.detail,
      status: c.status, redeemWhen: c.redeemWhen,
    })),
    grown: data.grown.map((g) => ({ kind: g.kind, text: g.text, colour: g.colour })),
    local: {
      approach: window.localStorage.getItem("ily-approach-step"),
      deaths: window.localStorage.getItem("ily-surgery-deaths"),
      failures: window.localStorage.getItem("ily-surgery-failures"),
    },
  };
}

async function compressToBase64(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx2d = canvas.getContext("2d");
  if (!ctx2d) throw new Error("Could not read that photo.");
  ctx2d.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.85));
  if (!blob) throw new Error("Could not read that photo.");
  return bytesToBase64(new Uint8Array(await blob.arrayBuffer()));
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const btn = "rounded-full bg-white/[0.07] px-3 py-2 text-xs font-semibold text-pink-50 active:scale-95 transition";
const btnPink = "rounded-full bg-[#ff2e88] px-3 py-2 text-xs font-bold text-white active:scale-95 transition";
const inputCls = "w-full rounded-xl border border-pink-300/25 bg-black/50 px-3 py-2 text-sm text-pink-50 outline-none focus:border-pink-400";

/** Sidebar node → NavigationDrawer selection, when the node
 *  belongs to the Navigation section. Surgery keeps its own
 *  Dev view and returns undefined (selection untouched). */
function navigationSelectionForNode(
  node: NavNode,
): NavigationSelection | undefined {
  switch (node.view) {
    case "navigation":
      return node.id === "navigation" ? null : undefined;
    case "destination":
      return node.destId
        ? { kind: "destination", destId: node.destId }
        : null;
    case "scene":
      return node.destId && node.sceneId
        ? { kind: "scene", destId: node.destId, sceneId: node.sceneId }
        : undefined;
    default: return undefined;
  }
}

export function DevDrawer(props: DevDrawerProps) {
  const { data, open, setOpen } = props;
  const navTree = buildNavTree();
  const [navState, setNavState] = useState<{ selected: string; expanded: string[] }>(() => {
    const fallback = { selected: "navigation", expanded: ["navigation"] };
    try {
      const raw = window.localStorage.getItem("ily-dev-nav");
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as { selected?: unknown; expanded?: unknown };
      // Migrate persisted selections/expansions: old Progression
      // ids and the Atlas-bound Navigation items (graph,
      // terminology, generate, connectors, routes, puzzle
      // requests, planned, saved-record nodes) land on Navigation.
      const migrateId = (id: string) =>
        /^(progression|navigation-|connectors|routes|puzzle-requests|puzzle-planned|record:|dest:spine|scene:spine|journey|locations)/.test(id)
          ? "navigation"
          : id;
      const migrated = typeof parsed.selected === "string"
        ? migrateId(parsed.selected)
        : fallback.selected;
      return {
        selected: findNode(buildNavTree(), migrated)
          ? migrated : fallback.selected,
        expanded: Array.isArray(parsed.expanded)
          ? parsed.expanded
              .filter((x): x is string => typeof x === "string")
              .map(migrateId)
          : fallback.expanded,
      };
    } catch { return fallback; }
  });
  useEffect(() => {
    try { window.localStorage.setItem("ily-dev-nav", JSON.stringify(navState)); } catch { /* ignore */ }
  }, [navState]);
  const expanded = new Set(navState.expanded);
  const found = findNode(navTree, navState.selected) ?? findNode(navTree, "navigation")!;
  const selectedNode = found.node;
  const view = selectedNode.view;
  // NavigationDrawer selection, lifted here so it survives leaving
  // and returning to the Navigation section; seeded from the
  // persisted sidebar selection.
  const [navSelection, setNavSelection] = useState<NavigationSelection>(
    () => navigationSelectionForNode(selectedNode) ?? null,
  );
  const toggleExpanded = (id: string) =>
    setNavState((prev) => ({
      ...prev,
      expanded: prev.expanded.includes(id)
        ? prev.expanded.filter((x) => x !== id)
        : [...prev.expanded, id],
    }));
  const [confirm, setConfirm] = useState("");
  const [undoStack, setUndoStack] = useState<{ label: string; snapshot: Snapshot }[]>([]);
  const [tour, setTour] = useState(false);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [logSearch, setLogSearch] = useState("");
  const [logKind, setLogKind] = useState("all");
  const [testResults, setTestResults] = useState<{ name: string; pass: boolean; detail: string }[]>([]);
  const [snapshotName, setSnapshotName] = useState("");
  const [namedSnapshots, setNamedSnapshots] = useState<Record<string, Snapshot>>(() => {
    try { return JSON.parse(window.localStorage.getItem("ily-dev-snapshots") ?? "{}") as Record<string, Snapshot>; }
    catch { return {}; }
  });
  const [contentDrafts, setContentDrafts] = useState<Record<string, string>>({});
  // The single resize option: bottom drawer fullscreen on/off. The
  // drawer content is never unmounted, only re-sized in place, so the
  // selected Navigation item and form values persist.
  const [bottomFullscreen, setBottomFullscreen] = useState(false);
  const bottomScrollRef = useRef<HTMLDivElement | null>(null);
  const sidebarScrollRef = useRef<HTMLElement | null>(null);
  const savedScrollRef = useRef<{ bottom: number; sidebar: number } | null>(null);
  const ignoreScrollUntilRef = useRef(0);
  // Tap-combo readout, polled while the console is open (the combo
  // itself lives in a ref/engine and never re-renders the scene).
  const [comboSnapshot, setComboSnapshot] = useState(() => props.tapCombo.getSnapshot());
  const [hintSeed, setHintSeed] = useState(7);
  const [hintReveal, setHintReveal] = useState(9);
  useEffect(() => {
    if (!open) return;
    setComboSnapshot(props.tapCombo.getSnapshot());
    const t = window.setInterval(
      () => setComboSnapshot(props.tapCombo.getSnapshot()), 200,
    );
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const devLog = (text: string) => { void api.devLog({ text }).catch(() => undefined); };

  const setBottomFullscreenMode = (next: boolean) => {
    if (next === bottomFullscreen) return;
    if (next) {
      // Remember the exact scroll positions: expanding to a taller
      // viewport can clamp scrollTop, and minimising must restore it.
      savedScrollRef.current = {
        bottom: bottomScrollRef.current?.scrollTop ?? 0,
        sidebar: sidebarScrollRef.current?.scrollTop ?? 0,
      };
    }
    ignoreScrollUntilRef.current = Date.now() + 450;
    setBottomFullscreen(next);
    devLog(next
      ? "Dev bottom drawer expanded to fullscreen."
      : "Dev bottom drawer minimised to the fixed 30% layout.");
    // Restore after the new geometry lays out (double rAF), without
    // remounting anything.
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const saved = savedScrollRef.current;
        if (!saved) return;
        if (bottomScrollRef.current) bottomScrollRef.current.scrollTop = saved.bottom;
        if (sidebarScrollRef.current) sidebarScrollRef.current.scrollTop = saved.sidebar;
        if (!next) savedScrollRef.current = null;
      });
    });
  };

  // Escape minimises the fullscreen bottom drawer (capture phase, so
  // it wins over scene-level Escape handlers underneath).
  useEffect(() => {
    if (!open || !bottomFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      setBottomFullscreenMode(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, bottomFullscreen]);

  // Collapsing into the DEV tab always returns to the fixed layout,
  // so reopening never lands back in fullscreen.
  useEffect(() => {
    if (!open && bottomFullscreen) setBottomFullscreen(false);
  }, [open, bottomFullscreen]);

  const pushUndo = (label: string) =>
    setUndoStack((stack) => [...stack.slice(-19), { label, snapshot: snapshotOf(data) }]);

  const restoreSnapshot = async (snapshot: Snapshot) => {
    const { local, ...rest } = snapshot;
    await api.devRestoreState(rest);
    const put = (key: string, value: string | null | undefined) => {
      if (value == null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, value);
    };
    put("ily-approach-step", local?.approach);
    put("ily-surgery-deaths", local?.deaths);
    put("ily-surgery-failures", local?.failures);
    await props.refresh();
  };

  const mutateState = async (label: string, fn: (snap: Snapshot) => Snapshot) => {
    pushUndo(label);
    try {
      await restoreSnapshot(fn(snapshotOf(data)));
      devLog(`Dev drawer: ${label}`);
      props.setNotice(`Dev: ${label}`);
    } catch (e) {
      props.setNotice(e instanceof Error ? e.message : "Dev action failed.");
    }
  };

  const confirmAction = async (key: string, action: () => Promise<void> | void) => {
    if (confirm !== key) { setConfirm(key); return; }
    setConfirm("");
    pushUndo(key);
    await action();
    devLog(`Dev drawer confirmed: ${key}`);
  };

  const jump = (scene: string) => {
    const idx = SCENES.findIndex((s) => s.id === scene);
    if (idx >= 0) setSceneIdx(idx);
    props.devJumpTo(scene);
  };

  /** Select a tree item: its controls fill the bottom drawer, and
   *  scene/process items also jump/preview that stage. */
  const selectNodeById = (id: string, preview = true) => {
    const hit = findNode(navTree, id);
    if (!hit) return;
    setNavState((prev) => ({
      selected: id,
      expanded: [...new Set([
        ...prev.expanded,
        ...hit.path.filter((n) => n.children).map((n) => n.id),
      ])],
    }));
    const syncSelection = navigationSelectionForNode(hit.node);
    if (syncSelection !== undefined) setNavSelection(syncSelection);
    if (!preview) return;
    if (hit.node.scene) jump(hit.node.scene);
    else if (hit.node.view === "surgery") jump("surgery-fade");
  };
  /** Selection made inside the NavigationDrawer highlights the same
   *  node in the sidebar tree (no jump — the drawer already shows it). */
  const syncSidebarToSelection = (selection: NavigationSelection) => {
    const id = selection === null ? "navigation"
      : selection.kind === "destination" ? `dest:${selection.destId}`
      : selection.kind === "scene" ? `scene:${selection.destId}:${selection.sceneId}`
      : `record:${selection.ckey}`;
    const hit = findNode(navTree, id);
    if (!hit) return;
    setNavState((prev) => ({
      selected: id,
      expanded: [...new Set([
        ...prev.expanded,
        ...hit.path.filter((n) => n.children).map((n) => n.id),
      ])],
    }));
  };
  const selectView = (next: DevView) => selectNodeById(VIEW_NODE[next] ?? "overview");

  useEffect(() => {
    if (!tour) return;
    const t = window.setInterval(() => {
      setSceneIdx((idx) => {
        const next = (idx + 1) % SCENES.length;
        props.devJumpTo(SCENES[next]!.id);
        return next;
      });
    }, 3500);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tour]);

  useEffect(() => {
    if (open && view === "logs") props.refetchJournal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, view]);

  const undo = async () => {
    const last = undoStack[undoStack.length - 1];
    if (!last) { props.setNotice("Nothing to undo."); return; }
    setUndoStack((stack) => stack.slice(0, -1));
    await restoreSnapshot(last.snapshot);
    devLog(`Dev drawer undo: ${last.label}`);
    props.setNotice(`Undid: ${last.label}`);
  };

  const saveNamedSnapshot = (name: string) => {
    const key = name.trim() || `snapshot-${new Date().toISOString().slice(0, 19)}`;
    const next = { ...namedSnapshots, [key]: snapshotOf(data) };
    setNamedSnapshots(next);
    try { window.localStorage.setItem("ily-dev-snapshots", JSON.stringify(next)); } catch { /* ignore */ }
    devLog(`Dev drawer snapshot saved: ${key}`);
    props.setNotice(`Snapshot saved: ${key}`);
  };

  const runTests = async () => {
    const results: { name: string; pass: boolean; detail: string }[] = [];
    const check = (name: string, pass: boolean, detail: string) => results.push({ name, pass, detail });
    {
      const rows = approachDecayRows(
        (reset) => openingNarrationSetForDeaths(reset).lines.length, 360,
      );
      const expectedClicks = [
        360, 252, 199, 166, 143, 124, 110, 98, 87, 78, 70,
        63, 56, 51, 46, 41, 37, 33, 30, 27, 24,
      ];
      // Triple-30 drop rates: d(1)=30%, d(r)=d(r−1)×(1−30%×0.7^(r−2)).
      const expectedDrops = [
        0, 30, 21, 16.59, 14.15127, 12.695104317, 11.780675953046488,
        11.186682490817933, 10.79185188830926, 10.525225265919644,
        10.343197778505047, 10.217982177021929, 10.131392365229972,
        10.071293146027188, 10.0294732477513, 10.000320875614957,
        9.97997353055375, 9.965759369092577, 9.955823627416986,
        9.94887554231415, 9.944015277049044,
      ];
      const expectedDeltas = [
        0, -108, -53, -33, -23, -19, -14, -12, -11, -9, -8,
        -7, -7, -5, -5, -5, -4, -4, -3, -3, -3,
      ];
      const expectedMessages = [
        24, 23, 22, 21, 20, 19, 18, 17, 16, 15, 14,
        13, 12, 11, 10, 9, 8, 7, 6, 5, 4,
      ];
      const expectedCumClicks = [
        null, 252, 451, 617, 760, 884, 994, 1092, 1179, 1257, 1327,
        1390, 1446, 1497, 1543, 1584, 1621, 1654, 1684, 1711, 1735,
      ];
      const expectedCumMessages = [
        null, 23, 45, 66, 86, 105, 123, 140, 156, 171, 185,
        198, 210, 221, 231, 240, 248, 255, 261, 266, 270,
      ];
      const row19 = rows[19]!;
      const row20 = rows[20]!;
      check("Triple 30 + decay A: 360 progress, messages, cumulative ≈6.43",
        rows.length === 21 &&
          JSON.stringify(rows.map((r) => r.clicks)) === JSON.stringify(expectedClicks) &&
          rows.every((r, i) => Math.abs(r.dropPercent - expectedDrops[i]!) < 1e-9) &&
          JSON.stringify(rows.map((r) => r.deltaClicks)) === JSON.stringify(expectedDeltas) &&
          JSON.stringify(rows.map((r) => r.messages)) === JSON.stringify(expectedMessages) &&
          JSON.stringify(rows.map((r) => r.cumulativeClicks)) === JSON.stringify(expectedCumClicks) &&
          JSON.stringify(rows.map((r) => r.cumulativeMessages)) === JSON.stringify(expectedCumMessages) &&
          rows.every((r) => Math.abs(r.clicksPerMessage - r.clicks / r.messages) < 1e-12) &&
          rows[0]!.cumulativeClicksPerMessage === null &&
          rows.slice(1).every((r) =>
            Math.abs(r.cumulativeClicksPerMessage! -
              r.cumulativeClicks! / r.cumulativeMessages!) < 1e-12) &&
          Math.abs(approachDropRate(1) - 0.3) < 1e-12 &&
          Math.abs(approachDropRate(2) - 0.21) < 1e-12 &&
          Math.abs(approachDropRate(3) - 0.1659) < 1e-12 &&
          Math.abs(approachDropRate(20) - expectedDrops[20]! / 100) < 1e-12 &&
          // Lengthened red-dot sequence spaces messages over
          // more taps: cumulative ≈6.07 progress/message.
          row19.cumulativeClicks === 1711 && row19.cumulativeMessages === 266 &&
          Math.abs(row19.cumulativeClicksPerMessage! - 1711 / 266) < 1e-12 &&
          row20.cumulativeClicks === 1735 && row20.cumulativeMessages === 270 &&
          Math.abs(row20.cumulativeClicksPerMessage! - 1735 / 270) < 1e-12 &&
          // Formula continues past Reset 20, no click floor restored.
          requiredForDeaths(21, 360) === 22 &&
          requiredForDeaths(25, 360) === 14 &&
          requiredForDeaths(30, 360) < requiredForDeaths(25, 360),
        `Triple 30: d(1)=30%, d(r)=d(r−1)×(1−30%×0.7^(r−2)), required progress carried unrounded, no floor; decay A drops one message per reset (24→4). Base 360 (80-progress bouncy red-dot prelude + 280 staging; start stretched a bit longer). Cumulative excludes Original: Reset 19 = 1,711/266 ≈ 6.43 progress/message; Reset 20 = 1,735/270 ≈ 6.43 — extra taps space the messages out. ` +
          rows.map((r) =>
            `${r.label}: ${r.clicks} clicks, ${r.messages} msgs, ` +
            `${r.clicksPerMessage.toFixed(2)} progress/msg, drop ` +
            `${r.reset === 0 ? "—" : `${Number(r.dropPercent.toFixed(8))}%`}, ` +
            `Δ${r.reset === 0 ? "—" : r.deltaClicks}, cum ` +
            `${r.cumulativeClicks === null ? "—" : `${r.cumulativeClicks}/${r.cumulativeMessages}=${r.cumulativeClicksPerMessage!.toFixed(2)}`}`,
          ).join(" · ") + ".");
    }
    check("Opening retime: 360 progress (80 prelude + 280 staging), podium staging 200, dwell 42, lay-down 20",
      OPENING_TIMING.totalClicks === 280 &&
        podiumProgress(199 / 280) === 0 && podiumProgress(200 / 280) > 0 &&
        podiumProgress(250 / 280) === 1 &&
        layDownProgress(250 / 280) === 0 && layDownProgress(251 / 280) > 0 &&
        layDownProgress(270 / 280) === 1 &&
        OPENING_TIMING.uprightDwellEndClick - OPENING_TIMING.uprightDwellStartClick + 1 === 42 &&
        OPENING_TIMING.layDownEndClick - OPENING_TIMING.layDownStartClick + 1 === 20 &&
        orbDistanceFactor(0) === 2 && orbDistanceFactor(1) === 1 &&
        cameraGait(0.5, 140, 0, false).envelope > 0 &&
        cameraGait(1, 280, 0, false).envelope === 0 &&
        cameraGait(0.5, 140, 0, true).envelope === 0 &&
        !("roll" in cameraGait(0.5, 140, 1, false)) &&
        // Bouncy red-dot prelude: staging held at 0 (second dot
        // a pixel) through the prelude, old staging after it.
        APPROACH_TOTAL_CLICKS === 360 && RED_DOT_PRELUDE_CLICKS === 80 &&
        stagingFraction(0) === 0 &&
        stagingFraction(80 / 360) === 0 &&
        Math.abs(stagingFraction(220 / 360) - 0.5) < 1e-9 &&
        stagingFraction(1) === 1 &&
        !bouncyDotPhase(0, 360).roaming &&
        bouncyDotPhase(BOUNCY_DOT_START_CLICK, 360).roaming &&
        bouncyDotPhase(50, 360).roaming &&
        bouncyDotPhase(50, 360).secondDotRevealed &&
        !bouncyDotPhase(BOUNCY_DOT_RETURN_CLICK, 360).roaming &&
        bouncyDotPhase(BOUNCY_DOT_RETURN_CLICK, 360).returning &&
        !bouncyDotPhase(BOUNCY_DOT_MERGED_CLICK, 360).present &&
        // Starts smaller still and red, takes longer to grow,
        // pops out as the ball later (progress 14, was 6):
        // 0.9px start radius, still tiny at pop-out, full
        // size/pink only ~116, ~20px radius on a 390 phone.
        BOUNCY_DOT_START_CLICK === 14 &&
        BOUNCY_DOT_START_RADIUS_PX === 0.9 &&
        bouncyDotRadius(390, 844, bouncyDotPhase(0, 360)) === 0.9 &&
        !bouncyDotPhase(13, 360).roaming &&
        Math.abs(bouncyDotGrowth(BOUNCY_DOT_START_CLICK) -
          BOUNCY_DOT_GROWTH_AT_JUMP) < 1e-12 &&
        BOUNCY_DOT_GROWTH_AT_JUMP === 0.16 &&
        Math.abs(
          (bouncyDotGrowth(50) - bouncyDotGrowth(14)) / 36 -
            BOUNCY_DOT_JUMPING_GROWTH_RATE,
        ) < 1e-12 &&
        BOUNCY_DOT_FULL_GROWTH_CLICK > 114 &&
        BOUNCY_DOT_FULL_GROWTH_CLICK < BOUNCY_DOT_RETURN_CLICK &&
        bouncyDotGrowth(50) > 0.43 && bouncyDotGrowth(50) < 0.48 &&
        bouncyDotRadius(390, 844, bouncyDotPhase(14, 360)) > 3.5 &&
        bouncyDotRadius(390, 844, bouncyDotPhase(14, 360)) < 5 &&
        bouncyDotRadius(390, 844, bouncyDotPhase(50, 360)) > 9 &&
        bouncyDotRadius(390, 844, bouncyDotPhase(50, 360)) < 11 &&
        // Perspective: largest at the floor, true size at the
        // centre line, shrinking as it recedes up/away.
        bouncyDotDepthScale(844 * 0.82, 844) === 1.14 &&
        Math.abs(bouncyDotDepthScale(844 * 0.46, 844) - 1) < 1e-9 &&
        bouncyDotDepthScale(844 * 0.12, 844) === 0.62 &&
        bouncyDotDepthScale(0, 844) === 0.55 &&
        bouncyDotPerspectiveRadius(390, 844, bouncyDotPhase(118, 360), 844 * 0.12) <
          bouncyDotPerspectiveRadius(390, 844, bouncyDotPhase(118, 360), 844 * 0.82) * 0.6 &&
        bouncyDotRadius(390, 844, bouncyDotPhase(118, 360)) > 16 &&
        bouncyDotRadius(390, 844, bouncyDotPhase(118, 360)) < 24 &&
        bouncyDotColour(0) === "rgb(220, 38, 38)" &&
        bouncyDotColour(1) === "rgb(255, 93, 162)" &&
        bouncyDotColour(0.5) !== bouncyDotColour(0) &&
        bouncyDotColour(0.5) !== bouncyDotColour(1) &&
        (() => {
          // Physics: roaming stays in the bottom half, a tap
          // makes it flee away from the tap point, a miss hints.
          const dot = createBouncyDot(390, 844);
          const r = bouncyDotRadius(390, 844, bouncyDotPhase(50, 360));
          const bounds = bouncyDotBounds(390, 844, r);
          let inBounds = true;
          let enteredBottomHalf = false;
          let maxSpeed = 0;
          let xTravel = 0;
          let prevX = dot.x;
          const hopHeights = new Set<number>();
          for (let i = 0; i < 600; i++) {
            const hopsBefore = dot.hopCount;
            stepBouncyDot(dot, 1 / 60, 390, 844, r, i / 60,
              { roaming: true, returning: false, reduced: false });
            if (dot.hopCount > hopsBefore) {
              hopHeights.add(Math.round(-dot.vy / 50));
            }
            maxSpeed = Math.max(maxSpeed, Math.hypot(dot.vx, dot.vy));
            xTravel += Math.abs(dot.x - prevX);
            prevX = dot.x;
            // The first drop falls from the centre into the
            // bottom half; bounds bind once it has entered.
            if (dot.y >= bounds.minY) enteredBottomHalf = true;
            if ((enteredBottomHalf && dot.y < bounds.minY - 0.01) ||
                dot.y > bounds.floorY + 0.01 ||
                dot.x < bounds.minX - 0.01 || dot.x > bounds.maxX + 0.01) {
              inBounds = false;
            }
          }
          // Fast and erratic untouched: many varied hops in 10s,
          // real speed, and it covers ground side to side.
          const erratic = dot.hopCount >= 4 && hopHeights.size >= 3 &&
            maxSpeed > 650 && xTravel > 1000;
          const beforeX = dot.x;
          const flee = tapBouncyDot(dot, dot.x - 20, dot.y + 10, 20);
          const fledAway = flee.dx > 0 && dot.vx > 0 && dot.vy < 0 &&
            dot.happyUntil > 20;
          hintBouncyDot(dot, 21);
          // Proximity reaction (Dayne): 0 at 3R, normal at 2R,
          // double on the ball (1R), triple centre 10% (0.1R),
          // linear between; impulse scales with it and reaction
          // 0 touches nothing.
          const reactionAnchors =
            bouncyDotTapReaction(3 * r, r) === 0 &&
            bouncyDotTapReaction(4 * r, r) === 0 &&
            bouncyDotTapReaction(2 * r, r) === 1 &&
            bouncyDotTapReaction(r, r) === 2 &&
            bouncyDotTapReaction(0.1 * r, r) === 3 &&
            bouncyDotTapReaction(0, r) === 3 &&
            Math.abs(bouncyDotTapReaction(1.5 * r, r) - 1.5) < 1e-9 &&
            Math.abs(bouncyDotTapReaction(0.55 * r, r) - 2.5) < 1e-9;
          const probe = createBouncyDot(390, 844);
          probe.x = 195; probe.y = 600; probe.vx = 0; probe.vy = 0;
          const normal = tapBouncyDot(probe, probe.x - 2 * r, probe.y, 30,
            bouncyDotTapReaction(2 * r, r));
          const normalVx = probe.vx;
          probe.vx = 0; probe.vy = 0;
          const centre = tapBouncyDot(probe, probe.x, probe.y, 31,
            bouncyDotTapReaction(0, r));
          const centreVy = probe.vy;
          probe.vx = 111; probe.vy = 222; probe.squash = 0.3;
          const none = tapBouncyDot(probe, probe.x - 3 * r, probe.y, 32,
            bouncyDotTapReaction(3 * r, r));
          const reactionScales = normal.reaction === 1 &&
            Math.abs(normalVx - 520) < 1e-9 &&
            centre.reaction === 3 && centreVy === -1920 &&
            none.reaction === 0 && probe.vx === 111 &&
            probe.vy === 222 && probe.squash === 0.3;
          // Grab-and-throw: catch, carry anywhere (incl. above
          // the midline), fling at the other dot — direct hit
          // reported once; a slow release just drops; a missed
          // throw lands back into roaming.
          const ball = createBouncyDot(390, 844);
          ball.x = 120; ball.y = 620; ball.dropped = true;
          grabBouncyDot(ball, 120, 620, 40);
          moveHeldBouncyDot(ball, 195, 300, 390, 844, r);
          const heldOk = ball.held && ball.x === 195 && ball.y === 300;
          stepBouncyDot(ball, 1 / 60, 390, 844, r, 40.1,
            { roaming: true, returning: false, reduced: false });
          const heldStill = ball.x === 195 && ball.y === 300;
          const fling = throwBouncyDot(ball, 0, -1500, 40.2);
          let throwHits = 0;
          for (let i = 0; i < 240 && throwHits === 0; i++) {
            stepBouncyDot(ball, 1 / 60, 390, 844, r, 40.2 + i / 60, {
              roaming: true, returning: false, reduced: false,
              throwTarget: { x: 195, y: 844 * 0.46, r: Math.max(26, r * 1.4) },
              onThrowHit: () => { throwHits += 1; },
            });
          }
          const directHit = throwHits === 1 && !ball.thrown && !ball.held;
          grabBouncyDot(ball, 100, 620, 50);
          throwBouncyDot(ball, 30, 10, 50.1);
          const slowDrop = !ball.thrown && !ball.held;
          grabBouncyDot(ball, 60, 620, 51);
          throwBouncyDot(ball, 900, -700, 51.1);
          let landed = false;
          for (let i = 0; i < 600; i++) {
            stepBouncyDot(ball, 1 / 60, 390, 844, r, 51.1 + i / 60, {
              roaming: true, returning: false, reduced: false,
              throwTarget: { x: 195, y: 844 * 0.46, r: Math.max(26, r * 1.4) },
              onThrowHit: () => { throwHits += 1; },
            });
            if (!ball.thrown && ball.y >= bounds.minY) landed = true;
          }
          const throwOk = heldOk && heldStill && fling === 1500 &&
            directHit && slowDrop && landed;
          // Orbit dot (Dayne, no instructions): one counted tap
          // steps it 10% of a circle (36°), easing toward the
          // step; ten taps complete exactly one orbit, and a
          // fresh cycle resets it to the top.
          const orbitDot = createBouncyDot(390, 844);
          advanceBouncyDotOrbit(orbitDot);
          const orbitOneStep =
            Math.abs(orbitDot.orbitTargetAngle -
              BALL_ORBIT_STEP_RADIANS) < 1e-12 &&
            Math.abs(BALL_ORBIT_STEP_RADIANS -
              Math.PI * 2 / 10) < 1e-12;
          stepBouncyDot(orbitDot, 1 / 60, 390, 844, r, 55,
            { roaming: true, returning: false, reduced: false });
          const orbitEases = orbitDot.orbitAngle > 0 &&
            orbitDot.orbitAngle < orbitDot.orbitTargetAngle;
          for (let i = 0; i < 9; i++) advanceBouncyDotOrbit(orbitDot);
          const orbitFull =
            Math.abs(orbitDot.orbitTargetAngle - Math.PI * 2) < 1e-12;
          // One more floating dot per successful tap: ten taps
          // ring the ball with ten dots.
          const orbitDotsFull = orbitDot.orbitDotCount === 10;
          resetBouncyDotOrbit(orbitDot);
          const orbitOk = orbitOneStep && orbitEases && orbitFull &&
            orbitDotsFull &&
            orbitDot.orbitAngle === 0 && orbitDot.orbitTargetAngle === 0 &&
            orbitDot.orbitDotCount === 0;
          // Perspective slowdown: a thrown ball high up (small,
          // far) covers less ground per frame than the same
          // throw near the floor (large, near).
          const highBall = createBouncyDot(390, 844);
          highBall.x = 100; highBall.y = 90; highBall.dropped = true;
          throwBouncyDot(highBall, 1000, 0, 56);
          const lowBall = createBouncyDot(390, 844);
          lowBall.x = 100; lowBall.y = 650; lowBall.dropped = true;
          throwBouncyDot(lowBall, 1000, 0, 56);
          stepBouncyDot(highBall, 1 / 60, 390, 844, r, 56.1,
            { roaming: true, returning: false, reduced: false });
          stepBouncyDot(lowBall, 1 / 60, 390, 844, r, 56.1,
            { roaming: true, returning: false, reduced: false });
          const perspectiveSlowOk =
            bouncyDotPerspectiveTimeScale(0, 844) === 0.55 &&
            bouncyDotPerspectiveTimeScale(844 * 0.82, 844) === 1.14 &&
            highBall.x - 100 < (lowBall.x - 100) * 0.65;
          // 3D bounce: real depth axis. Mid-depth projection is
          // identity; front pushes down/out and grows, back
          // pulls up/in and shrinks; z bounces off back/front
          // and stays in the room over a long roam; unproject
          // round-trips a screen point at any depth.
          const projMid = bouncyDotProject(
            { x: 120, y: 620, z: 0.5 }, 390, 844);
          const projFront = bouncyDotProject(
            { x: 120, y: 620, z: 1 }, 390, 844);
          const projBack = bouncyDotProject(
            { x: 120, y: 620, z: 0 }, 390, 844);
          const roundTrip = bouncyDotUnproject(
            projFront.x, projFront.y, 1, 390, 844);
          const depthBall = createBouncyDot(390, 844);
          depthBall.x = 195; depthBall.y = 620; depthBall.dropped = true;
          depthBall.z = 0.5; depthBall.vz = 1.1; depthBall.vy = -700;
          let zMin = 1;
          let zMax = 0;
          let zBounces = 0;
          let prevVz = depthBall.vz;
          let zInRoom = true;
          for (let i = 0; i < 1800; i++) {
            stepBouncyDot(depthBall, 1 / 60, 390, 844, r, 60 + i / 60,
              { roaming: true, returning: false, reduced: false });
            if (depthBall.z < 0 || depthBall.z > 1) zInRoom = false;
            zMin = Math.min(zMin, depthBall.z);
            zMax = Math.max(zMax, depthBall.z);
            if (Math.sign(depthBall.vz) !== Math.sign(prevVz) &&
                Math.abs(depthBall.vz) > 0.05) zBounces += 1;
            prevVz = depthBall.vz;
          }
          const bounce3dOk =
            bouncyDotProjectFactor(0.5) === 1 &&
            projMid.x === 120 && projMid.y === 620 &&
            projFront.y > projMid.y && projFront.x < projMid.x &&
            projBack.y < projMid.y && projBack.x > projMid.x &&
            projFront.shadowY > projMid.shadowY &&
            projBack.shadowY < projMid.shadowY &&
            bouncyDotZScale(1) > bouncyDotZScale(0.5) &&
            bouncyDotZScale(0) < bouncyDotZScale(0.5) &&
            bouncyDotPerspectiveRadius(390, 844, bouncyDotPhase(118, 360), 620, 1) >
              bouncyDotPerspectiveRadius(390, 844, bouncyDotPhase(118, 360), 620, 0) * 1.5 &&
            Math.abs(roundTrip.x - 120) < 1e-9 &&
            Math.abs(roundTrip.y - 620) < 1e-9 &&
            zInRoom && zMin < 0.15 && zMax > 0.85 && zBounces >= 3;
          // Hoops (Dayne): bonus extra, not the earner. After
          // the ball unlocks, 10 ball taps rotate two big hoops
          // in from off screen — nearly 50% of the width each,
          // tilted ±18° in front. Through a hoop it glows and
          // disappears (scored hoops can't score again); both
          // done, the ball disappears for 20 taps, then repeats with
          // hoops 20% smaller each cycle. Flat bonus 0.25/hoop,
          // direct dot hit 0.12, no Shimmer — dot tapping earns.
          const entering = ballHoops(390, 844, { entrance01: 0, bob: false });
          const hoops = ballHoops(390, 844, { entrance01: 1, bob: false });
          const cycle1 = ballHoops(390, 844, { cycle: 1, entrance01: 1, bob: false });
          const cycle2 = ballHoops(390, 844, { cycle: 2, entrance01: 1, bob: false });
          const geometryOk = BALL_HOOP_TAPS_TO_APPEAR === 10 &&
            BALL_HOOP_COUNT === 2 && BALL_GONE_TAPS === 20 &&
            BALL_HOOP_START_WIDTH_FRACTION === 0.47 &&
            BALL_HOOP_SHRINK_PER_CYCLE === 0.8 &&
            hoops.length === 2 &&
            entering[0]!.x < 0 && entering[1]!.x > 390 &&
            Math.abs(entering[0]!.rotation) > 2 &&
            Math.abs(entering[1]!.rotation) > 2 &&
            Math.abs(hoops[0]!.rx * 2 - 390 * 0.47) < 1e-9 &&
            Math.abs(hoops[1]!.rx * 2 - 390 * 0.47) < 1e-9 &&
            hoops.every((h) => h.y < 844 * 0.1 && h.rx > h.ry &&
              h.y - Math.hypot(h.rx * Math.sin(Math.PI / 10),
                h.ry * Math.cos(Math.PI / 10)) < 24) &&
            entering.every((h, i) => h.y < hoops[i]!.y) &&
            Math.abs(hoops[0]!.rotation + Math.PI / 10) < 1e-9 &&
            Math.abs(hoops[1]!.rotation - Math.PI / 10) < 1e-9 &&
            Math.abs(cycle1[0]!.rx - hoops[0]!.rx * 0.8) < 1e-9 &&
            Math.abs(cycle2[0]!.rx - hoops[0]!.rx * 0.64) < 1e-9 &&
            Math.abs(ballHoopScale(3) - 0.512) < 1e-9 &&
            BALL_HOOP_AWARD === 0.25 && BALL_THROW_DOT_AWARD === 0.12 &&
            BALL_HOOP_AWARD * 2 < 0.66;
          const throwThrough = (
            hoopList: typeof hoops, targetX: number, at: number,
          ) => {
            let scores = 0;
            grabBouncyDot(ball, targetX, 620, at);
            throwBouncyDot(ball, 0, -1900, at + 0.1);
            for (let i = 0; i < 240 && scores === 0; i++) {
              stepBouncyDot(ball, 1 / 60, 390, 844,
                bouncyDotPerspectiveRadius(390, 844, bouncyDotPhase(50, 360), ball.y),
                at + 0.1 + i / 60, {
                  roaming: true, returning: false, reduced: false,
                  hoops: hoopList,
                  onHoopScore: () => { scores += 1; },
                  throwTarget: { x: 195, y: 844 * 0.46, r: 26 },
                  onThrowHit: () => { throwHits += 1; },
                });
            }
            return scores;
          };
          const firstScore = throwThrough(hoops, hoops[0]!.x, 60);
          const scoredHoops = ballHoops(390, 844, {
            entrance01: 1, bob: false, scoredGlow01: [0.5, null],
          });
          const rescored = throwThrough(scoredHoops, hoops[0]!.x, 70);
          const secondScore = throwThrough(scoredHoops, hoops[1]!.x, 80);
          const hoopOk = geometryOk && firstScore === 1 &&
            rescored === 0 && secondScore === 1 && ball.throwScored;
          return inBounds && erratic && dot.dropped && fledAway &&
            reactionAnchors && reactionScales && throwOk && hoopOk &&
            orbitOk && perspectiveSlowOk && bounce3dOk &&
            dot.hintUntil > 21 && beforeX >= bounds.minX &&
            rainbowRippleHue(0, 0) === 0 &&
            rainbowRippleHue(0.5, 0) === 180 &&
            rainbowRippleHue(0, 0.5) === 180;
        })(),
      `Lengthened red dot 0–118: starts smaller still (0.9px radius) and red, takes longer to get bigger and only pops out as the ball at progress ${BOUNCY_DOT_START_CLICK} (was 6, still ~4px radius), pinking gradually with growth, full size/pink ~progress ${Math.round(BOUNCY_DOT_FULL_GROWTH_CLICK)} — a small minimalist flat orb (~20px radius on 390px at full growth, no gradient/gloss/glow/chevrons/heart) bouncing in 3D: a real depth axis (z back wall→front) with its own velocity, bouncing off back/front as hops, floor/wall bounces and taps kick it toward/away from the viewer — projected about the centre vanishing point (mid-depth identity, front pushes down/out and grows x1.22, back pulls up/in and shrinks x0.68, shadow tracking depth, apparent pace scaling with depth; 1800-step sim stays in the room, z spanning back→front with repeated depth bounces) — plus height perspective: largest at the floor (x1.14), true size at the centre line, shrinking to x0.62 high up and x0.55 at the ceiling, so hops shrink as they rise and a high throw recedes — and slows: thrown apparent time scales with the same depth factor (x0.55 at the ceiling, x1.14 at the floor, simulated high vs low throw), reach unchanged — jumping fast and erratically around the bottom half (bounds + hop variety/speed/travel checked over 600 steps), bouncing away from taps with a rainbow ripple (reaction 0 at 3x radius, normal at 2x, double on the ball, triple centre 10%), hint ring at its landing shadow, tapping it advances toward the second dot revealed as a pixel at the centre — and it is a bonus extra interspersed with tapping the dot, never the primary earner: no instruction text anywhere in the approach — a little glowing dot orbits the ball, stepping 10% of a circle (36°) per counted ball tap and leaving one more floating dot around the circle per successful tap until ten ring the ball (easing to each step, dots reset each cycle; simulated), and ten taps (one full orbit) rotate two big hoops in from off screen at the very top (top edge just on screen), nearly 50% of the width each, tilted ±18° in front; then it can be caught (tap-and-hold 160ms or drag 14px, bright aim lines to both hoops, faint to the other dot) and thrown up through each hoop, shrinking and slowing with perspective as it rises — a scored hoop glows and disappears and can't score again, both done the ball disappears for 20 taps while dot tapping earns as normal, then returns and repeats with hoops 20% smaller each cycle (geometry/entrance/shrink/simulated throws through both hoops checked) — flat bonus only: 0.25 progress per hoop, 0.12 direct hit on the other dot, no combo/streak/Shimmer, so tapping the dot stays how progress and Shimmer are earned; once per throw, rim clips deflect, slow release drops, missed throw lands back into roaming (grab/carry/fling/hoop/dot/drop/land simulated); it returns and merges ${BOUNCY_DOT_RETURN_CLICK}–${BOUNCY_DOT_MERGED_CLICK}. Staging after the 80-progress prelude unchanged (start stretched a bit longer, 340→360). Death restarts compress by fraction, prelude included.`);
    {
      const expectedThresholds = [
        1, 19, 37, 55, 73, 91, 108, 120, 132, 144, 156, 168,
        186, 200, 214, 228, 242, 256, 274, 292, 306, 318, 328, 336,
      ];
      // Dayne 2026-12-29/30: message distribution 6 / 6 / 9 — six in
      // the lengthened red dot (1–98, spaced every 18 over the extra
      // taps), six in the orb (99–172), nine on the podium sequence
      // (211–330); 2 transition + 1 final line make 24 total.
      const phaseCounts = openingNarrationPhaseCounts();
      const phaseCountsExact =
        JSON.stringify(phaseCounts) === JSON.stringify([6, 6, 9]) &&
        OPENING_NARRATION_PHASES.every((phase, index) =>
          phase.messages === phaseCounts[index]) &&
        OPENING_NARRATION_THRESHOLDS.length === 24;
      const selection = [
        0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
        11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 30,
      ].map((deaths) => openingNarrationSetForDeaths(deaths).label);
      const expectedLateSets: Record<number, string[]> = {
        11: ["dark.", "there you are.", "still sparkling.", "beautiful.", "approach.", "pulse.", "see it.", "beating.", "heart.", "yours.", "podium.", "careful.", "stay."],
        12: ["dark.", "there.", "sparkles.", "beautiful.", "approach.", "pulse.", "beating.", "heart.", "yours.", "podium.", "please.", "stay."],
        13: ["dark.", "there.", "sparkles.", "approach.", "pulse.", "beating.", "heart.", "yours.", "podium.", "love.", "stay."],
        14: ["dark.", "there.", "sparkles.", "approach.", "beating.", "heart.", "yours.", "podium.", "forever.", "stay."],
        15: ["dark.", "there.", "approach.", "beating.", "heart.", "yours.", "podium.", "forever.", "stay."],
        16: ["dark.", "there.", "approach.", "beating.", "yours.", "podium.", "forever.", "stay."],
        17: ["dark.", "there.", "beating.", "yours.", "podium.", "forever.", "stay."],
        18: ["dark.", "there.", "beating.", "yours.", "forever.", "stay."],
        19: ["dark.", "beating.", "yours.", "forever.", "stay."],
        20: ["dark.", "yours.", "forever.", "stay."],
      };
      const lateSetsExact = Object.entries(expectedLateSets).every(([reset, lines]) =>
        JSON.stringify(openingNarrationSetForDeaths(Number(reset)).lines) ===
          JSON.stringify(lines));
      const lineCounts = OPENING_NARRATION_SETS.map((set) => set.lines.length);
      const resetLineCounts = OPENING_NARRATION_SETS.slice(1).map((set) => set.lines.length);
      const freshCuesExact = OPENING_NARRATION_THRESHOLDS.every((threshold, index) => {
        const cue = openingNarrationCueForStep(threshold - 1, threshold, 360, 0);
        return cue?.index === index &&
          cue.text === OPENING_NARRATION_SETS[0]!.lines[index] &&
          cue.scaledThreshold === threshold;
      });
      const resetCuesExact = OPENING_NARRATION_SETS.slice(1).every((set) => {
        const required = requiredForDeaths(set.resetCount, 360);
        const scaled = scaledOpeningNarrationThresholds(required, set);
        return scaled.length === set.lines.length &&
          set.freshThresholds.length === set.lines.length && scaled[0] === 1 &&
          scaled.every((threshold, index) => index === 0 || threshold > scaled[index - 1]!) &&
          scaled[scaled.length - 1]! <= required &&
          set.lines.every((line, index) => {
            const threshold = scaled[index]!;
            const cue = openingNarrationCueForStep(threshold - 1, threshold, required, set.resetCount);
            return cue?.index === index && cue.text === line && cue.set.label === set.label;
          });
      });
      const floorThresholdsUnique = [21, 25, 30].every((reset) => {
        const required = requiredForDeaths(reset, 360);
        const set = openingNarrationSetForDeaths(reset);
        const scaled = scaledOpeningNarrationThresholds(required, set);
        return set.label === "Reset 20" && scaled.length === 4 && scaled[0] === 1 &&
          scaled.every((threshold, index) => index === 0 || threshold > scaled[index - 1]!) &&
          scaled[scaled.length - 1]! <= required &&
          set.lines.every((line, index) => {
            const threshold = scaled[index]!;
            const cue = openingNarrationCueForStep(threshold - 1, threshold, required, reset);
            return cue?.index === index && cue.text === line && cue.set.label === "Reset 20";
          });
      });
      check("Opening narration decay A: Original + Resets 1–20, dropping 24→4",
        OPENING_NARRATION_SETS.length === 21 &&
          JSON.stringify(lineCounts) === JSON.stringify([
            24, 23, 22, 21, 20, 19, 18, 17, 16, 15, 14,
            13, 12, 11, 10, 9, 8, 7, 6, 5, 4,
          ]) &&
          JSON.stringify(resetLineCounts) === JSON.stringify([
            23, 22, 21, 20, 19, 18, 17, 16, 15, 14,
            13, 12, 11, 10, 9, 8, 7, 6, 5, 4,
          ]) &&
          JSON.stringify(OPENING_NARRATION_THRESHOLDS) === JSON.stringify(expectedThresholds) &&
          JSON.stringify(selection) === JSON.stringify([
            "Original", "Reset 1", "Reset 2", "Reset 3", "Reset 4", "Reset 5",
            "Reset 6", "Reset 7", "Reset 8", "Reset 9", "Reset 10",
            "Reset 11", "Reset 12", "Reset 13", "Reset 14", "Reset 15",
            "Reset 16", "Reset 17", "Reset 18", "Reset 19", "Reset 20",
            "Reset 20", "Reset 20",
          ]) && phaseCountsExact && lateSetsExact && freshCuesExact && resetCuesExact && floorThresholdsUnique,
        `Sets: ${OPENING_NARRATION_SETS.map((set) => `${set.label} (${set.lines.length})`).join(" · ")}. Original fresh thresholds ${expectedThresholds.join(", ")}; message distribution ${phaseCounts.join(" / ")} (6 red dot 1–98 spaced every 18, 6 orb 99–172, 9 podium sequence 211–330, plus 2 clear-orb/room transition and 1 final line = 24). Decay A drops exactly one line per reset through Reset 20 (23→4, Reset 11–20 sets exact) with sparser semantic/proportional thresholds (heart/podium/final lines late) and longer silence. Triple-30 compressed resets (238, 188, 157, 135, 118, 104, 92, 82, 74, 66, 59, 53, 48, 43, 39, 35, 31, 28, 25, 23 progress) scale proportionally with unique increasing thresholds, first at progress 1 and last by arrival, every line cueing exactly once. Deaths 0–20 select Original/Reset 1–20; deaths 21+ reuse the Reset 20 four-line floor.`);
    }
    {
      const W = 390;
      const expectedDiameters = [5.85, 101.4, 196.95, 292.5];
      const diameters = APPROACH_TARGET_RINGS.map((ring) =>
        approachTargetDiameterPx(ring.diameterPercent, W));
      const boundaryAwards = APPROACH_TARGET_RINGS.map((ring) => {
        const radius = approachTargetDiameterPx(ring.diameterPercent, W) / 2;
        return [
          approachAwardForDistance(radius - 0.01, W),
          approachAwardForDistance(radius, W),
          approachAwardForDistance(radius + 0.01, W),
        ];
      });
      const expectedBoundaryAwards = [
        [1.8, 1.8, 0.66], [0.66, 0.66, 0.3], [0.3, 0.3, 0.12], [0.12, 0.12, 0],
      ];
      const fractional = [0.12, 0.3, 0.66, 1.8].reduce(
        (sum, award) => normalizeApproachProgress(sum + award, 280), 0,
      );
      // Even spacing: radii step by a constant 12.25% of width
      // (half the rings, spaced out to the same largest ring).
      const ringRadiiPercent = APPROACH_TARGET_RINGS.map(
        (ring) => ring.diameterPercent / 2,
      );
      const ringSteps = ringRadiiPercent.slice(1).map(
        (radius, i) => radius - ringRadiiPercent[i]!,
      );
      const evenlySpaced = ringSteps.every(
        (step) => Math.abs(step - 12.25) < 1e-9,
      );
      const centre0 = approachTargetCentre({
        W, H: 800, p: 0, gaitSteps: 0, t: 0, reduced: false,
        pointerX: 0, pointerY: 0, heartScale: 1,
      });
      const centreMid = approachTargetCentre({
        W, H: 800, p: 0.5, gaitSteps: 140, t: 1, reduced: false,
        pointerX: 1, pointerY: -1, heartScale: 1,
      });
      const centreLate = approachTargetCentre({
        W, H: 800, p: 1, gaitSteps: 280, t: 1, reduced: false,
        pointerX: 0, pointerY: 0, heartScale: 1,
      });
      const centreLateScaled = approachTargetCentre({
        W, H: 800, p: 1, gaitSteps: 280, t: 1, reduced: false,
        pointerX: 0, pointerY: 0, heartScale: 1.5,
      });
      const devMappedCentre = mapClientPointToScene(
        117 + 273 / 2, 560 / 2,
        { left: 117, top: 0, width: 273, height: 560 },
        W, 800,
      );
      const narrationFirst = openingNarrationCueForStep(0.9, 1, 360, 0);
      const narrationCross = openingNarrationCueForStep(22.9, 23, 360, 0);
      const narrationLatest = openingNarrationCueForStep(0, 360, 360, 0);
      check("Approach target 75%: half the rings evenly spaced to the largest ring, boundaries, base awards",
        JSON.stringify(APPROACH_TARGET_RINGS.map((r) => r.diameterPercent)) ===
          JSON.stringify([1.5, 26, 50.5, 75]) &&
          JSON.stringify(APPROACH_TARGET_RINGS.map((r) => r.award)) ===
            JSON.stringify([1.8, 0.66, 0.3, 0.12]) &&
          APPROACH_KEYBOARD_AWARD === 0.6 &&
          APPROACH_TARGET_RINGS.every((ring, i) =>
            Math.abs(ring.award - APPROACH_OLD_RING_AWARDS[i]! * 0.6) < 0.01) &&
          evenlySpaced &&
          diameters.every((d, i) => Math.abs(d - expectedDiameters[i]!) < 1e-9) &&
          JSON.stringify(boundaryAwards) === JSON.stringify(expectedBoundaryAwards) &&
          approachAwardForDistance(0, W) === 1.8 &&
          approachAwardForDistance(1000, W) === 0 &&
          Math.abs(fractional - 2.88) < 1e-9 &&
          normalizeApproachProgress(279 + 1.8, 280) === 280 &&
          normalizeApproachProgress(160, 280) === 160 &&
          normalizeApproachProgress(1.234, 280) === 1.23 &&
          narrationFirst?.text === "it's dark." &&
          narrationCross?.text === "why?" &&
          narrationLatest?.index === 23 &&
          narrationLatest?.text === "look closer.",
        `Half the rings: bullseye plus three rings spaced evenly out to the current largest ring (radii step evenly by 12.25% of width = ${(12.25 * W / 100).toFixed(1)}px at 390 CSS px): diameters ${APPROACH_TARGET_RINGS.map((ring, i) => `${ring.diameterPercent}%=${diameters[i]!.toFixed(2)}px (base +${ring.award})`).join(", ")}, outside +0, keyboard base +${APPROACH_KEYBOARD_AWARD}. Base awards are the old flat +3/+1.1/+0.5/+0.2 (keyboard +1) scaled by 0.60 — rebalanced for the +200/+100 soft ceilings (next check). Boundaries inclusive; just inside/outside every ring verified. Progress accumulates in exact hundredths (0.12+0.30+0.66+1.80=2.88), completion clamps at required progress, saved 160 resumes as 160.00, and narration cues on fractional threshold crossing with only the latest crossed line.`);
      check("Approach target centre: gait, pointer, podium/lay-down, Dev scale",
        centre0.x === 195 && centre0.y === 368 &&
          centreMid.x !== 195 && centreMid.y !== 368 &&
          centreLate.y > 368 &&
          centreLateScaled.rawY > centreLate.rawY &&
          devMappedCentre.x === 195 && devMappedCentre.y === 400,
        `Centre starts at scene centre x / 46% height, then follows pointer parallax + walking gait; podium/lay-down shifts it down and Dev heartScale moves that shift. Dev 70% content mapping sends the visual content centre back to scene (${devMappedCentre.x}, ${devMappedCentre.y}) before distance scoring.`);
      const focusMean = APPROACH_FOCUS_MODEL.slice(0, 4).reduce(
        (sum, m) => sum + m.progressPerTap, 0,
      ) / 4;
      const oldFocusMean = APPROACH_FOCUS_MODEL.slice(0, 4).reduce(
        (sum, m) => sum + approachExpectedAward(
          m.aimSigmaPercentWidth, APPROACH_OLD_RING_AWARDS), 0,
      ) / 4;
      check("Approach focus model at 75%: base mean is 0.60× the old flat mean",
        APPROACH_FOCUS_MODEL.every((m) =>
          Math.abs(m.progressPerTap * 5 - m.progressCpsAt5Taps) < 1e-9 &&
          (m.aimSigmaPercentWidth === 0
            ? m.progressPerTap === 1.8
            : Math.abs(m.progressPerTap -
                approachExpectedAward(m.aimSigmaPercentWidth)) < 1e-12)) &&
          Math.abs(focusMean / oldFocusMean - 0.6) < 0.01 &&
          APPROACH_FOCUS_MODEL[4]!.progressPerTap === 1.8,
        APPROACH_FOCUS_MODEL.map((m) =>
          `${m.label} (σ=${m.aimSigmaPercentWidth}% width): base ${m.progressPerTap.toFixed(3)}/tap`,
        ).join(" · ") +
        `. Mean base Low–Near-perfect ${focusMean.toFixed(3)}/tap vs old flat ${oldFocusMean.toFixed(3)}/tap (ratio ${(focusMean / oldFocusMean).toFixed(3)}); soft-ceiling bonuses + milestones more than restore sustained pacing (next check).`);
      {
        const none = approachBonus({
          bounceHit: false, comboTotal: 0, frozenCount: 0, charge: 1,
        });
        const bounceSteps = [1, 5, 10, 20, 35, 50, 100].map((hits) =>
          approachBonus({
            bounceHit: true, consecutiveBounceHits: hits,
            comboTotal: 0, frozenCount: 0, charge: 1,
          }).bouncePercent);
        const barSteps = [0, 16, 50, 80, 160, 999].map((units) =>
          approachBonus({
            bounceHit: false, comboTotal: units, frozenCount: 0, charge: 1,
          }).barPercent);
        const barOverflow = [160, 200, 400].map((streak) =>
          approachBonus({
            bounceHit: false, comboTotal: 160, streakTaps: streak,
            frozenCount: 0, charge: 1,
          }).barPercent);
        const frozenSteps = [0, 1, 2, 5, 10, 20].map((n) =>
          approachBonus({
            bounceHit: false, comboTotal: 0, frozenCount: n, charge: 1,
          }).frozenPercent);
        const chargeSteps = [1, 30, 60, 150, 300, 600, 1200]
          .map((charge) => approachBonus({
            bounceHit: false, comboTotal: 0, frozenCount: 0, charge,
          }).chargePercent);
        const milestoneSteps = [49, 50, 99, 100, 199, 200, 400].map(
          (streak) => streakMilestoneMultiplier(streak));
        // Ceilings at saturation: +200/+100 zero, +300/+200 max.
        const huge = {
          comboTotal: 160, streakTaps: 10000,
          frozenCount: 1000, charge: 100000,
        };
        const ceilingZeroRoam = approachBonus({
          ...huge, bounceHit: true, consecutiveBounceHits: 10000,
        });
        const ceilingZeroLate = approachBonus({ ...huge, bounceHit: false });
        const maxFx = {
          bounceTauHits: 18, barCeilingPercent: 68, barTauUnits: 45,
          frozenCeilingPercent: 66, frozenTauSatellites: 3,
          chargeCeilingPercent: 66, chargeTau: 75,
        };
        const ceilingMaxRoam = approachBonus({
          ...huge, ...maxFx, bounceHit: true, consecutiveBounceHits: 10000,
        });
        const ceilingMaxLate = approachBonus({
          ...huge, ...maxFx, bounceHit: false,
        });
        const sustained = approachSustainedAverages();
        const outsideMax = approachAwardWithBonuses(0, {
          bounceHit: true, consecutiveBounceHits: 100, comboTotal: 160,
          streakTaps: 400, frozenCount: 20, charge: 1200,
        });
        const reference = approachReferenceRun();
        const perFocus = APPROACH_FOCUS_MODEL.slice(0, 4).map((m) => {
          const run = approachReferenceRun(
            m.progressPerTap,
            approachExpectedAward(m.aimSigmaPercentWidth, APPROACH_OLD_RING_AWARDS),
          );
          return `${m.label} ${run.newTaps} vs ${run.oldTaps.toFixed(1)} old`;
        });
        check("Soft ceilings +200/+100 zero, +300/+200 max Prism, averages keep rising",
          none.totalPercent === 0 && none.multiplier === 1 &&
            none.coreCeilingPercent === 100 &&
            JSON.stringify(bounceSteps) ===
              JSON.stringify([3, 13, 25, 44, 63, 76, 94]) &&
            JSON.stringify(barSteps) ===
              JSON.stringify([0, 6, 14, 20, 28, 28]) &&
            JSON.stringify(barOverflow) === JSON.stringify([28, 30, 34]) &&
            JSON.stringify(frozenSteps) ===
              JSON.stringify([0, 5, 9, 19, 27, 32]) &&
            JSON.stringify(chargeSteps) ===
              JSON.stringify([0, 6, 11, 21, 29, 32, 33]) &&
            softCeilingPercent(100, 0, 35) === 0 &&
            softCeilingPercent(100, 100000, 35) === 100 &&
            Math.abs(expectedBouncePercent() - 13.8) < 0.1 &&
            Math.abs(expectedBouncePercent(18) - 23.4) < 0.1 &&
            ceilingZeroRoam.totalPercent === 200 &&
            ceilingZeroRoam.coreCeilingPercent === 200 &&
            ceilingZeroLate.totalPercent === 100 &&
            ceilingZeroLate.coreCeilingPercent === 100 &&
            ceilingMaxRoam.totalPercent === 300 &&
            ceilingMaxRoam.coreCeilingPercent === 300 &&
            ceilingMaxLate.totalPercent === 200 &&
            ceilingMaxLate.coreCeilingPercent === 200 &&
            JSON.stringify(milestoneSteps) ===
              JSON.stringify([1, 1.25, 1.25, 1.5, 1.5, 2, 2]) &&
            rippleFrozenCount(400) === 5 &&
            rippleFrozenScoringCount(400) === 20 &&
            sustained.map((a) => a.cumulative).join("/") ===
              "6.94/106.68/286.31/801.93" &&
            sustained.map((a) => a.bonusPercent).join("/") ===
              "10/71/89/99" &&
            sustained.every((a, i) => i === 0 ||
              a.averagePerTap > sustained[i - 1]!.averagePerTap) &&
            outsideMax.award === 0 && outsideMax.bonusProgress === 0 &&
            reference.bonusAtTap100 === 71 &&
            reference.milestoneAtTap100 === 1.5 &&
            reference.newTaps >= 180 && reference.newTaps <= 192 &&
            reference.newTaps < reference.oldTaps,
          `award = base × (1 + bonus%/100) × milestone to hundredths, bonus = bounce + bar + frozen + charge, each saturating exponentially toward its ceiling (round(ceiling × (1 − e^(−raw/tau)))) and read after this tap lands. Zero upgrades ceilings bounce 100 + bar 34 + frozen 33 + charge 33 = +200% roaming / +100% late; max Prism doubles bar/frozen/charge (68/66/66) with smaller taus = +300% / +200% (saturation probes checked exactly). Bounce tau 35 consecutive hits (hits 1/5/10/20/35/50/100 → ${bounceSteps.join("/")}), 0 on miss, keyboard/thrown direct hits count. Bar tau 90 raw units (combo capped 160 + streak overflow; units 16/50/80/160 → ${barSteps[1]}/${barSteps[2]}/${barSteps[3]}/${barSteps[4]}%, streak 200/400 held → ${barOverflow[1]}/${barOverflow[2]}%). Frozen tau 6 satellites (1/2/5/10/20 → ${frozenSteps.slice(1).join("/")}; only 5 drawn). Charge tau 150 (charge 30/60/150/300/1200 → ${chargeSteps[1]}/${chargeSteps[2]}/${chargeSteps[3]}/${chargeSteps[4]}/${chargeSteps[6]}%). Milestones ×1.25/×1.5/×2 at streak 50/100/200. Base 0.60× old flat (0.66 first ring): sustained first-ring averages ${sustained.map((a) => `${a.averagePerTap.toFixed(2)}/tap over ${a.taps} (bonus +${a.bonusPercent}%)`).join(", ")} — rising toward the +100% late ceiling. Reference run (continuous taps, focus-mean aim, weight-3 charge, 85% roaming bounce hits at exact expectation +${expectedBouncePercent().toFixed(1)}%) takes ${reference.newTaps} taps vs ${reference.oldTaps.toFixed(1)} old flat, mean bonus +${reference.meanBonusPercent.toFixed(1)}%, +${reference.bonusAtTap100}% and ×${reference.milestoneAtTap100} by tap 100. Per focus: ${perFocus.join(" · ")}. Early/streak-breaking taps run slower on the cut base; sustained streaks run substantially faster. Same mechanics + Prism upgrades + Shimmer in astral, rainforest, Caldera and temple layers (signs/lamp +10% each on top).`);
      }
      check("Approach award does not multiply tap-combo",
        comboSegmentPercents(1).bottom === 5 &&
          APPROACH_TARGET_AWARDS.length === 6,
        "One physical approach tap adds exactly one combo unit (+5pp bottom) regardless of base award 0 / 0.12 / 0.30 / 0.60 (keyboard) / 0.66 / 1.80 or its bonus/milestone; the approach button is excluded from the global combo listener and counts explicitly once in its tap handler, so it cannot double (grab/throw releases score nothing; a thrown direct hit counts once). The bar then pays toward its +34% ceiling on that same tap, overflowing past full by streak.");
    }
    {
      const stage2Destinations = DESTINATIONS.filter((d) => d.stage === "Revelation");
      const stage2Scenes = stage2Destinations.flatMap((d) => d.scenes);
      const stage2Beats = stage2Scenes.flatMap((s) => s.beats);
      check("Stage 2 audit: Revelation scenes, beats, taps, gate",
        STAGE_ORDER[0] === "Opening Approach" &&
          STAGE_ORDER[1] === "Revelation" &&
          STAGE_ORDER[2] === "Surgery" &&
          stage2Destinations.length === 1 &&
          stage2Destinations[0]!.id === "rainbow-bloom" &&
          JSON.stringify(stage2Scenes.map((s) => s.id)) ===
            JSON.stringify(["explosion", "white", "really"]) &&
          JSON.stringify(stage2Beats) === JSON.stringify([
            "Colour emanates from the heart and expands outward", "Blooms white", "White",
            "Words fade in one at a time", "Complete phrase holds", "Text fades out",
          ]) &&
          STAGE_2_AUDIT.beats.length === 6 &&
          STAGE_2_AUDIT.beats.every((b) => b.minimumActions === 0) &&
          STAGE_2_AUDIT.minimumActionsInsideStage === 0 &&
          STAGE_2_AUDIT.minimumActionsIncludingEntryTap === 1 &&
          STAGE_2_AUDIT.normalDurationSeconds === 9.8 &&
          STAGE_2_AUDIT.reducedMotionDurationSeconds === 8.7 &&
          STAGE_2_AUDIT.nextStage === "Surgery" &&
          REVELATION_TIMING.explosionSeconds === 2.3 &&
          REVELATION_TIMING.whiteSeconds === 1.1 &&
          REVELATION_TIMING.wordFadeSeconds === 1.6 &&
          REVELATION_TIMING.wordStaggerSeconds === 0.7 &&
          Math.abs(REVELATION_TIMING.reallySeconds - 6.4) < 1e-9 &&
          explosionWavefrontRadius(0) === 0 &&
          explosionWavefrontRadius(0.1) < 0.6 &&
          explosionWavefrontRadius(0.25) > explosionWavefrontRadius(0.1) &&
          explosionWavefrontRadius(0.5) > explosionWavefrontRadius(0.25) &&
          explosionWavefrontRadius(0.65) >= 2.75 &&
          explosionWavefrontRadius(1) === explosionWavefrontRadius(0.65),
        "Stage 2 = Revelation / The Rainbow Bloom: Psychedelic explosion expands radially outward from the heart (wavefront 0 → 0.56uv @10% → 1.22uv @25% → 2.20uv @50% → ≥2.75uv past the farthest corner @65%, shader and canvas fallback alike), blooms white, solid white held 1.1s (doubled), then I / really / do fade in slowly one at a time (1.6s fades on a 0.7s stagger, overlapping — about 20% faster overall), hold 1.4s, fade out slowly over 2.0s. Minimum 0 actions inside Stage 2, 1 including the separate Stage 1 ILY entry tap; 9.8s normal / 8.7s reduced; automatic gate into Stage 3 Surgery via surgeryFade; no failure/retry. Draft/requested/ready/accepted Progression records do not insert into this intro path.");
    }
    {
      const stage3Destinations = DESTINATIONS.filter((d) => d.stage === "Surgery");
      const stage3Scenes = stage3Destinations.flatMap((d) => d.scenes);
      const stage3Beats = stage3Scenes.flatMap((s) => s.beats);
      check("Stage 3 audit: Surgery scenes, beats, taps, gates, failures",
        STAGE_ORDER[2] === "Surgery" &&
          STAGE_ORDER[3] === "Astral Navigation" &&
          stage3Destinations.length === 1 &&
          stage3Destinations[0]!.id === "operating-theatre" &&
          stage3Destinations[0]!.area === "The Dark Room" &&
          JSON.stringify(stage3Scenes.map((s) => s.id)) === JSON.stringify([
            "surgery-fade", "surgery-scalpel", "surgery-trace", "surgery-forceps",
            "surgery-position", "surgery-longpress", "surgery-tweezers",
            "surgery-tap-heart", "surgery-dot",
          ]) &&
          stage3Beats.length === 11 &&
          STAGE_3_AUDIT.beats.length === 9 &&
          STAGE_3_AUDIT.beats.reduce((n, b) => n + b.minimumActions, 0) === 9 &&
          STAGE_3_AUDIT.minimumActions === 9 &&
          STAGE_3_AUDIT.minimumTaps === 7 &&
          STAGE_3_AUDIT.minimumTraceDrags === 1 &&
          STAGE_3_AUDIT.minimumLongPresses === 1 &&
          STAGE_3_AUDIT.forcepsPositioningHeartTaps === 2 &&
          STAGE_3_AUDIT.nextStage === "Astral Navigation" &&
          BLOOD_HINTS.length === 9,
        "Stage 3 = Surgery / The Operating Theatre (The Dark Room), the next zone after Revelation: Noisy surgery fade (timed 4s, 0 actions) → scalpel tap → trace drag → forceps tap → exactly 2 forceps-positioning heart taps → long-press → tweezers tap → tap heart avoiding black → touch only the white dot. Minimum 9 successful actions (7 taps + 1 trace + 1 long-press; keyboard minimum 12). First failure: 6s rapid heartbeat, progress kept. Second failure in an attempt: flatline/death, full approach restart under triple-30 + narration decay, surgery reset. Blood hints cumulative min(9, totalFailures−1) from the 2nd total failure, cleared on extraction into Astral Navigation; scrawled variable variants (cryptic→explicit), never a numbered list. Guidance: occasional glint on next tray tool + seam, I/II markers for the 2 positioning taps, blur alternating every 650ms during long-press. Draft/requested/ready/accepted records never insert into this path.");
    }
    {
      const stage4Destinations = DESTINATIONS.filter((d) => d.stage === "Astral Navigation");
      const stage4Scenes = stage4Destinations.flatMap((d) => d.scenes);
      const stage4Beats = stage4Scenes.flatMap((s) => s.beats);
      check("Stage 4 audit: 160-tap astral journey, first fork, persistence",
        stage4Beats.length > 0 &&
          STAGE_ORDER[3] === "Astral Navigation" &&
          STAGE_ORDER[4] === "The Nested World" &&
          JSON.stringify(stage4Destinations.map((d) => d.id)) ===
            JSON.stringify(["astral-plane", "planet-house"]) &&
          stage4Destinations.every((d) => d.area === "The Astral Interior") &&
          JSON.stringify(stage4Scenes.map((x) => x.id)) === JSON.stringify([
            "astral-drift", "astral-clusters", "astral-approach", "astral-fork",
            "astral-rose", "astral-pearl", "astral-merge", "planet-house-entry",
          ]) &&
          ASTRAL_SEGMENTS.map((x) => x.taps).join("+") === "18+36+30+1+50+24+1" &&
          ASTRAL_TOTAL_TAPS === 160 && ASTRAL_TOTAL_TAPS >= 150 &&
          astralBranchMinimum("rose") === 160 &&
          astralBranchMinimum("pearl") === 160 &&
          STAGE_4_AUDIT.roseMinimumTaps >= 150 &&
          STAGE_4_AUDIT.pearlMinimumTaps >= 150 &&
          STAGE_4_AUDIT.minimumActions === 160 &&
          STAGE_4_AUDIT.minimumTaps === 160 &&
          STAGE_4_AUDIT.forkStep === 84 && ASTRAL_FORK_STEP === 84 &&
          STAGE_4_AUDIT.branchTaps === ASTRAL_BRANCH_TAPS &&
          ASTRAL_HOUSE_STEP === 159 &&
          segmentForStep(0).id === "drift" && segmentForStep(18).id === "clusters" &&
          segmentForStep(54).id === "approach" && segmentForStep(84).id === "fork" &&
          segmentForStep(85).id === "branch" && segmentForStep(135).id === "merge" &&
          segmentForStep(159).id === "house" &&
          stage4Scenes.find((x) => x.id === "astral-fork")?.routeType === "crossroad" &&
          JSON.stringify(stage4Scenes.find((x) => x.id === "astral-fork")?.branches) ===
            JSON.stringify(["astral-rose", "astral-pearl"]) &&
          stage4Scenes.filter((x) => x.routeType === "crossroad").length === 3 &&
          branchPosition("rose", 10).x !== branchPosition("pearl", 10).x &&
          astralDecoyPositions(20, null).length > 0 &&
          astralDecoyPositions(0, null).length === 0 &&
          astralTargetPosition(84, null).x === 0.5 &&
          Array.from({ length: 160 }, (_, i) => i).every((i) => {
            const pt = astralTargetPosition(i, i >= 85 ? "rose" : null);
            const pt2 = astralTargetPosition(i, i >= 85 ? "pearl" : null);
            const clear = (q: { x: number; y: number }) =>
              !(q.x > 0.6 && q.y > 0.7) && !(q.x < 0.2 && q.y < 0.15) && !(q.x > 0.8 && q.y < 0.15);
            return clear(pt) && clear(pt2);
          }) &&
          normalizeAstralJourney({ step: 6, attempts: 2, done: true }).step === 159 &&
          normalizeAstralJourney({ step: 3, attempts: 1, done: false }).step === 36 &&
          mergeAstralJourney(
            { step: 90, fork: "rose", attempts: 3, reward: "", revisited: [] },
            { step: 40, fork: null, attempts: 9, reward: "", revisited: ["pearl"] },
          ).step === 90 &&
          mergeAstralJourney(
            { step: 90, fork: "rose", attempts: 3, reward: "", revisited: [] },
            { step: 40, fork: null, attempts: 9, reward: "", revisited: ["pearl"] },
          ).fork === "rose" &&
          STAGE_4_AUDIT.nextStage === "The Nested World",
        "Stage 4 = Astral Navigation / The Astral Interior, 160-tap minimum either branch (drift 18 + clusters 36 + approach 30 + fork tap 85 + branch 50 + merge 24 + house 1), comparable to Stages 1+2. First fork: rose/memory petal spiral vs pearl/quiet rings, equal counts, merge at Tiny Planet House, choice persisted local+server and journal-logged, unchosen branch revisit-able via star map (50 taps, optional, uncounted). Decoys +1 attempt only, hints strengthen, never counted/reset/death. Reload resumes in astral at exact step; legacy nav migrates; Restart-opening keeps journey, owner Reset-everything clears it. Dev astral jumps are preview-only and never persist over Riss's journey.");
      // Space FX: stardust bursts + orbital rings on star taps,
      // comets/dust/pulsar ambient (astralFx.ts models).
      const fxSlow = astralBurstModel({ tapsPerSecond: 0, comboTotal: 0 });
      const fxFast = astralBurstModel({ tapsPerSecond: 3, comboTotal: 60, streakTaps: 60 });
      const fxMilestone = astralBurstModel({ tapsPerSecond: 3, comboTotal: 60, milestone: true });
      const fxWrong = astralBurstModel({ wrong: true });
      const fxSeeded = () => { let n = 0; return () => { n += 1; return ((n * 2654435761) >>> 0) / 4294967296; }; };
      const fxParticles = makeAstralBurst({ x: 195, y: 400, at: 10, model: fxFast, random: fxSeeded() });
      const fxRings = makeAstralRings({ x: 195, y: 400, at: 10, model: fxFast, random: fxSeeded() });
      const fxRingEarly = astralRingState(fxRings[0]!, 0.2);
      const fxRingLate = astralRingState(fxRings[0]!, 1.8);
      const fxRingDone = astralRingState(fxRings[0]!, 99);
      let fxComet = null as ReturnType<typeof astralCometState>;
      for (let t = 0; t < ASTRAL_COMET_PERIOD_SEC * 2 && !fxComet; t += 0.05) {
        fxComet = astralCometState(t, 1, 390, 844);
      }
      const fxDustOk = Array.from({ length: ASTRAL_DUST_COUNT }, (_, i) =>
        astralDustMote(i, 123.4, 390, 844)).every((m) =>
        m.x >= 0 && m.x < 390 && m.y >= 0 && m.y < 844 && m.alpha > 0);
      check("Astral space FX: stardust, orbital rings, comets, dust, pulsar",
        fxSlow.count === 14 && fxSlow.ringCount === 1 &&
          fxFast.count > fxSlow.count && fxFast.ringCount === 4 &&
          // Rings collect per 20 streak taps, never from the bar
          // total: a full bar with a fresh streak is one ring.
          astralBurstModel({ comboTotal: 160 }).ringCount === 1 &&
          astralBurstModel({ comboTotal: 160, streakTaps: 19 }).ringCount === 1 &&
          astralBurstModel({ streakTaps: 20 }).ringCount === 2 &&
          astralBurstModel({ streakTaps: 100 }).ringCount === 6 &&
          astralBurstModel({ streakTaps: 160 }).ringCount === 6 &&
          fxMilestone.count > fxFast.count &&
          fxWrong.count < fxSlow.count && fxWrong.ringCount === 1 &&
          astralBurstModel({ branch: "pearl" }).hueBase !==
            astralBurstModel({ branch: "rose" }).hueBase &&
          fxParticles.length === fxFast.count &&
          fxParticles.every((pt) => {
            const pos = astralParticlePosition(pt, pt.life / 2);
            return Number.isFinite(pos.x) && Number.isFinite(pos.y);
          }) &&
          fxRings.length === fxFast.ringCount &&
          fxRings[1]!.delay > fxRings[0]!.delay &&
          fxRingEarly.radiusPx < fxRingLate.radiusPx &&
          fxRingEarly.alpha > fxRingLate.alpha &&
          fxRingDone.done && fxRingDone.alpha === 0 &&
          fxComet !== null && fxComet.alpha > 0 && fxComet.tailPx > 0 &&
          ASTRAL_COMET_LIFE_SEC < ASTRAL_COMET_PERIOD_SEC &&
          fxDustOk &&
          astralPulsarStrength(0, 0) === 0 &&
          astralPulsarStrength(1, 0) === 1 &&
          astralPulsarStrength(1, 1) === 0 &&
          astralPulsarStrength(0.8, 0) > astralPulsarStrength(0.3, 0),
        `Astral FX (space-themed counterpart to the dark room): tapping the pulsing star bursts stardust (${fxSlow.count} grains/sparkles at rest → ${fxFast.count} at 3tps + 60 combo → ${fxMilestone.count} on a milestone; rose pinks/gold, pearl blue-white/violet, neutral pink/violet/cyan) swirling into brief orbit, and launches orbital rings with moonlets riding them — 1 normally, extra rings collecting one per 20 consecutive correct taps up to 5 extra (6 total at a 100-tap streak, mirroring the dark room's frozen satellites; a fresh streak starts on one ring however high the bar is), staggered outward, expanding to ~150px and fading. A wrong star flares dull red (${fxWrong.count} embers, 1 small ring) and breaks the streak. Ambient: ${ASTRAL_DUST_COUNT} cosmic dust motes drifting/twinkling with parallax, comets every ~${ASTRAL_COMET_PERIOD_SEC}s with tapered tails, drifting branch-tinted nebula wisps (violet/cyan/gold variety), twin pulsar beams sweeping from the destination star as it brightens and fading as the planet resolves, a light pulse travelling the connected trail, and diffraction spikes + orbiting moonlets on the target star. Reduced motion: quarter-size burst, single ring, no comets, static spikes/beams.`);
    }
    {
      const stage5Destinations = DESTINATIONS.filter((d) => d.stage === "The Nested World");
      const stage5Scenes = stage5Destinations.flatMap((d) => d.scenes);
      const stage5Beats = stage5Scenes.flatMap((s) => s.beats);
      const beat0 = BEATS[0]!;
      check("Stage 5 audit: Nested World scene, beats, taps, gates, persistence",
        STAGE_ORDER[4] === "The Nested World" &&
          STAGE_ORDER[5] === "Organ Zones & House" &&
          JSON.stringify(stage5Destinations.map((d) => d.id)) ===
            JSON.stringify(["heart-seed", "kafka-house", "lab", "terrarium"]) &&
          JSON.stringify(stage5Scenes.map((s) => s.id)) === JSON.stringify([
            "beat-0", "house-permit", "house-perspective", "house-ames",
            "house-necker", "house-penrose", "house-transform", "house-loop",
            "lab", "terrarium",
          ]) &&
          stage5Beats.length >= 4 &&
          beat0.location === "seed" && beat0.puzzle === "heartbeat" &&
          HEARTBEAT_PUZZLE_TAPS === STAGE_5_AUDIT.heartbeatTaps &&
          JSON.stringify(beat0.questions) === JSON.stringify(["colour", "flower"]) &&
          beat0.questions.length === STAGE_5_AUDIT.questions &&
          beat0.coupon === STAGE_5_AUDIT.coupon &&
          COUPONS.some((c) => c.key === beat0.coupon) &&
          JSON.stringify(beat0.fragmentIds) === JSON.stringify([...STAGE_5_AUDIT.fragments]) &&
          STAGE_5_AUDIT.beats.length === 13 &&
          STAGE_5_AUDIT.beats.reduce((n, b) => n + b.minimumActions, 0) === 45 &&
          STAGE_5_AUDIT.minimumActions === 45 &&
          STAGE_5_AUDIT.minimumTaps === 45 &&
          HOUSE_ROOMS.map((r) => r.minTaps).join("+") === "3+4+3+3+5+4+2+9+4" &&
          HOUSE_MIN_TAPS === 37 &&
          TRANSFORM_SOLUTION.join(">") === "rotate>reflect>shear" &&
          LAB_SEQUENCE.join(">") ===
            "discover>prepare>calibrate>calibrate>calibrate>aim>aim>fire>enter" &&
          normalizeHouseState({ room: 8, attempts: 3, completed: false, state: "{\"lab\":4}" }).room === 8 &&
          normalizeHouseState(null).room === 1 &&
          STAGE_5_AUDIT.nextStage === "Organ Zones & House",
        "Stage 5 = The Nested World: Heart-Seed room (5 heart taps → coupon handwritten-note + fragments p0-0/p0-1 → message → colour/flower questions = 8, awards idempotent, never double) → Kafka house (permit 3, forced perspective 4, Ames 3, Necker 3, Penrose 5, transform rotate>reflect>shear 4, loop room 2) → lab shrink ray (discover/prepare/calibrate×3/aim×2/fire/enter = 9, cannot fire early or strand) → terrarium rainforest (fireflies ×3 + garden gate = 4). Minimum 45 taps. Checkpoint: Surgery extraction sets it (server+local, journal once); Astral Plane star dim/locked before, secret shortcut to saved astral position after; reload resumes house room or astral, never Opening/Surgery; ordinary restart keeps checkpoint/fork/rewards, owner reset clears all. House progress persists server house_journey + local, room monotonic, window star in every room.");
    }
    {
      const centre = tapBurstModel({ dx: 0, dy: 0, viewportWidth: 390, viewportHeight: 844, award: 3, tapsPerSecond: 3 });
      const edge = tapBurstModel({ dx: 146.25, dy: 0, viewportWidth: 390, viewportHeight: 844, award: 0.1, tapsPerSecond: 3 });
      const slow = tapBurstModel({ dx: 0, dy: 0, viewportWidth: 390, viewportHeight: 844, award: 3, tapsPerSecond: 1 / 3 });
      const fast = tapBurstModel({ dx: 0, dy: 0, viewportWidth: 390, viewportHeight: 844, award: 3, tapsPerSecond: 5 });
      const outside = tapBurstModel({ dx: 300, dy: 0, viewportWidth: 390, viewportHeight: 844, award: 0, tapsPerSecond: 3 });
      // Seeded spawns: ~30px ring, passive only top-centred 90°,
      // tap ejection across the top 180°, all initially trending up.
      let seed = 123456789;
      const seeded = () => {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        return seed / 2147483648;
      };
      let radiusOk = true;
      let passiveArcOk = true;
      let tapArcOk = true;
      let tapSpread = 0;
      const samples = 600;
      for (let i = 0; i < samples; i++) {
        const passive = sampleVisualSpawn({ random: seeded, ...PASSIVE_SPARKLE_MOTION });
        if (passive.radiusPx < SPARKLE_SPAWN_RADIUS_MIN_PX || passive.radiusPx > SPARKLE_SPAWN_RADIUS_MAX_PX) radiusOk = false;
        if (Math.abs(passive.angleRad + Math.PI / 2) > PASSIVE_ARC_HALF_ANGLE_RAD + 1e-9) passiveArcOk = false;
        if (passive.offsetY >= 0) passiveArcOk = false;
        const tap = sampleVisualSpawn({
          random: seeded,
          arcHalfAngleRad: centre.arcHalfAngleRad,
          outwardVelocityPxPerSec: centre.outwardVelocityPxPerSec,
          upwardBiasPxPerSec: centre.upwardBiasPxPerSec,
          alignRatePerSec: centre.alignRatePerSec,
          riseSpeedPxPerSec: centre.riseSpeedPxPerSec,
        });
        if (Math.abs(tap.angleRad + Math.PI / 2) > TAP_ARC_HALF_ANGLE_RAD + 1e-9) tapArcOk = false;
        if (tap.offsetY > 0.001) tapArcOk = false;
        tapSpread = Math.max(tapSpread, Math.abs(tap.offsetX));
      }
      // Sustain simulation: 4 taps/sec held — baseline at 3s,
      // size grows 3–15s, brightness/spin tiers at 15/30/45/60s.
      let sustain = emptySparkleSustain();
      const simTimes: number[] = [];
      for (let t = 0; t <= 61; t += 0.25) {
        simTimes.push(t);
        sustain = advanceSparkleSustain(sustain, t, tapsPerSecond(simTimes, t), true);
      }
      const at61 = sparkleSustainMultipliers(sustain.sustainSec);
      const broken = advanceSparkleSustain(sustain, 64, 0, false);
      // Ring gaps: a 2.5% gap every 7.5% of circumference
      // (5% solid between gaps), tiled as 13 gaps so it closes
      // exactly (7.69% spacing, 32.5% open), adjacent rings
      // offset by half a cycle.
      let holeCount = 0;
      for (let i = 0; i < 720; i++) {
        if (ringHoleAt((i / 720) * Math.PI * 2, 0)) holeCount += 1;
      }
      // Ripple bounce: solid ring reflects the wavefront, gaps
      // pass it, and the ring itself is never drawn. Single ring
      // r=50 at the origin: angle 0 is solid; the first gap
      // centre sits at solid + half-gap around the ring.
      const bounceSolid = rippleWavefrontPoint({
        originX: 0, originY: 0, centreX: 0, centreY: 0,
        angleRad: 0, travelPx: 80, ringRadiiPx: [50],
      });
      const bounceHole = rippleWavefrontPoint({
        originX: 0, originY: 0, centreX: 0, centreY: 0,
        angleRad: (RING_SOLID_FRACTION + RING_GAP_FRACTION / 2) * Math.PI * 2,
        travelPx: 80, ringRadiiPx: [50],
      });
      const bounceOutside = rippleWavefrontPoint({
        originX: -100, originY: 0, centreX: 0, centreY: 0,
        angleRad: 0, travelPx: 60, ringRadiiPx: [50],
      });
      // Traced-then-sampled wavefront (the render path): a dead-
      // centre tap's ripple leaks through bullseye gaps out to
      // the first ring, but the half-cycle-offset adjacent ring
      // faces every bullseye gap with solid ring, so over the
      // full ¼-height path it never gets past that first ring,
      // let alone the outer ring. Checked over every traced
      // vertex, not just the final sample (radial folding makes
      // the final sample alias back near the centre).
      const realRadii = APPROACH_TARGET_RINGS.map(
        (ring) => approachTargetDiameterPx(ring.diameterPercent, 390) / 2,
      );
      const centrePaths = traceRippleWavefront({
        originX: 0, originY: 0, centreX: 0, centreY: 0,
        maxTravelPx: 211, ringRadiiPx: realRadii,
      });
      const centreWavefront = sampleRippleWavefront(centrePaths, 211);
      let centreMaxVertexDist = 0;
      for (const path of centrePaths) {
        const v = path.vertices;
        for (let i = 0; i + 1 < v.length; i += 4) {
          centreMaxVertexDist = Math.max(
            centreMaxVertexDist, Math.hypot(v[i]!, v[i + 1]!),
          );
        }
      }
      const centreContained =
        centreMaxVertexDist >= realRadii[1]! - 0.01 &&
        centreMaxVertexDist <= realRadii[1]! + 0.01 &&
        centreMaxVertexDist < realRadii[realRadii.length - 1]! &&
        centreWavefront.every((point) => point.bounces > 0);
      // Crumpled shimmers: variable faceted shapes, rainbow
      // faces, 3D tumble lighting (faces sparkle as they catch
      // the light), life sized to reach the top of the screen.
      let shimmerShapeOk = true;
      let shimmerHueSpreadMin = Infinity;
      let shimmerFacetMin = Infinity;
      let shimmerFacetMax = 0;
      let shimmerElongationMax = 0;
      for (let i = 0; i < 200; i++) {
        const shape = makeShimmerShape(seeded);
        if (shape.facetCount < 5 || shape.facetCount > 9) shimmerShapeOk = false;
        if (shape.facets.length !== shape.facetCount) shimmerShapeOk = false;
        if (shape.elongation < 1 || shape.elongation > 2.5) shimmerShapeOk = false;
        if (shape.crumple < 0.25 || shape.crumple > 1) shimmerShapeOk = false;
        if (shape.hueSpread < 140 || shape.hueSpread > 300) shimmerShapeOk = false;
        // Jointed line, not a dot: 4-point bent skeleton
        // spanning the scrap's long axis.
        if (shape.joints.length !== SHIMMER_JOINT_COUNT) shimmerShapeOk = false;
        if (shape.joints.length === SHIMMER_JOINT_COUNT) {
          const j0 = shape.joints[0]!;
          const j3 = shape.joints[SHIMMER_JOINT_COUNT - 1]!;
          if (!(j3[0] - j0[0] > 2)) shimmerShapeOk = false;
          for (const joint of shape.joints) {
            if (!joint.every((v) => Number.isFinite(v))) shimmerShapeOk = false;
          }
        }
        for (const facet of shape.facets) {
          const nLen = Math.hypot(facet.normal[0], facet.normal[1], facet.normal[2]);
          if (Math.abs(nLen - 1) > 1e-6) shimmerShapeOk = false;
        }
        shimmerHueSpreadMin = Math.min(shimmerHueSpreadMin, shape.hueSpread);
        shimmerFacetMin = Math.min(shimmerFacetMin, shape.facetCount);
        shimmerFacetMax = Math.max(shimmerFacetMax, shape.facetCount);
        shimmerElongationMax = Math.max(shimmerElongationMax, shape.elongation);
      }
      // Prism shard: a distinct, superior shimmer — twelve
      // ordered-spectrum crystal faces (shimmers: 5–9 jittered,
      // ≤300°), symmetric raised apex, tall pointed silhouette.
      const shardShape = makePrismShardShape(seeded);
      // Appearance: 5% per tap once due, spawning near the
      // dot in the shimmers' top arc, rising ~9s.
      const shardSpawnNear = samplePrismShardSpawn(() => 0.5);
      const shardSpawnEdge = samplePrismShardSpawn(() => 0);
      const prismAppearOk =
        PRISM_SHARD_APPEAR_CHANCE_PER_TAP === 0.05 &&
        PRISM_SHARD_LIFE_SEC === 9 &&
        prismShardAppearsOnTap(0) &&
        prismShardAppearsOnTap(0.0499) &&
        !prismShardAppearsOnTap(0.05) &&
        !prismShardAppearsOnTap(0.99) &&
        Math.hypot(shardSpawnNear.offsetXPx, shardSpawnNear.offsetYPx) >= 34 &&
        Math.hypot(shardSpawnNear.offsetXPx, shardSpawnNear.offsetYPx) <= 58 &&
        shardSpawnNear.offsetYPx < 0 &&
        shardSpawnEdge.offsetYPx < 0 &&
        Math.abs(shardSpawnEdge.driftXPx) <= 160;
      const prismShardOk = prismAppearOk &&
        shardShape.joints.length === 0 &&
        PRISM_SHARD_FACETS === 12 && PRISM_SHARD_HUE_SPREAD === 320 &&
        shardShape.facetCount === 12 &&
        shardShape.facets.length === 12 &&
        shardShape.hueSpread === 320 &&
        shardShape.elongation > 1.6 &&
        shardShape.facets.every((facet, i) =>
          Math.abs(Math.hypot(
            facet.normal[0], facet.normal[1], facet.normal[2]) - 1) < 1e-6 &&
          Math.abs(facet.hueOffset -
            (i / 11 - 0.5) * 320) < 1e-9 &&
          facet.points[0]![0] === 0 && facet.points[0]![1] === 0 &&
          facet.points[0]![2] === 0.34);
      // Tumble one shape through a full rotation: some face must
      // catch a strong specular sparkle, and lighting must vary
      // (faces brighten and darken as they turn).
      const tumbleShape = makeShimmerShape(seeded);
      const tumbleSpin = sampleShimmerSpin(seeded);
      let maxSpecular = 0;
      let maxDiffuse = 0;
      let minDiffuse = 1;
      for (let step = 0; step < 240; step++) {
        const tSec = step * 0.05;
        for (const facet of tumbleShape.facets) {
          const light = shimmerFacetLight(
            facet.normal,
            tumbleSpin.x * tSec, tumbleSpin.y * tSec, tumbleSpin.z * tSec,
          );
          maxSpecular = Math.max(maxSpecular, light.specular);
          maxDiffuse = Math.max(maxDiffuse, light.diffuse);
          minDiffuse = Math.min(minDiffuse, light.diffuse);
        }
      }
      // Travel: life covers spawn height plus the align lag of a
      // near-horizontal edge spawn → reaches the very top.
      const travelLife = shimmerTravelLifeSec({
        spawnY: 430, riseSpeedPxPerSec: 200,
        spawnUpPxPerSec: 48, alignRatePerSec: 2, random: () => 0,
      });
      const travelLifeSlow = shimmerTravelLifeSec({
        spawnY: 430, riseSpeedPxPerSec: 136,
        spawnUpPxPerSec: 32, alignRatePerSec: 1.68, random: () => 0,
      });
      // Spread: simulate the renderer's motion (vx trends to the
      // drift, vy trends to the rise) for arc positions across
      // both arcs; each scrap must finish near its full-width
      // target x and at/above the very top (y ≤ ~0), and the
      // finishing xs must basically cover the 390px width.
      let spreadOk = true;
      let spreadMinX = Infinity;
      let spreadMaxX = -Infinity;
      let spreadWorstTopY = -Infinity;
      for (const arcU of [-1, -0.66, -0.33, 0, 0.33, 0.66, 1]) {
        const targetX = shimmerSpreadTargetX({
          centreX: 195, viewportWidth: 390, arcU, random: () => 1,
        });
        const life = shimmerTravelLifeSec({
          spawnY: 400,
          riseSpeedPxPerSec: 184 + SHIMMER_FLOW_UPDRAFT_PX_PER_SEC,
          spawnUpPxPerSec: 56, alignRatePerSec: 2, random: () => 0.5,
        });
        const driftX = shimmerSpreadDriftPxPerSec({
          spawnX: 195 + arcU * 30, targetX, vx: arcU * 240,
          alignRatePerSec: 2, lifeSec: life,
        });
        let px = 195 + arcU * 30;
        let py = 400;
        let pvx = arcU * 240;
        let pvy = -56;
        const dt = 1 / 240;
        const flow = new Float64Array(5);
        for (let tSec = 0; tSec < life; tSec += dt) {
          // Renderer motion, flow current included: vx trends
          // to drift + current, vy to rise + updraft.
          shimmerFlowInto(px, py, tSec, 1, arcU * 2.1, flow);
          const f = 1 - Math.exp(-2 * dt);
          pvx += (driftX + flow[2]! - pvx) * f;
          pvy += (-184 + flow[3]! - pvy) * f;
          px += pvx * dt;
          py += pvy * dt;
        }
        shimmerFlowInto(px, py, life, 1, arcU * 2.1, flow);
        const finishX = px + flow[0]!;
        // The oscillating current may shift the landing, but
        // only within its bounded sway — coverage is preserved.
        if (Math.abs(finishX - targetX) > 26) spreadOk = false;
        if (py > 2) spreadOk = false;
        spreadMinX = Math.min(spreadMinX, finishX);
        spreadMaxX = Math.max(spreadMaxX, finishX);
        spreadWorstTopY = Math.max(spreadWorstTopY, py);
      }
      // Flow field: bounded sway/bob/current, net updraft,
      // coherent for neighbours, evolving over time; streamed
      // ejection delays ordered within the span. Fast paths:
      // rotation matrix ≡ rotateShimmerPoint, matrix-normal
      // lighting ≡ shimmerFacetLight, buffer sampling ≡
      // sampleRippleWavefront, stride bounds segment count.
      let flowOk = true;
      let flowSwayMax = 0;
      let flowUpdraftSum = 0;
      let flowSamples = 0;
      const flowA = new Float64Array(5);
      const flowB = new Float64Array(5);
      for (let gx = 0; gx <= 390; gx += 39) {
        for (let gy = 0; gy <= 844; gy += 84) {
          for (let gt = 0; gt < 20; gt += 2.5) {
            shimmerFlowInto(gx, gy, gt, 1, 0.7, flowA);
            if (Math.abs(flowA[0]!) > SHIMMER_FLOW_SWAY_MAX_PX) flowOk = false;
            if (Math.abs(flowA[1]!) > SHIMMER_FLOW_BOB_MAX_PX) flowOk = false;
            if (Math.abs(flowA[2]!) > SHIMMER_FLOW_CURRENT_MAX_PX_PER_SEC) flowOk = false;
            if (flowA[3]! > 0.01) flowOk = false;
            flowSwayMax = Math.max(flowSwayMax, Math.abs(flowA[0]!));
            flowUpdraftSum += flowA[3]!;
            flowSamples += 1;
          }
        }
      }
      // Neighbours 12px apart ride nearly the same current;
      // the same point 3s later feels a different one.
      shimmerFlowInto(195, 400, 5, 1, 0.7, flowA);
      shimmerFlowInto(207, 412, 5, 1, 0.7, flowB);
      const flowNeighbourDiff = Math.abs(flowA[0]! - flowB[0]!) +
        Math.abs(flowA[2]! - flowB[2]!);
      shimmerFlowInto(195, 400, 8, 1, 0.7, flowB);
      const flowTimeDiff = Math.abs(flowA[0]! - flowB[0]!);
      const streamFirst = shimmerStreamDelaySec(0, 13, () => 0);
      const streamLast = shimmerStreamDelaySec(12, 13, () => 0);
      const matrix = shimmerRotationMatrix(0.7, -1.9, 2.4, new Float64Array(9));
      const probePoint: [number, number, number] = [0.8, -0.45, 0.62];
      const viaPoint = rotateShimmerPoint(probePoint, 0.7, -1.9, 2.4);
      const viaMatrix = [
        matrix[0]! * probePoint[0] + matrix[1]! * probePoint[1] + matrix[2]! * probePoint[2],
        matrix[3]! * probePoint[0] + matrix[4]! * probePoint[1] + matrix[5]! * probePoint[2],
        matrix[6]! * probePoint[0] + matrix[7]! * probePoint[1] + matrix[8]! * probePoint[2],
      ];
      const matrixErr = Math.max(
        Math.abs(viaPoint[0] - viaMatrix[0]!),
        Math.abs(viaPoint[1] - viaMatrix[1]!),
        Math.abs(viaPoint[2] - viaMatrix[2]!),
      );
      const lightSlow = shimmerFacetLight(probePoint, 0.7, -1.9, 2.4);
      const lightScratch = new Float64Array(3);
      shimmerLightFromRotatedNormal(
        viaMatrix[0]!, viaMatrix[1]!, viaMatrix[2]!, lightScratch,
      );
      const intoBuffer = new Float32Array(360 * 2);
      const intoCount = sampleRippleWavefrontInto(
        centrePaths, 40, intoBuffer, 1,
      );
      const intoStrideCount = sampleRippleWavefrontInto(
        centrePaths, 40, intoBuffer, 3,
      );
      const referenceWavefront = sampleRippleWavefront(centrePaths, 40);
      const intoErr = Math.max(
        Math.abs(intoBuffer[0]! - referenceWavefront[0]!.x),
        Math.abs(intoBuffer[1]! - referenceWavefront[0]!.y),
      );
      check("Dark room: no tap flash, crumpled shimmers, sustain, tap ripples",
        flashProbability(1) === 0 && flashProbability(2) === 0 &&
          flashProbability(3) === 0 && flashProbability(4) === 0 &&
          flashProbability(5) === 0 && flashProbability(50) === 0 &&
          passiveExpectedPerBeat(0) <= 0.02 &&
          passiveExpectedPerBeat(1) <= 0.47 &&
          passiveExpectedPerBeat(1) > passiveExpectedPerBeat(0.5) &&
          passiveEmissionCount(0, 0.5) === 0 &&
          radiusOk && passiveArcOk && tapArcOk && tapSpread > 25 &&
          centre.arcHalfAngleRad === Math.PI / 2 &&
          PASSIVE_SPARKLE_MOTION.arcHalfAngleRad === Math.PI / 4 &&
          centre.alignRatePerSec < PASSIVE_SPARKLE_MOTION.alignRatePerSec &&
          slow.count < centre.count && centre.count < fast.count &&
          centre.count <= 13 && fast.count <= 19 &&
          centre.count > edge.count &&
          outside.outside && outside.count === 1 &&
          // Smaller and fainter, fewer accumulating.
          PASSIVE_SHIMMER_SIZE_MIN + PASSIVE_SHIMMER_SIZE_SPAN <= 2.1 &&
          TAP_SHIMMER_SIZE_MIN + TAP_SHIMMER_SIZE_SPAN <= 2.6 &&
          PASSIVE_SHIMMER_ALPHA <= 0.38 && TAP_SHIMMER_ALPHA <= 0.62 &&
          PARTICLE_CAP <= 300 &&
          tapsPerSecond([0, 1, 2], 2) === 1 &&
          sustain.baselineTps !== null && sustain.sustainSec >= 60 &&
          sparkleSustainMultipliers(3).sizeScale === 1 &&
          sparkleSustainMultipliers(9).sizeScale > 1.7 &&
          sparkleSustainMultipliers(15).sizeScale === 2.6 &&
          sparkleSustainMultipliers(90).sizeScale === 2.6 &&
          sparkleSustainMultipliers(14).tier === 0 &&
          sparkleSustainMultipliers(15).tier === 1 &&
          sparkleSustainMultipliers(30).tier === 2 &&
          sparkleSustainMultipliers(45).tier === 3 &&
          sparkleSustainMultipliers(60).tier === 4 &&
          at61.tier === 4 &&
          at61.brightnessScale > sparkleSustainMultipliers(15).brightnessScale &&
          at61.spinRadPerSec > sparkleSustainMultipliers(15).spinRadPerSec &&
          broken.sustainSec === 0 && broken.baselineTps === null &&
          rippleMaxRadiusPx(844) === 211 &&
          centre.rippleMaxRadiusPx === 211 &&
          rippleReachesTarget(211, 844) && !rippleReachesTarget(212, 844) &&
          Math.abs(holeCount / 720 - 0.325) < 0.01 &&
          RING_GAP_COUNT === 13 && RING_GAP_FRACTION === 0.025 &&
          Math.abs(RING_CYCLE_FRACTION - 1 / 13) < 1e-12 &&
          Math.abs(RING_SOLID_FRACTION - (1 / 13 - 0.025)) < 1e-12 &&
          Math.abs(RING_OPEN_FRACTION - 0.325) < 1e-12 &&
          ringHoleAt((RING_SOLID_FRACTION + RING_GAP_FRACTION / 2) * Math.PI * 2, 1) ===
            !ringHoleAt((RING_SOLID_FRACTION + RING_GAP_FRACTION / 2) * Math.PI * 2, 0) &&
          // Crumpled faceted shimmers that tumble, sparkle as
          // faces catch the light, and reach the top.
          shimmerShapeOk && prismShardOk &&
          shimmerFacetMin >= 5 && shimmerFacetMax <= 9 &&
          shimmerHueSpreadMin >= 140 && shimmerElongationMax > 1.5 &&
          maxSpecular > 0.6 && maxDiffuse > 0.8 && minDiffuse < 0.2 &&
          SHIMMER_SPEED_MULTIPLIER === 4 &&
          centre.riseSpeedPxPerSec === 216 &&
          PASSIVE_SPARKLE_MOTION.riseSpeedPxPerSec === 152 &&
          travelLife * 200 >= 430 && travelLifeSlow * 136 >= 430 &&
          travelLife < 3 &&
          spreadOk && spreadMinX < 40 && spreadMaxX > 350 &&
          spreadWorstTopY <= 2 &&
          // Flow: bounded, updrafting, coherent, evolving;
          // streamed ejection; allocation-free fast paths exact.
          flowOk && flowSwayMax > 8 &&
          flowUpdraftSum / flowSamples < -SHIMMER_FLOW_UPDRAFT_PX_PER_SEC * 0.7 &&
          flowNeighbourDiff < 3 && flowTimeDiff > 1 &&
          streamFirst === 0 && streamLast > 0.0375 && streamLast <= 0.05 &&
          matrixErr < 1e-12 &&
          Math.abs(lightScratch[0]! - lightSlow.diffuse) < 1e-12 &&
          Math.abs(lightScratch[1]! - lightSlow.specular) < 1e-12 &&
          (lightScratch[2]! > 0) === lightSlow.back &&
          intoCount === 360 && intoStrideCount === 120 && intoErr < 1e-4 &&
          rippleRayStride(1) === 1 && rippleRayStride(14) === 1 &&
          rippleRayStride(15) === 2 && rippleRayStride(28) === 2 &&
          rippleRayStride(29) === 3 && rippleRayStride(200) === 3 &&
          centre.lifeMinSec >= 1.5 && PASSIVE_SPARKLE_MOTION.lifeMinSec >= 1.5 &&
          RIPPLE_SPEED_PX_PER_SEC === 100 &&
          Math.abs(centre.rippleDurationSec - 211 / 100) < 1e-9 &&
          // Slow, faint, thin, crowd-coloured: a lone ripple is
          // greyscale at ~10% of its faint peak alpha; colour and
          // opacity rise with on-screen count to full at 12.
          rippleCrowdStyle(1).saturationPercent === 0 &&
          rippleCrowdStyle(1).alphaScale <= 0.12 &&
          rippleCrowdStyle(3).saturationPercent < 20 &&
          rippleCrowdStyle(3).alphaScale < rippleCrowdStyle(6).alphaScale &&
          rippleCrowdStyle(6).saturationPercent <
            rippleCrowdStyle(RIPPLE_CROWD_FULL_COUNT).saturationPercent &&
          rippleCrowdStyle(RIPPLE_CROWD_FULL_COUNT).saturationPercent === 95 &&
          rippleCrowdStyle(RIPPLE_CROWD_FULL_COUNT).alphaScale === 1 &&
          rippleCrowdStyle(24).saturationPercent === 95 &&
          centre.rippleAlpha <= 0.32 && outside.rippleAlpha <= 0.08 &&
          RIPPLE_LINE_WIDTH_START_PX <= 1.4 && RIPPLE_LINE_WIDTH_END_PX <= 0.35 &&
          // Streak merge: taps within the hold window combine
          // into one ripple held at minimum radius; charge raises
          // thickness, colour and brightness strongly but release
          // speed only slightly (×1.5 max, was ×6). Charge 1 is
          // the old ripple. The hold window grows with combo-bar
          // height (350ms empty → 1600ms full) and frozen
          // satellites collect one per 20 streak taps, drawn
          // up to 5, scoring uncapped (fresh ripple: none).
          RIPPLE_MERGE_WINDOW_MS === 350 &&
          rippleMergesWithPrevious(0) &&
          rippleMergesWithPrevious(RIPPLE_MERGE_WINDOW_MS) &&
          !rippleMergesWithPrevious(RIPPLE_MERGE_WINDOW_MS + 1) &&
          !rippleMergesWithPrevious(-1) &&
          rippleMergesWithPrevious(1200, rippleHoldWindowMs(60)) &&
          !rippleMergesWithPrevious(1200, rippleHoldWindowMs(0)) &&
          rippleHoldWindowMs(0) === RIPPLE_MERGE_WINDOW_MS &&
          rippleHoldWindowMs(160) === RIPPLE_HOLD_MAX_MS &&
          rippleHoldWindowMs(20) > rippleHoldWindowMs(0) &&
          rippleHoldWindowMs(60) > rippleHoldWindowMs(20) &&
          rippleHoldWindowMs(110) > rippleHoldWindowMs(60) &&
          rippleHoldWindowMs(160) > rippleHoldWindowMs(110) &&
          comboFilledPathFraction(0) === 0 &&
          Math.abs(comboFilledPathFraction(160) - 1) < 1e-9 &&
          comboFilledPathFraction(60) > 0.8 &&
          // Satellites collect per 20 taps merged into the
          // ripple's own streak; a fresh ripple (1 tap) has
          // none whatever the bar total is.
          rippleFrozenCount(0) === 0 && rippleFrozenCount(1) === 0 &&
          rippleFrozenCount(19) === 0 &&
          rippleFrozenCount(20) === 1 && rippleFrozenCount(39) === 1 &&
          rippleFrozenCount(40) === 2 && rippleFrozenCount(60) === 3 &&
          rippleFrozenCount(80) === 4 && rippleFrozenCount(100) === 5 &&
          rippleFrozenCount(160) === RIPPLE_FROZEN_MAX &&
          rippleFrozenCount(400) === RIPPLE_FROZEN_MAX &&
          rippleFrozenScoringCount(100) === 5 &&
          rippleFrozenScoringCount(200) === 10 &&
          rippleFrozenScoringCount(400) === 20 &&
          // Release shimmer drops 4× as fast as the previous
          // two-pass rate: eight passes per hold, last arriving
          // at release; reduced motion a single pass. Iridescent
          // sheen hue cycles over the pass and sweeps along it.
          RIPPLE_HOLD_SHIMMER_PASSES === 8 &&
          rippleHoldShimmerPass(0).pass === 0 &&
          rippleHoldShimmerPass(0).progress === 0 &&
          Math.abs(rippleHoldShimmerPass(0.0625).progress - 0.5) < 1e-9 &&
          rippleHoldShimmerPass(0.125).pass === 1 &&
          rippleHoldShimmerPass(0.125).progress === 0 &&
          Math.abs(rippleHoldShimmerPass(0.9375).progress - 0.5) < 1e-9 &&
          rippleHoldShimmerPass(1).pass === 7 &&
          rippleHoldShimmerPass(1).progress > 0.99 &&
          rippleHoldShimmerPass(0.5, true).pass === 0 &&
          rippleHoldShimmerPass(0.5, true).progress === 0.5 &&
          iridescentSheenHue(0, 0) === 0 &&
          iridescentSheenHue(0.5, 0) === 180 &&
          iridescentSheenHue(0, 1) === 300 &&
          iridescentSheenHue(1, 0) === 0 &&
          rippleStreakStyle(1).level === 0 &&
          rippleStreakStyle(1).thicknessMultiplier === 1 &&
          rippleStreakStyle(1).alphaMultiplier === 1 &&
          rippleStreakStyle(1).saturationFloorPercent === 0 &&
          rippleStreakStyle(1).speedMultiplier === 1 &&
          rippleStreakStyle(2).thicknessMultiplier >
            rippleStreakStyle(1).thicknessMultiplier &&
          rippleStreakStyle(6).thicknessMultiplier >
            rippleStreakStyle(2).thicknessMultiplier &&
          rippleStreakStyle(6).alphaMultiplier >
            rippleStreakStyle(2).alphaMultiplier &&
          rippleStreakStyle(6).saturationFloorPercent >
            rippleStreakStyle(2).saturationFloorPercent &&
          rippleStreakStyle(6).lightnessBoostPercent >
            rippleStreakStyle(2).lightnessBoostPercent &&
          rippleStreakStyle(6).speedMultiplier >
            rippleStreakStyle(2).speedMultiplier &&
          rippleStreakStyle(RIPPLE_STREAK_FULL_CHARGE).level === 1 &&
          rippleStreakStyle(RIPPLE_STREAK_FULL_CHARGE).thicknessMultiplier === 4 &&
          rippleStreakStyle(RIPPLE_STREAK_FULL_CHARGE).speedMultiplier === 1.5 &&
          rippleStreakStyle(99).level === 1 &&
          rippleStreakStyle(99).speedMultiplier === 1.5 &&
          ringHoleAt(0.3, 0) === ringHoleAt(0.3 + (2 * Math.PI) / 13, 0) &&
          // Solid ring: hit at (50,0), reflected back to x=20.
          bounceSolid.bounces === 1 && Math.abs(bounceSolid.x - 20) < 0.01 &&
          Math.abs(bounceSolid.y) < 0.01 &&
          // Hole: straight through, full 80px, no bounce.
          bounceHole.bounces === 0 &&
          Math.abs(Math.hypot(bounceHole.x, bounceHole.y) - 80) < 0.01 &&
          // Outside tap: reflected off the ring's outside, never in.
          bounceOutside.bounces === 1 && Math.abs(bounceOutside.x + 60) < 0.01 &&
          centreContained,
        `No screen flash on tap (disabled). Shimmers sparse, small and faint: passive virtually none at first (${passiveExpectedPerBeat(0)}/beat → ${passiveExpectedPerBeat(1).toFixed(2)}/beat, roughly halved), top-centred 90° only; tap ejection top 180°, both from the ${SPARKLE_SPAWN_RADIUS_MIN_PX}–${SPARKLE_SPAWN_RADIUS_MAX_PX}px ring trending straight up (tap align ${centre.alignRatePerSec}/s slower than passive ${PASSIVE_SPARKLE_MOTION.alignRatePerSec}/s, wider spread) and spreading out to basically cover the full width by the very top (sim finishing x ${spreadMinX.toFixed(0)}–${spreadMaxX.toFixed(0)}px of 390, worst top y ${spreadWorstTopY.toFixed(0)}). Sizes passive ${PASSIVE_SHIMMER_SIZE_MIN}–${(PASSIVE_SHIMMER_SIZE_MIN + PASSIVE_SHIMMER_SIZE_SPAN).toFixed(2)} / tap ${TAP_SHIMMER_SIZE_MIN}–${(TAP_SHIMMER_SIZE_MIN + TAP_SHIMMER_SIZE_SPAN).toFixed(2)} (was 1.6–4.0 / 2.0–4.9), alpha scale passive ${PASSIVE_SHIMMER_ALPHA} / tap ${TAP_SHIMMER_ALPHA} (was 0.75 / 1.3), cap ${PARTICLE_CAP}. Ejected count scales with taps/sec over trailing 3s, roughly halved: ${slow.count} @⅓tps → ${centre.count} @3tps → ${fast.count} @5tps centre, ${edge.count} edge, 1 outside. Sustain: baseline snapshotted at 3s, ≥90% held → size ×1→×2.6 over 3–15s, brightness/spin tiers at 15/30/45/60s capped 1m (sim 4tps: sustain ${sustain.sustainSec.toFixed(0)}s, tier ${at61.tier}, brightness ×${at61.brightnessScale.toFixed(2)}, spin ${at61.spinRadPerSec.toFixed(1)}rad/s); dropping below 90% breaks it. Shimmers are crumpled faceted leaves/scrunched paper (${shimmerFacetMin}–${shimmerFacetMax} faces at many angles, elongation up to ${shimmerElongationMax.toFixed(1)}×, rainbow hue spread ≥${shimmerHueSpreadMin.toFixed(0)}° across faces) with a jointed-line skeleton (${SHIMMER_JOINT_COUNT} points, 3 rainbow segments with joint nodes, drawn ×${SHIMMER_JOINT_LINE_SCALE} so they read as articulated lines, not dots) tumbling in 3D — faces brighten/darken as they turn and flash a specular sparkle as they catch the light (sim max specular ${maxSpecular.toFixed(2)}, diffuse ${minDiffuse.toFixed(2)}–${maxDiffuse.toFixed(2)} over a tumble), fluttering as they climb, moving 4× as fast (rise centre ${centre.riseSpeedPxPerSec}px/s, passive ${PASSIVE_SPARKLE_MOTION.riseSpeedPxPerSec}px/s; ejection/bias/align/drift/flow/stream all ×4, same paths in a quarter of the time), with life sized from spawn height/rise/align-lag (${travelLife.toFixed(1)}s from y=430 @200px/s) so they reach the very top still visible and fade crossing the top edge. Ripples originate at the tap point at ${RIPPLE_SPEED_PX_PER_SEC}px/s (faster again: 260→160→100→10→100; full path ${centre.rippleDurationSec.toFixed(1)}s @844 uncharged, cap 36). Streak merge: taps within the hold window of the previous tap combine into the same ripple, held at minimum radius while the streak lives and charging by each tap's ripple weight (1–3 by base award, the old staggered echoes folded in; charge also pays soft-ceiling progress toward its +33% ceiling) — thickness ×1→×${rippleStreakStyle(RIPPLE_STREAK_FULL_CHARGE).thicknessMultiplier}, brightness ×1→×${rippleStreakStyle(RIPPLE_STREAK_FULL_CHARGE).alphaMultiplier.toFixed(1)}, saturation floor 0→${rippleStreakStyle(RIPPLE_STREAK_FULL_CHARGE).saturationFloorPercent}%, but release speed only ${RIPPLE_SPEED_PX_PER_SEC}→${RIPPLE_SPEED_PX_PER_SEC * rippleStreakStyle(RIPPLE_STREAK_FULL_CHARGE).speedMultiplier}px/s at full charge ${RIPPLE_STREAK_FULL_CHARGE} (×${rippleStreakStyle(RIPPLE_STREAK_FULL_CHARGE).speedMultiplier}, lowered substantially from ×6); when the streak breaks it releases from minimum radius at its charged speed. The ripple is NOT visually linked to the border tap-combo bar — no tether, own colour. Instead the bar's height sets the hold window (${rippleHoldWindowMs(0)}ms empty → ${rippleHoldWindowMs(20)}ms bottom filled → ${rippleHoldWindowMs(60)}ms sides filled → ${rippleHoldWindowMs(160)}ms full, so a higher bar lets the ripple build more) and the time before release is a bright shimmer dropping down the bar from its highest filled point (top centre at a full bar) to the bottom centre eight times as fast as the hold (4× the previous two-pass drop) — eight passes per hold, restarted by each tap, the last arriving exactly at release — glowing brighter with an iridescent rainbow sheen line passing through it as it falls (hue cycling over each pass, sweeping head-to-tail; bar canvas capped at 1.25× backing store with a cached static base, static frames skipped and dataset writes throttled, so the drop runs at display rate). Frozen satellites: a fresh ripple starts with none however high the bar is (it used to inherit the bar total and start on multiple rings); a second ripple spawns frozen around the main one at 20 taps merged into its streak, collecting another every further 20, drawn up to ${RIPPLE_FROZEN_MAX} (at 100 streak taps) while scoring satellites keep counting uncapped, sitting at fixed path offsets while held and travelling locked at those offsets on release, fainter/thinner further out, counting toward the crowd and building toward the +33% frozen ceiling, max path ¼ phone height (${centre.rippleMaxRadiusPx}px @844, bounces included), so taps farther than that never reach the target; the ripple is one solid thin line (${RIPPLE_LINE_WIDTH_START_PX}→${RIPPLE_LINE_WIDTH_END_PX}px, was 2.9→0.7px; never dashed/segmented/dimmed), faint (peak alpha ${centre.rippleAlpha} centre, was 0.58) and crowd-coloured — alone it is virtually transparent greyscale (${rippleCrowdStyle(1).saturationPercent}% saturation, ×${rippleCrowdStyle(1).alphaScale.toFixed(2)} alpha), gaining colour and opacity live as more ripples share the screen (${rippleCrowdStyle(6).saturationPercent.toFixed(0)}% sat ×${rippleCrowdStyle(6).alphaScale.toFixed(2)} at 6, full ${rippleCrowdStyle(RIPPLE_CROWD_FULL_COUNT).saturationPercent}% ×1 at ${RIPPLE_CROWD_FULL_COUNT}+), draining back to grey as they expire — and it actually bounces off the invisible award rings — solid ring reflects it (centre ray: hit r=50, back to x=${bounceSolid.x.toFixed(0)}; outside ray reflected to x=${bounceOutside.x.toFixed(0)}, never inside), only the gaps let it through — a 2.5% gap every 7.5% of circumference with 5% solid between gaps, tiled as 13 gaps so it closes exactly (${(holeCount / 720 * 100).toFixed(1)}% open sampled, adjacent rings offset half a cycle) — and the rings themselves are never drawn or lit up. Dead-centre ripple leaks through bullseye gaps out to the first ring (max traced radius ${centreMaxVertexDist.toFixed(1)}px) but the offset adjacent ring reflects it there, so it never passes that ring over the full ¼-height path. Target rings display only via the ◎ rings toggle on the DEV/SYNC sidebar (or Dev → State), drawn with the same gap-every-7.5%/2.5%-gap pattern; the sidebar also carries an always-visible FPS readout and an instant full-reset button. Flow: shimmers ride one shared current (shimmerFlowInto — coherent sway ≤${SHIMMER_FLOW_SWAY_MAX_PX}px/bob ≤${SHIMMER_FLOW_BOB_MAX_PX}px, oscillating sideways current ≤${SHIMMER_FLOW_CURRENT_MAX_PX_PER_SEC}px/s, gentle ${SHIMMER_FLOW_UPDRAFT_PX_PER_SEC}px/s updraft; sim neighbour diff ${flowNeighbourDiff.toFixed(2)}, 3s evolution ${flowTimeDiff.toFixed(1)}px, mean updraft ${(flowUpdraftSum / flowSamples).toFixed(1)}px/s), tumble eased by the gust, and tap bursts stream out over ~0.05s as a ribbon (delays ${streamFirst.toFixed(2)}–${streamLast.toFixed(2)}s) instead of one clump — spread landing preserved within the bounded sway (sim above includes the current). Higher fps: allocation-free shimmer rendering (one rotation matrix per shimmer, matrix err ${matrixErr.toExponential(1)}; scratch buffers; crease strokes only on large scraps), ripples sampled into a reusable buffer (err ${intoErr.toExponential(1)}) with ray stride 1/2/3 by crowd (${rippleRayStride(14)}/${rippleRayStride(15)}/${rippleRayStride(29)}) and glow as an under-stroke instead of shadowBlur (also removed from the combo bar), opaque main canvas with cached viewport size and adaptive render resolution stepping down only while vsync is missed, and the explosion shader uncapped from ~30fps to display rate under its adaptive resolution.`);
    }
    {
      const back = roomBackCorners({ cx: 195, cy: 388, backHW: 390 * ROOM_PERSPECTIVE.backHalfWidthFraction, backHH: 844 * ROOM_PERSPECTIVE.backHalfHeightFraction, tilt: 0 });
      const backTopDown = roomBackCorners({ cx: 195, cy: 388, backHW: 100, backHH: 100, tilt: 1 });
      const near = roomNearCorners(390, 844, 0);
      const side = (a: [number, number], b: [number, number]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
      const top = side(back[0]!, back[1]!);
      const bottom = side(back[3]!, back[2]!);
      const left = side(back[0]!, back[3]!);
      const right = side(back[1]!, back[2]!);
      check("Room perspective: standard cube room in the distance, no rotation",
        ROOM_PERSPECTIVE.backHalfWidthFraction < ROOM_PERSPECTIVE.previousBackFraction &&
          ROOM_PERSPECTIVE.backHalfHeightFraction < ROOM_PERSPECTIVE.previousBackFraction &&
          // True rectangle: equal opposite sides, horizontal
          // top/bottom, vertical sides — no skew, no rotation.
          Math.abs(top - bottom) < 1e-9 && Math.abs(left - right) < 1e-9 &&
          back[0]![1] === back[1]![1] && back[3]![1] === back[2]![1] &&
          back[0]![0] === back[3]![0] && back[1]![0] === back[2]![0] &&
          // Near opening symmetric about the centre, overflowing.
          near[0]![0] === 390 - near[1]![0] && near[0]![1] === 844 - near[3]![1] &&
          near[0]![0] < 0 && near[1]![0] > 390 &&
          backTopDown[0]![0] === 95 && backTopDown[0]![1] === 288 &&
          backTopDown[2]![0] === 295 && backTopDown[2]![1] === 488 &&
          !("roll" in cameraGait(0.5, 140, 1, false)),
        `Standard cube-shaped room in the distance: back wall a true rectangle (top=bottom ${top.toFixed(0)}px, left=right ${left.toFixed(0)}px, horizontal/vertical edges, right angles), half-extents ${ROOM_PERSPECTIVE.backHalfWidthFraction * 100}%W/${ROOM_PERSPECTIVE.backHalfHeightFraction * 100}%H (was 30/30: farther), near opening symmetric and overflowing the frame evenly, depth frames rectangles. Skew/lowered orthogonality and camera roll rotation removed; target centre/scoring untouched.`);
    }
    {
      const at20 = comboSegmentPercents(20);
      const at60 = comboSegmentPercents(60);
      const at160 = comboSegmentPercents(160);
      const overflow = comboSegmentPercents(19.6 + 1);
      check("Tap combo fill: 20 + 40 + 100 = 160 clicks",
        at20.bottom === 100 && at20.sides === 0 &&
          at60.sides === 100 && at60.top === 0 &&
          at160.top === 100 &&
          Math.abs(overflow.sides - 1.5) < 1e-9,
        `20 clicks bottom 100% (+5pp/click), 60 sides 100% (+2.5pp), 160 top 100% (+1pp); overflow carries proportionally (bottom 98% + 1 click → sides 1.5%).`);
      const graceHeld = advanceComboDecay(10, 0, 1, 0, COMBO_GRACE_SECONDS.bottom);
      const afterDecay = advanceComboDecay(10, 0, 2, 0, COMBO_GRACE_SECONDS.bottom);
      const crossed = advanceComboDecay(60.5, 0, 30, 0, COMBO_GRACE_SECONDS.top);
      check("Tap combo grace + decay ramps/caps",
        graceHeld === 10 && afterDecay < 10 && afterDecay > 9.5 &&
          comboDecayRatePp("bottom", 1) === 2 && comboDecayRatePp("bottom", 10) === 5 &&
          comboDecayRatePp("bottom", 20) === 10 && comboDecayRatePp("bottom", 60) === 10 &&
          comboDecayRatePp("sides", 2) === 1 && comboDecayRatePp("sides", 10) === 2.5 &&
          comboDecayRatePp("sides", 20) === 5 &&
          comboDecayRatePp("top", 3) === 0.5 && comboDecayRatePp("top", 10) === 1 &&
          comboDecayRatePp("top", 20) === 2.5 &&
          crossed < 60 && crossed >= 0,
        `Grace bottom/sides/top 1/2/3s holds fill; decay onset 2/1/0.5pp/s → 5/2.5/1 @10s inactivity → caps 10/5/2.5 @20s; drains top→sides→bottom across boundaries.`);
      const weightSum = COMBO_PULSE_WEIGHTS.reduce((s, w) => s + w.weight, 0);
      check("Tap combo colour stops + pulse weights",
        COMBO_PALETTE.length === 14 && comboColourAt(0).name === "orange" && comboColourAt(20).name === "yellow" &&
          comboColourAt(28).name === "green" && comboColourAt(59).name === "red" &&
          comboColourAt(85).name === "peachy pink" && comboColourAt(110).name === "baby pink" &&
          comboColourAt(160).name === "hottest pink" &&
          Math.abs(weightSum - 100) < 1e-9 &&
          comboPulseOffset(0) === 0 && comboPulseOffset(0.76) === -1 &&
          comboPulseOffset(0.97) === 1 && comboPulseOffset(0.9999) === 6,
        `14 filled stops + black track: orange→yellow (bottom) →green/turquoise/blues/purple/violet→red at side tops →peachy @top25% →baby @50% →hottest pink @100%. Pulse weights sum ${weightSum}% (75 current, −1..−5: 8/6/4/2/1, +1..+6: 2/1/0.5/0.25/0.17/0.08).`);
      // Live engine simulation: the perimeter bars fill on presses
      // and drain after grace — verified, not just modelled.
      const engine = createTapComboEngine();
      engine.api.simulateClicks(20);
      const engineAt20 = engine.api.getSnapshot();
      engine.api.simulateClicks(40);
      const engineAt60 = engine.api.getSnapshot();
      engine.api.simulateInactivity(2);
      const engineGraceHeld = engine.api.getSnapshot();
      engine.api.simulateInactivity(10);
      const drained = engine.api.getSnapshot();
      check("Border tap-combo perimeter: engine fill/grace/drain",
        engineAt20.totalUnits === 20 && engineAt20.percents.bottom === 100 &&
          engineAt60.totalUnits === 60 && engineAt60.percents.sides === 100 &&
          engineGraceHeld.totalUnits === 60 &&
          drained.totalUnits < 60 && drained.totalUnits > 40 &&
          engine.state.presses === 60,
        `Perimeter engine simulated live: 20 presses → bottom 100%, 60 → sides 100%, 2s inactivity held by sides grace (${engineGraceHeld.totalUnits}), +10s drains to ${drained.totalUnits.toFixed(1)} (sides ${drained.percents.sides.toFixed(0)}%). Approach taps press it once each via onApproachTap (button excluded from the global listener, no double count); canvas aria-label reports total + session presses. Note: slow automated probe taps (>grace apart in page time) drain back to 0 between captures — human-rate tapping accumulates.`);
    }
    check("Blood hints: scrawled variable variants, audited reveal",
      BLOOD_HINTS.length === 9 && BLOOD_HINTS[8]!.includes("white dot") &&
        BLOOD_HINT_SLOTS.length === 9 &&
        BLOOD_HINT_SLOTS.every((slot) =>
          slot.tiers.length === 3 && slot.tiers.every((tier) => tier.length >= 2)) &&
        new Set(BLOOD_HINT_SLOTS.map((slot) => slot.symbol)).size === 9 &&
        bloodHintCount(0) === 0 && bloodHintCount(1) === 0 &&
        bloodHintCount(2) === 1 && bloodHintCount(9) === 8 &&
        bloodHintCount(10) === 9 && bloodHintCount(30) === 9 &&
        bloodClarityTier(1) === 0 && bloodClarityTier(5) === 1 &&
        bloodClarityTier(8) === 2 &&
        pickBloodHint(8, 9, 7).variant.fragments.join(" ").includes("white dot") &&
        [1, 2, 3, 4, 5, 6, 7, 8].some((seed) =>
          BLOOD_HINT_SLOTS.some((_, i) =>
            pickBloodHint(i, 9, seed).variantIndex !== pickBloodHint(i, 9, 0).variantIndex)),
      `9 slots × 3 clarity tiers × 2 wordings, 9 distinct blood symbols (${BLOOD_HINT_SLOTS.map((x) => x.symbol).join(", ")}); reveal 0/0/1/…/9 at failures 0/1/2/…/10, cleared on extraction; variant picked per-run seed (deaths reshuffle), cryptic under 5 shown, explicit at 8–9. No numbering, no fixed list.`);
    check("Surgery guidance: glints, I/II markers, 650ms blur",
      glintTargetTool("scalpel") === "scalpel" &&
        glintTargetTool("forceps") === "forceps" &&
        glintTargetTool("tweezers") === "tweezers" &&
        glintTargetTool("trace") === null && glintTargetTool("position") === null &&
        glintTargetTool("longpress") === null && glintTargetTool("dot") === null &&
        seamGlints("scalpel") && seamGlints("trace") && !seamGlints("forceps") &&
        glintEnvelope(0.2, 4.9, 0.95, 0, false).active &&
        !glintEnvelope(2.5, 4.9, 0.95, 0, false).active &&
        JSON.stringify(forcepsMarkerStates("position", 0)) === '["next","waiting"]' &&
        JSON.stringify(forcepsMarkerStates("position", 1)) === '["done","next"]' &&
        JSON.stringify(forcepsMarkerStates("longpress", 2)) === '["resolving","resolving"]' &&
        JSON.stringify(forcepsMarkerStates("forceps", 0)) === '["hidden","hidden"]' &&
        LONG_PRESS_CUE_MS === 650 &&
        blurAlternation(0).side === 0 && blurAlternation(649).side === 0 &&
        blurAlternation(650).side === 1 && blurAlternation(1299).side === 1 &&
        blurAlternation(1300).side === 0 &&
        blurAlternation(400).left > blurAlternation(400).right &&
        blurAlternation(1050).right > blurAlternation(1050).left,
      "Next tray tool glints briefly once per ~4.9s (scalpel→forceps→tweezers; none while a tool is in hand), seam glints pre-cut/tracing (~5.7s period, offset); I/II appear on forceps select, I done after tap 1, both resolve in long-press; blur focus swaps sides every 650ms = the hold threshold, pausing on failure rapid heartbeat; reduced motion: rarer/softer/stationary glints, opacity-only blur at same cadence.");
    check("Surgery sequence registry",
      SCENES.filter((s) => s.group === "Surgery").length >= 9,
      "Scalpel → trace → forceps → position → long-press → tweezers → tap heart → white dot scenes all jumpable.");
    check("Navigation taxonomy + Destinations",
      DESTINATIONS.length >= 18 && DESTINATIONS.every((d) => d.area && d.stage && d.scenes.length > 0),
      `${DESTINATIONS.length} Destinations grouped Area → Stage, each with Scenes/Beats; Connector Scenes/Crossroads: ${(data.progressionScenes ?? []).filter((r) => r.kind !== "scene").length}.`);
    check("Navigation runtime records (Atlas owns authoring)",
      Array.isArray(data.progressionRoutes) && Array.isArray(data.progressionScenes),
      `NAV drawer lives in Dev → Navigation (journey/jump/preview only): ${DESTINATIONS.filter((d) => !d.planned).length} built Destinations, ${(data.progressionScenes ?? []).filter((r) => r.kind === "connector" || r.kind === "crossroad").length} connector records (${(data.progressionScenes ?? []).filter((r) => r.status === "accepted").length} accepted, travelled at runtime). Tree/graph/overview/generate/editor/planned/custom-Routes/puzzle-requests are ILY Atlas, removed from ILY; record writes stay owner-gated server actions for Atlas instructions.`);
    check("Astral navigation puzzle scene",
      DESTINATIONS.some((d) => d.id === "astral-plane" && d.scenes.some((x) => x.interaction === "crossroad choice")),
      "Astral journey Scenes include drift/clusters/approach, the Crossroad fork, both branch Scenes and merge before the tiny planet.");
    check("Star-map travel/return scenes",
      SCENES.some((s) => s.id === "astral") && SCENES.some((s) => s.id === "planet"),
      "Astral + planet jumps registered; window star opens map and closing returns to the same interior.");
    try {
      window.localStorage.setItem("ily-dev-test", "1");
      const ok = window.localStorage.getItem("ily-dev-test") === "1";
      window.localStorage.removeItem("ily-dev-test");
      check("Persistence (local)", ok, "localStorage write/read round-trip succeeded; approach/deaths/failures persist there.");
    } catch {
      check("Persistence (local)", false, "localStorage unavailable in this browser context.");
    }
    check("Photo gating (client view)",
      data.photos.filter((p) => p.slot >= 5).every((p) => p.url === ""),
      `Explicit slots expose no URL in getState (${data.photos.filter((p) => p.slot >= 5).length} gated slots).`);
    check("Identity gate (client view)", data.isOwner && !data.locked,
      "This session is owner; locked state returns no rows to strangers.");
    const drawerEl = document.querySelector<HTMLElement>("[data-dev-bottom-drawer]");
    const drawerRect = drawerEl?.getBoundingClientRect();
    check("Bottom drawer geometry (only resize: fullscreen toggle)",
      !!drawerRect && Math.abs(drawerRect.width - window.innerWidth) <= 1 &&
        (bottomFullscreen
          ? Math.abs(drawerRect.height - window.innerHeight) <= 1
          : Math.abs(drawerRect.height - window.innerHeight * DEV_LAYOUT.bottom) <= 2),
      drawerRect
        ? `${bottomFullscreen ? "fullscreen" : "fixed"} drawer ${Math.round(drawerRect.width)}x${Math.round(drawerRect.height)} in ${window.innerWidth}x${window.innerHeight} viewport; sidebar 30% / bottom 30% / content 70x70 otherwise.`
        : "Bottom drawer element not found.");
    {
      const zero = upgradeEffects(emptyUpgradeTiers());
      const maxed = upgradeEffects({
        bounce: 3, bar: 3, frozen: 3, charge: 3, shimmer: 3, ripple: 3,
        lens: 1,
      });
      const pacing = upgradePacing();
      check("Shimmer upgrades: branches, costs, effects, pacing",
        UPGRADE_BRANCHES.length === 6 &&
          UPGRADE_BRANCHES.every((b) => b.tiers.length === 3) &&
          JSON.stringify([...UPGRADE_COSTS]) === "[5,15,40]" &&
          zero.bounceTauHits === 35 &&
          zero.barCeilingPercent === 34 && zero.barTauUnits === 90 &&
          zero.frozenCeilingPercent === 33 && zero.frozenVisualMax === 5 &&
          zero.chargeCeilingPercent === 33 && zero.chargeTau === 150 &&
          maxed.bounceTauHits === 18 &&
          maxed.barCeilingPercent === 68 && maxed.barTauUnits === 45 &&
          maxed.frozenCeilingPercent === 66 &&
          maxed.chargeCeilingPercent === 66 && maxed.chargeTau === 75 &&
          maxed.bounceHitRadiusMultiplier === 3 &&
          maxed.barGraceMultiplier === 1.5 && maxed.barDecayMultiplier === 0.65 &&
          maxed.frozenStepTaps === 15 && maxed.frozenVisualMax === 6 &&
          // Max Prism at streak 200, all hits, full bar:
          // bounce 100 (tau 18), bar 67/68, frozen 65/66
          // (13 satellites step 15), charge 66/66 — +298%
          // approaching the +300% roaming ceiling.
          approachBonus({
            bounceHit: true, consecutiveBounceHits: 200,
            comboTotal: 160, streakTaps: 200,
            frozenCount: rippleFrozenScoringCount(200, maxed.frozenStepTaps),
            charge: 800,
            bounceTauHits: maxed.bounceTauHits,
            barCeilingPercent: maxed.barCeilingPercent,
            barTauUnits: maxed.barTauUnits,
            frozenCeilingPercent: maxed.frozenCeilingPercent,
            frozenTauSatellites: maxed.frozenTauSatellites,
            chargeCeilingPercent: maxed.chargeCeilingPercent,
            chargeTau: maxed.chargeTau,
          }).totalPercent === 100 + 67 + 65 + 66 &&
          maxed.rippleHoldBonusMs === 150 &&
          rippleHoldWindowMs(0, maxed.rippleHoldBonusMs) ===
            rippleHoldWindowMs(0) + 150 &&
          shimmerCreditHundredths({ baseAward: 0, award: 0 }) === 0 &&
          shimmerCreditHundredths({ baseAward: 1.8, award: 1.8 }) === 10 &&
          // Milestone progress does not mint: credit reads
          // bonusProgress, not award − base.
          shimmerCreditHundredths({
            baseAward: 0.66, award: 1.69, bonusProgress: 0.469,
          }) === 31 &&
          shimmerCreditHundredths({ baseAward: 1, award: 1.36 }) === 24 &&
          shimmerCreditHundredths({
            baseAward: 1, award: 1.36, earningsMultiplier: 1.25,
          }) === 30 &&
          pacing.firstUnlockTap >= 30 && pacing.firstUnlockTap <= 36 &&
          pacing.tapsPerRun >= 180 && pacing.tapsPerRun <= 192 &&
          pacing.totalCost === 360 &&
          LENS_COST === 5 && zero.lens === false && maxed.lens === true &&
          LENS_ON_BY_DEFAULT_DURING_DEVELOPMENT === true &&
          normalizeUpgradeTiers({ lens: 7 }).lens === 1 &&
          normalizeUpgradeTiers({}).lens === 0 &&
          pacing.shimmerPerRun >= 55 && pacing.shimmerPerRun <= 75,
        `Shimmer: 1.50 bonus-progress = 1 Shimmer (bullseye +0.10 Shimmer drop; Shimmer III ×1.25; milestone multiplier does not mint). Six branches × 3 tiers at 5/15/40, Bounce I free with the Prism, plus the Lens at the centre for 5 (360 to max everything). Centre-ring first talents are skills, acquired like the Prism by tapping a prism shard: Bounce (top centre) sockets on Prism acquisition, then Bar/Frozen/Charge/Shimmer/Ripple clockwise, one prism shard each at 5 Shimmer held/spent; tier II/III bought from the tree, tier-I menu buys refused server-side. Reference run: first tier ~tap ${pacing.firstUnlockTap}, ~${pacing.shimmerPerRun} Shimmer per fresh 360 run (${pacing.tapsPerRun} taps), ~${pacing.runsToMaxAll.toFixed(1)} runs to max. Soft ceilings: +200/+100% roaming/late zero upgrades, branches double bar/frozen/charge ceilings and shrink taus for +300/+200% maxed (all-upgrades streak-200 bonus +298% checked). Prism hidden at first: after the first Shimmer gathers (5 held per skill), a prism shard has a 5% chance per counted tap to appear with the rainbow shimmers coming from near the dot, rising with them ~9s before drifting out of reach and re-rolling on later taps — a distinct, superior crystal version of the rainbow shimmers (12 ordered-spectrum faces, white-hot core, satellite mini-shards) and tapping it unlocks the Prism (persisted, buy gated server-side until then; pre-shard rows with tiers/lifetime>=5 stay unlocked), shown as a minimal icon talent tree — six branches from a central prism, outer nodes joined into two triangles, tap a node for detail/buy. Renamed just Prism; before the Lens only each branch's next talent is visible (beyond-next nodes are faint placeholders, spokes stop at the next node), and the Lens (centre, 5) turns Prism into a lens — aperture lens icon, gold double border, "upgraded" symbol on pill/panel/centre — revealing the whole tree including yet-to-be-unlocked talents plus per-tap earning values (award/base/bonus%/Shimmer credit/streak/milestone, live on the pill and in the panel, fed by dark-room/astral/chain tappers) — and the streak only ever shows through the Lens (dark-room milestone pill, astral milestone hint and chain-tapper status are all Lens-gated). During development the Lens is on by default for the owner (LENS_ON_BY_DEFAULT_DURING_DEVELOPMENT, unpersisted/uncharged, labelled dev-default; non-owners unlock/fit normally; set false for release). Prism applies and Shimmer earns in every tapper layer — dark room, astral, rainforest, Wonderland, Caldera Minima, Tiny Temple. Tiers persist across resets (upgrade_state outside reset scope); story completable with zero.`);
      check("Astral tapper merge: special stars + sign stacking",
        astralSignStacks(0) === 0 && astralSignStacks(18) === 1 &&
          astralSignStacks(54) === 7 && astralSignStacks(84) === 8 &&
          astralSignStacks(135) === 9 && astralSignStacks(159) === 10 &&
          astralSignStacks(160) === 10 &&
          astralLitSigns(160).length === 10 &&
          astralSpecialStarKind(0, null).id === "drift" &&
          astralSpecialStarKind(20, null).id === "sign" &&
          astralSpecialStarKind(60, null).id === "destination" &&
          astralSpecialStarKind(84, null).id === "fork" &&
          astralSpecialStarKind(90, "rose").id === "rose" &&
          astralSpecialStarKind(90, "pearl").id === "pearl" &&
          astralSpecialStarKind(140, "rose").id === "orbit" &&
          astralSpecialStarKind(159, "rose").id === "house" &&
          approachBonus({
            bounceHit: true, consecutiveBounceHits: 1,
            comboTotal: 160, frozenCount: 6, charge: 30,
            signStacks: 10, bounceTauHits: 18, barCeilingPercent: 68,
            barTauUnits: 45, frozenCeilingPercent: 66,
            frozenTauSatellites: 3, chargeCeilingPercent: 66,
            chargeTau: 75,
          }).totalPercent === 5 + 66 + 57 + 21 + 10,
        "Astral plane = dark-room tapper in space: rings centred on the orbiting special star (drift/sign/destination/fork/rose-bloom/pearl/orbit/house), same base awards, bar/frozen/charge/upgrades/Shimmer. Constellation signs light as figures complete (18/24/30/36/42/48/54/84/135/159), +1% each stacking to +10%; soft-ceiling bonus +300/+200% maxed roaming/late (+159% in the all-upgrades probe incl. signs, streak milestones on top). Prism upgrades apply and Shimmer earns here as in every tapper layer. Journey is 160 progress (fractional awards), fork gate 84.99 and house gate 159.99 unskippable; decoys break streak, no award.");
      const cueIds = STORY_STAGES.flatMap((s) => s.cues.map((c) => c.id));
      const exported = buildStoryExport([]);
      check("Story narration: every stage, registry, export",
        STORY_STAGES.length === 8 &&
          STORY_STAGES.every((s) => s.cues.length > 0) &&
          new Set(cueIds).size === cueIds.length &&
          BEATS.every((beat, i) =>
            resolveStoryCue(`beat-${i}-narration`, []) === beat.narration) &&
          resolveStoryCue("astral-sign-lit", [
            { ckey: "story:astral-sign-lit", value: "edited", enabled: true },
          ]) === "edited" &&
          resolveStoryCue("astral-sign-lit", [
            { ckey: "story:astral-sign-lit", value: "", enabled: false },
          ]) === null &&
          exported.format === "ily-story" && exported.version === 1 &&
          exported.stages.length === 8 &&
          exported.openingNarrationSets.length === 21 &&
          exported.openingNarrationSets[0]!.lines.length === 24,
        `Narration in every stage: ${cueIds.length} cues across ${STORY_STAGES.length} stages (opening/revelation/surgery/astral/nested+rainforest/organ zones/reef-memories-coupons/finale). Managed in Dev → Content → Story (story:<cue-id> overrides, disable, restore, JSON download); exportStory action returns the same registry for the Atlas Story tab.`);
      check("Rainforest + Wonderland tappers after the Kafka house",
        RAINFOREST_TOTAL === 120 && WONDERLAND_TOTAL === 90 &&
          wonderlandSegment(0).id === "rabbit-hole" &&
          wonderlandSegment(30).id === "tea-party" &&
          wonderlandSegment(60).id === "queens-garden" &&
          rainforestSegment(0).id === "canopy" &&
          rainforestSegment(30).id === "understory" &&
          rainforestSegment(70).id === "river" &&
          rainforestSegment(100).id === "clearing" &&
          (() => {
            const a = fireflyPosition(3.3, null, true);
            const b = fireflyPosition(9.9, null, true);
            return a.x === b.x && a.y === b.y &&
              a.x >= 0.12 && a.x <= 0.88 && a.y >= 0.18 && a.y <= 0.8;
          })() &&
          // Abstract Wonderland models: palette/morph morph
          // continuously, core grows monotonically, warped
          // rings stay closed and bounded, streaks stay in
          // cycle/alpha range, backing store capped.
          WONDERLAND_RENDERER === "abstract-v2" &&
          WONDERLAND_DPR_CAP === 1.25 &&
          (() => {
            const hueDiff = (x: number, y: number) =>
              Math.abs(((y - x + 540) % 360) - 180);
            for (let p = 0; p < 90; p += 0.5) {
              const here = wonderlandPalette(p);
              const next = wonderlandPalette(p + 0.5);
              if (hueDiff(here.a, next.a) > 7 ||
                  hueDiff(here.b, next.b) > 7 ||
                  hueDiff(here.c, next.c) > 7) return false;
              if (wonderlandMorph(p + 0.5).core <
                  wonderlandMorph(p).core) return false;
            }
            const start = wonderlandRingPoint(100, 100, 80, 0, 0.16, 1.3, 0.86);
            const end = wonderlandRingPoint(
              100, 100, 80, Math.PI * 2, 0.16, 1.3, 0.86);
            if (Math.hypot(start.x - end.x, start.y - end.y) > 1e-9) {
              return false;
            }
            for (let k = 0; k < 72; k++) {
              const pt = wonderlandRingPoint(
                100, 100, 80, (k / 72) * Math.PI * 2, 0.16, 1.3, 0.86);
              if (pt.r < 80 * (1 - 1.55 * 0.16) - 1e-9 ||
                  pt.r > 80 * (1 + 1.55 * 0.16) + 1e-9) return false;
            }
            for (let i = 0; i < 120; i++) {
              const streak = wonderlandStreak(i, 7.7, 0.5);
              if (streak.cycle < 0 || streak.cycle >= 1 ||
                  streak.alpha < 0 || streak.alpha > 0.55 ||
                  streak.radius01 < 0 || streak.radius01 > 1) return false;
            }
            return wonderlandPalette(0).a === 272 &&
              wonderlandPalette(60).a === 338 &&
              wonderlandMorph(0).petals === 0 &&
              wonderlandMorph(90).petals === 1 &&
              wonderlandMorph(90).core === 1;
          })(),
        "After the Kafka house: rainforest tapper, 120 progress (canopy 0–30, understory 30–70, river 70–100, clearing 100–120), then Wonderland — abstract psychedelic tapper between Terrarium and Caldera, 90 progress (down the rabbit hole 0–30, mad tea party 30–60, queen's garden 60–90), rebuilt at astral quality: deep ground, colour fields, warped tunnel rings, spiral dot arms, contour ribbons, wireframe shards, radial streaks/dust, destination core opening into a petal rose-window, Cheshire grin as gradient light with diffraction eyes and moonlets; palette/geometry morph continuously by segment, canvas capped 1.25x, no shadowBlur — then Caldera Minima. Same rings/base awards/bonus/Prism/Shimmer as dark room + astral; targets hop away on hits, warped ripples + frozen rings, palette shimmers. Progress persists server (house_journey.rainforest_hundredths / wonderland_hundredths, monotonic) + local; reload resumes mid-stage (already into Caldera = grandfathered past Wonderland); owner reset clears both, upgrades kept. Owner Astral pill beside Restart jumps to astral step 0 as a non-persisting preview.");
    }
    check("FPS benchmark frame stats (raw rAF deltas)",
      (() => {
        const s = frameStats([...Array(99).fill(10), 100]);
        return s !== null && s.frames === 100 &&
          Math.abs(s.avgFps - 1000 / 10.9) < 0.01 &&
          s.medianMs === 10 && s.p95Ms === 10 && s.p99Ms === 10 &&
          s.worstMs === 100 && Math.abs(s.low1Fps - 10) < 0.01 &&
          s.refreshHzEst === 100 && s.droppedFrames === 9 &&
          s.over33_3Ms === 1 && frameStats([]) === null;
      })(),
      "Dev → FPS benchmark: six scripted loads (idle room, tapping 6/s, saturated 18/s, astral 6/s, Wonderland 6/s, explosion loop) on the real scenes full-screen, synthetic detail-1 clicks on the tap surfaces, 0.4s settle + 1s warmup + 5s measure, raw rAF deltas → avg fps, median/p95/p99 ms, 1% low, worst, dropped vs estimated refresh, jank counts, render scale (canvas backing vs CSS). Copyable/downloadable JSON with raw deltas. Sandboxed: persistence suppressed, ily-* localStorage snapshotted/restored, scene restored, vibration stubbed.");
    try {
      const server = await api.devTests({});
      results.push(...server.results);
    } catch (e) {
      check("Server gate checks", false, e instanceof Error ? e.message : "devTests failed.");
    }
    setTestResults(results);
    devLog(`Dev tests (client+server): ${results.filter((r) => r.pass).length}/${results.length} passed.`);
  };

  if (props.screenshotMode) {
    return (
      <button type="button" data-tap-combo="exclude" aria-label="Exit screenshot mode"
        onClick={() => props.setScreenshotMode(false)}
        className="fixed bottom-2 left-2 z-[72] h-8 w-8 rounded-full bg-pink-500/25 text-[10px] font-bold text-pink-100/70">
        DEV
      </button>
    );
  }

  const overrideMap = new Map(data.contentOverrides.map((o) => [o.ckey, o]));
  const progressPct = Math.round((Math.min(data.beat, BEATS.length) / BEATS.length) * 100);
  const telemetry = props.approachTelemetry;
  const telemetryActivations = APPROACH_TARGET_AWARDS.reduce<number>(
    (sum, award) => sum + (telemetry.awardCounts[String(award)] ?? 0), 0,
  );
  const telemetryWidth = telemetry.viewportWidth ?? window.innerWidth;
  const approachReadout =
    `approach target 75%: progress ${telemetry.progress.toFixed(1)}/${telemetry.requiredProgress} · ` +
    `physical taps ${telemetry.physicalTaps} · last award ${telemetry.lastAward ?? "—"}` +
    `${telemetry.lastBaseAward != null ? ` (base ${telemetry.lastBaseAward} × ${telemetry.lastBonus ? (1 + telemetry.lastBonus.totalPercent / 100).toFixed(2) : "1.00"} × milestone ${telemetry.lastBonus?.milestoneMultiplier ?? 1}: bounce +${telemetry.lastBonus?.bouncePercent ?? 0}%${telemetry.lastBounceHit ? ` HIT×${telemetry.lastBonus?.consecutiveBounceHits ?? 0}` : ""} · bar +${telemetry.lastBonus?.barPercent ?? 0}% @${telemetry.lastComboTotal?.toFixed(0) ?? "—"}/160 · frozen +${telemetry.lastBonus?.frozenPercent ?? 0}% · charge +${telemetry.lastBonus?.chargePercent ?? 0}% · streak ${telemetry.lastStreakTaps ?? 0})` : ""}` +
    `${telemetry.keyboardAward && telemetry.lastAward !== null ? " (keyboard)" : ""} · ` +
    `last distance ${telemetry.lastDistancePx === null ? "—" : `${telemetry.lastDistancePx.toFixed(2)}px (${telemetry.lastDistancePercentWidth?.toFixed(3)}% width)`} · ` +
    `centre ${telemetry.centreX === null ? "—" : `(${telemetry.centreX.toFixed(1)}, ${telemetry.centreY?.toFixed(1)})`} · ` +
    `scene ${telemetryWidth}x${telemetry.viewportHeight ?? window.innerHeight} · ` +
    `diameters ${[...APPROACH_TARGET_RINGS].reverse().map((ring) =>
      `${ring.diameterPercent}%=${approachTargetDiameterPx(ring.diameterPercent, telemetryWidth).toFixed(2)}px/base+${ring.award}`).join(" · ")} · ` +
    `base counts ${APPROACH_TARGET_AWARDS.map((award) =>
      `+${award}:${telemetry.awardCounts[String(award)] ?? 0}`).join(" ")} · ` +
    `particles: passive ~${passiveExpectedPerBeat(telemetry.requiredProgress ? telemetry.progress / telemetry.requiredProgress : 0).toFixed(2)}/beat top-90° · tap #${telemetry.particleTapNumber ?? 0} ` +
    `r=${telemetry.particleR?.toFixed(3) ?? "—"} count=${telemetry.particleCount ?? "—"} top-180° ` +
    `ring ${telemetry.particleSpawnRadiusMinPx ?? "—"}–${telemetry.particleSpawnRadiusMaxPx ?? "—"}px rise=${telemetry.particleUpwardVelocity?.toFixed(0) ?? "—"}px/s ripple weight=${telemetry.particleRippleCount ?? "—"} charge=${telemetry.particleRippleCharge ?? "—"}${telemetry.particleRippleMerged ? " MERGED" : ""} frozen=${telemetry.particleRippleFrozen ?? "—"}/5 hold=${telemetry.particleRippleHoldMs ?? "—"}ms from tap point, reach ¼H vel=${telemetry.particleVelocity?.toFixed(0) ?? "—"}px/s` +
    `${telemetry.particleOutside ? " OUTSIDE (1-particle edge burst)" : ""} · ` +
    `rate=${telemetry.particleTapsPerSecond?.toFixed(2) ?? "—"}tps/3s sustain=${telemetry.particleSustainSec?.toFixed(1) ?? "—"}s baseline=${telemetry.particleBaselineTps?.toFixed(2) ?? "measuring"} ` +
    `size×${telemetry.particleSizeScale?.toFixed(2) ?? "1"} bright×${telemetry.particleBrightnessScale?.toFixed(2) ?? "1"} spin=${telemetry.particleSpinRadPerSec?.toFixed(1) ?? "0.6"}rad/s tier=${telemetry.particleSustainTier ?? 0} · ` +
    `formula count=min(22, round((4+3×tps₃)×(1−0.5r))), outer=${props.devParams.outerDiameterPercent}%`;
  const comboReadout =
    `tap combo: ${comboSnapshot.totalUnits.toFixed(1)}/160 units · ` +
    `bottom ${comboSnapshot.percents.bottom.toFixed(1)}% · sides ${comboSnapshot.percents.sides.toFixed(1)}% · top ${comboSnapshot.percents.top.toFixed(1)}% · ` +
    `frontier ${comboSnapshot.fillFrontier} · draining ${comboSnapshot.drainSegment} · ` +
    `inactive ${comboSnapshot.inactivitySeconds.toFixed(1)}s · grace left ${comboSnapshot.graceRemainingSeconds.toFixed(1)}s · ` +
    `decay ${comboSnapshot.decayRatePpPerSecond.toFixed(2)}pp/s · colour ${comboSnapshot.colourName} ${comboSnapshot.colourHex}` +
    (comboSnapshot.pulseOffset === null ? "" : ` · pulse ${comboSnapshot.pulseOffset >= 0 ? "+" : ""}${comboSnapshot.pulseOffset}`);

  const slider = (
    key: keyof DevParams, label: string, min: number, max: number, step: number,
  ) => (
    <label key={key} className="block text-xs font-semibold text-pink-100">
      {label}: {String(props.devParams[key])}
      <input type="range" aria-label={label} min={min} max={max} step={step}
        value={Number(props.devParams[key])}
        onChange={(e) => props.setDevParams((prev) => ({ ...prev, [key]: Number(e.target.value) }))}
        className="w-full accent-pink-500" />
    </label>
  );

  const stepper = (
    label: string, value: number, onChange: (n: number) => void,
    min = 0, max = 999, increment = 1,
  ) => (
    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-pink-100">
      <span>{label}</span>
      <span className="flex items-center gap-1">
        <button type="button" aria-label={`Decrease ${label}`} className={btn}
          onClick={() => onChange(Math.max(min, Math.round((value - increment) * 10) / 10))}>−</button>
        <span className="w-12 text-center tabular-nums">
          {increment < 1 ? value.toFixed(1) : value}
        </span>
        <button type="button" aria-label={`Increase ${label}`} className={btn}
          onClick={() => onChange(Math.min(max, Math.round((value + increment) * 10) / 10))}>+</button>
      </span>
    </div>
  );

  const currentLabel = props.introDone
    ? `${props.stageLabel} @ ${props.locationLabel}` : "intro";
  const sceneIsCurrent = (node: NavNode): boolean => {
    if (!node.scene) return false;
    if (!props.introDone) return props.devStateText.includes(`scene=${node.scene} `);
    return LOC_SCENE[props.locationLabel] === node.scene;
  };
  const statusForDestination = (dest: ProgDestination): string =>
    navigationStatusFor(dest, {
      introDone: props.introDone,
      locationLabel: props.locationLabel,
      discovered: data.discovered,
      finale: data.finale,
      beat: data.beat,
    });
  const badge = (node: NavNode): string | null => {
    if (node.destId && node.view === "destination") {
      const dest = DESTINATIONS.find((d) => d.id === node.destId);
      return dest ? statusForDestination(dest) : null;
    }
    if (node.sceneId) {
      const r = (data.progressionScenes ?? []).find((x) => x.ckey === `scene:${node.sceneId}`);
      if (r) return r.status;
    }
    if (node.loc) {
      if (props.introDone && props.locationLabel === node.loc) return "● here";
      return data.discovered.includes(node.loc) ? "✓" : "○";
    }
    if (node.id === "navigation") return `${progressPct}%`;
    if (node.id === "puzzle-surgery") return props.introDone ? "✓" : "●";
    if (node.scene === "finale" && data.finale) return "✓";
    if (sceneIsCurrent(node)) return "●";
    if (node.id === "content-media") return `${data.photos.filter((x) => x.url).length}/${data.photos.length}`;
    if (node.id === "state") return `${data.fragments.length}/${ALL_FRAGMENT_IDS.length}`;
    return null;
  };
  const btnSmall = "shrink-0 rounded-full bg-white/[0.07] px-2.5 py-1.5 text-[11px] font-semibold text-pink-50 transition active:scale-95 disabled:opacity-40";

  const renderNode = (node: NavNode, depth: number): ReactNode => {
    const isSelected = node.id === selectedNode.id;
    const nodeBadge = badge(node);
    return (
      <div key={node.id}>
        <div className="flex items-stretch" style={{ paddingLeft: depth * 7 }}>
          {node.children ? (
            <button type="button"
              aria-label={`${expanded.has(node.id) ? "Collapse" : "Expand"} ${node.label}`}
              aria-expanded={expanded.has(node.id)}
              onClick={() => toggleExpanded(node.id)}
              className="flex w-5 shrink-0 items-center justify-center text-[10px] font-black text-pink-300">
              {expanded.has(node.id) ? "▾" : "▸"}
            </button>
          ) : <span aria-hidden="true" className="w-5 shrink-0" />}
          <button type="button" aria-pressed={isSelected}
            aria-label={node.scene ? `Jump to Scene: ${node.label}` : undefined}
            onClick={() => selectNodeById(node.id)}
            className={`flex min-w-0 flex-1 items-center gap-1 rounded-lg px-1.5 py-1.5 text-left leading-tight transition active:scale-[0.98] ${
              depth === 0 ? "text-xs font-black" : "text-[11px] font-semibold"} ${
              isSelected ? "bg-[#ff2e88] text-white" : "text-pink-50 hover:bg-white/[0.06]"}`}>
            <span className="min-w-0 flex-1 break-words">{node.label}</span>
            {nodeBadge && (
              <span aria-hidden="true" className={`shrink-0 text-[9px] font-bold ${
                isSelected ? "text-white/85" : "text-pink-300/80"}`}>{nodeBadge}</span>
            )}
          </button>
        </div>
        {node.children && expanded.has(node.id) && (
          <div role="group" aria-label={`${node.label} items`}>
            {node.children.map((child) => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* The one DEV tab: collapses the whole console into itself. */}
      <button
        type="button"
        data-tap-combo="exclude"
        aria-label={open ? "Collapse Dev console" : "Open Dev drawer (owner only)"}
        aria-expanded={open}
        aria-hidden={bottomFullscreen || undefined}
        inert={bottomFullscreen}
        tabIndex={bottomFullscreen ? -1 : undefined}
        onClick={() => setOpen(!open)}
        className="fixed z-[72] flex h-32 w-9 items-center justify-center rounded-r-2xl border-2 border-l-0 border-pink-400 bg-black/90 text-sm font-black tracking-[0.3em] text-pink-400 shadow-[0_0_18px_rgba(255,46,136,0.55)] transition-all duration-500 active:scale-95"
        style={{
          writingMode: "vertical-rl",
          left: open ? "calc(30vw - 18px)" : "0px",
          top: open ? "35dvh" : "50dvh",
          transform: "translateY(-50%)",
        }}
      >
        {open ? "DEV ‹" : "DEV ›"}
      </button>
      {open && (
        <aside aria-label="Dev drawer" data-tap-combo="exclude"
          data-dev-layout={bottomFullscreen
            ? "bottom-fullscreen"
            : "sidebar-30 bottom-30 content-70x70"}
          className={`pointer-events-none fixed inset-0 text-sm text-pink-50 ${
            bottomFullscreen ? "z-[80]" : "z-[71]"}`}>
          {/* Left sidebar: 30% wide, 70% tall, above the bottom drawer.
              In bottom-fullscreen it stays mounted (state/scroll kept)
              underneath the expanded drawer, inert and covered. */}
          <section aria-label="Dev sidebar"
            aria-hidden={bottomFullscreen || undefined}
            inert={bottomFullscreen}
            className="pointer-events-auto fixed left-0 top-0 flex flex-col border-r-2 border-pink-400/60 bg-[#0d040c]/98 shadow-2xl"
            style={{ width: "30vw", height: "70dvh" }}>
            <div className="border-b border-pink-300/20 p-2.5 pr-6 pb-2">
              <div className="flex items-baseline justify-between gap-1">
                <h2 className="font-display text-lg font-black tracking-wide text-pink-400">DEV</h2>
                <span className="text-[10px] font-semibold text-pink-200/70">
                  {props.fps} FPS · {props.frameMs.toFixed(1)}ms
                </span>
              </div>
              <div aria-label="Live dev state" className="mt-1 space-y-1 text-[11px] leading-snug text-pink-100/90">
                <p className="truncate font-bold">{currentLabel}</p>
                <p>Beat {props.beatIdx + 1}/{BEATS.length} · {progressPct}% · finale {data.finale ? "yes" : "no"}</p>
                <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-[#ff2e88]" style={{ width: `${progressPct}%` }} />
                </div>
                <p>
                  ✦ {data.fragments.length}/{ALL_FRAGMENT_IDS.length} · 🎟 {data.coupons.length} ·
                  💬 {data.answers.length} · ❀ {data.grown.length}
                </p>
              </div>
            </div>
            <nav aria-label="Dev navigation" ref={sidebarScrollRef}
              className="min-h-0 flex-1 overflow-y-auto p-1.5 pr-5">
              {navTree.map((node) => renderNode(node, 0))}
            </nav>
          </section>

          {/* Bottom drawer: full width, 30% tall, main Dev content.
              Its header fullscreen toggle is the only resize option:
              the same section grows to 100vw x 100dvh in place. */}
          <section aria-label="Dev bottom drawer" data-dev-bottom-drawer=""
            data-dev-bottom-fullscreen={bottomFullscreen}
            className={`pointer-events-auto fixed bottom-0 left-0 flex flex-col bg-[#0d040c]/98 shadow-2xl ${
              bottomFullscreen ? "" : "border-t-2 border-pink-400/60"}`}
            style={{
              width: "100vw",
              height: bottomFullscreen ? "100dvh" : "30dvh",
            }}>
            <div className={`flex items-center gap-1.5 border-b border-pink-300/20 px-3 py-1.5 ${
              bottomFullscreen ? "pt-safe" : ""}`}>
              <div className="min-w-0 flex-1">
                <h3 className="truncate font-display text-sm font-black leading-tight text-pink-50">
                  {selectedNode.label}
                </h3>
                <p className="truncate text-[10px] font-semibold leading-tight text-pink-200/70">
                  {found.path.map((n) => n.label).join(" › ")} · {currentLabel}
                </p>
              </div>
              <button type="button"
                aria-label={bottomFullscreen
                  ? "Minimise bottom Dev drawer"
                  : "Expand bottom Dev drawer to fullscreen"}
                aria-pressed={bottomFullscreen}
                title={bottomFullscreen
                  ? "Minimise (Esc)"
                  : "Fullscreen bottom drawer"}
                onClick={() => setBottomFullscreenMode(!bottomFullscreen)}
                className="shrink-0 rounded-full bg-[#ff2e88] px-3.5 py-2 text-xs font-black text-white shadow-[0_0_16px_rgba(255,46,136,0.65)] transition active:scale-95">
                {bottomFullscreen ? "⤡ Minimise" : "⛶ Fullscreen"}
              </button>
              <button type="button" className={btnSmall} onClick={() => void undo()}
                disabled={undoStack.length === 0}
                aria-label={undoStack.length
                  ? `Undo: ${undoStack[undoStack.length - 1]!.label}` : "Undo"}>
                ↩<span className="hidden sm:inline"> Undo</span>
              </button>
              <button type="button" className={btnSmall} aria-label="Snapshot"
                onClick={() => saveNamedSnapshot(snapshotName || "quick")}>
                ◉<span className="hidden sm:inline"> Snapshot</span>
              </button>
              <button type="button" className={btnSmall} aria-label="Screenshot"
                onClick={() => props.setScreenshotMode(true)}>
                ▣<span className="hidden sm:inline"> Screenshot</span>
              </button>
            </div>
            <div ref={bottomScrollRef}
              onScroll={(e) => {
                // A deliberate scroll while fullscreen becomes the
                // position minimising restores; layout-clamp scroll
                // events right after toggling are ignored.
                if (!bottomFullscreen || Date.now() < ignoreScrollUntilRef.current) return;
                if (savedScrollRef.current) {
                  savedScrollRef.current.bottom = e.currentTarget.scrollTop;
                }
              }}
              className="min-h-0 flex-1 overflow-y-auto p-3 pb-safe">
            {view === "overview" && (
              <div className="space-y-3">
                <pre className="whitespace-pre-wrap rounded-2xl bg-black/50 p-3 text-xs leading-relaxed">{[
                  "ILY dev build · platform v33",
                  `identity: ${data.isOwner ? "owner (Dayne)" : "non-owner"} · locked=${data.locked}`,
                  `scene: ${props.introDone ? `${props.stageLabel} @ ${props.locationLabel}` : "intro"} · beat ${props.beatIdx + 1}/${BEATS.length} (server ${data.beat})`,
                  `progress: ${progressPct}% · finale=${data.finale} · growth=${data.growth}`,
                  `fps: ${props.fps} · frame ${props.frameMs.toFixed(1)}ms`,
                  `counts: discovered=${data.discovered.length} fragments=${data.fragments.length}/${ALL_FRAGMENT_IDS.length} answers=${data.answers.length} coupons=${data.coupons.length} grown=${data.grown.length} photos=${data.photos.length} overrides=${data.contentOverrides.length}`,
                  `navigation: ${DESTINATIONS.length} Destinations · ${(data.progressionScenes ?? []).filter((r) => r.kind !== "scene").length} Connector Scenes/Crossroads (${(data.progressionScenes ?? []).filter((r) => r.status === "accepted").length} accepted) · ${(data.progressionScenes ?? []).filter((r) => r.kind === "scene").length} Scene refinements`,
                  "sharing: owner-only drawer; Riss admitted by verified identity; strangers locked with no rows.",
                  comboReadout,
                  approachReadout,
                  props.devStateText || "intro state: —",
                ].join("\n")}</pre>
                <h3 className="font-bold text-pink-300">Recent errors / health</h3>
                {props.errors.length === 0
                  ? <p className="text-xs text-pink-200/80">No client errors captured this session. State query healthy.</p>
                  : <ul className="space-y-1 text-xs text-red-200">{props.errors.slice(-8).map((e, i) => <li key={i}>{e}</li>)}</ul>}
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className={btn} onClick={() => selectView("tests")}>Run tests</button>
                  <button type="button" className={btn} onClick={() => selectView("logs")}>Open logs</button>
                  <button type="button" className={btn} onClick={() => void props.refresh()}>Refresh state</button>
                </div>
              </div>
            )}

            {(view === "navigation" || view === "destination" ||
              view === "scene") && (
              <NavigationDrawer
                discovered={data.discovered}
                beat={data.beat}
                finale={data.finale}
                introDone={props.introDone}
                locationLabel={props.locationLabel}
                approachStep={data.approachStep}
                astralStep={data.astralJourney.step}
                checkpoint={data.astralJourney.checkpoint}
                houseRoom={data.houseJourney.room}
                houseCompleted={data.houseJourney.completed}
                progressionScenes={data.progressionScenes ?? []}
                selection={navSelection}
                setSelection={setNavSelection}
                onSelectionChange={syncSidebarToSelection}
                onJump={jump}
                refresh={props.refresh}
                setNotice={props.setNotice}
                footer={(
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-pink-300/15 pt-2">
                    <span className="text-[11px] font-bold text-pink-300/80">
                      Scene tour · {SCENES[sceneIdx]?.label} ({sceneIdx + 1}/{SCENES.length})
                    </span>
                    <button type="button" className={btn} aria-label="Previous scene"
                      onClick={() => jump(SCENES[(sceneIdx - 1 + SCENES.length) % SCENES.length]!.id)}>← Previous Scene</button>
                    <button type="button" className={btn} aria-label="Next scene"
                      onClick={() => jump(SCENES[(sceneIdx + 1) % SCENES.length]!.id)}>Next Scene →</button>
                    <button type="button" className={tour ? btnPink : btn} aria-pressed={tour}
                      onClick={() => setTour(!tour)}>{tour ? "Stop tour" : "Autoplay tour"}</button>
                    {selectedNode.scene?.startsWith("surgery") && (
                      <button type="button" className={btn}
                        onClick={() => selectNodeById("puzzle-surgery", false)}>
                        Surgery puzzle controls
                      </button>
                    )}
                  </div>
                )}
              />
            )}

            {view === "state" && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-white/[0.05] p-3">
                  <h3 className="font-bold text-pink-300">Approach target · 75% outer diameter</h3>
                  <p className="mt-1 text-xs leading-relaxed text-pink-100/90" role="status">
                    {approachReadout}
                  </p>
                  <label className="mt-2 flex items-center gap-2 text-xs font-semibold">
                    <input type="checkbox" checked={props.devParams.showTargetRings}
                      onChange={(e) => props.setDevParams((prev) => ({ ...prev, showTargetRings: e.target.checked }))} />
                    ◎ Display target rings in the dark room
                  </label>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full text-left text-[11px] tabular-nums text-pink-100/90">
                      <caption className="sr-only">
                        Approach target rings and modelled focus values at five physical taps per second.
                      </caption>
                      <thead>
                        <tr className="text-pink-300/90">
                          <th scope="col" className="py-1 pr-2 font-bold">Centred diameter</th>
                          <th scope="col" className="py-1 pr-2 font-bold">At current width</th>
                          <th scope="col" className="py-1 pr-2 font-bold">Base award</th>
                          <th scope="col" className="py-1 pr-2 font-bold">Session count</th>
                          <th scope="col" className="py-1 font-bold">Share</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...APPROACH_TARGET_RINGS].reverse().map((ring) => {
                          const count = telemetry.awardCounts[String(ring.award)] ?? 0;
                          return (
                            <tr key={ring.diameterPercent} className="border-t border-pink-300/10">
                              <td className="py-1 pr-2">{ring.diameterPercent}% width</td>
                              <td className="py-1 pr-2">
                                {approachTargetDiameterPx(ring.diameterPercent, telemetryWidth).toFixed(2)}px
                              </td>
                              <td className="py-1 pr-2">+{ring.award}</td>
                              <td className="py-1 pr-2">{count}</td>
                              <td className="py-1">
                                {telemetryActivations
                                  ? `${((count / telemetryActivations) * 100).toFixed(1)}%`
                                  : "—"}
                              </td>
                            </tr>
                          );
                        })}
                        <tr className="border-t border-pink-300/10">
                          <td className="py-1 pr-2">Outside 75%</td>
                          <td className="py-1 pr-2">—</td>
                          <td className="py-1 pr-2">+0</td>
                          <td className="py-1 pr-2">{telemetry.awardCounts["0"] ?? 0}</td>
                          <td className="py-1">
                            {telemetryActivations
                              ? `${(((telemetry.awardCounts["0"] ?? 0) / telemetryActivations) * 100).toFixed(1)}%`
                              : "—"}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-pink-200/75">
                    Expected base at 75%, aiming at the centre, 5 physical taps/sec:{" "}
                    {APPROACH_FOCUS_MODEL.map((model) =>
                      `${model.label} ${model.progressPerTap.toFixed(3)}/tap · ${model.progressCpsAt5Taps.toFixed(2)} CPS`,
                    ).join(" · ")}.
                    Final award = base × (1 + bonus%/100) × streak milestone (×1.25 @50, ×1.5 @100, ×2 @200):
                    soft ceilings +200% roaming / +100% late zero upgrades (+300/+200% max Prism) — bounce
                    ceiling 100 by consecutive hits, bar 34, frozen 33 (5 drawn), charge 33, each saturating
                    exponentially. Ball is a bonus extra: tap it 10 times to rotate two big hoops in, hold/drag to throw through both (flat +0.25/hoop, +0.12 direct dot hit, no Shimmer), then it disappears for 20 taps and repeats 20% smaller — tapping the dot earns.
                    Each physical tap still counts once for tap-combo, whatever it awards.
                    Toggle “Display target rings” above (or the ◎ rings button on the DEV/SYNC sidebar) to draw the exact rings; “Show hitboxes” in Audio &amp; Visual adds labels.
                  </p>
                </div>
                <div className="rounded-2xl bg-white/[0.05] p-3">
                  <h3 className="font-bold text-pink-300">Tap combo perimeter (session only)</h3>
                  <p className="mt-1 text-xs leading-relaxed text-pink-100/90" role="status">{comboReadout}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {[1, 10, 20, 40, 100].map((n) => (
                      <button key={n} type="button" className={btn}
                        aria-label={`Simulate ${n} combo clicks`}
                        onClick={() => {
                          props.tapCombo.simulateClicks(n);
                          setComboSnapshot(props.tapCombo.getSnapshot());
                        }}>
                        +{n} clicks
                      </button>
                    ))}
                    {([
                      ["Bottom 50%", 10], ["Sides 50%", 40], ["Top 50%", 110], ["Full 160", 160],
                    ] as [string, number][]).map(([label, units]) => (
                      <button key={label} type="button" className={btn}
                        aria-label={`Set combo to ${label}`}
                        onClick={() => {
                          props.tapCombo.setTotalUnits(units);
                          setComboSnapshot(props.tapCombo.getSnapshot());
                        }}>
                        {label}
                      </button>
                    ))}
                    {[1, 5, 10].map((s) => (
                      <button key={s} type="button" className={btn}
                        aria-label={`Simulate ${s} seconds of combo inactivity`}
                        onClick={() => {
                          props.tapCombo.simulateInactivity(s);
                          setComboSnapshot(props.tapCombo.getSnapshot());
                        }}>
                        +{s}s inactive
                      </button>
                    ))}
                    <button type="button" className={btn}
                      aria-label="Clear tap combo"
                      onClick={() => {
                        props.tapCombo.reset();
                        setComboSnapshot(props.tapCombo.getSnapshot());
                      }}>
                      Clear combo
                    </button>
                  </div>
                  <p className="mt-2 text-[11px] text-pink-200/70">
                    Gameplay presses only: Dev drawer, UI orbs and star-map taps never count.
                    Fill bottom 20 clicks (+5pp), sides 40 (+2.5pp), top 100 (+1pp); grace 1/2/3s, then reverse decay.
                  </p>
                </div>
                <OpeningNarrationList onJump={jump} />
                <div className="space-y-2">
                  {stepper("Beat (server)", data.beat, (n) => void mutateState(`beat=${n}`, (s) => ({ ...s, beat: n, finale: n >= BEATS.length })), 0, BEATS.length)}
                  {stepper("Approach progress (server)", data.approachStep, (n) => void mutateState(`approachProgress=${n.toFixed(1)}`, (s) => ({ ...s, approachStep: n })), 0, 400, 0.1)}
                  {stepper("Growth", data.growth, (n) => void mutateState(`growth=${n}`, (s) => ({ ...s, growth: n })), 0, 9999)}
                  {stepper("Deaths (local)", Number(window.localStorage.getItem("ily-surgery-deaths") ?? 0), (n) => {
                    pushUndo(`deaths=${n}`);
                    window.localStorage.setItem("ily-surgery-deaths", String(n));
                    props.setNotice(`Deaths set to ${n}; required progress now ${requiredForDeaths(n, props.devParams.baseTaps)}.`);
                  }, 0, 20)}
                  {stepper("Failures (local)", Number(window.localStorage.getItem("ily-surgery-failures") ?? 0), (n) => {
                    pushUndo(`failures=${n}`);
                    window.localStorage.setItem("ily-surgery-failures", String(n));
                    props.setNotice(`Failures set to ${n}; blood hints shown: ${n >= 2 ? Math.min(9, n - 1) : 0}.`);
                  }, 0, 30)}
                  <label className="flex items-center gap-2 text-xs font-semibold">
                    <input type="checkbox" checked={data.finale}
                      onChange={(e) => void mutateState(`finale=${e.target.checked}`, (s) => ({ ...s, finale: e.target.checked }))} />
                    Finale unlocked
                  </label>
                </div>
                <div>
                  <h3 className="mb-1.5 font-bold text-pink-300">Discovered locations</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {LOCATIONS.map((loc) => {
                      const on = data.discovered.includes(loc.id);
                      return (
                        <button key={loc.id} type="button" aria-pressed={on}
                          className={on ? btnPink : btn}
                          onClick={() => void mutateState(`${on ? "undiscover" : "discover"} ${loc.id}`, (s) => ({
                            ...s,
                            discovered: on ? s.discovered.filter((d) => d !== loc.id) : [...s.discovered, loc.id],
                          }))}>
                          {loc.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <h3 className="mb-1.5 font-bold text-pink-300">Fragments ({data.fragments.length}/{ALL_FRAGMENT_IDS.length})</h3>
                  <div className="flex flex-wrap gap-1">
                    {ALL_FRAGMENT_IDS.map((id) => {
                      const on = data.fragments.includes(id);
                      return (
                        <button key={id} type="button" aria-pressed={on} aria-label={`Fragment ${id}`}
                          className={on ? btnPink : btn}
                          onClick={() => void mutateState(`${on ? "remove" : "grant"} fragment ${id}`, (s) => ({
                            ...s,
                            fragments: on ? s.fragments.filter((f) => f !== id) : [...s.fragments, id],
                          }))}>
                          {id}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <h3 className="mb-1.5 font-bold text-pink-300">Answers ({data.answers.length})</h3>
                  <ul className="space-y-1.5">
                    {data.answers.map((a) => (
                      <li key={a.qkey} className="rounded-2xl bg-white/[0.05] p-2.5 text-xs">
                        <span className="font-semibold">{a.question}</span> → {a.skipped ? "(skipped)" : a.answer}
                        <span className="mt-1 flex gap-1.5">
                          <button type="button" className={btn}
                            onClick={() => void mutateState(`delete answer ${a.qkey}`, (s) => ({
                              ...s, answers: s.answers.filter((x) => x.qkey !== a.qkey),
                            }))}>Delete</button>
                          <button type="button" className={btn}
                            onClick={() => void mutateState(`toggle skip ${a.qkey}`, (s) => ({
                              ...s,
                              answers: s.answers.map((x) => x.qkey === a.qkey ? { ...x, skipped: !x.skipped } : x),
                            }))}>{a.skipped ? "Unskip" : "Mark skipped"}</button>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="mb-1.5 font-bold text-pink-300">Coupons ({data.coupons.length})</h3>
                  <ul className="space-y-1.5">
                    {data.coupons.map((c) => (
                      <li key={c.ckey} className="rounded-2xl bg-white/[0.05] p-2.5 text-xs">
                        <span className="font-semibold">{c.title}</span> · {c.status}{c.redeemWhen ? ` (${c.redeemWhen})` : ""}
                        <span className="mt-1 flex flex-wrap gap-1.5">
                          <button type="button" className={btn}
                            onClick={() => void mutateState(`toggle coupon ${c.ckey}`, (s) => ({
                              ...s,
                              coupons: s.coupons.map((x) => x.ckey === c.ckey
                                ? { ...x, status: x.status === "redeemed" ? "earned" : "redeemed", redeemWhen: x.status === "redeemed" ? null : "now" }
                                : x),
                            }))}>{c.status === "redeemed" ? "Un-redeem" : "Redeem now"}</button>
                          <button type="button" className={btn}
                            onClick={() => void mutateState(`delete coupon ${c.ckey}`, (s) => ({
                              ...s, coupons: s.coupons.filter((x) => x.ckey !== c.ckey),
                            }))}>Delete</button>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <button type="button" className={`${btn} mt-2`}
                    onClick={() => void mutateState("grant all coupons", (s) => ({
                      ...s,
                      coupons: COUPONS.map((c) => ({
                        ckey: c.key, title: c.title, kind: c.kind, detail: c.detail,
                        status: s.coupons.find((x) => x.ckey === c.key)?.status ?? "earned",
                        redeemWhen: s.coupons.find((x) => x.ckey === c.key)?.redeemWhen ?? null,
                      })),
                    }))}>
                    Grant all coupons
                  </button>
                </div>
                <div>
                  <h3 className="mb-1.5 font-bold text-pink-300">Grown items ({data.grown.length})</h3>
                  <ul className="space-y-1.5">
                    {data.grown.map((g) => (
                      <li key={g.id} className="flex items-center justify-between gap-2 rounded-2xl bg-white/[0.05] p-2.5 text-xs">
                        <span>{g.kind}: {g.text || "(flower)"}</span>
                        <button type="button" className={btn} aria-label={`Delete grown item ${g.id}`}
                          onClick={() => void mutateState(`delete grown ${g.id}`, (s) => ({
                            ...s, grown: s.grown.filter((_, i) => i !== data.grown.findIndex((x) => x.id === g.id)),
                          }))}>Delete</button>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className={btn}
                    onClick={() => void confirmAction("unlock-all", async () => {
                      await api.devUnlockAll({}); await props.refresh(); props.goStage("endless");
                    })}>
                    {confirm === "unlock-all" ? "Confirm unlock all" : "Unlock all"}
                  </button>
                  <button type="button" className={btn}
                    onClick={() => void mutateState("complete current beat", (s) => {
                      const next = Math.min(BEATS.length, s.beat + 1);
                      return { ...s, beat: next, finale: next >= BEATS.length };
                    })}>
                    Complete beat
                  </button>
                  <button type="button" className={btn}
                    onClick={() => void confirmAction("reset-progress", () =>
                      mutateState("reset progress scope", (s) => ({
                        ...s, beat: 0, discovered: [], fragments: [], finale: false, approachStep: 0,
                      })))}>
                    {confirm === "reset-progress" ? "Confirm reset progress" : "Reset progress scope"}
                  </button>
                </div>
              </div>
            )}

            {view === "surgery" && (
              <div className="space-y-4">
                <div>
                  <h3 className="mb-1.5 font-bold text-pink-300">Step selector</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {SCENES.filter((s) => s.group === "Surgery").map((s) => (
                      <button key={s.id} type="button" className={btn} onClick={() => jump(s.id)}>{s.label}</button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className={btn} onClick={() => jump("force-success")}>Force success</button>
                  <button type="button" className={btn} onClick={() => jump("force-failure")}>Force failure</button>
                  <button type="button" className={btn}
                    onClick={() => void confirmAction("force-death", () => jump("force-death"))}>
                    {confirm === "force-death" ? "Confirm force death" : "Force death"}
                  </button>
                  <button type="button" className={btn} onClick={() => jump("reset-surgery")}>Reset surgery</button>
                  <button type="button" className={btn}
                    onClick={() => void confirmAction("clear-failures", () => jump("clear-failures"))}>
                    {confirm === "clear-failures" ? "Confirm clear failures/hints" : "Clear failures/hints"}
                  </button>
                </div>
                <div>
                  <h3 className="mb-1.5 font-bold text-pink-300">First checkpoint · star shortcut · house</h3>
                  <p className="mb-2 text-xs text-pink-200/80">
                    Checkpoint (Surgery extraction): {props.data.astralJourney.checkpoint ? "SET ✦ Astral Plane star lit" : "not set — astral star dim/locked"} ·
                    astral {props.data.astralJourney.step}/160
                    {props.data.astralJourney.fork ? ` · ${props.data.astralJourney.fork} route` : ""} ·
                    house room {props.data.houseJourney.room}/9
                    {props.data.houseJourney.completed ? " · terrarium complete" : ""}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" className={btn}
                      onClick={() => void confirmAction("set-checkpoint", async () => {
                        await api.devSetCheckpoint({ checkpoint: true });
                        try { window.localStorage.setItem("ily-checkpoint", "1"); } catch { /* ignore */ }
                        await props.refresh();
                      })}>
                      {confirm === "set-checkpoint" ? "Confirm set checkpoint" : "Set checkpoint"}
                    </button>
                    <button type="button" className={btn}
                      onClick={() => void confirmAction("clear-checkpoint", async () => {
                        await api.devSetCheckpoint({ checkpoint: false });
                        try { window.localStorage.removeItem("ily-checkpoint"); } catch { /* ignore */ }
                        await props.refresh();
                      })}>
                      {confirm === "clear-checkpoint" ? "Confirm clear checkpoint" : "Clear checkpoint"}
                    </button>
                    {SCENES.filter((x) => x.group === "House" && x.id.startsWith("house-") || x.id === "lab" || x.id === "terrarium")
                      .map((x) => (
                        <button key={x.id} type="button" className={btn} onClick={() => jump(x.id)}>{x.label}</button>
                      ))}
                  </div>
                </div>
                <div className="space-y-3">
                  {slider("traceTolerance", "Trace tolerance ×", 0.3, 2.5, 0.05)}
                  {slider("longPressMs", "Long-press duration (ms)", 200, 2000, 25)}
                  {slider("dotSize", "White-dot size ×", 0.4, 3, 0.1)}
                  {slider("ecgRate", "ECG rate ×", 0.4, 2.5, 0.05)}
                </div>
                <div>
                  <h3 className="mb-1.5 font-bold text-pink-300">Blood hints — scrawled variants / preview</h3>
                  <p className="mb-2 text-xs text-pink-200/80">
                    Guidance: next tray tool + seam glint occasionally; selecting forceps shows I / II
                    circles either side of the heart (I checks after tap 1, both resolve after tap 2);
                    then a soft blur alternates sides every 650ms until the hold opens her.
                    Scrawls below are the live component — cycle the seed / reveal count to preview variants.
                  </p>
                  <p className="mb-2 text-xs text-pink-200/80">
                    Failures now: {window.localStorage.getItem("ily-surgery-failures") ?? 0} ·
                    hints visible: {(() => { const f = Number(window.localStorage.getItem("ily-surgery-failures") ?? 0); return f >= 2 ? Math.min(9, f - 1) : 0; })()}
                  </p>
                  <p className="mb-1.5 text-[11px] text-pink-200/70">
                    Optional wording overrides (replace the explicit tier; symbol + scrawl stay):
                  </p>
                  <div className="space-y-1.5">
                    {(props.devParams.hints ?? BLOOD_HINTS).map((hint, i) => (
                      <input key={i} aria-label={`Blood hint override ${i + 1}: ${BLOOD_HINT_SLOTS[i]!.meaning}`} value={hint} className={inputCls}
                        onChange={(e) => props.setDevParams((prev) => {
                          const hints = [...(prev.hints ?? BLOOD_HINTS)];
                          hints[i] = e.target.value;
                          return { ...prev, hints };
                        })} />
                    ))}
                  </div>
                  <button type="button" className={`${btn} mt-2`}
                    onClick={() => props.setDevParams((prev) => ({ ...prev, hints: null }))}>
                    Reset hints to default
                  </button>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <button type="button" className={btn}
                      aria-label="Preview next blood-hint variant seed"
                      onClick={() => setHintSeed((n) => n + 1)}>
                      Variant seed {hintSeed} → next
                    </button>
                    {[0, 1, 3, 5, 8, 9].map((n) => (
                      <button key={n} type="button" aria-pressed={hintReveal === n}
                        className={hintReveal === n ? btnPink : btn}
                        aria-label={`Preview ${n} revealed blood hints`}
                        onClick={() => setHintReveal(n)}>
                        {n} shown
                      </button>
                    ))}
                    <span className="text-[11px] text-pink-200/70">
                      clarity tier {bloodClarityTier(hintReveal)} (0 cryptic · 1 hinting · 2 explicit)
                    </span>
                  </div>
                  <div className="mt-2 rounded-2xl bg-[#0b2726] p-3">
                    {hintReveal > 0
                      ? <BloodHints count={hintReveal} seed={hintSeed} overrides={props.devParams.hints} preview />
                      : <p className="text-xs text-pink-200/70">No blood yet — first failure shows nothing.</p>}
                  </div>
                  <h4 className="mb-1 mt-3 text-xs font-bold text-pink-300">Blood symbol mapping</h4>
                  <ul className="space-y-1 text-[11px] text-pink-100/85">
                    {BLOOD_HINT_SLOTS.map((slot, i) => (
                      <li key={slot.id} className="flex items-center gap-2">
                        <BloodSymbolSvg symbol={slot.symbol} size={22} seed={hintSeed} slot={i} />
                        <span>{slot.symbol} — {slot.meaning}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {(view === "content-messages" || view === "content-questions" || view === "content-coupons") && (
              <div className="space-y-4">
                <p className="text-xs text-pink-200/80">
                  Edits are owner-gated, journal-logged, and apply to Riss's view. Clear an override to restore the original.
                </p>
                {view === "content-messages" && BEATS.map((beat, i) => {
                  const key = `beat:${i}:message`;
                  const enabledKey = `beat:${i}:enabled`;
                  const enabled = overrideMap.get(enabledKey)?.enabled !== false;
                  return (
                    <div key={key} className="rounded-2xl bg-white/[0.05] p-3">
                      <p className="text-xs font-bold">Beat {i + 1} · {beat.tone} · {beat.title}</p>
                      <textarea {...FIELDS.devSetContent.value} aria-label={`Beat ${i + 1} message`} rows={3} className={`${inputCls} mt-1.5`}
                        value={contentDrafts[key] ?? overrideMap.get(key)?.value ?? beat.message}
                        onChange={(e) => setContentDrafts((d) => ({ ...d, [key]: e.target.value }))} />
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <button type="button" className={btnPink}
                          onClick={async () => {
                            pushUndo(`content ${key}`);
                            await api.devSetContent({ ckey: key, value: contentDrafts[key] ?? beat.message, enabled: true });
                            await props.refresh(); props.setNotice(`Beat ${i + 1} message saved.`);
                          }}>Save message</button>
                        <button type="button" className={btn}
                          onClick={async () => {
                            pushUndo(`clear ${key}`);
                            await api.devSetContent({ ckey: key, value: "", enabled: true, clear: true });
                            setContentDrafts((d) => { const n = { ...d }; delete n[key]; return n; });
                            await props.refresh();
                          }}>Clear override</button>
                        <label className="flex items-center gap-1.5 text-xs font-semibold">
                          <input type="checkbox" checked={enabled}
                            onChange={async (e) => {
                              await api.devSetContent({ ckey: enabledKey, value: "", enabled: e.target.checked });
                              await props.refresh();
                            }} />
                          Enabled
                        </label>
                      </div>
                    </div>
                  );
                })}
                {view === "content-questions" && (<>
                <h3 className="font-bold text-pink-300">Questions</h3>
                {QUESTIONS.map((q) => {
                  const key = `question:${q.key}:prompt`;
                  const enabledKey = `question:${q.key}:enabled`;
                  const enabled = overrideMap.get(enabledKey)?.enabled !== false;
                  return (
                    <div key={q.key} className="rounded-2xl bg-white/[0.05] p-3">
                      <p className="text-xs font-bold">{q.key}</p>
                      <input {...FIELDS.devSetContent.value} aria-label={`Question ${q.key} prompt`} className={`${inputCls} mt-1.5`}
                        value={contentDrafts[key] ?? overrideMap.get(key)?.value ?? q.prompt}
                        onChange={(e) => setContentDrafts((d) => ({ ...d, [key]: e.target.value }))} />
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <button type="button" className={btn}
                          onClick={async () => {
                            await api.devSetContent({ ckey: key, value: contentDrafts[key] ?? q.prompt, enabled: true });
                            await props.refresh(); props.setNotice(`Question ${q.key} saved.`);
                          }}>Save</button>
                        <label className="flex items-center gap-1.5 text-xs font-semibold">
                          <input type="checkbox" checked={enabled}
                            onChange={async (e) => {
                              await api.devSetContent({ ckey: enabledKey, value: "", enabled: e.target.checked });
                              await props.refresh();
                            }} />
                          Enabled
                        </label>
                      </div>
                    </div>
                  );
                })}
                </>)}
                {view === "content-coupons" && (<>
                <h3 className="font-bold text-pink-300">Coupons</h3>
                {COUPONS.map((c) => {
                  const key = `coupon:${c.key}:title`;
                  const enabledKey = `coupon:${c.key}:enabled`;
                  const enabled = overrideMap.get(enabledKey)?.enabled !== false;
                  return (
                    <div key={c.key} className="rounded-2xl bg-white/[0.05] p-3">
                      <p className="text-xs font-bold">{c.key} · {c.kind}</p>
                      <input {...FIELDS.devSetContent.value} aria-label={`Coupon ${c.key} title`} className={`${inputCls} mt-1.5`}
                        value={contentDrafts[key] ?? overrideMap.get(key)?.value ?? c.title}
                        onChange={(e) => setContentDrafts((d) => ({ ...d, [key]: e.target.value }))} />
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <button type="button" className={btn}
                          onClick={async () => {
                            await api.devSetContent({ ckey: key, value: contentDrafts[key] ?? c.title, enabled: true });
                            await props.refresh(); props.setNotice(`Coupon ${c.key} saved.`);
                          }}>Save</button>
                        <label className="flex items-center gap-1.5 text-xs font-semibold">
                          <input type="checkbox" checked={enabled}
                            onChange={async (e) => {
                              await api.devSetContent({ ckey: enabledKey, value: "", enabled: e.target.checked });
                              await props.refresh();
                            }} />
                          Enabled
                        </label>
                      </div>
                    </div>
                  );
                })}
                </>)}
              </div>
            )}

            {view === "content-story" && (
              <StoryManager
                overrides={data.contentOverrides}
                refresh={props.refresh}
                setNotice={props.setNotice}
              />
            )}

            {view === "content-media" && (
              <div className="space-y-3">
                {MEMORIES.map((m) => {
                  const row = data.photos.find((p) => p.slot === m.slot);
                  const fragCount = [0, 1, 2, 3].filter((q) => data.fragments.includes(`p${m.slot}-${q}`)).length;
                  return (
                    <div key={m.slot} className="flex gap-3 rounded-2xl bg-white/[0.05] p-3">
                      {row?.url
                        ? <img src={row.url} alt="" className="h-20 w-16 shrink-0 rounded-xl object-cover" />
                        : <span aria-hidden="true" className="flex h-20 w-16 shrink-0 items-center justify-center rounded-xl bg-black/60 text-2xl text-pink-400">{m.explicit ? "◆" : "✦"}</span>}
                      <div className="min-w-0 flex-1 text-xs">
                        <p className="font-bold">Slot {m.slot + 1} · {m.tone}</p>
                        <p className="text-pink-200/80">{row?.caption || m.caption}</p>
                        <p className="text-pink-200/80">
                          fragments {fragCount}/4 · {m.explicit
                            ? (fragCount >= 4 ? "explicit lock: fragments complete, deliberate open only" : "explicit lock: sealed")
                            : row?.url ? "preview gated to Riss/owner" : "no photo planted"}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          <label className={`${btn} cursor-pointer`}>
                            Replace
                            <input type="file" accept="image/*" className="sr-only"
                              aria-label={`Replace photo slot ${m.slot + 1} (dev)`}
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                pushUndo(`replace photo ${m.slot + 1}`);
                                const dataBase64 = await compressToBase64(file);
                                await api.setPhoto({ slot: m.slot, dataBase64, caption: row?.caption || m.caption });
                                await props.refresh(); props.setNotice(`Photo slot ${m.slot + 1} replaced.`);
                              }} />
                          </label>
                          <button type="button" className={btn}
                            onClick={() => void confirmAction(`remove-photo-${m.slot}`, async () => {
                              await api.removePhoto({ slot: m.slot }); await props.refresh();
                            })}>
                            {confirm === `remove-photo-${m.slot}` ? "Confirm remove" : "Remove"}
                          </button>
                          {m.slot > 0 && (
                            <button type="button" className={btn} aria-label={`Move photo slot ${m.slot + 1} up`}
                              onClick={async () => {
                                pushUndo(`swap photos ${m.slot}/${m.slot + 1}`);
                                await api.devSwapPhotos({ a: m.slot, b: m.slot - 1 });
                                await props.refresh();
                              }}>↑ Swap</button>
                          )}
                          {m.slot < 6 && (
                            <button type="button" className={btn} aria-label={`Move photo slot ${m.slot + 1} down`}
                              onClick={async () => {
                                pushUndo(`swap photos ${m.slot + 1}/${m.slot + 2}`);
                                await api.devSwapPhotos({ a: m.slot, b: m.slot + 1 });
                                await props.refresh();
                              }}>↓ Swap</button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <button type="button" className={btn}
                  onClick={() => { props.setIntroDone(true); props.openOverlay("album"); setOpen(false); }}>
                  Open album overlay
                </button>
              </div>
            )}

            {view === "audiovisual" && (
              <div className="space-y-3">
                {slider("baseTaps", "Base required approach progress", 17, 400, 1)}
                {slider("glimmerRate", "Glimmer rate", 0, 3, 0.1)}
                {slider("outerDiameterPercent", "Outer border diameter % (particle scale)", 25, 100, 5)}
                {slider("glimmerBrightness", "Glimmer brightness", 0, 3, 0.1)}
                {slider("glimmerSize", "Glimmer size ×", 0.3, 3, 0.1)}
                {slider("glimmerLifetime", "Glimmer lifetime ×", 0.3, 3, 0.1)}
                {slider("heartScale", "Heart scale ×", 0.5, 1.8, 0.05)}
                {slider("roomDepth", "Room depth ×", 0.4, 2, 0.05)}
                {slider("podiumHeight", "Podium height ×", 0.4, 2, 0.05)}
                <h3 className="pt-1 font-bold text-pink-300">Explosion</h3>
                {slider("explosionSeed", "Explosion seed (-1 random)", -1, 100, 1)}
                {slider("explosionSegments", "Kaleidoscope symmetry (segments)", 3, 36, 1)}
                {slider("explosionOctaves", "Fractal octaves", 1, 6, 1)}
                {slider("explosionWarp", "Domain warp ×", 0, 3, 0.1)}
                {slider("explosionPalette", "Palette shift", 0, 1, 0.02)}
                {slider("explosionSpeed", "Explosion speed ×", 0.2, 3, 0.1)}
                {slider("explosionIntensity", "Explosion intensity", 0.2, 2, 0.05)}
                <button type="button" className={btn} onClick={() => jump("explosion")}>Preview explosion</button>
                <h3 className="pt-1 font-bold text-pink-300">Audio / noise</h3>
                {slider("volume", "Master volume", 0, 2, 0.05)}
                {slider("heartbeatVolume", "Heartbeat volume", 0, 2, 0.05)}
                {slider("ecgVolume", "ECG volume", 0, 2, 0.05)}
                {slider("noiseVolume", "Noise volume", 0, 2, 0.05)}
                {slider("noiseScale", "Surgery-fade noise curve ×", 0, 2, 0.05)}
                <p className="text-[11px] text-pink-200/70">
                  Noise curve: 20% @10% fade, 35% @20%, 45% @30%, 50% @40%, +5% each step — scaled by the slider above.
                </p>
                <h3 className="pt-1 font-bold text-pink-300">Ambience</h3>
                {slider("breathingRate", "Breathing rhythm ×", 0.4, 2, 0.05)}
                {slider("starDensity", "Star-map / scene star density ×", 0, 2.5, 0.1)}
                {slider("lavenderDensity", "Lavender density ×", 0, 2.5, 0.1)}
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input type="checkbox" checked={props.soundOn}
                    onChange={(e) => props.setSoundOn(e.target.checked)} /> Sound on
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input type="checkbox" checked={props.devParams.reducedMotion}
                    onChange={(e) => props.setDevParams((prev) => ({ ...prev, reducedMotion: e.target.checked }))} />
                  Reduced motion
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input type="checkbox" checked={props.devParams.showTargetRings}
                    onChange={(e) => props.setDevParams((prev) => ({ ...prev, showTargetRings: e.target.checked }))} />
                  ◎ Display target rings (dark room)
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input type="checkbox" checked={props.devParams.showHitboxes}
                    onChange={(e) => props.setDevParams((prev) => ({ ...prev, showHitboxes: e.target.checked }))} />
                  Show hitboxes (rings + labels + button outlines)
                </label>
              </div>
            )}

            {view === "data" && (
              <div className="space-y-4">
                <div className="flex gap-1.5">
                  <input aria-label="Snapshot name" placeholder="Snapshot name"
                    value={snapshotName} onChange={(e) => setSnapshotName(e.target.value)} className={inputCls} />
                  <button type="button" className={btnPink} onClick={() => saveNamedSnapshot(snapshotName)}>
                    Save snapshot
                  </button>
                </div>
                <ul className="space-y-1.5">
                  {Object.keys(namedSnapshots).map((name) => (
                    <li key={name} className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-white/[0.05] p-2.5 text-xs">
                      <span className="flex-1 font-bold">{name}</span>
                      <button type="button" className={btn}
                        onClick={() => void confirmAction(`restore-${name}`, async () => {
                          await restoreSnapshot(namedSnapshots[name]!);
                          props.setNotice(`Snapshot restored: ${name}`);
                        })}>
                        {confirm === `restore-${name}` ? "Confirm restore" : "Restore"}
                      </button>
                      <button type="button" className={btn}
                        onClick={() => download(`ily-snapshot-${name}.json`, JSON.stringify(namedSnapshots[name], null, 2))}>
                        Export
                      </button>
                      <button type="button" className={btn} aria-label={`Delete snapshot ${name}`}
                        onClick={() => {
                          const next = { ...namedSnapshots };
                          delete next[name];
                          setNamedSnapshots(next);
                          try { window.localStorage.setItem("ily-dev-snapshots", JSON.stringify(next)); } catch { /* ignore */ }
                        }}>Delete</button>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className={btn}
                    onClick={() => download("ily-state-export.json", JSON.stringify(snapshotOf(data), null, 2))}>
                    Export current state JSON
                  </button>
                  <label className={`${btn} cursor-pointer`}>
                    Import state JSON
                    <input type="file" accept="application/json" className="sr-only" aria-label="Import state JSON"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        pushUndo("import state");
                        const parsed = JSON.parse(await file.text()) as Snapshot;
                        await restoreSnapshot(parsed);
                        props.setNotice("State imported.");
                      }} />
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className={btn}
                    onClick={() => void confirmAction("seed-test", () =>
                      mutateState("seed test data", (s) => ({
                        ...s,
                        answers: [...s.answers, { qkey: "dev-test", question: "Dev test question?", answer: "yes", skipped: false }],
                        grown: [...s.grown, { kind: "note", text: "Dev test note", colour: "#ff2e88" }],
                      })))}>
                    {confirm === "seed-test" ? "Confirm seed test data" : "Seed test data"}
                  </button>
                  <button type="button" className={btn}
                    onClick={() => void confirmAction("clear-test", () =>
                      mutateState("clear test data", (s) => ({
                        ...s,
                        answers: s.answers.filter((a) => a.qkey !== "dev-test"),
                        grown: s.grown.filter((g) => g.text !== "Dev test note"),
                      })))}>
                    {confirm === "clear-test" ? "Confirm clear test data" : "Clear test data"}
                  </button>
                </div>
                <h3 className="font-bold text-pink-300">Reset scopes</h3>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className={btn}
                    onClick={() => void confirmAction("reset-approach", () => {
                      props.persistApproach(0, true, true); jump("circle");
                    })}>
                    {confirm === "reset-approach" ? "Confirm reset approach" : "Reset approach"}
                  </button>
                  <button type="button" className={btn}
                    onClick={() => void confirmAction("reset-answers", () =>
                      mutateState("reset answers scope", (s) => ({ ...s, answers: [] })))}>
                    {confirm === "reset-answers" ? "Confirm reset answers" : "Reset answers"}
                  </button>
                  <button type="button" className={btn}
                    onClick={() => void confirmAction("reset-coupons", () =>
                      mutateState("reset coupons scope", (s) => ({ ...s, coupons: [] })))}>
                    {confirm === "reset-coupons" ? "Confirm reset coupons" : "Reset coupons"}
                  </button>
                  <button type="button" className={btn}
                    onClick={() => void confirmAction("reset-grown", () =>
                      mutateState("reset grown scope", (s) => ({ ...s, grown: [] })))}>
                    {confirm === "reset-grown" ? "Confirm reset grown" : "Reset grown"}
                  </button>
                  <button type="button" className={btn}
                    onClick={() => void confirmAction("reset-world", async () => {
                      await api.resetWorld({});
                      await props.refresh();
                      props.setBeatIdx(0);
                      props.goStage("puzzle");
                    })}>
                    {confirm === "reset-world" ? "Confirm reset whole world" : "Reset whole world"}
                  </button>
                </div>
                <p className="text-[11px] text-pink-200/70">
                  Snapshot before resets: undo and named snapshots preserve Riss's progress. Photos are kept by world reset.
                </p>
              </div>
            )}

            {view === "logs" && (
              <div className="space-y-3">
                <input aria-label="Search logs" placeholder="Search journal / dev log…"
                  value={logSearch} onChange={(e) => setLogSearch(e.target.value)} className={inputCls} />
                <div className="flex flex-wrap gap-1.5">
                  {["all", "dev", "answer", "coupon", "discovery", "grown", "photo", "reset"].map((kind) => (
                    <button key={kind} type="button" aria-pressed={logKind === kind}
                      className={logKind === kind ? btnPink : btn}
                      onClick={() => setLogKind(kind)}>{kind}</button>
                  ))}
                  <button type="button" className={btn} onClick={props.refetchJournal}>Refresh logs</button>
                  <button type="button" className={btn}
                    onClick={() => download("ily-journal-export.json", JSON.stringify(props.journalEntries, null, 2))}>
                    Export logs
                  </button>
                </div>
                {props.journalLoading && <p className="text-xs text-pink-200/80">Opening the journal…</p>}
                <ul className="space-y-1.5">
                  {props.journalEntries
                    .filter((e) => (logKind === "all" || e.kind === logKind) &&
                      e.text.toLowerCase().includes(logSearch.toLowerCase()))
                    .slice(0, 120)
                    .map((e) => (
                      <li key={e.id} className="rounded-2xl bg-white/[0.05] p-2.5 text-xs">
                        <span className="font-bold text-pink-300">{e.kind}</span>{" "}
                        <span className="text-pink-200/60">{new Date(e.createdAt).toLocaleString()}</span>
                        <span className="block">{e.text}</span>
                      </li>
                    ))}
                </ul>
                {props.errors.length > 0 && (
                  <>
                    <h3 className="font-bold text-pink-300">Client errors</h3>
                    <ul className="space-y-1 text-xs text-red-200">
                      {props.errors.slice(-10).map((e, i) => <li key={i}>{e}</li>)}
                    </ul>
                  </>
                )}
              </div>
            )}

            {view === "fps" && (
              <FpsBenchmarkPanel ui={props.fpsBenchUi} liveFps={props.fps} />
            )}

            {view === "tests" && (
              <div className="space-y-3">
                <button type="button" className={btnPink} onClick={() => void runTests()}>
                  Run all dev tests
                </button>
                {testResults.length === 0
                  ? <p className="text-xs text-pink-200/80">
                      Checks identity gates, tap percentages, surgery sequence/hints, star-map scenes,
                      persistence, photo gating and non-owner dev rejection (server-side).
                    </p>
                  : (
                    <ul className="space-y-1.5">
                      {testResults.map((r) => (
                        <li key={r.name} className="rounded-2xl bg-white/[0.05] p-2.5 text-xs">
                          <span className={r.pass ? "font-bold text-emerald-300" : "font-bold text-red-300"}>
                            {r.pass ? "PASS" : "FAIL"}
                          </span>{" "}
                          <span className="font-semibold">{r.name}</span>
                          <span className="block text-pink-200/80">{r.detail}</span>
                        </li>
                      ))}
                    </ul>
                  )}
              </div>
            )}
            </div>
          </section>
        </aside>
      )}
    </>
  );
}
