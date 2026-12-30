import { useMemo, useState, type ReactNode } from "react";
import {
  DESTINATIONS, STAGE_ORDER, destinationTitle,
  type ProgDestination, type ProgressionRecord,
} from "./progression";

/* NAVIGATION (runtime only) — the journey list inside the Dev
   menu's Navigation section: every built Destination in stage
   order, its Scenes, live status, furthest-reached marker,
   jump/preview, saved Connector Scenes/Crossroads filed under
   the Destination they lead to, and puzzle jump shortcuts.

   Planning/authoring/tracking lives in ILY Atlas, not ILY:
   the Area→Stage taxonomy tree, pan/zoom graph + authoring
   toolbar, custom Routes editor, Connector/Crossroad generator,
   puzzle requests, terminology/overview, stage-audit readouts,
   planned content (e.g. Spine Zone) and the Destination/Scene/
   record refinement editor were removed from ILY on 2026-12-29.
   Saved progression records still play at runtime (accepted
   connectors are travelled between Destinations) and can still
   be previewed here; they are authored via Atlas instructions
   applied through the owner-gated server actions. */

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

/** Live status of a Destination, for the Dev Navigation journey. */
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
  statusFor: (dest: ProgDestination) => string;
  /** Destination id live progress proves furthest reached, if known. */
  furthestDestId?: string;
  selection: NavigationSelection;
  setSelection: (selection: NavigationSelection) => void;
  /** User selection inside the panel, for host (Dev sidebar) sync. */
  onSelectionChange?: (selection: NavigationSelection) => void;
  onJump: (jump: string) => void;
  onPreviewRecord: (record: ProgressionRecord) => void;
  /** Host extras under the journey (Dev keeps its Scene tour here). */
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
/** Built content only — planned Destinations/Scenes live in Atlas. */
const BUILT_DESTINATIONS = DESTINATIONS.filter((d) => !d.planned);

const SURGERY_STEPS: [string, string][] = [
  ["surgery-fade", "Surgery: noisy fade"], ["surgery-scalpel", "Surgery: scalpel"],
  ["surgery-trace", "Surgery: trace"], ["surgery-forceps", "Surgery: forceps"],
  ["surgery-position", "Surgery: position"], ["surgery-longpress", "Surgery: long-press"],
  ["surgery-tweezers", "Surgery: tweezers"],
  ["surgery-tap-heart", "Surgery: tap heart"], ["surgery-dot", "Surgery: white dot"],
];
const PUZZLE_JUMPS: [string, string][] = [
  ["astral", "Astral journey (160 taps + fork)"],
  ["garden", "Brain-flower memory"], ["eyes", "Kaleidoscope alignment"],
  ["lungs", "Breathing"], ["stomach", "Stomach choices"], ["coupons", "Coupons"],
];

