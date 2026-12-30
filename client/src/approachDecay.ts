/**
 * Opening approach decay — triple 30 (Dayne's pick A pairing).
 *
 * Each reset drops the required approach clicks. The click-drop rate
 * starts at 30% on Reset 1; the drop-rate decay also starts at 30%
 * and itself drops 30% each reset (30%, 21%, 14.7%, 10.29%, …):
 *
 *   d(1) = 0.30
 *   d(r) = d(r - 1) * (1 - 0.30 * 0.7^(r - 2))   for r > 1
 *   clicks(r) = clicks(r - 1) * (1 - d(r))
 *
 * carrying the unrounded click value forward and rounding only the
 * required/displayed click count. At the default 360-click base
 * (80-progress bouncy red-dot prelude + 280 staging; start
 * stretched a bit longer, was 60/340) the drop rates run 30%,
 * 21%, 16.59%, 14.15127%, 12.6951…%, easing toward ~9.93%,
 * and Resets 1–20 require
 * 252, 199, 166, 143, 124, 110, 98, 87, 78, 70,
 * 63, 56, 51, 46, 41, 37, 33, 30, 27, 24 clicks.
 * The same formula continues past Reset 20; there is no click floor
 * (required clicks are only clamped to at least 1 so the approach
 * always remains tappable).
 */

export const APPROACH_BASE_CLICKS = 360;

function resetIndex(reset: number): number {
  return Math.max(0, Math.floor(Number.isFinite(reset) ? reset : 0));
}

/** Fraction of clicks dropped entering this reset (0 for Original). */
export function approachDropRate(reset: number): number {
  const r = resetIndex(reset);
  if (r === 0) return 0;
  let drop = 0.3;
  for (let i = 2; i <= r; i++) {
    const decay = 0.3 * Math.pow(0.7, i - 2);
    if (decay === 0) break; // decay underflowed; drop rate has settled
    drop *= 1 - decay;
  }
  return drop;
}

/** Unrounded click value, carried through the recurrence. */
export function approachClicksExact(reset: number, base = APPROACH_BASE_CLICKS): number {
  const r = resetIndex(reset);
  let clicks = base;
  let drop = 0.3;
  for (let i = 1; i <= r; i++) {
    if (i > 1) drop *= 1 - 0.3 * Math.pow(0.7, i - 2);
    clicks *= 1 - drop;
    if (clicks < 1e-12) break;
  }
  return clicks;
}

/** Required approach clicks for a death/reset count, rounded. */
export function requiredForDeaths(deaths: number, base = APPROACH_BASE_CLICKS): number {
  return Math.max(1, Math.round(approachClicksExact(deaths, base)));
}

export interface ApproachDecayRow {
  reset: number;
  label: string;
  clicks: number;
  messages: number;
  clicksPerMessage: number;
  /** Drop entering this reset, as a percentage (0 for Original). */
  dropPercent: number;
  /** Discrete derivative: rounded clicks minus previous reset's. */
  deltaClicks: number;
  /**
   * Cumulative approach clicks across Resets 1..reset, excluding the
   * Original play (null on the Original row, matching the comparison
   * Dayne picked from).
   */
  cumulativeClicks: number | null;
  /** Cumulative narration messages across Resets 1..reset (null for Original). */
  cumulativeMessages: number | null;
  /** Cumulative clicks per message across resets so far (null for Original). */
  cumulativeClicksPerMessage: number | null;
}

/**
 * Readout rows for Original + Resets 1–20. Message counts come from
 * the narration sets (decay A: 24 dropping one per reset to 4 at
 * Reset 20), supplied by the caller to keep this module free of
 * narration content. Cumulative columns exclude the Original play:
 * Reset 19 lands on 1,615 clicks / 266 messages ≈ 6.07 clicks per
 * message (the lengthened red-dot sequence spaces messages over
 * more taps); Reset 20 is 1,638 / 270 ≈ 6.07.
 */
export function approachDecayRows(
  messageCountForReset: (reset: number) => number,
  base = APPROACH_BASE_CLICKS,
): ApproachDecayRow[] {
  let cumulativeClicks = 0;
  let cumulativeMessages = 0;
  return Array.from({ length: 21 }, (_, reset) => {
    const clicks = requiredForDeaths(reset, base);
    const messages = messageCountForReset(reset);
    if (reset > 0) {
      cumulativeClicks += clicks;
      cumulativeMessages += messages;
    }
    return {
      reset,
      label: reset === 0 ? "Original" : `Reset ${reset}`,
      clicks,
      messages,
      clicksPerMessage: messages > 0 ? clicks / messages : 0,
      dropPercent: approachDropRate(reset) * 100,
      deltaClicks: reset === 0 ? 0 : clicks - requiredForDeaths(reset - 1, base),
      cumulativeClicks: reset === 0 ? null : cumulativeClicks,
      cumulativeMessages: reset === 0 ? null : cumulativeMessages,
      cumulativeClicksPerMessage:
        reset === 0 || cumulativeMessages === 0
          ? null
          : cumulativeClicks / cumulativeMessages,
    };
  });
}
