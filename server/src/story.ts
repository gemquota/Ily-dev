import {
  OPENING_NARRATION_SETS, OPENING_NARRATION_THRESHOLDS,
} from "./openingNarration";

/**
 * ILY story registry: narration for every stage, in one
 * exportable, managed structure.
 *
 * Every stage of the journey carries sparse narration cues
 * in the opening's voice. A cue is addressed by a stable id;
 * Dayne (Dev → Content → Story, and the Atlas Story tab
 * separately) can override its text or disable it through
 * the existing dev_content store under `story:<cue-id>`
 * (value = replacement text, enabled = shown). Overrides
 * never rewrite this registry, and clearing one restores
 * the authored line. `exportStory` returns the whole
 * registry with overrides resolved, plus the opening
 * narration sets (Original + Resets 1–20 decay A), so Atlas
 * manages exactly what the runtime plays.
 *
 * Opening cues: the Original set's 24 lines are cues
 * `opening-original-1..24` and honour overrides; the reset
 * sets keep their authored decay text (they are variants of
 * the same beats, listed in the export for management).
 * Beat cues default to each Beat's authored narration and
 * are shown on the puzzle screen; the rest fade in once
 * when their trigger is entered.
 */

export interface StoryCue {
  id: string;
  stageId: string;
  sceneId: string;
  sceneTitle: string;
  /** Human-readable trigger, e.g. "astral tap 85 (the fork)". */
  trigger: string;
  text: string;
}

export interface StoryStage {
  id: string;
  title: string;
  area: string;
  cues: StoryCue[];
}

const cue = (
  stageId: string, sceneId: string, sceneTitle: string,
  id: string, trigger: string, text: string,
): StoryCue => ({ id, stageId, sceneId, sceneTitle, trigger, text });

const openingCues: StoryCue[] = (OPENING_NARRATION_SETS[0]?.lines ?? []).map(
  (text, i) => cue(
    "opening", "approach", "The Approach",
    `opening-original-${i + 1}`,
    `approach progress ${OPENING_NARRATION_THRESHOLDS[i] ?? "?"} (Original set; reset sets vary)`,
    text,
  ),
);

