import { useMemo, useState, type ReactNode } from "react";
import {
  DESTINATIONS, STAGE_ORDER, destinationTitle,
  type ProgDestination, type ProgressionRecord, type ProgressionRoute,
} from "./progression";
import { ProgressionPanel } from "./ProgressionPanel";
import { ProgressionMap } from "./ProgressionMap";

/* NAVIGATION — the one interactive surface for the whole game graph,
   shared verbatim by the right-hand NAV drawer and the Dev console's
   Navigation section (which replaced the old Dev Progression section).
   Everything that used to live only in Dev → Progression is here:
   the straight journey list, the Area → Stage → Destination → Scene
   tree (plus Connector Scenes/Crossroads, custom Routes, requested
   Puzzles and the Puzzles group), the pan/zoom graph with its
   authoring toolbar, the overview/terminology/audits, the Scene
   generator, and the Destination/Scene/record editor underneath.
   Selecting anywhere selects everywhere: list, tree, graph and editor
   all drive the same selection. There is no release/star map here —
   that stays deferred until after the astral plane / Kafka house;
   the in-game astral star map is gameplay and untouched.
   Nodes are derived at render time from DESTINATIONS plus every saved
   progression Scene/Route record, so new content repopulates both
   hosts on its own. */

export type NavigationMode = "journey" | "tree" | "graph" | "overview" | "generate";

export type NavigationSelection =
  | { kind: "destination"; destId: string }
  | { kind: "scene"; destId: string; sceneId: string }
  | { kind: "record"; ckey: string }
  | null;

export interface NavigationStatusContext {
  introDone: boolean;
  locationLabel: string;
  discovered: string[];
  finale: boolean;
  beat: number;
}

/** Live status of a Destination, shared by the NAV drawer and Dev. */
export function navigationStatusFor(
  dest: ProgDestination, ctx: NavigationStatusContext,
): string {
  if (dest.planned) return "planned";
  if (ctx.introDone && dest.loc && ctx.locationLabel === dest.loc) return "current";
  if (dest.id === "endless-garden" && ctx.finale) return "completed";
  if (dest.loc && ctx.discovered.includes(dest.loc)) return "discovered";
  if (!ctx.introDone && ["red-dot", "listening-room", "podium-heart", "rainbow-bloom", "operating-theatre", "astral-plane", "planet-house"].includes(dest.id)) return "current stage";
  return ctx.introDone || ctx.beat > 0 ? "locked" : "ahead";
}

export interface NavigationPanelProps {
  records: ProgressionRecord[];
  routes: ProgressionRoute[];
  statusFor: (dest: ProgDestination) => string;
  /** Destination id live progress proves furthest reached, if known. */
  furthestDestId?: string;
  mode: NavigationMode;
  setMode: (mode: NavigationMode) => void;
  selection: NavigationSelection;
  setSelection: (selection: NavigationSelection) => void;
  /** Tab clicks only (not internal mode transitions), for host sync. */
  onModeTab?: (mode: NavigationMode) => void;
  /** User selection inside the panel, for host (Dev sidebar) sync. */
  onSelectionChange?: (selection: NavigationSelection) => void;
  onJump: (jump: string) => void;
  onPreviewRecord: (record: ProgressionRecord) => void;
  refresh: () => Promise<unknown> | void;
  setNotice: (text: string) => void;
  /** Host extras under the editor (Dev keeps its Scene tour here). */
  footer?: ReactNode;
}

const btn = "rounded-full bg-white/[0.07] px-3 py-2 text-xs font-semibold text-pink-50 active:scale-95 transition disabled:opacity-40";
const btnPink = "rounded-full bg-[#ff2e88] px-3 py-2 text-xs font-bold text-white active:scale-95 transition disabled:opacity-40";
const chip = "shrink-0 rounded-full border border-pink-300/30 px-2 py-0.5 text-[10px] font-bold text-pink-200/85";

/** Built-in scene ids, so saved refinements of them don't duplicate. */
const BUILTIN_SCENE_IDS = new Set(
  DESTINATIONS.flatMap((d) => d.scenes.map((s) => s.id)),
);
const DESTINATION_IDS = new Set(DESTINATIONS.map((d) => d.id));

