import { useMemo, useState } from "react";

/**
 * The tiny house, Kafkaesque: a permit door that wants a form stamped
 * in triplicate, rooms larger inside than the house, perspective
 * illusions that become real when aligned, a corridor that loops to
 * the same room with one detail changed — cute, surreal, loving, never
 * a frustrating maze. It ends in a lab: terrarium rainforest, shrink
 * ray, scale transition, and a path out to the garden.
 *
 * Exact minimum after the Heart-Seed room (existing beat, 8 taps):
 * permit 3 + forced perspective 4 + Ames 3 + Necker 3 + Penrose 5 +
 * transform 4 + loop room 2 + lab 9 + terrarium 4 = 37 taps.
 * Wrong taps only raise attempts and strengthen hints; no dead ends.
 * The window star (App's AstralWindow) stays visible above every room.
 */

export interface HouseState {
  room: number; // 1..7 rooms, 8 lab, 9 terrarium
  attempts: number;
  completed: boolean;
  sub: Record<string, number>;
}

export const HOUSE_ROOMS = [
  { id: "permit", title: "The Permit Door", minTaps: 3 },
  { id: "perspective", title: "Forced Perspective", minTaps: 4 },
  { id: "ames", title: "The Ames Room", minTaps: 3 },
  { id: "necker", title: "The Necker Landing", minTaps: 3 },
  { id: "penrose", title: "Penrose Stairs", minTaps: 5 },
  { id: "transform", title: "The Transforming Room", minTaps: 4 },
  { id: "loop", title: "The Same Room, Again", minTaps: 2 },
  { id: "lab", title: "The Lab · Shrink Ray", minTaps: 9 },
  { id: "terrarium", title: "Terrarium Rainforest", minTaps: 4 },
] as const;

export const HOUSE_MIN_TAPS = HOUSE_ROOMS.reduce((n, r) => n + r.minTaps, 0); // 37
export const TRANSFORM_SOLUTION = ["rotate", "reflect", "shear"] as const;
export const LAB_SEQUENCE = [
  "discover", "prepare", "calibrate", "calibrate", "calibrate",
  "aim", "aim", "fire", "enter",
] as const;

export function normalizeHouseState(raw: unknown): HouseState {
  const base: HouseState = { room: 1, attempts: 0, completed: false, sub: {} };
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Record<string, unknown>;
  let sub: Record<string, number> = {};
  try {
    const parsed = typeof r.state === "string" ? JSON.parse(r.state) as unknown : r.sub;
    if (parsed && typeof parsed === "object") {
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (typeof v === "number" && Number.isFinite(v)) sub[k] = v;
      }
    }
  } catch { sub = {}; }
  return {
    room: Math.min(9, Math.max(1, Math.floor(Number(r.room ?? 1)) || 1)),
    attempts: Math.min(999, Math.max(0, Math.floor(Number(r.attempts ?? 0)) || 0)),
    completed: r.completed === true || r.completed === 1,
    sub,
  };
}

const HINTS: Record<string, [string, string, string]> = {
  permit: [
    "the door requires a form. obviously.",
    "form first, then the stamp, then the door.",
    "tap Form 27-B/6, tap the stamp, tap the door.",
  ],
  perspective: [
    "the key is the wrong size — or the door is.",
    "tap the key: apparent size becomes real size.",
    "tap the key three times until it matches the outline, then the door.",
  ],
  ames: [
    "one of them is taller. the room is lying.",
    "tap the slanted corner to flip the distortion.",
    "flip twice until they're equal, then the door.",
  ],
  necker: [
    "the cube can't decide which way it faces.",
    "tap the cube to flip it; line the pink corner up.",
    "flip twice so the pink corner meets the door, then tap the door.",
  ],
  penrose: [
    "the stairs only go up. somehow.",
    "follow the glowing step around the triangle.",
    "tap the four glowing steps in turn, then the landing door.",
  ],
  transform: [
    "the room wants to be a different shape.",
    "rotate, reflect, shear — in that order.",
    "tap Rotate, then Reflect, then Shear, then the door.",
  ],
  loop: [
    "this room again. something changed.",
    "one detail is different. tap it.",
    "the picture's heart flipped — tap the picture, then the door.",
  ],
  lab: [
    "a terrarium, a ray, a very small door.",
    "discover, prepare, calibrate ×3, aim ×2, fire, enter.",
    "tap terrarium, battery, dial three times, target twice, FIRE, then the leaf door.",
  ],
  terrarium: [
    "the lab is enormous now. the rain is kind.",
    "follow the fireflies to the garden gate.",
    "tap three firefly lights, then the garden gate.",
  ],
};