export function NavigationPanel(props: NavigationPanelProps) {
  const { records, selection } = props;
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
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
  const selectRecord = (ckey: string) => select({ kind: "record", ckey });

  /* Saved Connector Scenes/Crossroads join the journey filed under
     the Destination they lead to (or from). Puzzle requests and
     scene refinements are Atlas/authoring records, not listed. */
  const { addedByDestination, unfiled, counts } = useMemo(() => {
    const added = records.filter(
      (r) => (r.kind === "connector" || r.kind === "crossroad") &&
        !BUILTIN_SCENE_IDS.has(r.ckey.replace(/^scene:/, "")),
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
      counts: {
        places: BUILT_DESTINATIONS.length,
        scenes: BUILT_DESTINATIONS.reduce(
          (n, d) => n + d.scenes.filter((s) => !s.planned).length, 0),
        connectors: added.length,
        accepted: added.filter((r) => r.status === "accepted").length,
      },
    };
  }, [records]);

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
          {record.kind === "crossroad" ? "✕" : "⬢"}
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

  const destinationDetail = (dest: ProgDestination) => (
    <div className="mb-2 ml-3 space-y-2 border-l border-pink-300/20 pl-3">
      <p className="text-xs leading-relaxed text-pink-100/85">{dest.purpose}</p>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {dest.scenes.filter((scene) => !scene.planned).map((scene) => (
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
              {scene.interaction} · {scene.beats.length} beat{scene.beats.length === 1 ? "" : "s"}
            </span>
          </button>
        ))}
      </div>
      {dest.scenes[0] && (
        <button
          type="button"
          className={btnPink}
          aria-label={`Jump to ${dest.title}`}
          onClick={() => props.onJump(dest.scenes[0]!.jump)}
        >
          Jump here
        </button>
      )}
    </div>
  );

  const destinationRow = (dest: ProgDestination, index: number) => {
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
            <span aria-hidden="true" className="shrink-0 font-mono text-[11px] font-black opacity-70">
              {index + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-black">
                {dest.title}
                {props.furthestDestId === dest.id ? " · furthest reached" : ""}
              </span>
              <span className="block text-[11px] font-semibold opacity-75">
                {dest.area} · {dest.scenes.filter((s) => !s.planned).length} scene{dest.scenes.length === 1 ? "" : "s"}
              </span>
            </span>
            <span className={chip}>{status}</span>
          </button>
        </div>
        {open && destinationDetail(dest)}
        {(addedByDestination.get(dest.id) ?? []).length > 0 && (
          <ul className="mb-1 ml-8 space-y-1" aria-label={`Connector scenes at ${dest.title}`}>
            {(addedByDestination.get(dest.id) ?? []).map(recordRow)}
          </ul>
        )}
      </li>
    );
  };

  const detailDest = selection && selection.kind !== "record"
    ? BUILT_DESTINATIONS.find((d) => d.id === selection.destId)
    : undefined;
  const detailScene = selection?.kind === "scene"
    ? detailDest?.scenes.find((s) => s.id === selection.sceneId)
    : undefined;
  const detailRecord = selection?.kind === "record"
    ? records.find((r) => r.ckey === selection.ckey)
    : undefined;

  return (
    <div className="space-y-3" aria-label="Navigation">
      <p className="text-xs font-semibold text-pink-200/80" role="status">
        {counts.places} places · {counts.scenes} built-in scenes
        {counts.connectors > 0
          ? ` · ${counts.connectors} connector scenes (${counts.accepted} accepted)`
          : ""}
      </p>

      <div aria-label="Journey">
        {STAGE_ORDER.map((stage, stageIndex) => {
          const dests = BUILT_DESTINATIONS.filter((d) => d.stage === stage);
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
                  destinationRow(dest, BUILT_DESTINATIONS.indexOf(dest)))}
              </ol>
            </section>
          );
        })}
        {unfiled.length > 0 && (
          <section aria-label="Connector scenes" className="mt-3">
            <h4 className="mb-1 text-[13px] font-black tracking-wide text-pink-100">
              Connector scenes
            </h4>
            <ul className="space-y-1">{unfiled.map(recordRow)}</ul>
          </section>
        )}
      </div>

      <section aria-label="Puzzle jumps" className="border-t border-pink-300/15 pt-3">
        <h4 className="mb-1.5 text-[13px] font-black tracking-wide text-pink-100">
          Puzzle jumps
        </h4>
        <p className="mb-1.5 text-[11px] font-bold text-pink-300/90">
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
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {PUZZLE_JUMPS.map(([jump, label]) => (
            <button key={jump} type="button" className={btn}
              aria-label={`Jump to ${label}`}
              onClick={() => props.onJump(jump)}>
              {label}
            </button>
          ))}
        </div>
      </section>

      {selection ? (
        <div className="border-t border-pink-300/20 pt-3">
          <div className="mb-2 flex items-center gap-2">
            <h4 className="min-w-0 flex-1 truncate text-sm font-black text-pink-100">
              {selection.kind === "destination"
                ? detailDest?.title ?? selection.destId
                : selection.kind === "scene"
                  ? detailScene?.title ?? selection.sceneId
                  : detailRecord?.title ?? selection.ckey}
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
          <div className="space-y-2 text-xs leading-relaxed text-pink-100/85">
            {detailDest && selection.kind === "destination" && (
              <>
                <p>{detailDest.area} · {detailDest.stage} · status: {props.statusFor(detailDest)}</p>
                <p>{detailDest.purpose}</p>
                {detailDest.scenes[0] && (
                  <button type="button" className={btnPink}
                    aria-label={`Jump to ${detailDest.title}`}
                    onClick={() => props.onJump(detailDest.scenes[0]!.jump)}>
                    Jump here
                  </button>
                )}
              </>
            )}
            {detailDest && detailScene && (
              <>
                <p>{detailDest.title} · {detailScene.interaction}</p>
                <p>{detailScene.purpose}</p>
                {detailScene.openingText && <p>“{detailScene.openingText}”</p>}
                <p>{detailScene.beats.length} beat{detailScene.beats.length === 1 ? "" : "s"}: {detailScene.beats.join(" · ")}</p>
                <button type="button" className={btnPink}
                  aria-label={`Jump to scene: ${detailScene.title}`}
                  onClick={() => props.onJump(detailScene.jump)}>
                  Jump to scene
                </button>
              </>
            )}
            {detailRecord && (
              <>
                <p>
                  {detailRecord.kind} · {detailRecord.status} ·{" "}
                  {destinationTitle(detailRecord.fromDestination)} →{" "}
                  {destinationTitle(detailRecord.toDestination)}
                </p>
                {detailRecord.purpose && <p>{detailRecord.purpose}</p>}
                {detailRecord.openingText && <p>“{detailRecord.openingText}”</p>}
                <button type="button" className={btnPink}
                  aria-label={`Preview playable scene: ${detailRecord.title}`}
                  onClick={() => props.onPreviewRecord(detailRecord)}>
                  Preview playable scene
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <p className="border-t border-pink-300/15 pt-2 text-xs text-pink-200/75">
          Select a place, scene or connector scene above to inspect,
          preview or jump to it.
        </p>
      )}
      {props.footer}
    </div>
  );
}