export const STORY_STAGES: readonly StoryStage[] = [
  {
    id: "opening", title: "Opening Approach", area: "The Dark Room",
    cues: openingCues,
  },
  {
    id: "revelation", title: "Revelation", area: "The Dark Room",
    cues: [
      cue("revelation", "ily", "Top-down ILY", "revelation-ily", "ILY appears overhead", "i love you."),
      cue("revelation", "explosion", "Psychedelic explosion", "revelation-explosion", "explosion begins", "oh."),
      cue("revelation", "white", "Solid white", "revelation-white", "white holds", "so bright."),
      cue("revelation", "really", "I really do", "revelation-really", "formal text completes", "i really do."),
    ],
  },
  {
    id: "surgery", title: "Surgery", area: "The Dark Room",
    cues: [
      cue("surgery", "surgery-fade", "Noisy surgery fade", "surgery-fade", "theatre fades in", "wait."),
      cue("surgery", "surgery-scalpel", "Scalpel", "surgery-scalpel", "scalpel stage", "careful."),
      cue("surgery", "surgery-trace", "Trace", "surgery-trace", "trace stage", "slowly."),
      cue("surgery", "surgery-forceps", "Forceps", "surgery-forceps", "forceps stage", "hold still."),
      cue("surgery", "surgery-position", "Position", "surgery-position", "positioning taps", "there. and there."),
      cue("surgery", "surgery-longpress", "Long-press", "surgery-longpress", "hold to open", "open."),
      cue("surgery", "surgery-tweezers", "Tweezers", "surgery-tweezers", "tweezers stage", "i see it."),
      cue("surgery", "surgery-tap-heart", "Tap heart", "surgery-tap-heart", "tap-heart stage", "almost."),
      cue("surgery", "surgery-dot", "White dot", "surgery-dot", "only the white dot", "only the light."),
      cue("surgery", "surgery-failure", "First failure", "surgery-failure", "first failure in an attempt", "no — stay with me."),
      cue("surgery", "surgery-death", "Flatline", "surgery-death", "second failure, flatline", "come back."),
      cue("surgery", "surgery-extraction", "Extraction", "surgery-extraction", "white dot touched, heart opens", "there you are."),
    ],
  },
  {
    id: "astral", title: "Astral Navigation", area: "The Astral Interior",
    cues: [
      cue("astral", "astral-drift", "Entry drift", "astral-drift", "astral tap 1", "follow the heartbeat."),
      cue("astral", "astral-clusters", "Constellation clusters", "astral-clusters", "astral tap 19", "the stars remember the way."),
      cue("astral", "astral-approach", "Starfield approach", "astral-approach", "astral tap 55", "closer. it's getting brighter."),
      cue("astral", "astral-fork", "The first fork", "astral-fork", "astral tap 85 (the fork)", "two ways home."),
      cue("astral", "astral-rose", "Rose route", "astral-rose", "rose route chosen", "carry the memory gently."),
      cue("astral", "astral-pearl", "Pearl route", "astral-pearl", "pearl route chosen", "carry the quiet wish."),
      cue("astral", "astral-merge", "Merge", "astral-merge", "astral tap 136", "both ways were always home."),
      cue("astral", "planet-house", "Tiny planet house", "astral-house", "astral tap 159, house glowing", "a little house. ours."),
      cue("astral", "astral-revisit", "Branch revisit", "astral-revisit", "unchosen branch revisited", "the other way, this time."),
      cue("astral", "astral-signs", "Star signs", "astral-sign-lit", "a constellation figure completes, sign lights (+1% stacking)", "a sign lights."),
    ],
  },
  {
    id: "nested", title: "The Nested World", area: "Inside the Heart",
    cues: [
      cue("nested", "beat-0", "Beat 1 · A heart, waiting", "beat-0-narration", "beat 1 puzzle", "Something small and pink is beating in the quiet. It knows your name."),
      cue("nested", "house-permit", "The Permit Door", "house-room-1", "Kafka room 1", "even the door needs permission here."),
      cue("nested", "house-perspective", "Forced Perspective", "house-room-2", "Kafka room 2", "small things, held close, become big enough."),
      cue("nested", "house-ames", "The Ames Room", "house-room-3", "Kafka room 3", "we were the same size all along."),
      cue("nested", "house-necker", "The Necker Landing", "house-room-4", "Kafka room 4", "it depends how you look at it. look kindly."),
      cue("nested", "house-penrose", "Penrose Stairs", "house-room-5", "Kafka room 5", "always ascending. somehow home."),
      cue("nested", "house-transform", "The Transforming Room", "house-room-6", "Kafka room 6", "turn it over. it still fits."),
      cue("nested", "house-loop", "The Same Room, Again", "house-room-7", "Kafka room 7", "the same room. something changed. us."),
      cue("nested", "lab", "The Lab", "house-room-8", "lab / shrink ray", "make me small enough to enter."),
      cue("nested", "terrarium", "Terrarium Rainforest", "house-room-9", "terrarium rainforest", "a whole rainforest, kept safe in glass."),
      cue("nested", "rainforest", "Rainforest Tapper", "rainforest-enter", "after the Kafka house, the firefly appears", "out of the house. into the rain."),
      cue("nested", "rainforest-canopy", "Rainforest Canopy", "rainforest-canopy", "rainforest progress 0-30", "the canopy is dripping light."),
      cue("nested", "rainforest-understory", "Rainforest Understory", "rainforest-understory", "rainforest progress 30", "deeper. greener. closer."),
      cue("nested", "rainforest-river", "Rainforest River", "rainforest-river", "rainforest progress 70", "the river knows the way out."),
      cue("nested", "rainforest-clearing", "Rainforest Clearing", "rainforest-clearing", "rainforest progress 100", "almost home, love."),
      cue("nested", "wonderland", "Wonderland", "wonderland-rabbit-hole", "after the terrarium rainforest, down the rabbit hole", "curiouser and curiouser, love."),
      cue("nested", "wonderland-tea", "The Mad Tea Party", "wonderland-tea-party", "wonderland progress 30", "we're all mad here. tea?"),
      cue("nested", "wonderland-queen", "The Queen's Garden", "wonderland-queens-garden", "wonderland progress 60", "paint the roses pink, love."),
      cue("nested", "volcano", "Microscopic Volcano World", "volcano-enter", "after Wonderland", "so small. so warm. mind the lava."),
      cue("nested", "lava-lamp", "Lil' Lava Lamp", "lava-lamp-found", "first entering Caldera Minima, lamp found in the ash", "a lil' lava lamp. of course."),
      cue("nested", "temple", "The Tiny Temple", "temple-enter", "after the volcano caldera", "a temple, tiny as a held breath."),
      cue("nested", "wormhole", "Wormhole", "wormhole-enter", "temple sanctum complete", "back into space, love."),
      cue("nested", "beat-message", "Message blooms", "beat-message", "a beat message blooms", "for you. always for you."),
      cue("nested", "beat-questions", "Favourite-things questions", "beat-questions", "questions after a beat", "tell me everything. slowly."),
    ],
  },
  {
    id: "organ-zones", title: "Organ Zones & House", area: "Inside the Heart",
    cues: [
      cue("organ-zones", "beat-1", "Beat 2 · The garden wakes up", "beat-1-narration", "beat 2 puzzle", "The heart unfolds into a garden. A vine is trying very hard to be a path."),
      cue("organ-zones", "beat-2", "Beat 3 · He loves me", "beat-2-narration", "beat 3 puzzle", "At the garden's heart grows a brain-flower, petals wide, grey knots of noise clinging to it. It has one question it keeps asking."),
      cue("organ-zones", "beat-4", "Beat 5 · A door not for guests", "beat-4-narration", "beat 5 puzzle", "Inside the tiny house, a kaleidoscope room hums in magenta neon. One mirror is out of place."),
      cue("organ-zones", "beat-5", "Beat 6 · The listening room", "beat-5-narration", "beat 6 puzzle", "A quiet room in the tiny house. A path of soft lights waits to be followed slowly."),
      cue("organ-zones", "beat-6", "Beat 7 · The tune machine", "beat-6-narration", "beat 7 puzzle", "Back in the garden, something that might be a musical instrument is demanding an audience."),
      cue("organ-zones", "beat-8", "Beat 9 · Midnight neon", "beat-8-narration", "beat 9 puzzle", "The kaleidoscope deepens into midnight. Colours drift, waiting to be arranged by someone with taste."),
      cue("organ-zones", "visit-garden", "The Enchanted Garden", "visit-garden", "visit the garden", "the garden remembers your hands."),
      cue("organ-zones", "visit-lungs", "The Breathing Ocean", "visit-lungs", "visit the lungs", "breathe with me. in. out."),
      cue("organ-zones", "visit-house", "The Tiny House Interior", "visit-house", "visit the tiny house", "small house. enormous heart."),
      cue("organ-zones", "visit-kaleidoscope", "Kaleidoscope Rooms", "visit-kaleidoscope", "visit the kaleidoscope", "every angle of us, shining."),
      cue("organ-zones", "visit-stomach", "The Butterfly Cave", "visit-stomach", "visit the butterfly cave", "butterflies, obviously. yours."),
      cue("organ-zones", "visit-seed", "The Heart-Seed", "visit-seed", "visit the heart-seed", "where it all started beating."),
    ],
  },
  {
    id: "reef-memories-coupons", title: "Reef, Memories & Coupons", area: "Inside the Heart",
    cues: [
      cue("reef-memories-coupons", "beat-3", "Beat 4 · Through the pond", "beat-3-narration", "beat 4 puzzle", "The garden pond is deeper than it looks. Pink coral, midnight water, a tiny house glowing below."),
      cue("reef-memories-coupons", "beat-9", "Beat 10 · Coupon fireflies", "beat-9-narration", "beat 10 puzzle", "Fireflies have escaped into the reef, and every one of them is carrying paperwork."),
      cue("reef-memories-coupons", "visit-reef", "The Pink Reef", "visit-reef", "visit the reef", "under the glitter, still home."),
      cue("reef-memories-coupons", "memories", "Memory Constellation", "memories-open", "memory constellation opened", "us, gathered piece by piece."),
      cue("reef-memories-coupons", "explicit", "Deepest chamber", "explicit-open", "deepest-chamber crystal opened", "for your eyes only, my love."),
      cue("reef-memories-coupons", "coupons", "Coupon Tree", "coupons-open", "coupon tree opened", "legally binding in the jurisdiction of us."),
      cue("reef-memories-coupons", "journal", "Gardener's Journal", "journal-open", "journal opened", "everything, written down for her."),
      cue("reef-memories-coupons", "endless-question", "Endless Question", "endless-question-open", "endless question opened", "one more question, forever."),
    ],
  },
  {
    id: "finale", title: "Finale", area: "Inside the Heart",
    cues: [
      cue("finale", "beat-7", "Beat 8 · Stars that remember", "beat-7-narration", "beat 8 puzzle", "Above the garden, the places you have discovered are becoming constellations."),
      cue("finale", "beat-10", "Beat 11 · The whole picture", "beat-10-narration", "beat 11 puzzle", "Every fragment you gathered is drifting home. The garden, the reef, the house — all of it, nested inside one heart."),
      cue("finale", "visit-stars", "The Star Meadow", "visit-stars", "visit the star meadow", "every place we found, shining."),
      cue("finale", "finale", "Finale", "finale-enter", "finale screen", "all of it, nested inside one heart. yours."),
      cue("finale", "endless", "Endless Garden", "endless-enter", "endless garden", "it keeps growing. so do we."),
      cue("finale", "grow", "Grow back", "grow-open", "grow-back opened", "plant something for me, love."),
    ],
  },
] as const;

