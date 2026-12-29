import { useMemo, useState } from "react";
import { DESTINATIONS, destinationTitle, type ProgressionRecord, type ProgressionRoute } from "./progression";
import {
  NavigationPanel, navigationStatusFor,
  type NavigationMode, type NavigationSelection,
} from "./NavigationPanel";
import { ConnectorPlayer } from "./ConnectorPlayer";

/* NAV drawer — owner-only right-hand tab over the ILY app, alongside
   DEV/SYNC. This is the former MAP drawer rebuilt: instead of a
   read-only, star-map-styled copy of Dev → Progression, it hosts the
   full interactive NavigationPanel (journey/tree/graph/overview/
   generate + editor), the exact same surface the Dev console's
   Navigation section now shows. The release star map is deferred
   until after the astral plane / Kafka house; the in-game astral
   star map is gameplay and untouched. Opening refetches state so
   newly added scenes/routes repopulate without a reload. */

export interface NavigationDrawerProps {
  discovered: string[];
  beat: number;
  finale: boolean;
  introDone: boolean;
  locationLabel: string;
  approachStep: number;
  astralStep: number;
  checkpoint: boolean;
  houseRoom: number;
  houseCompleted: boolean;
  progressionScenes: ProgressionRecord[];
  progressionRoutes: ProgressionRoute[];
  onJump: (jump: string) => void;
  refresh: () => Promise<unknown> | void;
  setNotice: (text: string) => void;
}

export function NavigationDrawer(props: NavigationDrawerProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<NavigationMode>("journey");
  const [selection, setSelection] = useState<NavigationSelection>(null);
  const [previewRecord, setPreviewRecord] = useState<ProgressionRecord | null>(null);

  const furthestDestId = useMemo(() => {
    let furthest = "red-dot";
    if (props.checkpoint || props.astralStep > 0) furthest = "astral-plane";
    if (props.astralStep >= 160) furthest = "planet-house";
    if (props.beat >= 1) furthest = "heart-seed";
    if (props.houseRoom >= 1) furthest = "kafka-house";
    if (props.houseRoom >= 8) furthest = "lab";
    if (props.houseRoom >= 9) furthest = "terrarium";
    if (props.houseCompleted) furthest = "garden";
    const discovered = new Set(props.discovered);
    for (const dest of DESTINATIONS) {
      if (dest.loc && discovered.has(dest.loc)) furthest = dest.id;
    }
    if (props.finale) furthest = "endless-garden";
    return furthest;
  }, [props]);

  const toggle = () => {
    if (!open) void props.refresh();
    setOpen(!open);
  };

  /* Jumping from the drawer closes it so the scene is actually
     visible; previewing a connector keeps the drawer underneath. */
  const jump = (target: string) => {
    setOpen(false);
    props.onJump(target);
  };

  return (
    <>
      <button
        type="button"
        data-tap-combo="exclude"
        aria-label={open ? "Close navigation drawer" : "Open navigation drawer (owner only)"}
        aria-expanded={open}
        onClick={toggle}
        className="fixed right-0 z-[72] flex h-32 w-9 items-center justify-center rounded-l-2xl border-2 border-r-0 border-[#ff8fbf] bg-black/90 text-sm font-black tracking-[0.3em] text-[#ff8fbf] shadow-[0_0_18px_rgba(255,46,136,0.55)] transition-all duration-500 active:scale-95"
        style={{ writingMode: "vertical-rl", top: "50dvh", transform: "translateY(-50%)" }}
      >
        {open ? "‹ NAV" : "NAV ›"}
      </button>
      {open && (
        <aside
          aria-label="Navigation drawer"
          data-tap-combo="exclude"
          className="fixed inset-y-0 right-0 z-[73] flex w-[min(96vw,560px)] flex-col border-l-2 border-[#ff2e88]/70 bg-[#0d040c]/98 shadow-2xl"
        >
          <div className="flex items-center gap-2 border-b border-pink-300/20 px-3 py-2.5 pt-safe">
            <h2 className="font-display text-lg font-black tracking-wide text-[#ff8fbf]">
              Navigation
            </h2>
            <span className="text-[11px] font-semibold text-pink-200/70">
              places · scenes · routes
            </span>
            <button
              type="button"
              aria-label="Refresh navigation"
              onClick={() => void props.refresh()}
              className="ml-auto rounded-full border border-pink-300/40 px-3 py-1 text-xs font-black text-pink-100 active:scale-95"
            >
              ↻ Refresh
            </button>
            <button
              type="button"
              aria-label="Close navigation drawer"
              onClick={() => setOpen(false)}
              className="rounded-full border border-pink-300/40 px-3 py-1 text-xs font-black text-pink-100 active:scale-95"
            >
              ✕
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-safe pt-3">
            <NavigationPanel
              records={props.progressionScenes}
              routes={props.progressionRoutes}
              statusFor={(dest) => navigationStatusFor(dest, props)}
              furthestDestId={furthestDestId}
              mode={mode}
              setMode={setMode}
              selection={selection}
              setSelection={setSelection}
              onJump={jump}
              onPreviewRecord={setPreviewRecord}
              refresh={props.refresh}
              setNotice={props.setNotice}
            />
          </div>
        </aside>
      )}
      {previewRecord && (
        <div
          data-tap-combo="exclude"
          className="fixed inset-0 z-[84]"
          role="dialog"
          aria-label={`Preview: ${previewRecord.title}`}
        >
          <ConnectorPlayer
            scene={previewRecord}
            preview
            onClose={() => setPreviewRecord(null)}
            onComplete={(branch) => {
              setPreviewRecord(null);
              if (branch) {
                const dest = DESTINATIONS.find((d) => d.id === branch);
                props.setNotice(`Crossroad branch taken → ${destinationTitle(branch)}`);
                setSelection({ kind: "destination", destId: branch });
                if (dest?.scenes[0]) jump(dest.scenes[0].jump);
              } else {
                props.setNotice(
                  `Connector Scene complete: ${previewRecord.title} → ${destinationTitle(previewRecord.toDestination)}`,
                );
              }
            }}
          />
        </div>
      )}
    </>
  );
}
