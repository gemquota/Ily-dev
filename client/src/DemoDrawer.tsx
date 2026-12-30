import { useState } from "react";
import { PrismShard } from "./Upgrades";
import {
  UPGRADE_BRANCHES, type UpgradeBranchId,
} from "../../server/src/upgrades";

/**
 * DEMO tab (Dayne): a left-edge tab under DEV/SYNC that pops
 * out a subtab list of demos. First demo: Prism.
 *
 * Prism demo, local state only — nothing persisted, the real
 * upgrade state is never touched. It starts with just 1
 * visible upgrade (the Prism at the centre, no ring shown).
 * Collecting a shard unlocks one of the first ring of six
 * (Bounce first, then clockwise, matching skill order) and
 * shows a black circle after it in its branch — the next
 * node out, still dark. Collect again for the next of the
 * six; reset returns to the single visible upgrade.
 */
const DEMO_SUBTABS = [{ id: "prism", label: "Prism" }] as const;
type DemoSubtabId = (typeof DEMO_SUBTABS)[number]["id"];

/** Same spoke geometry as the real tree (Upgrades.tsx). */
const BRANCH_ANGLES: Record<UpgradeBranchId, number> = {
  bounce: 0, bar: 60, frozen: 120,
  charge: 180, shimmer: 240, ripple: 300,
};
const RING1_RADIUS = 15; // % of container from centre
const BLACK_RADIUS = 29; // next node out in the branch
const RAINBOW =
  "linear-gradient(135deg,#ff5f6d,#ffc371,#f9f871,#7bed9f,#70a1ff,#a55eea)";

function polar(branch: UpgradeBranchId, radius: number) {
  const rad = (BRANCH_ANGLES[branch] * Math.PI) / 180;
  return {
    left: `${50 + Math.sin(rad) * radius}%`,
    top: `${50 - Math.cos(rad) * radius}%`,
  };
}

