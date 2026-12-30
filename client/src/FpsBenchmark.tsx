import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Owner Dev FPS benchmark (Dayne: "do a benchmark on fps").
 *
 * Six scripted loads run against the real scenes, full-screen
 * (the Dev drawer closes so the scene is not scaled to 70%):
 * idle pink room, dark-room tapping at 6/s, dark-room saturated
 * at 18/s (particle/ripple caps, combo full), astral at 6/s,
 * Wonderland at 6/s, and the WebGL explosion looped. Taps are
 * synthetic clicks (detail 1, golden-angle spiral around the
 * target centre) dispatched straight at the scene's tap surface,
 * so they take the exact scoring/FX path a finger tap takes.
 *
 * Frame times are raw requestAnimationFrame deltas recorded
 * during a 5s measure window after 0.4s settle + 1s warmup
 * (taps already running through warmup, so particle systems are
 * at steady state). Stats: avg fps, mean/median/p95/p99 frame
 * ms, 1% low fps, worst frame, dropped frames against the
 * estimated refresh interval, jank counts, and render scale
 * (canvas backing store vs CSS size, sampled through the run).
 * The full report, raw deltas included, is copyable JSON.
 *
 * Sandboxed state: App's bench control suppresses every
 * persistence path while a run is live (approach/astral/chain
 * saves, Shimmer credit, checkpoint, dev journal log), snapshots
 * all ily-* localStorage keys and restores them afterwards, and
 * restores the pre-run scene. Wonderland starts from progress 0
 * in a remounted instance. The tap combo is session-only and is
 * left to decay. Vibration is stubbed for the run so scripted
 * taps cannot buzz the phone.
 */

export interface FpsBenchControl {
  /** Snapshot local state, suppress persistence, close Dev. */
  begin: () => void;
  /** Restore local state + pre-run scene, reopen Dev. */
  end: () => void;
  /** Jump to a benchmark scene (wonderland remounts fresh). */
  jump: (scene: string) => void;
}

const SETTLE_MS = 400;
const WARMUP_MS = 1000;
const MEASURE_MS = 5000;
const LOAD_MS = SETTLE_MS + WARMUP_MS + MEASURE_MS;

interface BenchLoad {
  id: string;
  label: string;
  scene: string;
  tapsPerSec: number;
  /** Tap surface selector; also the scene-mounted probe. */
  selector: string;
  /** Re-jump interval for timed scenes (explosion). */
  retriggerMs?: number;
}

const LOADS: BenchLoad[] = [
  {
    id: "idle", label: "Idle — pink room, no taps", scene: "room",
    tapsPerSec: 0, selector: "[data-approach-progress]",
  },
  {
    id: "tapping", label: "Tapping — dark room, 6 taps/s", scene: "circle",
    tapsPerSec: 6, selector: "[data-approach-progress]",
  },
  {
    id: "saturated", label: "Saturated — dark room, 18 taps/s", scene: "circle",
    tapsPerSec: 18, selector: "[data-approach-progress]",
  },
  {
    id: "astral", label: "Astral — 6 taps/s", scene: "astral",
    tapsPerSec: 6, selector: "[data-astral-step]",
  },
  {
    id: "wonderland", label: "Wonderland — 6 taps/s", scene: "wonderland",
    tapsPerSec: 6, selector: '[data-tapper-theme="wonderland"]',
  },
  {
    id: "explosion", label: "Explosion — shader loop", scene: "explosion",
    tapsPerSec: 0, selector: "canvas[data-renderer]", retriggerMs: 1900,
  },
];

