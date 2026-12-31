import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";

/**
 * Recipient activity telemetry (Dayne, 2027-01-01) + the
 * owner-only dashboard that reads it, shown in the Gardener's
 * Journal.
 *
 * Privacy: ILY gameplay activity only. Recording pauses while
 * any overlay or dev surface is open (the caller gates
 * `enabled`), tap coordinates are bucketed into a 20x32 grid
 * before anything is sent, and the server derives
 * owner-vs-recipient from the verified viewer — no muse ids
 * and no answer text. The one exception is a lander response
 * she explicitly sends with the Respond button (stored in
 * lander_responses, journal-logged for ILY Activity). The
 * broken-heart lander runs this same hook (scene
 * "broken-heart") so lander visits/taps are tracked too.
 * Flushes batch every 4s (heartbeat included, so active
 * sessions stay live), on hide, and on pagehide.
 */

export const TELEMETRY_GRID_X = 20;

/* GitHub Pages copy has no Space backend: it reports the same
   anonymous payload to the telemetry relay ILY Activity reads
   (CORS pinned to gemquota.github.io). Scene/progress/taps
   only — never identity or free text. */
const TELEMETRY_RELAY_URL = "https://ily-telemetry.vercel.app/api/telemetry";
export const IS_PUBLIC_PAGES = typeof window !== "undefined" &&
  window.location.hostname.endsWith(".github.io");

async function postToRelay(payload: Record<string, unknown>): Promise<void> {
  const res = await fetch(TELEMETRY_RELAY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  });
  if (!res.ok) throw new Error(`telemetry relay answered HTTP ${res.status}`);
}

/** Public-link lander response: preset choice key only, via the
 *  relay timeline ILY Activity shows (progress
 *  "responded-<key>"; the relay strips punctuation). Free
 *  text never goes to
 *  the public relay — "Other:" text saves only in the Space. */
export async function reportResponseToRelay(choiceKey: string): Promise<void> {
  await postToRelay({
    sessionId: sessionId(),
    scene: "broken-heart",
    progress: `responded-${choiceKey}`,
    tapDelta: 0,
    cells: [],
  });
}
export const TELEMETRY_GRID_Y = 32;

interface PendingCell { scene: string; cellX: number; cellY: number; count: number }

function sessionId(): string {
  try {
    const existing = window.sessionStorage.getItem("ily-telemetry-session");
    if (existing) return existing;
    const id = typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    window.sessionStorage.setItem("ily-telemetry-session", id);
    return id;
  } catch {
    return `s-${Date.now().toString(36)}-ephemeral`;
  }
}

export function useRecipientTelemetry(args: {
  /** Gameplay surface is showing (no overlay/dev/bench). */
  enabled: boolean;
  scene: string;
  progress: string;
}) {
  const stateRef = useRef(args);
  stateRef.current = args;
  const pendingRef = useRef<{ taps: number; cells: Map<string, PendingCell> }>({
    taps: 0, cells: new Map(),
  });
  const idRef = useRef<string | null>(null);

  useEffect(() => {
    const flush = () => {
      if (!stateRef.current.enabled && pendingRef.current.taps === 0) return;
      idRef.current ??= sessionId();
      const pending = pendingRef.current;
      pendingRef.current = { taps: 0, cells: new Map() };
      const payload = {
        sessionId: idRef.current,
        scene: stateRef.current.scene,
        progress: stateRef.current.progress,
        tapDelta: Math.min(1000, pending.taps),
        cells: [...pending.cells.values()].slice(0, 256),
      };
      void (IS_PUBLIC_PAGES
        ? postToRelay(payload)
        : api.recordTelemetry(payload)
      ).catch(() => {
        // Keep the counts for the next flush; telemetry must
        // never interrupt play.
        pendingRef.current.taps += pending.taps;
        for (const cell of pending.cells.values()) {
          const key = `${cell.scene}|${cell.cellX}|${cell.cellY}`;
          const existing = pendingRef.current.cells.get(key);
          if (existing) existing.count += cell.count;
          else pendingRef.current.cells.set(key, cell);
        }
      });
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!stateRef.current.enabled || e.button !== 0) return;
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const cellX = Math.min(TELEMETRY_GRID_X - 1,
        Math.max(0, Math.floor((e.clientX / w) * TELEMETRY_GRID_X)));
      const cellY = Math.min(TELEMETRY_GRID_Y - 1,
        Math.max(0, Math.floor((e.clientY / h) * TELEMETRY_GRID_Y)));
      const scene = stateRef.current.scene;
      const key = `${scene}|${cellX}|${cellY}`;
      const existing = pendingRef.current.cells.get(key);
      if (existing) existing.count += 1;
      else pendingRef.current.cells.set(key, { scene, cellX, cellY, count: 1 });
      pendingRef.current.taps += 1;
    };
    const onVisibility = () => { if (document.hidden) flush(); };
    window.addEventListener("pointerdown", onPointerDown, { capture: true, passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    const timer = window.setInterval(flush, 4000);
    flush();
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, { capture: true });
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
      window.clearInterval(timer);
    };
  }, []);
}

