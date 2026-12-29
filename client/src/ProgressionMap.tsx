import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { api } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import {
  DESTINATIONS, DIFFICULTIES, LOCK_CONDITIONS, PUZZLE_TYPES, ROUTES,
  ROUTE_TYPES, TONES, TRAVEL_TYPES, destinationTitle, generateConnectorScenes,
  puzzleDraftFromRequest, type ProgDestination, type ProgressionRecord,
  type ProgressionRoute
} from "./progression";

const FIELDS = actionFields<typeof Actions>();
const btn = "rounded-full bg-white/[0.07] px-2.5 py-1.5 text-[11px] font-semibold text-pink-50 active:scale-95 transition disabled:opacity-40";
const btnPink = "rounded-full bg-[#ff2e88] px-3 py-2 text-xs font-bold text-white active:scale-95 transition disabled:opacity-40";
const inputCls = "w-full rounded-xl border border-pink-300/25 bg-black/50 px-2.5 py-2 text-sm text-pink-50 outline-none focus:border-pink-400";
const labelCls = "block text-[11px] font-bold uppercase tracking-wide text-pink-300/90";

type Mode = "select" | "route" | "connector" | "crossroad" | "puzzle";
type Selection =
  | { kind: "destination"; id: string }
  | { kind: "scene"; destId: string; sceneId: string }
  | { kind: "record"; ckey: string }
  | { kind: "route"; ckey: string; from: string; to: string; custom: boolean }
  | null;

export interface ProgressionMapProps {
  records: ProgressionRecord[];
  routes: ProgressionRoute[];
  statusFor: (dest: ProgDestination) => string;
  onSelectDestination: (destId: string) => void;
  onSelectScene: (destId: string, sceneId: string) => void;
  onSelectRecord: (ckey: string) => void;
  onPreviewRecord: (record: ProgressionRecord) => void;
  refresh: () => Promise<unknown> | void;
  setNotice: (text: string) => void;
}

const STATUS_COLOUR: Record<string, string> = {
  current: "#ffffff", "current stage": "#ffd6e8", discovered: "#34d399",
  completed: "#f59e0b", locked: "#64748b", planned: "#a78bfa",
  draft: "#facc15", ready: "#38bdf8", accepted: "#34d399",
  requested: "#fb7185", ahead: "#94a3b8",
};

/**
 * Navigation graph: pan/zoom graph of Areas (clusters) → Stages →
 * Destinations → Scenes, with Routes as directed edges and Connector
 * Scenes / Crossroads / requested Puzzles on the Routes between
 * Destinations. Authoring toolbar: Select, Add Route, Add Connector,
 * Add Crossroad, Request Puzzle. All authoring is owner-gated
 * server-side, persisted and journal-logged; undo covers creates,
 * deletes, route edits and sequence reorders.
 */