export interface FrameStats {
  frames: number;
  durationMs: number;
  avgFps: number;
  meanMs: number;
  medianMs: number;
  p95Ms: number;
  p99Ms: number;
  /** Mean fps of the worst 1% of frames. */
  low1Fps: number;
  worstMs: number;
  /** 1000 / median delta: the display refresh estimate. */
  refreshHzEst: number;
  /** Whole refresh intervals skipped, summed over all frames. */
  droppedFrames: number;
  over16_7Ms: number;
  over33_3Ms: number;
  over50Ms: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Frame-time statistics from raw rAF deltas (ms). */
export function frameStats(deltasMs: number[]): FrameStats | null {
  const deltas = deltasMs.filter((d) => Number.isFinite(d) && d > 0);
  if (deltas.length === 0) return null;
  const sorted = [...deltas].sort((a, b) => a - b);
  const n = sorted.length;
  const durationMs = deltas.reduce((sum, d) => sum + d, 0);
  const meanMs = durationMs / n;
  const percentile = (p: number) =>
    sorted[Math.min(n - 1, Math.max(0, Math.ceil((p / 100) * n) - 1))]!;
  const medianMs = percentile(50);
  const worstCount = Math.max(1, Math.ceil(0.01 * n));
  const worstMeanMs =
    sorted.slice(n - worstCount).reduce((sum, d) => sum + d, 0) / worstCount;
  const droppedFrames = medianMs > 0
    ? deltas.reduce(
        (sum, d) => sum + Math.max(0, Math.round(d / medianMs) - 1), 0)
    : 0;
  return {
    frames: n,
    durationMs: round2(durationMs),
    avgFps: round2(1000 / meanMs),
    meanMs: round2(meanMs),
    medianMs: round2(medianMs),
    p95Ms: round2(percentile(95)),
    p99Ms: round2(percentile(99)),
    low1Fps: round2(1000 / worstMeanMs),
    worstMs: round2(sorted[n - 1]!),
    refreshHzEst: round2(1000 / medianMs),
    droppedFrames,
    over16_7Ms: deltas.filter((d) => d > 16.7).length,
    over33_3Ms: deltas.filter((d) => d > 33.3).length,
    over50Ms: deltas.filter((d) => d > 50).length,
  };
}

interface CanvasSample {
  canvasCount: number;
  /** Backing-store px per CSS px of the largest canvas. */
  largestScale: number;
  largestBacking: [number, number];
  largestClient: [number, number];
  totalBackingMegapixels: number;
  renderer: string | null;
  sceneScale: string | null;
}

function sampleCanvases(): CanvasSample {
  const canvases = Array.from(document.querySelectorAll("canvas"))
    .filter((c) => c.clientWidth > 0 && c.width > 0);
  const largest = canvases.reduce<HTMLCanvasElement | null>(
    (best, c) =>
      best === null || c.width * c.height > best.width * best.height
        ? c
        : best,
    null,
  );
  const shader = document.querySelector("canvas[data-renderer]");
  return {
    canvasCount: canvases.length,
    largestScale: largest
      ? round2(largest.width / largest.clientWidth)
      : 0,
    largestBacking: largest ? [largest.width, largest.height] : [0, 0],
    largestClient: largest
      ? [largest.clientWidth, largest.clientHeight]
      : [0, 0],
    totalBackingMegapixels: round2(
      canvases.reduce((sum, c) => sum + c.width * c.height, 0) / 1_000_000,
    ),
    renderer: shader?.getAttribute("data-renderer") ?? null,
    sceneScale:
      document.querySelector("[data-scene-scale]")
        ?.getAttribute("data-scene-scale") ?? null,
  };
}

interface LoadResult {
  id: string;
  label: string;
  scene: string;
  tapsPerSec: number;
  tapsDispatched: number;
  /** Scene re-jumps (progress guard / explosion loop). */
  retriggers: number;
  partial: boolean;
  error: string | null;
  /** Deltas over 500ms (tab hidden etc.), excluded from stats. */
  excludedLongDeltas: number;
  stats: FrameStats | null;
  renderScale: {
    minLargestScale: number;
    maxLargestScale: number;
    final: CanvasSample;
  };
  rawDeltasMs: number[];
}

interface RunMeta {
  at: string;
  userAgent: string;
  viewport: { width: number; height: number; devicePixelRatio: number };
  soundOn: boolean;
}

function buildReport(meta: RunMeta, results: LoadResult[]): string {
  return JSON.stringify(
    {
      tool: "ILY FPS benchmark",
      version: 1,
      at: meta.at,
      userAgent: meta.userAgent,
      viewport: meta.viewport,
      soundOn: meta.soundOn,
      config: {
        settleMs: SETTLE_MS,
        warmupMs: WARMUP_MS,
        measureMs: MEASURE_MS,
        tapMethod:
          "synthetic click (detail 1) on the scene tap surface, " +
          "golden-angle spiral around the target centre",
        loads: LOADS.map((l) => ({
          id: l.id, scene: l.scene, tapsPerSec: l.tapsPerSec,
        })),
      },
      sandbox:
        "persistence suppressed (approach/astral/chain saves, " +
        "Shimmer credit, checkpoint, dev log); ily-* localStorage " +
        "snapshotted and restored; pre-run scene restored; " +
        "vibration stubbed; tap combo session-only, left to decay",
      loads: results,
    },
    null,
    2,
  );
}

/** One scripted tap on the load's tap surface. */
function dispatchTap(load: BenchLoad, tapIndex: number): boolean {
  const el = document.querySelector<HTMLElement>(load.selector);
  if (!el) return false;
  const angle = tapIndex * 2.399963; // golden angle
  const radius = 12 + (tapIndex % 5) * 9;
  const clientX = window.innerWidth * 0.5 + Math.cos(angle) * radius;
  const clientY = window.innerHeight * 0.47 + Math.sin(angle) * radius;
  el.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    detail: 1,
    button: 0,
    clientX,
    clientY,
  }));
  return true;
}

