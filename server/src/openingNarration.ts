/**
 * Opening approach narration. The fresh run uses Dayne's exact 24 lines;
 * premature-death restarts use alternative sets under message-decay A:
 * exactly one fewer line every reset through Reset 20 — 23, 22, 21,
 * 20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, then
 * 4 lines — growing more distinct and fragmented, mapped
 * semantically/proportionally across each triple-30-compressed
 * approach with longer silence between lines. Beyond Reset 20 the
 * Reset 20 four-line set is reused as a floor so narration never
 * reaches zero.
 *
 * Message distribution (Dayne, 2026-12-29: was 3 / 6 / 12, now
 * 6 / 6 / 9; 2026-12-30: red-dot sequence lengthened by a
 * 60-progress prelude, 280 → 340 total; 2026-12-31: start
 * stretched a bit longer, prelude 80, 360 total, so the extra
 * taps space the messages out): six messages land in the red
 * dot (tiny circle, then the bouncy orb roaming the bottom
 * half while a second dot grows from a pixel at the centre,
 * progress 1–118, spaced ~22), six in the orb (orb depth
 * forming, 119–192) and nine on the podium sequence (heart
 * transform through lay-down onto the podium, 231–350). The
 * remaining three lines sit between those phases: two in the
 * clear-orb dwell / room reveal (193–230) and the final
 * "look closer." in the laid-down approach (351–360), so the
 * Original still carries all 24 lines. Reset thresholds were
 * warped through the same anchor mapping (red-dot thresholds
 * stretched over the longer sequence, later thresholds +20,
 * index-aligned) so restarts keep the new pacing while line
 * counts stay untouched.
 */
export const OPENING_NARRATION_BASE_CLICKS = 360;

export const OPENING_NARRATION_THRESHOLDS = [
  // Red dot (1–118, start stretched: 80-progress prelude): 6
  // messages spaced ~22 progress over the extra taps.
  1, 23, 44, 66, 88, 110,
  // Orb depth forming (119–192): 6 messages.
  128, 140, 152, 164, 176, 188,
  // Clear-orb dwell / room reveal (193–230): 2 messages.
  206, 220,
  // Podium sequence, transform → lay-down (231–350): 9 messages.
  234, 248, 262, 276, 294, 312, 326, 338, 348,
  // Laid-down final approach (351–360): 1 message.
  356,
] as const;

/** Named message phases of the opening approach, fresh-run progress. */
export const OPENING_NARRATION_PHASES = [
  { id: "red-dot", label: "Red dot", from: 1, to: 118, messages: 6 },
  { id: "orb", label: "Orb", from: 119, to: 192, messages: 6 },
  { id: "podium", label: "Podium", from: 231, to: 350, messages: 9 },
] as const;

/** How many of the given fresh-run thresholds land in each named phase. */
export function openingNarrationPhaseCounts(
  thresholds: readonly number[] = OPENING_NARRATION_THRESHOLDS,
): number[] {
  return OPENING_NARRATION_PHASES.map((phase) =>
    thresholds.filter((t) => t >= phase.from && t <= phase.to).length);
}

export interface OpeningNarrationSet {
  /** Death/reset count that selects this set; 20 also covers later resets (floor). */
  resetCount: number;
  label: string;
  lines: readonly string[];
  /** Fresh-run (360-click) thresholds, one per line, in order. */
  freshThresholds: readonly number[];
}