function ago(iso: string | null, nowIso: string | undefined): string {
  if (!iso) return "never";
  const then = new Date(iso).getTime();
  const now = nowIso ? new Date(nowIso).getTime() : Date.now();
  const sec = Math.max(0, Math.round((now - then) / 1000));
  if (sec < 60) return `${sec}s ago`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
  return `${Math.floor(sec / 86400)}d ago`;
}

/** Owner-only dashboard section (rendered inside the journal). */
export function TelemetryDashboard() {
  const telemetry = useQuery({
    queryKey: ["telemetry"],
    queryFn: () => api.getTelemetry({}),
    refetchInterval: 10_000,
  });
  const [sceneFilter, setSceneFilter] = useState("all");
  const data = telemetry.data;
  const scenes = [...new Set((data?.heatmap ?? []).map((c) => c.scene))].sort();
  const cells = (data?.heatmap ?? [])
    .filter((c) => sceneFilter === "all" || c.scene === sceneFilter);
  const byCell = new Map<string, number>();
  for (const c of cells) {
    const key = `${c.cellX}|${c.cellY}`;
    byCell.set(key, (byCell.get(key) ?? 0) + c.tapCount);
  }
  const maxCell = Math.max(1, ...byCell.values());

  return (
    <section aria-label="Recipient activity" className="mb-6">
      <h3 className="font-display mb-2 text-lg font-bold text-white">
        Recipient activity
      </h3>
      {telemetry.isPending && (
        <p className="text-sm font-semibold text-pink-300">Listening for heartbeats…</p>
      )}
      {telemetry.error && (
        <p className="text-sm font-semibold text-pink-300">
          Activity would not load: {telemetry.error.message}
        </p>
      )}
      {data && (
        <>
          <div className="mb-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
            {[
              ["Active now", String(data.activeRecipientSessions)],
              ["Sessions", String(data.recipientSessions)],
              ["Recipient taps", String(data.recipientTaps)],
              ["Last activity", ago(data.lastRecipientActivityAt, data.now)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-white/[0.05] px-3 py-2.5">
                <span className="block font-display text-xl font-black tabular-nums text-pink-50">
                  {value}
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wide text-pink-300">
                  {label}
                </span>
              </div>
            ))}
          </div>

          <p className="mb-3 rounded-2xl bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-pink-100">
            <span className="font-bold text-pink-50">Her saved state: </span>
            {data.recipientSavedState.checkpoint
              ? `Surgery complete · astral ${Math.round(data.recipientSavedState.astralProgress)}/160`
              : `opening approach ${Math.round(data.recipientSavedState.approachProgress)}/360`}
            {` · beat ${data.recipientSavedState.beat} · house room ${data.recipientSavedState.houseRoom}/9`}
            {` · ${data.recipientSavedState.answers} answers · ${data.recipientSavedState.coupons} coupons`}
            {data.recipientSavedState.prismUnlocked ? " · Prism found" : " · Prism unfound"}
            {data.recipientSavedState.updatedAt
              ? ` · saved ${ago(data.recipientSavedState.updatedAt, data.now)}`
              : " · not started (red dot)"}
          </p>

          <ul className="mb-3 space-y-1.5">
            {data.sessions.length === 0 && (
              <li className="text-sm font-semibold text-pink-300">
                No gameplay sessions recorded yet.
              </li>
            )}
            {data.sessions.slice(0, 12).map((s, i) => (
              <li key={`${s.startedAt}-${i}`}
                className="flex flex-wrap items-baseline gap-x-2 rounded-2xl bg-white/[0.05] px-4 py-2.5 text-sm">
                <span aria-hidden="true"
                  className={`inline-block h-2 w-2 rounded-full ${s.active ? "bg-emerald-300" : "bg-white/25"}`} />
                <span className="font-bold text-pink-50">
                  {s.viewerKind === "owner" ? "Dayne" : "Recipient"}
                </span>
                <span className="font-medium text-pink-100">
                  {s.scene || "—"}{s.progress ? ` · ${s.progress}` : ""}
                </span>
                <span className="ml-auto text-xs font-semibold text-pink-300">
                  {s.tapCount} taps · {ago(s.lastSeenAt, data.now)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mb-2 flex items-center gap-2">
            <h4 className="font-display text-base font-bold text-white">Tap heatmap</h4>
            <label className="ml-auto text-xs font-bold text-pink-300">
              Scene{" "}
              <select aria-label="Heatmap scene" value={sceneFilter}
                onChange={(e) => setSceneFilter(e.target.value)}
                className="rounded-full bg-white/10 px-2 py-1 text-xs font-bold text-pink-50">
                <option value="all">all scenes</option>
                {scenes.map((scene) => (
                  <option key={scene} value={scene}>{scene}</option>
                ))}
              </select>
            </label>
          </div>
          <div role="img"
            aria-label={`Tap heatmap, ${cells.reduce((n, c) => n + c.tapCount, 0)} recipient taps${sceneFilter === "all" ? "" : ` in ${sceneFilter}`}`}
            className="mx-auto grid w-full max-w-[240px] overflow-hidden rounded-2xl bg-black/60"
            style={{
              gridTemplateColumns: `repeat(${TELEMETRY_GRID_X}, 1fr)`,
              aspectRatio: `${TELEMETRY_GRID_X} / ${TELEMETRY_GRID_Y}`,
            }}>
            {Array.from({ length: TELEMETRY_GRID_X * TELEMETRY_GRID_Y }, (_, i) => {
              const x = i % TELEMETRY_GRID_X;
              const y = Math.floor(i / TELEMETRY_GRID_X);
              const count = byCell.get(`${x}|${y}`) ?? 0;
              const heat = count === 0 ? 0 : 0.15 + 0.85 * (count / maxCell);
              return (
                <span key={i} aria-hidden="true"
                  style={{ background: `rgba(255,46,136,${heat.toFixed(3)})` }} />
              );
            })}
          </div>
          <h4 className="font-display mb-2 mt-5 text-base font-bold text-white">
            Lander responses
          </h4>
          {data.responses.length === 0 ? (
            <p className="text-sm font-semibold text-pink-300">
              No responses saved yet.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {data.responses.map((r, i) => (
                <li key={`${r.createdAt}-${i}`}
                  className="rounded-2xl bg-white/[0.05] px-4 py-2.5 text-sm">
                  <span className="font-bold text-pink-50">
                    {r.viewerKind === "owner" ? "Dayne (test)" : "Recipient"}
                  </span>{" "}
                  <span className="font-medium text-pink-100">
                    “{r.text || r.label}”
                  </span>{" "}
                  <span className="text-xs font-semibold text-pink-300">
                    {ago(r.createdAt, data.now)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs font-medium text-pink-300">
            Scene, progress, tap count and bucketed tap positions,
            including the broken-heart lander. Nothing is recorded
            while overlays are open.
          </p>
        </>
      )}
    </section>
  );
}