/**
 * Progress guards: scripted taps advance the scene, and a load
 * that completes (approach done, astral fork reached, Wonderland
 * finished) would stop generating its load. Re-jump the scene
 * before that happens; particles/combo persist across the jump.
 * Returns true when a re-jump fired.
 */
function guardRetrigger(load: BenchLoad, bench: FpsBenchControl): boolean {
  const el = document.querySelector<HTMLElement>(load.selector);
  if (!el) return false;
  if (load.id === "tapping" || load.id === "saturated") {
    const progress = Number(el.dataset.approachProgress ?? 0);
    const required = Number(el.dataset.approachRequired ?? 0);
    if (required > 0 && progress > required - 60) {
      bench.jump("circle");
      return true;
    }
  } else if (load.id === "astral") {
    if (Number(el.dataset.astralStep ?? 0) >= 78) {
      bench.jump("astral");
      return true;
    }
  } else if (load.id === "wonderland") {
    if (Number(el.dataset.rainforestProgress ?? 0) >= 84) {
      bench.jump("wonderland");
      return true;
    }
  }
  return false;
}

const btn =
  "rounded-full bg-white/[0.07] px-3 py-2 text-xs font-semibold text-pink-50 active:scale-95 transition disabled:opacity-50";
const btnPink =
  "rounded-full bg-[#ff2e88] px-3 py-2 text-xs font-bold text-white active:scale-95 transition disabled:opacity-50";


export interface FpsBenchUi {
  running: boolean;
  hud: string | null;
  results: LoadResult[];
  reportJson: string;
  run: () => void;
  cancel: () => void;
}

/**
 * Benchmark runner hook. Lives in App (owner chrome, always
 * mounted) because begin() closes the Dev drawer — and the
 * drawer's content unmounts when closed, which would kill a
 * runner living inside it. The drawer renders a presentational
 * panel from this state; the HUD renders from App.
 */