export function HouseJourney({
  initial, onSave, onComplete, devRoom,
}: {
  initial: HouseState;
  onSave: (state: HouseState) => void;
  onComplete: () => void;
  devRoom?: number | null;
}) {
  const [state, setState] = useState<HouseState>(() =>
    devRoom ? { ...initial, room: devRoom, sub: {} } : initial);
  const [notice, setNotice] = useState("");
  const roomDef = HOUSE_ROOMS[state.room - 1] ?? HOUSE_ROOMS[0]!;
  const sub = state.sub;
  const hint = useMemo(() => {
    const tiers = HINTS[roomDef.id]!;
    return state.attempts >= 4 ? tiers[2] : state.attempts >= 2 ? tiers[1] : tiers[0];
  }, [roomDef.id, state.attempts]);

  const commit = (next: HouseState, message = "") => {
    setState(next);
    setNotice(message);
    if (!devRoom) onSave(next);
  };
  const fail = (message: string) =>
    commit({ ...state, attempts: state.attempts + 1 }, message);
  const setSub = (patch: Record<string, number>, message = "") =>
    commit({ ...state, sub: { ...sub, ...patch } }, message);
  const nextRoom = (message: string) => {
    if (state.room >= 9) {
      commit({ ...state, completed: true, sub: {} }, message);
      onComplete();
    } else {
      commit({ ...state, room: state.room + 1, sub: {} }, message);
    }
  };

  const btn = "rounded-full border border-pink-300/50 bg-black/60 px-4 py-2 text-sm font-bold text-pink-50 backdrop-blur transition active:scale-95 focus-visible:ring-2 focus-visible:ring-pink-200";
  const doorBtn = "rounded-t-full border-2 border-pink-200/70 bg-gradient-to-b from-pink-500/30 to-black/70 px-5 py-6 text-sm font-black tracking-[0.2em] text-pink-50 transition active:scale-95 focus-visible:ring-2 focus-visible:ring-pink-200";

  const scene = () => {
    switch (roomDef.id) {
      case "permit": {
        const form = (sub.form ?? 0) > 0;
        const stamped = (sub.stamp ?? 0) > 0;
        return (
          <div className="flex flex-wrap items-end justify-center gap-4">
            <button type="button" className={btn} aria-label="Take Form 27-B/6, application to enter a door"
              onClick={() => form ? fail("you already hold the form. in triplicate.") : setSub({ form: 1 }, "Form 27-B/6 acquired. It asks for your favourite colour, twice.")}>
              📄 Form 27-B/6 {form ? "✓" : ""}
            </button>
            <button type="button" className={btn} aria-label="Stamp the form"
              onClick={() => !form ? fail("the stamp refuses: no form, no stamp. regulations.") : stamped ? fail("already stamped. the clerk is moved.") : setSub({ stamp: 1 }, "STAMPED. Somewhere, a tiny clerk nods.")}>
              🖃 Stamp {stamped ? "✓" : ""}
            </button>
            <button type="button" className={doorBtn} aria-label="Open the permit door"
              onClick={() => stamped ? nextRoom("the door apologises for the delay and opens.") : fail("the door shakes its head. unstamped.")}>
              DOOR
            </button>
          </div>
        );
      }
      case "perspective": {
        const size = sub.key ?? 0; // 0 small,1,2,3 match, cycles mod 5
        const scale = [0.45, 0.75, 1.1, 1.5, 2.1][size % 5]!;
        const match = size % 5 === 3;
        return (
          <div className="flex flex-wrap items-end justify-center gap-6">
            <button type="button" aria-label={`Tap the key to change its apparent size, currently ${match ? "matching the outline" : "not matching"}`}
              className="rounded-3xl border border-dashed border-pink-200/60 p-4 transition active:scale-95 focus-visible:ring-2 focus-visible:ring-pink-200"
              onClick={() => setSub({ key: size + 1 }, match ? "too big now. perspective is fickle." : "the key grows as it comes closer…")}>
              <span aria-hidden="true" className="block transition-transform duration-300"
                style={{ transform: `scale(${scale})`, fontSize: 34 }}>🗝</span>
              <span className="mt-2 block text-[11px] tracking-[0.2em] text-pink-100/80">key outline</span>
            </button>
            <button type="button" className={doorBtn} aria-label="Open the perspective door with the key"
              onClick={() => match ? nextRoom("apparent size, made real. the key turns itself.") : fail("the key doesn't fit. it only looks like it should.")}>
              DOOR
            </button>
          </div>
        );
      }
      case "ames": {
        const flips = sub.flips ?? 0;
        const equal = flips >= 2;
        const skew = equal ? 0 : flips % 2 === 0 ? 14 : -14;
        return (
          <div className="flex flex-col items-center gap-4">
            <div aria-hidden="true" className="relative h-36 w-64 overflow-hidden rounded-2xl border border-pink-200/40 bg-black/40"
              style={{ transform: `skewY(${skew / 4}deg)` }}>
              <span className="absolute bottom-2 left-8 transition-all duration-500" style={{ fontSize: equal ? 44 : 64 }}>🧍</span>
              <span className="absolute bottom-2 right-8 transition-all duration-500" style={{ fontSize: equal ? 44 : 28 }}>🧍</span>
              <span className="absolute inset-x-0 top-2 text-center text-[11px] tracking-[0.25em] text-pink-100/70">
                {equal ? "equal at last" : "same person, honest"}
              </span>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" className={btn} aria-label="Tap the slanted corner to flip the Ames distortion"
                onClick={() => equal ? fail("the room is honest now. don't push it.") : setSub({ flips: flips + 1 }, flips === 0 ? "the tall one shrinks. the small one grows." : "equal. the room sighs and straightens.")}>
                Flip the corner ({flips}/2)
              </button>
              <button type="button" className={doorBtn} aria-label="Open the Ames room door"
                onClick={() => equal ? nextRoom("through the door that was only ever perspective.") : fail("the door is too tall on one side, too small on the other.")}>
                DOOR
              </button>
            </div>
          </div>
        );
      }
      case "necker": {
        const flips = sub.flips ?? 0;
        const aligned = flips >= 2;
        return (
          <div className="flex flex-col items-center gap-4">
            <button type="button" aria-label={`Tap the Necker cube to flip its orientation, ${flips} of 2 flips`}
              className="rounded-3xl p-2 transition active:scale-95 focus-visible:ring-2 focus-visible:ring-pink-200"
              onClick={() => aligned ? fail("the cube has decided. for now.") : setSub({ flips: flips + 1 }, flips === 0 ? "inside becomes outside…" : "the pink corner meets the door.")}>
              <svg width="150" height="150" viewBox="0 0 100 100" aria-hidden="true"
                style={{ transform: `scaleX(${flips % 2 === 0 ? 1 : -1})`, transition: "transform .45s" }}>
                <g fill="none" stroke="rgba(255,214,240,0.9)" strokeWidth="2">
                  <rect x="18" y="30" width="46" height="46" />
                  <rect x="38" y="14" width="46" height="46" />
                  <path d="M18 30 L38 14 M64 30 L84 14 M18 76 L38 60 M64 76 L84 60" />
                </g>
                <circle cx={aligned ? 84 : 38} cy={aligned ? 60 : 14} r="5" fill="#ff2e88" />
              </svg>
            </button>
            <button type="button" className={doorBtn} aria-label="Open the Necker landing door"
              onClick={() => aligned ? nextRoom("you step through the cube's better idea of itself.") : fail("the door is on the other face of reality.")}>
              DOOR
            </button>
          </div>
        );
      }
      case "penrose": {
        const steps = sub.steps ?? 0;
        return (
          <div className="flex flex-col items-center gap-4">
            <div aria-hidden="true" className="relative h-40 w-64">
              {[0, 1, 2, 3].map((i) => {
                const pos = [[8, 62], [38, 30], [68, 62], [38, 88]][i]!;
                return (
                  <span key={i} className="absolute rounded-lg border px-2 py-1 text-xs font-black transition-all"
                    style={{
                      left: `${pos[0]}%`, top: `${pos[1]}%`,
                      borderColor: i === steps ? "#ff8fab" : "rgba(255,214,240,0.35)",
                      color: i < steps ? "#7edba6" : "#fff0f7",
                      boxShadow: i === steps ? "0 0 16px rgba(255,46,136,0.8)" : "none",
                    }}>
                    {i + 1}
                  </span>
                );
              })}
              <span className="absolute inset-x-0 top-0 text-center text-[11px] tracking-[0.25em] text-pink-100/70">
                always ascending · height {steps}∞
              </span>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" className={btn} aria-label={`Tap the glowing Penrose step ${Math.min(4, steps + 1)} of 4`}
                onClick={() => steps >= 4 ? fail("you are higher than the house now. somehow.") : setSub({ steps: steps + 1 }, steps === 3 ? "back where you started, one floor up." : "up. and up. and… up?")}>
                Step {Math.min(4, steps + 1)} ↑
              </button>
              <button type="button" className={doorBtn} aria-label="Open the Penrose landing door"
                onClick={() => steps >= 4 ? nextRoom("the landing was above the roof all along.") : fail("the landing is still several impossibilities away.")}>
                DOOR
              </button>
            </div>
          </div>
        );
      }
      case "transform": {
        const done = sub.done ?? 0;
        const apply = (kind: string) => {
          if (TRANSFORM_SOLUTION[done] === kind) {
            setSub({ done: done + 1 }, done === 2 ? "the room recognises itself." : `${kind} applied. the walls applaud quietly.`);
          } else {
            fail(`the room rejects ${kind} just now. order matters.`);
          }
        };
        return (
          <div className="flex flex-col items-center gap-4">
            <svg width="160" height="120" viewBox="0 0 100 75" aria-hidden="true">
              <polygon points="50,8 88,62 12,62" fill="none" stroke="rgba(255,214,240,0.35)" strokeDasharray="4 4" strokeWidth="2" />
              <polygon points="50,8 88,62 12,62" fill="rgba(255,46,136,0.35)" stroke="#ff8fab" strokeWidth="2"
                style={{
                  transformOrigin: "50px 45px",
                  transform: `rotate(${done >= 1 ? 0 : -38}deg) scaleX(${done >= 2 ? 1 : -0.7}) skewX(${done >= 3 ? 0 : 18}deg)`,
                  transition: "transform .5s",
                }} />
            </svg>
            <div className="flex flex-wrap justify-center gap-2">
              {(["rotate", "reflect", "shear"] as const).map((kind) => (
                <button key={kind} type="button" className={btn}
                  aria-label={`Apply ${kind} transformation`}
                  onClick={() => apply(kind)}>
                  {kind}{TRANSFORM_SOLUTION.indexOf(kind) < done ? " ✓" : ""}
                </button>
              ))}
              <button type="button" className={doorBtn} aria-label="Open the transforming room door"
                onClick={() => done >= 3 ? nextRoom("shape, room and door agree at last.") : fail("the door is still the wrong shape for its hole.")}>
                DOOR
              </button>
            </div>
          </div>
        );
      }
      case "loop": {
        const spotted = (sub.spotted ?? 0) > 0;
        return (
          <div className="flex flex-wrap items-end justify-center gap-5">
            <button type="button" aria-label="Tap the picture whose heart has flipped"
              className="rounded-2xl border border-pink-200/50 bg-black/50 px-6 py-5 transition active:scale-95 focus-visible:ring-2 focus-visible:ring-pink-200"
              onClick={() => spotted ? fail("yes, that one. it winked.") : setSub({ spotted: 1 }, "the heart in the picture flipped. the room notices you noticing.")}>
              <span aria-hidden="true" className="block text-4xl" style={{ transform: "scaleX(-1)" }}>💗</span>
              <span className="mt-1 block text-[11px] tracking-[0.2em] text-pink-100/80">the same picture?</span>
            </button>
            <button type="button" aria-label="Tap the window star picture, unchanged"
              className="rounded-2xl border border-white/25 bg-black/40 px-6 py-5 transition active:scale-95 focus-visible:ring-2 focus-visible:ring-pink-200"
              onClick={() => fail("the star is exactly where it always is. watching.")}>
              <span aria-hidden="true" className="block text-4xl text-pink-200">✦</span>
              <span className="mt-1 block text-[11px] tracking-[0.2em] text-pink-100/80">window</span>
            </button>
            <button type="button" className={doorBtn} aria-label="Open the loop room door"
              onClick={() => spotted ? nextRoom("the corridor, satisfied, lets you be somewhere new.") : fail("the corridor loops politely. again.")}>
              DOOR
            </button>
          </div>
        );
      }
      case "lab": {
        const step = sub.lab ?? 0;
        const stageLabel = ["discover the terrarium", "prepare the battery", "calibrate the dial",
          "calibrate the dial", "calibrate the dial", "aim at the leaf door", "aim at the leaf door",
          "FIRE the shrink ray", "enter the terrarium"][step] ?? "enter";
        const act = (kind: string) => {
          if (LAB_SEQUENCE[step] !== kind) {
            fail(kind === "fire"
              ? "the ray coughs politely. it is not ready, and neither are you."
              : `the lab insists on order: ${stageLabel} first.`);
            return;
          }
          if (kind === "enter") {
            nextRoom("the lab grows enormous. the rainforest is waiting, and so is she.");
            return;
          }
          setSub({ lab: step + 1 },
            kind === "discover" ? "a rainforest in a glass world. something pink moves in the canopy."
            : kind === "prepare" ? "battery humming in a key only plants can hear."
            : kind === "calibrate" ? `dial ${step - 1} of 3 — the needle blushes greener.`
            : kind === "aim" ? "crosshairs settle on the leaf door…"
            : "FWOOM. the world politely becomes enormous.");
        };
        return (
          <div className="flex flex-col items-center gap-4">
            <div aria-hidden="true" className="relative flex h-36 w-72 items-end justify-center overflow-hidden rounded-t-[6rem] border-2 border-emerald-200/50 bg-gradient-to-b from-emerald-950/80 to-black/70">
              <span className="absolute left-6 top-8 text-4xl">🌿</span>
              <span className="absolute right-8 top-12 text-3xl">🍃</span>
              <span className="absolute bottom-3 text-2xl">🌱💗🌱</span>
              {step >= 8 && <span className="absolute inset-0 bg-pink-300/25 transition-opacity" />}
              <span className="absolute inset-x-0 top-2 text-center text-[11px] tracking-[0.25em] text-emerald-100/80">
                terrarium rainforest
              </span>
            </div>
            <p role="status" className="text-xs font-bold tracking-[0.2em] text-pink-100/85">
              next: {stageLabel} · {step}/9
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" className={btn} aria-label="Discover the terrarium" onClick={() => act("discover")}>Terrarium</button>
              <button type="button" className={btn} aria-label="Prepare the shrink ray battery" onClick={() => act("prepare")}>Battery</button>
              <button type="button" className={btn} aria-label="Calibrate the shrink ray dial" onClick={() => act("calibrate")}>Dial</button>
              <button type="button" className={btn} aria-label="Aim the shrink ray at the leaf door" onClick={() => act("aim")}>Aim</button>
              <button type="button" aria-label="Fire the shrink ray"
                className="rounded-full border border-pink-200 bg-pink-600 px-5 py-2 text-sm font-black tracking-[0.2em] text-white transition active:scale-95 focus-visible:ring-2 focus-visible:ring-pink-100 disabled:opacity-40"
                onClick={() => act("fire")}>FIRE</button>
              <button type="button" className={doorBtn} aria-label="Enter the terrarium through the leaf door" onClick={() => act("enter")}>
                LEAF DOOR
              </button>
            </div>
          </div>
        );
      }
      case "terrarium": {
        const lights = sub.lights ?? 0;
        return (
          <div className="flex flex-col items-center gap-4">
            <div aria-hidden="true" className="relative h-40 w-72 overflow-hidden rounded-3xl border border-emerald-200/40 bg-gradient-to-b from-emerald-950 to-black">
              <span className="absolute left-2 top-2 text-5xl">🌴</span>
              <span className="absolute right-3 top-6 text-4xl">🌿</span>
              <span className="absolute bottom-2 left-10 text-3xl">🍃</span>
              <span className="absolute bottom-3 right-12 text-2xl">💗</span>
              {[0, 1, 2].map((i) => (
                <span key={i} className="absolute text-lg transition-opacity"
                  style={{ left: `${28 + i * 20}%`, top: `${58 - i * 14}%`, opacity: lights > i ? 1 : 0.25 }}>
                  ✨
                </span>
              ))}
              <span className="absolute inset-x-0 top-2 text-center text-[11px] tracking-[0.25em] text-emerald-100/85">
                rain · mist · giant leaves
              </span>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" className={btn}
                aria-label={`Follow the firefly light ${Math.min(3, lights + 1)} of 3`}
                onClick={() => lights >= 3 ? fail("the fireflies have shown you the gate.") : setSub({ lights: lights + 1 }, lights === 2 ? "the garden gate, through the leaves." : "a firefly approves of you.")}>
                Firefly {Math.min(3, lights + 1)} ✨
              </button>
              <button type="button" className={doorBtn} aria-label="Open the garden gate at the end of the terrarium"
                onClick={() => lights >= 3 ? nextRoom("through the rainforest, into the garden she knows.") : fail("the path is still hiding in the mist.")}>
                GARDEN GATE
              </button>
            </div>
          </div>
        );
      }
    }
  };

  return (
    <section aria-label={`Kafka house: ${roomDef.title}`}
      data-house-room={roomDef.id}
      className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col items-center justify-center gap-5 px-5 py-24 text-center">
      <p className="text-[11px] font-bold tracking-[0.35em] text-pink-200/70">
        THE TINY HOUSE · ROOM {state.room} OF 9 · BIGGER INSIDE
      </p>
      <h2 className="font-display text-3xl font-black text-pink-50">{roomDef.title}</h2>
      {scene()}
      <p role="status" className="min-h-6 max-w-md text-sm text-pink-100/90">
        {notice || hint}
      </p>
      <p className="text-[11px] tracking-[0.25em] text-pink-200/60">
        {hint}
      </p>
    </section>
  );
}
