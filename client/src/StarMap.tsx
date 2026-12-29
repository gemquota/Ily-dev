import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

/**
 * ILY's closest thing to a menu: a full-screen diegetic astral plane.
 * Locations are constellation nodes in deep pink-black space. Drag to pan,
 * pinch or scroll to zoom, tap a discovered star to preview it, tap again
 * (or its travel button) to streak there. Long-press reveals the tooltip.
 * Tapping the background returns to the exact scene underneath.
 */

export type StarNodeIcon =
  | "heart" | "astral" | "house" | "garden" | "lungs" | "eyes"
  | "stomach" | "reef" | "memories" | "coupons" | "journal";

export interface StarMapTooltip {
  title: string;
  what: string;
  how: string;
  why: string;
}

export interface StarMapNode {
  id: string;
  name: string;
  icon: StarNodeIcon;
  /** world coordinates, 0..700 x 0..1000 */
  x: number;
  y: number;
  discovered: boolean;
  /** defaults to discovered; the first encounter keeps all but one dim */
  bright?: boolean;
  current: boolean;
  completed: boolean;
  progress: string[];
  tooltip: StarMapTooltip;
  travelLabel: string;
}

const WORLD_W = 700;
const WORLD_H = 1000;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function NodeIcon({ icon, size = 30 }: { icon: StarNodeIcon; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (icon) {
    case "heart":
      return (
        <svg {...common}>
          <path d="M12 20.5C5.5 16 3 12.6 3 9.3 3 6.4 5.2 4.5 7.7 4.5c1.7 0 3.3.9 4.3 2.4 1-1.5 2.6-2.4 4.3-2.4 2.5 0 4.7 1.9 4.7 4.8 0 3.3-2.5 6.7-9 11.2Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case "astral":
      return (
        <svg {...common}>
          <path d="M12 2.5 14 10l7.5 2-7.5 2-2 7.5L10 14l-7.5-2L10 10Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case "house":
      return (
        <svg {...common}>
          <path d="M4 11.5 12 4l8 7.5" />
          <path d="M6.5 10v9h11v-9" />
          <path d="M12 16.8c-1.8-1.3-2.4-2.2-2.4-3.2 0-.8.6-1.4 1.3-1.4.5 0 .9.3 1.1.7.2-.4.6-.7 1.1-.7.7 0 1.3.6 1.3 1.4 0 1-.6 1.9-2.4 3.2Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case "garden":
      return (
        <svg {...common}>
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="12" cy="6.4" rx="3" ry="4.4" transform={`rotate(${a} 12 12)`} />
          ))}
          <path d="M9.2 10.2c.8-1 2-1 2.8 0 .8-1 2-1 2.8 0 .9 1.1.4 2.8-.8 3.4-.6.8-1.4 1-2 .6-.6.4-1.4.2-2-.6-1.2-.6-1.7-2.3-.8-3.4Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case "lungs":
      return (
        <svg {...common}>
          <path d="M12 3v6M12 9c-2 .6-3.4 1.8-4.2 3.6" />
          <path d="M12 9c2 .6 3.4 1.8 4.2 3.6" />
          <path d="M7.6 11.5C5.4 13 4 16 4.6 18.4c.4 1.7 2 2.6 3.6 2.2 1.8-.4 2.8-2.4 2.8-5v-3.2c0-1-1.8-1.8-3.4-.9Z" />
          <path d="M16.4 11.5c2.2 1.5 3.6 4.5 3 6.9-.4 1.7-2 2.6-3.6 2.2-1.8-.4-2.8-2.4-2.8-5v-3.2c0-1 1.8-1.8 3.4-.9Z" />
        </svg>
      );
    case "eyes":
      return (
        <svg {...common}>
          <path d="M2.5 12C5.5 6.8 8.8 4.8 12 4.8S18.5 6.8 21.5 12C18.5 17.2 15.2 19.2 12 19.2S5.5 17.2 2.5 12Z" />
          <circle cx="12" cy="12" r="3.6" />
          <path d="M12 9.6l.7 1.7 1.7.7-1.7.7-.7 1.7-.7-1.7-1.7-.7 1.7-.7Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case "stomach":
      return (
        <svg {...common}>
          <ellipse cx="7" cy="8.5" rx="4.4" ry="3.2" transform="rotate(-32 7 8.5)" />
          <ellipse cx="17" cy="8.5" rx="4.4" ry="3.2" transform="rotate(32 17 8.5)" />
          <ellipse cx="7.6" cy="15.4" rx="3.4" ry="2.6" transform="rotate(28 7.6 15.4)" />
          <ellipse cx="16.4" cy="15.4" rx="3.4" ry="2.6" transform="rotate(-28 16.4 15.4)" />
          <path d="M12 6v12M12 6c-1-1.6-2.4-2.4-4-2.6M12 6c1-1.6 2.4-2.4 4-2.6" />
        </svg>
      );
    case "reef":
      return (
        <svg {...common}>
          <path d="M2.5 8c3-2.4 6-2.4 9 0s6 2.4 10 0M2.5 13c3-2.4 6-2.4 9 0s6 2.4 10 0" />
          <path d="M7 21v-4M7 18.4c-1.6-.4-2.6-1.4-3-3M7 17.6c1.6-.4 2.6-1.4 3-3M17 21v-3.4M17 18.8c-1.3-.3-2.1-1.1-2.5-2.4M17 18.2c1.3-.3 2.1-1.1 2.5-2.4" />
        </svg>
      );
    case "memories":
      return (
        <svg {...common}>
          <path d="M5 18 9 9l5 4 5-8" strokeDasharray="2.4 2.2" />
          {[[5, 18], [9, 9], [14, 13], [19, 5]].map(([x = 0, y = 0]) => (
            <path key={`${x}-${y}`} d={`M${x} ${y - 2.2}l.8 1.4 1.4.8-1.4.8-.8 1.4-.8-1.4-1.4-.8 1.4-.8Z`} fill="currentColor" stroke="none" />
          ))}
        </svg>
      );
    case "coupons":
      return (
        <svg {...common}>
          <path d="M3.5 8.5A2.5 2.5 0 0 1 6 6h12a2.5 2.5 0 0 1 2.5 2.5c-1.4.4-2.3 1.8-2.3 3.5s.9 3.1 2.3 3.5A2.5 2.5 0 0 1 18 18H6a2.5 2.5 0 0 1-2.5-2.5c1.4-.4 2.3-1.8 2.3-3.5S4.9 8.9 3.5 8.5Z" />
          <path d="M12 15.4c-1.6-1.2-2.2-2-2.2-2.9 0-.7.6-1.3 1.2-1.3.4 0 .8.3 1 .6.2-.3.6-.6 1-.6.6 0 1.2.6 1.2 1.3 0 .9-.6 1.7-2.2 2.9Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case "journal":
      return (
        <svg {...common}>
          <path d="M6 3.5h12.5v17H6zM6 3.5A1.5 1.5 0 0 0 4.5 5v14A1.5 1.5 0 0 0 6 20.5" />
          <path d="M9 8h6M9 11.5h6M9 15h4" />
        </svg>
      );
  }
}

interface Gesture {
  mode: "pan" | "pinch";
  startX: number;
  startY: number;
  startPanX: number;
  startPanY: number;
  startScale: number;
  startDist: number;
  startMidX: number;
  startMidY: number;
  startedAt: number;
  moved: boolean;
}

export function StarMap({
  nodes,
  connections,
  onClose,
  onTravel,
  zIndex = 42,
  firstEncounter = false,
}: {
  nodes: StarMapNode[];
  connections: [string, string][];
  onClose: () => void;
  onTravel: (node: StarMapNode) => void;
  zIndex?: number;
  firstEncounter?: boolean;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 390, h: 700 });
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<StarMapTooltip | null>(null);
  const [travellingId, setTravellingId] = useState<string | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<Gesture | null>(null);
  const suppressClickUntil = useRef(0);
  const longPressTimer = useRef<number | null>(null);
  const longPressed = useRef(false);
  const travelTimer = useRef<number | null>(null);
  const panAnim = useRef(0);
  const reduced = useRef(
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  const fitScale = clamp(Math.min(size.w / (WORLD_W * 0.98), size.h / (WORLD_H * 1.02)), 0.34, 1.18);
  const viewScale = scale ?? fitScale;
  const selected = nodes.find((n) => n.id === selectedId) ?? null;
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const screenPos = useCallback(
    (x: number, y: number, s = viewScale, p = pan) => ({
      x: size.w / 2 + (x - WORLD_W / 2) * s + p.x,
      y: size.h / 2 + (y - WORLD_H / 2) * s + p.y,
    }),
    [pan, size.h, size.w, viewScale],
  );

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (tooltip) setTooltip(null);
        else onClose();
      } else if (e.key === "+" || e.key === "=") {
        setScale(clamp(viewScale * 1.18, 0.32, 2.2));
      } else if (e.key === "-") {
        setScale(clamp(viewScale / 1.18, 0.32, 2.2));
      } else if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        const d = 56;
        setPan((p) => ({
          x: p.x + (e.key === "ArrowLeft" ? d : e.key === "ArrowRight" ? -d : 0),
          y: p.y + (e.key === "ArrowUp" ? d : e.key === "ArrowDown" ? -d : 0),
        }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, tooltip, viewScale]);

  // Wheel zoom around the cursor (native listener so it can preventDefault).
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const next = clamp(viewScale * Math.exp(-e.deltaY * 0.0014), 0.32, 2.2);
      const worldX = WORLD_W / 2 + (px - size.w / 2 - pan.x) / viewScale;
      const worldY = WORLD_H / 2 + (py - size.h / 2 - pan.y) / viewScale;
      setScale(next);
      setPan({
        x: px - size.w / 2 - (worldX - WORLD_W / 2) * next,
        y: py - size.h / 2 - (worldY - WORLD_H / 2) * next,
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [pan.x, pan.y, size.h, size.w, viewScale]);

  useEffect(() => () => {
    if (travelTimer.current) window.clearTimeout(travelTimer.current);
    if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
    cancelAnimationFrame(panAnim.current);
  }, []);

  const animatePanTo = (target: { x: number; y: number }) => {
    cancelAnimationFrame(panAnim.current);
    if (reduced.current) {
      setPan(target);
      return;
    }
    const from = { ...pan };
    const started = performance.now();
    const step = (now: number) => {
      const u = clamp((now - started) / 480, 0, 1);
      const e = 1 - Math.pow(1 - u, 3);
      setPan({ x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e });
      if (u < 1) panAnim.current = requestAnimationFrame(step);
    };
    panAnim.current = requestAnimationFrame(step);
  };

  const recentre = (node: StarMapNode) => {
    animatePanTo({
      x: -(node.x - WORLD_W / 2) * viewScale,
      y: -(node.y - WORLD_H / 2) * viewScale,
    });
  };

  const travel = (node: StarMapNode) => {
    if (travellingId) return;
    setTravellingId(node.id);
    travelTimer.current = window.setTimeout(
      () => onTravel(node),
      reduced.current ? 90 : 680,
    );
  };

  const tapNode = (node: StarMapNode) => {
    if (performance.now() < suppressClickUntil.current || longPressed.current) return;
    if (!node.discovered) {
      setSelectedId(node.id);
      return;
    }
    if (node.current) {
      setSelectedId(node.id);
      recentre(node);
      return;
    }
    if (selectedId === node.id) travel(node);
    else setSelectedId(node.id);
  };

  const beginLongPress = (node: StarMapNode) => {
    longPressed.current = false;
    if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
    longPressTimer.current = window.setTimeout(() => {
      if (gesture.current?.moved) return;
      longPressed.current = true;
      suppressClickUntil.current = performance.now() + 350;
      setTooltip(
        node.discovered
          ? node.tooltip
          : {
              title: "A dim star",
              what: "A place that has not been discovered yet.",
              how: "Keep following the path as it grows; this star will brighten when you arrive.",
              why: "Some doors only appear once your heart has been somewhere first.",
            },
      );
    }, 550);
  };

  const endLongPress = () => {
    if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("[data-no-pan]")) return;
    cancelAnimationFrame(panAnim.current);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    if (pts.length === 1) {
      gesture.current = {
        mode: "pan",
        startX: e.clientX, startY: e.clientY,
        startPanX: pan.x, startPanY: pan.y,
        startScale: viewScale, startDist: 0,
        startMidX: e.clientX, startMidY: e.clientY,
        startedAt: performance.now(), moved: false,
      };
    } else if (pts.length === 2) {
      const [a, b] = pts as [{ x: number; y: number }, { x: number; y: number }];
      gesture.current = {
        mode: "pinch",
        startX: e.clientX, startY: e.clientY,
        startPanX: pan.x, startPanY: pan.y,
        startScale: viewScale,
        startDist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        startMidX: (a.x + b.x) / 2, startMidY: (a.y + b.y) / 2,
        startedAt: performance.now(), moved: true,
      };
      endLongPress();
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    const pts = [...pointers.current.values()];
    if (g.mode === "pan" && pts.length === 1) {
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      if (Math.hypot(dx, dy) > 6) {
        g.moved = true;
        endLongPress();
      }
      if (g.moved) setPan({ x: g.startPanX + dx, y: g.startPanY + dy });
    } else if (g.mode === "pinch" && pts.length >= 2) {
      const [a, b] = pts as [{ x: number; y: number }, { x: number; y: number }];
      const dist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const next = clamp(g.startScale * (dist / g.startDist), 0.32, 2.2);
      const rect = rootRef.current?.getBoundingClientRect();
      const originX = rect?.left ?? 0;
      const originY = rect?.top ?? 0;
      const startMidLocalX = g.startMidX - originX;
      const startMidLocalY = g.startMidY - originY;
      const worldX = WORLD_W / 2 + (startMidLocalX - size.w / 2 - g.startPanX) / g.startScale;
      const worldY = WORLD_H / 2 + (startMidLocalY - size.h / 2 - g.startPanY) / g.startScale;
      setScale(next);
      setPan({
        x: midX - originX - size.w / 2 - (worldX - WORLD_W / 2) * next,
        y: midY - originY - size.h / 2 - (worldY - WORLD_H / 2) * next,
      });
    }
  };

  const onPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    const wasTracked = pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (!wasTracked || !g) return;
    const remaining = [...pointers.current.values()];
    if (remaining.length === 1) {
      const p = remaining[0]!;
      gesture.current = {
        ...g, mode: "pan",
        startX: p.x, startY: p.y,
        startPanX: pan.x, startPanY: pan.y,
        startScale: viewScale, moved: true,
        startedAt: performance.now(),
      };
      return;
    }
    if (remaining.length > 0) return;
    gesture.current = null;
    if (g.moved) {
      suppressClickUntil.current = performance.now() + 250;
      return;
    }
    const target = e.target as HTMLElement;
    const tappedBackground =
      !target.closest("[data-star-node]") && !target.closest("[data-no-pan]");
    if (tappedBackground && performance.now() - g.startedAt < 600 && !travellingId) {
      onClose();
    }
  };

  const backgroundStars = useMemo(() => {
    const hash = (i: number, salt: number) => {
      const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
      return x - Math.floor(x);
    };
    return Array.from({ length: 220 }, (_, i) => ({
      x: hash(i, 1) * WORLD_W,
      y: hash(i, 2) * WORLD_H,
      r: 0.7 + hash(i, 3) * 1.7,
      o: 0.14 + hash(i, 4) * 0.62,
      pink: i % 3 === 0,
      twinkle: i % 17 === 0,
    }));
  }, []);

  return (
    <div
      ref={rootRef}
      data-tap-combo="exclude"
      role="dialog"
      aria-modal="true"
      aria-label={
        firstEncounter
          ? "The astral plane. One bright star among dim constellations. Drag to pan, pinch to zoom, tap the bright star to preview it, tap again to approach."
          : "The astral star map. Drag to pan, pinch or scroll to zoom, tap a discovered star to preview it, tap again to travel. Tap the background to return."
      }
      className="ily-rise fixed inset-0 touch-none overflow-hidden select-none"
      style={{
        zIndex,
        background:
          "radial-gradient(ellipse at 50% 42%, #2a0a2e 0%, #16040f 52%, #050104 100%)",
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onContextMenu={(e) => e.preventDefault()}
    >
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox={`0 0 ${size.w} ${size.h}`}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="ily-map-nebula" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(255,46,136,0.16)" />
            <stop offset="100%" stopColor="rgba(255,46,136,0)" />
          </radialGradient>
        </defs>
        {[
          [170, 240, 260], [540, 190, 300], [390, 650, 340], [140, 820, 240],
        ].map(([x, y, r], i) => {
          const p = screenPos(x!, y!);
          return (
            <ellipse key={i} cx={p.x} cy={p.y} rx={r! * viewScale} ry={r! * 0.62 * viewScale} fill="url(#ily-map-nebula)" />
          );
        })}
        {backgroundStars.map((s, i) => {
          const p = screenPos(s.x, s.y);
          if (p.x < -8 || p.y < -8 || p.x > size.w + 8 || p.y > size.h + 8) return null;
          return (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={s.r}
              fill={s.pink ? `rgba(255,143,171,${s.o + 0.14})` : `rgba(255,240,247,${s.o})`}
              className={s.twinkle ? "ily-twinkle" : undefined}
              style={s.twinkle ? { transformOrigin: `${p.x}px ${p.y}px`, animationDelay: `${(i % 7) * 0.4}s` } : undefined}
            />
          );
        })}
        {connections.map(([aId, bId]) => {
          const a = byId.get(aId);
          const b = byId.get(bId);
          if (!a || !b) return null;
          const pa = screenPos(a.x, a.y);
          const pb = screenPos(b.x, b.y);
          const lit = a.discovered && b.discovered && (a.bright ?? true) && (b.bright ?? true);
          return (
            <line
              key={`${aId}-${bId}`}
              x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y}
              stroke={lit ? "rgba(255,143,171,0.34)" : "rgba(255,182,224,0.10)"}
              strokeWidth="1"
              strokeDasharray="2 5"
            />
          );
        })}
      </svg>

      <p className="pointer-events-none absolute inset-x-16 top-safe mt-3 text-center text-[11px] font-semibold tracking-[0.24em] text-pink-100/45">
        {firstEncounter ? "one bright star" : "drag · pinch · tap a star twice"}
      </p>

      <button
        type="button"
        data-no-pan
        aria-label="Close the star map and return"
        onClick={onClose}
        className="absolute right-3 top-safe mt-2 flex h-11 w-11 items-center justify-center rounded-full border border-pink-200/25 bg-black/35 text-lg text-pink-100 backdrop-blur transition active:scale-90"
      >
        <span aria-hidden="true">✕</span>
      </button>

      {nodes.map((node) => {
        const p = screenPos(node.x, node.y);
        const bright = node.discovered && (node.bright ?? true);
        const isSelected = selectedId === node.id;
        const label = node.discovered
          ? `${node.name}${node.current ? ", current location" : ""}${node.completed ? ", completed" : ""}. ${node.progress.join(". ")}. ${
              node.current
                ? "Tap to recentre. Long-press for details."
                : isSelected
                  ? "Tap again to travel. Long-press for details."
                  : "Tap to preview. Long-press for details."
            }`
          : "An undiscovered star. Long-press for a hint.";
        return (
          <button
            key={node.id}
            type="button"
            data-star-node
            aria-label={label}
            aria-pressed={isSelected}
            onClick={() => tapNode(node)}
            onPointerDown={() => beginLongPress(node)}
            onPointerUp={endLongPress}
            onPointerLeave={endLongPress}
            className="absolute left-0 top-0 flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-pink-300"
            style={{
              transform: `translate(${p.x - 36}px, ${p.y - 36}px) scale(${isSelected ? 1.1 : 1})`,
              opacity: travellingId && travellingId !== node.id ? 0.25 : 1,
              transition: "opacity 300ms ease",
            }}
          >
            <span
              aria-hidden="true"
              className={`relative flex items-center justify-center rounded-full ${
                bright ? "ily-beat text-pink-100" : "text-pink-200/35"
              }`}
              style={{
                width: bright ? 54 : 34,
                height: bright ? 54 : 34,
                background: bright
                  ? "radial-gradient(circle, rgba(255,240,247,0.32) 0%, rgba(255,92,168,0.34) 42%, rgba(255,46,136,0) 72%)"
                  : "radial-gradient(circle, rgba(255,214,232,0.14) 0%, rgba(255,214,232,0) 70%)",
                filter: bright
                  ? "drop-shadow(0 0 12px rgba(255,46,136,0.85))"
                  : "drop-shadow(0 0 4px rgba(255,182,224,0.25))",
              }}
            >
              {node.discovered ? (
                <NodeIcon icon={node.icon} size={bright ? 30 : 24} />
              ) : (
                <span className="text-lg leading-none">✦</span>
              )}
              {node.current && (
                <span
                  className="ily-beat absolute -inset-2 rounded-full border border-pink-300/80"
                  style={{ boxShadow: "0 0 18px rgba(255,46,136,0.55), inset 0 0 12px rgba(255,46,136,0.35)" }}
                />
              )}
              {node.completed && node.discovered && (
                <span className="ily-orbit absolute left-1/2 top-1/2 text-[13px] leading-none text-pink-300">
                  ❀
                </span>
              )}
            </span>
            {node.discovered && (
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute left-1/2 top-[4.15rem] -translate-x-1/2 whitespace-nowrap text-[11px] font-bold leading-tight ${
                  bright ? "text-pink-50" : "text-pink-100/55"
                }`}
                style={{ textShadow: "0 1px 8px rgba(0,0,0,0.95), 0 0 14px rgba(255,46,136,0.45)" }}
              >
                {node.name}
              </span>
            )}
          </button>
        );
      })}

      {selected && !travellingId && (
        <div
          data-no-pan
          className="ily-rise absolute inset-x-4 bottom-safe-offset-4 mx-auto flex max-w-md items-center gap-3 rounded-[26px] border border-pink-200/20 bg-[#12030e]/82 px-4 py-3 text-pink-50 backdrop-blur-md"
          role="status"
          aria-label={
            selected.discovered
              ? `${selected.name} preview. ${selected.progress.join(". ")}`
              : "A dim, undiscovered star."
          }
        >
          <span
            aria-hidden="true"
            className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${
              selected.discovered ? "text-pink-100" : "text-pink-200/40"
            }`}
            style={{
              background:
                "radial-gradient(circle at 38% 30%, rgba(255,214,232,0.38), rgba(255,46,136,0.28) 55%, rgba(20,2,14,0.2) 78%)",
              boxShadow: selected.discovered ? "0 0 22px rgba(255,46,136,0.5)" : "none",
            }}
          >
            {selected.discovered ? <NodeIcon icon={selected.icon} size={34} /> : <span className="text-2xl">✦</span>}
          </span>
          <span className="min-w-0 flex-1">
            <span className="font-display block text-lg font-bold leading-tight">
              {selected.discovered ? selected.name : "A dim star"}
            </span>
            <span className="block text-[13px] font-medium leading-snug text-pink-100/80">
              {selected.discovered
                ? selected.progress.join(" · ")
                : "Not yet discovered. It will brighten when the path reaches it."}
            </span>
          </span>
          {selected.discovered && (
            <button
              type="button"
              aria-label={
                selected.current
                  ? `Recentre on ${selected.name}, your current location`
                  : `${selected.travelLabel}: travel to ${selected.name}`
              }
              onClick={() => (selected.current ? recentre(selected) : travel(selected))}
              className="shrink-0 rounded-full bg-[#ff2e88] px-4 py-2.5 text-sm font-bold text-white transition active:scale-95"
            >
              {selected.current ? "You are here" : selected.travelLabel}
            </button>
          )}
        </div>
      )}

      {tooltip && (
        <div
          data-no-pan
          role="dialog"
          aria-label={tooltip.title}
          className="ily-rise absolute inset-x-4 bottom-safe-offset-4 z-10 mx-auto max-w-md rounded-[28px] border border-pink-200/20 bg-[#0d040c]/95 p-5 text-pink-50 backdrop-blur-md"
        >
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-display text-xl font-bold">{tooltip.title}</h2>
            <button
              type="button"
              aria-label="Close details"
              onClick={() => setTooltip(null)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 font-bold transition active:scale-90"
            >
              ✕
            </button>
          </div>
          <dl className="mt-2 space-y-2 text-sm">
            <div>
              <dt className="font-bold text-pink-300">What it is</dt>
              <dd>{tooltip.what}</dd>
            </div>
            <div>
              <dt className="font-bold text-pink-300">How it works</dt>
              <dd>{tooltip.how}</dd>
            </div>
            <div>
              <dt className="font-bold text-pink-300">Why it's here</dt>
              <dd>{tooltip.why}</dd>
            </div>
          </dl>
        </div>
      )}

      {travellingId && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {Array.from({ length: 30 }, (_, i) => {
            const angle = (i / 30) * 360 + (i % 5) * 7;
            const len = 90 + (i % 6) * 34;
            return (
              <span
                key={i}
                className="ily-star-streak absolute left-1/2 top-1/2 h-[2px] rounded-full"
                style={{
                  width: len,
                  background:
                    "linear-gradient(90deg, rgba(255,240,247,0), rgba(255,143,171,0.95))",
                  transformOrigin: "0 50%",
                  ["--streak-angle" as string]: `${angle}deg`,
                  animationDelay: `${(i % 6) * 28}ms`,
                }}
              />
            );
          })}
          <span className="ily-travel-flash absolute inset-0 bg-[radial-gradient(circle,rgba(255,214,240,0.75),rgba(255,46,136,0.18)_42%,rgba(5,1,4,0)_72%)]" />
        </div>
      )}

      <span className="sr-only" role="status">
        {travellingId
          ? "Travelling by starlight."
          : selected
            ? selected.discovered
              ? `${selected.name} selected. ${selected.current ? "This is your current location." : "Tap it again, or use its travel button, to go there."}`
              : "A dim star is selected. It has not been discovered yet."
            : "No star selected."}
      </span>
    </div>
  );
}