export const OPENING_NARRATION_SETS: readonly OpeningNarrationSet[] = [
  {
    resetCount: 0,
    label: "Original",
    freshThresholds: OPENING_NARRATION_THRESHOLDS,
    lines: [
      "it's dark.",
      "why?",
      "do you see?",
      "in the distance?",
      "what is that?",
      "i can see.",
      "it sparkles.",
      "it's so beautiful.",
      "can barely see it.",
      "it shimmers.",
      "as I approach.",
      "it pulses",
      "i now notice.",
      "i think I see it.",
      "as I approach.",
      "i can see it.",
      "it's beating.",
      "i can see it.",
      "it's a heart.",
      "what is this?",
      "i don't understand.",
      "it lays atop",
      "a strange podium.",
      "look closer.",
    ],
  },
  {
    resetCount: 1,
    label: "Reset 1",
    freshThresholds: [
      1, 23, 66, 88, 128, 152, 164, 176,
      188, 206, 220, 262, 276, 294, 312, 326,
      338, 348, 352, 356, 358, 359, 360,
    ],
    lines: [
      "it's dark again.",
      "i know this place.",
      "in the distance?",
      "there you are.",
      "still sparkling.",
      "i remember approaching.",
      "it shimmers.",
      "as I approach.",
      "it pulses.",
      "faster this time.",
      "i can see it.",
      "it's beating.",
      "still beating.",
      "it's a heart.",
      "i know you.",
      "what happened?",
      "i don't understand.",
      "it lays atop",
      "the strange podium.",
      "look closer.",
      "be careful.",
      "please.",
      "stay.",
    ],
  },
  {
    resetCount: 2,
    label: "Reset 2",
    freshThresholds: [
      1, 23, 44, 66, 88, 128, 152, 164,
      176, 188, 220, 234, 248, 262, 276, 294,
      312, 326, 338, 348, 356, 360,
    ],
    lines: [
      "dark again.",
      "again?",
      "i know the way.",
      "in the distance.",
      "there.",
      "it sparkles.",
      "can barely see it.",
      "it shimmers.",
      "as I approach.",
      "it pulses.",
      "i think I see it.",
      "as I approach.",
      "i can see it.",
      "it's beating.",
      "i can see it.",
      "it's a heart.",
      "my heart?",
      "i understand a little.",
      "it lays atop",
      "the strange podium.",
      "look closer.",
      "don't let go.",
    ],
  },
  {
    resetCount: 3,
    label: "Reset 3",
    freshThresholds: [
      1, 23, 44, 66, 88, 110, 128, 140,
      164, 176, 188, 220, 234, 248, 262, 276,
      294, 326, 338, 348, 360,
    ],
    lines: [
      "it's dark.",
      "not again.",
      "do you see?",
      "i do.",
      "what is that?",
      "i know.",
      "it sparkles.",
      "it's so beautiful.",
      "it shimmers.",
      "as I approach.",
      "it pulses.",
      "i see it clearly.",
      "as I approach.",
      "i can see it.",
      "it's beating.",
      "for me.",
      "it's a heart.",
      "i almost understand.",
      "it lays atop",
      "a strange podium.",
      "i'm coming.",
    ],
  },
  {
    resetCount: 4,
    label: "Reset 4",
    freshThresholds: [
      1, 23, 44, 66, 88, 128, 140, 152,
      164, 176, 188, 220, 262, 276, 294, 312,
      326, 338, 348, 360,
    ],
    lines: [
      "it's dark.",
      "i know.",
      "do you see?",
      "i always see.",
      "there you are.",
      "it sparkles.",
      "even now.",
      "it's beautiful.",
      "it shimmers.",
      "as I approach.",
      "it pulses.",
      "i see it.",
      "it's beating.",
      "again.",
      "it's a heart.",
      "your heart?",
      "i understand enough.",
      "it lays atop",
      "the strange podium.",
      "i'm here.",
    ],
  },
  {
    resetCount: 5,
    label: "Reset 5",
    freshThresholds: [
      1, 23, 44, 66, 128, 140, 152, 164,
      176, 188, 220, 248, 262, 276, 294, 312,
      338, 348, 360,
    ],
    lines: [
      "it's dark.",
      "hello again.",
      "do you see me?",
      "i see you.",
      "it sparkles.",
      "like it remembers.",
      "it's so beautiful.",
      "it shimmers.",
      "as I approach.",
      "it pulses.",
      "it notices me.",
      "i can see it.",
      "it's beating.",
      "with mine.",
      "it's a heart.",
      "what are you?",
      "it lays atop",
      "a strange podium.",
      "let me in.",
    ],
  },
  {
    resetCount: 6,
    label: "Reset 6",
    freshThresholds: [
      1, 23, 44, 66, 128, 140, 164, 176,
      188, 220, 248, 262, 276, 294, 312, 338,
      348, 360,
    ],
    lines: [
      "it's dark.",
      "i'm not afraid.",
      "yes.",
      "there.",
      "it sparkles.",
      "it's so beautiful.",
      "it shimmers.",
      "as I approach.",
      "it pulses.",
      "i have always noticed.",
      "i can see it.",
      "it's beating.",
      "still.",
      "it's a heart.",
      "it's yours.",
      "it lays atop",
      "a strange podium.",
      "i choose you.",
    ],
  },
  {
    resetCount: 7,
    label: "Reset 7",
    freshThresholds: [
      1, 23, 66, 110, 140, 176, 188, 220,
      262, 276, 294, 312, 338, 348, 352, 356,
      360,
    ],
    lines: [
      "it's dark.",
      "i know the way.",
      "there you are.",
      "still sparkling.",
      "it's beautiful.",
      "as I approach.",
      "it pulses.",
      "i see it.",
      "it's beating.",
      "still.",
      "it's a heart.",
      "yours.",
      "it lays atop",
      "the podium.",
      "i'm here.",
      "don't die.",
      "stay.",
    ],
  },
  {
    resetCount: 8,
    label: "Reset 8",
    freshThresholds: [
      1, 23, 66, 128, 140, 176, 188, 220,
      262, 276, 294, 312, 338, 348, 356, 360,
    ],
    lines: [
      "dark.",
      "hello again.",
      "there.",
      "sparkles.",
      "beautiful.",
      "approach.",
      "pulse.",
      "see it.",
      "beating.",
      "still beating.",
      "heart.",
      "your heart.",
      "podium.",
      "i'm here.",
      "careful.",
      "stay with me.",
    ],
  },
  {
    resetCount: 9,
    label: "Reset 9",
    freshThresholds: [
      1, 66, 88, 128, 140, 176, 188, 220,
      262, 276, 294, 312, 338, 356, 360,
    ],
    lines: [
      "dark again.",
      "there you are.",
      "i know you.",
      "sparkles.",
      "beautiful.",
      "approach.",
      "pulses.",
      "see it.",
      "beating.",
      "with mine.",
      "heart.",
      "yours.",
      "podium.",
      "i love you.",
      "stay.",
    ],
  },
  {
    resetCount: 10,
    label: "Reset 10",
    freshThresholds: [
      1, 66, 88, 128, 140, 176, 188, 262,
      276, 294, 312, 338, 356, 360,
    ],
    lines: [
      "dark.",
      "there.",
      "hello.",
      "sparkles.",
      "beautiful.",
      "approach.",
      "pulse.",
      "beating.",
      "still.",
      "heart.",
      "yours.",
      "podium.",
      "forever.",
      "stay.",
    ],
  },
  {
    resetCount: 11,
    label: "Reset 11",
    freshThresholds: [
      1, 66, 128, 140, 176, 188, 220, 262,
      294, 312, 338, 352, 360,
    ],
    lines: [
      "dark.",
      "there you are.",
      "still sparkling.",
      "beautiful.",
      "approach.",
      "pulse.",
      "see it.",
      "beating.",
      "heart.",
      "yours.",
      "podium.",
      "careful.",
      "stay.",
    ],
  },
  {
    resetCount: 12,
    label: "Reset 12",
    freshThresholds: [
      1, 66, 128, 140, 176, 188, 262, 294,
      312, 338, 356, 360,
    ],
    lines: [
      "dark.",
      "there.",
      "sparkles.",
      "beautiful.",
      "approach.",
      "pulse.",
      "beating.",
      "heart.",
      "yours.",
      "podium.",
      "please.",
      "stay.",
    ],
  },
  {
    resetCount: 13,
    label: "Reset 13",
    freshThresholds: [
      1, 66, 128, 176, 188, 262, 294, 312,
      338, 352, 360,
    ],
    lines: [
      "dark.",
      "there.",
      "sparkles.",
      "approach.",
      "pulse.",
      "beating.",
      "heart.",
      "yours.",
      "podium.",
      "love.",
      "stay.",
    ],
  },
  {
    resetCount: 14,
    label: "Reset 14",
    freshThresholds: [
      1, 66, 128, 176, 262, 294, 312, 338,
      352, 360,
    ],
    lines: [
      "dark.",
      "there.",
      "sparkles.",
      "approach.",
      "beating.",
      "heart.",
      "yours.",
      "podium.",
      "forever.",
      "stay.",
    ],
  },
  {
    resetCount: 15,
    label: "Reset 15",
    freshThresholds: [
      1, 66, 176, 262, 294, 312, 338, 352,
      360,
    ],
    lines: [
      "dark.",
      "there.",
      "approach.",
      "beating.",
      "heart.",
      "yours.",
      "podium.",
      "forever.",
      "stay.",
    ],
  },
  {
    resetCount: 16,
    label: "Reset 16",
    freshThresholds: [
      1, 66, 176, 262, 312, 338, 352, 360,
    ],
    lines: [
      "dark.",
      "there.",
      "approach.",
      "beating.",
      "yours.",
      "podium.",
      "forever.",
      "stay.",
    ],
  },
  {
    resetCount: 17,
    label: "Reset 17",
    freshThresholds: [
      1, 66, 262, 312, 338, 352, 360,
    ],
    lines: [
      "dark.",
      "there.",
      "beating.",
      "yours.",
      "podium.",
      "forever.",
      "stay.",
    ],
  },
  {
    resetCount: 18,
    label: "Reset 18",
    freshThresholds: [
      1, 66, 262, 312, 352, 360,
    ],
    lines: [
      "dark.",
      "there.",
      "beating.",
      "yours.",
      "forever.",
      "stay.",
    ],
  },
  {
    resetCount: 19,
    label: "Reset 19",
    freshThresholds: [
      1, 262, 312, 352, 360,
    ],
    lines: [
      "dark.",
      "beating.",
      "yours.",
      "forever.",
      "stay.",
    ],
  },
  {
    // Floor set: resets beyond 20 reuse these four lines.
    resetCount: 20,
    label: "Reset 20",
    freshThresholds: [
      1, 312, 352, 360,
    ],
    lines: [
      "dark.",
      "yours.",
      "forever.",
      "stay.",
    ],
  },
] as const;

