import { useEffect, useMemo, useState } from "react";
import { api } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();
import {
  DESTINATION_BY_ID, DESTINATIONS, DIFFICULTIES, INTERACTIONS, MOTIONS, PALETTES,
  ROUTE_TYPES, STAGE_2_AUDIT, STAGE_3_AUDIT, STAGE_4_AUDIT, STAGE_5_AUDIT, STAGE_ORDER, TERMINOLOGY, TONES, destinationTitle, generateConnectorScenes,
  routesFor, type ProgDestination, type ProgScene, type ProgressionRecord, type StageAuditBeat,
} from "./progression";
import {
  OPENING_NARRATION_SETS, openingNarrationSetForDeaths,
  scaledOpeningNarrationThresholds,
} from "./openingNarration";
import { approachDecayRows, requiredForDeaths } from "./approachDecay";

const btn = "rounded-full bg-white/[0.07] px-3 py-2 text-xs font-semibold text-pink-50 active:scale-95 transition disabled:opacity-40";
const btnPink = "rounded-full bg-[#ff2e88] px-3 py-2 text-xs font-bold text-white active:scale-95 transition disabled:opacity-40";
const inputCls = "w-full rounded-xl border border-pink-300/25 bg-black/50 px-3 py-2 text-sm text-pink-50 outline-none focus:border-pink-400";
const labelCls = "block text-[11px] font-bold uppercase tracking-wide text-pink-300/90";

/**
 * Dev/Progression listing for the opening narration: Original plus
 * Resets 1–20 with exact lines, line counts and fresh-run thresholds.
 * Selecting a reset count previews that compressed approach from
 * progress 0; previewing a line lands 0.1 progress before its scaled
 * threshold so the next tap reveals it in context.
 */
export function OpeningNarrationList({ onJump }: { onJump: (jump: string) => void }) {
  const [selectedReset, setSelectedReset] = useState(0);
  const jumpFor = (resetCount: number, lineNumber?: number) =>
    `narration-${resetCount === 0 ? "original" : `reset-${resetCount}`}` +
    (lineNumber ? `-line-${lineNumber}` : "");
  const decayRows = approachDecayRows(
    (reset) => openingNarrationSetForDeaths(reset).lines.length,
  );
  const reset19 = decayRows[19];
  const reset20 = decayRows[20];
  return (
    <section aria-label="Opening narration sets" className="rounded-2xl bg-white/[0.05] p-3">
      <h4 className="text-xs font-black text-pink-300">
        Opening narration · Original + Resets 1–20
      </h4>
      <p className="mt-1 text-xs leading-relaxed text-pink-100/85">
        Message decay A: Original has 24 exact lines and each reset drops
        exactly one more line, from 23 at Reset 1 down to 4 at Reset 20,
        mapped semantically/proportionally with longer silence between
        them. Resets beyond 20 reuse the Reset 20 four-line set as a
        floor. Required approach progress follows triple 30: a 30% drop on Reset 1,
        with the drop-rate decay starting at 30% and itself dropping 30%
        per reset — drop rates 30%, 21%, 16.59%, 14.15%, … — unrounded
        carry, no progress floor, giving 196, 155, 129, 111, 97, 85, 76,
        68, 61, 54, 49, 44, 39, 35, 32, 29, 26, 23, 21, 19 progress at
        Resets 1–20 (plus the separate explosion tap each play).
        Cumulative columns count resets only, excluding the Original
        play. Select a reset count to preview its compressed approach,
        or preview any line from 0.1 progress before its threshold.
      </p>
      {reset19 && reset20 && (
        <p className="mt-2 rounded-xl bg-[#ff2e88]/15 px-3 py-2 text-xs font-semibold leading-relaxed text-pink-50">
          The beautiful 5.00: Reset 19 cumulative is{" "}
          {reset19.cumulativeClicks?.toLocaleString()} progress /{" "}
          {reset19.cumulativeMessages} messages ={" "}
          <span className="text-sm font-black text-white">5.00</span>{" "}
          progress/message, exactly. Reset 20 is{" "}
          {reset20.cumulativeClicks?.toLocaleString()} /{" "}
          {reset20.cumulativeMessages} ={" "}
          {reset20.cumulativeClicksPerMessage?.toFixed(4)}…, which only
          displays as 5.00 rounded to two decimals.
        </p>
      )}
      <table className="mt-2 w-full text-[11px] tabular-nums text-pink-100/90">
        <caption className="sr-only">
          Opening approach decay, triple 30 progress with message decay A:
          reset, approach progress, messages, progress per message this
          reset, cumulative reset progress, cumulative reset messages and
          cumulative average progress per message, for Original and
          Resets 1 to 20. Cumulative columns exclude the Original play.
        </caption>
        <thead>
          <tr className="text-left text-pink-300/90">
            <th scope="col" className="py-1 pr-1 font-bold">Reset</th>
            <th scope="col" className="py-1 pr-1 font-bold">Progress</th>
            <th scope="col" className="py-1 pr-1 font-bold">Msgs</th>
            <th scope="col" className="py-1 pr-1 font-bold" title="Progress per message this reset">Progress/msg</th>
            <th scope="col" className="py-1 pr-1 font-bold" title="Cumulative reset progress, excluding Original">Cum. progress</th>
            <th scope="col" className="py-1 pr-1 font-bold" title="Cumulative reset messages, excluding Original">Cum. msgs</th>
            <th scope="col" className="py-1 font-bold" title="Cumulative average progress per message, excluding Original">Cum. progress/msg</th>
          </tr>
        </thead>
        <tbody>
          {decayRows.map((row) => {
            const isFive = row.reset === 19 || row.reset === 20;
            return (
            <tr
              key={row.reset}
              className={`border-t border-pink-300/10 ${isFive ? "bg-[#ff2e88]/10 font-semibold text-pink-50" : ""}`}
            >
              <th scope="row" className="py-1 pr-1 text-left font-semibold">
                {row.reset === 0 ? "Original" : row.reset}
              </th>
              <td className="py-1 pr-1">{row.clicks}</td>
              <td className="py-1 pr-1">{row.messages}</td>
              <td className="py-1 pr-1">{row.clicksPerMessage.toFixed(2)}</td>
              <td className="py-1 pr-1">
                {row.cumulativeClicks === null ? "—" : row.cumulativeClicks.toLocaleString()}
              </td>
              <td className="py-1 pr-1">
                {row.cumulativeMessages === null ? "—" : row.cumulativeMessages}
              </td>
              <td
                className={`py-1 ${isFive ? "text-[13px] font-black text-white" : ""}`}
                title={
                  row.reset === 19
                    ? "1,330 / 266 = exactly 5.00"
                    : row.reset === 20
                      ? "1,349 / 270 = 4.996296…, displayed rounded as 5.00"
                      : undefined
                }
              >
                {row.cumulativeClicksPerMessage === null
                  ? "—"
                  : row.cumulativeClicksPerMessage.toFixed(2)}
                {row.reset === 19 ? " exact" : row.reset === 20 ? " rounded" : ""}
              </td>
            </tr>
            );
          })}
        </tbody>
      </table>
      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Select narration reset count">
        {OPENING_NARRATION_SETS.map((set) => (
          <button
            key={set.resetCount}
            type="button"
            aria-pressed={selectedReset === set.resetCount}
            aria-label={`Preview ${set.label} narration`}
            className={selectedReset === set.resetCount ? btnPink : btn}
            onClick={() => {
              setSelectedReset(set.resetCount);
              onJump(jumpFor(set.resetCount));
            }}
          >
            {set.label} · {set.lines.length}
          </button>
        ))}
      </div>
      <div className="mt-2 space-y-1.5">
        {OPENING_NARRATION_SETS.map((set) => {
          const required = requiredForDeaths(set.resetCount);
          const scaled = scaledOpeningNarrationThresholds(required, set);
          return (
          <details
            key={set.resetCount}
            open={selectedReset === set.resetCount}
            onToggle={(e) => {
              if (e.currentTarget.open) setSelectedReset(set.resetCount);
            }}
            className="rounded-xl bg-black/30 px-2.5 py-2"
          >
            <summary className="cursor-pointer text-xs font-bold text-pink-100">
              {set.label} · {set.lines.length} lines · {required} progress
              {set.resetCount === 20 ? " · floor for Resets 21+" : ""}
            </summary>
            {set.resetCount === 20 && (
              <p className="mt-1.5 text-xs leading-relaxed text-pink-100/85">
                Floor set: resets beyond 20 keep reusing these four lines
                (required progress keeps following triple 30), so narration never
                reaches zero.
              </p>
            )}
            <button
              type="button"
              className={`${btn} mt-2`}
              aria-label={`Preview ${set.label} narration from the start`}
              onClick={() => {
                setSelectedReset(set.resetCount);
                onJump(jumpFor(set.resetCount));
              }}
            >
              Preview {set.label} from progress 0
            </button>
            <ol className="mt-2 space-y-1 text-xs text-pink-100/90">
              {set.lines.map((line, index) => (
                <li key={`${set.resetCount}-${index}`} className="flex items-center gap-2">
                  <span
                    className="w-20 shrink-0 tabular-nums text-pink-300/80"
                    title={`fresh-run threshold ${set.freshThresholds[index]} of 280`}
                  >
                    progress {scaled[index]}
                  </span>
                  <span className="min-w-0 flex-1">{line}</span>
                  <button
                    type="button"
                    className="shrink-0 rounded-full bg-white/[0.07] px-2.5 py-1.5 text-[11px] font-semibold text-pink-50 transition active:scale-95"
                    aria-label={`Preview ${set.label} line ${index + 1}: ${line}`}
                    onClick={() => {
                      setSelectedReset(set.resetCount);
                      onJump(jumpFor(set.resetCount, index + 1));
                    }}
                  >
                    Preview
                  </button>
                </li>
              ))}
            </ol>
          </details>
          );
        })}
      </div>
    </section>
  );
}

