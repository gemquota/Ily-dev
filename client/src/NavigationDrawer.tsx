import { useMemo, useState, type ReactNode } from "react";
import { DESTINATIONS, destinationTitle, type ProgressionRecord } from "./progression";
import {
  NavigationPanel, navigationStatusFor,
  type NavigationSelection,
} from "./NavigationPanel";
import { ConnectorPlayer } from "./ConnectorPlayer";

/* NAV drawer — now lives inside the Dev menu (Dev → Navigation),
   superseding the Dev drawer's own former Navigation version.
   There is no standalone NAV tab/drawer anymore: this component
   is the current nav drawer content (header, refresh, journey,
   furthest-reached, connector preview) rendered in the Dev
   bottom drawer, synced with the Dev sidebar tree via the
   controlled selection props. Planning/authoring/tracking
   (tree/graph/overview/generate/editor/planned) belongs to
   ILY Atlas and was removed from ILY — see NavigationPanel. */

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
  selection: NavigationSelection;
  setSelection: (selection: NavigationSelection) => void;
  onSelectionChange?: (selection: NavigationSelection) => void;
  onJump: (jump: string) => void;
  refresh: () => Promise<unknown> | void;
  setNotice: (text: string) => void;
  /** Host extras under the journey (Dev keeps its Scene tour here). */
  footer?: ReactNode;
}

export function NavigationDrawer(props: NavigationDrawerProps) {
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

  return (
    <section aria-label="Navigation drawer" data-tap-combo="exclude">
      <div className="mb-3 flex items-center gap-2 border-b border-pink-300/20 pb-2.5">
        <h3 className="font-display text-lg font-black tracking-wide text-[#ff8fbf]">
          Navigation
        </h3>
        <span className="text-[11px] font-semibold text-pink-200/70">
          places · scenes · jump
        </span>
        <button
          type="button"
          aria-label="Refresh navigation"
          onClick={() => void props.refresh()}
          className="ml-auto rounded-full border border-pink-300/40 px-3 py-1 text-xs font-black text-pink-100 active:scale-95"
        >
          ↻ Refresh
        </button>
      </div>
      <NavigationPanel
        records={props.progressionScenes}
        statusFor={(dest) => navigationStatusFor(dest, props)}
        furthestDestId={furthestDestId}
        selection={props.selection}
        setSelection={props.setSelection}
        onSelectionChange={props.onSelectionChange}
        onJump={props.onJump}
        onPreviewRecord={setPreviewRecord}
        footer={props.footer}
      />
      {previewRecord && (
        <div
          data-tap-combo="exclude"
          className="fixed z-[85]"
          style={{ left: "30vw", top: 0, width: "70vw", height: "70dvh" }}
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
                props.setSelection({ kind: "destination", destId: branch });
                if (dest?.scenes[0]) props.onJump(dest.scenes[0].jump);
              } else {
                props.setNotice(
                  `Connector Scene complete: ${previewRecord.title} → ${destinationTitle(previewRecord.toDestination)}`,
                );
              }
            }}
          />
        </div>
      )}
    </section>
  );
}