const SURGERY_STEPS: [string, string][] = [
  ["surgery-fade", "Surgery: noisy fade"], ["surgery-scalpel", "Surgery: scalpel"],
  ["surgery-trace", "Surgery: trace"], ["surgery-forceps", "Surgery: forceps"],
  ["surgery-position", "Surgery: position"], ["surgery-longpress", "Surgery: long-press"],
  ["surgery-tweezers", "Surgery: tweezers"], ["surgery-tap-heart", "Surgery: tap heart"],
  ["surgery-dot", "Surgery: white dot"],
];
const PUZZLE_JUMPS: [string, string][] = [
  ["astral", "Astral journey (160 taps + fork)"],
  ["garden", "Brain-flower memory"], ["eyes", "Kaleidoscope alignment"],
  ["lungs", "Breathing"], ["stomach", "Stomach choices"], ["coupons", "Coupons"],
];

export function NavigationPanel(props: NavigationPanelProps) {
  const { records, routes, mode, selection } = props;
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(
    DESTINATIONS.flatMap((d) => [`area:${d.area}`, `stage:${d.area}:${d.stage}`]),
  ));
  const toggleExpanded = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  const select = (next: NavigationSelection) => {
    props.setSelection(next);
    props.onSelectionChange?.(next);
  };
  const selectDestination = (destId: string) =>
    select({ kind: "destination", destId });
  const selectScene = (destId: string, sceneId: string) =>
    select({ kind: "scene", destId, sceneId });
  const selectRecord = (ckey: string) => {
    select({ kind: "record", ckey });
    // The editor only shows under Journey/Tree/Graph; from Overview or
    // Generate (e.g. just generated a Scene) move to Journey to see it.
    if (mode === "overview" || mode === "generate") props.setMode("journey");
  };

  /* Saved records that aren't refinements of a built-in Scene are new
     content: they join the journey automatically, filed under the
     Destination they lead to (or from). */
  const { addedByDestination, unfiled, generated, puzzleRequests, counts } =
    useMemo(() => {
      const added = records.filter(
        (r) => !BUILTIN_SCENE_IDS.has(r.ckey.replace(/^scene:/, "")),
      );
      const byDest = new Map<string, ProgressionRecord[]>();
      const loose: ProgressionRecord[] = [];
      for (const record of added) {
        const home = DESTINATION_IDS.has(record.toDestination)
          ? record.toDestination
          : DESTINATION_IDS.has(record.fromDestination)
            ? record.fromDestination
            : null;
        if (home) byDest.set(home, [...(byDest.get(home) ?? []), record]);
        else loose.push(record);
      }
      return {
        addedByDestination: byDest,
        unfiled: loose,
        generated: records
          .filter((r) => r.kind === "connector" || r.kind === "crossroad")
          .sort((a, b) => a.sortOrder - b.sortOrder),
        puzzleRequests: records
          .filter((r) => r.kind === "puzzle")
          .sort((a, b) => a.sortOrder - b.sortOrder),
        counts: {
          places: DESTINATIONS.length,
          scenes: DESTINATIONS.reduce((n, d) => n + d.scenes.length, 0),
          added: added.length,
          routes: routes.length,
          accepted: records.filter((r) => r.status === "accepted").length,
        },
      };
    }, [records, routes]);

  const isSelectedDest = (destId: string) =>
    selection?.kind === "destination" && selection.destId === destId;
  const isSelectedScene = (destId: string, sceneId: string) =>
    selection?.kind === "scene" &&
    selection.destId === destId && selection.sceneId === sceneId;
  const isSelectedRecord = (ckey: string) =>
    selection?.kind === "record" && selection.ckey === ckey;

  const recordRow = (record: ProgressionRecord) => (
    <li key={record.ckey}>
      <button
        type="button"
        aria-pressed={isSelectedRecord(record.ckey)}
        aria-label={`Select ${record.kind}: ${record.title} (${record.status})`}
        onClick={() => selectRecord(record.ckey)}
        className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left transition active:scale-[0.99] ${
          isSelectedRecord(record.ckey)
            ? "bg-[#ff2e88] text-white"
            : "bg-white/[0.04] text-pink-50 hover:bg-white/[0.08]"
        }`}
      >
        <span aria-hidden="true" className="shrink-0 text-sm">
          {record.kind === "crossroad" ? "✕" : record.kind === "puzzle" ? "★" : "⬢"}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-bold">{record.title}</span>
          <span className="block text-[11px] font-semibold opacity-75">
            {record.kind} · {destinationTitle(record.fromDestination)} →{" "}
            {destinationTitle(record.toDestination)}
          </span>
        </span>
        <span className={chip}>{record.status}</span>
      </button>
    </li>
  );

  const destinationDetail = (dest: ProgDestination) => {
    const destRoutes = routes.filter(
      (r) => r.fromDestination === dest.id || r.toDestination === dest.id,
    );
    return (
      <div className="mb-2 ml-3 space-y-2 border-l border-pink-300/20 pl-3">
        <p className="text-xs leading-relaxed text-pink-100/85">{dest.purpose}</p>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {dest.scenes.map((scene) => (
            <button
              key={scene.id}
              type="button"
              aria-pressed={isSelectedScene(dest.id, scene.id)}
              aria-label={`Select scene: ${scene.title} at ${dest.title}`}
              onClick={() => selectScene(dest.id, scene.id)}
              className={`rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition active:scale-[0.99] ${
                isSelectedScene(dest.id, scene.id)
                  ? "bg-[#ff2e88] text-white"
                  : "bg-white/[0.05] text-pink-50 hover:bg-white/[0.09]"
              }`}
            >
              ◆ {scene.title}
              <span className="block text-[11px] font-semibold opacity-75">
                {scene.interaction}{scene.planned ? " · planned" : ""} ·{" "}
                {scene.beats.length} beat{scene.beats.length === 1 ? "" : "s"}
              </span>
            </button>
          ))}
        </div>
        {destRoutes.length > 0 && (
          <p className="text-[11px] font-semibold text-pink-200/75">
            Routes: {destRoutes.map((r) =>
              `${destinationTitle(r.fromDestination)} → ${destinationTitle(r.toDestination)} (${r.status})`,
            ).join(" · ")}
          </p>
        )}
        <div className="flex flex-wrap gap-1.5">
          {dest.scenes[0] && !dest.planned && (
            <button
              type="button"
              className={btnPink}
              aria-label={`Jump to ${dest.title}`}
              onClick={() => props.onJump(dest.scenes[0]!.jump)}
            >
              Jump here
            </button>
          )}
          <button
            type="button"
            className={btn}
            aria-label={`Generate scenes from ${dest.title}`}
            onClick={() => { selectDestination(dest.id); props.setMode("generate"); }}
          >
            Generate from here
          </button>
          <button
            type="button"
            className={btn}
            aria-label={`Show ${dest.title} on the graph`}
            onClick={() => { selectDestination(dest.id); props.setMode("graph"); }}
          >
            Show on graph
          </button>
        </div>
      </div>
    );
  };

  const destinationRow = (dest: ProgDestination, index?: number) => {
    const open = expanded.has(`dest:${dest.id}`);
    const status = props.statusFor(dest);
    return (
      <li key={dest.id}>
        <div className="flex items-stretch gap-1">
          <button
            type="button"
            aria-expanded={open}
            aria-label={`${open ? "Collapse" : "Expand"} ${dest.title} scenes`}
            onClick={() => toggleExpanded(`dest:${dest.id}`)}
            className="flex w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-black text-pink-300 hover:bg-white/[0.06]"
          >
            {open ? "▾" : "▸"}
          </button>
          <button
            type="button"
            aria-pressed={isSelectedDest(dest.id)}
            aria-label={`Select destination: ${dest.title}, status ${status}`}
            onClick={() => {
              selectDestination(dest.id);
              setExpanded((prev) => new Set(prev).add(`dest:${dest.id}`));
            }}
            className={`flex min-w-0 flex-1 items-center gap-2 rounded-xl px-2.5 py-2 text-left transition active:scale-[0.99] ${
              isSelectedDest(dest.id)
                ? "bg-[#ff2e88] text-white"
                : "bg-white/[0.04] text-pink-50 hover:bg-white/[0.08]"
            }`}
          >
            {index !== undefined && (
              <span aria-hidden="true" className="shrink-0 font-mono text-[11px] font-black opacity-70">
                {index + 1}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-black">
                {dest.title}
                {props.furthestDestId === dest.id ? " · furthest reached" : ""}
              </span>
              <span className="block text-[11px] font-semibold opacity-75">
                {dest.area} · {dest.scenes.length} scene{dest.scenes.length === 1 ? "" : "s"}
              </span>
            </span>
            <span className={chip}>{status}</span>
          </button>
        </div>
        {open && destinationDetail(dest)}
        {(addedByDestination.get(dest.id) ?? []).length > 0 && (
          <ul className="mb-1 ml-8 space-y-1" aria-label={`Added scenes at ${dest.title}`}>
            {(addedByDestination.get(dest.id) ?? []).map(recordRow)}
          </ul>
        )}
      </li>
    );
  };

  const journey = (
    <div>
      {STAGE_ORDER.map((stage, stageIndex) => {
        const dests = DESTINATIONS.filter((d) => d.stage === stage);
        if (dests.length === 0) return null;
        return (
          <section key={stage} aria-label={`Stage: ${stage}`} className="mt-3 first:mt-0">
            <h4 className="mb-1 flex items-center gap-2 text-[13px] font-black tracking-wide text-pink-100">
              <span className="rounded-full border border-[#ff2e88]/60 px-2 py-0.5 font-mono text-[11px] text-[#ff8fbf]">
                {stageIndex + 1}
              </span>
              {stage}
            </h4>
            <ol className="space-y-1">
              {dests.map((dest) =>
                destinationRow(dest, DESTINATIONS.indexOf(dest)))}
            </ol>
          </section>
        );
      })}
      {unfiled.length > 0 && (
        <section aria-label="Newly added scenes" className="mt-3">
          <h4 className="mb-1 text-[13px] font-black tracking-wide text-pink-100">
            Newly added
          </h4>
          <ul className="space-y-1">{unfiled.map(recordRow)}</ul>
        </section>
      )}
    </div>
  );

  const treeSection = (
    id: string, label: string, children: ReactNode, count?: number,
  ) => {
    const open = expanded.has(id);
    return (
      <div key={id}>
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${open ? "Collapse" : "Expand"} ${label}`}
          onClick={() => toggleExpanded(id)}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-black text-pink-100 hover:bg-white/[0.06]"
        >
          <span aria-hidden="true" className="text-pink-300">{open ? "▾" : "▸"}</span>
          <span className="min-w-0 flex-1">{label}</span>
          {count !== undefined && <span className={chip}>{count}</span>}
        </button>
        {open && <div className="ml-3">{children}</div>}
      </div>
    );
  };

  const areas = [...new Set(DESTINATIONS.map((d) => d.area))];
  const tree = (
    <div aria-label="Navigation tree: Area, Stage, Destination, Scene">
      {areas.map((area) =>
        treeSection(`area:${area}`, `Area · ${area}`,
          [...new Set(DESTINATIONS.filter((d) => d.area === area).map((d) => d.stage))]
            .map((stage) =>
              treeSection(`stage:${area}:${stage}`, `Stage · ${stage}`,
                <ol className="space-y-1">
                  {DESTINATIONS
                    .filter((d) => d.area === area && d.stage === stage)
                    .map((dest) => destinationRow(dest))}
                </ol>,
              ),
            ),
        ),
      )}
      {treeSection("nav-connectors", "Connector Scenes & Crossroads (route order)",
        generated.length
          ? <ul className="space-y-1">{generated.map(recordRow)}</ul>
          : (
            <div className="space-y-1.5 px-2 py-1">
              <p className="text-xs text-pink-200/80">None generated yet.</p>
              <button type="button" className={btn}
                onClick={() => props.setMode("generate")}>
                Generate between two Destinations
              </button>
            </div>
          ),
        generated.length,
      )}
      {treeSection("nav-routes", "Routes (custom edges)",
        routes.length
          ? (
            <ul className="space-y-1">
              {routes.map((route) => (
                <li key={route.ckey}>
                  <button
                    type="button"
                    aria-label={`Route ${destinationTitle(route.fromDestination)} to ${destinationTitle(route.toDestination)} — edit on graph`}
                    onClick={() => props.setMode("graph")}
                    className="flex w-full items-center gap-2 rounded-xl bg-white/[0.04] px-2.5 py-2 text-left text-xs font-semibold text-pink-50 hover:bg-white/[0.08]"
                  >
                    <span className="min-w-0 flex-1">
                      {destinationTitle(route.fromDestination)} →{" "}
                      {destinationTitle(route.toDestination)}
                      <span className="block text-[11px] opacity-75">
                        {route.direction} · {route.lockCondition} · {route.travelType}
                      </span>
                    </span>
                    <span className={chip}>{route.status}</span>
                  </button>
                </li>
              ))}
            </ul>
          )
          : (
            <div className="space-y-1.5 px-2 py-1">
              <p className="text-xs text-pink-200/80">No custom Routes yet.</p>
              <button type="button" className={btn}
                onClick={() => props.setMode("graph")}>
                Add Route on the graph
              </button>
            </div>
          ),
        routes.length,
      )}
      {treeSection("nav-puzzle-requests", "Requested Puzzle Scenes",
        puzzleRequests.length
          ? <ul className="space-y-1">{puzzleRequests.map(recordRow)}</ul>
          : (
            <div className="space-y-1.5 px-2 py-1">
              <p className="text-xs text-pink-200/80">None requested yet.</p>
              <button type="button" className={btn}
                onClick={() => props.setMode("graph")}>
                Request Puzzle on the graph
              </button>
            </div>
          ),
        puzzleRequests.length,
      )}
      {treeSection("nav-puzzles", "Puzzles",
        <div className="space-y-2 px-1 py-1">
          <p className="text-[11px] font-bold text-pink-300/90">
            Surgery puzzle (Scenes)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {SURGERY_STEPS.map(([jump, label]) => (
              <button key={jump} type="button" className={btn}
                aria-label={`Jump to ${label}`}
                onClick={() => props.onJump(jump)}>
                {label.replace("Surgery: ", "")}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PUZZLE_JUMPS.map(([jump, label]) => (
              <button key={jump} type="button" className={btn}
                aria-label={`Jump to ${label}`}
                onClick={() => props.onJump(jump)}>
                {label}
              </button>
            ))}
          </div>
          <p className="text-[11px] leading-relaxed text-pink-200/70">
            Planned, not built yet: the Spine Zone Destination and future
            puzzles slot in here as they land.
          </p>
        </div>,
      )}
    </div>
  );

  const editorDestination = selection && selection.kind !== "record"
    ? DESTINATIONS.find((d) => d.id === selection.destId)
    : undefined;
  const editorScene = selection?.kind === "scene"
    ? editorDestination?.scenes.find((s) => s.id === selection.sceneId)
    : undefined;
  const editorRecord = selection?.kind === "record"
    ? records.find((r) => r.ckey === selection.ckey)
    : undefined;

  const panelProps = {
    records,
    statusFor: props.statusFor,
    onJump: props.onJump,
    onPreviewRecord: props.onPreviewRecord,
    onSelectDestination: selectDestination,
    onSelectScene: selectScene,
    onSelectRecord: selectRecord,
    refresh: props.refresh,
    setNotice: props.setNotice,
  };

  const tabs: [NavigationMode, string][] = [
    ["journey", "Journey"], ["tree", "Tree"], ["graph", "Graph"],
    ["overview", "Overview"], ["generate", "Generate"],
  ];

  return (
    <div className="space-y-3" aria-label="Navigation">
      <p className="text-xs font-semibold text-pink-200/80" role="status">
        {counts.places} places · {counts.scenes} built-in scenes
        {counts.added > 0 ? ` · ${counts.added} added` : ""} ·{" "}
        {counts.routes} custom routes · {counts.accepted} accepted —{" "}
        repopulates as the game grows
      </p>
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Navigation view">
        {tabs.map(([tabMode, label]) => (
          <button
            key={tabMode}
            type="button"
            role="tab"
            aria-selected={mode === tabMode}
            aria-label={`Navigation ${label} view`}
            className={mode === tabMode ? btnPink : btn}
            onClick={() => {
              props.setMode(tabMode);
              props.onModeTab?.(tabMode);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "journey" && journey}
      {mode === "tree" && tree}
      {mode === "graph" && (
        <ProgressionMap
          records={records}
          routes={routes}
          statusFor={props.statusFor}
          onSelectDestination={selectDestination}
          onSelectScene={selectScene}
          onSelectRecord={selectRecord}
          onPreviewRecord={props.onPreviewRecord}
          refresh={props.refresh}
          setNotice={props.setNotice}
        />
      )}
      {mode === "overview" && <ProgressionPanel mode="overview" {...panelProps} />}
      {mode === "generate" && (
        <ProgressionPanel
          mode="generate"
          destination={editorDestination}
          {...panelProps}
        />
      )}

      {(mode === "journey" || mode === "tree" || mode === "graph") && (
        selection ? (
          <div className="border-t border-pink-300/20 pt-3">
            <div className="mb-2 flex items-center gap-2">
              <h4 className="min-w-0 flex-1 truncate text-sm font-black text-pink-100">
                {selection.kind === "destination"
                  ? editorDestination?.title ?? selection.destId
                  : selection.kind === "scene"
                    ? editorScene?.title ?? selection.sceneId
                    : editorRecord?.title ?? selection.ckey}
              </h4>
              <button
                type="button"
                className={btn}
                aria-label="Clear navigation selection"
                onClick={() => select(null)}
              >
                Clear
              </button>
            </div>
            <ProgressionPanel
              mode={selection.kind}
              destination={editorDestination}
              scene={editorScene}
              record={editorRecord}
              {...panelProps}
            />
          </div>
        ) : (
          <p className="border-t border-pink-300/15 pt-2 text-xs text-pink-200/75">
            Select a place, scene, connector, crossroad or puzzle request
            above to inspect, refine, preview or jump to it.
          </p>
        )
      )}
      {props.footer}
    </div>
  );
}