export function useFpsBenchmark(
  control: FpsBenchControl,
  soundOn: boolean,
): FpsBenchUi {
  const [running, setRunning] = useState(false);
  const [hud, setHud] = useState<string | null>(null);
  const [results, setResults] = useState<LoadResult[]>([]);
  const [reportJson, setReportJson] = useState("");
  const tokenRef = useRef<{ cancelled: boolean } | null>(null);
  const benchRef = useRef<FpsBenchControl | null>(null);
  // Latest control/sound each render; run() captures them at
  // press time, so end() restores the pre-run scene.
  const controlRef = useRef(control);
  controlRef.current = control;
  const soundOnRef = useRef(soundOn);
  soundOnRef.current = soundOn;

  // Unmounting mid-run must still restore the sandboxed state.
  useEffect(() => () => {
    if (tokenRef.current && !tokenRef.current.cancelled) {
      tokenRef.current.cancelled = true;
      benchRef.current?.end();
    }
  }, []);

  const runLoad = (
    load: BenchLoad,
    loadIndex: number,
    bench: FpsBenchControl,
    token: { cancelled: boolean },
  ): Promise<LoadResult> =>
    new Promise((resolve) => {
      bench.jump(load.scene);
      const deltas: number[] = [];
      let taps = 0;
      let retriggers = 0;
      let excludedLongDeltas = 0;
      let minScale = Infinity;
      let maxScale = 0;
      let start: number | null = null;
      let last: number | null = null;
      let tapDebt = 0;
      let lastGuardAt = 0;
      let lastSampleAt = 0;
      let lastRetriggerAt = 0;
      let lastHudAt = 0;
      let selectorSeen = false;
      let selectorWaitStart: number | null = null;

      const finish = (partial: boolean, error: string | null) => {
        resolve({
          id: load.id,
          label: load.label,
          scene: load.scene,
          tapsPerSec: load.tapsPerSec,
          tapsDispatched: taps,
          retriggers,
          partial,
          error,
          excludedLongDeltas,
          stats: frameStats(deltas),
          renderScale: {
            minLargestScale: Number.isFinite(minScale) ? minScale : 0,
            maxLargestScale: maxScale,
            final: sampleCanvases(),
          },
          rawDeltasMs: deltas.map(round2),
        });
      };

      const frame = (now: number) => {
        if (token.cancelled) {
          finish(true, null);
          return;
        }
        if (!selectorSeen) {
          selectorWaitStart ??= now;
          if (document.querySelector(load.selector)) {
            selectorSeen = true;
          } else if (now - selectorWaitStart > 3000) {
            finish(false, `tap surface ${load.selector} never mounted`);
            return;
          } else {
            requestAnimationFrame(frame);
            return;
          }
        }
        start ??= now;
        last ??= now;
        const elapsed = now - start;
        const dt = now - last;
        last = now;

        if (elapsed >= SETTLE_MS + WARMUP_MS && dt > 0) {
          if (dt <= 500) deltas.push(dt);
          else excludedLongDeltas += 1;
        }
        if (elapsed >= SETTLE_MS && load.tapsPerSec > 0) {
          tapDebt += (load.tapsPerSec * Math.min(dt, 100)) / 1000;
          while (tapDebt >= 1) {
            tapDebt -= 1;
            if (dispatchTap(load, taps)) taps += 1;
          }
        }
        if (load.retriggerMs && elapsed - lastRetriggerAt >= load.retriggerMs) {
          lastRetriggerAt = elapsed;
          bench.jump(load.scene);
          retriggers += 1;
        }
        if (now - lastGuardAt >= 200) {
          lastGuardAt = now;
          if (guardRetrigger(load, bench)) retriggers += 1;
        }
        if (elapsed >= SETTLE_MS + WARMUP_MS && now - lastSampleAt >= 250) {
          lastSampleAt = now;
          const sample = sampleCanvases();
          if (sample.largestScale > 0) {
            minScale = Math.min(minScale, sample.largestScale);
            maxScale = Math.max(maxScale, sample.largestScale);
          }
        }
        if (now - lastHudAt >= 250) {
          lastHudAt = now;
          const phase = elapsed < SETTLE_MS
            ? "settling"
            : elapsed < SETTLE_MS + WARMUP_MS
              ? "warmup"
              : "measuring";
          const pct = Math.round(
            ((loadIndex * LOAD_MS + Math.min(elapsed, LOAD_MS)) /
              (LOADS.length * LOAD_MS)) * 100,
          );
          setHud(
            `FPS bench ${loadIndex + 1}/${LOADS.length} · ${load.id} ` +
            `${phase} · ${pct}% — don't touch`,
          );
        }
        if (elapsed >= LOAD_MS) {
          finish(false, null);
          return;
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });

  const run = async () => {
    if (tokenRef.current) return;
    const token = { cancelled: false };
    tokenRef.current = token;
    const bench = controlRef.current;
    benchRef.current = bench;
    const meta: RunMeta = {
      at: new Date().toISOString(),
      userAgent: navigator.userAgent,
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight,
        devicePixelRatio: window.devicePixelRatio || 1,
      },
      soundOn: soundOnRef.current,
    };
    setRunning(true);
    setResults([]);
    setReportJson("");
    setHud("FPS bench starting…");
    const originalVibrate = (
      navigator as { vibrate?: Navigator["vibrate"] }
    ).vibrate?.bind(navigator);
    try {
      if (originalVibrate) navigator.vibrate = () => true;
    } catch { /* vibration stub is best-effort */ }
    bench.begin();
    const collected: LoadResult[] = [];
    try {
      for (let i = 0; i < LOADS.length; i++) {
        if (token.cancelled) break;
        const result = await runLoad(LOADS[i]!, i, bench, token);
        // A cancelled load with too few frames is noise, not data.
        if (!(result.partial && (result.stats?.frames ?? 0) < 60)) {
          collected.push(result);
        }
        setResults([...collected]);
        setReportJson(buildReport(meta, collected));
      }
    } finally {
      try {
        if (originalVibrate) navigator.vibrate = originalVibrate;
      } catch { /* ignore */ }
      bench.end();
      benchRef.current = null;
      tokenRef.current = null;
      setRunning(false);
      setHud(null);
    }
  };

  const cancel = () => {
    if (tokenRef.current) tokenRef.current.cancelled = true;
  };

  return {
    running,
    hud,
    results,
    reportJson,
    run: () => void run(),
    cancel,
  };
}

/** Running HUD, rendered from App so it survives the drawer
 *  closing for the full-screen run. */
export function FpsBenchHud(props: { ui: FpsBenchUi }) {
  const { ui } = props;
  if (!ui.running || !ui.hud) return null;
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-safe z-[90] mt-2 flex justify-center px-3">
      <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-pink-300/40 bg-black/85 py-1.5 pl-4 pr-1.5 text-xs font-bold text-pink-50">
        <span role="status">{ui.hud}</span>
        <button
          type="button"
          aria-label="Cancel FPS benchmark"
          onClick={ui.cancel}
          className="rounded-full bg-[#ff2e88] px-3 py-1.5 text-xs font-bold text-white active:scale-95 transition"
        >
          Cancel
        </button>
      </div>
    </div>,
    document.body,
  );
}

