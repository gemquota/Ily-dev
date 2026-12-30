import { useEffect, useState } from "react";
import {
  STORY_STAGES, buildStoryExport, resolveStoryCue, storyOverrideKey,
  type StoryOverride,
} from "../../server/src/story";
import { api } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();

/**
 * Sparse stage narration: one line fades in when its trigger
 * is entered, holds, and leaves — the opening's voice in
 * every stage. Pointer-events none, never blocks play.
 */
export function StoryNarration({
  cueId,
  instanceKey,
  overrides,
  dark = false,
}: {
  cueId: string | null;
  /** Changes when the trigger is re-entered, replaying the line. */
  instanceKey: string;
  overrides: readonly StoryOverride[];
  /** Dark text for the white Revelation beat. */
  dark?: boolean;
}) {
  const text = cueId ? resolveStoryCue(cueId, overrides) : null;
  const [visibleKey, setVisibleKey] = useState("");
  useEffect(() => {
    if (!text) return;
    setVisibleKey(instanceKey);
    const timer = window.setTimeout(() => setVisibleKey(""), 3700);
    return () => window.clearTimeout(timer);
  }, [instanceKey, text]);
  if (!text || visibleKey !== instanceKey) return null;
  return (
    <div
      aria-live="polite"
      data-story-cue={cueId ?? ""}
      className="pointer-events-none fixed inset-x-0 top-[16dvh] z-[65] flex justify-center px-8"
    >
      <p
        className={`ily-narration text-center font-display text-xl font-semibold tracking-[0.06em] sm:text-2xl ${
          dark ? "text-[#3b1454]" : "text-pink-50/95"
        }`}
        style={dark ? undefined : { textShadow: "0 0 18px rgba(255,46,136,0.65), 0 2px 10px rgba(0,0,0,0.8)" }}
      >
        {text}
      </p>
    </div>
  );
}

const btn = "rounded-full bg-white/[0.07] px-3 py-2 text-xs font-semibold text-pink-50 active:scale-95 transition disabled:opacity-40";
const btnPink = "rounded-full bg-[#ff2e88] px-3 py-2 text-xs font-bold text-white active:scale-95 transition disabled:opacity-40";
const inputCls = "w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-pink-50";

/**
 * Dev → Content → Story: manage every stage's narration.
 * Edits write dev_content overrides (`story:<cue-id>`) the
 * runtime and exportStory both resolve; clearing restores
 * the authored line. The Atlas Story tab consumes the same
 * export (download here, or the exportStory action).
 */
export function StoryManager({
  overrides,
  refresh,
  setNotice,
}: {
  overrides: readonly StoryOverride[];
  refresh: () => Promise<unknown> | void;
  setNotice: (text: string) => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const overrideMap = new Map(overrides.map((o) => [o.ckey, o]));
  const totalCues = STORY_STAGES.reduce((sum, s) => sum + s.cues.length, 0);

  const save = async (cueId: string, value: string, enabled: boolean, clear = false) => {
    setBusy(cueId);
    try {
      await api.devSetContent({
        ckey: storyOverrideKey(cueId), value, enabled, clear,
      });
      await refresh();
      setNotice(clear
        ? `Story cue ${cueId} restored to its authored line.`
        : `Story cue ${cueId} saved.`);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Story cue could not be saved.");
    } finally { setBusy(""); }
  };

  const downloadExport = () => {
    const doc = buildStoryExport(overrides);
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ily-story.json";
    a.click();
    URL.revokeObjectURL(url);
    setNotice("Story exported as ily-story.json (same document as the exportStory action).");
  };

  return (
    <section aria-label="Story narration manager" className="space-y-3">
      <div className="rounded-2xl bg-white/[0.05] p-3">
        <h3 className="font-bold text-pink-300">Story · narration in every stage</h3>
        <p className="mt-1 text-xs leading-relaxed text-pink-100/85">
          {STORY_STAGES.length} stages · {totalCues} cues. Edit a line or
          disable it; overrides live in dev_content as
          story:&lt;cue-id&gt; and resolve identically in the runtime,
          this export and the exportStory action the Atlas Story tab
          consumes. Opening Original lines honour overrides; reset
          sets keep their decay text (listed in the export).
        </p>
        <button type="button" className={`${btnPink} mt-2`} onClick={downloadExport}>
          Export story JSON
        </button>
      </div>
      {STORY_STAGES.map((stage) => (
        <details key={stage.id} className="rounded-2xl bg-white/[0.05] p-3">
          <summary className="cursor-pointer text-sm font-bold text-pink-100">
            {stage.title} · {stage.area} · {stage.cues.length} cues
          </summary>
          <div className="mt-2 space-y-2.5">
            {stage.cues.map((cue) => {
              const override = overrideMap.get(storyOverrideKey(cue.id));
              const resolved = resolveStoryCue(cue.id, overrides);
              const draft = drafts[cue.id] ?? override?.value ?? cue.text;
              return (
                <div key={cue.id} className="rounded-xl bg-black/30 p-2.5">
                  <p className="text-[11px] font-semibold text-pink-300/90">
                    {cue.sceneTitle} · {cue.trigger} · <span className="tabular-nums">{cue.id}</span>
                    {override ? " · overridden" : ""}
                    {resolved === null ? " · disabled" : ""}
                  </p>
                  <label className="mt-1 block text-xs font-semibold text-pink-100">
                    <span className="sr-only">Narration line {cue.id}</span>
                    <input
                      aria-label={`Narration line ${cue.id}`}
                      {...FIELDS.devSetContent.value}
                      value={draft}
                      onChange={(e) => setDrafts((prev) => ({ ...prev, [cue.id]: e.target.value }))}
                      className={inputCls}
                    />
                  </label>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button" className={btnPink} disabled={busy === cue.id}
                      aria-label={`Save narration line ${cue.id}`}
                      onClick={() => void save(cue.id, draft, override?.enabled ?? true)}
                    >Save line</button>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-pink-100">
                      <input
                        type="checkbox"
                        aria-label={`Narration line ${cue.id} enabled`}
                        checked={override?.enabled ?? true}
                        onChange={(e) => void save(cue.id, override?.value ?? "", e.target.checked)}
                      />
                      enabled
                    </label>
                    {override && (
                      <button
                        type="button" className={btn} disabled={busy === cue.id}
                        aria-label={`Restore authored narration line ${cue.id}`}
                        onClick={() => void save(cue.id, "", true, true)}
                      >Restore authored</button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </details>
      ))}
    </section>
  );
}