function PrismDemo() {
  // How many of the first ring of six are unlocked (0..6).
  const [unlocked, setUnlocked] = useState(0);
  const last = unlocked > 0 ? UPGRADE_BRANCHES[unlocked - 1] : undefined;
  const done = unlocked >= UPGRADE_BRANCHES.length;

  return (
    <div className="flex flex-col items-center gap-4 px-5 pb-6">
      <p className="text-center text-sm font-medium text-pink-100/85">
        {unlocked === 0
          ? "Just 1 visible upgrade: the Prism. Collect a shard."
          : done
            ? "All six of the first ring unlocked — each branch shows its black circle next."
            : `${last?.title} I unlocked. The black circle after it is next in its branch.`}
      </p>

      {/* The tree: centre only at first; each collected shard
          lights one ring node and the black circle beyond it. */}
      <div
        role="img"
        aria-label={
          unlocked === 0
            ? "Prism demo tree: only the central Prism upgrade is visible"
            : `Prism demo tree: ${unlocked} of 6 first-ring upgrades unlocked, each with a black circle after it in its branch`
        }
        className="relative aspect-square w-full max-w-[320px]"
      >
        <svg aria-hidden="true" className="absolute inset-0 h-full w-full">
          {UPGRADE_BRANCHES.slice(0, unlocked).map((branch) => {
            const a = polar(branch.id, RING1_RADIUS);
            const b = polar(branch.id, BLACK_RADIUS);
            return (
              <g key={branch.id} stroke="rgba(255,214,232,0.35)" strokeWidth="1.5">
                <line x1="50%" y1="50%" x2={a.left} y2={a.top} />
                <line x1={a.left} y1={a.top} x2={b.left} y2={b.top} strokeDasharray="3 4" />
              </g>
            );
          })}
        </svg>

        {/* The 1 visible upgrade at the start. */}
        <div
          className="absolute flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white/80 text-2xl text-white shadow-[0_0_24px_rgba(255,46,136,0.55)]"
          style={{ left: "50%", top: "50%", background: RAINBOW }}
        >
          <span aria-hidden="true">◆</span>
        </div>

        {UPGRADE_BRANCHES.slice(0, unlocked).map((branch) => {
          const node = polar(branch.id, RING1_RADIUS);
          const black = polar(branch.id, BLACK_RADIUS);
          return (
            <div key={branch.id}>
              <div
                title={`${branch.title} I`}
                className="ily-rise absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-pink-300/80 bg-[#16060f] text-lg text-pink-50 shadow-[0_0_16px_rgba(255,46,136,0.45)]"
                style={node}
              >
                <span aria-hidden="true">{branch.glyph}</span>
              </div>
              {/* Black circle after it in its branch: the next
                  node out, still dark. */}
              <div
                title={`Next in the ${branch.title} branch`}
                data-demo-black-circle={branch.id}
                className="ily-rise absolute h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border border-pink-200/30 bg-black"
                style={black}
              />
            </div>
          );
        })}
      </div>

      {last && (
        <p role="status" className="text-center font-display text-base font-bold text-pink-50">
          {last.glyph} {last.title} I
          <span className="mt-0.5 block text-sm font-semibold text-pink-200/80">
            {unlocked} of 6 · black circle = next in branch
          </span>
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="button"
          data-tap-combo="exclude"
          disabled={done}
          aria-label={done ? "All six first-ring upgrades unlocked" : "Collect a prism shard"}
          onClick={() => setUnlocked((n) => Math.min(n + 1, UPGRADE_BRANCHES.length))}
          className="flex flex-col items-center gap-1 rounded-3xl border border-pink-300/50 bg-black/70 px-5 pb-3 pt-1 font-display text-sm font-bold text-pink-50 shadow-[0_0_18px_rgba(255,46,136,0.35)] backdrop-blur transition active:scale-95 disabled:opacity-50"
        >
          <span aria-hidden="true" className="block">
            <PrismShard />
          </span>
          {done ? "Ring complete" : "Collect shard"}
        </button>
        <button
          type="button"
          data-tap-combo="exclude"
          aria-label="Reset Prism demo"
          onClick={() => setUnlocked(0)}
          className="rounded-full bg-white/10 px-5 py-3 font-display text-sm font-bold text-pink-100 transition active:scale-95"
        >
          Reset demo
        </button>
      </div>
    </div>
  );
}

export function DemoDrawer() {
  const [listOpen, setListOpen] = useState(false);
  const [active, setActive] = useState<DemoSubtabId | null>(null);

  return (
    <>
      <button
        type="button"
        data-tap-combo="exclude"
        aria-label={listOpen ? "Close demo list" : "Open demo list"}
        aria-expanded={listOpen}
        aria-haspopup="menu"
        onClick={() => setListOpen(!listOpen)}
        className="fixed left-0 z-[72] flex h-28 w-9 items-center justify-center rounded-r-2xl border-2 border-l-0 border-violet-300 bg-black/90 text-sm font-black tracking-[0.3em] text-violet-200 shadow-[0_0_18px_rgba(167,139,250,0.5)] transition-all duration-500 active:scale-95"
        style={{
          writingMode: "vertical-rl",
          top: "calc(50dvh + 16.5rem)",
          transform: "translateY(-50%)",
        }}
      >
        {listOpen ? "DEMO ‹" : "DEMO ›"}
      </button>

      {/* Subtab list popping out beside the DEMO tab. */}
      {listOpen && (
        <div
          role="menu"
          aria-label="Demos"
          data-tap-combo="exclude"
          className="ily-rise fixed left-11 z-[74] flex flex-col gap-1 rounded-2xl border border-violet-300/50 bg-[#0d040c]/98 p-2 shadow-2xl"
          style={{ top: "calc(50dvh + 16.5rem)", transform: "translateY(-50%)" }}
        >
          {DEMO_SUBTABS.map((subtab) => (
            <button
              key={subtab.id}
              type="button"
              role="menuitem"
              aria-label={`Open ${subtab.label} demo`}
              onClick={() => { setActive(subtab.id); setListOpen(false); }}
              className="flex h-11 items-center gap-2 rounded-xl px-4 text-left font-display text-sm font-bold text-violet-50 transition hover:bg-white/10 active:scale-95"
            >
              <span aria-hidden="true" className="text-violet-300">◆</span>
              {subtab.label}
            </button>
          ))}
        </div>
      )}

      {active === "prism" && (
        <aside
          aria-label="Prism demo"
          data-tap-combo="exclude"
          className="fixed inset-y-0 left-0 z-[74] flex w-[min(94vw,430px)] flex-col overflow-y-auto border-r-2 border-violet-300/70 bg-[#0d040c]/98 shadow-2xl"
        >
          <div className="flex items-center justify-between px-5 py-4">
            <h2 className="font-display text-lg font-black tracking-wide text-violet-200">
              DEMO · Prism
            </h2>
            <button
              type="button"
              aria-label="Close Prism demo"
              onClick={() => setActive(null)}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-xl font-bold text-pink-50 transition active:scale-90"
            >
              ✕
            </button>
          </div>
          <PrismDemo />
        </aside>
      )}
    </>
  );
}
