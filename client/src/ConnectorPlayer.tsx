import { useEffect, useMemo, useRef, useState } from "react";
import {
  destinationTitle, parseRecipe, type ProgressionRecord,
} from "./progression";

const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const PALETTE_HUE: Record<string, number> = {
  "pink-night": 335, rainbow: 300, "reef-teal": 185,
  lavender: 270, "gold-dawn": 42, "midnight-neon": 315,
};

/**
 * Playable procedural Connector Scene / Crossroad screen. Generated
 * Scenes are real screens: a seeded canvas world (arch / stars /
 * fragments / drift by Route type and palette) plus Beats she plays —
 * tap the pulsing nodes in order, breathe-hold, answer the question
 * gate, or choose a Crossroad branch Destination.
 */
export function ConnectorPlayer({
  scene, onComplete, onClose, preview = false,
}: {
  scene: ProgressionRecord;
  onComplete: (branchDestination?: string) => void;
  onClose?: () => void;
  preview?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recipe = useMemo(() => parseRecipe(scene.recipe), [scene.recipe]);
  const hue = PALETTE_HUE[scene.palette] ?? recipe.hue;
  const reduced = useMemo(
    () => typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  const nodes = useMemo(
    () => Array.from({ length: recipe.nodes }, (_, i) => ({
      x: 14 + rand(i, recipe.seed) * 72,
      y: 20 + rand(i, recipe.seed + 9) * 52,
    })),
    [recipe],
  );
  const decoys = useMemo(
    () => Array.from({ length: recipe.decoys }, (_, i) => ({
      x: 6 + rand(i, recipe.seed + 31) * 88,
      y: 12 + rand(i, recipe.seed + 47) * 66,
    })),
    [recipe],
  );
  const [done, setDone] = useState(0);
  const [wrongAt, setWrongAt] = useState(-1);
  const [attempts, setAttempts] = useState(0);
  const [breath, setBreath] = useState(0);
  const [finished, setFinished] = useState(false);
  const stateRef = useRef({ done: 0, breath: 0, finished: false });
  stateRef.current = { done, breath, finished };

  const isCrossroad = scene.kind === "crossroad" || scene.interaction === "crossroad choice";
  const isBreathing = scene.interaction === "breathing hold";
  const isQuestion = scene.interaction === "question choice";

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const started = performance.now() / 1000;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const nextW = Math.round(canvas.clientWidth * dpr);
      const nextH = Math.round(canvas.clientHeight * dpr);
      // Never blank the canvas by resizing to its current size.
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const W = canvas.clientWidth;
      const H = canvas.clientHeight;
      if (!W || !H) return;
      const t = performance.now() / 1000 - started;
      const st = stateRef.current;
      const bg = ctx.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, Math.max(W, H) * 0.75);
      bg.addColorStop(0, `hsl(${hue} 70% 13%)`);
      bg.addColorStop(0.55, `hsl(${hue} 65% 6%)`);
      bg.addColorStop(1, "#030104");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      // drifting motes / petals / stars by recipe
      for (let i = 0; i < 90; i++) {
        const speed = reduced ? 0.004 : 0.016;
        const x = ((rand(i, 3) + t * speed * (0.4 + rand(i, 4))) % 1) * W;
        const y = (rand(i, 5) + Math.sin(t * (reduced ? 0.2 : 0.7) + i) * 0.012) * H;
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.5 + i * 1.7));
        ctx.fillStyle = `hsla(${(hue + rand(i, 6) * 60) % 360} 90% 82% / ${0.14 + tw * 0.4})`;
        ctx.beginPath();
        ctx.arc(x, y, 0.8 + rand(i, 7) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      if (recipe.arch) {
        const cx = W / 2;
        const cy = H * 0.58;
        const r = Math.min(W, H) * (0.3 + st.done * 0.012);
        for (let i = 0; i < 3; i++) {
          ctx.strokeStyle = `hsla(${hue} 95% ${72 - i * 10}% / ${0.75 - i * 0.2})`;
          ctx.lineWidth = 3 - i * 0.7;
          ctx.beginPath();
          ctx.arc(cx, cy, r - i * 14, Math.PI, 0);
          ctx.lineTo(cx + r - i * 14, H * 0.92);
          ctx.moveTo(cx - r + i * 14, cy);
          ctx.lineTo(cx - r + i * 14, H * 0.92);
          ctx.stroke();
        }
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        glow.addColorStop(0, `hsla(${hue} 95% 80% / ${0.1 + st.done * 0.05})`);
        glow.addColorStop(1, "transparent");
        ctx.fillStyle = glow;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
      // route line through completed nodes
      const pts = nodes.map((n) => [n.x / 100 * W, n.y / 100 * H] as [number, number]);
      if (st.done > 1 || (st.done >= 1 && pts.length > 1)) {
        ctx.strokeStyle = `hsla(${hue} 95% 82% / 0.85)`;
        ctx.lineWidth = 2;
        ctx.shadowColor = `hsl(${hue} 95% 70%)`;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        pts.slice(0, Math.max(1, st.done)).forEach(([x, y], i) =>
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      if (isBreathing) {
        const cx = W / 2;
        const cy = H * 0.46;
        const r = Math.min(W, H) * (0.13 + st.breath * 0.17);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.2);
        g.addColorStop(0, `hsla(${hue} 95% 86% / ${0.35 + st.breath * 0.5})`);
        g.addColorStop(1, "transparent");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, r * 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `hsla(${hue} 95% 84% / 0.9)`;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      }
      if (st.finished) {
        ctx.fillStyle = `hsla(${hue} 90% 88% / 0.22)`;
        ctx.fillRect(0, 0, W, H);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [hue, nodes, recipe.arch, isBreathing, reduced]);

  const finish = (branch?: string) => {
    setFinished(true);
    window.setTimeout(() => onComplete(branch), reduced ? 250 : 900);
  };

  const tapNode = (i: number) => {
    if (finished) return;
    if (i === done) {
      const next = done + 1;
      setDone(next);
      setWrongAt(-1);
      if (next >= nodes.length) finish();
    } else {
      setWrongAt(i);
      setAttempts((a) => a + 1);
      window.setTimeout(() => setWrongAt(-1), 650);
    }
  };

  const breathTimer = useRef<number | null>(null);
  const startBreath = () => {
    if (finished || breathTimer.current) return;
    breathTimer.current = window.setInterval(() => {
      setBreath((b) => {
        const next = Math.min(1, b + 0.02);
        if (next >= 1 && breathTimer.current) {
          window.clearInterval(breathTimer.current);
          breathTimer.current = null;
          finish();
        }
        return next;
      });
    }, 40);
  };
  const stopBreath = () => {
    if (breathTimer.current) window.clearInterval(breathTimer.current);
    breathTimer.current = null;
    if (!finished) setBreath((b) => Math.max(0, b - 0.25));
  };

  return (
    <div
      data-tap-combo={preview ? "exclude" : "gameplay"}
      role="dialog"
      aria-label={`${scene.kind === "crossroad" ? "Crossroad" : "Connector Scene"}: ${scene.title}`}
      data-connector-scene={scene.ckey}
      data-route-type={scene.routeType}
      className="absolute inset-0 z-[65] touch-none overflow-hidden bg-[#050203] text-pink-50"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-x-0 top-0 p-4 text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-pink-300/80">
          {scene.kind === "crossroad" ? "Crossroad" : "Connector Scene"} · {scene.routeType}
          {preview ? " · preview" : ""}
        </p>
        <h2 className="font-display mt-1 text-xl font-black sm:text-2xl">{scene.title}</h2>
        {scene.openingText && (
          <p className="mt-1 text-sm font-medium tracking-[0.2em] text-pink-100/75">{scene.openingText}</p>
        )}
        <p className="mx-auto mt-1 max-w-md text-xs text-pink-200/70">
          {destinationTitle(scene.fromDestination)} → {destinationTitle(scene.toDestination)}
          {scene.beats[0] ? ` · ${scene.beats[Math.min(done, scene.beats.length - 1)]}` : ""}
        </p>
      </div>

      {!isCrossroad && !isBreathing && !isQuestion && (
        <>
          {decoys.map((d, i) => (
            <button key={`d${i}`} type="button" aria-label={`Dim decoy star ${i + 1}`}
              onClick={() => { setAttempts((a) => a + 1); }}
              className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-pink-200/35"
              style={{ left: `${d.x}%`, top: `${d.y}%` }}>
              <span aria-hidden="true" className="text-sm">✦</span>
            </button>
          ))}
          {nodes.map((n, i) => {
            const isNext = i === done && !finished;
            const isDone = i < done;
            return (
              <button key={i} type="button"
                aria-label={isDone ? `Route node ${i + 1}, connected`
                  : isNext ? `Route node ${i + 1}, pulsing — tap next`
                  : `Route node ${i + 1}`}
                aria-pressed={isDone}
                onClick={() => tapNode(i)}
                className="absolute flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-pink-200"
                style={{ left: `${n.x}%`, top: `${n.y}%` }}>
                <span aria-hidden="true"
                  className={`block rounded-full transition-all ${isNext && !reduced ? "ily-beat" : ""}`}
                  style={{
                    width: isNext ? 22 : isDone ? 16 : 12,
                    height: isNext ? 22 : isDone ? 16 : 12,
                    background: wrongAt === i ? "#7f1d3a"
                      : isDone || isNext ? "#fff0f7" : "rgba(255,214,240,0.45)",
                    boxShadow: isNext
                      ? `0 0 ${attempts >= 2 ? 34 : 22}px hsl(${hue} 95% 72%)`
                      : isDone ? `0 0 14px hsl(${hue} 95% 72%)` : "none",
                    opacity: wrongAt === i ? 0.45 : 1,
                  }} />
                {(attempts >= 2 && isNext) && (
                  <span aria-hidden="true" className="absolute -bottom-1 text-[10px] font-black text-pink-200">
                    {i + 1}
                  </span>
                )}
              </button>
            );
          })}
          <p role="status" className="absolute inset-x-0 bottom-[13%] text-center text-xs font-semibold tracking-[0.25em] text-pink-100/70">
            {finished ? "the way opens…"
              : attempts >= 2 ? `follow the pulse · ${done}/${nodes.length}`
              : `${done}/${nodes.length}`}
          </p>
        </>
      )}

      {isBreathing && (
        <div className="absolute inset-x-0 bottom-[14%] flex flex-col items-center gap-2">
          <button type="button" aria-label="Hold to breathe in through the gate"
            onPointerDown={startBreath} onPointerUp={stopBreath}
            onPointerLeave={stopBreath} onPointerCancel={stopBreath}
            onClick={() => { setBreath(1); finish(); }}
            className="rounded-full bg-[#ff2e88] px-6 py-3 text-sm font-black text-white shadow-[0_0_24px_rgba(255,46,136,0.7)] active:scale-95">
            Hold · breathe in
          </button>
          <p role="status" className="text-xs font-semibold tracking-[0.25em] text-pink-100/70">
            {finished ? "through…" : `breath ${Math.round(breath * 100)}%`}
          </p>
        </div>
      )}

      {isQuestion && !finished && (
        <div className="absolute inset-x-0 bottom-[13%] flex flex-col items-center gap-2 px-4">
          <p className="text-center text-sm font-bold">What does your heart want next?</p>
          <div className="flex flex-wrap justify-center gap-2">
            {["Closer", "Softer", "Braver", "Sillier"].map((choice) => (
              <button key={choice} type="button" aria-label={`Answer: ${choice}`}
                onClick={() => finish()}
                className="rounded-full bg-white/10 px-4 py-2.5 text-sm font-bold text-pink-50 backdrop-blur transition active:scale-95">
                {choice}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-pink-200/70">Any answer is loved. The gate blooms either way.</p>
        </div>
      )}

      {isCrossroad && !finished && (
        <div className="absolute inset-x-0 bottom-[11%] flex flex-col items-center gap-2 px-4">
          <p className="text-center text-sm font-bold">The Route splits. Which Destination, love?</p>
          <div className="flex flex-wrap justify-center gap-2">
            {(scene.branches.length ? scene.branches : [scene.toDestination]).map((branch) => (
              <button key={branch} type="button"
                aria-label={`Take the branch to ${destinationTitle(branch)}`}
                onClick={() => finish(branch)}
                className="rounded-full bg-[#ff2e88] px-4 py-2.5 text-sm font-black text-white shadow-[0_0_18px_rgba(255,46,136,0.6)] transition active:scale-95">
                {destinationTitle(branch)} →
              </button>
            ))}
          </div>
        </div>
      )}

      {onClose && (
        <button type="button" data-tap-combo="exclude" aria-label="Close connector scene preview"
          onClick={onClose}
          className="absolute right-3 top-safe z-10 mt-2 flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-lg font-black text-pink-100">
          ×
        </button>
      )}
      <span className="sr-only" role="status">
        {finished ? "Connector scene complete." : `${scene.title}. ${scene.purpose}`}
      </span>
    </div>
  );
}
