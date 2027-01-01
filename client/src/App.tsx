import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { api, type ApiResponse } from "./api";
import { Intro, DEFAULT_DEV_PARAMS, type DevParams } from "./Intro";
import { HouseJourney, normalizeHouseState, type HouseState } from "./HouseJourney";
import { DevDrawer, DEV_LAYOUT } from "./DevDrawer";
import {
  FpsBenchHud, useFpsBenchmark, type FpsBenchControl,
} from "./FpsBenchmark";
import { SyncDrawer } from "./SyncDrawer";
import { DemoDrawer } from "./DemoDrawer";
import { StarMap, type StarMapNode } from "./StarMap";
import { ConnectorPlayer } from "./ConnectorPlayer";
import { TapComboLine, useTapCombo } from "./TapCombo";
import { emptyApproachTelemetry, type ApproachTelemetry } from "./approachTarget";
import {
  LENS_ON_BY_DEFAULT_DURING_DEVELOPMENT, UpgradeChrome,
  type EarningView,
} from "./Upgrades";
import { LavaLampChrome } from "./LavaLamp";
import {
  lavaHeatAfterDecay, lavaHeatAfterTap,
} from "../../server/src/lavaLamp";
import { StoryNarration } from "./StoryNarration";
import { TelemetryDashboard, useRecipientTelemetry } from "./Telemetry";
import {
  Rainforest, RAINFOREST_TOTAL, WONDERLAND_TOTAL,
  rainforestSegment, wonderlandSegment,
} from "./Rainforest";
import {
  UPGRADE_BRANCH_IDS, emptyUpgradeTiers, upgradeEffects,
  type UpgradeBranchId,
} from "../../server/src/upgrades";
import { resolveStoryCue } from "../../server/src/story";
import type { ProgressionRecord } from "./progression";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import {
  ALL_FRAGMENT_IDS, BEATS, COUPONS, HEARTBEAT_PUZZLE_TAPS, LOCATIONS, MEMORIES, QUESTIONS,
  type Beat, type LocationId, type PuzzleKind, type Question,
} from "./content";

const FIELDS = actionFields<typeof Actions>();

/* Release gate (Dayne, 2027-01-01): all dev UI hidden for the
   shipped build — DEV/SYNC/DEMO tabs and drawers, the reset/
   rings/FPS rail, the Astral shortcut, Prism dev controls,
   hitboxes/target rings, the Ctrl+Shift+D toggle, and the
   Restart button/sheet. The code stays in tree; flip this one
   flag to bring it all back. The Gardener's Journal stays. */
const SHOW_DEV_UI: boolean = false;

/* Fresh start (Dayne, 2027-01-01): the tiny red dot is the
   start, and she completes the opening herself — never
   skipped to Surgery. Saved development state resumed the
   opening mid-Surgery, and owner testing shared her saved
   row, so: migration 0022 resets her canonical stored state
   (row 1) to the red dot and owner play now writes a
   separate preview row (2); this one-time epoch (v2) clears
   every local journey key per device before any component
   reads them, so a stale on-device approach/checkpoint
   cannot resume her past the opening either. Runs once per
   device — progress she makes from this build on saves
   (local + server) and resumes normally. Dev tuning,
   snapshots, sync state and telemetry are not journey state
   and stay. */
const FRESH_START_EPOCH_KEY = "ily-fresh-start-2027-01-01-v2";
try {
  if (!window.localStorage.getItem(FRESH_START_EPOCH_KEY)) {
    for (const key of [
      "ily-approach-step",
      "ily-surgery-deaths",
      "ily-surgery-failures",
      "ily-checkpoint",
      "ily-astral-journey",
      "ily-astral-nav",
      "ily-house-journey",
      "ily-rainforest-progress",
      "ily-wonderland-progress",
      "ily-lava-lamp-found",
      "ily-lava-heat",
      "ily-shimmer-pending",
    ]) {
      window.localStorage.removeItem(key);
    }
    window.localStorage.setItem(FRESH_START_EPOCH_KEY, "1");
  }
} catch { /* storage unavailable: the stored rows still reset */ }

type State = ApiResponse<typeof api, "getState">;
type CouponRow = State["coupons"][number];

function Heart({ size = 120, colour = "#ff2e88", className = "" }: { size?: number; colour?: string; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`hg-${colour.replace("#", "")}`} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#ffd6e8" />
          <stop offset="45%" stopColor={colour} />
          <stop offset="100%" stopColor="#c2185b" />
        </radialGradient>
      </defs>
      <path
        d="M50 88 C20 64 6 46 6 29 C6 14 17 5 30 5 C40 5 47 11 50 18 C53 11 60 5 70 5 C83 5 94 14 94 29 C94 46 80 64 50 88 Z"
        fill={`url(#hg-${colour.replace("#", "")})`}
        stroke="rgba(255,255,255,.5)" strokeWidth="1"
      />
    </svg>
  );
}

const SCENE_TINT: Record<LocationId, string> = {
  seed: "radial-gradient(ellipse at 50% 42%, #22071a 0%, #0a0308 62%, #050203 100%)",
  garden: "radial-gradient(ellipse at 50% 30%, #0d1a10 0%, #060a07 58%, #040503 100%)",
  reef: "radial-gradient(ellipse at 50% 26%, #0a1c2c 0%, #050d16 58%, #030608 100%)",
  house: "radial-gradient(ellipse at 50% 38%, #200a24 0%, #0d0512 60%, #060308 100%)",
  kaleidoscope: "radial-gradient(circle at 50% 42%, #2a0a26 0%, #12040f 55%, #050203 100%)",
  stars: "radial-gradient(ellipse at 50% 30%, #180a2c 0%, #0a0516 58%, #040208 100%)",
  lungs: "radial-gradient(ellipse at 50% 34%, #0a2c3c 0%, #05161f 58%, #030a0e 100%)",
  stomach: "radial-gradient(ellipse at 50% 44%, #38102a 0%, #1c0614 58%, #0d0309 100%)",
};

const SCENE_DOTS = Array.from({ length: 44 }, (_, i) => ({
  x: (i * 37 + 13) % 100,
  y: (i * 53 + 7) % 92,
  r: 0.22 + (i % 4) * 0.14,
  o: 0.14 + (i % 5) * 0.09,
}));

/**
 * Every deliberate glowing star in ILY behaves the same way: a generous,
 * gently pulsing touch target that opens the astral star map.
 */
function GlowingStarButton({
  label,
  onTap,
  className = "",
  glyphSize = 24,
}: {
  label: string;
  onTap: () => void;
  className?: string;
  glyphSize?: number;
}) {
  return (
    <button
      type="button"
      data-tap-combo="exclude"
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onTap();
      }}
      onPointerDown={(e) => e.stopPropagation()}
      className={`flex h-14 w-14 items-center justify-center rounded-full outline-none transition active:scale-90 focus-visible:ring-2 focus-visible:ring-pink-300 ${className}`}
      style={{
        background:
          "radial-gradient(circle, rgba(255,240,247,0.30) 0%, rgba(255,92,168,0.30) 42%, rgba(255,46,136,0) 72%)",
      }}
    >
      <span
        aria-hidden="true"
        className="ily-beat block leading-none text-pink-100"
        style={{
          fontSize: glyphSize,
          textShadow:
            "0 0 10px rgba(255,92,168,0.98), 0 0 26px rgba(255,46,136,0.78)",
        }}
      >
        ✦
      </span>
    </button>
  );
}

/** Sparse black / white / pink line art per place. No panels, no clutter. */
function Scene({
  location,
  children,
  onOpenStarMap,
  starDensity = 1,
  lavenderDensity = 1,
}: {
  location: LocationId;
  children: ReactNode;
  onOpenStarMap: () => void;
  starDensity?: number;
  lavenderDensity?: number;
}) {
  const pink = "rgba(255,143,171,";
  const white = "rgba(255,255,255,";
  return (
    <div className="absolute inset-0 overflow-hidden transition-all duration-1000" style={{ background: SCENE_TINT[location] }}>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {SCENE_DOTS.slice(0, Math.round(SCENE_DOTS.length * Math.min(1, starDensity))).map((d, i) => (
          <circle key={i} cx={d.x} cy={d.y} r={d.r} fill={i % 3 === 0 ? `${pink}${d.o + 0.18})` : `${white}${d.o})`} />
        ))}
        <g stroke={`${white}0.07)`} strokeWidth="0.22">
          <line x1="0" y1="0" x2="38" y2="34" /><line x1="100" y1="0" x2="62" y2="34" />
          <line x1="0" y1="100" x2="38" y2="66" /><line x1="100" y1="100" x2="62" y2="66" />
          <rect x="38" y="34" width="24" height="32" fill="none" stroke={`${pink}0.13)`} />
        </g>
        {location === "seed" && (
          <g fill="none" stroke={`${pink}0.3)`} strokeWidth="0.25">
            <circle cx="50" cy="42" r="10" /><circle cx="50" cy="42" r="17" stroke={`${white}0.14)`} />
            <circle cx="50" cy="42" r="25" stroke={`${pink}0.16)`} />
          </g>
        )}
        {location === "garden" && (
          <g fill="none" strokeWidth="0.3">
            <line x1="0" y1="82" x2="100" y2="82" stroke={`${white}0.18)`} />
            {[12, 30, 50, 70, 88].map((x, i) => (
              <g key={x}>
                <path d={`M${x} 100 C ${x - 4} 88, ${x + 5} 80, ${x} ${66 + (i % 3) * 5}`} stroke="rgba(110,231,160,0.4)" />
                <circle cx={x} cy={63 + (i % 3) * 5} r={2.6 + (i % 2)} stroke={`${pink}0.65)`} />
                <circle cx={x} cy={63 + (i % 3) * 5} r="0.7" fill={`${pink}0.9)`} stroke="none" />
              </g>
            ))}
            <path d="M4 96 Q50 78 96 94" stroke={`${pink}0.2)`} />
          </g>
        )}
        {location === "reef" && (
          <g fill="none" strokeWidth="0.28">
            {[22, 38, 54, 70].map((y, i) => (
              <path key={y} d={`M0 ${y} Q25 ${y - 5} 50 ${y} T100 ${y - 2}`} stroke={i % 2 ? `${pink}0.22)` : "rgba(125,211,252,0.2)"} />
            ))}
            {[18, 36, 58, 78, 90].map((x, i) => (
              <circle key={x} cx={x} cy={76 - i * 11} r={1.6 + (i % 3) * 0.9} stroke={`${white}0.35)`} />
            ))}
            {[14, 84].map((x) => (
              <path key={x} d={`M${x} 100 V84 M${x} 92 q-6 -3 -8 -9 M${x} 89 q6 -3 8 -9`} stroke={`${pink}0.55)`} />
            ))}
          </g>
        )}
        {location === "house" && (
          <g fill="none" strokeWidth="0.3">
            <path d="M28 78 V44 L50 26 L72 44 V78" stroke={`${pink}0.4)`} />
            <path d="M22 46 L50 22 L78 46" stroke={`${white}0.28)`} />
            <rect x="45" y="60" width="10" height="18" stroke={`${pink}0.55)`} />
            <circle cx="50" cy="48" r="4.5" stroke={`${white}0.4)`} />
            <line x1="14" y1="78" x2="86" y2="78" stroke={`${white}0.2)`} />
          </g>
        )}
        {location === "kaleidoscope" && (
          <g fill="none" strokeWidth="0.26">
            {[8, 15, 23, 32].map((r, i) => (
              <rect key={r} x={50 - r} y={44 - r} width={r * 2} height={r * 2}
                transform={`rotate(${i * 15} 50 44)`}
                stroke={i % 2 ? `${pink}0.34)` : `${white}0.16)`} />
            ))}
            <circle cx="50" cy="44" r="5" stroke={`${pink}0.6)`} />
          </g>
        )}
        {location === "lungs" && (
          <g fill="none" strokeWidth="0.28">
            {[24, 42, 62, 80].map((y, i) => (
              <path key={y} d={`M0 ${y} Q25 ${y - 6} 50 ${y} T100 ${y - 3}`} stroke={i % 2 ? "rgba(125,211,252,.3)" : `${pink}0.2)`} />
            ))}
            {[20, 42, 64, 84].map((x, i) => (
              <circle key={x} cx={x} cy={78 - i * 14} r={1.4 + (i % 3)} stroke={`${white}0.32)`} />
            ))}
          </g>
        )}
        {location === "stomach" && (
          <g fill="none" strokeWidth="0.3">
            <path d="M14 96 C10 44 30 12 50 10 C70 12 90 44 86 96" stroke={`${pink}0.36)`} />
            <path d="M26 96 C24 56 36 26 50 24 C64 26 76 56 74 96" stroke={`${white}0.16)`} />
            {[[30, 40], [68, 34], [44, 62], [60, 70], [50, 30]].map(([x, y], i) => (
              <g key={i} transform={`translate(${x} ${y})`}>
                <ellipse cx="-1.8" cy="-1" rx="2.2" ry="1.5" fill={`${pink}0.75)`} stroke="none" transform="rotate(-32 -1.8 -1)" />
                <ellipse cx="1.8" cy="-1" rx="2.2" ry="1.5" fill="rgba(255,209,102,.75)" stroke="none" transform="rotate(32 1.8 -1)" />
              </g>
            ))}
          </g>
        )}
        {location === "stars" && (
          <g fill="none" strokeWidth="0.24">
            <polyline points="16,70 30,44 44,58 58,30 74,48 88,24" stroke={`${pink}0.4)`} />
            <polyline points="24,84 44,66 66,76 84,58" stroke={`${white}0.18)`} />
            <path d="M0 90 Q50 76 100 88" stroke="rgba(110,231,160,0.3)" />
          </g>
        )}
      </svg>
      {location === "garden" && (
        <>
          <Sprigs className="pointer-events-none absolute bottom-0 left-0 w-44 opacity-80 sm:w-64" count={Math.max(0, Math.round(7 * lavenderDensity))} />
          <Sprigs className="pointer-events-none absolute bottom-0 right-0 w-44 opacity-80 sm:w-64" count={Math.max(0, Math.round(7 * lavenderDensity))} />
        </>
      )}
      {(location === "garden" || location === "lungs" || location === "stomach") && (
        <GlowingStarButton
          label={`Tap the glowing star in ${
            location === "garden"
              ? "the garden"
              : location === "lungs"
                ? "the breathing ocean"
                : "the butterfly cave"
          } to open the astral star map`}
          onTap={onOpenStarMap}
          className="absolute right-2 top-[19%] z-20 sm:right-8"
        />
      )}
      <div className="relative z-10 flex h-full flex-col">{children}</div>
    </div>
  );
}

/**
 * The house window: present in every interior scene, always in the same
 * place, one glowing star through it. Nothing covers it; tapping it opens
 * the astral star map and closing returns to the same interior state.
 */