/**
 * Owner audit readout for Stage 2. The authored Destination/Scene/
 * Beat structure is cross-checked against the implemented Intro
 * timers; saved Progression records are counted live so draft,
 * requested, ready and accepted metadata cannot be mistaken for
 * extra playable Stage 2 content.
 */
export function Stage2Audit({ records }: { records: ProgressionRecord[] }) {
  const stageDestinations = DESTINATIONS.filter((d) => d.stage === STAGE_2_AUDIT.stageName);
  const authoredScenes = stageDestinations.flatMap((d) => d.scenes);
  const authoredBeats = authoredScenes.flatMap((s) => s.beats);
  const relatedRecords = records.filter((r) =>
    ["scene:explosion", "scene:white", "scene:really"].includes(r.ckey) ||
    r.fromDestination === "rainbow-bloom" ||
    r.toDestination === "rainbow-bloom" ||
    r.branches.includes("rainbow-bloom"));
  const statusCounts = ["requested", "draft", "ready", "accepted"].map((status) =>
    `${status} ${relatedRecords.filter((r) => r.status === status).length}`).join(" · ");
  return (
    <section aria-label="Stage 2 audit" className="rounded-2xl bg-white/[0.05] p-3">
      <h4 className="text-xs font-black text-pink-300">
        Stage 2 audit · {STAGE_2_AUDIT.stageName} · {STAGE_2_AUDIT.destination}
      </h4>
      <p className="mt-1 text-xs leading-relaxed text-pink-100/85">
        Stage order: {STAGE_ORDER.map((stage, i) => `${i + 1}. ${stage}`).join(" · ")}.
        Stage 2 is therefore <span className="font-bold text-pink-50">Revelation</span> in{" "}
        {STAGE_2_AUDIT.area}: {stageDestinations.length} Destination,{" "}
        {authoredScenes.length} Scenes, {authoredBeats.length} Beats.
      </p>
      <dl className="mt-2 grid gap-1.5 text-xs leading-relaxed text-pink-100/85 sm:grid-cols-2">
        <div className="rounded-xl bg-black/30 p-2.5">
          <dt className="font-black text-pink-300">Entry gate</dt>
          <dd>{STAGE_2_AUDIT.entryGate}</dd>
        </div>
        <div className="rounded-xl bg-black/30 p-2.5">
          <dt className="font-black text-pink-300">Completion gate / next Stage</dt>
          <dd>{STAGE_2_AUDIT.completionGate}</dd>
        </div>
        <div className="rounded-xl bg-black/30 p-2.5">
          <dt className="font-black text-pink-300">Minimum taps/actions</dt>
          <dd>
            {STAGE_2_AUDIT.minimumActionsInsideStage} inside Stage 2;{" "}
            {STAGE_2_AUDIT.minimumActionsIncludingEntryTap} including the separate
            Stage 1 Top-down ILY entry tap. Duration {STAGE_2_AUDIT.normalDurationSeconds.toFixed(2)}s
            normal, {STAGE_2_AUDIT.reducedMotionDurationSeconds.toFixed(2)}s reduced motion.
          </dd>
        </div>
        <div className="rounded-xl bg-black/30 p-2.5">
          <dt className="font-black text-pink-300">Failure / retry</dt>
          <dd>{STAGE_2_AUDIT.failureRetry}</dd>
        </div>
      </dl>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left text-[11px] leading-relaxed text-pink-100/90">
          <caption className="sr-only">
            Stage 2 Revelation scenes and beats in completion order, with minimum
            actions, variable actions, timing and implemented phase.
          </caption>
          <thead>
            <tr className="text-pink-300/90">
              <th scope="col" className="py-1 pr-2 font-bold">#</th>
              <th scope="col" className="py-1 pr-2 font-bold">Scene</th>
              <th scope="col" className="py-1 pr-2 font-bold">Beat</th>
              <th scope="col" className="py-1 pr-2 font-bold">Min actions</th>
              <th scope="col" className="py-1 pr-2 font-bold">Variable / expected</th>
              <th scope="col" className="py-1 pr-2 font-bold">Timing</th>
              <th scope="col" className="py-1 font-bold">Implemented</th>
            </tr>
          </thead>
          <tbody>
            {STAGE_2_AUDIT.beats.map((row, i) => (
              <tr key={`${row.scene}-${row.beat}`} className="border-t border-pink-300/10 align-top">
                <td className="py-1.5 pr-2 tabular-nums">{i + 1}</td>
                <td className="py-1.5 pr-2 font-semibold text-pink-50">{row.scene}</td>
                <td className="py-1.5 pr-2">{row.beat}</td>
                <td className="py-1.5 pr-2 tabular-nums">{row.minimumActions}</td>
                <td className="py-1.5 pr-2">{row.variableActions}</td>
                <td className="py-1.5 pr-2">{row.timing}</td>
                <td className="py-1.5">{row.implemented}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-pink-100/85">
        Authored vs implemented: {STAGE_2_AUDIT.authoredVsImplemented}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-pink-100/85">
        Live saved records touching Rainbow Bloom: {relatedRecords.length} ({statusCounts}).
        {relatedRecords.length > 0
          ? ` ${relatedRecords.map((r) => `${r.title} [${r.kind}/${r.status}]`).join(" · ")}. None changes Riss's Stage 2 path.`
          : " No draft/requested/ready/accepted record currently affects Riss's Stage 2 path."}
      </p>
    </section>
  );
}

/**
 * Owner audit readout for Stage 3 (Surgery), the next zone after
 * Revelation. Authored Destination/Scene/Beat structure cross-checked
 * against the implemented Intro surgery state machine, with exact
 * minimum tap/action accounting, failure/death/hint rules, and live
 * saved-record counts so draft/requested metadata cannot be mistaken
 * for playable surgery content.
 */
export function Stage3Audit({ records }: { records: ProgressionRecord[] }) {
  const stageDestinations = DESTINATIONS.filter((d) => d.stage === STAGE_3_AUDIT.stageName);
  const authoredScenes = stageDestinations.flatMap((d) => d.scenes);
  const authoredBeats = authoredScenes.flatMap((s) => s.beats);
  const relatedRecords = records.filter((r) =>
    r.ckey.startsWith("scene:surgery") ||
    r.fromDestination === "operating-theatre" ||
    r.toDestination === "operating-theatre" ||
    r.branches.includes("operating-theatre"));
  const statusCounts = ["requested", "draft", "ready", "accepted"].map((status) =>
    `${status} ${relatedRecords.filter((r) => r.status === status).length}`).join(" · ");
  return (
    <section aria-label="Stage 3 audit" className="rounded-2xl bg-white/[0.05] p-3">
      <h4 className="text-xs font-black text-pink-300">
        Stage 3 audit · {STAGE_3_AUDIT.stageName} · {STAGE_3_AUDIT.destination}
      </h4>
      <p className="mt-1 text-xs leading-relaxed text-pink-100/85">
        The next zone after Revelation. Stage 3 is{" "}
        <span className="font-bold text-pink-50">Surgery</span> in{" "}
        {STAGE_3_AUDIT.area}: {stageDestinations.length} Destination,{" "}
        {authoredScenes.length} Scenes, {authoredBeats.length} Beats, played in exact tool order.
      </p>
      <dl className="mt-2 grid gap-1.5 text-xs leading-relaxed text-pink-100/85 sm:grid-cols-2">
        <div className="rounded-xl bg-black/30 p-2.5">
          <dt className="font-black text-pink-300">Entry gate</dt>
          <dd>{STAGE_3_AUDIT.entryGate}</dd>
        </div>
        <div className="rounded-xl bg-black/30 p-2.5">
          <dt className="font-black text-pink-300">Completion gate / next Stage</dt>
          <dd>{STAGE_3_AUDIT.completionGate}</dd>
        </div>
        <div className="rounded-xl bg-black/30 p-2.5">
          <dt className="font-black text-pink-300">Minimum taps/actions</dt>
          <dd>
            {STAGE_3_AUDIT.minimumActions} successful actions: {STAGE_3_AUDIT.minimumTaps} taps +{" "}
            {STAGE_3_AUDIT.minimumTraceDrags} trace drag + {STAGE_3_AUDIT.minimumLongPresses} long-press,
            including exactly {STAGE_3_AUDIT.forcepsPositioningHeartTaps} forceps-positioning heart taps.
            Keyboard-only minimum {STAGE_3_AUDIT.keyboardMinimumActions} activations (trace takes 4).
          </dd>
        </div>
        <div className="rounded-xl bg-black/30 p-2.5">
          <dt className="font-black text-pink-300">Failure / rapid heartbeat / death</dt>
          <dd>{STAGE_3_AUDIT.failureRetry}</dd>
        </div>
        <div className="rounded-xl bg-black/30 p-2.5 sm:col-span-2">
          <dt className="font-black text-pink-300">Blood hints</dt>
          <dd>{STAGE_3_AUDIT.bloodHints}</dd>
        </div>
        <div className="rounded-xl bg-black/30 p-2.5">
          <dt className="font-black text-pink-300">Persistence / resume</dt>
          <dd>{STAGE_3_AUDIT.persistence}</dd>
        </div>
        <div className="rounded-xl bg-black/30 p-2.5">
          <dt className="font-black text-pink-300">Saved records</dt>
          <dd>{STAGE_3_AUDIT.recordsNote}</dd>
        </div>
      </dl>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left text-[11px] leading-relaxed text-pink-100/90">
          <caption className="sr-only">
            Stage 3 Surgery scenes and beats in completion order, with action type,
            minimum actions, variable actions, gates and implemented stage.
          </caption>
          <thead>
            <tr className="text-pink-300/90">
              <th scope="col" className="py-1 pr-2 font-bold">#</th>
              <th scope="col" className="py-1 pr-2 font-bold">Scene</th>
              <th scope="col" className="py-1 pr-2 font-bold">Beat</th>
              <th scope="col" className="py-1 pr-2 font-bold">Action</th>
              <th scope="col" className="py-1 pr-2 font-bold">Min</th>
              <th scope="col" className="py-1 pr-2 font-bold">Variable / failures</th>
              <th scope="col" className="py-1 pr-2 font-bold">Gate</th>
              <th scope="col" className="py-1 font-bold">Implemented</th>
            </tr>
          </thead>
          <tbody>
            {STAGE_3_AUDIT.beats.map((row, i) => (
              <tr key={`${row.scene}-${row.beat}`} className="border-t border-pink-300/10 align-top">
                <td className="py-1.5 pr-2 tabular-nums">{i + 1}</td>
                <td className="py-1.5 pr-2 font-semibold text-pink-50">{row.scene}</td>
                <td className="py-1.5 pr-2">{row.beat}</td>
                <td className="py-1.5 pr-2">{row.actionType}</td>
                <td className="py-1.5 pr-2 tabular-nums">{row.minimumActions}</td>
                <td className="py-1.5 pr-2">{row.variableActions}</td>
                <td className="py-1.5 pr-2">{row.gate}</td>
                <td className="py-1.5">{row.implemented}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-pink-100/85">
        Authored vs implemented: {STAGE_3_AUDIT.authoredVsImplemented}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-pink-100/85">
        Live saved records touching The Operating Theatre: {relatedRecords.length} ({statusCounts}).
        {relatedRecords.length > 0
          ? ` ${relatedRecords.map((r) => `${r.title} [${r.kind}/${r.status}]`).join(" · ")}. None changes Riss's Stage 3 path.`
          : " No draft/requested/ready/accepted record currently affects Riss's Stage 3 path."}
      </p>
    </section>
  );
}

type StageAuditData = {
  stageNumber: number; stageName: string; area: string;
  destinations: readonly string[]; destinationIds: readonly string[];
  sceneIds: readonly string[]; entryGate: string; completionGate: string;
  nextStage: string; minimumActions: number; minimumTaps: number;
  failureRetry: string; persistence: string; recordsNote: string;
  authoredVsImplemented: string; beats: readonly StageAuditBeat[];
};

/**
 * Owner audit readout for Stages 4 and 5. Authored Destination/
 * Scene/Beat structure is counted live from DESTINATIONS and totals
 * are summed from the Beat rows, so the readout cannot drift from
 * the metadata; saved records touching the Stage are counted live
 * by status so draft/requested metadata is never mistaken for
 * playable content on Riss's path.
 */
export function StageAudit({ audit, records }: { audit: StageAuditData; records: ProgressionRecord[] }) {
  const stageDestinations = DESTINATIONS.filter((d) => d.stage === audit.stageName);
  const authoredScenes = stageDestinations.flatMap((d) => d.scenes);
  const authoredBeats = authoredScenes.flatMap((s) => s.beats);
  // Branch rows are alternatives (the fork): count shared + ONE branch.
  const branchSum = (branch: string, key: "minimumActions" | "minimumTaps") =>
    audit.beats.filter((b) => b.branch === branch).reduce((n, b) => n + b[key], 0);
  const computedFor = (key: "minimumActions" | "minimumTaps") =>
    audit.beats.filter((b) => !b.branch).reduce((n, b) => n + b[key], 0) +
    Math.max(branchSum("rose", key), branchSum("pearl", key));
  const computedActions = computedFor("minimumActions");
  const computedTaps = computedFor("minimumTaps");
  const relatedRecords = records.filter((r) =>
    audit.sceneIds.some((id) => r.ckey === `scene:${id}`) ||
    audit.destinationIds.includes(r.fromDestination) ||
    audit.destinationIds.includes(r.toDestination) ||
    r.branches.some((b) => audit.destinationIds.includes(b)));
  const statusCounts = ["requested", "draft", "ready", "accepted"].map((status) =>
    `${status} ${relatedRecords.filter((r) => r.status === status).length}`).join(" · ");
  return (
    <section aria-label={`Stage ${audit.stageNumber} audit`} className="rounded-2xl bg-white/[0.05] p-3">
      <h4 className="text-xs font-black text-pink-300">
        Stage {audit.stageNumber} audit · {audit.stageName} · {audit.destinations.join(" + ")}
      </h4>
      <p className="mt-1 text-xs leading-relaxed text-pink-100/85">
        Stage {audit.stageNumber} is{" "}
        <span className="font-bold text-pink-50">{audit.stageName}</span> in{" "}
        {audit.area}: {stageDestinations.length} Destination{stageDestinations.length === 1 ? "" : "s"},{" "}
        {authoredScenes.length} Scenes, {authoredBeats.length} Beats.
      </p>
      <dl className="mt-2 grid gap-1.5 text-xs leading-relaxed text-pink-100/85 sm:grid-cols-2">
        <div className="rounded-xl bg-black/30 p-2.5">
          <dt className="font-black text-pink-300">Entry gate</dt>
          <dd>{audit.entryGate}</dd>
        </div>
        <div className="rounded-xl bg-black/30 p-2.5">
          <dt className="font-black text-pink-300">Completion gate / next Stage</dt>
          <dd>{audit.completionGate} Next: {audit.nextStage}.</dd>
        </div>
        <div className="rounded-xl bg-black/30 p-2.5">
          <dt className="font-black text-pink-300">Minimum taps/actions (computed from Beats)</dt>
          <dd>
            {computedActions} successful actions, {computedTaps} of them taps
            {audit.beats.some((b) => b.branch) ? " (shared rows + one fork branch; branch rows are alternatives)" : ""}
            {computedActions === audit.minimumActions && computedTaps === audit.minimumTaps
              ? " — matches the declared audit totals."
              : ` — MISMATCH vs declared ${audit.minimumActions} actions / ${audit.minimumTaps} taps.`}
          </dd>
        </div>
        <div className="rounded-xl bg-black/30 p-2.5">
          <dt className="font-black text-pink-300">Failure / retry</dt>
          <dd>{audit.failureRetry}</dd>
        </div>
        <div className="rounded-xl bg-black/30 p-2.5">
          <dt className="font-black text-pink-300">Persistence / resume</dt>
          <dd>{audit.persistence}</dd>
        </div>
        <div className="rounded-xl bg-black/30 p-2.5">
          <dt className="font-black text-pink-300">Saved records</dt>
          <dd>{audit.recordsNote}</dd>
        </div>
      </dl>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left text-[11px] leading-relaxed text-pink-100/90">
          <caption className="sr-only">
            Stage {audit.stageNumber} {audit.stageName} destinations, scenes and beats in
            completion order, with action type, minimum actions and taps, variable
            actions, gates and implemented path.
          </caption>
          <thead>
            <tr className="text-pink-300/90">
              <th scope="col" className="py-1 pr-2 font-bold">#</th>
              <th scope="col" className="py-1 pr-2 font-bold">Destination · Scene</th>
              <th scope="col" className="py-1 pr-2 font-bold">Beat</th>
              <th scope="col" className="py-1 pr-2 font-bold">Action</th>
              <th scope="col" className="py-1 pr-2 font-bold">Min</th>
              <th scope="col" className="py-1 pr-2 font-bold">Variable / failures</th>
              <th scope="col" className="py-1 pr-2 font-bold">Gate</th>
              <th scope="col" className="py-1 font-bold">Implemented</th>
            </tr>
          </thead>
          <tbody>
            {audit.beats.map((row, i) => (
              <tr key={`${row.destination}-${row.scene}-${row.beat}`} className="border-t border-pink-300/10 align-top">
                <td className="py-1.5 pr-2 tabular-nums">{i + 1}</td>
                <td className="py-1.5 pr-2 font-semibold text-pink-50">{row.destination} · {row.scene}</td>
                <td className="py-1.5 pr-2">{row.beat}</td>
                <td className="py-1.5 pr-2">{row.actionType}</td>
                <td className="py-1.5 pr-2 tabular-nums">{row.minimumActions}</td>
                <td className="py-1.5 pr-2">{row.variableActions}</td>
                <td className="py-1.5 pr-2">{row.gate}</td>
                <td className="py-1.5">{row.implemented}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-pink-100/85">
        Authored vs implemented: {audit.authoredVsImplemented}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-pink-100/85">
        Live saved records touching {audit.destinations.join(" / ")}: {relatedRecords.length} ({statusCounts}).
        {relatedRecords.length > 0
          ? ` ${relatedRecords.map((r) => `${r.title} [${r.kind}/${r.status}]`).join(" · ")}. None changes Riss's Stage ${audit.stageNumber} path.`
          : ` No draft/requested/ready/accepted record currently affects Riss's Stage ${audit.stageNumber} path.`}
      </p>
    </section>
  );
}

export function Stage4Audit({ records }: { records: ProgressionRecord[] }) {
  return <StageAudit audit={STAGE_4_AUDIT} records={records} />;
}

export function Stage5Audit({ records }: { records: ProgressionRecord[] }) {
  return <StageAudit audit={STAGE_5_AUDIT} records={records} />;
}

export interface ProgressionPanelProps {
  mode: "overview" | "destination" | "scene" | "record" | "generate" | "terminology";
  destination?: ProgDestination;
  scene?: ProgScene;
  record?: ProgressionRecord;
  records: ProgressionRecord[];
  statusFor: (dest: ProgDestination) => string;
  onJump: (jump: string) => void;
  onPreviewRecord: (record: ProgressionRecord) => void;
  onSelectDestination: (destId: string) => void;
  onSelectScene: (destId: string, sceneId: string) => void;
  onSelectRecord: (ckey: string) => void;
  refresh: () => Promise<unknown> | void;
  setNotice: (text: string) => void;
}

type Draft = {
  ckey: string; kind: "scene" | "connector" | "crossroad" | "puzzle"; title: string;
  purpose: string; openingText: string; beatsText: string; interaction: string;
  difficulty: string; tone: string; palette: string; motion: string; reward: string;
  nextDestination: string; fromDestination: string; toDestination: string;
  routeType: string; status: "requested" | "draft" | "ready" | "accepted"; recipe: string;
  branches: string[]; sortOrder: number;
};

function draftFromScene(dest: ProgDestination, scene: ProgScene, record?: ProgressionRecord): Draft {
  if (record) return draftFromRecord(record);
  return {
    ckey: `scene:${scene.id}`, kind: "scene", title: scene.title,
    purpose: scene.purpose, openingText: scene.openingText,
    beatsText: scene.beats.join("\n"), interaction: scene.interaction,
    difficulty: scene.difficulty, tone: scene.tone, palette: scene.palette,
    motion: scene.motion, reward: scene.reward,
    nextDestination: dest.id, fromDestination: dest.id, toDestination: dest.id,
    routeType: "threshold", status: "draft",
    recipe: JSON.stringify({ version: 1, seed: 11, nodes: 5, decoys: 8, hue: 335, stars: true }),
    branches: [], sortOrder: 0,
  };
}
function draftFromRecord(r: ProgressionRecord): Draft {
  return {
    ckey: r.ckey,
    kind: r.kind === "crossroad" ? "crossroad" : r.kind === "scene" ? "scene"
      : r.kind === "puzzle" ? "puzzle" : "connector",
    title: r.title, purpose: r.purpose, openingText: r.openingText,
    beatsText: r.beats.join("\n"), interaction: r.interaction,
    difficulty: r.difficulty, tone: r.tone, palette: r.palette, motion: r.motion,
    reward: r.reward, nextDestination: r.nextDestination,
    fromDestination: r.fromDestination, toDestination: r.toDestination,
    routeType: r.routeType,
    status: r.status === "accepted" ? "accepted" : r.status === "ready" ? "ready"
      : r.status === "requested" ? "requested" : "draft",
    recipe: r.recipe, branches: r.branches, sortOrder: r.sortOrder,
  };
}

export function ProgressionPanel(props: ProgressionPanelProps) {
  const { mode, destination, scene, record, records } = props;
  const selectionKey = mode === "record" ? `record:${record?.ckey ?? ""}`
    : mode === "scene" ? `scene:${destination?.id ?? ""}:${scene?.id ?? ""}`
    : mode;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Generator state; A/B also settable by multi-select in the tree.
  const [genA, setGenA] = useState("garden");
  const [genB, setGenB] = useState("reef");
  const [genC, setGenC] = useState("house");
  const [genCount, setGenCount] = useState(2);
  const [genRoute, setGenRoute] = useState<string>("constellation path");
  const [genTone, setGenTone] = useState("sweet");
  const [genDifficulty, setGenDifficulty] = useState("gentle");
  const [genPalette, setGenPalette] = useState("pink-night");
  const [genMotion, setGenMotion] = useState("drift");

  useEffect(() => {
    setError("");
    setConfirmDelete(false);
    if (mode === "record" && record) setDraft(draftFromRecord(record));
    else if (mode === "scene" && destination && scene) {
      setDraft(draftFromScene(destination, scene,
        records.find((r) => r.ckey === `scene:${scene.id}`)));
    } else setDraft(null);
    if (mode === "destination" && destination) setGenA(destination.id);
    // Reset only when the selection itself changes, never on refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionKey]);

  const generated = useMemo(
    () => records.filter((r) => r.kind === "connector" || r.kind === "crossroad" || r.kind === "puzzle"),
    [records],
  );

  const save = async (status: Draft["status"], override?: Draft) => {
    const d = override ?? draft;
    if (!d) return null;
    if (!d.title.trim()) { setError("Give the Scene a title before saving."); return null; }
    setBusy(true); setError("");
    try {
      const payload = {
        ckey: d.ckey, kind: d.kind, title: d.title.trim(), purpose: d.purpose,
        openingText: d.openingText,
        beats: d.beatsText.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 12),
        interaction: d.interaction, difficulty: d.difficulty, tone: d.tone,
        palette: d.palette, motion: d.motion, reward: d.reward,
        nextDestination: d.nextDestination, fromDestination: d.fromDestination,
        toDestination: d.toDestination, routeType: d.routeType, status,
        recipe: d.recipe, branches: d.branches, sortOrder: d.sortOrder,
      };
      await api.devSaveProgressionScene(payload);
      await props.refresh();
      const saved: ProgressionRecord = {
        ...payload, beats: payload.beats, updatedAt: new Date().toISOString(),
      };
      setDraft({ ...d, status });
      props.setNotice(`Navigation ${d.kind} saved (${status}): ${d.title}`);
      return saved;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
      return null;
    } finally { setBusy(false); }
  };

  const generate = async () => {
    if (genA === genB) { setError("Pick two different Destinations (A and B) to generate Scenes between."); return; }
    setBusy(true); setError("");
    try {
      const sortBase = generated.reduce((m, r) => Math.max(m, r.sortOrder), 0) + 10;
      const drafts = generateConnectorScenes({
        from: genA, to: genB, count: genCount, routeType: genRoute,
        tone: genTone, difficulty: genDifficulty, palette: genPalette,
        motion: genMotion, branchC: genC, sortBase, stamp: Date.now(),
      });
      for (const d of drafts) await api.devSaveProgressionScene(d);
      await props.refresh();
      const first = drafts[0]!;
      props.setNotice(`Generated ${drafts.length} draft ${genRoute === "crossroad" ? "Crossroad" : "Connector Scene"}${drafts.length > 1 ? "s" : ""}: ${destinationTitle(genA)} → ${destinationTitle(genB)}`);
      props.onSelectRecord(first.ckey);
      props.onPreviewRecord({ ...first, updatedAt: new Date().toISOString() });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Generation failed.");
    } finally { setBusy(false); }
  };

  const destOptions = DESTINATIONS.map((d) => (
    <option key={d.id} value={d.id}>{d.title} — {d.area} · {d.stage}{d.planned ? " (planned)" : ""}</option>
  ));

  const generatorForm = (
    <div className="space-y-3" aria-label="Generate scenes between destinations">
      <p className="text-xs text-pink-200/80">
        Select two Destinations and generate draft Connector Scenes (or a Crossroad)
        on the Route between them. Drafts insert into the Navigation graph in route
        order; preview them as playable procedural screens, refine, then mark ready
        or accept — accepted Scenes are travelled by Riss between those Destinations.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className={labelCls}>Destination A (from)
          <select aria-label="Destination A" className={inputCls} value={genA}
            onChange={(e) => setGenA(e.target.value)}>{destOptions}</select>
        </label>
        <label className={labelCls}>Destination B (to)
          <select aria-label="Destination B" className={inputCls} value={genB}
            onChange={(e) => setGenB(e.target.value)}>{destOptions}</select>
        </label>
        <label className={labelCls}>Scene count
          <select aria-label="Connector scene count" className={inputCls} value={genCount}
            onChange={(e) => setGenCount(Number(e.target.value))}>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className={labelCls}>Route type
          <select aria-label="Route type" className={inputCls} value={genRoute}
            onChange={(e) => setGenRoute(e.target.value)}>
            {ROUTE_TYPES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>
        <label className={labelCls}>Tone
          <select aria-label="Generated scene tone" className={inputCls} value={genTone}
            onChange={(e) => setGenTone(e.target.value)}>
            {TONES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <label className={labelCls}>Difficulty
          <select aria-label="Generated scene difficulty" className={inputCls} value={genDifficulty}
            onChange={(e) => setGenDifficulty(e.target.value)}>
            {DIFFICULTIES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <label className={labelCls}>Palette
          <select aria-label="Generated scene palette" className={inputCls} value={genPalette}
            onChange={(e) => setGenPalette(e.target.value)}>
            {PALETTES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <label className={labelCls}>Motion
          <select aria-label="Generated scene motion" className={inputCls} value={genMotion}
            onChange={(e) => setGenMotion(e.target.value)}>
            {MOTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        {genRoute === "crossroad" && (
          <label className={labelCls}>Crossroad third branch Destination
            <select aria-label="Crossroad third branch destination" className={inputCls} value={genC}
              onChange={(e) => setGenC(e.target.value)}>{destOptions}</select>
          </label>
        )}
      </div>
      {error && <p role="alert" className="text-xs font-bold text-red-300">{error}</p>}
      <button type="button" className={btnPink} disabled={busy} onClick={() => void generate()}>
        {busy ? "Generating…" : `Generate ${genCount} ${genRoute === "crossroad" ? "Crossroad" : "Connector Scene"}${genCount > 1 ? "s" : ""} between A and B`}
      </button>
    </div>
  );

  if (mode === "terminology" || mode === "overview") {
    return (
      <div className="space-y-3">
        <p className="text-xs text-pink-200/80">
          Hierarchy: <span className="font-bold text-pink-100">Area → Stage → Destination → Scene → Beat</span>,
          with Routes, Connector Scenes and Crossroads between Destinations.
          Journey lists every Destination in order and Tree groups them by
          Area → Stage, plus Connector Scenes and Crossroads in route order.
          Tap a Destination to inspect it;
          use its A/B buttons (or the pickers below) to generate Scenes between two
          Destinations; select any Scene to refine it.
        </p>
        <dl className="grid gap-1.5 sm:grid-cols-2">
          {TERMINOLOGY.map(([term, def]) => (
            <div key={term} className="rounded-xl bg-white/[0.05] p-2.5 text-xs">
              <dt className="font-black text-pink-300">{term}</dt>
              <dd className="text-pink-100/85">{def}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-pink-200/80">
          {DESTINATIONS.length} Destinations · {DESTINATIONS.reduce((n, d) => n + d.scenes.length, 0)} built-in Scenes ·{" "}
          {generated.length} generated Connector Scenes/Crossroads
          ({generated.filter((r) => r.status === "accepted").length} accepted,{" "}
          {generated.filter((r) => r.status === "ready").length} ready,{" "}
          {generated.filter((r) => r.status === "draft").length} draft).
        </p>
        <Stage2Audit records={records} />
        <Stage3Audit records={records} />
        <Stage4Audit records={records} />
        <Stage5Audit records={records} />
        <OpeningNarrationList onJump={props.onJump} />
        {generatorForm}
      </div>
    );
  }

  if (mode === "generate") return generatorForm;

  if (mode === "destination" && destination) {
    const routes = routesFor(destination.id);
    const related = generated.filter(
      (r) => r.fromDestination === destination.id || r.toDestination === destination.id ||
        r.branches.includes(destination.id));
    return (
      <div className="space-y-3">
        <div className="rounded-2xl bg-white/[0.05] p-3 text-xs leading-relaxed">
          <p><span className="font-black text-pink-300">Destination</span> · {destination.title} · status: {props.statusFor(destination)}</p>
          <p>Area: {destination.area} · Stage: {destination.stage}</p>
          <p className="mt-1 text-pink-100/85">{destination.purpose}</p>
          <p className="mt-1">
            Routes in: {routes.incoming.map((r) => destinationTitle(r.from)).join(", ") || "—"} ·
            Routes out: {routes.outgoing.map((r) => destinationTitle(r.to)).join(", ") || "—"}
          </p>
          {related.length > 0 && (
            <p>Connector Scenes/Crossroads here: {related.map((r) => `${r.title} (${r.status})`).join(" · ")}</p>
          )}
        </div>
        {destination.id === "rainbow-bloom" && <Stage2Audit records={records} />}
        {destination.id === "operating-theatre" && <Stage3Audit records={records} />}
        {(destination.id === "astral-plane" || destination.id === "planet-house") && <Stage4Audit records={records} />}
        {destination.id === "heart-seed" && <Stage5Audit records={records} />}
        <div>
          <h4 className="mb-1.5 text-xs font-black text-pink-300">Scenes at this Destination (select to refine)</h4>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {destination.scenes.map((s) => (
              <button key={s.id} type="button" className={`${btn} text-left`}
                aria-label={`Refine scene: ${s.title}`}
                onClick={() => props.onSelectScene(destination.id, s.id)}>
                {s.title}{s.planned ? " · planned" : ""} — {s.interaction}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className={btn}
            onClick={() => { setGenA(destination.id); props.setNotice(`Destination A = ${destination.title}. Pick B below and generate.`); }}>
            Set as Destination A
          </button>
          <button type="button" className={btn}
            onClick={() => { setGenB(destination.id); props.setNotice(`Destination B = ${destination.title}. Pick A below and generate.`); }}>
            Set as Destination B
          </button>
          {destination.scenes[0] && !destination.planned && (
            <button type="button" className={btnPink}
              onClick={() => props.onJump(destination.scenes[0]!.jump)}>
              Preview / jump to Destination
            </button>
          )}
        </div>
        {generatorForm}
      </div>
    );
  }

  if (!draft) return <p className="text-xs text-pink-200/80">Select a Scene, Connector Scene or Crossroad to refine it.</p>;

  const isGenerated = draft.kind !== "scene";
  const hasSavedRecord = records.some((r) => r.ckey === draft.ckey);
  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const preview = async () => {
    if (isGenerated || hasSavedRecord) {
      const saved = await save(draft.status);
      if (saved) props.onPreviewRecord(saved);
    } else if (scene) {
      props.onJump(scene.jump);
    }
  };
  const duplicate = async () => {
    const copy: Draft = {
      ...draft, ckey: `gen-${Date.now()}-copy`,
      kind: draft.kind === "scene" ? "connector" : draft.kind,
      title: `${draft.title} (copy)`, status: "draft",
      sortOrder: generated.reduce((m, r) => Math.max(m, r.sortOrder), 0) + 10,
    };
    const saved = await save("draft", copy);
    if (saved) props.onSelectRecord(saved.ckey);
  };
  const remove = async () => {
    if (!confirmDelete) { setConfirmDelete(true); return; }
    setBusy(true);
    try {
      await api.devDeleteProgressionScene({ ckey: draft.ckey });
      await props.refresh();
      props.setNotice(`Deleted ${draft.kind}: ${draft.title}`);
      props.onSelectDestination(draft.fromDestination || "garden");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed.");
    } finally { setBusy(false); setConfirmDelete(false); }
  };

  return (
    <div className="space-y-3" aria-label={`Refine ${draft.kind}: ${draft.title}`}>
      {destination?.id === "rainbow-bloom" && <Stage2Audit records={records} />}
      {destination?.id === "operating-theatre" && <Stage3Audit records={records} />}
      {(destination?.id === "astral-plane" || destination?.id === "planet-house") && <Stage4Audit records={records} />}
      {destination?.id === "heart-seed" && <Stage5Audit records={records} />}
      <div className="rounded-2xl bg-white/[0.05] p-3 text-xs leading-relaxed">
        <p>
          <span className="font-black text-pink-300">
            {draft.kind === "crossroad" ? "Crossroad" : draft.kind === "connector" ? "Connector Scene"
              : draft.kind === "puzzle" ? "Requested Puzzle Scene" : "Scene"}
          </span>{" "}
          · status: {hasSavedRecord ? draft.status : "built-in (unsaved refinement)"}
          {destination ? <> · Area: {destination.area} · Stage: {destination.stage} · Destination: {destination.title}</> : null}
          {isGenerated ? <> · Route: {destinationTitle(draft.fromDestination)} → {destinationTitle(draft.toDestination)} · {draft.routeType}</> : null}
        </p>
        {scene && <p>Parameters: {scene.parameters}</p>}
        {draft.kind === "crossroad" && (
          <p>Branches: {draft.branches.map(destinationTitle).join(" · ") || "—"}</p>
        )}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className={labelCls}>Scene title
          <input {...FIELDS.devSaveProgressionScene.title} aria-label="Scene title" className={inputCls} value={draft.title}
            onChange={(e) => set({ title: e.target.value })} />
        </label>
        <label className={labelCls}>Opening text
          <input {...FIELDS.devSaveProgressionScene.openingText} aria-label="Scene opening text" className={inputCls} value={draft.openingText}
            onChange={(e) => set({ openingText: e.target.value })} />
        </label>
        <label className={`${labelCls} sm:col-span-2`}>Purpose
          <textarea {...FIELDS.devSaveProgressionScene.purpose} aria-label="Scene purpose" className={inputCls} rows={2} value={draft.purpose}
            onChange={(e) => set({ purpose: e.target.value })} />
        </label>
        <label className={`${labelCls} sm:col-span-2`}>Beats (one per line)
          <textarea aria-label="Scene beats, one per line" className={inputCls} rows={3} value={draft.beatsText}
            onChange={(e) => set({ beatsText: e.target.value })} />
        </label>
        <label className={labelCls}>Interaction / puzzle type
          <select aria-label="Interaction or puzzle type" className={inputCls} value={draft.interaction}
            onChange={(e) => set({ interaction: e.target.value })}>
            {[...new Set([draft.interaction, ...INTERACTIONS])].map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </label>
        <label className={labelCls}>Difficulty
          <select aria-label="Scene difficulty" className={inputCls} value={draft.difficulty}
            onChange={(e) => set({ difficulty: e.target.value })}>
            {DIFFICULTIES.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </label>
        <label className={labelCls}>Tone
          <select aria-label="Scene tone" className={inputCls} value={draft.tone}
            onChange={(e) => set({ tone: e.target.value })}>
            {[...new Set([draft.tone, ...TONES])].map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </label>
        <label className={labelCls}>Palette
          <select aria-label="Scene palette" className={inputCls} value={draft.palette}
            onChange={(e) => set({ palette: e.target.value })}>
            {PALETTES.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </label>
        <label className={labelCls}>Motion
          <select aria-label="Scene motion" className={inputCls} value={draft.motion}
            onChange={(e) => set({ motion: e.target.value })}>
            {[...new Set([draft.motion, ...MOTIONS])].map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </label>
        <label className={labelCls}>Reward
          <input {...FIELDS.devSaveProgressionScene.reward} aria-label="Scene reward" className={inputCls} value={draft.reward}
            onChange={(e) => set({ reward: e.target.value })} />
        </label>
        <label className={labelCls}>Next Destination
          <select aria-label="Next destination" className={inputCls} value={draft.nextDestination}
            onChange={(e) => set({ nextDestination: e.target.value, toDestination: e.target.value })}>
            {destOptions}
          </select>
        </label>
        {isGenerated && (
          <label className={labelCls}>From Destination
            <select aria-label="From destination" className={inputCls} value={draft.fromDestination}
              onChange={(e) => set({ fromDestination: e.target.value })}>
              {destOptions}
            </select>
          </label>
        )}
        {draft.kind === "crossroad" && [0, 1, 2].map((i) => (
          <label key={i} className={labelCls}>Branch {i + 1} Destination
            <select aria-label={`Crossroad branch ${i + 1} destination`} className={inputCls}
              value={draft.branches[i] ?? draft.toDestination}
              onChange={(e) => {
                const branches = [...draft.branches];
                branches[i] = e.target.value;
                set({ branches: [...new Set(branches.filter(Boolean))] });
              }}>
              {destOptions}
            </select>
          </label>
        ))}
      </div>
      {error && <p role="alert" className="text-xs font-bold text-red-300">{error}</p>}
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={btnPink} disabled={busy} onClick={() => void preview()}>
          Preview playable Scene
        </button>
        {draft.kind === "puzzle" && (
          <>
            <button type="button" className={btn} disabled={busy} onClick={() => void save("requested")}>
              Save as requested
            </button>
            <button type="button" className={btnPink} disabled={busy}
              onClick={async () => {
                const { puzzleDraftFromRequest } = await import("./progression");
                const current = await save("draft");
                if (!current) return;
                const gen = puzzleDraftFromRequest(current, Date.now());
                await api.devSaveProgressionScene(gen);
                await props.refresh();
                props.setNotice(`Playable puzzle draft generated: ${gen.title}`);
                props.onSelectRecord(gen.ckey);
                props.onPreviewRecord({ ...gen, updatedAt: new Date().toISOString() });
              }}>
              Generate playable draft
            </button>
          </>
        )}
        <button type="button" className={btn} disabled={busy} onClick={() => void save("draft")}>
          Save draft
        </button>
        <button type="button" className={btn} disabled={busy} onClick={() => void save("ready")}>
          Mark ready
        </button>
        {isGenerated && (
          <button type="button" className={btn} disabled={busy} onClick={() => void save("accepted")}>
            Accept into Navigation
          </button>
        )}
        <button type="button" className={btn} disabled={busy} onClick={() => void duplicate()}>
          Duplicate as draft
        </button>
        {(isGenerated || hasSavedRecord) && (
          <button type="button" className={btn} disabled={busy} onClick={() => void remove()}>
            {confirmDelete ? "Confirm delete" : isGenerated ? "Delete generated draft" : "Delete refinement"}
          </button>
        )}
        {destination && (
          <button type="button" className={btn}
            onClick={() => props.onSelectDestination(destination.id)}>
            Back to Destination
          </button>
        )}
        {draft.fromDestination && DESTINATION_BY_ID.has(draft.fromDestination) && (
          <button type="button" className={btn}
            onClick={() => props.onSelectDestination(draft.fromDestination)}>
            {destinationTitle(draft.fromDestination)}
          </button>
        )}
      </div>
      <p className="text-[11px] text-pink-200/70">
        Refinements persist server-side (owner-only, journal-logged). Accepted Connector
        Scenes/Crossroads play on the Route between their Destinations when Riss travels.
      </p>
    </div>
  );
}
