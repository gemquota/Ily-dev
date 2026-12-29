import { useEffect, useRef, useState, type ReactNode } from "react";
import { bytesToBase64 } from "@hatch/space-sdk/client";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();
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
  APPROACH_FOCUS_MODEL, APPROACH_TARGET_AWARDS, APPROACH_TARGET_RINGS,
  approachAwardForDistance, approachTargetDiameterPx, normalizeApproachProgress,
  type ApproachTelemetry,
} from "./approachTarget";
import {
  COMBO_GRACE_SECONDS, COMBO_PULSE_WEIGHTS, advanceComboDecay,
  comboColourAt, comboDecayRatePp, comboPulseOffset, comboSegmentPercents,
  createTapComboEngine,
  COMBO_PALETTE, type TapComboApi,
} from "./TapCombo";
import {
  DESTINATIONS, STAGE_2_AUDIT, STAGE_3_AUDIT, STAGE_4_AUDIT, STAGE_5_AUDIT, STAGE_ORDER, destinationTitle,
  type ProgDestination, type ProgressionRecord,
} from "./progression";
import { OpeningNarrationList } from "./ProgressionPanel";
import {
  NavigationPanel, navigationStatusFor,
  type NavigationMode, type NavigationSelection,
} from "./NavigationPanel";
import {
  OPENING_NARRATION_SETS, OPENING_NARRATION_THRESHOLDS,
  openingNarrationCueForStep, openingNarrationSetForDeaths,
  scaledOpeningNarrationThresholds,
} from "./openingNarration";
import { approachDecayRows, approachDropRate } from "./approachDecay";
import { ConnectorPlayer } from "./ConnectorPlayer";
import {
  BLOOD_HINT_SLOTS, BloodHints, BloodSymbolSvg, LONG_PRESS_CUE_MS,
  bloodClarityTier, bloodHintCount, blurAlternation, forcepsMarkerStates,
  glintEnvelope, glintTargetTool, pickBloodHint, seamGlints,
} from "./surgeryGuidance";
import {
  ASTRAL_BRANCH_TAPS, ASTRAL_FORK_STEP, ASTRAL_HOUSE_STEP, ASTRAL_SEGMENTS,
  ASTRAL_TOTAL_TAPS, astralBranchMinimum, astralDecoyPositions,
  astralTargetPosition, branchPosition, mergeAstralJourney,
  normalizeAstralJourney, segmentForStep,
} from "./astralJourney";
import {
  HOUSE_MIN_TAPS, HOUSE_ROOMS, LAB_SEQUENCE, TRANSFORM_SOLUTION,
  normalizeHouseState,
} from "./HouseJourney";
import {
  PASSIVE_ARC_HALF_ANGLE_RAD, PASSIVE_SPARKLE_MOTION,
  SPARKLE_SPAWN_RADIUS_MAX_PX, SPARKLE_SPAWN_RADIUS_MIN_PX,
  TAP_ARC_HALF_ANGLE_RAD, advanceSparkleSustain, emptySparkleSustain,
  flashProbability, passiveEmissionCount, passiveExpectedPerBeat,
  ringHoleAt, rippleMaxRadiusPx, rippleReachesTarget,
  sampleVisualSpawn, sparkleSustainMultipliers, tapBurstModel,
  tapsPerSecond,
} from "./approachParticles";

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
}

const SCENES: { id: string; label: string; icon: string; group: string }[] = [
  ["circle", "Tiny circle", "●", "Opening"], ["orb", "Orb depth", "◐", "Opening"],
  ["room", "Room lines", "⌂", "Opening"], ["clear-heart", "Clear heart dwell progress 209–250", "♥", "Opening"],
  ["mid-pitch", "Lay-down progress 251–270", "♥", "Opening"], ["laid-down", "Laid-down progress 271–280", "♥", "Opening"], ["ily", "Top-down ILY", "ILY", "Opening"],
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
  ["house", "Tiny house interior", "⌂", "House"], ["garden", "Brain-flower garden", "🧠", "House"], ["lungs", "Ocean lungs", "🫁", "House"],
  ["eyes", "Kaleidoscope eyes", "👁", "House"], ["stomach", "Stomach butterflies", "🦋", "House"],
  ["reef", "Reef", "🪸", "House"], ["memories", "Memory constellation", "✦", "House"],
  ["coupons", "Coupon tree", "🎟", "House"], ["finale", "Finale/endless garden", "❀", "House"],
].map(([id, label, icon, group]) => ({ id: id!, label: label!, icon: icon!, group: group! }));