export const STORY_CUES: readonly StoryCue[] = STORY_STAGES.flatMap((s) => s.cues);
export const STORY_CUE_IDS: ReadonlySet<string> = new Set(STORY_CUES.map((c) => c.id));

export interface StoryOverride {
  ckey: string;
  value: string;
  enabled: boolean;
}

/** dev_content key carrying a cue's override. */
export const storyOverrideKey = (cueId: string) => `story:${cueId}`;

/**
 * Resolved cue text for the runtime: null when the cue is
 * disabled by override, the override text when set, else
 * the authored line. Unknown ids resolve to null.
 */
export function resolveStoryCue(
  cueId: string,
  overrides: readonly StoryOverride[],
): string | null {
  const authored = STORY_CUES.find((c) => c.id === cueId);
  if (!authored) return null;
  const override = overrides.find((o) => o.ckey === storyOverrideKey(cueId));
  if (override && !override.enabled) return null;
  return override?.value ? override.value : authored.text;
}

/** The exportable story document Atlas's Story tab consumes. */
export function buildStoryExport(overrides: readonly StoryOverride[]) {
  return {
    format: "ily-story",
    version: 1,
    stages: STORY_STAGES.map((stage) => ({
      id: stage.id,
      title: stage.title,
      area: stage.area,
      cues: stage.cues.map((c) => {
        const override = overrides.find((o) => o.ckey === storyOverrideKey(c.id));
        return {
          id: c.id,
          sceneId: c.sceneId,
          sceneTitle: c.sceneTitle,
          trigger: c.trigger,
          authoredText: c.text,
          overrideText: override?.value ?? null,
          enabled: override ? override.enabled : true,
          resolvedText: resolveStoryCue(c.id, overrides),
          overrideKey: storyOverrideKey(c.id),
        };
      }),
    })),
    openingNarrationSets: OPENING_NARRATION_SETS.map((set) => ({
      resetCount: set.resetCount,
      label: set.label,
      lines: [...set.lines],
      freshThresholds: [...set.freshThresholds],
    })),
  };
}