function AstralWindow({ open, onTap }: { open: boolean; onTap: () => void }) {
  const [par, setPar] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const move = (e: PointerEvent) => {
      setPar({
        x: (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2,
        y: (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2,
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);
  return (
    <button
      type="button"
      aria-label={open ? "Close the star map and return through the window" : "Look through the window at the star — open the astral star map"}
      onClick={onTap}
      className="fixed left-3 top-[4.75rem] z-[45] block h-[4.5rem] w-14 transition-transform duration-300 ease-out active:scale-95 sm:h-20 sm:w-16"
      style={{ transform: `translate3d(${par.x * 3}px, ${par.y * 2}px, 0)` }}
    >
      <span
        aria-hidden="true"
        className="relative block h-full w-full overflow-hidden rounded-t-full border border-pink-200/45"
        style={{ background: "linear-gradient(180deg,#1d0620 0%,#2a0a2e 55%,#12030e 100%)", boxShadow: "0 0 18px rgba(255,46,136,0.22), inset 0 0 14px rgba(0,0,0,0.7)" }}
      >
        <span className="absolute left-1/2 top-0 h-full w-px bg-pink-200/30" />
        <span className="absolute left-0 top-[46%] h-px w-full bg-pink-200/30" />
        <span
          className="ily-beat absolute left-1/2 top-[34%] text-[22px] leading-none text-pink-200"
          style={{ textShadow: "0 0 10px rgba(255,92,168,0.95), 0 0 24px rgba(255,46,136,0.7)", transform: `translate(calc(-50% + ${par.x * -2}px), calc(-50% + ${par.y * -1.5}px))` }}
        >
          ✦
        </span>
        <span className="absolute inset-x-1 bottom-1 h-px bg-pink-200/35" />
      </span>
    </button>
  );
}

/* ---------------- Puzzles ---------------- */

function Puzzle({ kind, onProgress, onComplete, onOpenStarMap }: {
  kind: PuzzleKind;
  onProgress: () => void;
  /** Resolves false when saving completion failed, so she can retry. */
  onComplete: () => boolean | Promise<boolean>;
  onOpenStarMap: () => void;
}) {
  const done = useRef(false);
  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    // A failed save (network/server hiccup) must not strand the puzzle:
    // release the guard so the next tap retries completion. Coupon and
    // fragment awards are idempotent server-side, so retry is safe.
    void Promise.resolve(onComplete()).then(
      (ok) => { if (!ok) done.current = false; },
      () => { done.current = false; },
    );
  }, [onComplete]);
  const [count, setCount] = useState(0);
  const [setA, setSetA] = useState<Set<number>>(new Set());
  const [selected, setSelected] = useState<number | null>(null);
  const [angle, setAngle] = useState(0);
  const [note, setNote] = useState("");

  const bump = (next: number, target: number) => {
    setCount(next);
    onProgress();
    if (next >= target) finish();
  };

  useEffect(() => {
    if (kind !== "kaleidoscope") return;
    const a = ((angle % 360) + 360) % 360;
    if (a >= 118 && a <= 152 && angle !== 0) {
      const t = setTimeout(finish, 650);
      return () => clearTimeout(t);
    }
  }, [angle, kind, finish]);

  if (kind === "heartbeat") {
    return (
      <div className="flex flex-col items-center gap-3">
        <button type="button" aria-label="Tap the heart in rhythm"
          onClick={() => bump(count + 1, HEARTBEAT_PUZZLE_TAPS)}
          className="ily-beat ily-glow rounded-full p-2 transition-transform active:scale-90"
          style={{ transform: `scale(${1 + count * 0.07})` }}>
          <Heart size={190} />
        </button>
        <div className="flex gap-2" aria-label={`${count} of ${HEARTBEAT_PUZZLE_TAPS} heartbeats`}>
          {Array.from({ length: HEARTBEAT_PUZZLE_TAPS }, (_, i) => i).map((i) => (
            <span key={i} aria-hidden="true" className="block h-2 w-2 rounded-full"
              style={{ background: i < count ? "#ff2e88" : "rgba(255,214,242,.3)", boxShadow: i < count ? "0 0 8px rgba(255,46,136,.9)" : "none" }} />
          ))}
        </div>
      </div>
    );
  }

  if (kind === "vine") {
    const buds = [[8, 78], [26, 52], [44, 68], [62, 38], [80, 52], [93, 26]];
    const wake = (i: number) => {
      if (setA.has(i)) return;
      const next = new Set(setA); next.add(i); setSetA(next); onProgress();
      if (next.size >= buds.length) finish();
    };
    return (
      <div className="relative mx-auto h-64 w-full max-w-md touch-none"
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - rect.left) / rect.width) * 100;
          const py = ((e.clientY - rect.top) / rect.height) * 100;
          buds.forEach(([x = 0, y = 0], i) => {
            if (Math.hypot(px - x, py - y) < 13) wake(i);
          });
        }}>
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M8 78 Q26 40 44 68 T80 52 T93 26" fill="none" stroke="rgba(110,231,160,.55)" strokeWidth="0.7" strokeDasharray="2 1.6" />
        </svg>
        {buds.map(([x, y], i) => (
          <button key={i} type="button" aria-label={`Wake bud ${i + 1}`}
            onClick={() => wake(i)} onPointerEnter={() => wake(i)}
            className="absolute rounded-full text-2xl transition-all"
            style={{
              left: `${x}%`, top: `${y}%`, width: 52, height: 52,
              background: setA.has(i) ? "radial-gradient(circle,rgba(255,240,247,.9),rgba(255,111,165,.75))" : "rgba(255,255,255,.07)",
              border: "1px solid rgba(255,182,224,.5)",
              color: setA.has(i) ? "#c2185b" : "rgba(255,182,224,.8)",
              boxShadow: setA.has(i) ? "0 0 22px 4px rgba(255,46,136,.45)" : "none",
              transform: `translate(-50%,-50%) scale(${setA.has(i) ? 1.15 : 1})`,
            }}>
            {setA.has(i) ? "✿" : "❀"}
          </button>
        ))}
        <p className="absolute bottom-0 w-full text-center text-sm font-semibold text-pink-100">{setA.size} of {buds.length} buds awake</p>
      </div>
    );
  }

  if (kind === "petals") {
    // The brain-flower: five memory pairs, five great petals. Odd parity,
    // so the last falling petal always lands on "He loves me."
    const symbols = ["✿", "♥", "★", "☾", "✦", "♥", "✦", "✿", "☾", "★"];
    const phrases = ["He loves me.", "He loves me not.", "He loves me.", "He loves me not.", "He loves me."];
    const matched = setA.size / 2;
    const tap = (i: number) => {
      if (setA.has(i) || selected === i || matched >= 5) return;
      if (selected === null) { setSelected(i); onProgress(); return; }
      if (symbols[selected] === symbols[i]) {
        const next = new Set(setA); next.add(selected); next.add(i);
        setSetA(next); setSelected(null); onProgress();
        const pairs = next.size / 2;
        setNote(phrases[pairs - 1] ?? "");
        if (pairs >= 5) {
          // let the last petal land and the reveal breathe before the message
          window.setTimeout(finish, 3400);
        }
      } else {
        setNote("Not a pair — the petals hold on a little longer.");
        setSelected(null);
      }
    };
    const clear = matched / 5; // baggage loosens as petals fall
    const petalAngles = [-128, -64, 0, 64, 128];
    return (
      <div className="relative flex w-full max-w-2xl flex-col items-center">
        {/* the brain-flower, dominant centrepiece of the garden */}
        <div className="relative mt-10" style={{ width: "min(78vw, 430px)", height: "min(64vw, 340px)" }} role="img"
          aria-label={`A pink brain flower with ${5 - matched} of 5 petals still attached`}>
          {/* great radiating petals; each matched pair drops exactly one */}
          {petalAngles.map((ang, i) => {
            const fallen = i < matched;
            return (
              <span key={i} aria-hidden="true"
                className={fallen ? "ily-petal-fall absolute left-1/2 top-[54%]" : "absolute left-1/2 top-[54%] transition-all duration-700"}
                style={{
                  width: "34%", height: "54%",
                  marginLeft: "-17%", marginTop: "-27%",
                  transform: `rotate(${ang}deg) translateY(-46%)`,
                  transformOrigin: "50% 88%",
                  ["--petal-rot" as string]: `${ang}deg`,
                  zIndex: 1,
                }}>
                <svg viewBox="0 0 100 160" className="h-full w-full" aria-hidden="true">
                  <defs>
                    <radialGradient id={`petal-${i}`} cx="50%" cy="88%" r="95%">
                      <stop offset="0%" stopColor="#ff2e88" />
                      <stop offset="55%" stopColor="#ff8fab" />
                      <stop offset="100%" stopColor="#ffd6e8" />
                    </radialGradient>
                  </defs>
                  <path d="M50 158 C14 118 6 58 50 2 C94 58 86 118 50 158 Z" fill={`url(#petal-${i})`} opacity="0.92" />
                  <path d="M50 150 C50 104 50 52 50 12" stroke="rgba(194,24,91,.45)" strokeWidth="2.4" fill="none" />
                </svg>
              </span>
            );
          })}

          {/* stem and leaves */}
          <svg viewBox="0 0 200 120" className="absolute left-1/2 top-[58%] w-[46%] -translate-x-1/2" aria-hidden="true" style={{ zIndex: 0 }}>
            <path d="M100 0 C94 44 106 78 100 118" stroke="rgba(74,190,110,.85)" strokeWidth="7" fill="none" strokeLinecap="round" />
            <path d="M100 62 C66 44 40 50 26 76 C54 88 84 84 100 62 Z" fill="rgba(74,190,110,.75)" />
            <path d="M101 84 C132 64 158 68 174 92 C148 106 116 104 101 84 Z" fill="rgba(110,231,160,.65)" />
          </svg>

          {/* grey knots, thorns and heavy wisps clinging on — dissolving */}
          <div aria-hidden="true" className="absolute inset-0 transition-all duration-1000"
            style={{ opacity: 1 - clear * 0.92, transform: `scale(${1 + clear * 0.14})`, zIndex: 3, pointerEvents: "none" }}>
            {[[16, 30], [82, 24], [10, 58], [90, 54], [30, 12], [68, 10]].map(([x, y], i) => (
              <span key={i} className="absolute rounded-full"
                style={{
                  left: `${x}%`, top: `${y}%`, width: 54 + (i % 3) * 22, height: 30 + (i % 2) * 16,
                  background: "radial-gradient(ellipse, rgba(90,90,105,.75), rgba(90,90,105,0) 70%)",
                  filter: "blur(3px)", transform: `translate(-50%,-50%) rotate(${i * 37}deg)`,
                }} />
            ))}
            <svg viewBox="0 0 300 200" className="absolute inset-0 h-full w-full" aria-hidden="true">
              {[[52, 66], [248, 58], [36, 118], [264, 112], [96, 30], [206, 26]].map(([x, y], i) => (
                <g key={i} transform={`translate(${x} ${y}) rotate(${i * 53})`}>
                  <circle r="9" fill="none" stroke="rgba(120,120,135,.9)" strokeWidth="3.4" />
                  <circle r="4.5" fill="none" stroke="rgba(90,90,105,.9)" strokeWidth="2.6" />
                  <path d="M0 -16 L5 -2 L-5 -2 Z" fill="rgba(105,105,120,.95)" />
                </g>
              ))}
            </svg>
          </div>

          {/* the brain itself: convoluted gyri, brightening as it clears */}
          <svg viewBox="0 0 300 220" className="absolute left-1/2 top-[46%] w-[72%] -translate-x-1/2 -translate-y-1/2 transition-all duration-1000"
            aria-hidden="true"
            style={{
              zIndex: 2,
              filter: `brightness(${0.82 + clear * 0.42}) saturate(${0.85 + clear * 0.55}) drop-shadow(0 0 ${10 + clear * 26}px rgba(255,46,136,${0.25 + clear * 0.5}))`,
            }}>
            <defs>
              <radialGradient id="brain-body" cx="38%" cy="30%" r="85%">
                <stop offset="0%" stopColor="#ffd6e8" />
                <stop offset="45%" stopColor="#ff8fab" />
                <stop offset="100%" stopColor="#e7548f" />
              </radialGradient>
              <clipPath id="brain-clip">
                <path d="M150 26 C118 8 72 20 56 54 C30 66 24 104 42 128 C34 162 62 192 96 188 C112 206 140 204 150 190 C160 204 188 206 204 188 C238 192 266 162 258 128 C276 104 270 66 244 54 C228 20 182 8 150 26 Z" />
              </clipPath>
            </defs>
            <path d="M150 26 C118 8 72 20 56 54 C30 66 24 104 42 128 C34 162 62 192 96 188 C112 206 140 204 150 190 C160 204 188 206 204 188 C238 192 266 162 258 128 C276 104 270 66 244 54 C228 20 182 8 150 26 Z"
              fill="url(#brain-body)" stroke="rgba(255,214,232,.65)" strokeWidth="2" />
            <g clipPath="url(#brain-clip)" fill="none" strokeLinecap="round">
              <path d="M150 22 C146 70 154 140 150 194" stroke="rgba(160,30,85,.55)" strokeWidth="5" />
              {[
                "M62 62 q22 -20 40 -4 q20 16 40 2", "M158 58 q22 -16 40 0 q18 14 38 -2",
                "M48 104 q24 -18 44 -2 q18 14 38 0", "M170 102 q22 -14 42 0 q16 12 36 -4",
                "M66 146 q20 -16 38 -2 q16 12 34 0", "M164 144 q20 -12 38 0 q14 10 30 -2",
                "M84 40 q14 18 4 34 q-8 14 6 28", "M216 38 q-14 18 -4 34 q8 14 -6 28",
                "M96 168 q16 -12 32 -2", "M176 166 q16 -10 30 0",
                "M56 84 q16 10 30 2", "M214 82 q16 8 30 -2",
              ].map((d, i) => (
                <path key={i} d={d} stroke={i % 2 ? "rgba(194,24,91,.5)" : "rgba(255,240,247,.55)"} strokeWidth={i % 2 ? 4.4 : 3} />
              ))}
              {/* neural sparkles multiply as the noise dissolves */}
              {Array.from({ length: 20 }, (_, i) => {
                const on = i < matched * 4;
                const x = 52 + ((i * 47) % 196);
                const y = 36 + ((i * 61) % 150);
                return on ? (
                  <g key={i}>
                    <circle cx={x} cy={y} r="3.2" fill="#fff7ae" />
                    <path d={`M${x - 8} ${y} H${x + 8} M${x} ${y - 8} V${y + 8}`} stroke="rgba(255,247,174,.8)" strokeWidth="1.6" />
                  </g>
                ) : null;
              })}
            </g>
          </svg>
        </div>

        <Sprigs className="pointer-events-none absolute -bottom-4 left-0 w-32 opacity-90 sm:w-44" count={6} />
        <Sprigs className="pointer-events-none absolute -bottom-4 right-0 w-32 opacity-90 sm:w-44" count={6} />

        {/* the phrase each falling petal reveals */}
        <div className="flex min-h-16 flex-col items-center justify-center text-center" aria-live="polite">
          {matched >= 5 ? (
            <>
              <p className="ily-rise text-base font-semibold text-pink-200">Under all the noise, you already know.</p>
              <p className="ily-rise font-display text-3xl font-bold text-white" style={{ textShadow: "0 0 22px rgba(255,46,136,.8)" }}>He loves me.</p>
            </>
          ) : note ? (
            <p key={`${matched}-${note}`} className="ily-rise font-display text-2xl font-bold text-pink-50">{note}</p>
          ) : (
            <p className="text-sm font-semibold text-pink-200/80">Match a pair, and a petal will fall.</p>
          )}
        </div>

        {/* large memory-pair touch targets */}
        <div className="grid w-full max-w-xl grid-cols-5 gap-2 sm:gap-3">
          {symbols.map((sym, i) => {
            const open = setA.has(i) || selected === i;
            return (
              <button key={i} type="button" aria-label={`Memory petal ${i + 1}${open ? ` showing ${sym}` : ""}`}
                onClick={() => tap(i)}
                className="flex aspect-[4/5] w-full items-center justify-center rounded-[46%_54%_52%_48%/58%_46%_54%_42%] text-3xl transition-all active:scale-90 sm:text-4xl"
                style={{
                  background: setA.has(i)
                    ? "radial-gradient(circle at 35% 30%,#fff,#ff8fab 72%)"
                    : open ? "radial-gradient(circle at 35% 30%,rgba(255,255,255,.9),rgba(255,214,232,.75) 72%)" : "radial-gradient(circle at 35% 30%,rgba(255,179,209,.8),rgba(255,46,136,.85) 80%)",
                  color: setA.has(i) ? "#c2185b" : "#fff",
                  opacity: setA.has(i) ? 0.55 : 1,
                  boxShadow: "0 0 20px rgba(255,46,136,.35)",
                }}>
                {open ? sym : "❀"}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-sm font-semibold text-pink-100">{matched} of 5 pairs · {5 - matched} petals holding on</p>
      </div>
    );
  }

  if (kind === "bubbles" || kind === "fireflies") {
    const spots = kind === "bubbles"
      ? [[14, 62], [30, 34], [46, 58], [58, 26], [72, 52], [84, 32], [38, 78]]
      : [[16, 30], [34, 58], [50, 26], [64, 62], [80, 34], [90, 66]];
    const pop = (i: number) => {
      if (setA.has(i)) return;
      const next = new Set(setA); next.add(i); setSetA(next); onProgress();
      if (next.size >= spots.length) finish();
    };
    return (
      <div className="relative mx-auto h-72 w-full max-w-md">
        {spots.map(([x, y], i) => (
          <button key={i} type="button"
            aria-label={kind === "bubbles" ? `Pop bubble ${i + 1}` : `Catch firefly ${i + 1}`}
            onClick={() => pop(i)}
            className="ily-float absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-all"
            style={{
              left: `${x}%`, top: `${y}%`,
              width: kind === "bubbles" ? 58 + (i % 3) * 12 : 52,
              height: kind === "bubbles" ? 58 + (i % 3) * 12 : 52,
              animationDelay: `${i * 0.45}s`,
              opacity: setA.has(i) ? 0 : 1,
              pointerEvents: setA.has(i) ? "none" : "auto",
              background: kind === "bubbles"
                ? "radial-gradient(circle at 32% 28%, rgba(255,255,255,.85), rgba(255,182,224,.22) 55%, rgba(255,46,136,.32))"
                : "radial-gradient(circle, #fff7ae 0%, #ffd166 42%, rgba(255,209,102,0) 72%)",
              border: kind === "bubbles" ? "1px solid rgba(255,214,232,.8)" : "none",
              color: "#7a4a00", fontSize: 20,
            }}>
            {kind === "fireflies" ? "✦" : ""}
          </button>
        ))}
        <p className="absolute bottom-0 w-full text-center text-sm font-semibold text-pink-100">
          {setA.size} of {spots.length} {kind === "bubbles" ? "bubbles popped" : "fireflies caught"}
        </p>
      </div>
    );
  }

  if (kind === "kaleidoscope") {
    const a = ((angle % 360) + 360) % 360;
    const aligned = a >= 118 && a <= 152 && angle !== 0;
    const wedgeColours = ["rgba(255,46,136,.8)", "rgba(139,92,246,.75)", "rgba(34,211,238,.6)", "rgba(255,209,102,.75)", "rgba(255,111,165,.8)"];
    const drag = (e: ReactPointerEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const pointerAngle = Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI;
      const start = (e.currentTarget.dataset.dragStart ?? "").split(",").map(Number);
      if (e.type === "pointerdown") {
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.dataset.dragStart = `${pointerAngle},${angle}`;
      } else if (e.type === "pointermove" && e.buttons > 0 && start.length === 2) {
        let delta = pointerAngle - (start[0] ?? 0);
        if (delta > 180) delta -= 360;
        if (delta < -180) delta += 360;
        setAngle((start[1] ?? 0) + delta);
        onProgress();
      }
    };
    return (
      <div className="flex w-full max-w-2xl flex-col items-center gap-3">
        <div
          role="group"
          aria-label="A giant kaleidoscope eye. Drag to turn the iris until the heart aligns in the golden ring and a star opens in the pupil. The reflected star and pupil star open the astral star map."
          className="relative w-full max-w-xl cursor-grab touch-none select-none active:cursor-grabbing"
          onPointerDown={drag} onPointerMove={drag}
        >
          <svg viewBox="0 0 320 230" className="w-full">
            <defs>
              <clipPath id="iris-clip"><circle cx="160" cy="115" r="80" /></clipPath>
              <radialGradient id="sclera" cx="50%" cy="46%" r="72%">
                <stop offset="0%" stopColor="rgba(255,240,247,.20)" />
                <stop offset="100%" stopColor="rgba(255,240,247,.03)" />
              </radialGradient>
            </defs>
            <path d="M8 115 Q160 -34 312 115 Q160 264 8 115 Z" fill="url(#sclera)" stroke="rgba(255,182,224,.55)" strokeWidth="2" />
            <path d="M28 96 Q160 -6 292 96" fill="none" stroke="rgba(255,214,232,.35)" strokeWidth="1.6" />
            {/* lashes */}
            {[-58, -34, -12, 12, 34, 58].map((dx, i) => (
              <path key={i} d={`M${160 + dx * 2.1} ${52 - Math.abs(dx) * 0.32} q${dx * 0.24} -16 ${dx * 0.42} -24`}
                fill="none" stroke="rgba(255,182,224,.65)" strokeWidth="2.4" strokeLinecap="round" />
            ))}
            <g clipPath="url(#iris-clip)">
              <g transform={`rotate(${angle} 160 115)`}>
                {Array.from({ length: 24 }, (_, i) => {
                  const a0 = (i / 24) * Math.PI * 2;
                  const a1 = ((i + 1) / 24) * Math.PI * 2;
                  const r = 82;
                  return (
                    <path key={i}
                      d={`M160 115 L${160 + Math.cos(a0) * r} ${115 + Math.sin(a0) * r} A${r} ${r} 0 0 1 ${160 + Math.cos(a1) * r} ${115 + Math.sin(a1) * r} Z`}
                      fill={wedgeColours[i % wedgeColours.length]} opacity={i % 2 ? 0.55 : 0.9} />
                  );
                })}
                {Array.from({ length: 36 }, (_, i) => {
                  const ang = (i / 36) * Math.PI * 2;
                  return (
                    <line key={i} x1={160 + Math.cos(ang) * 30} y1={115 + Math.sin(ang) * 30}
                      x2={160 + Math.cos(ang) * 80} y2={115 + Math.sin(ang) * 80}
                      stroke="rgba(255,255,255,.28)" strokeWidth="1" />
                  );
                })}
                {/* the heart riding the iris toward the golden ring */}
                <g transform={`translate(160 41)`}>
                  <path d="M0 14 C-16 2 -20 -6 -13 -13 C-7 -19 0 -15 0 -9 C0 -15 7 -19 13 -13 C20 -6 16 2 0 14 Z"
                    fill="#ff5ca8" stroke="rgba(255,255,255,.8)" strokeWidth="1.2" />
                </g>
              </g>
              <circle cx="160" cy="115" r="80" fill="none" stroke="rgba(20,4,16,.85)" strokeWidth="5" />
              {/* pupil: a star opens here when the pattern aligns */}
              <circle cx="160" cy="115" r="31" fill="#0a0208" stroke="rgba(255,182,224,.5)" strokeWidth="1.4" />
              {/* pupil and reflected window stars are real buttons, layered below */}
              <ellipse cx="128" cy="82" rx="17" ry="9" fill="rgba(255,255,255,.34)" transform="rotate(-28 128 82)" />
            </g>
            <circle cx="160" cy="115" r="94" fill="none" stroke="rgba(255,209,102,.75)" strokeWidth="1.8" strokeDasharray="5 7" />
            <text x="160" y="17" textAnchor="middle" fontSize="19" fill="#ffe9a8">◎</text>
          </svg>
          <GlowingStarButton
            label="Tap the star reflected in the kaleidoscope eye to open the astral star map"
            onTap={onOpenStarMap}
            glyphSize={20}
            className="absolute left-[61.9%] top-[33%] z-10 -translate-x-1/2 -translate-y-1/2"
          />
          <span
            className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 transition-opacity duration-500"
            style={{ opacity: aligned ? 1 : 0.42 }}
          >
            <GlowingStarButton
              label="Tap the star in the pupil to open the astral star map"
              onTap={onOpenStarMap}
              glyphSize={aligned ? 34 : 22}
            />
          </span>
        </div>
        <p role="status" className="text-center text-sm font-semibold text-pink-100">
          {aligned ? "Seen. The pupil is opening…" : "Drag the eye to turn it — bring the heart to the golden ring at the top."}
        </p>
        <div className="flex gap-2">
          {[-30, -15, 15, 30].map((d) => (
            <button key={d} type="button" aria-label={`Turn kaleidoscope ${d > 0 ? "right" : "left"} ${Math.abs(d)} degrees`}
              onClick={() => { setAngle(angle + d); onProgress(); }}
              className="rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 font-bold text-pink-50 backdrop-blur transition active:scale-90">
              {d > 0 ? `↻ ${d}°` : `↺ ${Math.abs(d)}°`}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (kind === "trace" || kind === "constellation") {
    const pts = kind === "trace"
      ? [[14, 76], [30, 44], [46, 64], [62, 34], [78, 56], [90, 28]]
      : [[50, 82], [24, 52], [18, 26], [38, 14], [50, 30], [62, 14], [82, 26], [76, 52]];
    const tap = (i: number) => {
      if (i === count) bump(count + 1, pts.length);
      else setNote(kind === "trace" ? `Gently — light ${count + 1} is next.` : `The stars whisper: ${count + 1} comes next.`);
    };
    return (
      <div className="relative mx-auto h-72 w-full max-w-md">
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {pts.slice(0, Math.max(0, count)).map((p, i) => {
            const q = pts[i + 1];
            if (!q || i + 1 >= count) return null;
            return <line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke="rgba(255,214,242,.8)" strokeWidth="0.5" />;
          })}
        </svg>
        {pts.map(([x, y], i) => (
          <button key={i} type="button"
            aria-label={`${kind === "trace" ? "Light" : "Star"} ${i + 1}`}
            onClick={() => tap(i)}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full font-bold transition-all active:scale-90 ${i === count ? "ily-glow" : ""}`}
            style={{
              left: `${x}%`, top: `${y}%`, width: 52, height: 52,
              background: i < count
                ? "radial-gradient(circle,#fff,#ff6fa5)"
                : i === count ? "radial-gradient(circle,#fff7ae,#ffd166)" : "rgba(255,255,255,.08)",
              color: i < count || i === count ? "#7a1042" : "#ffd6f2",
              border: "1px solid rgba(255,214,242,.7)",
            }}>
            {kind === "constellation" ? "✦" : i + 1}
            <span className="sr-only"> step {i + 1}</span>
          </button>
        ))}
        {note && <p role="status" className="absolute bottom-0 w-full text-center text-sm font-semibold text-pink-100">{note}</p>}
      </div>
    );
  }

  if (kind === "rhythm") {
    const pads = [
      { name: "pink", colour: "#ff2e88" }, { name: "mint", colour: "#34d399" },
      { name: "gold", colour: "#ffd166" }, { name: "violet", colour: "#8b5cf6" },
    ];
    const tap = (i: number) => {
      if (i === count) { setNote(""); bump(count + 1, 4); }
      else { setCount(0); setNote("The machine honks affectionately. Pink first, love."); }
    };
    return (
      <div className="flex flex-col items-center gap-4">
        <div className="flex gap-3">
          {pads.map((p, i) => (
            <button key={p.name} type="button" aria-label={`Tap the ${p.name} pad`}
              onClick={() => tap(i)}
              className={`h-20 w-16 rounded-3xl border border-white/15 text-3xl text-white transition-all active:scale-90 ${i === count ? "ily-glow" : ""}`}
              style={{ background: `radial-gradient(circle at 35% 28%, rgba(255,255,255,.45), ${p.colour} 68%)`, opacity: i < count ? 0.4 : 0.92 }}>
              ♪
            </button>
          ))}
        </div>
        <p role="status" className="text-sm font-semibold text-pink-100">{note || `${count} of 4 notes played`}</p>
      </div>
    );
  }

  if (kind === "colours") {
    const shades = ["#ffe3f1", "#ffb3d1", "#ff8fab", "#ff5ca8", "#ff2e88", "#c2185b"];
    const order = [2, 5, 0, 4, 1, 3];
    const tap = (shadeIdx: number) => {
      if (shadeIdx === count) { setNote(""); bump(count + 1, shades.length); }
      else setNote("The kaleidoscope blushes. Softest blush first.");
    };
    return (
      <div className="flex flex-col items-center gap-4">
        <div aria-hidden="true" className="flex overflow-hidden rounded-full border border-white/30">
          {shades.map((c) => <span key={c} style={{ background: c, width: 34, height: 12 }} />)}
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          {order.map((shadeIdx) => (
            <button key={shadeIdx} type="button" aria-label={`Colour orb ${shadeIdx + 1} of 6, ${shadeIdx === 0 ? "softest blush" : shadeIdx === 5 ? "deepest magenta" : "pink shade"}`}
              onClick={() => tap(shadeIdx)}
              className="h-16 w-16 rounded-full transition-all active:scale-90"
              style={{
                background: `radial-gradient(circle at 34% 28%, rgba(255,255,255,.8), ${shades[shadeIdx]} 68%)`,
                opacity: shadeIdx < count ? 0.3 : 1,
                boxShadow: "0 0 18px rgba(255,46,136,.5)",
              }} />
          ))}
        </div>
        <p role="status" className="text-sm font-semibold text-pink-100">{note || `${count} of 6 colours arranged`}</p>
      </div>
    );
  }

  // assemble
  const fragSpots = [[16, 24], [84, 20], [14, 78], [86, 76]];
  const place = (i: number) => {
    if (setA.has(i)) return;
    const next = new Set(setA); next.add(i); setSetA(next); onProgress();
    if (next.size >= 4) finish();
  };
  return (
    <div className="relative mx-auto h-72 w-full max-w-md">
      <div aria-hidden="true" className="absolute left-1/2 top-1/2 grid h-44 w-44 -translate-x-1/2 -translate-y-1/2 grid-cols-2 overflow-hidden rounded-3xl border border-pink-200/60" style={{ boxShadow: "0 0 36px rgba(255,46,136,.45)" }}>
        {[0, 1, 2, 3].map((q) => (
          <div key={q} className="flex items-center justify-center text-3xl text-white transition-all duration-700"
            style={{
              background: setA.has(q)
                ? ["linear-gradient(135deg,#ff8fab,#ff2e88)", "linear-gradient(225deg,#ffd6e8,#c084fc)", "linear-gradient(45deg,#7edba6,#ff6fa5)", "linear-gradient(315deg,#ffd166,#ff2e88)"][q]
                : "rgba(255,255,255,.07)",
            }}>
            {setA.has(q) ? "♥" : ""}
          </div>
        ))}
      </div>
      {fragSpots.map(([x, y], i) => (
        <button key={i} type="button" aria-label={`Settle fragment ${i + 1} into the frame`}
          onClick={() => place(i)}
          className="ily-float absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl text-2xl text-white transition-all"
          style={{
            left: `${x}%`, top: `${y}%`, width: 58, height: 58, animationDelay: `${i * 0.5}s`,
            opacity: setA.has(i) ? 0 : 1, pointerEvents: setA.has(i) ? "none" : "auto",
            background: ["linear-gradient(135deg,#ff8fab,#ff2e88)", "linear-gradient(225deg,#ffd6e8,#c084fc)", "linear-gradient(45deg,#7edba6,#ff6fa5)", "linear-gradient(315deg,#ffd166,#ff2e88)"][i],
            boxShadow: "0 0 22px rgba(255,46,136,.6)",
          }}>
          ✦
        </button>
      ))}
      <p className="absolute bottom-0 w-full text-center text-sm font-semibold text-pink-100">{setA.size} of 4 fragments home</p>
    </div>
  );
}

/* ---------------- Shared pieces ---------------- */

interface TooltipInfo { title: string; what: string; how: string; why: string }

function OrbButton({ label, glyph, onTap, tooltip, showTooltip, badge }: {
  label: string; glyph: string; onTap: () => void;
  tooltip: TooltipInfo; showTooltip: (t: TooltipInfo) => void; badge?: number;
}) {
  const timer = useRef<number | null>(null);
  const longPressed = useRef(false);
  return (
    <button type="button" aria-label={label}
      className="relative flex h-11 w-11 flex-col items-center justify-center rounded-full border border-white/15 text-lg text-pink-200/85 transition active:scale-90"
      style={{ background: "rgba(255,255,255,0.04)" }}
      onPointerDown={() => {
        longPressed.current = false;
        timer.current = window.setTimeout(() => { longPressed.current = true; showTooltip(tooltip); }, 550);
      }}
      onPointerUp={() => { if (timer.current) window.clearTimeout(timer.current); }}
      onPointerLeave={() => { if (timer.current) window.clearTimeout(timer.current); }}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => { if (!longPressed.current) onTap(); }}>
      <span aria-hidden="true">{glyph}</span>
      {badge !== undefined && badge > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#ff2e88] px-1 text-[11px] font-bold text-white">{badge}</span>
      )}
    </button>
  );
}

function Overlay({ title, onClose, children, dark = false }: {
  title: string; onClose: () => void; children: ReactNode; dark?: boolean;
}) {
  return (
    <div data-tap-combo="exclude" className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center" role="dialog" aria-label={title}>
      <div className="ily-rise max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-white/10 bg-[#0d040c]/95 py-5 pl-20 pr-5 pb-safe text-pink-50 sm:rounded-3xl sm:p-7" data-dark={dark || undefined}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="font-display text-2xl font-bold">{title}</h2>
          <button type="button" aria-label={`Close ${title}`} onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-xl font-bold transition active:scale-90">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function QuestionCard({ question, onAnswer, busy }: {
  question: Question;
  onAnswer: (answer: string, skipped: boolean) => void;
  busy: boolean;
}) {
  const [free, setFree] = useState("");
  const [error, setError] = useState("");
  const glyph = question.kind === "stars" ? "✦" : question.kind === "colour" ? "●" : "✿";
  const colourFor = (opt: string) =>
    ({ "Hot pink": "#ff2e88", "Blush pink": "#ffb3d1", Mint: "#6ee7b7", Violet: "#c4b5fd", Gold: "#fbbf24", "Midnight blue": "#3b4a8f" } as Record<string, string>)[opt] ?? "#ff6fa5";
  return (
    <div className="ily-rise mx-auto w-full max-w-lg rounded-3xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur">
      <p className="text-center text-xs font-bold uppercase tracking-widest text-pink-300">a flower is asking</p>
      <h3 className="font-display mt-1 text-center text-xl font-bold text-white">{question.prompt}</h3>
      {question.options.length > 0 && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {question.options.map((opt) => (
            <button key={opt} type="button" disabled={busy}
              aria-label={`Answer: ${opt}`}
              onClick={() => onAnswer(opt, false)}
              className="rounded-full border border-pink-200/30 px-4 py-2.5 font-semibold text-pink-50 transition active:scale-95 disabled:opacity-50"
              style={{
                background: question.kind === "colour"
                  ? `radial-gradient(circle at 34% 28%, rgba(255,255,255,.35), ${colourFor(opt)} 78%)`
                  : "rgba(255,143,171,0.08)",
              }}>
              <span aria-hidden="true">{glyph} </span>{opt}
            </button>
          ))}
        </div>
      )}
      <form className="mt-4 flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        if (!free.trim()) { setError("Write a little leaf-note, or skip — both are fine."); return; }
        onAnswer(free.trim(), false);
      }}>
        <input {...FIELDS.answerQuestion.answer} aria-label="Your own answer" value={free} onChange={(e) => setFree(e.target.value)}
          placeholder="…or write your own on a leaf"
          className="min-w-0 flex-1 rounded-full border border-white/20 bg-black/40 px-4 py-2 text-white outline-none placeholder:text-pink-200/50 focus:border-pink-300" />
        <button type="submit" disabled={busy}
          className="shrink-0 rounded-full bg-[#ff2e88] px-4 py-2 font-bold text-white transition active:scale-95 disabled:opacity-50">
          Plant it
        </button>
      </form>
      {error && <p role="status" className="mt-2 text-center text-sm font-semibold text-pink-300">{error}</p>}
      <button type="button" disabled={busy} onClick={() => onAnswer("", true)}
        className="mx-auto mt-3 block rounded-full px-4 py-1.5 text-sm font-semibold text-pink-300 underline decoration-dotted underline-offset-4">
        Skip this flower
      </button>
    </div>
  );
}

const ABSTRACT_QUADS = [
  "linear-gradient(135deg,#ff8fab,#ff2e88)",
  "linear-gradient(225deg,#ffd6e8,#c084fc)",
  "linear-gradient(45deg,#7edba6,#ff6fa5)",
  "linear-gradient(315deg,#ffd166,#ff2e88)",
];

function MemoryFrame({ slot, fragments, caption }: {
  slot: number; fragments: Set<string>; caption: string;
}) {
  const collected = [0, 1, 2, 3].filter((q) => fragments.has(`p${slot}-${q}`)).length;
  const complete = collected === 4;
  return (
    <figure className="flex flex-col items-center gap-2">
      <div className="grid aspect-[3/4] w-full grid-cols-2 overflow-hidden rounded-3xl border border-white/15" role="img"
        aria-label={complete ? caption : `Memory ${slot + 1}, ${collected} of 4 fragments collected`}>
        {[0, 1, 2, 3].map((q) => {
          const has = fragments.has(`p${slot}-${q}`);
          return (
            <div key={q} className="relative overflow-hidden">
              <div className="flex h-full w-full items-center justify-center text-2xl text-white/90"
                style={{ background: has ? ABSTRACT_QUADS[q] : "rgba(255,182,224,.14)" }}>
                {has ? "♥" : "✦"}
              </div>
            </div>
          );
        })}
      </div>
      <figcaption className="text-center text-sm font-semibold text-pink-100">
        {collected > 0 ? caption : "A memory is growing…"}
        <span className="block text-xs font-medium text-pink-300">{collected}/4 fragments{complete ? " · complete ♥" : ""}</span>
      </figcaption>
    </figure>
  );
}



/* ---------------- Organ zones ---------------- */

/** Purple-pink sprigs, swaying. Purely a calming presence. */
function Sprigs({ className = "", count = 7 }: { className?: string; count?: number }) {
  return (
    <svg viewBox="0 0 200 120" className={className} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const x = 16 + i * (168 / Math.max(1, count - 1));
        const h = 62 + ((i * 29) % 34);
        return (
          <g key={i} className="ily-sway" style={{ transformOrigin: `${x}px 118px`, animationDelay: `${i * 0.45}s` }}>
            <path d={`M${x} 118 C ${x - 3} ${118 - h * 0.5}, ${x + 3} ${118 - h * 0.8}, ${x} ${118 - h}`}
              stroke="rgba(110,180,130,.75)" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            {Array.from({ length: 7 }, (_, j) => {
              const y = 118 - h + j * 6.5;
              const w = 6.5 - j * 0.55;
              return (
                <g key={j}>
                  <ellipse cx={x - w * 0.62} cy={y} rx={w * 0.62} ry="4.4" fill={j % 2 ? "rgba(196,141,253,.9)" : "rgba(232,121,249,.85)"} transform={`rotate(-28 ${x - w * 0.62} ${y})`} />
                  <ellipse cx={x + w * 0.62} cy={y - 2} rx={w * 0.62} ry="4.4" fill={j % 2 ? "rgba(232,121,249,.85)" : "rgba(167,139,250,.9)"} transform={`rotate(28 ${x + w * 0.62} ${y - 2})`} />
                </g>
              );
            })}
            <ellipse cx={x} cy={114 - h} rx="3.6" ry="5.4" fill="rgba(240,171,252,.95)" />
          </g>
        );
      })}
    </svg>
  );
}

/**
 * The breathing ocean: twin pink lungs as coral sea-fans. Press and hold to
 * inhale, release to exhale — or follow the slow guided rhythm. No fail
 * state, no forced holds; a calming place to return to anytime.
 */
function LungsZone({ soundOn, rate = 1 }: { soundOn: boolean; rate?: number }) {
  const [breath, setBreath] = useState(0);
  const [guided, setGuided] = useState(false);
  const [label, setLabel] = useState("breathe with me");
  const [tick, setTick] = useState(0);
  const holding = useRef(false);
  const breathRef = useRef(0);
  const guidedStart = useRef(0);
  const audio = useRef<{ ctx: AudioContext; gain: GainNode; filter: BiquadFilterNode } | null>(null);
  const reduced = useRef(typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const ensureSound = () => {
    if (!soundOn || audio.current) return;
    try {
      const ctxA = new AudioContext();
      const len = ctxA.sampleRate * 2;
      const buffer = ctxA.createBuffer(1, len, ctxA.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }
      const src = ctxA.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctxA.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 420;
      const gain = ctxA.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(ctxA.destination);
      src.start();
      audio.current = { ctx: ctxA, gain, filter };
    } catch { /* silence is fine here */ }
  };

  useEffect(() => {
    let raf = 0;
    let last = performance.now() / 1000;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const now = performance.now() / 1000;
      const dt = Math.min(0.05, now - last);
      last = now;
      setTick(now);
      if (guided) {
        const cycle = ((now - guidedStart.current) * rate) % 12;
        if (cycle < 4) {
          breathRef.current = 0.5 - 0.5 * Math.cos((cycle / 4) * Math.PI);
          setLabel(`inhale · ${Math.ceil(4 - cycle)}`);
        } else if (cycle < 6) {
          breathRef.current = 1;
          setLabel(`hold · ${Math.ceil(6 - cycle)}`);
        } else {
          breathRef.current = 0.5 + 0.5 * Math.cos(((cycle - 6) / 6) * Math.PI);
          setLabel(`exhale · ${Math.ceil(12 - cycle)}`);
        }
      } else if (holding.current) {
        breathRef.current = Math.min(1, breathRef.current + dt / 4);
        setLabel("inhale");
      } else {
        breathRef.current = Math.max(0, breathRef.current - dt / 6);
        setLabel(breathRef.current > 0.04 ? "exhale" : "breathe with me");
      }
      setBreath(breathRef.current);
      const a = audio.current;
      if (a) {
        const target = soundOn ? 0.012 + breathRef.current * 0.05 : 0;
        a.gain.gain.setTargetAtTime(target, a.ctx.currentTime, 0.25);
        a.filter.frequency.setTargetAtTime(340 + breathRef.current * 520, a.ctx.currentTime, 0.25);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [guided, soundOn]);

  useEffect(() => () => {
    if (audio.current) void audio.current.ctx.close().catch(() => undefined);
  }, []);

  const amp = reduced.current ? 0.35 : 1;
  const lungScale = 1 + breath * 0.13 * amp;
  const bubbles = Array.from({ length: 22 }, (_, i) => {
    const speed = reduced.current ? 0.008 : 0.02 + breath * 0.012;
    const u = ((i * 0.37) + tick * speed * (0.6 + (i % 5) * 0.16)) % 1;
    return { x: 8 + ((i * 41) % 84), y: 94 - u * 84, r: 0.7 + (i % 4) * 0.55, o: (1 - u) * 0.55 };
  });

  const lung = (side: -1 | 1) => (
    <g transform={`translate(${side < 0 ? 118 : 202} 128) scale(${side * lungScale} ${lungScale})`}>
      <path d="M0 -52 C34 -58 58 -30 56 8 C54 48 34 78 6 82 C-14 84 -24 62 -22 30 C-20 -6 -16 -46 0 -52 Z"
        fill="rgba(255,143,171,.34)" stroke="rgba(255,182,224,.85)" strokeWidth="2" />
      {[
        "M-8 -46 C8 -30 22 -14 30 6", "M-10 -30 C10 -22 30 -8 42 12",
        "M-12 -8 C8 -4 28 6 40 26", "M-12 16 C4 20 20 32 30 50",
        "M-8 42 C4 46 14 58 20 70", "M8 -40 C18 -24 26 -6 30 14",
        "M30 6 q14 2 20 14", "M42 12 q10 8 12 20", "M40 26 q8 10 8 22",
      ].map((d, i) => (
        <path key={i} d={d} fill="none" stroke={i % 2 ? "rgba(255,111,165,.75)" : "rgba(255,214,232,.65)"} strokeWidth={i < 6 ? 3.4 : 2.2} strokeLinecap="round" />
      ))}
      {[[30, 6], [42, 12], [40, 26], [30, 50], [20, 70]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={3.4 + breath * 2.2} fill="rgba(255,214,232,.8)" />
      ))}
    </g>
  );

  return (
    <div className="flex w-full max-w-2xl flex-col items-center">
      <p className="text-xs font-bold uppercase tracking-[0.22em] text-sky-200/80">the breathing ocean</p>
      <h2 className="font-display mt-1 text-center text-3xl font-bold text-white">Two lungs, one tide</h2>
      <button
        type="button"
        aria-label="Press and hold to inhale, release to exhale"
        className="relative mt-2 block w-full max-w-xl touch-none select-none rounded-[32px] outline-none"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); holding.current = true; ensureSound(); }}
        onPointerUp={() => { holding.current = false; }}
        onPointerCancel={() => { holding.current = false; }}
        onPointerLeave={() => { holding.current = false; }}
      >
        <svg viewBox="0 0 320 250" className="w-full" role="img" aria-label="Twin pink lungs breathing in gentle ocean water">
          <defs>
            <radialGradient id="ocean-glow" cx="50%" cy="42%" r="75%">
              <stop offset="0%" stopColor="rgba(56,150,190,.34)" />
              <stop offset="100%" stopColor="rgba(4,20,32,0)" />
            </radialGradient>
          </defs>
          <rect width="320" height="250" fill="url(#ocean-glow)" rx="28" />
          {[36, 78, 196, 226].map((y, i) => (
            <path key={y} fill="none" stroke={i % 2 ? "rgba(125,211,252,.3)" : "rgba(255,182,224,.22)"} strokeWidth="1.6"
              d={`M0 ${y + Math.sin(tick * 0.7 + i) * 3 * amp} Q80 ${y - 9 - breath * 7} 160 ${y} T320 ${y - 4}`} />
          ))}
          {bubbles.map((b, i) => (
            <circle key={i} cx={(b.x / 100) * 320} cy={(b.y / 100) * 250} r={b.r * 2.2}
              fill="none" stroke={`rgba(214,240,255,${b.o})`} strokeWidth="1" />
          ))}
          {/* trachea and bronchi, Dayne and Riss breathing together */}
          <path d="M160 14 V62" stroke="rgba(255,214,232,.9)" strokeWidth="9" strokeLinecap="round" />
          {[24, 36, 48].map((y) => (
            <path key={y} d={`M151 ${y} H169`} stroke="rgba(255,143,171,.7)" strokeWidth="2.4" strokeLinecap="round" />
          ))}
          <path d="M160 60 C140 70 126 78 116 92 M160 60 C180 70 194 78 204 92"
            fill="none" stroke="rgba(255,182,224,.9)" strokeWidth="6" strokeLinecap="round" />
          {lung(-1)}
          {lung(1)}
          {/* ECG residue, softening as the breath slows */}
          <polyline fill="none" stroke={`rgba(255,143,171,${0.5 - breath * 0.22})`} strokeWidth="1.6"
            points={Array.from({ length: 41 }, (_, i) => {
              const x = 24 + i * 6.8;
              const ph = ((i / (7 + breath * 5)) + tick * (0.32 - breath * 0.12)) % 1;
              const y = 238 - (ph > 0.46 && ph < 0.54 ? Math.sin(((ph - 0.46) / 0.08) * Math.PI) * 13 : 0);
              return `${x},${y}`;
            }).join(" ")} />
        </svg>
        <span aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-9 text-center text-sm font-semibold tracking-[0.28em] text-sky-100/90">
          {label}
        </span>
      </button>
      <p className="max-w-md text-center text-sm font-medium text-pink-100/85">
        Press and hold to inhale. Let go to exhale. Stay as long as you like.
      </p>
      <button type="button" aria-pressed={guided}
        aria-label={guided ? "Stop the guided breathing rhythm" : "Start the guided breathing rhythm, inhale 4, hold 2, exhale 6"}
        onClick={() => {
          ensureSound();
          if (!guided) guidedStart.current = performance.now() / 1000;
          setGuided(!guided);
        }}
        className={`mt-3 rounded-full border px-5 py-2.5 font-bold transition active:scale-95 ${guided ? "border-pink-300/70 bg-pink-500/25 text-white" : "border-white/20 bg-white/[0.05] text-pink-100"}`}>
        {guided ? "Resting with the tide…" : "Guide me · in 4, hold 2, out 6"}
      </button>
    </div>
  );
}

/**
 * The butterfly cave: a warm pink chamber of glowing butterflies. Feeding
 * them favourite things gathers them, shifts their colours, and sends one
 * off carrying a fragment of light or a dinner/dessert coupon.
 */
function StomachZone({ onFeed, busy }: {
  onFeed: (question: Question, answer: string) => void;
  busy: boolean;
}) {
  const feedKeys = ["food", "drink", "breakfast", "dessert"];
  const [qIdx, setQIdx] = useState(0);
  const [fed, setFed] = useState(0);
  const [tick, setTick] = useState(0);
  const [carrier, setCarrier] = useState(0);
  const question = QUESTIONS.find((q) => q.key === feedKeys[qIdx]);
  const palettes = [
    ["#ffb3d1", "#ff8fab"], ["#ffd166", "#ff8fab"], ["#7edba6", "#ffd166"],
    ["#c4b5fd", "#ff8fab"], ["#ff5ca8", "#ffd6e8"],
  ];
  const palette = palettes[Math.min(fed, palettes.length - 1)] ?? palettes[0]!;

  useEffect(() => {
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      setTick(performance.now() / 1000);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const answer = (opt: string) => {
    if (!question) return;
    onFeed(question, opt);
    setFed(Math.min(4, fed + 1));
    setCarrier(tick);
    setQIdx(qIdx + 1);
  };

  const gather = fed / 4;
  const butterflies = Array.from({ length: 16 }, (_, i) => {
    const scatterX = 30 + ((i * 53) % 260);
    const scatterY = 36 + ((i * 71) % 150);
    const ang = (i / 16) * Math.PI * 2 + tick * 0.24;
    const ringX = 160 + Math.cos(ang) * (52 + (i % 3) * 17);
    const ringY = 118 + Math.sin(ang) * (34 + (i % 3) * 12);
    const x = scatterX + (ringX - scatterX) * gather + Math.sin(tick * 1.7 + i * 2.3) * 7;
    const y = scatterY + (ringY - scatterY) * gather + Math.cos(tick * 2.1 + i * 1.7) * 6;
    const flap = 0.35 + 0.65 * Math.abs(Math.sin(tick * 9 + i * 1.9));
    return { x, y, flap, size: 7 + (i % 4) * 2.4 };
  });
  const carrierU = Math.min(1, Math.max(0, (tick - carrier) / 2.6));

  return (
    <div className="flex w-full max-w-2xl flex-col items-center">
      <p className="text-xs font-bold uppercase tracking-[0.22em] text-pink-300">the butterfly cave</p>
      <h2 className="font-display mt-1 text-center text-3xl font-bold text-white">Butterflies, obviously</h2>
      <svg viewBox="0 0 320 240" className="mt-1 w-full max-w-xl" role="img"
        aria-label={`A warm pink cave with ${fed === 0 ? "scattered" : "gathering"} glowing butterflies`}>
        <defs>
          <radialGradient id="cave-glow" cx="50%" cy="52%" r="72%">
            <stop offset="0%" stopColor="rgba(255,143,171,.42)" />
            <stop offset="62%" stopColor="rgba(160,40,95,.22)" />
            <stop offset="100%" stopColor="rgba(40,4,24,0)" />
          </radialGradient>
        </defs>
        <path d="M18 232 C8 120 52 22 160 14 C268 22 312 120 302 232 Z" fill="url(#cave-glow)" stroke="rgba(255,182,224,.4)" strokeWidth="1.6" />
        <path d="M44 232 C40 140 72 52 160 42 C248 52 280 140 276 232" fill="none" stroke="rgba(255,214,232,.22)" strokeWidth="1.4" />
        {Array.from({ length: 26 }, (_, i) => (
          <circle key={i} cx={34 + ((i * 47) % 252)} cy={34 + ((i * 67) % 186)} r={1 + (i % 3) * 0.7}
            fill={`rgba(255,214,240,${0.16 + 0.3 * Math.abs(Math.sin(tick * 1.6 + i))})`} />
        ))}
        {/* the warm heart of the cave they gather around */}
        <circle cx="160" cy="118" r={17 + fed * 3.4 + Math.sin(tick * 2.2) * 1.6} fill="rgba(255,209,102,.28)" />
        <circle cx="160" cy="118" r={8 + fed * 1.8} fill="rgba(255,233,168,.9)" />
        {butterflies.map((b, i) => (
          <g key={i} transform={`translate(${b.x} ${b.y})`}>
            <ellipse cx={-b.size * 0.62 * b.flap} cy={-b.size * 0.3} rx={b.size * 0.72 * b.flap} ry={b.size * 0.52}
              fill={palette[0]} opacity="0.92" transform={`rotate(-32 ${-b.size * 0.62 * b.flap} ${-b.size * 0.3})`} />
            <ellipse cx={b.size * 0.62 * b.flap} cy={-b.size * 0.3} rx={b.size * 0.72 * b.flap} ry={b.size * 0.52}
              fill={palette[1]} opacity="0.92" transform={`rotate(32 ${b.size * 0.62 * b.flap} ${-b.size * 0.3})`} />
            <ellipse cx={-b.size * 0.45 * b.flap} cy={b.size * 0.42} rx={b.size * 0.5 * b.flap} ry={b.size * 0.38} fill={palette[1]} opacity="0.8" />
            <ellipse cx={b.size * 0.45 * b.flap} cy={b.size * 0.42} rx={b.size * 0.5 * b.flap} ry={b.size * 0.38} fill={palette[0]} opacity="0.8" />
            <rect x="-1.3" y={-b.size * 0.62} width="2.6" height={b.size * 1.24} rx="1.3" fill="#5c0f3d" />
            <path d={`M0 ${-b.size * 0.62} q-5 -6 -9 -7 M0 ${-b.size * 0.62} q5 -6 9 -7`} stroke="#5c0f3d" strokeWidth="1.3" fill="none" strokeLinecap="round" />
          </g>
        ))}
        {fed > 0 && carrierU < 1 && (
          <g transform={`translate(${160 + carrierU * 118} ${118 - Math.sin(carrierU * Math.PI) * 66 - carrierU * 26})`} opacity={1 - carrierU * 0.35}>
            <ellipse cx="-8" cy="-4" rx="10" ry="7" fill={palette[0]} transform="rotate(-32 -8 -4)" />
            <ellipse cx="8" cy="-4" rx="10" ry="7" fill={palette[1]} transform="rotate(32 8 -4)" />
            <rect x="-1.5" y="-8" width="3" height="16" rx="1.5" fill="#5c0f3d" />
            <text x="0" y="24" textAnchor="middle" fontSize="15" fill="#ffd6f2">✦</text>
          </g>
        )}
      </svg>
      {question ? (
        <div className="w-full max-w-lg text-center">
          <p className="font-display text-xl font-bold text-white">{question.prompt}</p>
          <p className="mt-1 text-sm font-medium text-pink-200/85">Answer, and the butterflies gather. {fed} of 4 fed.</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {question.options.map((opt) => (
              <button key={opt} type="button" disabled={busy} aria-label={`Feed the butterflies: ${opt}`}
                onClick={() => answer(opt)}
                className="rounded-full border border-pink-200/30 bg-pink-500/10 px-4 py-2.5 font-semibold text-pink-50 transition active:scale-95 disabled:opacity-50">
                {opt}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="text-center">
          <p className="font-display text-xl font-bold text-white">Full of butterflies, all of them yours.</p>
          <p className="mt-1 text-sm font-medium text-pink-200/85">They carried your favourites off to the coupon tree and Dayne's journal.</p>
          <button type="button" onClick={() => { setQIdx(0); setFed(0); }}
            className="mt-3 rounded-full border border-white/20 bg-white/[0.05] px-5 py-2.5 font-bold text-pink-100 transition active:scale-95">
            Feed them again
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------------- Main world ---------------- */

type Stage = "puzzle" | "message" | "questions" | "house" | "rainforest" | "wonderland" | "volcano" | "temple" | "wormhole" | "finale" | "endless" | "visit";
type OverlayKind = "stars" | "coupons" | "album" | "journal" | "grow" | "endless-question" | null;

export function App() {
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const data = state.data;

  const [beatIdx, setBeatIdx] = useState<number | null>(null);
  const [stage, setStage] = useState<Stage>("puzzle");
  const [qIdx, setQIdx] = useState(0);
  const [overlay, setOverlay] = useState<OverlayKind>(null);
  const [activityOpen, setActivityOpen] = useState(false);
  const [mapReturnOverlay, setMapReturnOverlay] = useState<OverlayKind>(null);
  const [visitLoc, setVisitLoc] = useState<LocationId>("garden");
  const [tooltip, setTooltip] = useState<TooltipInfo | null>(null);
  const [notice, setNotice] = useState("");
  const [soundOn, setSoundOn] = useState(true);
  const [introDone, setIntroDone] = useState(false);
  const [introReplay, setIntroReplay] = useState(false);
  const [hintVisible, setHintVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [growKind, setGrowKind] = useState<"flower" | "note">("flower");
  const [growText, setGrowText] = useState("");
  const [growColour, setGrowColour] = useState("#ff2e88");
  const [resetArmed, setResetArmed] = useState(false);
  const [restartOpen, setRestartOpen] = useState(false);
  const [restartResetArmed, setRestartResetArmed] = useState(false);
  const [restartBusy, setRestartBusy] = useState(false);
  const [restartError, setRestartError] = useState("");
  // In-game Reset (top-left, Dayne 2027-01-01): visible while
  // the game runs, guarded by a confirm/cancel sheet.
  const [resetOpen, setResetOpen] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState("");
  // Bumped on every restart so the Intro remounts from the red dot,
  // even when Restart is tapped mid-approach.
  const [introSession, setIntroSession] = useState(0);
  // Live approach progress this session (null until the first
  // tap/reset reports in; the persisted step stands in until
  // then). Drives Restart's emphasis at progress 0.
  const [liveApproachStep, setLiveApproachStep] =
    useState<number | null>(null);
  const [devOpen, setDevOpen] = useState(false);
  // FPS benchmark sandbox: while a run is live every persistence
  // path below is suppressed, ily-* localStorage is snapshotted
  // and restored, and Wonderland remounts from progress 0.
  const [benchActive, setBenchActive] = useState(false);
  const [benchSceneNonce, setBenchSceneNonce] = useState(0);
  const benchSandboxRef = useRef(false);
  const benchLocalSnapshotRef = useRef<Map<string, string> | null>(null);
  // Fixed Dev console geometry (30% sidebar / 30% bottom / 70x70
  // content); old remembered-size preferences are discarded.
  useEffect(() => {
    try {
      window.localStorage.removeItem("ily-dev-wrap");
      window.localStorage.removeItem("ily-dev-dock");
      window.localStorage.removeItem("ily-dev-pinned");
      window.localStorage.removeItem("ily-dev-recent");
    } catch { /* ignore */ }
  }, []);
  const [viewport, setViewport] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const [devJump, setDevJump] = useState<{ scene: string; nonce: number } | null>(null);
  const [houseDevRoom, setHouseDevRoom] = useState<number | null>(null);
  const [rainforestProgress, setRainforestProgress] = useState<number>(() => {
    try {
      return Math.min(RAINFOREST_TOTAL, Math.max(0,
        Number(window.localStorage.getItem("ily-rainforest-progress") ?? 0) || 0));
    } catch { return 0; }
  });
  const [wonderlandProgress, setWonderlandProgress] = useState<number>(() => {
    try {
      return Math.min(WONDERLAND_TOTAL, Math.max(0,
        Number(window.localStorage.getItem("ily-wonderland-progress") ?? 0) || 0));
    } catch { return 0; }
  });
  const [volcanoProgress, setVolcanoProgress] = useState(0);
  const [templeProgress, setTempleProgress] = useState(0);
  // Lil' Lava Lamp (Caldera Minima item): found flag + heat.
  // Local mirror for instant reload; server copy merges once
  // on load and is written with chain-stage progress saves.
  const [lavaFound, setLavaFound] = useState<boolean>(() => {
    try { return window.localStorage.getItem("ily-lava-lamp-found") === "1"; }
    catch { return false; }
  });
  const [lavaHeat, setLavaHeat] = useState<number>(() => {
    try {
      return Math.min(100, Math.max(0,
        Number(window.localStorage.getItem("ily-lava-heat") ?? 0) || 0));
    } catch { return 0; }
  });
  const lavaHeatRef = useRef(lavaHeat);
  lavaHeatRef.current = lavaHeat;
  const [lampNarration, setLampNarration] = useState(false);
  const [houseState, setHouseState] = useState<HouseState>(() => {
    try {
      const raw = window.localStorage.getItem("ily-house-journey");
      return normalizeHouseState(raw ? JSON.parse(raw) as unknown : null);
    } catch { return normalizeHouseState(null); }
  });
  const [devStateText, setDevStateText] = useState("");
  const [approachTelemetry, setApproachTelemetry] = useState<ApproachTelemetry>(
    () => emptyApproachTelemetry(),
  );
  const lastApproachServerSaveRef = useRef<number | null>(null);
  const approachSaveTimerRef = useRef<number | null>(null);
  // Latest live approach progress + lock state for the
  // hide/close flush below (refs: listeners bind once).
  const liveApproachRef = useRef<number | null>(null);
  const stateLockedRef = useRef(true);
  const [devFps, setDevFps] = useState(0);
  const [devErrors, setDevErrors] = useState<string[]>([]);
  const [screenshotMode, setScreenshotMode] = useState(false);
  const [connectorQueue, setConnectorQueue] = useState<
    { scenes: ProgressionRecord[]; destination: LocationId } | null
  >(null);
  const [storedDevParams, setDevParams] = useState<DevParams>(() => {
    try {
      const raw = window.localStorage.getItem("ily-dev-params");
      const merged = raw ? { ...DEFAULT_DEV_PARAMS, ...(JSON.parse(raw) as Partial<DevParams>) } : DEFAULT_DEV_PARAMS;
      // One-time 140 -> 280 doubling of the old default base tap count.
      if (merged.baseTaps === 140 && !window.localStorage.getItem("ily-base-taps-280")) {
        merged.baseTaps = 280;
        window.localStorage.setItem("ily-base-taps-280", "1");
      }
      // One-time 280 -> 340: lengthened bouncy red-dot prelude.
      if (merged.baseTaps === 280 && !window.localStorage.getItem("ily-base-taps-340")) {
        merged.baseTaps = 340;
        window.localStorage.setItem("ily-base-taps-340", "1");
      }
      // One-time 340 -> 360: start stretched a bit longer.
      if (merged.baseTaps === 340 && !window.localStorage.getItem("ily-base-taps-360")) {
        merged.baseTaps = 360;
        window.localStorage.setItem("ily-base-taps-360", "1");
      }
      return merged;
    } catch { return DEFAULT_DEV_PARAMS; }
  });
  // With dev UI hidden the shipped defaults rule: any tuning,
  // hitboxes or target rings left on in localStorage stay inert
  // (the stored copy is preserved for when dev UI returns).
  const devParams = SHOW_DEV_UI ? storedDevParams : DEFAULT_DEV_PARAMS;
  const audioRef = useRef<AudioContext | null>(null);
  // Session tap-combo perimeter: survives scene changes, never persisted.
  const tapCombo = useTapCombo();
  // Shimmer credit earned locally, flushed to the server in
  // batches; persisted locally so a reload never loses it.
  const [pendingCredit, setPendingCredit] = useState<number>(() => {
    try {
      return Math.max(0, Math.floor(
        Number(window.localStorage.getItem("ily-shimmer-pending") ?? 0) || 0));
    } catch { return 0; }
  });
  const pendingCreditRef = useRef(pendingCredit);
  const creditFlushTimerRef = useRef<number | null>(null);
  const [upgradeError, setUpgradeError] = useState("");
  // Last tap's earning values, shown through the Lens.
  const [lastEarning, setLastEarning] = useState<EarningView | null>(null);
  // Counted taps across every tapper layer (dark room, astral,
  // chain): each one rolls a due prism shard's 5% chance to
  // appear with the shimmers from near the dot. Ball-bonus
  // earnings (streakTaps 0) are not taps and never roll.
  const [tapCount, setTapCount] = useState(0);
  const handleEarning = (earning: EarningView) => {
    setLastEarning(earning);
    if (earning.streakTaps > 0) setTapCount((count) => count + 1);
  };
  const storedUpgradeTiers = data?.upgrades.tiers ?? emptyUpgradeTiers();
  // Development default (Dayne): the Lens is on for the owner
  // while ILY is being built — full tree, earning values and
  // the streak (which only ever shows through the Lens) —
  // without persisting or charging a purchase. Everyone else
  // unlocks Prism and fits the Lens as designed.
  const lensDevDefault = LENS_ON_BY_DEFAULT_DURING_DEVELOPMENT &&
    data?.isOwner === true && storedUpgradeTiers.lens < 1;
  const upgradeTiers = lensDevDefault
    ? { ...storedUpgradeTiers, lens: 1 }
    : storedUpgradeTiers;
  const upgradeState = data
    ? {
        ...data.upgrades,
        tiers: upgradeTiers,
        prismUnlocked: data.upgrades.prismUnlocked || lensDevDefault,
      }
    : null;
  useEffect(() => {
    const fx = upgradeEffects(upgradeTiers);
    tapCombo.api.setModifiers({
      graceMultiplier: fx.barGraceMultiplier,
      decayMultiplier: fx.barDecayMultiplier,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(upgradeTiers)]);

  const journal = useQuery({
    queryKey: ["journal"],
    queryFn: () => api.getJournal({}),
    enabled: (overlay === "journal" || (SHOW_DEV_UI && devOpen)) && data?.isOwner === true,
  });

  // Recipient activity telemetry (owner dashboard in the
  // journal): ILY gameplay only — pauses while any overlay or
  // dev surface is open; see Telemetry.tsx for the privacy shape.
  const telemetryScene = !introDone ? "opening" : stage;
  const telemetryProgress = !introDone
    ? `approach ${Math.round(liveApproachStep ?? data?.approachStep ?? 0)}/360 · astral ${Math.round(data?.astralJourney.progress ?? 0)}/160`
    : stage === "house"
      ? `room ${houseState.room}/9`
      : stage === "rainforest"
        ? `${Math.round(rainforestProgress)}/${RAINFOREST_TOTAL}`
        : stage === "wonderland"
          ? `${Math.round(wonderlandProgress)}/${WONDERLAND_TOTAL}`
          : stage === "volcano"
            ? `${Math.round(volcanoProgress)}/90`
            : stage === "temple"
              ? `${Math.round(templeProgress)}/90`
              : `beat ${(beatIdx ?? 0) + 1}/${BEATS.length} · ${stage}`;
  useRecipientTelemetry({
    enabled: !!data && !data.locked && overlay === null && !activityOpen &&
      !resetOpen && !devOpen && !benchActive && !screenshotMode,
    scene: telemetryScene,
    progress: telemetryProgress,
  });

  const checkpoint = (data?.astralJourney.checkpoint ?? false) ||
    (() => { try { return window.localStorage.getItem("ily-checkpoint") === "1"; } catch { return false; } })();

  useEffect(() => {
    if (data && beatIdx === null) {
      setBeatIdx(Math.min(data.beat, BEATS.length - 1));
      if (data.finale || data.beat >= BEATS.length) setStage("endless");
      // Reload mid-house/lab/terrarium resumes there, not Surgery/astral.
      const serverHouse = normalizeHouseState(data.houseJourney);
      const mergedHouse = serverHouse.room > houseState.room || serverHouse.completed
        ? serverHouse : houseState;
      if (data.houseJourney.rainforestProgress > rainforestProgress) {
        setRainforestProgress(data.houseJourney.rainforestProgress);
      }
      if (data.houseJourney.wonderlandProgress > wonderlandProgress) {
        setWonderlandProgress(data.houseJourney.wonderlandProgress);
      }
      if (data.houseJourney.volcanoProgress > volcanoProgress) {
        setVolcanoProgress(data.houseJourney.volcanoProgress);
      }
      if (data.houseJourney.templeProgress > templeProgress) {
        setTempleProgress(data.houseJourney.templeProgress);
      }
      if (data.houseJourney.lavaLampFound) {
        setLavaFound(true);
        setLavaHeat(data.houseJourney.lavaHeat);
      } else if (data.houseJourney.volcanoProgress > 0) {
        // Already in/past Caldera before the lamp existed:
        // it was there all along, glowing in the ash.
        setLavaFound(true);
      }
      if (mergedHouse.room !== houseState.room || mergedHouse.completed !== houseState.completed) {
        setHouseState(mergedHouse);
      }
      const mergedRainforest = Math.max(
        rainforestProgress, data.houseJourney.rainforestProgress);
      if (mergedHouse.completed && data.beat === 1 &&
          mergedRainforest > 0 && mergedRainforest < RAINFOREST_TOTAL) {
        setIntroDone(true);
        setStage("rainforest");
      } else if (mergedHouse.completed && data.beat === 1 &&
          mergedRainforest >= RAINFOREST_TOTAL &&
          data.houseJourney.volcanoProgress === 0 &&
          Math.max(wonderlandProgress,
            data.houseJourney.wonderlandProgress) < WONDERLAND_TOTAL) {
        // Wonderland sits between Terrarium and Caldera; anyone
        // already into Caldera is grandfathered past it.
        setIntroDone(true);
        setStage("wonderland");
      } else if (mergedHouse.completed && data.beat === 1 &&
          mergedRainforest >= RAINFOREST_TOTAL &&
          data.houseJourney.volcanoProgress > 0 &&
          data.houseJourney.volcanoProgress < 90) {
        setIntroDone(true);
        setStage("volcano");
      } else if (mergedHouse.completed && data.beat === 1 &&
          data.houseJourney.volcanoProgress >= 90 &&
          data.houseJourney.templeProgress > 0 &&
          data.houseJourney.templeProgress < 90) {
        setIntroDone(true);
        setStage("temple");
      } else if (data.beat >= 1 && !mergedHouse.completed &&
          (mergedHouse.room > 1 || mergedHouse.attempts > 0 || Object.keys(mergedHouse.sub).length > 0)) {
        setIntroDone(true);
        setStage("house");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, beatIdx]);

  useEffect(() => {
    setHintVisible(false);
    if (stage !== "puzzle") return;
    const t = window.setTimeout(() => setHintVisible(true), 20000);
    return () => window.clearTimeout(t);
  }, [stage, beatIdx]);

  // Lil' Lava Lamp acquisition: first entering Caldera Minima.
  useEffect(() => {
    if (stage !== "volcano" || lavaFound) return;
    setLavaFound(true);
    setLavaHeat((heat) => Math.max(heat, 18));
    setNotice("🪔 Found in the ash: Lil' Lava Lamp. Its blobs love heat. 💗");
    setLampNarration(true);
    const t = window.setTimeout(() => setLampNarration(false), 4200);
    try { window.localStorage.setItem("ily-lava-lamp-found", "1"); } catch { /* ignore */ }
    if (data && !data.locked) {
      void api.saveChainStage({
        stage: "volcano", progress: volcanoProgress,
        lavaLampFound: true, lavaHeat: Math.max(lavaHeatRef.current, 18),
      }).catch(() => undefined);
    }
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, lavaFound]);

  // The lamp cools while lingering in the caldera/temple.
  useEffect(() => {
    if (!lavaFound || (stage !== "volcano" && stage !== "temple")) return;
    const id = window.setInterval(() => {
      setLavaHeat((heat) => {
        const next = lavaHeatAfterDecay(heat, 0.5);
        try { window.localStorage.setItem("ily-lava-heat", String(next)); } catch { /* ignore */ }
        return next;
      });
    }, 500);
    return () => window.clearInterval(id);
  }, [lavaFound, stage]);

  useEffect(() => {
    try { window.localStorage.setItem("ily-dev-params", JSON.stringify(storedDevParams)); } catch { /* ignore */ }
  }, [storedDevParams]);

  useEffect(() => {
    const onError = (e: ErrorEvent) =>
      setDevErrors((errs) => [...errs.slice(-19), `${new Date().toLocaleTimeString()} ${e.message}`]);
    const onRejection = (e: PromiseRejectionEvent) =>
      setDevErrors((errs) => [...errs.slice(-19), `${new Date().toLocaleTimeString()} ${String(e.reason)}`]);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  useEffect(() => {
    if (!SHOW_DEV_UI || !data?.isOwner) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        setDevOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [data?.isOwner]);

  useEffect(() => {
    if (!SHOW_DEV_UI || !data?.isOwner) return;
    let frames = 0;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      frames += 1;
      if (now - last >= 1000) {
        setDevFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [data?.isOwner]);

  const chime = useCallback((freq = 880) => {
    if (!soundOn) return;
    try {
      audioRef.current ??= new AudioContext();
      const ctxA = audioRef.current;
      const osc = ctxA.createOscillator();
      const gain = ctxA.createGain();
      osc.frequency.value = freq;
      osc.type = "sine";
      gain.gain.setValueAtTime(0.12, ctxA.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctxA.currentTime + 0.7);
      osc.connect(gain).connect(ctxA.destination);
      osc.start();
      osc.stop(ctxA.currentTime + 0.7);
    } catch { /* sound is a garnish, never a blocker */ }
  }, [soundOn]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  stateLockedRef.current = !data || data.locked;
  useEffect(() => {
    // Her exact opening progress reaches the server when she
    // leaves, not just on the debounce: closing mid-opening
    // resumes where she stopped (local copy already exact).
    const flush = () => {
      const progress = liveApproachRef.current;
      if (progress === null || stateLockedRef.current ||
          benchSandboxRef.current) return;
      if (approachSaveTimerRef.current) {
        window.clearTimeout(approachSaveTimerRef.current);
        approachSaveTimerRef.current = null;
      }
      lastApproachServerSaveRef.current = progress;
      void api.saveApproachProgress({ step: progress })
        .catch(() => undefined);
    };
    const onVisibility = () => { if (document.hidden) flush(); };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
    };
  }, []);

  const flushShimmerCredit = async (): Promise<boolean> => {
    if (!data || data.locked) return false;
    let pending = pendingCreditRef.current;
    if (pending <= 0) return true;
    try {
      while (pending > 0) {
        const chunk = Math.min(1000, pending);
        await api.earnShimmer({ creditHundredths: chunk });
        pending -= chunk;
        pendingCreditRef.current = pending;
        setPendingCredit(pending);
        try {
          window.localStorage.setItem("ily-shimmer-pending", String(pending));
        } catch { /* server copy is authoritative once flushed */ }
      }
      setUpgradeError("");
      await refresh();
      return true;
    } catch (e) {
      setUpgradeError(e instanceof Error
        ? e.message : "Shimmer could not be gathered just now.");
      return false;
    }
  };
  const earnShimmerCredit = (creditHundredths: number) => {
    if (benchSandboxRef.current) return;
    if (creditHundredths <= 0) return;
    pendingCreditRef.current += creditHundredths;
    setPendingCredit(pendingCreditRef.current);
    try {
      window.localStorage.setItem(
        "ily-shimmer-pending", String(pendingCreditRef.current));
    } catch { /* flush below still applies */ }
    if (creditFlushTimerRef.current) {
      window.clearTimeout(creditFlushTimerRef.current);
    }
    creditFlushTimerRef.current = window.setTimeout(() => {
      creditFlushTimerRef.current = null;
      void flushShimmerCredit();
    }, 1500);
  };
  const buyUpgrade = async (branch: UpgradeBranchId | "lens") => {
    setUpgradeError("");
    await flushShimmerCredit();
    try {
      await api.buyUpgrade({ branch });
      chime(1318);
      await refresh();
    } catch (e) {
      setUpgradeError(e instanceof Error
        ? e.message : "That leaf would not grow just now.");
    }
  };
  const unlockPrism = async () => {
    setUpgradeError("");
    await flushShimmerCredit();
    try {
      await api.unlockPrism({});
      chime(1568);
      await refresh();
    } catch (e) {
      setUpgradeError(e instanceof Error
        ? e.message : "The sparkle slipped away just now.");
      throw e;
    }
  };
  const unlockFacetSkill = async () => {
    setUpgradeError("");
    await flushShimmerCredit();
    try {
      const result = await api.unlockFacetSkill({});
      chime(1568);
      await refresh();
      return result.branch;
    } catch (e) {
      setUpgradeError(e instanceof Error
        ? e.message : "The facet sparkle slipped away just now.");
      throw e;
    }
  };
  const devUpgradeControl = async (
    args: { grant?: number; refundAll?: boolean; reset?: boolean },
  ) => {
    setUpgradeError("");
    try {
      await api.devSetUpgrades(args);
      await refresh();
    } catch (e) {
      setUpgradeError(e instanceof Error ? e.message : "Upgrade control failed.");
    }
  };

  const fragments = useMemo(() => new Set((data?.fragments ?? []).filter((f) => ALL_FRAGMENT_IDS.includes(f))), [data]);
  const discovered = useMemo(() => new Set(data?.discovered ?? []), [data]);
  const overrideMap = useMemo(
    () => new Map((data?.contentOverrides ?? []).map((o) => [o.ckey, o])),
    [data],
  );
  const contentEnabled = (key: string) => overrideMap.get(key)?.enabled !== false;
  const contentText = (key: string, fallback: string) => {
    const o = overrideMap.get(key);
    return o && o.enabled && o.value ? o.value : fallback;
  };
  const beatBase: Beat = BEATS[beatIdx ?? 0] ?? BEATS[0]!;
  const beat: Beat = {
    ...beatBase,
    narration: resolveStoryCue(
      `beat-${beatIdx ?? 0}-narration`, data?.contentOverrides ?? [],
    ) ?? "",
    title: contentText(`beat:${beatIdx ?? 0}:title`, beatBase.title),
    message: contentEnabled(`beat:${beatIdx ?? 0}:enabled`)
      ? contentText(`beat:${beatIdx ?? 0}:message`, beatBase.message)
      : "",
  };
  const location: LocationId =
    stage === "endless" ? "garden" : stage === "visit" ? visitLoc
    : stage === "house" ? "house" : stage === "finale" ? "stars" : beat.location;
  const darkScene = true;
  const earnedCouponKeys = useMemo(() => new Set((data?.coupons ?? []).map((c) => c.ckey)), [data]);
  const beatCouponBase = COUPONS.find((c) => c.key === beat.coupon);
  const beatCoupon = beatCouponBase && contentEnabled(`coupon:${beatCouponBase.key}:enabled`)
    ? { ...beatCouponBase, title: contentText(`coupon:${beatCouponBase.key}:title`, beatCouponBase.title) }
    : undefined;


  async function completePuzzle(): Promise<boolean> {
    if (!data || busy) return false;
    setBusy(true);
    chime(1174);
    try {
      if (beatCoupon) await api.earnCoupon({ ckey: beatCoupon.key, title: beatCoupon.title, kind: beatCoupon.kind, detail: beatCoupon.detail });
      await api.saveProgress({
        beat: beatIdx ?? 0,
        discovered: [...new Set([...(data.discovered ?? []), beat.location])],
        fragments: [...new Set([...(data.fragments ?? []), ...beat.fragmentIds])],
        finale: false,
        note: `Beat ${(beatIdx ?? 0) + 1} (${beat.tone}) bloomed: ${beat.title}. Fragments gathered: ${beat.fragmentIds.join(", ")}.`,
      });
      await refresh();
      setStage("message");
      return true;
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "The garden hiccuped. Tap again, love.");
      return false;
    } finally { setBusy(false); }
  }

  async function answerBeatQuestion(answer: string, skipped: boolean) {
    const qkey = beat.questions[qIdx];
    const question = QUESTIONS.find((q) => q.key === qkey);
    if (!question || busy) return;
    setBusy(true);
    chime(988);
    try {
      await api.answerQuestion({ qkey: question.key, question: question.prompt, answer, skipped });
      if (qIdx + 1 < beat.questions.length) {
        setQIdx(qIdx + 1);
        await refresh();
      } else {
        const next = (beatIdx ?? 0) + 1;
        const isFinale = next >= BEATS.length;
        await api.saveProgress({
          beat: next,
          discovered: [...new Set([...(data?.discovered ?? []), beat.location])],
          fragments: data?.fragments ?? [],
          finale: isFinale,
          note: isFinale ? "The finale bloomed. The endless garden is open." : undefined,
        });
        await refresh();
        setQIdx(0);
        if (isFinale) setStage("finale");
        else if (next === 1 && !houseState.completed) {
          // Heart-Seed room done: the Kafka house begins.
          setBeatIdx(next);
          setStage("house");
        } else { setBeatIdx(next); setStage("puzzle"); }
      }
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "That answer could not be planted. Try again.");
    } finally { setBusy(false); }
  }

  const endlessQuestion: Question = useMemo(() => {
    const answered = new Map((data?.answers ?? []).map((a) => [a.qkey, a]));
    const fresh = QUESTIONS.find((q) => !answered.has(q.key) || answered.get(q.key)?.skipped);
    if (fresh) return fresh;
    const thats = QUESTIONS.filter((q) => q.key.startsWith("thisorthat"));
    return thats[(data?.answers.length ?? 0) % thats.length] ?? QUESTIONS[0]!;
  }, [data]);

  async function catchFireflyCoupon() {
    const remaining = COUPONS.filter((c) => !earnedCouponKeys.has(c.key));
    if (remaining.length === 0) { setNotice("Every coupon in the jurisdiction of us is already yours. ♥"); return; }
    const pick = remaining[Math.floor(Math.random() * remaining.length)]!;
    try {
      await api.earnCoupon({ ckey: pick.key, title: pick.title, kind: pick.kind, detail: pick.detail });
      await refresh();
      chime(1318);
      setNotice(`A firefly delivered a coupon: ${pick.title}`);
      setOverlay("coupons");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "The firefly escaped. Try again.");
    }
  }

  async function redeem(coupon: CouponRow, when: "now" | "later" | "raincheck") {
    try {
      await api.redeemCoupon({ ckey: coupon.ckey, when });
      await refresh();
      chime(1046);
      setNotice(when === "raincheck" ? "Rainchecked — back on the tree, no guilt." : `Redeemed for ${when}: ${coupon.title}. Dayne has been told in his journal.`);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "That coupon would not budge.");
    }
  }

  async function feedButterflies(question: Question, answer: string) {
    const couponKey = ({ food: "dinner", drink: "movie-snacks", breakfast: "breakfast-in-bed", dessert: "heart-breakfast" } as Record<string, string>)[question.key];
    const coupon = COUPONS.find((c) => c.key === couponKey);
    try {
      await api.answerQuestion({ qkey: question.key, question: question.prompt, answer, skipped: false });
      let carried = "a fragment of light";
      if (coupon && !earnedCouponKeys.has(coupon.key)) {
        await api.earnCoupon({ ckey: coupon.key, title: coupon.title, kind: coupon.kind, detail: coupon.detail });
        carried = `a coupon: ${coupon.title}`;
      }
      await refresh();
      chime(1174);
      setNotice(`The butterflies gathered for ${answer}, and one carried off ${carried}. They will remember this.`);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "The butterflies scattered. Try again.");
    }
  }

  function travelTo(loc: LocationId) {
    if (!discovered.has(loc) && stage !== "endless" && loc !== "lungs" && loc !== "stomach") return;
    setVisitLoc(loc);
    setMapReturnOverlay(null);
    setOverlay(null);
    setStage("visit");
    chime(784);
  }

  const openStarMap = () => {
    if (overlay !== "stars") setMapReturnOverlay(overlay);
    setOverlay("stars");
  };

  const closeStarMap = useCallback(() => {
    setOverlay(mapReturnOverlay);
    setMapReturnOverlay(null);
  }, [mapReturnOverlay]);

  function travelFromStarMap(node: StarMapNode) {
    setMapReturnOverlay(null);
    chime(784);
    if (node.id === "astral") {
      // Secret shortcut: first travelable star, lit by the checkpoint.
      if (!checkpoint) { setOverlay(null); setNotice("That star is still dim. Surgery first, love."); return; }
      setOverlay(null);
      setIntroReplay(false);
      setIntroSession((session) => session + 1);
      setIntroDone(false);
      return;
    }
    if (node.id === "house" && data && data.beat >= 1 && !houseState.completed) {
      setOverlay(null);
      setStage("house");
      return;
    }
    if (node.id === "lab" || node.id === "terrarium") {
      setOverlay(null);
      setHouseDevRoom(null);
      setStage("house");
      return;
    }
    if (node.id === "memories") {
      setOverlay("album");
      return;
    }
    if (node.id === "coupons") {
      setOverlay("coupons");
      return;
    }
    if (node.id === "journal") {
      setOverlay("journal");
      return;
    }
    const destination = (
      {
        heart: "seed",
        house: "house",
        garden: "garden",
        lungs: "lungs",
        eyes: "kaleidoscope",
        stomach: "stomach",
        reef: "reef",
      } as Record<string, LocationId>
    )[node.id];
    if (!destination) {
      setOverlay(null);
      return;
    }
    // Travelling to the place already underneath simply returns to it,
    // preserving the exact puzzle/question/message state.
    if (destination === location) {
      setOverlay(null);
      return;
    }
    // Accepted Connector Scenes/Crossroads on this Route play first,
    // in route order, before arriving at the Destination.
    const locToDest: Record<LocationId, string> = {
      seed: "heart-seed", garden: "garden", reef: "reef", house: "house",
      kaleidoscope: "kaleidoscope", stars: "star-meadow", lungs: "lungs", stomach: "stomach",
    };
    const fromDest = locToDest[location];
    const toDest = locToDest[destination];
    const twoWay = (data?.progressionRoutes ?? []).some((r) =>
      r.direction === "two-way" && r.status !== "draft" &&
      ((r.fromDestination === fromDest && r.toDestination === toDest) ||
        (r.fromDestination === toDest && r.toDestination === fromDest)));
    const draftBlocked = (data?.progressionRoutes ?? []).some((r) =>
      r.status === "draft" && r.fromDestination === fromDest && r.toDestination === toDest);
    const routeScenes = draftBlocked ? [] : (data?.progressionScenes ?? [])
      .filter((r) => r.status === "accepted" && r.kind !== "scene" &&
        ((r.fromDestination === fromDest && r.toDestination === toDest) ||
          (twoWay && r.fromDestination === toDest && r.toDestination === fromDest) ||
          (r.kind === "crossroad" && r.fromDestination === fromDest && r.branches.includes(toDest))))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    setOverlay(null);
    if (routeScenes.length > 0) {
      setConnectorQueue({ scenes: routeScenes, destination });
      return;
    }
    setVisitLoc(destination);
    setStage("visit");
  }

  const completeConnector = (branchDestination?: string) => {
    if (!connectorQueue) return;
    const destToLoc: Record<string, LocationId> = {
      "heart-seed": "seed", garden: "garden", reef: "reef", house: "house",
      "planet-house": "house", kaleidoscope: "kaleidoscope",
      "star-meadow": "stars", "astral-plane": "stars", lungs: "lungs", stomach: "stomach",
    };
    const branchLoc = branchDestination ? destToLoc[branchDestination] : undefined;
    const [, ...rest] = connectorQueue.scenes;
    if (branchLoc && branchLoc !== connectorQueue.destination) {
      setConnectorQueue(null);
      setVisitLoc(branchLoc);
      setStage("visit");
      chime(988);
      return;
    }
    if (rest.length > 0) {
      setConnectorQueue({ scenes: rest, destination: connectorQueue.destination });
      return;
    }
    setConnectorQueue(null);
    setVisitLoc(connectorQueue.destination);
    setStage("visit");
    chime(988);
  };

  const persistApproach = (step: number, reset = false, force = false) => {
    if (benchSandboxRef.current) return;
    const progress = Math.round(step * 10) / 10;
    liveApproachRef.current = reset ? 0 : progress;
    setLiveApproachStep(reset ? 0 : progress);
    try {
      const existing = Number(window.localStorage.getItem("ily-approach-step") ?? 0);
      window.localStorage.setItem(
        "ily-approach-step",
        String(reset ? progress : Math.max(Number.isFinite(existing) ? existing : 0, progress)),
      );
    } catch { /* server persistence below still applies for Riss/Dayne */ }
    if (!data || data.locked) return;
    if (approachSaveTimerRef.current) {
      window.clearTimeout(approachSaveTimerRef.current);
      approachSaveTimerRef.current = null;
    }
    if (reset) {
      lastApproachServerSaveRef.current = 0;
      void api.saveApproachProgress({ step: 0, reset: true }).catch(() => undefined);
    } else if (
      force ||
      lastApproachServerSaveRef.current === null ||
      progress - lastApproachServerSaveRef.current >= 5
    ) {
      lastApproachServerSaveRef.current = progress;
      void api.saveApproachProgress({ step: progress }).catch(() => undefined);
    } else {
      // Exact fractional progress reaches the server shortly after
      // tapping pauses, without an action for every physical tap.
      approachSaveTimerRef.current = window.setTimeout(() => {
        approachSaveTimerRef.current = null;
        lastApproachServerSaveRef.current = progress;
        void api.saveApproachProgress({ step: progress }).catch(() => undefined);
      }, 800);
    }
  };

  const finishIntro = () => {
    if (benchSandboxRef.current) return;
    try { window.localStorage.removeItem("ily-approach-step"); } catch { /* ignore */ }
    if (data && !data.locked) {
      void api.saveApproachProgress({ step: 0, reset: true }).catch(() => undefined);
    }
    setIntroReplay(false);
    setDevJump(null);
    setIntroDone(true);
  };

  const devLog = (text: string) => {
    if (benchSandboxRef.current) return;
    if (data?.isOwner) void api.devLog({ text }).catch(() => undefined);
  };

  const devJumpTo = (scene: string, via = "Dev drawer") => {
    devLog(`${via} scene jump: ${scene}`);
    const introScenes = [
      "circle", "orb", "room", "clear-heart", "mid-pitch", "laid-down", "ily", "explosion",
      "white", "really", "surgery-fade", "surgery-scalpel", "surgery-trace",
      "surgery-forceps", "surgery-position", "surgery-longpress",
      "surgery-tweezers", "surgery-tap-heart", "surgery-dot", "astral",
      "astral-clusters", "astral-approach", "astral-fork", "astral-rose",
      "astral-pearl", "astral-merge", "planet",
      "reset-surgery", "clear-failures", "force-failure", "force-death", "force-success",
    ];
    const houseRooms: Record<string, number> = {
      "house-permit": 1, "house-perspective": 2, "house-ames": 3,
      "house-necker": 4, "house-penrose": 5, "house-transform": 6,
      "house-loop": 7, "lab": 8, "terrarium": 9,
    };
    if (scene in houseRooms) {
      setDevJump(null);
      setIntroDone(true);
      setHouseDevRoom(houseRooms[scene]!);
      setStage("house");
      return;
    }
    if (introScenes.includes(scene) || scene.startsWith("narration-")) {
      setIntroReplay(true);
      setIntroDone(false);
      // Counter nonce, not a timestamp: two jumps inside one
      // millisecond must still retrigger the Intro effect.
      setDevJump((prev) => ({ scene, nonce: (prev?.nonce ?? 0) + 1 }));
      return;
    }
    setDevJump(null);
    setIntroDone(true);
    setOverlay(null);
    if (scene === "memories") { setOverlay("album"); return; }
    if (scene === "coupons") { setOverlay("coupons"); return; }
    if (scene === "finale") { setStage("endless"); return; }
    if (scene === "rainforest") { setStage("rainforest"); return; }
    if (scene === "wonderland" || scene === "volcano" ||
        scene === "temple" || scene === "wormhole") {
      setStage(scene); return;
    }
    const loc = ({
      garden: "garden", lungs: "lungs", eyes: "kaleidoscope",
      stomach: "stomach", reef: "reef", house: "house", astral: "stars",
    } as Record<string, LocationId>)[scene];
    if (loc) { setVisitLoc(loc); setStage("visit"); }
  };

  // FPS benchmark control (owner Dev only, via DevDrawer). The
  // object is rebuilt each render; the runner captures it when
  // Run is pressed, so end() below closes over the pre-run scene
  // and restores exactly that. begin() snapshots every ily-*
  // localStorage key; end() removes keys the run added and puts
  // the rest back, so scene-internal local writes (approach step,
  // Wonderland progress) never leak. Server persistence is
  // suppressed at each call site via benchSandboxRef.
  const fpsBench: FpsBenchControl = {
    begin: () => {
      const snapshot = new Map<string, string>();
      try {
        for (let i = 0; i < window.localStorage.length; i++) {
          const key = window.localStorage.key(i);
          if (key?.startsWith("ily-")) {
            snapshot.set(key, window.localStorage.getItem(key) ?? "");
          }
        }
      } catch { /* snapshot best-effort; server saves still suppressed */ }
      benchLocalSnapshotRef.current = snapshot;
      benchSandboxRef.current = true;
      setBenchActive(true);
      setDevOpen(false);
    },
    end: () => {
      benchSandboxRef.current = false;
      setBenchActive(false);
      const snapshot = benchLocalSnapshotRef.current;
      benchLocalSnapshotRef.current = null;
      try {
        if (snapshot) {
          const added: string[] = [];
          for (let i = 0; i < window.localStorage.length; i++) {
            const key = window.localStorage.key(i);
            if (key?.startsWith("ily-") && !snapshot.has(key)) {
              added.push(key);
            }
          }
          for (const key of added) window.localStorage.removeItem(key);
          snapshot.forEach((value, key) =>
            window.localStorage.setItem(key, value));
        }
      } catch { /* ignore */ }
      if (approachSaveTimerRef.current) {
        window.clearTimeout(approachSaveTimerRef.current);
        approachSaveTimerRef.current = null;
      }
      // Force a fresh Wonderland instance at real progress if the
      // restored scene is Wonderland itself. Clear any bench
      // scene jump so a remounted Intro resumes persisted
      // progress instead of re-entering the preview position.
      setDevJump(null);
      setBenchSceneNonce((nonce) => nonce + 1);
      if (introDone) {
        setIntroDone(true);
        setStage(stage);
        setOverlay(overlay);
      } else {
        // Remount the Intro so it resumes from the restored
        // persisted progress (a dev preview position is not kept).
        setIntroReplay(introReplay);
        setIntroSession((session) => session + 1);
        setIntroDone(false);
        setOverlay(overlay);
      }
      setDevOpen(true);
    },
    jump: (scene) => {
      if (scene === "wonderland") {
        // Remount at progress 0 (benchActive initialProgress
        // override below) so the load never completes mid-run.
        setDevJump(null);
        setBenchSceneNonce((nonce) => nonce + 1);
        setIntroDone(true);
        setOverlay(null);
        setStage("wonderland");
        return;
      }
      devJumpTo(scene);
    },
  };
  // Runner lives here, not in the drawer: begin() closes the
  // drawer and its content unmounts, which would kill the run.
  const fpsBenchUi = useFpsBenchmark(fpsBench, soundOn);

  // Fixed medium Dev console: 30% left sidebar (70% tall) + full-width
  // 30% bottom drawer, so the scene zooms to fill the exact remaining
  // top-right 70% x 70% rectangle — never covered, hitboxes scaled.
  const wrapPx = SHOW_DEV_UI && devOpen && data?.isOwner
    ? { side: DEV_LAYOUT.side * viewport.w, bottom: DEV_LAYOUT.bottom * viewport.h }
    : { side: 0, bottom: 0 };
  const availW = Math.max(60, viewport.w - wrapPx.side);
  const availH = Math.max(60, viewport.h - wrapPx.bottom);
  const sceneScale = Math.min(availW / Math.max(1, viewport.w), availH / Math.max(1, viewport.h));
  const sceneTx = wrapPx.side + (availW - viewport.w * sceneScale) / 2;
  const sceneTy = (availH - viewport.h * sceneScale) / 2;
  const worldCue: string | null = lampNarration ? "lava-lamp-found"
    : !introDone ? null
    : overlay === "album" ? "memories-open"
    : overlay === "coupons" ? "coupons-open"
    : overlay === "grow" ? "grow-open"
    : overlay === "stars" ? "visit-stars"
    : overlay === "journal" ? "journal-open"
    : overlay === "endless-question" ? "endless-question-open"
    : stage === "wonderland" ? `wonderland-${wonderlandSegment(wonderlandProgress).id}`
    : stage === "volcano" ? "volcano-enter"
    : stage === "temple" ? "temple-enter"
    : stage === "wormhole" ? "wormhole-enter"
    : stage === "rainforest" ? `rainforest-${rainforestSegment(rainforestProgress).id}`
    : stage === "house" ? `house-room-${Math.min(9, Math.max(1, houseState.room))}`
    : stage === "visit" ? `visit-${visitLoc}`
    : stage === "message" ? "beat-message"
    : stage === "questions" ? "beat-questions"
    : stage === "finale" ? "finale-enter"
    : stage === "endless" ? "endless-enter"
    : null;
  const worldCueInstance = `${worldCue ?? ""}:${beatIdx ?? 0}:${qIdx}:${houseState.room}:${overlay ?? ""}:${stage}:${visitLoc}`;
  const wrapScene = (content: ReactNode) => (
    <div className="fixed inset-0 overflow-hidden bg-[#050203]">
      <div
        data-scene-scale={sceneScale.toFixed(3)}
        data-content-rect={`${Math.round(sceneTx)},${Math.round(sceneTy)},${Math.round(viewport.w * sceneScale)}x${Math.round(viewport.h * sceneScale)}`}
        className="absolute left-0 top-0 h-[100dvh] w-[100vw] origin-top-left"
        style={{
          // No transform transition: a viewport change (phone
          // chrome showing/hiding on tap) must land instantly,
          // not animate the whole scene like a flash.
          transform: `translate(${sceneTx}px, ${sceneTy}px) scale(${sceneScale})`,
        }}
      >
        {content}
        {data && upgradeState && (
          <UpgradeChrome
            state={upgradeState}
            soundOn={soundOn}
            lensDevDefault={lensDevDefault}
            earning={lastEarning}
            tapCount={tapCount}
            pendingCreditHundredths={pendingCredit}
            isOwner={SHOW_DEV_UI && data.isOwner}
            onOpen={() => void flushShimmerCredit()}
            onUnlock={unlockPrism}
            onUnlockSkill={unlockFacetSkill}
            onBuy={buyUpgrade}
            onDevGrant={() => devUpgradeControl({ grant: 40 })}
            onDevRefund={() => devUpgradeControl({ refundAll: true })}
            onDevReset={() => devUpgradeControl({ reset: true })}
            error={upgradeError}
          />
        )}
        {data && lavaFound && (
          <LavaLampChrome
            heat={lavaHeat}
            tiers={UPGRADE_BRANCH_IDS.reduce(
              (a, id) => a + upgradeTiers[id], 0)}
          />
        )}
        <StoryNarration
          cueId={worldCue}
          instanceKey={worldCueInstance}
          overrides={data?.contentOverrides ?? []}
        />
        {restartChrome}
        {resetChrome}
        {/* Owner-only recipient activity dashboard entry: visible
            from the dark room too, not dev UI, never shown to
            the recipient. */}
        {data?.isOwner && !screenshotMode && (
          <button type="button" data-tap-combo="exclude"
            aria-label="Open recipient activity dashboard"
            onClick={() => setActivityOpen(true)}
            className="absolute bottom-safe-offset-2 left-2 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-pink-400/40 bg-black/60 text-base text-pink-200 transition active:scale-90">
            ◉
          </button>
        )}
        {activityOpen && data?.isOwner && (
          <Overlay title="◉ Recipient activity" onClose={() => setActivityOpen(false)}>
            <TelemetryDashboard />
          </Overlay>
        )}
        <TapComboLine engine={tapCombo.engine} reducedMotion={devParams.reducedMotion} />
      </div>
      {devChrome}
      {SHOW_DEV_UI && data?.isOwner && <DemoDrawer />}
    </div>
  );

  const devChrome = SHOW_DEV_UI && data?.isOwner ? (
    <>
    {devParams.showHitboxes && (
      <style>{"button{outline:1px dashed rgba(255,46,136,.75)!important;outline-offset:-1px}"}</style>
    )}
    {/* Owner-only rail (devChrome itself is owner-gated, and
        resetWorld re-checks ctx.viewer.isOwner server-side). */}
    {!screenshotMode && data?.isOwner && (
      <div
        data-tap-combo="exclude"
        aria-label="Dev sidebar shortcuts"
        className="fixed left-0 z-[74] flex w-9 flex-col gap-1.5"
        style={{ top: "calc(50dvh - 4rem)", transform: "translateY(-100%)" }}
      >
        <button
          type="button"
          aria-label="Instant full reset"
          title="Instant full reset — clears everything and restarts from the red dot, no confirm"
          disabled={restartBusy}
          onClick={() => void resetAndRestart()}
          className="flex h-11 w-9 flex-col items-center justify-center rounded-r-xl border-2 border-l-0 border-red-400/80 bg-black/90 text-red-300 shadow-[0_0_14px_rgba(255,46,90,0.4)] transition active:scale-95 disabled:opacity-50"
        >
          <span aria-hidden="true" className="text-base font-black leading-none">
            {restartBusy ? "…" : "↻"}
          </span>
          <span aria-hidden="true" className="text-[8px] font-black uppercase leading-tight tracking-wide">
            reset
          </span>
        </button>
        <button
          type="button"
          aria-label="Display target rings"
          title="Display target rings"
          aria-pressed={devParams.showTargetRings}
          onClick={() => setDevParams((prev) => ({ ...prev, showTargetRings: !prev.showTargetRings }))}
          className={`flex h-11 w-9 flex-col items-center justify-center rounded-r-xl border-2 border-l-0 shadow-[0_0_14px_rgba(255,46,136,0.45)] transition active:scale-95 ${
            devParams.showTargetRings
              ? "border-[#ff2e88] bg-[#ff2e88] text-white"
              : "border-pink-400 bg-black/90 text-pink-300"
          }`}
        >
          <span aria-hidden="true" className="text-base font-black leading-none">◎</span>
          <span aria-hidden="true" className="text-[8px] font-black uppercase leading-tight tracking-wide">
            rings
          </span>
        </button>
        <div
          role="status"
          aria-label={`Frame rate ${devFps} frames per second`}
          title="Frames per second"
          className="flex h-11 w-9 flex-col items-center justify-center rounded-r-xl border-2 border-l-0 border-pink-400/70 bg-black/90 text-pink-200 shadow-[0_0_14px_rgba(255,46,136,0.35)]"
        >
          <span aria-hidden="true" className="text-sm font-black leading-none tabular-nums">
            {devFps}
          </span>
          <span aria-hidden="true" className="text-[8px] font-black uppercase leading-tight tracking-wide">
            fps
          </span>
        </div>
      </div>
    )}
    <DevDrawer
      open={devOpen}
      setOpen={setDevOpen}
      data={data}
      devParams={devParams}
      setDevParams={(updater) => setDevParams(updater)}
      soundOn={soundOn}
      setSoundOn={setSoundOn}
      devJumpTo={devJumpTo}
      devStateText={devStateText}
      approachTelemetry={approachTelemetry}
      fps={devFps}
      frameMs={devFps > 0 ? 1000 / devFps : 0}
      introDone={introDone}
      stageLabel={stage}
      locationLabel={location}
      beatIdx={beatIdx ?? data.beat}
      setBeatIdx={setBeatIdx}
      goStage={(next) => setStage(next as Stage)}
      openOverlay={(name) => setOverlay(name as OverlayKind)}
      setIntroDone={setIntroDone}
      refresh={refresh}
      persistApproach={persistApproach}
      setNotice={setNotice}
      errors={devErrors}
      journalEntries={journal.data?.entries ?? []}
      journalLoading={journal.isPending}
      refetchJournal={() => void journal.refetch()}
      screenshotMode={screenshotMode}
      setScreenshotMode={setScreenshotMode}
      tapCombo={tapCombo.api}
      fpsBenchUi={fpsBenchUi}
    />
    <FpsBenchHud ui={fpsBenchUi} />
    <SyncDrawer />
    </>
  ) : null;

  // Easily accessible Restart: one labelled pill, fixed in the same
  // thumb-reach corner during the opening and in every interior. It
  // opens a sheet rather than acting immediately, because one of its
  // options wipes the journey: replaying the opening keeps all
  // progress (Riss and Dayne), while resetting everything is
  // owner-only and needs a second, explicit confirm.
  const restartOpening = () => {
    setLiveApproachStep(0);
    setRestartOpen(false);
    setRestartResetArmed(false);
    setRestartError("");
    setOverlay(null);
    setTooltip(null);
    setConnectorQueue(null);
    // A remounted Intro must start at the red dot, not
    // re-enter a stale dev/Astral preview jump.
    setDevJump(null);
    setIntroReplay(true);
    setIntroSession((session) => session + 1);
    setIntroDone(false);
  };

  // Astral button (Dayne, owner only): straight to the start
  // of the astral journey (step 0) from anywhere — Wonderland
  // included — without digging through Dev. It rides the dev
  // preview jump, so it never persists over the saved journey:
  // astral progress, fork and checkpoint are untouched, and
  // Restart → Return to checkpoint still resumes the real one.
  const goToAstralStart = () => {
    if (benchActive || restartBusy) return;
    setRestartOpen(false);
    setRestartResetArmed(false);
    setRestartError("");
    setOverlay(null);
    setTooltip(null);
    setConnectorQueue(null);
    devJumpTo("astral", "Astral button");
  };

  const resetAndRestart = async () => {
    if (restartBusy) return;
    setRestartBusy(true);
    setRestartError("");
    try {
      await api.resetWorld({});
      try {
        window.localStorage.removeItem("ily-approach-step");
        window.localStorage.removeItem("ily-astral-journey");
        window.localStorage.removeItem("ily-astral-nav");
        window.localStorage.removeItem("ily-checkpoint");
        window.localStorage.removeItem("ily-house-journey");
        window.localStorage.removeItem("ily-rainforest-progress");
        window.localStorage.removeItem("ily-wonderland-progress");
        window.localStorage.removeItem("ily-lava-lamp-found");
        window.localStorage.removeItem("ily-lava-heat");
      } catch { /* ignore */ }
      setLavaFound(false);
      setLavaHeat(0);
      await refresh();
      await journal.refetch().catch(() => undefined);
      setBeatIdx(0);
      setStage("puzzle");
      setQIdx(0);
      setResetArmed(false);
      setNotice("Restarted. A fresh heart-seed is beating.");
      restartOpening();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not restart. Try again.";
      setRestartError(message);
      setNotice(message);
    } finally {
      setRestartBusy(false);
    }
  };

  // At progress 0 (fresh dot, nothing to restart, no
  // checkpoint to return to) Restart recedes: same 44px tap
  // target and dialog, but quiet — no pill, border or glow —
  // so the tiny-dot opening stays the only bright thing.
  // It returns to full emphasis with the first progress.
  const approachProgressNow =
    liveApproachStep ?? data?.approachStep ?? 0;
  const restartQuiet = !introDone && !introReplay && !checkpoint &&
    approachProgressNow <= 0;
  const restartChrome = SHOW_DEV_UI ? (
    <>
      <div className="fixed bottom-safe-offset-4 right-3 z-[70] mb-12 flex items-center gap-2">
        {SHOW_DEV_UI && data?.isOwner && !screenshotMode && (
          <button
            type="button"
            data-tap-combo="exclude"
            aria-label="Go to the start of Astral"
            title="Start of Astral (step 0) — preview only, saved journey untouched"
            data-astral-start-button="true"
            disabled={benchActive || restartBusy}
            onClick={goToAstralStart}
            className="flex h-11 items-center gap-1.5 rounded-full border border-violet-300/50 bg-black/70 px-4 font-display text-sm font-bold text-violet-50 shadow-[0_0_18px_rgba(167,139,250,0.4)] backdrop-blur transition active:scale-95 disabled:opacity-50"
          >
            <span aria-hidden="true" className="text-base leading-none text-violet-300">✦</span>
            Astral
          </button>
        )}
        <button
          type="button"
          data-tap-combo="exclude"
          aria-label="Restart"
          aria-haspopup="dialog"
          data-restart-emphasis={restartQuiet ? "quiet" : "full"}
          onClick={() => { setRestartError(""); setRestartResetArmed(false); setRestartOpen(true); }}
          className={`flex h-11 items-center gap-1.5 rounded-full border px-4 font-display text-sm font-bold backdrop-blur transition active:scale-95 ${
            restartQuiet
              ? "border-transparent bg-transparent text-pink-200/45 opacity-60 shadow-none hover:opacity-100 focus-visible:opacity-100"
              : "border-pink-300/50 bg-black/70 text-pink-50 shadow-[0_0_18px_rgba(255,46,136,0.35)]"
          }`}
        >
          <span aria-hidden="true" className={`text-base leading-none ${restartQuiet ? "text-pink-200/45" : "text-[#ff2e88]"}`}>↻</span>
          Restart
        </button>
      </div>

      {restartOpen && (
        <div
          data-tap-combo="exclude"
          className="fixed inset-0 z-[85] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Restart ILY"
        >
          <button
            type="button"
            aria-label="Close restart options"
            disabled={restartBusy}
            onClick={() => setRestartOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default"
          />
          <div className="ily-rise relative w-full max-w-md rounded-t-3xl border border-white/10 bg-[#0d040c]/95 p-5 pb-safe text-pink-50 sm:rounded-3xl sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <h2 className="font-display text-2xl font-bold">Restart</h2>
              <button
                type="button"
                aria-label="Close restart options"
                disabled={restartBusy}
                onClick={() => setRestartOpen(false)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-xl font-bold transition active:scale-90"
              >
                ✕
              </button>
            </div>

            {checkpoint && (
              <button
                type="button"
                disabled={restartBusy}
                onClick={() => {
                  setRestartOpen(false);
                  setDevJump(null);
                  setIntroReplay(false);
                  setIntroSession((session) => session + 1);
                  setIntroDone(false);
                }}
                className="mb-3 w-full rounded-3xl bg-[#ff2e88] px-5 py-4 text-left font-display font-bold text-white transition active:scale-[0.98] disabled:opacity-60"
              >
                ✦ Return to checkpoint
                <span className="mt-1 block text-sm font-semibold text-pink-100">
                  Back to the Astral Plane and your saved journey. Nothing is erased.
                </span>
              </button>
            )}
            <button
              type="button"
              disabled={restartBusy}
              onClick={restartOpening}
              className="w-full rounded-3xl bg-[#ff2e88] px-5 py-4 text-left font-display font-bold text-white transition active:scale-[0.98] disabled:opacity-60"
            >
              ↻ Replay the opening
              <span className="mt-1 block text-sm font-semibold text-pink-100">
                Start again from the red dot. Progress, answers and coupons are kept.
              </span>
            </button>

            {data?.isOwner && (
              restartResetArmed ? (
                <div className="mt-3 rounded-3xl border border-[#c2185b]/60 bg-white/[0.04] px-5 py-4">
                  <p className="font-display font-bold text-pink-50">Reset everything and restart?</p>
                  <p className="mt-1 text-sm font-medium text-pink-100">
                    This clears progress, answers, coupons and grown things so the journey can be
                    discovered fresh. It cannot be undone.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={restartBusy}
                      onClick={() => void resetAndRestart()}
                      className="rounded-full bg-[#c2185b] px-5 py-2.5 font-bold text-white shadow transition active:scale-95 disabled:opacity-60"
                    >
                      {restartBusy ? "Restarting…" : "Yes, reset everything"}
                    </button>
                    <button
                      type="button"
                      disabled={restartBusy}
                      onClick={() => setRestartResetArmed(false)}
                      className="rounded-full bg-white/10 px-5 py-2.5 font-bold text-pink-200 transition active:scale-95 disabled:opacity-60"
                    >
                      Keep my progress
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={restartBusy}
                  onClick={() => setRestartResetArmed(true)}
                  className="mt-3 w-full rounded-3xl border border-white/15 bg-white/[0.04] px-5 py-4 text-left font-display font-bold text-pink-50 transition active:scale-[0.98] disabled:opacity-60"
                >
                  Reset everything &amp; restart…
                  <span className="mt-1 block text-sm font-semibold text-pink-200">
                    Owner only. Clears the journey, then starts from the red dot.
                  </span>
                </button>
              )
            )}

            {restartError && (
              <p role="alert" className="mt-3 rounded-2xl bg-[#c2185b]/25 px-4 py-2.5 text-sm font-semibold text-pink-50">
                {restartError}
              </p>
            )}

            <button
              type="button"
              disabled={restartBusy}
              onClick={() => setRestartOpen(false)}
              className="mt-4 w-full rounded-full bg-white/10 px-5 py-3 font-display font-bold text-pink-100 transition active:scale-95 disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </>
  ) : null;

  /* In-game Reset (Dayne, 2027-01-01): a small visible pill
     fixed top-left while the game runs (never on the lander —
     App is not rendered there). Confirm/cancel guards it, so
     a stray tap cannot destroy progress. Confirming resets
     only the current viewer's journey (resetJourney routes
     to their own saved-state row server-side; the other row,
     lander responses and telemetry are untouched), clears
     the on-device journey keys exactly like the owner
     reset-and-restart path, and returns to the tiny red dot.
     Shimmer upgrades persist, as with every reset. */
  const resetJourneyAndRestart = async () => {
    if (resetBusy) return;
    setResetBusy(true);
    setResetError("");
    try {
      await api.resetJourney({});
      try {
        window.localStorage.removeItem("ily-approach-step");
        window.localStorage.removeItem("ily-astral-journey");
        window.localStorage.removeItem("ily-astral-nav");
        window.localStorage.removeItem("ily-checkpoint");
        window.localStorage.removeItem("ily-house-journey");
        window.localStorage.removeItem("ily-rainforest-progress");
        window.localStorage.removeItem("ily-wonderland-progress");
        window.localStorage.removeItem("ily-lava-lamp-found");
        window.localStorage.removeItem("ily-lava-heat");
      } catch { /* ignore */ }
      setHouseState(normalizeHouseState(null));
      setRainforestProgress(0);
      setWonderlandProgress(0);
      setVolcanoProgress(0);
      setTempleProgress(0);
      setLavaFound(false);
      setLavaHeat(0);
      setLampNarration(false);
      await refresh();
      setBeatIdx(0);
      setStage("puzzle");
      setQIdx(0);
      setResetOpen(false);
      setNotice("Reset. Back to the tiny red dot.");
      restartOpening();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not reset. Try again.";
      setResetError(message);
    } finally {
      setResetBusy(false);
    }
  };

  const resetChrome = data && !data.locked ? (
    <>
      <button
        type="button"
        data-tap-combo="exclude"
        aria-label="Reset"
        aria-haspopup="dialog"
        disabled={benchActive || resetBusy}
        onClick={() => { setResetError(""); setResetOpen(true); }}
        className="fixed left-3 top-safe z-[70] mt-2 flex h-10 items-center gap-1.5 rounded-full border border-pink-300/70 bg-black/80 px-4 font-display text-sm font-bold text-pink-50 shadow-[0_0_16px_rgba(255,46,136,0.45)] backdrop-blur transition active:scale-95 disabled:opacity-50"
      >
        <span aria-hidden="true" className="text-base leading-none text-[#ff2e88]">↻</span>
        Reset
      </button>

      {resetOpen && (
        <div
          data-tap-combo="exclude"
          className="fixed inset-0 z-[85] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Reset the journey"
        >
          <button
            type="button"
            aria-label="Cancel reset"
            disabled={resetBusy}
            onClick={() => setResetOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default"
          />
          <div className="ily-rise relative w-full max-w-md rounded-t-3xl border border-white/10 bg-[#0d040c]/95 p-5 pb-safe text-pink-50 sm:rounded-3xl sm:p-6">
            <h2 className="font-display text-2xl font-bold">Reset the journey?</h2>
            <p className="mt-2 text-sm font-medium text-pink-100">
              This takes you back to the tiny red dot and clears
              your journey progress. It cannot be undone.
            </p>
            {resetError && (
              <p role="alert" className="mt-3 rounded-2xl bg-[#c2185b]/25 px-4 py-2.5 text-sm font-semibold text-pink-50">
                {resetError}
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={resetBusy}
                onClick={() => void resetJourneyAndRestart()}
                className="rounded-full bg-[#c2185b] px-5 py-2.5 font-bold text-white shadow transition active:scale-95 disabled:opacity-60"
              >
                {resetBusy ? "Resetting…" : "Yes, reset"}
              </button>
              <button
                type="button"
                disabled={resetBusy}
                onClick={() => setResetOpen(false)}
                className="rounded-full bg-white/10 px-5 py-2.5 font-bold text-pink-200 transition active:scale-95 disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  ) : null;

  if (!data) {
    if (state.isError) {
      return (
        <div className="fixed inset-0 flex items-center justify-center bg-[#050203] px-6">
          <div
            role="alert"
            className="ily-rise w-full max-w-sm rounded-3xl border border-pink-300/30 bg-[#0d040c]/95 p-6 text-center text-pink-50"
          >
            <p aria-hidden="true" className="text-3xl leading-none text-[#ff2e88]">♥</p>
            <h1 className="mt-3 font-display text-xl font-bold">
              Your place in the story didn't load
            </h1>
            <p className="mt-2 text-sm font-medium text-pink-100/85">
              Nothing is lost — your progress is saved, it just
              couldn't be reached just now.
              {state.error instanceof Error && state.error.message
                ? ` (${state.error.message})` : ""}
            </p>
            <button
              type="button"
              disabled={state.isFetching}
              onClick={() => void state.refetch()}
              className="mt-4 w-full rounded-full bg-[#ff2e88] px-5 py-3 font-display font-bold text-white transition active:scale-95 disabled:opacity-60"
            >
              {state.isFetching ? "Trying again…" : "Try again"}
            </button>
          </div>
        </div>
      );
    }
    // Still loading: the tiny dot alone, rather than a
    // progress-0 opening that would misstate saved progress.
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#050203]">
        <span
          aria-hidden="true"
          className="ily-beat block h-2 w-2 rounded-full bg-[#ff2e88]"
        />
        <span role="status" className="sr-only">
          Loading your place in the story…
        </span>
      </div>
    );
  }

  if (!introDone) {
    return wrapScene(
      <Intro
        key={introSession}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn(!soundOn)}
        onDone={finishIntro}
        onSkip={() => {
          setIntroReplay(false);
          setDevJump(null);
          setIntroDone(true);
        }}
        persistedStep={data?.approachStep ?? 0}
        persistedAstral={data && !data.locked ? {
          step: data.astralJourney.step,
          progress: data.astralJourney.progress,
          fork: data.astralJourney.fork === "rose" || data.astralJourney.fork === "pearl"
            ? data.astralJourney.fork : null,
          attempts: data.astralJourney.attempts,
          reward: data.astralJourney.reward,
          revisited: data.astralJourney.revisited.filter(
            (r): r is "rose" | "pearl" => r === "rose" || r === "pearl"),
        } : null}
        checkpoint={checkpoint}
        onCheckpoint={() => {
          if (benchSandboxRef.current) return;
          if (data && !data.locked) void api.saveCheckpoint({}).then(refresh).catch(() => undefined);
        }}
        replay={introReplay}
        onAstralProgress={(journey) => {
          if (benchSandboxRef.current) return;
          if (data && !data.locked) {
            void api.saveAstralJourney({
              step: journey.step, progress: journey.progress ?? journey.step,
              fork: journey.fork ?? "",
              attempts: journey.attempts, reward: journey.reward,
              revisited: journey.revisited,
            }).catch(() => undefined);
          }
        }}
        onApproachProgress={persistApproach}
        onApproachTap={() => tapCombo.api.press()}
        getComboSnapshot={() => tapCombo.api.getSnapshot()}
        onRippleHold={(durationSec) => tapCombo.api.beginRippleHold(durationSec)}
        onApproachTelemetry={setApproachTelemetry}
        upgradeTiers={upgradeTiers}
        storyOverrides={data?.contentOverrides ?? []}
        onShimmerCredit={earnShimmerCredit}
        onEarning={handleEarning}
        devParams={devParams}
        devJump={devJump}
        onDevState={setDevStateText}
      />,
    );
  }

  if (state.isPending || !data || beatIdx === null) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#050203]">
        <span aria-label="Growing your garden" role="status" className="ily-beat block h-3 w-3 rounded-full bg-[#ff2e88]" style={{ boxShadow: "0 0 24px rgba(255,46,136,0.9)" }} />
      </div>
    );
  }
  if (state.error) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 p-6 text-center" style={{ background: "#050203" }}>
        <Heart size={90} />
        <p className="font-display text-xl font-bold text-pink-50">The garden could not wake just now.</p>
        <button type="button" onClick={() => state.refetch()}
          className="rounded-full bg-[#ff2e88] px-6 py-3 font-bold text-white shadow transition active:scale-95">
          Try again, love
        </button>
      </div>
    );
  }

  const colourAnswer = data.answers.find((a) => a.qkey === "colour" && !a.skipped)?.answer;
  const gardenFlowerColour =
    ({ "Hot pink": "#ff2e88", "Blush pink": "#ffb3d1", Mint: "#34d399", Violet: "#a78bfa", Gold: "#f59e0b", "Midnight blue": "#60a5fa" } as Record<string, string>)[colourAnswer ?? ""] ?? "#ff6fa5";
  const journeyHearts = data.finale ? BEATS.length : Math.min(data.beat, BEATS.length);

  const answeredCount = data.answers.filter((a) => !a.skipped).length;
  const earnedCoupons = data.coupons.filter((c) => c.status === "earned").length;
  const redeemedCoupons = data.coupons.filter((c) => c.status === "redeemed").length;
  const completeMemories = MEMORIES.filter((m) =>
    [0, 1, 2, 3].every((q) => fragments.has(`p${m.slot}-${q}`)),
  ).length;
  const fedButterflies = ["food", "drink", "breakfast", "dessert"].filter((key) =>
    data.answers.some((a) => a.qkey === key && !a.skipped),
  ).length;
  const currentNodeId =
    mapReturnOverlay === "album"
      ? "memories"
      : mapReturnOverlay === "coupons"
        ? "coupons"
        : mapReturnOverlay === "journal"
          ? "journal"
          : (
              {
                seed: "heart",
                stars: "astral",
                house: "house",
                garden: "garden",
                lungs: "lungs",
                kaleidoscope: "eyes",
                stomach: "stomach",
                reef: "reef",
              } as Record<LocationId, string>
            )[location];
  const placeDiscovered = (loc: LocationId) =>
    discovered.has(loc) || location === loc || data.finale;

  const starNodes: StarMapNode[] = [
    {
      id: "heart", name: "The Heart", icon: "heart", x: 350, y: 900,
      discovered: true, current: currentNodeId === "heart",
      completed: journeyHearts >= 1,
      progress: [`${journeyHearts}/${BEATS.length} blooms`, `${fragments.size}/${ALL_FRAGMENT_IDS.length} fragments`],
      tooltip: {
        title: "The Heart",
        what: "The red dot, the pink room, the beating heart-seed where ILY began.",
        how: "Tap once to preview, again to travel. Long-press any star for its story.",
        why: "Everything else in this world is nested inside it.",
      },
      travelLabel: "Travel",
    },
    {
      id: "astral", name: checkpoint ? "The Astral Plane" : "A Dim Star", icon: "astral", x: 350, y: 90,
      discovered: checkpoint, bright: checkpoint, current: currentNodeId === "astral",
      completed: data.astralJourney.step >= 159,
      progress: checkpoint
        ? [`checkpoint lit · journey ${data.astralJourney.step}/160 taps`,
           data.astralJourney.fork ? `${data.astralJourney.fork} route chosen` : "the fork is ahead"]
        : ["dim until Surgery is complete", "the first checkpoint lights this star"],
      tooltip: {
        title: checkpoint ? "The Astral Plane" : "A Dim Star",
        what: "The first star you can navigate to — the secret shortcut home to the astral journey.",
        how: checkpoint
          ? "Travel here to return to your saved astral position. The window star opens this map from any interior."
          : "Complete Surgery to light this star. Before the checkpoint it stays dim and locked.",
        why: "So she never has to walk the Opening or Surgery again.",
      },
      travelLabel: checkpoint ? "Shortcut" : "Locked",
    },
    {
      id: "house", name: "Tiny Planet House", icon: "house", x: 510, y: 390,
      discovered: true, current: currentNodeId === "house",
      completed: journeyHearts >= 6,
      progress: [houseState.completed ? "Kafka house crossed · terrarium reached"
        : data.beat >= 1 ? `Kafka house room ${houseState.room} of 9` : "reached through the astral journey",
        "the window star is always lit"],
      tooltip: {
        title: "Tiny Planet House",
        what: "Bigger inside: permit doors, perspective illusions, impossible stairs — and a lab at the end.",
        how: "Travel here to return to your exact house room. Its window star opens this map from anywhere inside.",
        why: "A home small enough to hold, big enough to contain a universe.",
      },
      travelLabel: "Travel",
    },
    {
      id: "garden", name: "Brain-Flower Garden", icon: "garden", x: 190, y: 390,
      discovered: placeDiscovered("garden"), current: currentNodeId === "garden",
      completed: journeyHearts >= 3,
      progress: [journeyHearts >= 3 ? "the brain-flower has bloomed" : "the brain-flower is waiting", `${answeredCount} favourites learned`],
      tooltip: {
        title: "Brain-Flower Garden",
        what: "The enchanted garden, centred on the great brain-flower and its falling petals.",
        how: "Travel here to revisit the garden. Its glowing star opens this map.",
        why: "He loves me. The petals were never really in doubt.",
      },
      travelLabel: "Travel",
    },
    {
      id: "lungs", name: "Ocean Lungs", icon: "lungs", x: 145, y: 760,
      discovered: true, current: currentNodeId === "lungs",
      completed: false,
      progress: ["always open", "guided rhythm ready"],
      tooltip: {
        title: "Ocean Lungs",
        what: "Twin pink lungs breathing in gentle ocean water.",
        how: "Press and hold to inhale, release to exhale, or follow the guided rhythm. Its star opens this map.",
        why: "A calming place to return to anytime, not a puzzle to finish.",
      },
      travelLabel: "Breathe",
    },
    {
      id: "eyes", name: "Kaleidoscope Eyes", icon: "eyes", x: 545, y: 610,
      discovered: placeDiscovered("kaleidoscope"), current: currentNodeId === "eyes",
      completed: journeyHearts >= 9,
      progress: [journeyHearts >= 5 ? "the pupil has opened" : "the iris is waiting", `${fragments.size}/${ALL_FRAGMENT_IDS.length} fragments`],
      tooltip: {
        title: "Kaleidoscope Eyes",
        what: "Giant iris rooms where patterns turn until a star opens in the pupil.",
        how: "Drag the eye to turn it. The reflected window star and pupil star open this map.",
        why: "For being truly seen.",
      },
      travelLabel: "Travel",
    },
    {
      id: "stomach", name: "Stomach Butterflies", icon: "stomach", x: 525, y: 790,
      discovered: true, current: currentNodeId === "stomach",
      completed: fedButterflies >= 4,
      progress: [`${fedButterflies}/4 butterflies fed`, `${data.coupons.length} coupons bloomed`],
      tooltip: {
        title: "Stomach Butterflies",
        what: "A warm pink cave of glowing butterflies, fed by favourite things.",
        how: "Answer food, drink, breakfast and dessert questions; they gather, change colour and carry coupons. Its star opens this map.",
        why: "Butterflies are just gut feelings with better outfits.",
      },
      travelLabel: "Feed them",
    },
    {
      id: "reef", name: "The Pink Reef", icon: "reef", x: 300, y: 610,
      discovered: placeDiscovered("reef"), current: currentNodeId === "reef",
      completed: journeyHearts >= 10,
      progress: [journeyHearts >= 10 ? "the coupon fireflies were caught" : "pink coral, midnight water", `${fragments.size}/${ALL_FRAGMENT_IDS.length} fragments`],
      tooltip: {
        title: "The Pink Reef",
        what: "Through the garden pond: coral, bubbles and the tiny house glowing below.",
        how: "Travel here to revisit the reef and its messages.",
        why: "Home, wherever she is laughing next to him.",
      },
      travelLabel: "Travel",
    },
    {
      id: "lab", name: "The Lab", icon: "house", x: 610, y: 520,
      discovered: houseState.room >= 8 || houseState.completed,
      bright: houseState.room >= 8 || houseState.completed,
      current: stage === "house" && houseState.room === 8,
      completed: houseState.completed,
      progress: [houseState.completed ? "shrink ray fired true" : "terrarium + shrink ray at the end of the house"],
      tooltip: {
        title: "The Lab",
        what: "A terrarium rainforest and a shrink ray, at the end of the impossible house.",
        how: "Discover, prepare, calibrate, aim, fire — then enter the terrarium. It cannot strand you.",
        why: "Small enough to enter a whole rainforest.",
      },
      travelLabel: "Travel",
    },
    {
      id: "terrarium", name: "Terrarium Rainforest", icon: "garden", x: 470, y: 640,
      discovered: houseState.room >= 9 || houseState.completed,
      bright: houseState.room >= 9 || houseState.completed,
      current: stage === "house" && houseState.room === 9,
      completed: houseState.completed,
      progress: [houseState.completed ? "garden gate reached" : "rain, mist, giant leaves, fireflies"],
      tooltip: {
        title: "Terrarium Rainforest",
        what: "The glass rainforest, enormous from inside, path onward to the garden.",
        how: "Follow the fireflies to the garden gate. The window star still watches.",
        why: "A whole world, nested in a house, nested in a heart.",
      },
      travelLabel: "Travel",
    },
    {
      id: "memories", name: "Memory Constellation", icon: "memories", x: 135, y: 210,
      discovered: true, current: currentNodeId === "memories",
      completed: fragments.size >= ALL_FRAGMENT_IDS.length,
      progress: [`${fragments.size}/${ALL_FRAGMENT_IDS.length} fragments`, `${completeMemories}/${MEMORIES.length} memories complete`],
      tooltip: {
        title: "Memory Constellation",
        what: "Memories assembling from fragments gathered across the world.",
        how: "Travel here to open the constellation. Crystals only open when deliberately chosen.",
        why: "Us, gathered piece by piece.",
      },
      travelLabel: "Open",
    },
    {
      id: "coupons", name: "Coupon Tree", icon: "coupons", x: 565, y: 210,
      discovered: true, current: currentNodeId === "coupons",
      completed: data.coupons.length >= COUPONS.length,
      progress: [`${earnedCoupons} on the tree`, `${redeemedCoupons} redeemed`],
      tooltip: {
        title: "Coupon Tree",
        what: "IOU coupons glowing on their branches, legally binding in the jurisdiction of us.",
        how: "Travel here to redeem for now or later. Rainchecks always allowed, no expiry.",
        why: "Love, itemised and redeemable.",
      },
      travelLabel: "Open",
    },
    ...(data.isOwner
      ? [
          {
            id: "journal", name: "Gardener's Journal", icon: "journal" as const, x: 350, y: 500,
            discovered: true, current: currentNodeId === "journal",
            completed: answeredCount > 0 || data.coupons.length > 0,
            progress: [`${answeredCount} answers`, `${data.coupons.length} coupons logged`],
            tooltip: {
              title: "Gardener's Journal",
              what: "Dayne's owner-only log of answers, discoveries and coupons.",
              how: "Travel here to tend the garden. Only the gardener can see this star.",
              why: "So he can care for what grows here.",
            },
            travelLabel: "Open",
          },
        ]
      : []),
  ];
  const starConnections: [string, string][] = [
    ["house", "lab"], ["lab", "terrarium"], ["terrarium", "garden"],
    ["heart", "garden"], ["garden", "reef"], ["reef", "house"], ["house", "eyes"],
    ["heart", "astral"], ["astral", "house"], ["garden", "lungs"], ["lungs", "heart"],
    ["heart", "stomach"], ["reef", "stomach"], ["memories", "astral"], ["astral", "coupons"],
    ["memories", "garden"], ["coupons", "eyes"], ["garden", "journal"], ["journal", "eyes"],
    ["journal", "heart"],
  ];

  return wrapScene(
    <div className="relative h-[100dvh] overflow-hidden">
      <SafeAreaTopScrim backgroundColor="transparent" />
      {connectorQueue?.scenes[0] && (
        <ConnectorPlayer
          key={connectorQueue.scenes[0].ckey}
          scene={connectorQueue.scenes[0]}
          onComplete={completeConnector}
        />
      )}
      <Scene location={location} onOpenStarMap={openStarMap} starDensity={devParams.starDensity} lavenderDensity={devParams.lavenderDensity}>
        {/* floating world-objects, not a menu */}
        <div className="flex items-start justify-between gap-2 px-3 pt-safe">
          <div className="mt-2 flex max-w-[46vw] flex-wrap gap-0.5" aria-label={`Journey: ${journeyHearts} of ${BEATS.length} blooms open`}>
            {BEATS.map((b, i) => (
              <span key={b.title} aria-hidden="true" className="mt-1.5 block h-1.5 w-1.5 rounded-full"
                style={{ background: i < journeyHearts ? "#ff2e88" : "rgba(255,214,242,.28)", boxShadow: i < journeyHearts ? "0 0 7px rgba(255,46,136,.8)" : "none" }} />
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <OrbButton label="Open the star map" glyph="✦" onTap={openStarMap} showTooltip={setTooltip}
              tooltip={{ title: "The Star Map", what: "The astral plane: every place you have discovered becomes a constellation node.", how: "Drag to pan, pinch or scroll to zoom. Tap a star to preview it, tap again to travel. Long-press a star for its story; tap the background to return exactly where you were.", why: "So the world remembers where your heart has been." }} />
            <OrbButton label="Open the coupon tree" glyph="❀" badge={data.coupons.filter((c) => c.status === "earned").length}
              onTap={() => setOverlay("coupons")} showTooltip={setTooltip}
              tooltip={{ title: "The Coupon Tree", what: "IOU coupons you have earned, glowing on their branches.", how: "Tap redeem, choose now or later. Rainchecks always allowed, no expiry, guilt prohibited.", why: "Legally binding in the jurisdiction of us." }} />
            <OrbButton label="Open the memory constellation" glyph="♥" badge={fragments.size}
              onTap={() => setOverlay("album")} showTooltip={setTooltip}
              tooltip={{ title: "Memory Constellation", what: "Memories assembling from fragments you collect.", how: "Each bloom gives you fragments; four quarters assemble a memory.", why: "Us, gathered piece by piece." }} />
            <OrbButton label={soundOn ? "Turn the firefly music off" : "Turn the firefly music on"} glyph="♪"
              onTap={() => { setSoundOn(!soundOn); setNotice(soundOn ? "The fireflies rest." : "The fireflies are humming."); }}
              showTooltip={setTooltip}
              tooltip={{ title: "Firefly Music", what: "Soft chimes when the world blooms.", how: "Tap to wake or rest the fireflies. Off until you ask.", why: "Some gardens are best heard quietly." }} />
            {data.isOwner && (
              <OrbButton label="Open the gardener's journal" glyph="✎" onTap={() => setOverlay("journal")} showTooltip={setTooltip}
                tooltip={{ title: "Gardener's Journal", what: "Dayne's private log of answers, discoveries and coupons.", how: "Only the gardener can open this bloom.", why: "So he can tend what grows here." }} />
            )}
          </div>
        </div>

        <main data-tap-combo="gameplay" className="flex flex-1 flex-col items-center overflow-y-auto pb-safe pl-[4.75rem] pr-4 sm:px-4">
          {stage === "puzzle" && (
            <div key={beatIdx} className="ily-rise flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-3 py-4">
              <p className={`text-xs font-bold uppercase tracking-[0.22em] ${darkScene ? "text-pink-300" : "text-pink-300"}`}>
                {LOCATIONS.find((l) => l.id === beat.location)?.name} · {beat.tone}
              </p>
              <h1 className={`font-display text-center text-3xl font-extrabold sm:text-4xl ${darkScene ? "text-pink-50" : "text-white"}`}>{beat.title}</h1>
              {beat.narration && (
                <p data-story-cue={`beat-${beatIdx ?? 0}-narration`} className="max-w-md text-center font-medium text-pink-100">{beat.narration}</p>
              )}
              <p className={`rounded-full px-4 py-1.5 text-center text-sm font-bold ${darkScene ? "bg-white/12 text-pink-50" : "bg-white/[0.05] text-pink-200"}`}>{beat.instruction}</p>
              {data.locked && (
                <p role="status" className="max-w-sm rounded-3xl bg-[#2a0a2e]/85 px-4 py-2 text-center text-sm font-semibold text-pink-50">
                  This garden grows only for Riss and Dayne. If that's you, open it from your Muse connection so it recognises your heart.
                </p>
              )}
              <Puzzle key={`puzzle-${beatIdx}`} kind={beat.puzzle} onProgress={() => chime(880)} onComplete={completePuzzle} onOpenStarMap={openStarMap} />
              {hintVisible ? (
                <p role="status" className={`ily-rise max-w-sm rounded-3xl px-4 py-2 text-center text-sm font-semibold ${darkScene ? "bg-white/[0.04]0/25 text-pink-50" : "bg-white/[0.05] text-pink-200"}`}>
                  ✿ {beat.hint}
                </p>
              ) : (
                <button type="button" data-tap-combo="exclude" onClick={() => setHintVisible(true)}
                  className={`text-sm font-semibold underline decoration-dotted underline-offset-4 ${darkScene ? "text-pink-300" : "text-pink-300"}`}>
                  a hint can grow here
                </button>
              )}
            </div>
          )}

          {stage === "house" && (
            <HouseJourney
              key={`house-${houseDevRoom ?? houseState.room}`}
              initial={houseState}
              devRoom={houseDevRoom}
              onSave={(next) => {
                setHouseState(next);
                try {
                  window.localStorage.setItem("ily-house-journey", JSON.stringify({
                    room: next.room, attempts: next.attempts,
                    completed: next.completed, state: JSON.stringify(next.sub),
                  }));
                } catch { /* server copy below */ }
                if (data && !data.locked) {
                  void api.saveHouseJourney({
                    room: next.room, state: JSON.stringify(next.sub),
                    attempts: next.attempts, completed: next.completed,
                  }).catch(() => undefined);
                }
              }}
              onComplete={() => {
                setHouseDevRoom(null);
                if (rainforestProgress < RAINFOREST_TOTAL) {
                  setNotice("Out of the house. Into the rain. Follow the firefly. 💗");
                  setStage("rainforest");
                } else {
                  setNotice("Through the terrarium rainforest, into the garden. 💗");
                  setStage("puzzle");
                }
                void refresh();
              }}
            />
          )}

          {stage === "rainforest" && (
            <Rainforest
              initialProgress={rainforestProgress}
              upgradeTiers={upgradeTiers}
              showRings={devParams.showTargetRings}
              reducedMotion={devParams.reducedMotion}
              onComboPress={() => tapCombo.api.press()}
              getComboSnapshot={() => tapCombo.api.getSnapshot()}
              onRippleHold={(durationSec) => tapCombo.api.beginRippleHold(durationSec)}
              onShimmerCredit={earnShimmerCredit}
              onEarning={handleEarning}
              onProgress={(next) => {
                if (benchSandboxRef.current) return;
                setRainforestProgress(next);
                if (data && !data.locked) {
                  void api.saveRainforest({ progress: next }).catch(() => undefined);
                }
              }}
              onComplete={() => {
                if (benchSandboxRef.current) return;
                if (wonderlandProgress < WONDERLAND_TOTAL &&
                    volcanoProgress === 0) {
                  setNotice("The clearing tilts: down the rabbit hole into Wonderland. 🐇💗");
                  setStage("wonderland");
                } else if (volcanoProgress < 90) {
                  setNotice("The clearing shrinks: Caldera Minima, a microscopic volcano world. 💗");
                  setStage("volcano");
                } else if (templeProgress < 90) {
                  setStage("temple");
                } else {
                  setStage("wormhole");
                }
                void refresh();
              }}
            />
          )}

          {(stage === "wonderland" || stage === "volcano" ||
            stage === "temple") && (
            <Rainforest
              key={`${stage}-${benchSceneNonce}`}
              theme={stage}
              initialProgress={benchActive && stage === "wonderland"
                ? 0
                : stage === "wonderland"
                  ? wonderlandProgress
                  : stage === "volcano" ? volcanoProgress : templeProgress}
              upgradeTiers={upgradeTiers}
              showRings={devParams.showTargetRings}
              reducedMotion={devParams.reducedMotion}
              onComboPress={() => tapCombo.api.press()}
              getComboSnapshot={() => tapCombo.api.getSnapshot()}
              onRippleHold={(durationSec) => tapCombo.api.beginRippleHold(durationSec)}
              onShimmerCredit={earnShimmerCredit}
              onEarning={handleEarning}
              lampFound={lavaFound}
              lampHeat={lavaHeat}
              onLampTap={(award) => {
                if (benchSandboxRef.current) return;
                const next = lavaHeatAfterTap(lavaHeatRef.current, award);
                lavaHeatRef.current = next;
                setLavaHeat(next);
                try { window.localStorage.setItem("ily-lava-heat", String(next)); } catch { /* ignore */ }
              }}
              onProgress={(next) => {
                if (benchSandboxRef.current) return;
                if (stage === "wonderland") setWonderlandProgress(next);
                else if (stage === "volcano") setVolcanoProgress(next);
                else setTempleProgress(next);
                if (data && !data.locked) {
                  void api.saveChainStage({
                    stage, progress: next,
                    lavaLampFound: lavaFound, lavaHeat: lavaHeatRef.current,
                  }).catch(() => undefined);
                }
              }}
              onComplete={() => {
                if (benchSandboxRef.current) return;
                if (stage === "wonderland") {
                  setNotice("The grin fades: Caldera Minima, a microscopic volcano world. 💗");
                  setStage("volcano");
                } else if (stage === "volcano") {
                  setNotice("Beyond the caldera: The Tiny Temple. 💗");
                  setStage("temple");
                } else {
                  setNotice("The sanctum opens: a wormhole, back into space. 💗");
                  setStage("wormhole");
                }
                void refresh();
              }}
            />
          )}

          {stage === "wormhole" && (
            <div className="relative flex h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#030108]">
              <button
                type="button"
                data-tap-combo="exclude"
                aria-label="Tap the wormhole to return to space"
                data-wormhole="ready"
                onClick={() => {
                  tapCombo.api.press();
                  if (data && !data.locked) {
                    void api.saveChainStage({ stage: "wormhole", progress: 0 })
                      .catch(() => undefined);
                  }
                  setNotice("Through the wormhole, back into space — and home to the garden. 💗");
                  setVisitLoc("stars");
                  setStage("visit");
                  void refresh();
                }}
                className="ily-spin-slow h-64 w-64 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-pink-300/70"
                style={{
                  background: "conic-gradient(from 0deg,#ff2e88,#7c3aed,#06b6d4,#ffd166,#ff2e88)",
                  WebkitMaskImage: "radial-gradient(circle,transparent 34%,black 62%)",
                  maskImage: "radial-gradient(circle,transparent 34%,black 62%)",
                  filter: "drop-shadow(0 0 34px rgba(255,46,136,0.75))",
                }}
              />
              <p role="status" className="pointer-events-none absolute inset-x-0 bottom-[10%] text-center text-xs font-semibold tracking-[0.3em] text-pink-100/80">
                the wormhole · back into space
              </p>
            </div>
          )}

          {stage === "message" && (
            <div className="ily-rise flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-5 py-6 text-center">
              <Heart size={84} className="ily-beat ily-glow" />
              <blockquote className={`font-display text-2xl font-bold leading-snug sm:text-3xl ${darkScene ? "text-pink-50" : "text-white"}`}>
                “{beat.message}”
              </blockquote>
              <div className={`flex flex-col gap-1 rounded-[24px] px-5 py-3 text-sm font-semibold ${darkScene ? "bg-white/12 text-pink-50" : "bg-white/[0.05] text-pink-100"}`}>
                {beatCoupon && <span>❀ A coupon bloomed: {beatCoupon.title}</span>}
                {beat.fragmentIds.length > 0 && <span>✦ {beat.fragmentIds.length} fragment{beat.fragmentIds.length > 1 ? "s" : ""} drifted into your constellation ({fragments.size}/{ALL_FRAGMENT_IDS.length})</span>}
              </div>
              <button type="button" onClick={() => { setQIdx(0); setStage("questions"); }}
                className="rounded-full bg-[#ff2e88] px-7 py-3.5 font-display text-lg font-bold text-white transition active:scale-95">
                Two flowers have questions ✿
              </button>
            </div>
          )}

          {stage === "questions" && (
            <div className="flex w-full flex-1 flex-col items-center justify-center gap-4 py-6">
              <p className={`text-sm font-bold ${darkScene ? "text-pink-200" : "text-pink-200"}`}>Flower {qIdx + 1} of {beat.questions.length} — answer, or skip, both are loved.</p>
              <QuestionCard key={beat.questions[qIdx]} busy={busy}
                question={(() => { const q = QUESTIONS.find((x) => x.key === beat.questions[qIdx]) ?? QUESTIONS[0]!; return { ...q, prompt: contentText(`question:${q.key}:prompt`, q.prompt) }; })()}
                onAnswer={answerBeatQuestion} />
            </div>
          )}

          {stage === "finale" && (
            <div className="ily-rise flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-5 py-6 text-center">
              <div aria-hidden="true" className="relative flex h-56 w-56 items-center justify-center">
                <div className="absolute inset-0 rounded-full border-2 border-dashed border-pink-300/40/70" />
                <div className="absolute inset-6 rounded-full" style={{ background: "radial-gradient(circle,#8fe3b8,#4cc98a)" }} />
                <div className="absolute inset-14 rounded-full" style={{ background: "radial-gradient(circle,#2a1060,#083344)" }} />
                <div className="absolute inset-[4.4rem] flex items-center justify-center rounded-full bg-[#3b1454] text-2xl">⌂</div>
                <Heart size={54} className="ily-beat ily-glow relative" />
              </div>
              <p className="max-w-md font-medium text-pink-100">
                See it all nested, love: a kaleidoscope inside a tiny house, inside a reef, inside a garden — and the whole garden inside one living heart. Yours.
              </p>
              <blockquote className="font-display text-2xl font-bold leading-snug text-pink-50">“{contentText(`beat:${BEATS.length - 1}:message`, BEATS[BEATS.length - 1]!.message)}”</blockquote>
              <button type="button" onClick={() => setStage("endless")}
                className="rounded-full bg-[#ff2e88] px-7 py-3.5 font-display text-lg font-bold text-white transition active:scale-95">
                Wander the endless garden ✿
              </button>
            </div>
          )}

          {stage === "endless" && (
            <div className="ily-rise flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-4 py-6 text-center">
              <Heart size={76} className="ily-beat ily-glow" />
              <h1 className="font-display text-3xl font-extrabold text-white">The endless garden</h1>
              <p className="max-w-md font-medium text-pink-100">
                It keeps growing, Riss — new questions, coupon fireflies, and anything you plant back for Dayne.
                {colourAnswer ? ` The flowers are blooming ${colourAnswer.toLowerCase()} today, just how you like them.` : ""}
              </p>
              <div aria-hidden="true" className="flex flex-wrap items-end justify-center gap-1">
                {Array.from({ length: Math.min(18, 6 + data.answers.filter((a) => !a.skipped).length) }, (_, i) => (
                  <span key={i} className="ily-sway text-2xl" style={{ color: i % 3 === 0 ? gardenFlowerColour : i % 3 === 1 ? "#ff6fa5" : "#c084fc", animationDelay: `${i * 0.2}s` }}>✿</span>
                ))}
                {data.grown.map((g) => (
                  <span key={g.id} className="ily-sway text-3xl" style={{ color: g.colour }} title={g.text || undefined}>❀</span>
                ))}
              </div>
              <div className="grid w-full max-w-lg grid-cols-2 gap-3">
                {[
                  { label: "Ask a flower a question", glyph: "✿", action: () => setOverlay("endless-question") },
                  { label: "Catch a coupon firefly", glyph: "✦", action: catchFireflyCoupon },
                  { label: "Grow something back for Dayne", glyph: "❀", action: () => setOverlay("grow") },
                  { label: "Wander by star map", glyph: "✦", action: openStarMap },
                  { label: "Breathe in the ocean", glyph: "≈", action: () => travelTo("lungs") },
                  { label: "Feed the butterflies", glyph: "🦋", action: () => travelTo("stomach") },
                ].map((item) => (
                  <button key={item.label} type="button" onClick={item.action}
                    className="rounded-3xl border border-white/12 bg-white/[0.04] px-4 py-4 font-display font-bold text-pink-50 backdrop-blur transition active:scale-95">
                    <span aria-hidden="true" className="block text-3xl text-[#ff2e88]">{item.glyph}</span>
                    {item.label}
                  </button>
                ))}
              </div>
              <p className="text-sm font-semibold text-pink-200">
                {fragments.size}/{ALL_FRAGMENT_IDS.length} fragments · {data.coupons.filter((c) => c.status === "earned").length} coupons on the tree · {data.answers.filter((a) => !a.skipped).length} favourites learned
              </p>
            </div>
          )}

          {stage === "visit" && (visitLoc === "lungs" || visitLoc === "stomach") && (
            <div className="ily-rise flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-4 py-6">
              {visitLoc === "lungs" ? <LungsZone soundOn={soundOn} rate={devParams.breathingRate} /> : <StomachZone onFeed={feedButterflies} busy={busy} />}
              <button type="button" data-tap-combo="exclude" onClick={() => setStage(data.finale ? "endless" : "puzzle")}
                className="rounded-full border border-white/20 bg-white/[0.06] px-6 py-3 font-display font-bold text-pink-50 transition active:scale-95">
                {data.finale ? "Back to the endless garden" : "Back to where the path is growing"}
              </button>
            </div>
          )}

          {stage === "visit" && visitLoc !== "lungs" && visitLoc !== "stomach" && (
            <div className="ily-rise flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 py-6 text-center">
              <p className={`text-xs font-bold uppercase tracking-[0.22em] ${darkScene ? "text-pink-300" : "text-pink-300"}`}>you travelled by starlight</p>
              <h1 className={`font-display text-3xl font-extrabold ${darkScene ? "text-pink-50" : "text-white"}`}>
                {LOCATIONS.find((l) => l.id === visitLoc)?.name}
              </h1>
              <p className={`font-medium ${darkScene ? "text-pink-100" : "text-pink-100"}`}>{LOCATIONS.find((l) => l.id === visitLoc)?.blurb}</p>
              {BEATS.filter((b, i) => b.location === visitLoc && i < journeyHearts).map((b) => (
                <blockquote key={b.title} className={`w-full rounded-[24px] px-5 py-4 font-display text-lg font-bold ${darkScene ? "bg-white/12 text-pink-50" : "bg-white/[0.05] text-white"}`}>
                  “{b.message}”
                </blockquote>
              ))}
              <button type="button" data-tap-combo="exclude" onClick={() => setStage(data.finale ? "endless" : "puzzle")}
                className="rounded-full bg-white/[0.06] px-6 py-3 font-display font-bold text-pink-100 shadow transition active:scale-95">
                {data.finale ? "Back to the endless garden" : "Back to where the path is growing"}
              </button>
            </div>
          )}
        </main>
      </Scene>

      <AstralWindow open={overlay === "stars"} onTap={() => (overlay === "stars" ? closeStarMap() : openStarMap())} />

      {notice && (
        <div role="status" className="fixed inset-x-4 bottom-safe-offset-4 z-50 mx-auto max-w-md rounded-full bg-black/85 px-5 py-3 text-center text-sm font-semibold text-pink-50">
          {notice}
          <button type="button" aria-label="Dismiss message" onClick={() => setNotice("")} className="ml-3 font-bold text-pink-300">✕</button>
        </div>
      )}

      {tooltip && (
        <div className="fixed inset-x-4 bottom-safe-offset-4 z-50 mx-auto max-w-md rounded-[28px] bg-[#0d040c] p-5" role="dialog" aria-label={tooltip.title}>
          <div className="flex items-start justify-between">
            <h2 className="font-display text-xl font-bold text-white">{tooltip.title}</h2>
            <button type="button" aria-label="Close tooltip" onClick={() => setTooltip(null)} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.04]0/15 font-bold">✕</button>
          </div>
          <dl className="mt-2 space-y-2 text-sm text-pink-50">
            <div><dt className="font-bold text-pink-600">What it is</dt><dd>{tooltip.what}</dd></div>
            <div><dt className="font-bold text-pink-600">How it works</dt><dd>{tooltip.how}</dd></div>
            <div><dt className="font-bold text-pink-600">Why it's here</dt><dd>{tooltip.why}</dd></div>
          </dl>
        </div>
      )}

      {overlay === "stars" && (
        <StarMap
          nodes={starNodes}
          connections={starConnections}
          onClose={closeStarMap}
          onTravel={travelFromStarMap}
          zIndex={42}
        />
      )}

      {overlay === "coupons" && (
        <Overlay title="❀ The Coupon Tree" onClose={() => setOverlay(null)}>
          <p className="mb-4 text-sm font-medium text-pink-100">
            Legally binding in the jurisdiction of us. No expiry. Rainchecks allowed. Guilt prohibited.
            {COUPONS.length - data.coupons.length > 0 && ` ${COUPONS.length - data.coupons.length} more coupons are still budding on the tree.`}
          </p>
          {data.coupons.length === 0 && <p className="font-semibold text-pink-300">No coupons have bloomed yet — the first is waiting in the heart-seed.</p>}
          <ul className="space-y-3">
            {data.coupons.map((coupon) => (
              <li key={coupon.ckey} className={`rounded-[24px] border-2 border-dashed p-4 ${coupon.status === "redeemed" ? "border-white/15 bg-white/[0.04] opacity-75" : "border-pink-300/40 bg-white/[0.05]"}`}>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-white">{coupon.title}</h3>
                  <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-pink-300">{coupon.kind}</span>
                </div>
                <p className="mt-0.5 text-sm font-medium text-pink-100">{coupon.detail}</p>
                {coupon.status === "redeemed" ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-pink-600">Redeemed for {coupon.redeemWhen} ♥</span>
                    <button type="button" onClick={() => redeem(coupon, "raincheck")}
                      aria-label={`Raincheck ${coupon.title}`}
                      className="rounded-full bg-white/10 px-4 py-1.5 text-sm font-bold text-pink-200 transition active:scale-95">
                      Raincheck it
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={() => redeem(coupon, "now")}
                      aria-label={`Redeem ${coupon.title} now`}
                      className="rounded-full bg-[#ff2e88] px-5 py-2 font-bold text-white shadow transition active:scale-95">Redeem now</button>
                    <button type="button" onClick={() => redeem(coupon, "later")}
                      aria-label={`Redeem ${coupon.title} later`}
                      className="rounded-full bg-white/10 px-5 py-2 font-bold text-pink-200 transition active:scale-95">Later</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Overlay>
      )}

      {overlay === "album" && (
        <Overlay title="♥ Memory Constellation" onClose={() => setOverlay(null)}>
          <p className="mb-4 text-sm font-medium text-pink-100">
            {fragments.size} of {ALL_FRAGMENT_IDS.length} fragments gathered. Memories assemble as you explore.
          </p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {MEMORIES.map((m) => (
              <div key={m.slot}>
                <MemoryFrame slot={m.slot} fragments={fragments}
                  caption={m.caption} />
                <p className="mt-1 text-center text-[11px] font-bold uppercase tracking-wide text-pink-500">{m.tone}</p>
              </div>
            ))}
          </div>
        </Overlay>
      )}

      {overlay === "endless-question" && (
        <Overlay title="✿ A flower is asking" onClose={() => setOverlay(null)}>
          <QuestionCard key={endlessQuestion.key} busy={busy} question={endlessQuestion}
            onAnswer={async (answer, skipped) => {
              setBusy(true);
              try {
                await api.answerQuestion({ qkey: endlessQuestion.key, question: endlessQuestion.prompt, answer, skipped });
                await refresh();
                chime(988);
                setNotice(skipped ? "Skipped, and still loved." : "Planted. The garden just changed a little for you.");
                setOverlay(null);
              } catch (e) {
                setNotice(e instanceof Error ? e.message : "That answer could not be planted.");
              } finally { setBusy(false); }
            }} />
        </Overlay>
      )}

      {overlay === "grow" && (
        <Overlay title="❀ Grow something back" onClose={() => setOverlay(null)}>
          <p className="mb-4 text-sm font-medium text-pink-100">Plant a flower or a note for Dayne. It stays in the garden, and in his journal.</p>
          <div className="mb-3 flex gap-2">
            {(["flower", "note"] as const).map((k) => (
              <button key={k} type="button" aria-label={`Grow a ${k}`} aria-pressed={growKind === k}
                onClick={() => setGrowKind(k)}
                className={`rounded-full px-5 py-2 font-bold transition active:scale-95 ${growKind === k ? "bg-[#ff2e88] text-white shadow" : "bg-white/10 text-pink-200"}`}>
                {k === "flower" ? "✿ A flower" : "✎ A note"}
              </button>
            ))}
          </div>
          <div className="mb-3 flex gap-2" role="group" aria-label="Choose a colour">
            {["#ff2e88", "#ff8fab", "#c084fc", "#ffd166", "#34d399", "#60a5fa"].map((c) => (
              <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={growColour === c}
                onClick={() => setGrowColour(c)}
                className="h-11 w-11 rounded-full transition active:scale-90"
                style={{ background: c, outline: growColour === c ? "3px solid #5c0f3d" : "none", outlineOffset: 2 }} />
            ))}
          </div>
          <label className="block text-sm font-bold text-pink-200" htmlFor="grow-text">
            {growKind === "note" ? "Your note for Dayne" : "A few words to go with your flower (optional)"}
          </label>
          <textarea {...FIELDS.growBack.text} id="grow-text" value={growText} onChange={(e) => setGrowText(e.target.value)} rows={3}
            className="mt-1 w-full rounded-[20px] border-2 border-white/15 bg-black/40 p-3 text-white outline-none focus:border-pink-400"
            placeholder={growKind === "note" ? "Dear Dayne…" : "For you ♥"} />
          <button type="button" disabled={busy || (growKind === "note" && !growText.trim())}
            onClick={async () => {
              setBusy(true);
              try {
                await api.growBack({ kind: growKind, text: growText.trim(), colour: growColour });
                await refresh();
                chime(1174);
                setGrowText("");
                setNotice("Planted. Dayne will find it growing here.");
                setOverlay(null);
              } catch (e) {
                setNotice(e instanceof Error ? e.message : "It would not plant. Try again.");
              } finally { setBusy(false); }
            }}
            className="mt-4 w-full rounded-full bg-[#ff2e88] py-3 font-display text-lg font-bold text-white shadow transition active:scale-95 disabled:opacity-50">
            Plant it in the garden
          </button>
          {data.grown.length > 0 && (
            <ul className="mt-5 space-y-2">
              {data.grown.map((g) => (
                <li key={g.id} className="flex items-center gap-2 rounded-2xl bg-white/[0.05] px-4 py-2.5 text-sm font-semibold text-pink-50 shadow-sm">
                  <span aria-hidden="true" className="text-2xl" style={{ color: g.colour }}>{g.kind === "note" ? "✎" : "❀"}</span>
                  {g.text || "A flower, just because."}
                </li>
              ))}
            </ul>
          )}
        </Overlay>
      )}

      {overlay === "journal" && data.isOwner && (
        <Overlay title="✎ Gardener's Journal" onClose={() => setOverlay(null)}>
          <p className="mb-4 text-sm font-medium text-pink-100">
            Owner-only. Journey: {journeyHearts}/{BEATS.length} blooms · {fragments.size}/{ALL_FRAGMENT_IDS.length} fragments · {data.answers.filter((a) => !a.skipped).length} answers · {data.coupons.length} coupons bloomed.
          </p>

          <TelemetryDashboard />

          <h3 className="font-display mb-2 text-lg font-bold text-white">Her favourites so far</h3>
          {data.answers.length === 0
            ? <p className="mb-6 text-sm font-semibold text-pink-300">No answers yet — the first flowers are waiting.</p>
            : (
              <ul className="mb-6 space-y-1.5">
                {data.answers.map((a) => (
                  <li key={a.qkey} className="rounded-2xl bg-white/[0.05] px-4 py-2.5 text-sm shadow-sm">
                    <span className="font-semibold text-pink-50">{a.question}</span>{" "}
                    <span className="font-bold text-[#c2185b]">{a.skipped ? "(skipped)" : `→ ${a.answer}`}</span>
                  </li>
                ))}
              </ul>
            )}

          <h3 className="font-display mb-2 text-lg font-bold text-white">Garden log</h3>
          {journal.isPending && <p className="text-sm font-semibold text-pink-300">Opening the journal…</p>}
          {journal.error && <p className="text-sm font-semibold text-pink-300">The journal would not open: {journal.error.message}</p>}
          <ul className="mb-6 space-y-1.5">
            {(journal.data?.entries ?? []).map((entry) => (
              <li key={entry.id} className="rounded-2xl bg-white/[0.05] px-4 py-2.5 text-sm shadow-sm">
                <span className="mr-2 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-pink-300">{entry.kind}</span>
                <span className="font-medium text-pink-50">{entry.text}</span>
                <span className="block text-xs text-pink-500">{new Date(entry.createdAt).toLocaleString()}</span>
              </li>
            ))}
            {journal.data && journal.data.entries.length === 0 && (
              <li className="text-sm font-semibold text-pink-300">Nothing logged yet. The garden is holding its breath.</li>
            )}
          </ul>

          <h3 className="font-display mb-2 text-lg font-bold text-white">Replant the garden</h3>
          <p className="mb-3 text-sm font-medium text-pink-100">Resets progress, answers, coupons and grown things so Riss can discover it fresh.</p>
          {resetArmed ? (
            <div className="flex gap-2">
              <button type="button"
                onClick={async () => {
                  try {
                    await api.resetWorld({});
                    await refresh();
                    await journal.refetch();
                    setBeatIdx(0); setStage("puzzle"); setQIdx(0); setResetArmed(false); setOverlay(null);
                    setNotice("Replanted. A fresh heart-seed is beating.");
                  } catch (e) {
                    setNotice(e instanceof Error ? e.message : "Could not replant.");
                  }
                }}
                className="rounded-full bg-[#c2185b] px-5 py-2.5 font-bold text-white shadow transition active:scale-95">
                Yes, replant everything
              </button>
              <button type="button" onClick={() => setResetArmed(false)}
                className="rounded-full bg-white/10 px-5 py-2.5 font-bold text-pink-200 transition active:scale-95">
                Keep the garden
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setResetArmed(true)}
              className="rounded-full bg-white/10 px-5 py-2.5 font-bold text-pink-200 transition active:scale-95">
              Reset the journey…
            </button>
          )}
        </Overlay>
      )}
    </div>,
  );
}