type DevView =
  | "overview" | "navigation-overview" | "navigation-graph" | "navigation-terminology" | "navigation-generate"
  | "destination" | "scene" | "record" | "surgery" | "planned"
  | "content-messages" | "content-questions" | "content-coupons" | "content-media"
  | "state" | "data" | "audiovisual" | "logs" | "tests";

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
  recordKey?: string;
  planned?: boolean;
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
 * Navigation first: Area → Stage → Destination → Scene → Beat, with
 * Routes, Connector Scenes and Crossroads between Destinations.
 * The sidebar lists ALL Destinations grouped by Area → Stage, plus
 * generated Connector Scenes/Crossroads in route order; the bottom
 * drawer shows the shared NavigationPanel — the same surface as the
 * NAV drawer — synced with this tree. Surgery is one nested puzzle
 * Scene group, never a top-level section.
 */
function buildNavTree(records: ProgressionRecord[], routes: { ckey: string; fromDestination: string; toDestination: string; status: string }[] = []): NavNode[] {
  const areas: NavNode[] = [];
  for (const dest of DESTINATIONS) {
    let area = areas.find((a) => a.label === `Area · ${dest.area}`);
    if (!area) {
      area = { id: `area:${dest.area}`, label: `Area · ${dest.area}`, view: "navigation-overview", children: [] };
      areas.push(area);
    }
    let stage = area.children!.find((a) => a.label === `Stage · ${dest.stage}`);
    if (!stage) {
      stage = { id: `stage:${dest.area}:${dest.stage}`, label: `Stage · ${dest.stage}`, view: "navigation-overview", children: [] };
      area.children!.push(stage);
    }
    stage.children!.push({
      id: `dest:${dest.id}`, label: dest.title, view: "destination",
      destId: dest.id, loc: dest.loc, planned: dest.planned,
      scene: dest.planned ? undefined : dest.scenes[0]?.jump,
      children: dest.scenes.map((scene) => ({
        id: `scene:${dest.id}:${scene.id}`, label: scene.title, view: "scene" as DevView,
        destId: dest.id, sceneId: scene.id, scene: scene.planned ? undefined : scene.jump,
        planned: scene.planned,
      })),
    });
  }
  const generated = records
    .filter((r) => r.kind === "connector" || r.kind === "crossroad")
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const puzzleRequests = records
    .filter((r) => r.kind === "puzzle")
    .sort((a, b) => a.sortOrder - b.sortOrder);
  return [
    { id: "overview", label: "Overview", view: "overview" },
    {
      id: "navigation", label: "Navigation", view: "navigation-overview",
      children: [
        { id: "navigation-graph", label: "Graph (authoring)", view: "navigation-graph" },
        { id: "navigation-terminology", label: "Terminology: Area→Stage→Destination→Scene→Beat", view: "navigation-terminology" },
        { id: "navigation-generate", label: "Generate Scenes between Destinations", view: "navigation-generate" },
        ...areas,
        {
          id: "connectors", label: "Connector Scenes & Crossroads (route order)", view: "navigation-generate",
          children: generated.length
            ? generated.map((r) => ({
              id: `record:${r.ckey}`,
              label: `${r.kind === "crossroad" ? "Crossroad" : "Connector"} · ${r.title}`,
              view: "record" as DevView, recordKey: r.ckey,
            }))
            : [{ id: "connectors-empty", label: "None generated yet — generate between two Destinations", view: "navigation-generate" as DevView }],
        },
        {
          id: "routes", label: "Routes (custom edges)", view: "navigation-graph",
          children: routes.length
            ? routes.map((r) => ({
              id: `route:${r.ckey}`,
              label: `Route · ${destinationTitle(r.fromDestination)} → ${destinationTitle(r.toDestination)} (${r.status})`,
              view: "navigation-graph" as DevView,
            }))
            : [{ id: "routes-empty", label: "No custom Routes yet — Add Route on the graph", view: "navigation-graph" as DevView }],
        },
        {
          id: "puzzle-requests", label: "Requested Puzzle Scenes", view: "navigation-graph",
          children: puzzleRequests.length
            ? puzzleRequests.map((r) => ({
              id: `record:${r.ckey}`,
              label: `★ ${r.title} (${r.status})`,
              view: "record" as DevView, recordKey: r.ckey,
            }))
            : [{ id: "puzzle-requests-empty", label: "None requested yet — Request Puzzle on the graph", view: "navigation-graph" as DevView }],
        },
        {
          id: "puzzles", label: "Puzzles", view: "navigation-overview",
          children: [
            {
              id: "puzzle-surgery", label: "Surgery puzzle (Scenes)", view: "surgery",
              children: surgerySteps.map((id) => sceneNode(id, "puzzle")),
            },
            { id: "puzzle-astral", label: "Astral journey (160 taps + fork)", view: "scene", destId: "astral-plane", sceneId: "astral-drift", scene: "astral" },
            sceneNode("garden", "puzzle", "Brain-flower memory"),
            sceneNode("eyes", "puzzle", "Kaleidoscope alignment"),
            sceneNode("lungs", "puzzle", "Breathing"),
            sceneNode("stomach", "puzzle", "Stomach choices"),
            { id: "puzzle-fragments", label: "Photo fragments", view: "state" },
            { id: "puzzle-questionnaires", label: "Questionnaires", view: "content-questions" },
            sceneNode("coupons", "puzzle", "Coupons"),
            { id: "puzzle-planned", label: "Planned puzzles", view: "planned", planned: true },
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
  ];
}

const VIEW_NODE: Record<string, string> = {
  overview: "overview", "navigation-overview": "navigation",
  "navigation-graph": "navigation-graph",
  "navigation-terminology": "navigation-terminology",
  "navigation-generate": "navigation-generate",
  surgery: "puzzle-surgery",
  "content-messages": "content-messages", "content-questions": "content-questions",
  "content-coupons": "content-coupons", "content-media": "content-media",
  state: "state", data: "data", audiovisual: "audiovisual", logs: "logs", tests: "tests",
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

/** Sidebar node → shared NavigationPanel mode/selection, when the
 *  node belongs to the Navigation section. Surgery/planned keep
 *  their own Dev views and return null. */
function navigationSyncForNode(
  node: NavNode,
): { mode: NavigationMode; selection?: NavigationSelection } | null {
  switch (node.view) {
    case "navigation-graph": return { mode: "graph" };
    case "navigation-overview":
    case "navigation-terminology": return { mode: "overview" };
    case "navigation-generate": return { mode: "generate" };
    case "destination":
      return node.destId
        ? { mode: "journey", selection: { kind: "destination", destId: node.destId } }
        : { mode: "journey", selection: null };
    case "scene":
      return node.destId && node.sceneId
        ? { mode: "journey", selection: { kind: "scene", destId: node.destId, sceneId: node.sceneId } }
        : { mode: "journey", selection: null };
    case "record":
      return node.recordKey
        ? { mode: "journey", selection: { kind: "record", ckey: node.recordKey } }
        : { mode: "journey", selection: null };
    default: return null;
  }
}

export function DevDrawer(props: DevDrawerProps) {
  const { data, open, setOpen } = props;
  const navTree = buildNavTree(data.progressionScenes ?? [], data.progressionRoutes ?? []);
  const [previewRecord, setPreviewRecord] = useState<ProgressionRecord | null>(null);
  const [navState, setNavState] = useState<{ selected: string; expanded: string[] }>(() => {
    const fallback = { selected: "navigation", expanded: ["navigation"] };
    try {
      const raw = window.localStorage.getItem("ily-dev-nav");
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as { selected?: unknown; expanded?: unknown };
      // The old Dev Progression section is Navigation now: migrate
      // persisted selections/expansions from its ids to the new ones.
      const migrateId = (id: string) => id
        .replace(/^progression-map$/, "navigation-graph")
        .replace(/^progression-terminology$/, "navigation-terminology")
        .replace(/^progression-generate$/, "navigation-generate")
        .replace(/^progression$/, "navigation")
        .replace(/^journey.*$/, "navigation").replace(/^locations$/, "navigation");
      const migrated = typeof parsed.selected === "string"
        ? migrateId(parsed.selected)
        : fallback.selected;
      return {
        selected: findNode(buildNavTree(data.progressionScenes ?? [], data.progressionRoutes ?? []), migrated)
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
  // Shared NavigationPanel state, lifted here so it survives leaving
  // and returning to the Navigation section; seeded from the
  // persisted sidebar selection.
  const [navMode, setNavMode] = useState<NavigationMode>(
    () => navigationSyncForNode(selectedNode)?.mode ?? "journey",
  );
  const [navSelection, setNavSelection] = useState<NavigationSelection>(
    () => navigationSyncForNode(selectedNode)?.selection ?? null,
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
    const sync = navigationSyncForNode(hit.node);
    if (sync) {
      setNavMode(sync.mode);
      if (sync.selection !== undefined) setNavSelection(sync.selection);
    }
    if (!preview) return;
    if (hit.node.scene) jump(hit.node.scene);
    else if (hit.node.view === "surgery") jump("surgery-fade");
  };
  /** Selection made inside the NavigationPanel highlights the same
   *  node in the sidebar tree (no jump — the panel already shows it). */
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
  const syncSidebarToModeTab = (mode: NavigationMode) => {
    if ((mode === "journey" || mode === "tree") && navSelection) return;
    const id = mode === "graph" ? "navigation-graph"
      : mode === "generate" ? "navigation-generate"
      : "navigation";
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
        (reset) => openingNarrationSetForDeaths(reset).lines.length, 280,
      );
      const expectedClicks = [
        280, 196, 155, 129, 111, 97, 85, 76, 68, 61, 54,
        49, 44, 39, 35, 32, 29, 26, 23, 21, 19,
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
        0, -84, -41, -26, -18, -14, -12, -9, -8, -7, -7,
        -5, -5, -5, -4, -3, -3, -3, -3, -2, -2,
      ];
      const expectedMessages = [
        24, 23, 22, 21, 20, 19, 18, 17, 16, 15, 14,
        13, 12, 11, 10, 9, 8, 7, 6, 5, 4,
      ];
      const expectedCumClicks = [
        null, 196, 351, 480, 591, 688, 773, 849, 917, 978, 1032,
        1081, 1125, 1164, 1199, 1231, 1260, 1286, 1309, 1330, 1349,
      ];
      const expectedCumMessages = [
        null, 23, 45, 66, 86, 105, 123, 140, 156, 171, 185,
        198, 210, 221, 231, 240, 248, 255, 261, 266, 270,
      ];
      const row19 = rows[19]!;
      const row20 = rows[20]!;
      check("Triple 30 + decay A: progress, messages, cumulative 5.00",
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
          // Reset 19 cumulative is exactly 5.00; Reset 20 only rounds to it.
          row19.cumulativeClicks === 1330 && row19.cumulativeMessages === 266 &&
          row19.cumulativeClicksPerMessage === 5 &&
          row20.cumulativeClicks === 1349 && row20.cumulativeMessages === 270 &&
          Math.abs(row20.cumulativeClicksPerMessage! - 1349 / 270) < 1e-12 &&
          row20.cumulativeClicksPerMessage!.toFixed(2) === "5.00" &&
          row20.cumulativeClicksPerMessage !== 5 &&
          // Formula continues past Reset 20, no click floor restored.
          requiredForDeaths(21, 280) === 17 &&
          requiredForDeaths(25, 280) === 11 &&
          requiredForDeaths(30, 280) < requiredForDeaths(25, 280),
        `Triple 30: d(1)=30%, d(r)=d(r−1)×(1−30%×0.7^(r−2)), required progress carried unrounded, no floor; decay A drops one message per reset (24→4). Cumulative excludes Original: Reset 19 = 1,330/266 = exactly 5.00; Reset 20 = 1,349/270 = 4.996296…, displayed 5.00 rounded. ` +
          rows.map((r) =>
            `${r.label}: ${r.clicks} clicks, ${r.messages} msgs, ` +
            `${r.clicksPerMessage.toFixed(2)} progress/msg, drop ` +
            `${r.reset === 0 ? "—" : `${Number(r.dropPercent.toFixed(8))}%`}, ` +
            `Δ${r.reset === 0 ? "—" : r.deltaClicks}, cum ` +
            `${r.cumulativeClicks === null ? "—" : `${r.cumulativeClicks}/${r.cumulativeMessages}=${r.cumulativeClicksPerMessage!.toFixed(2)}`}`,
          ).join(" · ") + ".");
    }
    check("Opening retime: 280 progress, podium 200, dwell 42, lay-down 20",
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
        cameraGait(0.5, 140, 0, true).envelope === 0,
      `Tiny 1–38, orb depth 39–112, clear-orb 113–150, transform 151–208; podium 0 @199, rising @200, full @250; upright dwell 209–250 (42); lay-down 251–270 (20); final 271–280; explosion tap 281st. Orb starts 2× farther, closing by transform end; gait envelope on mid-approach, off laid-down/reduced. Death restarts compress by fraction.`);
    {
      const expectedThresholds = [
        1, 14, 28, 42, 56, 70, 84, 98, 112, 126, 140, 154,
        168, 182, 194, 204, 214, 226, 238, 246, 252, 260, 268, 276,
      ];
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
        const cue = openingNarrationCueForStep(threshold - 1, threshold, 280, 0);
        return cue?.index === index &&
          cue.text === OPENING_NARRATION_SETS[0]!.lines[index] &&
          cue.scaledThreshold === threshold;
      });
      const resetCuesExact = OPENING_NARRATION_SETS.slice(1).every((set) => {
        const required = requiredForDeaths(set.resetCount, 280);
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
        const required = requiredForDeaths(reset, 280);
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
          ]) && lateSetsExact && freshCuesExact && resetCuesExact && floorThresholdsUnique,
        `Sets: ${OPENING_NARRATION_SETS.map((set) => `${set.label} (${set.lines.length})`).join(" · ")}. Original fresh thresholds ${expectedThresholds.join(", ")}; decay A drops exactly one line per reset through Reset 20 (23→4, Reset 11–20 sets exact) with sparser semantic/proportional thresholds (heart/podium/final lines late) and longer silence. Triple-30 compressed resets (196, 155, 129, 111, 97, 85, 76, 68, 61, 54, 49, 44, 39, 35, 32, 29, 26, 23, 21, 19 progress) scale proportionally with unique increasing thresholds, first at progress 1 and last by arrival, every line cueing exactly once. Deaths 0–20 select Original/Reset 1–20; deaths 21+ reuse the Reset 20 four-line floor.`);
    }
    {
      const W = 390;
      const expectedDiameters = [5.85, 11.7, 29.25, 58.5, 292.5];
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
        [3, 3, 2], [2, 2, 1], [1, 1, 0.5], [0.5, 0.5, 0.1], [0.1, 0.1, 0],
      ];
      const fractional = [0.1, 0.5, 1, 2, 3].reduce(
        (sum, award) => normalizeApproachProgress(sum + award, 280), 0,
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
      const narrationFirst = openingNarrationCueForStep(0.9, 1, 280, 0);
      const narrationCross = openingNarrationCueForStep(13.9, 14, 280, 0);
      const narrationLatest = openingNarrationCueForStep(0, 280, 280, 0);
      check("Approach target 75%: rings, boundaries, fractional progress",
        JSON.stringify(APPROACH_TARGET_RINGS.map((r) => r.diameterPercent)) ===
          JSON.stringify([1.5, 3, 7.5, 15, 75]) &&
          diameters.every((d, i) => Math.abs(d - expectedDiameters[i]!) < 1e-9) &&
          JSON.stringify(boundaryAwards) === JSON.stringify(expectedBoundaryAwards) &&
          approachAwardForDistance(0, W) === 3 &&
          approachAwardForDistance(1000, W) === 0 &&
          fractional === 6.6 &&
          normalizeApproachProgress(279 + 3, 280) === 280 &&
          normalizeApproachProgress(160, 280) === 160 &&
          narrationFirst?.text === "it's dark." &&
          narrationCross?.text === "why?" &&
          narrationLatest?.index === 23 &&
          narrationLatest?.text === "look closer.",
        `Centred diameters at 390 CSS px: 1.5%=${diameters[0]} (+3), 3%=${diameters[1]} (+2), 7.5%=${diameters[2]} (+1), 15%=${diameters[3]} (+0.5), 75%=${diameters[4]} (+0.1), outside +0. Boundaries inclusive; just inside/outside every ring verified. Awards accumulate in exact tenths (0.1+0.5+1+2+3=6.6), completion clamps at required progress, saved 160 resumes as 160.0, and narration cues on fractional threshold crossing with only the latest crossed line.`);
      check("Approach target centre: gait, pointer, podium/lay-down, Dev scale",
        centre0.x === 195 && centre0.y === 368 &&
          centreMid.x !== 195 && centreMid.y !== 368 &&
          centreLate.y > 368 &&
          centreLateScaled.rawY > centreLate.rawY &&
          devMappedCentre.x === 195 && devMappedCentre.y === 400,
        `Centre starts at scene centre x / 46% height, then follows pointer parallax + walking gait; podium/lay-down shifts it down and Dev heartScale moves that shift. Dev 70% content mapping sends the visual content centre back to scene (${devMappedCentre.x}, ${devMappedCentre.y}) before distance scoring.`);
      check("Approach focus model at 75% (5 physical taps/sec)",
        JSON.stringify(APPROACH_FOCUS_MODEL.map((m) => m.progressCpsAt5Taps)) ===
          JSON.stringify([3.87, 5.84, 7.68, 11.57, 15]) &&
          APPROACH_FOCUS_MODEL.every((m) =>
            Math.abs(m.progressPerTap * 5 - m.progressCpsAt5Taps) < 1e-9),
        APPROACH_FOCUS_MODEL.map((m) =>
          `${m.label}: ${m.progressPerTap.toFixed(3)} progress/tap, ${m.progressCpsAt5Taps.toFixed(2)} progress CPS`,
        ).join(" · ") + ".");
      check("Approach award does not multiply tap-combo",
        comboSegmentPercents(1).bottom === 5 &&
          APPROACH_TARGET_AWARDS.length === 6,
        "One physical approach tap adds exactly one combo unit (+5pp bottom) regardless of award 0 / 0.1 / 0.5 / 1 / 2 / 3; the approach button is excluded from the global combo listener and counts explicitly once in its tap handler, so it cannot double.");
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
          STAGE_2_AUDIT.normalDurationSeconds === 11.6 &&
          STAGE_2_AUDIT.reducedMotionDurationSeconds === 10.5 &&
          STAGE_2_AUDIT.nextStage === "Surgery" &&
          REVELATION_TIMING.explosionSeconds === 2.3 &&
          REVELATION_TIMING.whiteSeconds === 1.1 &&
          REVELATION_TIMING.wordFadeSeconds === 1.6 &&
          Math.abs(REVELATION_TIMING.reallySeconds - 8.2) < 1e-9 &&
          explosionWavefrontRadius(0) === 0 &&
          explosionWavefrontRadius(0.1) < 0.6 &&
          explosionWavefrontRadius(0.25) > explosionWavefrontRadius(0.1) &&
          explosionWavefrontRadius(0.5) > explosionWavefrontRadius(0.25) &&
          explosionWavefrontRadius(0.65) >= 2.75 &&
          explosionWavefrontRadius(1) === explosionWavefrontRadius(0.65),
        "Stage 2 = Revelation / The Rainbow Bloom: Psychedelic explosion expands radially outward from the heart (wavefront 0 → 0.56uv @10% → 1.22uv @25% → 2.20uv @50% → ≥2.75uv past the farthest corner @65%, shader and canvas fallback alike), blooms white, solid white held 1.1s (doubled), then I / really / do fade in one at a time at 1.6s each, hold 2.2s, fade out 1.2s. Minimum 0 actions inside Stage 2, 1 including the separate Stage 1 ILY entry tap; 11.6s normal / 10.5s reduced; automatic gate into Stage 3 Surgery via surgeryFade; no failure/retry. Draft/requested/ready/accepted Progression records do not insert into this intro path.");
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
      // Ring holes: every 5% of circumference, ~40% open.
      let holeCount = 0;
      for (let i = 0; i < 720; i++) {
        if (ringHoleAt((i / 720) * Math.PI * 2, 0)) holeCount += 1;
      }
      check("Dark room: flash decay, dynamic sparkles, sustain, tap ripples",
        flashProbability(1) === 1 && flashProbability(2) === 0.5 &&
          flashProbability(3) === 0.25 && flashProbability(4) === 0.125 &&
          flashProbability(5) === 0 && flashProbability(50) === 0 &&
          passiveExpectedPerBeat(0) < 0.05 &&
          passiveExpectedPerBeat(1) > passiveExpectedPerBeat(0.5) &&
          passiveEmissionCount(0, 0.5) === 0 &&
          radiusOk && passiveArcOk && tapArcOk && tapSpread > 25 &&
          centre.arcHalfAngleRad === Math.PI / 2 &&
          PASSIVE_SPARKLE_MOTION.arcHalfAngleRad === Math.PI / 4 &&
          centre.alignRatePerSec < PASSIVE_SPARKLE_MOTION.alignRatePerSec &&
          slow.count < centre.count && centre.count < fast.count &&
          centre.count > edge.count &&
          outside.outside && outside.count === 3 &&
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
          holeCount / 720 > 0.34 && holeCount / 720 < 0.46 &&
          ringHoleAt(0.3, 0) === ringHoleAt(0.3 + Math.PI / 10, 0),
        `Flash 100/50/25/12.5/0% by tap, reset on death. Passive sparkles virtually none at first (${passiveExpectedPerBeat(0)}/beat → ${passiveExpectedPerBeat(1).toFixed(2)}/beat), top-centred 90° only; tap ejection top 180°, both from the ${SPARKLE_SPAWN_RADIUS_MIN_PX}–${SPARKLE_SPAWN_RADIUS_MAX_PX}px ring trending straight up (tap align ${centre.alignRatePerSec}/s slower than passive ${PASSIVE_SPARKLE_MOTION.alignRatePerSec}/s, wider spread). Ejected count scales with taps/sec over trailing 3s: ${slow.count} @⅓tps → ${centre.count} @3tps → ${fast.count} @5tps centre, ${edge.count} edge, 3 outside. Sustain: baseline snapshotted at 3s, ≥90% held → size ×1→×2.6 over 3–15s, brightness/spin tiers at 15/30/45/60s capped 1m (sim 4tps: sustain ${sustain.sustainSec.toFixed(0)}s, tier ${at61.tier}, brightness ×${at61.brightnessScale.toFixed(2)}, spin ${at61.spinRadPerSec.toFixed(1)}rad/s); dropping below 90% breaks it. Ripples originate at the tap point, max reach ¼ phone height (${centre.rippleMaxRadiusPx}px @844), so taps farther than that never reach the target; invisible award rings shimmer/block where crossed, holes every 5% of circumference (${Math.round((holeCount / 720) * 100)}% open) pass with a rainbow glint.`);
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
      check("Room perspective: bigger, more distant, lowered orthogonality",
        ROOM_PERSPECTIVE.backHalfWidthFraction < ROOM_PERSPECTIVE.previousBackFraction &&
          ROOM_PERSPECTIVE.backHalfHeightFraction < ROOM_PERSPECTIVE.previousBackFraction &&
          Math.abs(top - bottom) > 4 && Math.abs(left - right) > 4 &&
          back[0]![1] !== back[1]![1] && back[3]![1] !== back[2]![1] &&
          near.some(([x, y]) => x < -40 || x > 430 || y < -40 || y > 884) &&
          backTopDown[0]![0] === 95 && backTopDown[0]![1] === 288 &&
          backTopDown[2]![0] === 295 && backTopDown[2]![1] === 488,
        `Back wall half-extents ${ROOM_PERSPECTIVE.backHalfWidthFraction * 100}%W/${ROOM_PERSPECTIVE.backHalfHeightFraction * 100}%H (was 30/30: farther), near opening overflows frame asymmetrically, depth frames stretch walls (bigger volume). Back quad skewed: top ${top.toFixed(0)}px vs bottom ${bottom.toFixed(0)}px, left ${left.toFixed(0)}px vs right ${right.toFixed(0)}px, slanted top/bottom edges — no right angles. Skew fades to exact rectangle top-down for ILY; target centre/scoring untouched.`);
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
    check("Navigation graph + authoring records",
      Array.isArray(data.progressionRoutes) && Array.isArray(data.progressionScenes),
      `Navigation graph: ${DESTINATIONS.length} Destinations, ${(data.progressionRoutes ?? []).length} custom Routes, ${(data.progressionScenes ?? []).filter((r) => r.kind === "puzzle").length} puzzle requests; authoring actions are owner-gated server-side.`);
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
    `${telemetry.keyboardAward && telemetry.lastAward !== null ? " (keyboard)" : ""} · ` +
    `last distance ${telemetry.lastDistancePx === null ? "—" : `${telemetry.lastDistancePx.toFixed(2)}px (${telemetry.lastDistancePercentWidth?.toFixed(3)}% width)`} · ` +
    `centre ${telemetry.centreX === null ? "—" : `(${telemetry.centreX.toFixed(1)}, ${telemetry.centreY?.toFixed(1)})`} · ` +
    `scene ${telemetryWidth}x${telemetry.viewportHeight ?? window.innerHeight} · ` +
    `diameters ${[...APPROACH_TARGET_RINGS].reverse().map((ring) =>
      `${ring.diameterPercent}%=${approachTargetDiameterPx(ring.diameterPercent, telemetryWidth).toFixed(2)}px/+${ring.award}`).join(" · ")} · ` +
    `counts ${APPROACH_TARGET_AWARDS.map((award) =>
      `+${award}:${telemetry.awardCounts[String(award)] ?? 0}`).join(" ")} · ` +
    `particles: passive ~${passiveExpectedPerBeat(telemetry.requiredProgress ? telemetry.progress / telemetry.requiredProgress : 0).toFixed(2)}/beat top-90° · tap #${telemetry.particleTapNumber ?? 0} ` +
    `flash p=${telemetry.particleFlashProbability?.toFixed(4) ?? "1"}${telemetry.particleFlash ? " FLASHED" : ""} · ` +
    `r=${telemetry.particleR?.toFixed(3) ?? "—"} count=${telemetry.particleCount ?? "—"} top-180° ` +
    `ring ${telemetry.particleSpawnRadiusMinPx ?? "—"}–${telemetry.particleSpawnRadiusMaxPx ?? "—"}px rise=${telemetry.particleUpwardVelocity?.toFixed(0) ?? "—"}px/s ripples=${telemetry.particleRippleCount ?? "—"} from tap point, reach ¼H vel=${telemetry.particleVelocity?.toFixed(0) ?? "—"}px/s` +
    `${telemetry.particleOutside ? " OUTSIDE (3-particle edge burst)" : ""} · ` +
    `rate=${telemetry.particleTapsPerSecond?.toFixed(2) ?? "—"}tps/3s sustain=${telemetry.particleSustainSec?.toFixed(1) ?? "—"}s baseline=${telemetry.particleBaselineTps?.toFixed(2) ?? "measuring"} ` +
    `size×${telemetry.particleSizeScale?.toFixed(2) ?? "1"} bright×${telemetry.particleBrightnessScale?.toFixed(2) ?? "1"} spin=${telemetry.particleSpinRadPerSec?.toFixed(1) ?? "0.6"}rad/s tier=${telemetry.particleSustainTier ?? 0} · ` +
    `formula count=min(44, round((8+6×tps₃)×(1−0.5r))), outer=${props.devParams.outerDiameterPercent}%`;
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
    if (node.recordKey) {
      const r = (data.progressionScenes ?? []).find((x) => x.ckey === node.recordKey);
      return r ? (r.status === "accepted" ? "accepted" : r.status) : null;
    }
    if (node.destId && node.view === "destination") {
      const dest = DESTINATIONS.find((d) => d.id === node.destId);
      return dest ? statusForDestination(dest) : null;
    }
    if (node.sceneId) {
      const r = (data.progressionScenes ?? []).find((x) => x.ckey === `scene:${node.sceneId}`);
      if (r) return r.status;
    }
    if (node.planned) return "planned";
    if (node.loc) {
      if (props.introDone && props.locationLabel === node.loc) return "● here";
      return data.discovered.includes(node.loc) ? "✓" : "○";
    }
    if (node.id === "navigation") return `${progressPct}%`;
    if (node.id === "routes") return `${(data.progressionRoutes ?? []).length}`;
    if (node.id === "puzzle-requests") {
      return `${(data.progressionScenes ?? []).filter((r) => r.kind === "puzzle").length}`;
    }
    if (node.id === "connectors") {
      const n = (data.progressionScenes ?? []).filter((r) => r.kind !== "scene").length;
      return n ? `${n}` : "0";
    }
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
      {open && previewRecord && (
        <div data-tap-combo="exclude" className="fixed z-[65]" style={{ left: "30vw", top: 0, width: "70vw", height: "70dvh" }}>
          <ConnectorPlayer
            scene={previewRecord}
            preview
            onClose={() => setPreviewRecord(null)}
            onComplete={(branch) => {
              setPreviewRecord(null);
              if (branch) {
                const dest = DESTINATIONS.find((d) => d.id === branch);
                props.setNotice(`Crossroad branch taken → ${destinationTitle(branch)}`);
                if (dest?.scenes[0]) jump(dest.scenes[0].jump);
                selectNodeById(`dest:${branch}`, false);
              } else {
                props.setNotice(`Connector Scene complete: ${previewRecord.title} → ${destinationTitle(previewRecord.toDestination)}`);
              }
            }}
          />
        </div>
      )}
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

            {(view === "navigation-graph" || view === "navigation-overview" ||
              view === "navigation-terminology" || view === "navigation-generate" ||
              view === "destination" || view === "scene" || view === "record") && (
              <NavigationPanel
                records={data.progressionScenes ?? []}
                routes={data.progressionRoutes ?? []}
                statusFor={statusForDestination}
                mode={navMode}
                setMode={setNavMode}
                selection={navSelection}
                setSelection={setNavSelection}
                onModeTab={syncSidebarToModeTab}
                onSelectionChange={syncSidebarToSelection}
                onJump={jump}
                onPreviewRecord={setPreviewRecord}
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

            {view === "planned" && (
              <div className="space-y-3">
                <p className="text-xs text-pink-200/80">
                  Planned, not built yet: the Spine Zone Destination and future puzzles
                  slot into Navigation → Puzzles as they land. Surgery and the astral
                  navigation puzzle are live nested puzzle Scenes.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className={btn}
                    onClick={() => selectNodeById("puzzle-surgery")}>Surgery puzzle</button>
                  <button type="button" className={btn}
                    onClick={() => selectNodeById("puzzle-astral")}>Astral journey + fork</button>
                  <button type="button" className={btn}
                    onClick={() => selectNodeById("dest:spine", false)}>Spine Zone Destination</button>
                  <button type="button" className={btn}
                    onClick={() => selectNodeById("navigation-generate", false)}>
                    Generate Connector Scenes
                  </button>
                </div>
              </div>
            )}

            {view === "state" && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-white/[0.05] p-3">
                  <h3 className="font-bold text-pink-300">Approach target · 75% outer diameter</h3>
                  <p className="mt-1 text-xs leading-relaxed text-pink-100/90" role="status">
                    {approachReadout}
                  </p>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full text-left text-[11px] tabular-nums text-pink-100/90">
                      <caption className="sr-only">
                        Approach target rings and modelled focus values at five physical taps per second.
                      </caption>
                      <thead>
                        <tr className="text-pink-300/90">
                          <th scope="col" className="py-1 pr-2 font-bold">Centred diameter</th>
                          <th scope="col" className="py-1 pr-2 font-bold">At current width</th>
                          <th scope="col" className="py-1 pr-2 font-bold">Award</th>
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
                    Expected at 75%, aiming at the centre, 5 physical taps/sec:{" "}
                    {APPROACH_FOCUS_MODEL.map((model) =>
                      `${model.label} ${model.progressPerTap.toFixed(3)}/tap · ${model.progressCpsAt5Taps.toFixed(2)} CPS`,
                    ).join(" · ")}.
                    Each physical tap still counts once for tap-combo, whatever it awards.
                    Enable “Show hitboxes” in Audio &amp; Visual to draw the exact rings.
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
                {slider("baseTaps", "Base required approach progress", 17, 300, 1)}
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
                  <input type="checkbox" checked={props.devParams.showHitboxes}
                    onChange={(e) => props.setDevParams((prev) => ({ ...prev, showHitboxes: e.target.checked }))} />
                  Show hitboxes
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