/**
 * Select by death/reset count: Original, then Resets 1–20 dropping
 * one line each (decay A). Resets beyond 20 reuse the Reset 20
 * four-line set as a floor.
 */
export function openingNarrationSetForDeaths(deaths: number): OpeningNarrationSet {
  const index = Math.min(20, Math.max(0, Math.floor(Number.isFinite(deaths) ? deaths : 0)));
  return OPENING_NARRATION_SETS[index] ?? OPENING_NARRATION_SETS[0]!;
}

/**
 * Scale a fresh-run threshold into a compressed restart. Rounding keeps
 * the first line on click 1 and the last by the final approach click.
 */
export function scaledOpeningNarrationThreshold(
  freshThreshold: number,
  requiredSteps: number,
): number {
  const required = Math.max(1, Math.floor(requiredSteps));
  return Math.min(
    required,
    Math.max(1, Math.round((freshThreshold / OPENING_NARRATION_BASE_CLICKS) * required)),
  );
}

/**
 * Scale one set's thresholds into a compressed restart. Semantic late
 * clusters (heart/podium/final lines) can round onto the same click;
 * collisions are spread backward onto earlier free clicks so every
 * line still lands distinctly whenever the approach has enough clicks.
 */
export function scaledOpeningNarrationThresholds(
  requiredSteps: number,
  set: OpeningNarrationSet = OPENING_NARRATION_SETS[0]!,
): number[] {
  const required = Math.max(1, Math.floor(requiredSteps));
  const scaled = set.freshThresholds.map((threshold) =>
    scaledOpeningNarrationThreshold(threshold, required));
  for (let i = 1; i < scaled.length; i++) {
    scaled[i] = Math.max(scaled[i]!, scaled[i - 1]! + 1);
  }
  for (let i = scaled.length - 1; i >= 0; i--) {
    const cap = i === scaled.length - 1 ? required : scaled[i + 1]! - 1;
    scaled[i] = Math.max(1, Math.min(scaled[i]!, cap));
  }
  return scaled;
}

export interface OpeningNarrationCue {
  set: OpeningNarrationSet;
  /** Zero-based line index. */
  index: number;
  text: string;
  freshThreshold: number;
  scaledThreshold: number;
}

/**
 * The cue crossed by moving from previousStep to step. If extreme
 * compression maps several thresholds to one click, only the latest
 * crossed line is returned so cues never stack.
 */
export function openingNarrationCueForStep(
  previousStep: number,
  step: number,
  requiredSteps: number,
  deaths: number,
): OpeningNarrationCue | null {
  const set = openingNarrationSetForDeaths(deaths);
  const scaledThresholds = scaledOpeningNarrationThresholds(requiredSteps, set);
  let cue: OpeningNarrationCue | null = null;
  set.freshThresholds.forEach((freshThreshold, index) => {
    const scaledThreshold = scaledThresholds[index] ?? requiredSteps;
    if (scaledThreshold > previousStep && scaledThreshold <= step) {
      cue = {
        set,
        index,
        text: set.lines[index] ?? "",
        freshThreshold,
        scaledThreshold,
      };
    }
  });
  return cue;
}