/** Dev drawer panel: explainer, run/cancel, results, JSON. */
export function FpsBenchmarkPanel(props: {
  ui: FpsBenchUi;
  liveFps: number;
}) {
  const { ui } = props;
  const [copyMsg, setCopyMsg] = useState("");
  const reportRef = useRef<HTMLTextAreaElement | null>(null);

  const copyReport = async () => {
    if (!ui.reportJson) return;
    try {
      await navigator.clipboard.writeText(ui.reportJson);
      setCopyMsg("Copied — paste it anywhere.");
    } catch {
      reportRef.current?.focus();
      reportRef.current?.select();
      setCopyMsg("Clipboard blocked: report selected, copy it manually.");
    }
  };

  const downloadReport = () => {
    if (!ui.reportJson) return;
    const url = URL.createObjectURL(
      new Blob([ui.reportJson], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `ily-fps-benchmark-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return (
    <div className="space-y-3">
      <p className="text-xs leading-relaxed text-pink-200/85">
        Six scripted loads on the real scenes, full-screen: idle room,
        tapping 6/s, saturated 18/s, astral 6/s, Wonderland 6/s,
        explosion loop. Each: 0.4s settle + 1s warmup + 5s measured
        (~38s total). Raw rAF deltas; avg/p95/p99/1% low/worst,
        dropped frames and render scale per load. State is sandboxed
        — no progress, Shimmer or journal writes, local state and
        scene restored after. Keep the phone awake and in front,
        don't touch during the run (scripted taps), mute first if
        you don't want tap sounds. Live now: {props.liveFps} fps.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={btnPink}
          disabled={ui.running}
          onClick={ui.run}
        >
          {ui.running ? "Benchmark running…" : "Run FPS benchmark"}
        </button>
        {ui.running && (
          <button type="button" className={btn} onClick={ui.cancel}>
            Cancel benchmark
          </button>
        )}
      </div>

      {ui.results.length > 0 && (
        <ul className="space-y-2">
          {ui.results.map((r) => (
            <li
              key={r.id}
              className="rounded-2xl bg-white/[0.05] p-3 text-xs"
            >
              <p className="font-bold text-pink-50">
                {r.label}
                {r.partial ? " (partial)" : ""}
              </p>
              {r.error ? (
                <p className="mt-1 text-red-300">{r.error}</p>
              ) : r.stats ? (
                <>
                  <p className="mt-1 text-base font-black tabular-nums text-pink-50">
                    {r.stats.avgFps.toFixed(1)} fps avg
                    <span className="ml-2 text-xs font-semibold text-pink-200/80">
                      1% low {r.stats.low1Fps.toFixed(1)} · refresh ≈
                      {r.stats.refreshHzEst.toFixed(0)}Hz
                    </span>
                  </p>
                  <div className="mt-1.5 grid grid-cols-3 gap-x-3 gap-y-1 tabular-nums text-pink-100/90">
                    <span>median {r.stats.medianMs.toFixed(2)}ms</span>
                    <span>p95 {r.stats.p95Ms.toFixed(2)}ms</span>
                    <span>p99 {r.stats.p99Ms.toFixed(2)}ms</span>
                    <span>worst {r.stats.worstMs.toFixed(1)}ms</span>
                    <span>dropped {r.stats.droppedFrames}</span>
                    <span>
                      &gt;33ms {r.stats.over33_3Ms} · &gt;50ms{" "}
                      {r.stats.over50Ms}
                    </span>
                    <span>{r.stats.frames} frames</span>
                    <span>{r.tapsDispatched} taps</span>
                    <span>
                      render ×{r.renderScale.minLargestScale.toFixed(2)}–
                      {r.renderScale.maxLargestScale.toFixed(2)}
                    </span>
                  </div>
                  <p className="mt-1 text-pink-200/70">
                    backing {r.renderScale.final.largestBacking[0]}×
                    {r.renderScale.final.largestBacking[1]} on{" "}
                    {r.renderScale.final.largestClient[0]}×
                    {r.renderScale.final.largestClient[1]} css ·{" "}
                    {r.renderScale.final.canvasCount} canvases ·{" "}
                    {r.renderScale.final.totalBackingMegapixels}MP
                    {r.renderScale.final.renderer
                      ? ` · ${r.renderScale.final.renderer}`
                      : ""}
                    {r.retriggers > 0
                      ? ` · ${r.retriggers} scene re-jumps`
                      : ""}
                    {r.excludedLongDeltas > 0
                      ? ` · ${r.excludedLongDeltas} long deltas excluded`
                      : ""}
                  </p>
                </>
              ) : (
                <p className="mt-1 text-pink-200/80">No frames recorded.</p>
              )}
            </li>
          ))}
        </ul>
      )}

      {ui.reportJson && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={btnPink} onClick={() => void copyReport()}>
              Copy JSON report
            </button>
            <button type="button" className={btn} onClick={downloadReport}>
              Download JSON
            </button>
            {copyMsg && (
              <span role="status" className="text-xs text-pink-200/85">
                {copyMsg}
              </span>
            )}
          </div>
          <textarea
            ref={reportRef}
            readOnly
            rows={8}
            aria-label="FPS benchmark JSON report"
            value={ui.reportJson}
            className="w-full rounded-xl border border-pink-300/25 bg-black/50 px-3 py-2 font-mono text-[10px] leading-snug text-pink-50 outline-none focus:border-pink-400"
          />
        </div>
      )}
    </div>
  );
}