export function ProgressionMap(props: ProgressionMapProps) {
  const { records, routes } = props;
  const [mode, setMode] = useState<Mode>("select");
  const [selection, setSelection] = useState<Selection>(null);
  const [tooltip, setTooltip] = useState<string[]>([]);
  const [view, setView] = useState({ x: 0, y: 0, k: 0.42 });
  const [filters, setFilters] = useState({
    areas: true, destinations: true, scenes: true, connectors: true,
    crossroads: true, planned: true, requested: true,
  });
  const [pickA, setPickA] = useState("");
  const [pickB, setPickB] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [undoStack, setUndoStack] = useState<{ label: string; run: () => Promise<void> }[]>([]);
  // Route form
  const [direction, setDirection] = useState<"one-way" | "two-way">("one-way");
  const [lockCondition, setLockCondition] = useState("open");
  const [travelType, setTravelType] = useState("star-map");
  // Connector / crossroad form
  const [count, setCount] = useState(1);
  const [routeType, setRouteType] = useState<string>("constellation path");
  const [tone, setTone] = useState("sweet");
  const [difficulty, setDifficulty] = useState("gentle");
  const [branchC, setBranchC] = useState("house");
  // Puzzle request form
  const [anchorKind, setAnchorKind] = useState("destination");
  const [anchorId, setAnchorId] = useState("garden");
  const [puzzleType, setPuzzleType] = useState("constellation navigation");
  const [purpose, setPurpose] = useState("");
  const [theme, setTheme] = useState("");
  const [duration, setDuration] = useState("2 minutes");
  const [reward, setReward] = useState("");
  const [mechanics, setMechanics] = useState("");
  const [notes, setNotes] = useState("");

  const svgRef = useRef<SVGSVGElement | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const panStart = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);
  const pinchStart = useRef<{ dist: number; k: number } | null>(null);
  const longPress = useRef<number | null>(null);

  const layout = useMemo(() => {
    const areas = [...new Set(DESTINATIONS.map((d) => d.area))];
    const pos = new Map<string, { x: number; y: number }>();
    const clusters: { area: string; x: number; y: number; w: number; h: number; stages: { stage: string; y: number }[] }[] = [];
    areas.forEach((area, ai) => {
      const stages = [...new Set(DESTINATIONS.filter((d) => d.area === area).map((d) => d.stage))];
      let maxY = 0;
      const stageLabels: { stage: string; y: number }[] = [];
      stages.forEach((stage, si) => {
        const dests = DESTINATIONS.filter((d) => d.area === area && d.stage === stage);
        const baseY = 90 + si * 340;
        stageLabels.push({ stage, y: baseY - 52 });
        dests.forEach((dest, di) => {
          const x = ai * 600 + 150 + (di % 2) * 270;
          const y = baseY + Math.floor(di / 2) * 150;
          pos.set(dest.id, { x, y });
          maxY = Math.max(maxY, y + 90);
        });
      });
      clusters.push({ area, x: ai * 600 + 24, y: 16, w: 552, h: maxY, stages: stageLabels });
    });
    return { pos, clusters, width: areas.length * 600, height: Math.max(...clusters.map((c) => c.h)) + 30 };
  }, []);

  const recordPos = (r: ProgressionRecord, idx: number) => {
    const a = layout.pos.get(r.fromDestination) ?? layout.pos.get(r.nextDestination) ?? { x: 150, y: 150 };
    const b = layout.pos.get(r.toDestination) ?? a;
    const t = 0.5;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const off = ((idx % 5) - 2) * 26;
    return {
      x: a.x + dx * t + (-dy / len) * off,
      y: a.y + dy * t + (dx / len) * off,
    };
  };

  const generated = records.filter((r) => r.kind !== "scene");
  const allEdges = [
    ...ROUTES.map((r) => ({
      ckey: `builtin:${r.from}>${r.to}`, from: r.from, to: r.to, custom: false,
      direction: "one-way", lockCondition: "progression order", travelType: "star-map", status: "ready",
    })),
    ...routes.map((r) => ({
      ckey: r.ckey, from: r.fromDestination, to: r.toDestination, custom: true,
      direction: r.direction, lockCondition: r.lockCondition,
      travelType: r.travelType, status: r.status,
    })),
  ];

  const pushUndo = (label: string, run: () => Promise<void>) =>
    setUndoStack((s) => [...s.slice(-19), { label, run }]);
  const undo = async () => {
    const last = undoStack[undoStack.length - 1];
    if (!last) return;
    setUndoStack((s) => s.slice(0, -1));
    setBusy(true);
    try {
      await last.run();
      await props.refresh();
      props.setNotice(`Undid: ${last.label}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Undo failed.");
    } finally { setBusy(false); }
  };

  const fit = () => {
    const el = svgRef.current;
    const w = el?.clientWidth ?? 360;
    const h = el?.clientHeight ?? 240;
    const k = Math.min(w / layout.width, h / layout.height) * 0.98;
    setView({ x: (w - layout.width * k) / 2, y: (h - layout.height * k) / 2, k });
  };
  const centreCurrent = () => {
    const dest = DESTINATIONS.find((d) => props.statusFor(d).startsWith("current"))
      ?? DESTINATIONS[0]!;
    const p = layout.pos.get(dest.id) ?? { x: 0, y: 0 };
    const el = svgRef.current;
    const w = el?.clientWidth ?? 360;
    const h = el?.clientHeight ?? 240;
    const k = Math.max(view.k, 0.75);
    setView({ x: w / 2 - p.x * k, y: h / 2 - p.y * k, k });
    setSelection({ kind: "destination", id: dest.id });
  };

  const showTooltip = (lines: string[]) => setTooltip(lines);
  const longPressProps = (lines: string[]) => ({
    onPointerDown: () => {
      if (longPress.current) window.clearTimeout(longPress.current);
      longPress.current = window.setTimeout(() => showTooltip(lines), 550);
    },
    onPointerUp: () => { if (longPress.current) window.clearTimeout(longPress.current); },
    onPointerLeave: () => { if (longPress.current) window.clearTimeout(longPress.current); },
  });

  const pickDestination = (destId: string) => {
    if (mode === "select") {
      setSelection({ kind: "destination", id: destId });
      props.onSelectDestination(destId);
      return;
    }
    if (mode === "puzzle") {
      setAnchorKind("destination");
      setAnchorId(destId);
      setPickA(destId);
      props.setNotice(`Puzzle anchor: ${destinationTitle(destId)}`);
      return;
    }
    if (!pickA || (pickA && pickB)) { setPickA(destId); setPickB(""); }
    else if (destId !== pickA) setPickB(destId);
  };

  const createRoute = async () => {
    if (!pickA || !pickB) { setError("Tap Destination A then Destination B on the map (or use the pickers)."); return; }
    setBusy(true); setError("");
    const ckey = `route-${Date.now()}`;
    try {
      await api.devSaveProgressionRoute({
        ckey, fromDestination: pickA, toDestination: pickB,
        direction, lockCondition, travelType, status: "ready",
      });
      pushUndo(`add Route ${destinationTitle(pickA)} → ${destinationTitle(pickB)}`,
        async () => { await api.devDeleteProgressionRoute({ ckey }); });
      await props.refresh();
      setSelection({ kind: "route", ckey, from: pickA, to: pickB, custom: true });
      props.setNotice(`Route added: ${destinationTitle(pickA)} → ${destinationTitle(pickB)} (${direction})`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Route creation failed.");
    } finally { setBusy(false); }
  };

  const insertScenes = async (kind: "connector" | "crossroad") => {
    const from = selection?.kind === "route" ? selection.from : pickA;
    const to = selection?.kind === "route" ? selection.to : pickB;
    if (!from || !to || from === to) {
      setError("Select a Route edge, or tap two Destinations, to insert Scenes along it.");
      return;
    }
    setBusy(true); setError("");
    try {
      const sortBase = generated.reduce((m, r) => Math.max(m, r.sortOrder), 0) + 10;
      const drafts = generateConnectorScenes({
        from, to, count: kind === "crossroad" ? 1 : count,
        routeType: kind === "crossroad" ? "crossroad" : routeType,
        tone, difficulty, palette: "pink-night", motion: "drift",
        branchC, sortBase, stamp: Date.now(),
      });
      for (const d of drafts) await api.devSaveProgressionScene(d);
      pushUndo(`insert ${drafts.length} ${kind} Scene(s)`, async () => {
        for (const d of drafts) await api.devDeleteProgressionScene({ ckey: d.ckey });
      });
      await props.refresh();
      const first = drafts[0]!;
      setSelection({ kind: "record", ckey: first.ckey });
      props.onSelectRecord(first.ckey);
      props.onPreviewRecord({ ...first, updatedAt: new Date().toISOString() });
      props.setNotice(`Inserted ${drafts.length} draft ${kind === "crossroad" ? "Crossroad" : "Connector Scene"}${drafts.length > 1 ? "s" : ""} on ${destinationTitle(from)} → ${destinationTitle(to)}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Insert failed.");
    } finally { setBusy(false); }
  };

  const requestPuzzle = async () => {
    const from = pickA || anchorId;
    const to = pickB || anchorId;
    setBusy(true); setError("");
    const ckey = `puzzle-req-${Date.now()}`;
    try {
      await api.devSaveProgressionScene({
        ckey, kind: "puzzle",
        title: `Puzzle request: ${theme.trim() || puzzleType} @ ${destinationTitle(anchorId)}`,
        purpose: purpose.trim() || `Requested ${puzzleType} puzzle anchored to ${anchorKind} ${anchorId}.`,
        openingText: theme.trim(),
        beats: mechanics.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 12),
        interaction: puzzleType, difficulty, tone, palette: "pink-night",
        motion: "heartbeat pulse", reward: reward.trim(),
        nextDestination: anchorId, fromDestination: from, toDestination: to,
        routeType: anchorKind, status: "requested",
        recipe: JSON.stringify({
          version: 1, seed: Date.now() % 100000, nodes: 5, decoys: 8, hue: 335,
          stars: puzzleType.includes("constellation"),
          anchorKind, anchorId, duration, notes,
        }),
        branches: [], sortOrder: generated.reduce((m, r) => Math.max(m, r.sortOrder), 0) + 10,
      });
      pushUndo("request puzzle", async () => { await api.devDeleteProgressionScene({ ckey }); });
      await props.refresh();
      setSelection({ kind: "record", ckey });
      props.onSelectRecord(ckey);
      props.setNotice(`Puzzle requested at ${destinationTitle(anchorId)} — status requested. Generate a playable draft from its editor.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Puzzle request failed.");
    } finally { setBusy(false); }
  };

  const selectedRoute = selection?.kind === "route"
    ? allEdges.find((e) => e.ckey === selection.ckey) : undefined;
  const routeSequence = selectedRoute
    ? generated.filter((r) =>
      (r.fromDestination === selectedRoute.from && r.toDestination === selectedRoute.to) ||
      (selectedRoute.direction === "two-way" &&
        r.fromDestination === selectedRoute.to && r.toDestination === selectedRoute.from))
      .sort((a, b) => a.sortOrder - b.sortOrder)
    : [];

  const saveRouteEdit = async () => {
    if (!selectedRoute) return;
    setBusy(true); setError("");
    const prev = routes.find((r) => r.ckey === selectedRoute.ckey);
    const ckey = selectedRoute.custom ? selectedRoute.ckey : `route-${Date.now()}`;
    try {
      await api.devSaveProgressionRoute({
        ckey, fromDestination: pickA || selectedRoute.from,
        toDestination: pickB || selectedRoute.to,
        direction, lockCondition, travelType, status: "ready",
      });
      pushUndo("edit Route", async () => {
        if (prev) await api.devSaveProgressionRoute({ ...prev, direction: prev.direction as "one-way" | "two-way", status: prev.status as "draft" | "ready" | "accepted" });
        else await api.devDeleteProgressionRoute({ ckey });
      });
      await props.refresh();
      props.setNotice("Route saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Route save failed.");
    } finally { setBusy(false); }
  };

  const deleteRoute = async () => {
    if (!selectedRoute?.custom) return;
    const prev = routes.find((r) => r.ckey === selectedRoute.ckey);
    setBusy(true);
    try {
      await api.devDeleteProgressionRoute({ ckey: selectedRoute.ckey });
      if (prev) pushUndo("delete Route", async () => {
        await api.devSaveProgressionRoute({ ...prev, direction: prev.direction as "one-way" | "two-way", status: prev.status as "draft" | "ready" | "accepted" });
      });
      await props.refresh();
      setSelection(null);
      props.setNotice("Route deleted (undo available).");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Route delete failed.");
    } finally { setBusy(false); }
  };

  const reorder = async (index: number, dir: -1 | 1) => {
    const a = routeSequence[index];
    const b = routeSequence[index + dir];
    if (!a || !b) return;
    setBusy(true);
    try {
      const saveRec = (r: ProgressionRecord, sortOrder: number) =>
        api.devSaveProgressionScene({
          ckey: r.ckey,
          kind: r.kind === "crossroad" ? "crossroad" : r.kind === "puzzle" ? "puzzle" : "connector",
          title: r.title, purpose: r.purpose, openingText: r.openingText, beats: r.beats,
          interaction: r.interaction, difficulty: r.difficulty, tone: r.tone,
          palette: r.palette, motion: r.motion, reward: r.reward,
          nextDestination: r.nextDestination, fromDestination: r.fromDestination,
          toDestination: r.toDestination, routeType: r.routeType,
          status: r.status as "requested" | "draft" | "ready" | "accepted",
          recipe: r.recipe, branches: r.branches, sortOrder,
        });
      await saveRec(a, b.sortOrder);
      await saveRec(b, a.sortOrder);
      pushUndo("reorder Route Scenes", async () => {
        await saveRec(a, a.sortOrder);
        await saveRec(b, b.sortOrder);
      });
      await props.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reorder failed.");
    } finally { setBusy(false); }
  };

  const onSvgPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [p1, p2] = [...pointers.current.values()];
      pinchStart.current = { dist: Math.hypot(p1!.x - p2!.x, p1!.y - p2!.y), k: view.k };
    } else {
      panStart.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false };
    }
  };
  const onSvgPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinchStart.current) {
      const [p1, p2] = [...pointers.current.values()];
      const dist = Math.hypot(p1!.x - p2!.x, p1!.y - p2!.y);
      const k = Math.min(2.2, Math.max(0.12, pinchStart.current.k * (dist / Math.max(1, pinchStart.current.dist))));
      setView((v) => ({ ...v, k }));
      return;
    }
    const pan = panStart.current;
    if (!pan) return;
    const dx = e.clientX - pan.x;
    const dy = e.clientY - pan.y;
    if (Math.hypot(dx, dy) > 4) pan.moved = true;
    if (pan.moved) setView((v) => ({ ...v, x: pan.vx + dx, y: pan.vy + dy }));
  };
  const onSvgPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchStart.current = null;
    panStart.current = null;
  };

  const destOptions = DESTINATIONS.map((d) => (
    <option key={d.id} value={d.id}>{d.title}</option>
  ));
  const modeBtn = (m: Mode, label: string) => (
    <button key={m} type="button" aria-pressed={mode === m}
      className={mode === m ? btnPink : btn}
      onClick={() => { setMode(m); setError(""); }}>
      {label}
    </button>
  );

  return (
    <div className="space-y-2" aria-label="Navigation graph and authoring tool">
      <div className="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="Navigation authoring toolbar">
        {modeBtn("select", "Select")}
        {modeBtn("route", "Add Route")}
        {modeBtn("connector", "Add Connector")}
        {modeBtn("crossroad", "Add Crossroad")}
        {modeBtn("puzzle", "Request Puzzle")}
        <span className="flex-1" />
        <button type="button" className={btn} onClick={fit}>Fit map</button>
        <button type="button" className={btn} onClick={centreCurrent}>Centre current</button>
        <button type="button" className={btn} aria-label="Zoom map in"
          onClick={() => setView((v) => ({ ...v, k: Math.min(2.2, v.k * 1.25) }))}>＋</button>
        <button type="button" className={btn} aria-label="Zoom map out"
          onClick={() => setView((v) => ({ ...v, k: Math.max(0.12, v.k / 1.25) }))}>－</button>
        <button type="button" className={btn} disabled={busy || undoStack.length === 0}
          aria-label={undoStack.length ? `Undo authoring: ${undoStack[undoStack.length - 1]!.label}` : "Undo authoring"}
          onClick={() => void undo()}>
          Undo{undoStack.length ? ` (${undoStack.length})` : ""}
        </button>
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold text-pink-100/85"
        aria-label="Map layer filters">
        {(Object.keys(filters) as (keyof typeof filters)[]).map((key) => (
          <label key={key} className="flex items-center gap-1">
            <input type="checkbox" checked={filters[key]}
              aria-label={`Show ${key} on map`}
              onChange={(e) => setFilters((f) => ({ ...f, [key]: e.target.checked }))} />
            {key}
          </label>
        ))}
        <span className="text-pink-300/80">
          ● Destination ◆ Scene ⬢ Connector ✕ Crossroad ★ Puzzle request · ring = status
        </span>
      </div>
      {(pickA || pickB) && mode !== "select" && (
        <p role="status" className="text-[11px] font-bold text-pink-200">
          A: {pickA ? destinationTitle(pickA) : "tap a Destination"} · B: {pickB ? destinationTitle(pickB) : "tap another"}
        </p>
      )}
      <div className="relative overflow-hidden rounded-2xl border border-pink-300/25 bg-[#08030a]">
        <svg ref={svgRef} role="application" aria-label="Navigation graph. Drag to pan, pinch or scroll to zoom, tap nodes and routes to select."
          className="block h-[46dvh] min-h-[220px] w-full touch-none select-none"
          onPointerDown={onSvgPointerDown} onPointerMove={onSvgPointerMove}
          onPointerUp={onSvgPointerUp} onPointerCancel={onSvgPointerUp}
          onWheel={(e) => setView((v) => ({ ...v, k: Math.min(2.2, Math.max(0.12, v.k * (e.deltaY < 0 ? 1.12 : 0.89))) }))}>
          <defs>
            <marker id="prog-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="#ff8fab" />
            </marker>
          </defs>
          <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
            {filters.areas && layout.clusters.map((c) => (
              <g key={c.area}>
                <rect x={c.x} y={c.y} width={c.w} height={c.h} rx={28}
                  fill="rgba(255,46,136,0.05)" stroke="rgba(255,143,171,0.4)" strokeWidth={2 / view.k} />
                <text x={c.x + 20} y={c.y + 30} fill="#ff8fab" fontSize={21} fontWeight={900}>
                  Area · {c.area}
                </text>
                {c.stages.map((s) => (
                  <text key={s.stage} x={c.x + 20} y={s.y} fill="rgba(255,214,240,0.75)" fontSize={16} fontWeight={700}>
                    Stage · {s.stage}
                  </text>
                ))}
              </g>
            ))}
            {allEdges.map((edge) => {
              const a = layout.pos.get(edge.from);
              const b = layout.pos.get(edge.to);
              if (!a || !b) return null;
              const selected = selection?.kind === "route" && selection.ckey === edge.ckey;
              return (
                <g key={edge.ckey}>
                  <line x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                    stroke="transparent" strokeWidth={26 / view.k}
                    role="button" tabIndex={0}
                    aria-label={`Route: ${destinationTitle(edge.from)} to ${destinationTitle(edge.to)}${edge.custom ? ", custom" : ""}`}
                    {...longPressProps([
                      `Route · ${destinationTitle(edge.from)} → ${destinationTitle(edge.to)}`,
                      `Direction: ${edge.direction} · lock: ${edge.lockCondition}`,
                      `Travel: ${edge.travelType} · status: ${edge.status}${edge.custom ? " · custom" : " · built-in"}`,
                    ])}
                    onClick={() => {
                      setSelection({ kind: "route", ckey: edge.ckey, from: edge.from, to: edge.to, custom: edge.custom });
                      setPickA(edge.from); setPickB(edge.to);
                      setDirection(edge.direction === "two-way" ? "two-way" : "one-way");
                      setLockCondition(edge.lockCondition);
                      setTravelType(edge.travelType);
                    }} />
                  <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} pointerEvents="none"
                    stroke={selected ? "#ffffff" : edge.custom ? "#38bdf8" : "rgba(255,143,171,0.55)"}
                    strokeWidth={(selected ? 4 : 2.2) / view.k}
                    strokeDasharray={edge.custom ? undefined : "7 6"}
                    markerEnd="url(#prog-arrow)"
                    markerStart={edge.direction === "two-way" ? "url(#prog-arrow)" : undefined} />
                </g>
              );
            })}
            {filters.destinations && DESTINATIONS
              .filter((d) => filters.planned || !d.planned)
              .map((dest) => {
                const p = layout.pos.get(dest.id)!;
                const status = props.statusFor(dest);
                const selected = selection?.kind === "destination" && selection.id === dest.id;
                const picked = pickA === dest.id || pickB === dest.id;
                return (
                  <g key={dest.id}>
                    {filters.scenes && dest.scenes.map((scene, i) => {
                      const ang = (i / Math.max(1, dest.scenes.length)) * Math.PI * 2 - Math.PI / 2;
                      const sx = p.x + Math.cos(ang) * 58;
                      const sy = p.y + Math.sin(ang) * 58;
                      const rec = records.find((r) => r.ckey === `scene:${scene.id}`);
                      return (
                        <g key={scene.id} role="button" tabIndex={0}
                          aria-label={`Scene: ${scene.title} at ${dest.title}`}
                          {...longPressProps([
                            `Scene · ${scene.title}`,
                            `Destination: ${dest.title} · ${dest.area} · ${dest.stage}`,
                            `Puzzle: ${scene.interaction} · Beats: ${scene.beats.join(" → ")}`,
                            rec ? `Refinement: ${rec.status}` : "Built-in Scene",
                          ])}
                          onClick={() => {
                            setSelection({ kind: "scene", destId: dest.id, sceneId: scene.id });
                            props.onSelectScene(dest.id, scene.id);
                          }}>
                          <rect x={sx - 11} y={sy - 11} width={22} height={22} rx={4}
                            transform={`rotate(45 ${sx} ${sy})`}
                            fill={scene.planned ? "#2e1065" : "#831843"}
                            stroke={STATUS_COLOUR[rec?.status ?? (scene.planned ? "planned" : "discovered")]}
                            strokeWidth={2.4 / view.k} />
                        </g>
                      );
                    })}
                    <g role="button" tabIndex={0}
                      aria-label={`Destination: ${dest.title}, status ${status}`}
                      {...longPressProps([
                        `Destination · ${dest.title}`,
                        `Area: ${dest.area} · Stage: ${dest.stage} · status: ${status}`,
                        dest.purpose,
                        `Scenes: ${dest.scenes.map((s) => s.title).join(" · ")}`,
                      ])}
                      onClick={() => pickDestination(dest.id)}>
                      <circle cx={p.x} cy={p.y} r={selected || picked ? 34 : 29}
                        fill={dest.planned ? "#1e1b4b" : "#500724"}
                        stroke={picked ? "#ffffff" : STATUS_COLOUR[status] ?? "#ff8fab"}
                        strokeWidth={(selected || picked ? 5 : 3.4) / view.k} />
                      <text x={p.x} y={p.y + 6} textAnchor="middle" fill="#fff0f7"
                        fontSize={19} fontWeight={900} pointerEvents="none">●</text>
                      <text x={p.x} y={p.y + 52} textAnchor="middle" fill="#ffe4f1"
                        fontSize={16} fontWeight={800} pointerEvents="none">
                        {dest.title.replace(/^The /, "")}
                      </text>
                      <text x={p.x} y={p.y + 71} textAnchor="middle" fill="rgba(255,214,240,0.7)"
                        fontSize={12.5} fontWeight={700} pointerEvents="none">{status}</text>
                    </g>
                  </g>
                );
              })}
            {generated
              .filter((r) =>
                (r.kind === "connector" && filters.connectors) ||
                (r.kind === "crossroad" && filters.crossroads) ||
                (r.kind === "puzzle" && filters.requested) ||
                (r.status === "requested" && filters.requested))
              .map((r, i) => {
                const p = recordPos(r, i);
                const selected = selection?.kind === "record" && selection.ckey === r.ckey;
                const colour = STATUS_COLOUR[r.status] ?? "#facc15";
                return (
                  <g key={r.ckey} role="button" tabIndex={0}
                    aria-label={`${r.kind === "crossroad" ? "Crossroad" : r.kind === "puzzle" ? "Requested puzzle" : "Connector Scene"}: ${r.title}, status ${r.status}`}
                    {...longPressProps([
                      `${r.kind === "crossroad" ? "Crossroad" : r.kind === "puzzle" ? "Requested Puzzle Scene" : "Connector Scene"} · ${r.title}`,
                      `Route: ${destinationTitle(r.fromDestination)} → ${destinationTitle(r.toDestination)} · ${r.routeType}`,
                      `Status: ${r.status} · ${r.tone} · ${r.difficulty} · ${r.interaction}`,
                      r.purpose,
                      r.branches.length ? `Branches: ${r.branches.map(destinationTitle).join(" · ")}` : `Reward: ${r.reward}`,
                    ])}
                    onClick={() => {
                      setSelection({ kind: "record", ckey: r.ckey });
                      props.onSelectRecord(r.ckey);
                    }}>
                    {r.kind === "crossroad" ? (
                      <>
                        <rect x={p.x - 20} y={p.y - 20} width={40} height={40} rx={7}
                          transform={`rotate(45 ${p.x} ${p.y})`}
                          fill="#3b0764" stroke={colour} strokeWidth={(selected ? 5 : 3.2) / view.k} />
                        <text x={p.x} y={p.y + 7} textAnchor="middle" fill="#fff" fontSize={20} fontWeight={900} pointerEvents="none">✕</text>
                      </>
                    ) : r.kind === "puzzle" ? (
                      <>
                        <circle cx={p.x} cy={p.y} r={selected ? 25 : 21} fill="#4c0519"
                          stroke={colour} strokeWidth={(selected ? 5 : 3.2) / view.k} />
                        <text x={p.x} y={p.y + 8} textAnchor="middle" fill="#fff" fontSize={22} pointerEvents="none">★</text>
                      </>
                    ) : (
                      <>
                        <polygon
                          points={Array.from({ length: 6 }, (_, k) => {
                            const ang = (k / 6) * Math.PI * 2;
                            const rr = selected ? 26 : 22;
                            return `${p.x + Math.cos(ang) * rr},${p.y + Math.sin(ang) * rr}`;
                          }).join(" ")}
                          fill="#082f49" stroke={colour} strokeWidth={(selected ? 5 : 3.2) / view.k} />
                        <text x={p.x} y={p.y + 7} textAnchor="middle" fill="#fff" fontSize={17} fontWeight={900} pointerEvents="none">⬢</text>
                      </>
                    )}
                    <text x={p.x} y={p.y + 42} textAnchor="middle" fill="#ffe4f1"
                      fontSize={12.5} fontWeight={700} pointerEvents="none">
                      {r.status}
                    </text>
                  </g>
                );
              })}
          </g>
        </svg>
        {tooltip.length > 0 && (
          <div role="dialog" aria-label="Map node details"
            className="absolute left-2 top-2 z-10 max-w-[86%] rounded-2xl bg-black/92 p-3 text-xs leading-relaxed text-pink-50 shadow-2xl">
            {tooltip.map((line, i) => (
              <p key={i} className={i === 0 ? "font-black text-pink-300" : ""}>{line}</p>
            ))}
            <button type="button" className={`${btn} mt-2`} onClick={() => setTooltip([])}>
              Close details
            </button>
          </div>
        )}
      </div>
      {error && <p role="alert" className="text-xs font-bold text-red-300">{error}</p>}

      {mode !== "select" && (
        <div className="grid gap-2 sm:grid-cols-2" aria-label="Authoring form">
          <label className={labelCls}>Destination A
            <select aria-label="Authoring destination A" className={inputCls} value={pickA}
              onChange={(e) => setPickA(e.target.value)}>
              <option value="">Tap map or pick…</option>{destOptions}
            </select>
          </label>
          <label className={labelCls}>Destination B
            <select aria-label="Authoring destination B" className={inputCls} value={pickB}
              onChange={(e) => setPickB(e.target.value)}>
              <option value="">Tap map or pick…</option>{destOptions}
            </select>
          </label>
          {(mode === "route" || selectedRoute) && (
            <>
              <label className={labelCls}>Direction
                <select aria-label="Route direction" className={inputCls} value={direction}
                  onChange={(e) => setDirection(e.target.value as "one-way" | "two-way")}>
                  <option value="one-way">one-way</option>
                  <option value="two-way">two-way</option>
                </select>
              </label>
              <label className={labelCls}>Lock condition
                <select aria-label="Route lock condition" className={inputCls} value={lockCondition}
                  onChange={(e) => setLockCondition(e.target.value)}>
                  {[...new Set([lockCondition, ...LOCK_CONDITIONS])].map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>
              <label className={labelCls}>Travel type
                <select aria-label="Route travel type" className={inputCls} value={travelType}
                  onChange={(e) => setTravelType(e.target.value)}>
                  {TRAVEL_TYPES.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>
            </>
          )}
          {(mode === "connector" || mode === "crossroad") && (
            <>
              {mode === "connector" && (
                <>
                  <label className={labelCls}>Connector count
                    <select aria-label="Insert connector count" className={inputCls} value={count}
                      onChange={(e) => setCount(Number(e.target.value))}>
                      {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </label>
                  <label className={labelCls}>Connector type
                    <select aria-label="Insert connector type" className={inputCls} value={routeType}
                      onChange={(e) => setRouteType(e.target.value)}>
                      {ROUTE_TYPES.filter((r) => r !== "crossroad").map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </label>
                </>
              )}
              {mode === "crossroad" && (
                <label className={labelCls}>Third branch Destination
                  <select aria-label="Crossroad branch destination" className={inputCls} value={branchC}
                    onChange={(e) => setBranchC(e.target.value)}>{destOptions}</select>
                </label>
              )}
              <label className={labelCls}>Tone
                <select aria-label="Authoring tone" className={inputCls} value={tone}
                  onChange={(e) => setTone(e.target.value)}>
                  {TONES.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>
              <label className={labelCls}>Difficulty
                <select aria-label="Authoring difficulty" className={inputCls} value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}>
                  {DIFFICULTIES.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>
            </>
          )}
          {mode === "puzzle" && (
            <>
              <label className={labelCls}>Anchor kind
                <select aria-label="Puzzle anchor kind" className={inputCls} value={anchorKind}
                  onChange={(e) => setAnchorKind(e.target.value)}>
                  {["area", "stage", "destination", "scene", "route", "crossroad", "between destinations"]
                    .map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>
              <label className={labelCls}>Anchor Destination / place
                <select aria-label="Puzzle anchor destination" className={inputCls} value={anchorId}
                  onChange={(e) => { setAnchorId(e.target.value); setPickA(e.target.value); }}>
                  {destOptions}
                </select>
              </label>
              <label className={labelCls}>Puzzle type
                <select aria-label="Requested puzzle type" className={inputCls} value={puzzleType}
                  onChange={(e) => setPuzzleType(e.target.value)}>
                  {PUZZLE_TYPES.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>
              <label className={labelCls}>Theme / opening text
                <input {...FIELDS.devSaveProgressionScene.openingText} aria-label="Puzzle theme"
                  className={inputCls} value={theme} onChange={(e) => setTheme(e.target.value)} />
              </label>
              <label className={`${labelCls} sm:col-span-2`}>Purpose
                <textarea {...FIELDS.devSaveProgressionScene.purpose} aria-label="Puzzle purpose"
                  className={inputCls} rows={2} value={purpose} onChange={(e) => setPurpose(e.target.value)} />
              </label>
              <label className={labelCls}>Tone
                <select aria-label="Puzzle tone" className={inputCls} value={tone}
                  onChange={(e) => setTone(e.target.value)}>
                  {TONES.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>
              <label className={labelCls}>Difficulty
                <select aria-label="Puzzle difficulty" className={inputCls} value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}>
                  {DIFFICULTIES.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>
              <label className={labelCls}>Duration
                <input aria-label="Puzzle duration" className={inputCls} value={duration}
                  onChange={(e) => setDuration(e.target.value)} />
              </label>
              <label className={labelCls}>Reward
                <input {...FIELDS.devSaveProgressionScene.reward} aria-label="Puzzle reward"
                  className={inputCls} value={reward} onChange={(e) => setReward(e.target.value)} />
              </label>
              <label className={`${labelCls} sm:col-span-2`}>Required mechanics / Beats (one per line)
                <textarea aria-label="Puzzle required mechanics" className={inputCls} rows={3}
                  value={mechanics} onChange={(e) => setMechanics(e.target.value)} />
              </label>
              <label className={`${labelCls} sm:col-span-2`}>Notes
                <textarea aria-label="Puzzle notes" className={inputCls} rows={2}
                  value={notes} onChange={(e) => setNotes(e.target.value)} />
              </label>
            </>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {mode === "route" && (
          <button type="button" className={btnPink} disabled={busy} onClick={() => void createRoute()}>
            Create Route A → B
          </button>
        )}
        {mode === "connector" && (
          <button type="button" className={btnPink} disabled={busy} onClick={() => void insertScenes("connector")}>
            Insert Connector Scene(s)
          </button>
        )}
        {mode === "crossroad" && (
          <button type="button" className={btnPink} disabled={busy} onClick={() => void insertScenes("crossroad")}>
            Insert Crossroad
          </button>
        )}
        {mode === "puzzle" && (
          <button type="button" className={btnPink} disabled={busy} onClick={() => void requestPuzzle()}>
            Request Puzzle Scene here
          </button>
        )}
      </div>

      {selectedRoute && (
        <div className="space-y-2 rounded-2xl bg-white/[0.05] p-3 text-xs" aria-label="Route editor">
          <p>
            <span className="font-black text-pink-300">Route editor</span> ·{" "}
            {destinationTitle(selectedRoute.from)} → {destinationTitle(selectedRoute.to)} ·{" "}
            {selectedRoute.custom ? "custom Route" : "built-in Route (saving creates a custom overlay)"} ·{" "}
            {selectedRoute.direction} · lock: {selectedRoute.lockCondition} · travel: {selectedRoute.travelType}
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            <label className={labelCls}>Direction
              <select aria-label="Edit route direction" className={inputCls} value={direction}
                onChange={(e) => setDirection(e.target.value as "one-way" | "two-way")}>
                <option value="one-way">one-way</option><option value="two-way">two-way</option>
              </select>
            </label>
            <label className={labelCls}>Lock condition
              <select aria-label="Edit route lock condition" className={inputCls} value={lockCondition}
                onChange={(e) => setLockCondition(e.target.value)}>
                {[...new Set([lockCondition, ...LOCK_CONDITIONS])].map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </label>
            <label className={labelCls}>Travel type
              <select aria-label="Edit route travel type" className={inputCls} value={travelType}
                onChange={(e) => setTravelType(e.target.value)}>
                {TRAVEL_TYPES.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </label>
          </div>
          <div>
            <p className="mb-1 font-bold text-pink-300">
              Connector / Crossroad / Puzzle sequence on this Route ({routeSequence.length})
            </p>
            {routeSequence.length === 0
              ? <p className="text-pink-200/75">None inserted yet — Add Connector or Add Crossroad with this Route selected.</p>
              : (
                <ol className="space-y-1">
                  {routeSequence.map((r, i) => (
                    <li key={r.ckey} className="flex flex-wrap items-center gap-1.5 rounded-xl bg-black/35 p-2">
                      <span className="min-w-0 flex-1">
                        {i + 1}. {r.kind} · {r.title} · {r.status}
                      </span>
                      <button type="button" className={btn} disabled={busy || i === 0}
                        aria-label={`Move ${r.title} earlier on route`}
                        onClick={() => void reorder(i, -1)}>↑</button>
                      <button type="button" className={btn} disabled={busy || i === routeSequence.length - 1}
                        aria-label={`Move ${r.title} later on route`}
                        onClick={() => void reorder(i, 1)}>↓</button>
                      <button type="button" className={btn}
                        onClick={() => { props.onSelectRecord(r.ckey); props.onPreviewRecord(r); }}>
                        Preview
                      </button>
                      {r.kind === "puzzle" && r.status === "requested" && (
                        <button type="button" className={btn} disabled={busy}
                          onClick={async () => {
                            const gen = puzzleDraftFromRequest(r, Date.now());
                            await api.devSaveProgressionScene(gen);
                            pushUndo("generate puzzle draft", async () => {
                              await api.devDeleteProgressionScene({ ckey: gen.ckey });
                            });
                            await props.refresh();
                            props.onSelectRecord(gen.ckey);
                            props.onPreviewRecord({ ...gen, updatedAt: new Date().toISOString() });
                          }}>
                          Generate playable draft
                        </button>
                      )}
                    </li>
                  ))}
                </ol>
              )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className={btnPink} disabled={busy} onClick={() => void saveRouteEdit()}>
              Save Route
            </button>
            <button type="button" className={btn} disabled={busy}
              onClick={() => { setMode("connector"); setPickA(selectedRoute.from); setPickB(selectedRoute.to); }}>
              Insert Connector here
            </button>
            <button type="button" className={btn} disabled={busy}
              onClick={() => { setMode("crossroad"); setPickA(selectedRoute.from); setPickB(selectedRoute.to); }}>
              Insert Crossroad here
            </button>
            {selectedRoute.custom && (
              <button type="button" className={btn} disabled={busy} onClick={() => void deleteRoute()}>
                Delete Route
              </button>
            )}
          </div>
        </div>
      )}
      <p className="text-[11px] text-pink-200/70">
        Journey, Tree and Graph stay in sync: selecting here selects everywhere
        and opens its editor below. Drafts/requested never affect Riss; accepted Connector, Crossroad
        and Puzzle Scenes play on their Route during travel.
      </p>
    </div>
  );
}
