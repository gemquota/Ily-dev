import { useState } from "react";
import {
  OPENING_NARRATION_SETS, openingNarrationSetForDeaths,
  scaledOpeningNarrationThresholds,
} from "../../server/src/openingNarration";
import { approachDecayRows, requiredForDeaths } from "./approachDecay";

const btn = "rounded-full bg-white/[0.07] px-3 py-2 text-xs font-semibold text-pink-50 active:scale-95 transition disabled:opacity-40";
const btnPink = "rounded-full bg-[#ff2e88] px-3 py-2 text-xs font-bold text-white active:scale-95 transition disabled:opacity-40";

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
        Message distribution 6 / 6 / 9: six messages in the red dot
        (progress 1–38), six in the orb (39–112) and nine on the podium
        sequence (transform → lay-down, 151–270), plus two in the
        clear-orb/room reveal and the final line. Message decay A:
        Original has 24 exact lines and each reset drops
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
                    title={`fresh-run threshold ${set.freshThresholds[index]} of 360`}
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
