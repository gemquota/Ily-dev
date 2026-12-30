import { BEATS, LOCATIONS, type LocationId } from "./content";
import type { ApiResponse } from "./api";
import type { api } from "./api";
import {
  OPENING_NARRATION_SETS, OPENING_NARRATION_THRESHOLDS,
} from "../../server/src/openingNarration";

export { OPENING_NARRATION_SETS, OPENING_NARRATION_THRESHOLDS };

/**
 * ILY Progression taxonomy — used consistently in Dev/Progression:
 *   Area        broad place / world layer
 *   Stage       ordered progression chapter within an Area
 *   Destination named node/endpoint that can be travelled to
 *   Scene       individual playable screen, at a Destination or between
 *   Beat        interaction step/moment within a Scene
 *   Route       link between Destinations
 *   Connector Scene  generated Scene between Destinations
 *   Crossroad   branching Connector Scene/node where Routes split/merge
 * Hierarchy: Area → Stage → Destination → Scene → Beat, with Routes,
 * Connector Scenes and Crossroads between Destinations.
 */
export const TERMINOLOGY: [string, string][] = [
  ["Area", "broad place / world layer"],
  ["Stage", "ordered progression chapter within an Area"],
  ["Destination", "named node/endpoint that can be travelled to"],
  ["Scene", "individual playable screen, at a Destination or between Destinations"],
  ["Beat", "interaction step/moment within a Scene"],
  ["Route", "link between Destinations"],
  ["Connector Scene", "generated Scene between Destinations"],
  ["Crossroad", "branching Connector Scene/node where Routes split or merge"],
];

export type ProgressionRecord = ApiResponse<typeof api, "getState">["progressionScenes"][number];
export type ProgressionRoute = ApiResponse<typeof api, "getState">["progressionRoutes"][number];

export interface ProgScene {
  id: string;
  title: string;
  /** devJump scene id for preview */
  jump: string;
  purpose: string;
  openingText: string;
  beats: string[];
  interaction: string;
  difficulty: string;
  tone: string;
  palette: string;
  motion: string;
  reward: string;
  parameters: string;
  planned?: boolean;
  /** Crossroad/branch metadata (Stage 4 fork). */
  routeType?: string;
  branches?: string[];
  fromDestination?: string;
  toDestination?: string;
}

export interface ProgDestination {
  id: string;
  title: string;
  area: string;
  stage: string;
  purpose: string;
  /** world location for discovered/current status, when it has one */
  loc?: LocationId;
  planned?: boolean;
  scenes: ProgScene[];
}

const sc = (
  id: string, title: string, jump: string, purpose: string,
  beats: string[], interaction: string, extra: Partial<ProgScene> = {},
): ProgScene => ({
  id, title, jump, purpose, beats, interaction,
  openingText: extra.openingText ?? "",
  difficulty: extra.difficulty ?? "gentle",
  tone: extra.tone ?? "sweet",
  palette: extra.palette ?? "pink-night",
  motion: extra.motion ?? "heartbeat pulse",
  reward: extra.reward ?? "the next Destination draws closer",
  parameters: extra.parameters ??
    "accuracy target: bullseye plus three rings spaced evenly out to the largest ring (radii step 12.25% of scene width) diameters 75/50.5/26/1.5% base award 0.12/0.30/0.66/1.80 progress (old flat 0.2/0.5/1.1/3 scaled 0.60) multiplied by the soft-ceiling bonus — core ceilings +200% roaming / +100% late zero upgrades, +300%/+200% max Prism (bounce ceiling 100 approached by consecutive hits tau 35, bar 34/tau 90, frozen 33/tau 6 satellites, charge 33/tau 150, each saturating exponentially; Prism doubles bar/frozen/charge ceilings and reaches them faster), streak milestones ×1.25/×1.5/×2 at 50/100/200, sustained reference run ~194 taps (~135 max Prism), roaming ball has perspective (shrinks and slows thrown up/away, swells/speeds at the floor) and is a bonus extra interspersed with tapping the dot, never the primary earner, with no instruction text: a glowing dot orbits it stepping 10% of a circle per counted tap, ten taps rotate two big hoops in from off screen at the very top (nearly 50% of the width each, tilted in front), catch it (tap-and-hold/drag) and throw through each hoop — scored hoop glows and disappears, both done the ball disappears for 20 taps while dot tapping earns as normal, then returns and repeats with hoops 20% smaller each cycle; flat bonus only (+0.25/hoop, +0.12 direct hit on the other dot, no Shimmer) — same mechanics + Prism upgrades + Shimmer in astral/rainforest/Caldera/temple layers; Prism (just Prism) hidden at first behind a prism shard — a distinct, superior crystal version of the rainbow shimmers, 12 ordered-spectrum faces with a white-hot core — that, once the first Shimmer gathers (5 held for each skill shard), has a 5% chance per tap to appear with the rainbow shimmers coming from near the dot, rising with them ~9s before drifting out of reach, tapping it unlocks a minimal icon talent tree (six branches from a central prism, outer nodes joined into two triangles; before the Lens centre upgrade, 5 Shimmer, only each branch's next talent is visible — the Lens turns Prism into a lens, lens icon + gold aperture border, revealing the whole tree, per-tap earning values and the streak — which only shows through the Lens; during development the Lens is on by default for the owner, unpersisted); a 2.5% gap every 7.5% of circumference, 5% solid between gaps, tiled as 13 gaps, 32.5% open), outside 75% awards 0; required progress decays with deaths, triple 30: d(1)=30%, d(r)=d(r−1)×(1−30%×0.7^(r−2)), totals carried unrounded, no floor (Resets 1–20: 196, 155, 129, 111, 97, 85, 76, 68, 61, 54, 49, 44, 39, 35, 32, 29, 26, 23, 21, 19)",
  planned: extra.planned,
  routeType: extra.routeType,
  branches: extra.branches,
  fromDestination: extra.fromDestination,
  toDestination: extra.toDestination,
});

const narrationParameters =
  "opening narration, message decay A: Original has 24 lines at fresh progress thresholds " +
  `${OPENING_NARRATION_THRESHOLDS.join(", ")} — 6 messages in the lengthened red dot (progress 1–118, spaced ~22 over the extra taps), ` +
  "6 in the orb (119–192), 9 on the podium sequence (transform → lay-down, 231–350), " +
  "plus 2 in the clear-orb/room reveal (193–230) and 1 in the final approach (351–360); " +
  "Resets 1–20 drop exactly one line each, 23 down to 4, " +
  "semantically mapped lines with longer silence; resets beyond 20 reuse the Reset 20 four-line floor; " +
  "all thresholds scale proportionally (unique progress thresholds) on compressed restarts; " +
  "required approach progress follows triple 30 (30% drop on Reset 1, drop-rate decay 30% itself dropping 30% per reset, " +
  "d(r)=d(r−1)×(1−30%×0.7^(r−2)), unrounded carry, no progress floor): Original 360 (80 bouncy red-dot prelude + 280 staging), " +
  "Resets 1–20 = 252, 199, 166, 143, 124, 110, 98, 87, 78, 70, 63, 56, 51, 46, 41, 37, 33, 30, 27, 24; " +
  "cumulative resets only: Reset 19 = 1,711 progress / 266 messages ≈ 6.43 progress/message, " +
  "Reset 20 = 1,735 / 270 ≈ 6.43";

const beatScenes = (loc: LocationId, jump: string): ProgScene[] =>
  BEATS.map((b, i) => ({ b, i })).filter(({ b }) => b.location === loc).map(({ b, i }) =>
    sc(`beat-${i}`, `Beat ${i + 1} Scene · ${b.title}`, jump, b.narration,
      // Implemented order: puzzle completion awards coupon + fragments
      // server-side, then the message screen announces them, then the
      // two questions gate the next Beat.
      [b.instruction, "Coupon + fragments", "Message blooms", "Two favourite-things questions"],
      b.puzzle, {
        openingText: b.instruction, tone: b.tone,
        reward: `coupon ${b.coupon}; fragments ${b.fragmentIds.join(", ")}`,
        parameters: `hint: ${b.hint}`,
      }));

export const DESTINATIONS: ProgDestination[] = [
  {
    id: "red-dot", title: "The Red Dot", area: "The Dark Room", stage: "Opening Approach",
    purpose: "A tiny flat red circle pulses in blackness (progress 0–118 of 360, lengthened by an 80-progress prelude so the extra taps space the messages out): it swells to a small minimalist flat orb (a third smaller, no gradient/gloss/glow/chevrons/heart) and jumps fast and erratically around the bottom half — varied hop heights, directions and timing — bouncing in 3D around the bottom half (real depth axis: hops/bounces/taps kick it toward/away from the viewer, growing and pushing down/out as it nears, shrinking and pulling up/in as it recedes, shadow tracking its depth), bouncing away from taps with a rainbow ripple — reaction scales with tap closeness: none at 3× radius, normal at 2×, double tapping the ball, triple in its centre 10% — hopping with a thin landing-shadow hint ring when idle to show where to tap — while tapping it advances toward a second red dot that appears as a single pixel at the centre where the first dot was and grows; at progress 118–150 the bouncy dot returns and merges into it as orb depth forms. The opening narration begins; premature-death restarts use Reset 1–20 sets, dropping exactly one line each reset, from 23 lines to 4 (four-line floor beyond Reset 20), as the triple-30 approach compresses. Dark-room feedback: no screen flash on tap; rainbow shimmers sparse, small and faint — virtually none at first (top-centred 90° arc, ~30px ring, trending straight up; passive rate and per-tap ejection both roughly halved), tap ejection across the top 180° scaling with taps/sec over the trailing 3s, sustained ≥90% rate growing them 3–15s then brightness/spin tiers every 15s to 1m; each shimmer is a crumpled faceted leaf/scrunched-paper scrap (5–9 rainbow faces at many angles) with a jointed-line skeleton (3 rainbow segments, node at each joint, so they read as articulated lines not dots) tumbling in 3D, faces sparkling as they catch the light, moving four times as fast (all translational speeds ×4 — ejection, rise, align, drift, flow, stream — same paths in a quarter of the time), riding a shared flowing current (coherent sway/bob, sideways current and updraft, so neighbours stream together; tap bursts stream out over ~0.05s as a ribbon) and spreading out as it climbs until they basically cover the full width at the very top of the screen, which they reach still visible before fading across the top edge; rendering is allocation-free with adaptive resolution for higher fps; the room is a standard cube-shaped room in the distance (orthogonal rectangle back wall, symmetric near opening) with no skew and no camera-roll rotation; ripples originate at the tap point as solid thin lines, travel ≤¼ phone height of path, and actually bounce off the invisible award rings — solid ring reflects the wavefront, only the gaps let it through — a 2.5% gap every 7.5% of circumference (5% solid between gaps, tiled as 13 gaps so it closes exactly, 32.5% open), adjacent rings offset by half a cycle; half the rings — bullseye plus three spaced evenly out to the largest ring (diameters 1.5/26/50.5/75% of width) with base awards (+1.80 bullseye, +0.66 first ring, then +0.30/+0.12; old flat +3/+1.1/+0.5/+0.2 scaled 0.60, keyboard base +0.60) multiplied by the soft-ceiling progress bonus — core ceilings +200% roaming / +100% late zero upgrades, +300%/+200% max Prism (bounce ceiling 100 approached by consecutive hits, bar 34, frozen 33, charge 33, each saturating exponentially; Prism doubles bar/frozen/charge ceilings and reaches them faster), streak milestones ×1.25/×1.5/×2 at 50/100/200, outside still 0; sustained first-ring averages 0.69/1.07/1.43/2.00 per tap over 10/100/200/400 taps (bonus +10/+71/+89/+99% approaching the late ceiling), reference run (continuous taps, focus-mean aim, 85% roaming bounce hits) ~194 taps vs 255.3 old flat (~135 max Prism), early taps paying less and sustained streaks substantially more; the initial dot starts at 0.9px, grows slowly and only pops out as the ball at progress 14 (full size ~116); the ball has perspective — largest/fastest at the floor, shrinking and slowing as it is thrown up and away — and is a bonus extra interspersed with tapping the dot, never the primary earner, with no instruction text: a little glowing dot orbits the ball stepping 10% of a circle per counted tap, one more floating dot joining the circle per successful tap until ten ring the ball, and ten taps (one full orbit) rotate two big hoops in from off screen at the very top, nearly 50% of the width each, tilted ±18° in front; then catch it (tap-and-hold/drag, bright aim lines to both hoops, faint to the other dot) and throw up through each hoop — a scored hoop glows and disappears, both done the ball itself disappears for 20 taps (rings re-centre on the dot, tapping earns as normal), then it returns and the cycle repeats with hoops 20% smaller each time; flat bonus only (+0.25 progress per hoop, +0.12 direct hit on the other dot, no combo/streak/Shimmer, once per throw, rim clips deflect), a miss lands back into roaming; same soft-ceiling mechanics, Prism upgrades and Shimmer earning in the astral, rainforest, Caldera Minima and Tiny Temple tapper layers; wavefront speed 100px/s (faster again, back up from the 10px/s creep; ~2.1s for a full ¼-height path on an 844px phone), faint, starting virtually transparent and greyscale when alone and gaining colour and opacity as more ripples share the screen (full colour at 12 on screen), and the rings are never drawn or lit up by a ripple (display only via the owner ◎ rings toggle on the DEV/SYNC sidebar, drawn with the same gap-every-7.5%/2.5%-gap pattern; the sidebar also carries an always-visible FPS readout and an instant full-reset button, owner only). Streak merge: taps within the hold window combine into one ripple held at minimum radius, charging thickness/colour/brightness strongly but release speed only slightly (100→150px/s at full charge); the ripple is not visually linked to the border combo bar — instead the bar's height sets the hold window (350ms empty → 1600ms full, so a higher bar lets it build more) and the time before release is a bright shimmer dropping down the bar from its highest filled point (top centre at a full bar) to the bottom centre eight times as fast as the hold (eight passes per hold, 4× the previous two-pass drop, the last arriving at release), glowing brighter with an iridescent rainbow sheen line passing through it as it falls, rendered at display rate (cached static bar base, 1.25× backing store, static frames skipped); a fresh ripple starts with no frozen satellites however high the bar is, then a second ripple spawns frozen around the main one at 20 taps merged into its streak, collecting another every further 20, drawn up to 5 while scoring satellites count uncapped toward the frozen ceiling, travelling locked at fixed offsets on release.",
    scenes: [sc("circle", "Tiny circle / bouncy dot", "circle", "First contact in darkness; the dot swells orb-sized and bounces around the bottom half while a second dot grows from a pixel at the centre; 6 narration messages (lines 1–6) land in the red dot on fresh progress thresholds 1, 23, 44, 66, 88 and 110.",
      ["progress 1 · it's dark.", "progress 23 · why?", "progress 44 · do you see?",
       "progress 66 · in the distance?", "progress 88 · what is that?", "progress 110 · i can see."], "tap approach",
      { openingText: "it's dark.", parameters: narrationParameters })],
  },
  {
    id: "listening-room", title: "The Listening Room", area: "The Dark Room", stage: "Opening Approach",
    purpose: "The orb gains depth and a standard cube-shaped room in the distance fades in very slowly around it — orthogonal walls, no skew, no rotation.",
    scenes: [
      sc("orb", "Orb depth", "orb", "Progress 119–192 depth forming, 193–230 clear-orb dwell: flat circle becomes a shaded, rainbow-sparkling orb, camera walking-gait bob/sway only (no roll/rotation); 6 narration messages (lines 7–12) land in the orb on fresh progress thresholds 128, 140, 152, 164, 176 and 188.",
        ["progress 128 · it sparkles.", "progress 140 · it's so beautiful.", "progress 152 · can barely see it.",
         "progress 164 · it shimmers.", "progress 176 · as I approach.", "progress 188 · it pulses"], "tap approach",
        { openingText: "it sparkles.", parameters: narrationParameters }),
      sc("room", "Room lines", "room", "Diagonal room lines and planes fade in over the clear-orb dwell (progress 193–230) while the 2 transition narration messages (lines 13–14) land on fresh progress thresholds 206 and 220.",
        ["progress 206 · i now notice.", "progress 220 · i think I see it."], "tap approach",
        { openingText: "i now notice.", parameters: narrationParameters }),
    ],
  },
  {
    id: "podium-heart", title: "The Podium Heart", area: "The Dark Room", stage: "Opening Approach",
    purpose: "The orb transforms into a volumetric 3D heart (progress 231–288, complete 288); the podium rises progress 280–330 under a 42-progress upright dwell (289–330), then the heart lays flat over 20 progress (331–350) on the circular podium. 9 narration messages land across this podium sequence (progress 231–350).",
    scenes: [
      sc("clear-heart", "Clear heart", "clear-heart", "Heart transform (progress 231–288) into the clear upright dwell (289–330, 42 progress): beating and glimmering while the podium finishes rising (begun progress 280, fully risen progress 330); narration lines 15–20 land on fresh progress thresholds 234, 248, 262, 276, 294 and 312.",
        ["progress 234 · as I approach.", "progress 248 · i can see it.", "progress 262 · it's beating.",
         "progress 276 · i can see it.", "progress 294 · it's a heart.", "progress 312 · what is this?"], "tap approach",
        { openingText: "as I approach.", parameters: narrationParameters }),
      sc("mid-pitch", "Mid-pitch lay-down", "mid-pitch", "Lay-down, progress 331–350 (20 progress): the same 3D heart pitches backward — no sideways roll, no 2D swap; walking gait eases out; narration lines 21–23 land on fresh progress thresholds 326, 338 and 348.",
        ["progress 326 · i don't understand.", "progress 338 · it lays atop", "progress 348 · a strange podium."], "tap approach",
        { openingText: "i don't understand.", parameters: narrationParameters }),
      sc("laid-down", "Laid-down approach", "laid-down", "Laid-down final approach, progress 351–360: flat on its back on the podium, apex toward camera; camera steady; narration line 24 lands on fresh progress 356.",
        ["progress 356 · look closer.", "Final approach (351–360)", "Top-down ILY follows"], "tap approach",
        { openingText: "look closer.", parameters: narrationParameters }),
      sc("ily", "Top-down ILY", "ily", "Camera ascends overhead; podium top is a true circle; ILY held, then tap.",
        ["Camera to top-down", "ILY appears", "Tap to explode"], "tap"),
    ],
  },
  {
    id: "rainbow-bloom", title: "The Rainbow Bloom", area: "The Dark Room", stage: "Revelation",
    purpose: "Psychedelic explosion expands outward from the heart through a bright centre into white, then the formal text.",
    scenes: [
      sc("explosion", "Psychedelic explosion", "explosion", "WebGL fractal/kaleidoscope colour begins at the heart centre and its wavefront expands radially outward across the screen, no black disc; canvas fallback confined the same way.",
        ["Colour emanates from the heart and expands outward", "Blooms white"], "timed", { tone: "ecstatic", palette: "rainbow" }),
      sc("white", "Solid white", "white", "A held white Beat, twice as long as before (1.1s).", ["White"], "timed"),
      sc("really", "I really do", "really", "Formal serif words fade in one at a time on white, hold complete, then noisy surgery fade.",
        ["Words fade in one at a time", "Complete phrase holds", "Text fades out"], "timed"),
    ],
  },
  {
    id: "operating-theatre", title: "The Operating Theatre", area: "The Dark Room", stage: "Surgery",
    purpose: "Anatomical heart surgery in exact tool order; the selected tool shows at her press point.",
    scenes: [
      sc("surgery-fade", "Noisy surgery fade", "surgery-fade", "Noise curve fades the theatre in.", ["Noise rises", "Theatre resolves"], "timed"),
      sc("surgery-scalpel", "Surgery: scalpel", "surgery-scalpel", "Take the scalpel from the tray.", ["Select scalpel"], "tool select"),
      sc("surgery-trace", "Surgery: trace", "surgery-trace", "Trace the incision; scalpel follows her finger at the press point.", ["Trace seam"], "trace"),
      sc("surgery-forceps", "Surgery: forceps", "surgery-forceps", "Take the forceps.", ["Select forceps"], "tool select"),
      sc("surgery-position", "Surgery: position", "surgery-position", "Tap the heart twice to position forceps; tool shows at each press.", ["Tap", "Tap again"], "tap"),
      sc("surgery-longpress", "Surgery: long-press", "surgery-longpress", "Hold forceps open; tool held at press point while heart opens.", ["Long-press"], "long-press"),
      sc("surgery-tweezers", "Surgery: tweezers", "surgery-tweezers", "Find the white dot; take tweezers.", ["Select tweezers"], "tool select"),
      sc("surgery-tap-heart", "Surgery: tap heart", "surgery-tap-heart", "Tap heart, avoiding black; tweezers at press point.", ["Tap heart"], "tap"),
      sc("surgery-dot", "Surgery: white dot", "surgery-dot", "Touch only the white dot; extraction into astral space.", ["Touch dot"], "precision tap"),
    ],
  },
  {
    id: "astral-plane", title: "The Astral Plane", area: "The Astral Interior", stage: "Astral Navigation",
    purpose: "A 160-tap astral journey comparable to Stages 1+2: drift, constellation clusters, starfield approach, the first fork (rose/memory vs pearl/quiet), chosen branch, merge to the tiny planet. Space FX: tapping a star bursts stardust (grains + diffraction sparkles, branch-tinted, scaling with tap rate and combo) and launches orbital rings with moonlets — extra rings collect one per 20 consecutive correct taps up to 5 extra (fresh streak starts on one ring); a wrong star flares dull red and breaks the streak. Ambient: drifting nebula wisps, cosmic dust, comets, twin pulsar beams from the destination star, a light pulse travelling the trail, diffraction spikes and orbiting moonlets on the target star.",
    loc: "stars",
    scenes: [
      sc("astral-drift", "Entry drift", "astral",
        "18 pulsing drift stars arc across the dark; each tap grows the trail and shifts parallax. Learning the heartbeat pulse.",
        ["Drift stars 1–18", "Trail grows"], "constellation navigation", { openingText: "follow the heartbeat" }),
      sc("astral-clusters", "Constellation clusters", "astral-clusters",
        "6 clusters × 6 stars in heartbeat-pulse order among dim decoys; route lines draw cluster by cluster.",
        ["Clusters 1–6", "Pulse order"], "constellation navigation"),
      sc("astral-approach", "Starfield approach", "astral-approach",
        "30 approach stars spiral inward as the destination star brightens and parallax streaks rush past.",
        ["Spiral inward", "Destination brightens"], "tap approach"),
      sc("astral-fork", "The first fork (Crossroad)", "astral-fork",
        "ILY's first genuine fork at tap 85: rose/memory route (blooming petal-stars) or pearl/quiet route (pearls on expanding rings). Both merge at the tiny planet house; choice persists and is journal-logged.",
        ["Two ways home", "Choose rose or pearl"], "crossroad choice",
        { routeType: "crossroad", branches: ["astral-rose", "astral-pearl"] }),
      sc("astral-rose", "Rose route (branch)", "astral-rose",
        "50 blooming petal-stars on an opening spiral; memory fragments, the question “which memory do you carry home?”, reward: a rose memory for the house.",
        ["Petal blooms 1–50", "Memory question", "Rose reward"], "branch navigation",
        { fromDestination: "astral-plane", toDestination: "planet-house", routeType: "crossroad" }),
      sc("astral-pearl", "Pearl route (branch)", "astral-pearl",
        "50 pearls on 5 expanding concentric rings; quiet fragments, the question “what quiet wish do you carry home?”, reward: a pearl wish for the house.",
        ["Pearl rings 1–50", "Wish question", "Pearl reward"], "branch navigation",
        { fromDestination: "astral-plane", toDestination: "planet-house", routeType: "crossroad" }),
      sc("astral-merge", "Merge · tiny-planet approach", "astral-merge",
        "Routes agree again: 24 orbit stars while the destination resolves into the tiny planet and little house.",
        ["Orbit stars 1–24", "Planet resolves", "House glows"], "tap approach"),
    ],
  },
  {
    id: "planet-house", title: "Tiny Planet House", area: "The Astral Interior", stage: "Astral Navigation",
    purpose: "A little house on a tiny planet; entering opens the Heart-Seed room, then the Kafka house. The unchosen fork branch is revisit-able from the astral star map before entering. Surgery completion is the first checkpoint: the Astral Plane is the first star navigable from the star map (dim/locked before), returning her to saved astral progress.",
    loc: "house",
    scenes: [sc("planet-house-entry", "Planet house entry", "planet", "Tap the little house to go inside (tap 160).",
      ["House glows", "Enter"], "tap")],
  },
  {
    id: "heart-seed", title: "The Heart-Seed", area: "Inside the Heart", stage: "The Nested World",
    purpose: LOCATIONS.find((l) => l.id === "seed")!.blurb, loc: "seed",
    scenes: beatScenes("seed", "garden"),
  },
  {
    id: "kafka-house", title: "The Kafka House", area: "Inside the Tiny House", stage: "The Nested World",
    purpose: "Non-Euclidean domestic absurdity, cute not cruel: permit door, forced perspective, Ames room, Necker landing, Penrose stairs, transforming room, and a corridor that loops to the same room changed. Window star visible in every room.",
    loc: "house",
    scenes: [
      sc("house-permit", "The Permit Door", "house-permit", "Form 27-B/6, stamp, door. Bureaucracy, but loving.", ["Take form", "Stamp it", "Door opens"], "tap sequence"),
      sc("house-perspective", "Forced Perspective", "house-perspective", "Tap the key: apparent size becomes real until it fits the outline.", ["Key grows ×3", "Key fits", "Door"], "perspective illusion"),
      sc("house-ames", "The Ames Room", "house-ames", "Flip the slanted corner twice until both figures are equal.", ["Flip", "Equal", "Door"], "perspective illusion"),
      sc("house-necker", "The Necker Landing", "house-necker", "Flip the ambiguous cube until the pink corner meets the door.", ["Flip cube ×2", "Corner aligns", "Door"], "ambiguous geometry"),
      sc("house-penrose", "Penrose Stairs", "house-penrose", "Four glowing steps, always ascending, back where you started one floor up.", ["Steps 1–4", "Landing door"], "impossible geometry"),
      sc("house-transform", "The Transforming Room", "house-transform", "Rotate, reflect, shear the shape into its silhouette.", ["Rotate", "Reflect", "Shear", "Door"], "geometric transformation"),
      sc("house-loop", "The Same Room, Again", "house-loop", "The corridor loops; spot the one detail that changed.", ["Spot flipped heart", "Door"], "non-Euclidean loop",
        { fromDestination: "kafka-house", toDestination: "kafka-house", routeType: "threshold" }),
    ],
  },
  {
    id: "lab", title: "The Lab", area: "End of the Tiny House", stage: "The Nested World",
    purpose: "Terrarium rainforest and shrink ray. Discover, prepare, calibrate ×3, aim ×2, fire, enter — the ray cannot fire early or strand her.",
    loc: "house",
    scenes: [sc("lab", "Lab · shrink ray", "lab", "Prepare and fire the shrink ray at the leaf door.",
      ["Discover terrarium", "Prepare", "Calibrate ×3", "Aim ×2", "Fire", "Enter"], "tap sequence")],
  },
  {
    id: "terrarium", title: "Terrarium Rainforest", area: "Inside the Glass", stage: "The Nested World",
    purpose: "Scale transition: the lab grows enormous; layered canopy, rain, mist, giant leaves, fireflies, path to the garden gate.",
    loc: "garden",
    scenes: [sc("terrarium", "Terrarium rainforest", "terrarium", "Follow three firefly lights to the garden gate.",
      ["Fireflies ×3", "Garden gate"], "tap path")],
  },
  {
    id: "wonderland", title: "Wonderland", area: "Down the Rabbit Hole", stage: "The Nested World",
    purpose: "Abstract psychedelic tapper between the Terrarium Rainforest and Caldera Minima (Dayne, rebuilt at astral quality): deep colour fields, warped tunnel rings, spiral dot arms, contour ribbons, wireframe shards, radial streaks and dust, a destination core opening into a petal rose-window, and a Cheshire grin made of gradient light to follow. Palette and geometry morph continuously — violet/cyan falling, teal/gold orbiting, rose/gold/green blooming. 90 progress — down the rabbit hole 0–30, the mad tea party 30–60, the queen's garden 60–90. Same rings/bonus/Prism/Shimmer as every tapper layer; progress persists (house_journey.wonderland_hundredths + local), reload resumes, anyone already into Caldera is grandfathered past it.",
    scenes: [sc("wonderland", "Wonderland tapper", "wonderland", "Follow the Cheshire grin through Wonderland.",
      ["Down the rabbit hole", "Mad tea party", "Queen's garden"], "tap approach")],
  },
  {
    id: "garden", title: "The Enchanted Garden", area: "Inside the Heart", stage: "Organ Zones & House",
    purpose: LOCATIONS.find((l) => l.id === "garden")!.blurb, loc: "garden",
    scenes: [sc("garden", "Brain-flower garden", "garden", "Vines, petals, brain-flower memory pairs.",
      ["Wake buds", "Match pairs, petals fall", "Tune machine"], "memory / vine / rhythm"),
      ...beatScenes("garden", "garden")],
  },
  {
    id: "lungs", title: "The Breathing Ocean", area: "Inside the Heart", stage: "Organ Zones & House",
    purpose: LOCATIONS.find((l) => l.id === "lungs")!.blurb, loc: "lungs",
    scenes: [sc("lungs", "Ocean lungs", "lungs", "Breathe with the tide.", ["Inhale", "Exhale"], "breathing")],
  },
  {
    id: "house", title: "The Tiny House Interior", area: "Inside the Heart", stage: "Organ Zones & House",
    purpose: LOCATIONS.find((l) => l.id === "house")!.blurb, loc: "house",
    scenes: [sc("house", "Tiny house interior", "house", "Listening room and quiet rooms; window star watches.",
      ["Trace lights", "Window star → star map"], "trace"), ...beatScenes("house", "house")],
  },
  {
    id: "kaleidoscope", title: "Kaleidoscope Rooms", area: "Inside the Heart", stage: "Organ Zones & House",
    purpose: LOCATIONS.find((l) => l.id === "kaleidoscope")!.blurb, loc: "kaleidoscope",
    scenes: [sc("eyes", "Kaleidoscope eyes", "eyes", "Align the pink heart in the golden ring; colour ordering.",
      ["Turn kaleidoscope", "Order colours"], "alignment"), ...beatScenes("kaleidoscope", "eyes")],
  },
  {
    id: "stomach", title: "The Butterfly Cave", area: "Inside the Heart", stage: "Organ Zones & House",
    purpose: LOCATIONS.find((l) => l.id === "stomach")!.blurb, loc: "stomach",
    scenes: [sc("stomach", "Stomach butterflies", "stomach", "Feed butterflies favourite-things answers.",
      ["Choose", "Butterflies gather"], "choice")],
  },
  {
    id: "spine", title: "Spine Zone", area: "Inside the Heart", stage: "Organ Zones & House",
    purpose: "Planned organ zone, not built yet.", planned: true,
    scenes: [sc("spine", "Spine zone (planned)", "garden", "Planned Scene.", ["—"], "planned", { planned: true })],
  },
  {
    id: "reef", title: "The Pink Reef", area: "Inside the Heart", stage: "Reef, Memories & Coupons",
    purpose: LOCATIONS.find((l) => l.id === "reef")!.blurb, loc: "reef",
    scenes: [sc("reef", "Reef", "reef", "Pop bubbles, catch coupon fireflies.",
      ["Pop bubbles", "Catch fireflies"], "tap"), ...beatScenes("reef", "reef")],
  },
  {
    id: "memories", title: "Memory Constellation", area: "Inside the Heart", stage: "Reef, Memories & Coupons",
    purpose: "Photo fragments assemble into memories; deepest chamber deliberate-open only.",
    scenes: [sc("memories", "Memory constellation", "memories", "Assemble fragments; gated photos.",
      ["Gather fragments", "Assemble", "Deliberate open (deepest)"], "assemble")],
  },
  {
    id: "coupons", title: "Coupon Tree", area: "Inside the Heart", stage: "Reef, Memories & Coupons",
    purpose: "IOU coupons bloom, redeem now/later, raincheck without guilt.",
    scenes: [sc("coupons", "Coupon tree", "coupons", "Redeem or raincheck coupons.",
      ["Pick coupon", "Now / later / raincheck"], "choice")],
  },
  {
    id: "star-meadow", title: "The Star Meadow", area: "Inside the Heart", stage: "Finale",
    purpose: LOCATIONS.find((l) => l.id === "stars")!.blurb, loc: "stars",
    scenes: beatScenes("stars", "astral"),
  },
  {
    id: "endless-garden", title: "Finale / Endless Garden", area: "Inside the Heart", stage: "Finale",
    purpose: "The whole picture, then a garden that keeps growing forever and always.",
    scenes: [sc("finale", "Finale/endless garden", "finale", "Final message, grow-back flowers and notes, endless questions.",
      ["Finale message", "Grow back", "Wander by star map"], "open play")],
  },
];

/** Stage order is the order Stages first appear in DESTINATIONS. */
export const STAGE_ORDER: string[] = [...new Set(DESTINATIONS.map((d) => d.stage))];

export interface Stage2AuditBeat {
  scene: string;
  beat: string;
  minimumActions: number;
  variableActions: string;
  timing: string;
  implemented: string;
}

/**
 * Stage 2 audit, checked against the live Intro phase machine.
 * Stage 1 is Opening Approach; Stage 2 is Revelation, containing the
 * single Rainbow Bloom Destination and its three timed Scenes.
 * The one entry tap belongs to Stage 1's Top-down ILY Beat and is
 * therefore counted separately from actions inside Stage 2.
 */
export const STAGE_2_AUDIT = {
  stageNumber: 2,
  stageName: "Revelation",
  area: "The Dark Room",
  destination: "The Rainbow Bloom",
  entryGate:
    "Complete Opening Approach progress, wait for the 1.8s camera move (0.9s reduced motion) plus the minimum 2s ILY hold, then make the separate Top-down ILY tap. Early taps are ignored with no penalty.",
  entryTapCountedInStage: 0,
  entryTapToEnter: 1,
  completionGate:
    "After “I really do” has run 6.4s, the phase machine automatically enters surgeryFade — Stage 3 (Surgery), first Scene “Noisy surgery fade” (4s). No tap or choice gates completion.",
  nextStage: "Surgery",
  minimumActionsInsideStage: 0,
  minimumActionsIncludingEntryTap: 1,
  // 2.3 explosion + 1.1 white (doubled from 0.55) + 6.4 really
  // (3 words, slow 1.6s fades on a 0.7s stagger + 1.4s hold +
  // 2.0s slow fade-out; about 20% faster than the old 8.2s).
  normalDurationSeconds: 9.8,
  reducedMotionDurationSeconds: 8.7,
  failureRetry:
    "No failure state, retry, death, progress loss or extra required tap exists in Stage 2. Taps during explosion/white/really have no gameplay effect and are excluded from tap-combo. Reloading after approach completion resumes in Surgery, so Revelation is bypassed rather than replayed; it is not a completion blocker.",
  authoredVsImplemented:
    "All three authored Scenes and six Beats are implemented in the live Intro phase machine. Built-in Scene refinements are metadata only and do not alter these timed phases. Connector/Crossroad records only play on star-map travel between mapped world locations, so draft/ready/requested/accepted records around Rainbow Bloom do not insert into or block this intro path.",
  beats: [
    {
      scene: "Psychedelic explosion",
      beat: "Colour emanates from the heart and expands outward",
      minimumActions: 0,
      variableActions: "None; extra taps ignored",
      timing: "Starts immediately on the separate ILY entry tap; fractal colour begins at the heart centre and the reveal wavefront travels radially outward (past the farthest corner by 65% of the phase), WebGL shader or equally confined canvas fallback",
      implemented: "explode phase, radial wavefront reveal",
    },
    {
      scene: "Psychedelic explosion",
      beat: "Blooms white",
      minimumActions: 0,
      variableActions: "None; extra taps ignored",
      timing: "White bloom expands outward from the heart; explosion completes at 2.3s (1.2s reduced motion), then white. Explosion duration unchanged",
      implemented: "explode → white timer",
    },
    {
      scene: "Solid white",
      beat: "White",
      minimumActions: 0,
      variableActions: "None; extra taps ignored",
      timing: "Held 1.1s (doubled from 0.55s)",
      implemented: "white phase",
    },
    {
      scene: "I really do",
      beat: "Words fade in one at a time",
      minimumActions: 0,
      variableActions: "None; extra taps ignored",
      timing: "I fades in 0–1.6s, really 0.7–2.3s, do 1.4–3.0s — slow 1.6s fades overlapping on a 0.7s stagger, each word in its final phrase position",
      implemented: "really phase, per-word alpha",
    },
    {
      scene: "I really do",
      beat: "Complete phrase holds",
      minimumActions: 0,
      variableActions: "None; extra taps ignored",
      timing: "Complete phrase holds at full opacity 3.0–4.4s (1.4s)",
      implemented: "really phase",
    },
    {
      scene: "I really do",
      beat: "Text fades out",
      minimumActions: 0,
      variableActions: "None; extra taps ignored",
      timing: "Fades out slowly 4.4–6.4s (2.0s); completion at 6.4s into the gradual blurry surgery fade",
      implemented: "really → surgeryFade timer",
    },
  ] satisfies Stage2AuditBeat[],
} as const;

export interface Stage3AuditBeat {
  scene: string;
  beat: string;
  actionType: string;
  minimumActions: number;
  variableActions: string;
  gate: string;
  implemented: string;
}

/**
 * Stage 3 audit — the next zone after Revelation — checked against
 * the live Intro surgery state machine. Stage 3 is Surgery, in
 * The Dark Room, at the single Operating Theatre Destination: nine
 * authored Scenes / eleven Beats, implemented as the timed
 * surgeryFade phase plus eight surgery stages in exact order
 * (scalpel → trace → forceps → position → longpress → tweezers →
 * tapHeart → dot). Minimum successful completion is 9 actions:
 * 7 taps + 1 trace drag + 1 long-press, including exactly 2
 * forceps-positioning heart taps.
 */
export const STAGE_3_AUDIT = {
  stageNumber: 3,
  stageName: "Surgery",
  area: "The Dark Room",
  destination: "The Operating Theatre",
  entryGate:
    "Automatic: Revelation's “I really do” completes (6.4s) into surgeryFade, the 4s “Noisy surgery fade” Scene (noise curve, white overlay lifting, blur shifting into focus), then the surgery phase at stage scalpel. No action gates entry. Reload/resume with approach progress already complete jumps straight to surgery stage scalpel, bypassing Revelation and the fade; it is not a completion blocker.",
  completionGate:
    "Touch only the white dot in the final Scene: stage done, total failures and deaths cleared, opening phase (2.3s, extracted dot expands) into the astral phase — Stage 4, Astral Navigation, Destination The Astral Plane. No other tap or choice gates completion.",
  nextStage: "Astral Navigation",
  minimumActions: 9,
  minimumTaps: 7,
  minimumTraceDrags: 1,
  minimumLongPresses: 1,
  forcepsPositioningHeartTaps: 2,
  keyboardMinimumActions: 12,
  failureRetry:
    "Any wrong tool, wrong order, off-the-line trace stroke (once per stroke), premature long-press, black-interior tap or non-dot heart tap in the final Scene registers a failure. First failure in an attempt: rapid heartbeat for 6s (ECG period ≈0.42s, stronger pulse, hint shown), stage and partial progress (incision, forceps position) kept, so it costs the failed action plus repeating the correct one only where the stage did not advance. Second failure in the same attempt: dying/flatline 2.45s, deaths +1, surgery fully reset, and the full Opening Approach restarts under triple-30 decay with narration decay A — so completion then costs the compressed approach progress, the ILY entry tap, Revelation, the 4s fade and all 9 surgery actions again. Total failures and deaths persist in localStorage until a successful extraction clears both.",
  bloodHints:
    "Blood hints are cumulative across attempts: none for the first total failure; from the second total failure, one more scrawl is shown in surgery (count = min(9, totalFailures − 1), so all 9 at 10+ total failures). They are not a numbered instruction list: each of the 9 sequence slots is a blood-drawn symbol (scalpel, seam, forceps, I/II, hold, white-dot-in-black, tweezers, heart-not-black, only-the-dot) with fragmented variant wordings in three clarity tiers — cryptic while under 5 show, hinting at 5–7, explicit at 8–9 — picked from a per-run seed that deaths reshuffle, so repeats differ. Slot 6 (find the white dot) is an observation inside the tweezers Scene, not a separate required action. Hints clear only on successful extraction. Diegetic guidance alongside: the next tray tool (scalpel, then forceps, then tweezers) and the seam catch an occasional travelling glint; selecting forceps shows I and II circles either side of the heart for the two positioning taps (I checks after the first, both resolve after the second); then a soft blur over the heart alternates focus sides every 650ms — the long-press threshold — until the hold opens her, pausing on a failure's rapid heartbeat. Reduced motion: glints rarer/softer/stationary, blur opacity-only at the same cadence.",
  persistence:
    "Surgery stage itself is not persisted: reload/resume with approach progress complete restarts at stage scalpel (the 4s fade is skipped), so mid-surgery progress (incision, forceps position, open heart) is lost and the 9 actions must be redone — unless she taps the tiny skip dot, which leaves the intro for her current saved Beat. Total failures, deaths and approach progress persist in localStorage (failures/deaths capped at 30) and approach progress also server-side; blood hints derive from persisted total failures. Successful extraction clears failures and deaths. A fresh device starts surgery clean, with no blood hints.",
  recordsNote:
    "Built-in Scenes are the nine above. Saved Scene refinements (scene:surgery-*) are owner metadata only. Connector/Crossroad/puzzle records (requested/draft/ready/accepted) only ever play on App star-map travel between mapped world locations; The Operating Theatre has no mapped location, so no saved record inserts into, reorders or blocks Riss's surgery path. Riss's client only ever receives accepted records anyway; drafts/requested/ready are owner-only.",
  authoredVsImplemented:
    "All nine authored Scenes and eleven Beats are implemented in the live Intro phase machine, in the authored order, with the authored tool order enforced. The nine blood-hint slots mirror the sequence but split “find the white dot” out as its own scrawl, so hints (9) ≠ required actions (9 by coincidence of counting: 7 taps + trace + long-press); presentation is scrawled symbols/fragments with per-run variant wording, not an authored list. Built-in Scene refinements are metadata only. Connector/Crossroad records only play on star-map travel between mapped world locations; The Operating Theatre is not a star-map location, so draft/requested/ready/accepted records touching it never insert into, reorder or block Riss's surgery path.",
  beats: [
    {
      scene: "Noisy surgery fade",
      beat: "Noise rises → Theatre resolves",
      actionType: "timed (no action)",
      minimumActions: 0,
      variableActions: "None; heart/tool buttons not yet live",
      gate: "4s timer from Revelation completion, then surgery stage scalpel",
      implemented: "surgeryFade phase",
    },
    {
      scene: "Surgery: scalpel",
      beat: "Select scalpel",
      actionType: "tap (tool select)",
      minimumActions: 1,
      variableActions: "Wrong tool or heart tap = failure; repeat until scalpel chosen",
      gate: "Scalpel selected → trace",
      implemented: "stage scalpel → trace",
    },
    {
      scene: "Surgery: trace",
      beat: "Trace seam",
      actionType: "trace / drag (press + move along seam)",
      minimumActions: 1,
      variableActions: "1 drag following the seam to ≥98% incision (a press at the seam's end also completes); repeated seam taps add ≥0.18 incision each, so ≤6 taps; keyboard activation adds 0.25, so 4 presses. Pressing inside the heart away from the seam fails once per stroke; any tool select fails",
      gate: "Incision ≥0.98 → forceps",
      implemented: "stage trace, advanceIncision",
    },
    {
      scene: "Surgery: forceps",
      beat: "Select forceps",
      actionType: "tap (tool select)",
      minimumActions: 1,
      variableActions: "Wrong tool or heart tap = failure",
      gate: "Forceps selected, position reset to 0 → position",
      implemented: "stage forceps → position",
    },
    {
      scene: "Surgery: position",
      beat: "Tap → Tap again",
      actionType: "tap (heart) ×2",
      minimumActions: 2,
      variableActions: "Exactly 2 heart taps position the forceps (0→1→2), cued by I / II circles either side of the heart shown on forceps select (I fills/checks after tap 1, both resolve after tap 2, never blocking taps); taps outside the heart are ignored, re-selecting forceps only hints, wrong tool or premature long-press = failure",
      gate: "Forceps position reaches 2 → longpress",
      implemented: "stage position, forcepsPosition 0→1→2",
    },
    {
      scene: "Surgery: long-press",
      beat: "Long-press",
      actionType: "long-press (≥650ms hold)",
      minimumActions: 1,
      variableActions: "Hold the heart still (≤14px drift) or long-press the forceps tool, cued by a soft blur over the heart alternating focus every 650ms (the threshold; pauses during failure rapid heartbeat, stops on open); short heart taps only hint, wrong tool = failure. Keyboard activation opens directly",
      gate: "Heart opens (openTarget 1) → tweezers",
      implemented: "stage longpress → tweezers, openHeart",
    },
    {
      scene: "Surgery: tweezers",
      beat: "Select tweezers",
      actionType: "tap (tool select)",
      minimumActions: 1,
      variableActions: "Wrong tool, heart tap or early white-dot tap = failure; the white dot is visible from this Scene (blood slot 6)",
      gate: "Tweezers selected → tapHeart",
      implemented: "stage tweezers → tapHeart",
    },
    {
      scene: "Surgery: tap heart",
      beat: "Tap heart",
      actionType: "tap (heart, avoiding black)",
      minimumActions: 1,
      variableActions: "Tap must land in the heart but outside the black interior ellipse (and >30px from the dot); black tap, early dot tap or wrong tool = failure",
      gate: "Clean heart tap → dot",
      implemented: "stage tapHeart → dot",
    },
    {
      scene: "Surgery: white dot",
      beat: "Touch dot",
      actionType: "precision tap (white dot)",
      minimumActions: 1,
      variableActions: "Only the 56px white-dot target completes; any other heart tap or wrong tool = failure",
      gate: "Dot touched → done, opening 2.3s → Astral Navigation",
      implemented: "stage dot → done, opening phase",
    },
  ] satisfies Stage3AuditBeat[],
} as const;

export interface StageAuditBeat {
  /** Fork branch this row belongs to; branch rows are alternatives —
      totals count the shared rows plus ONE branch, never both. */
  branch?: "rose" | "pearl";
  destination: string;
  scene: string;
  beat: string;
  actionType: string;
  minimumActions: number;
  minimumTaps: number;
  variableActions: string;
  gate: string;
  implemented: string;
}

const stage4Beats = [
  {
    destination: "The Astral Plane", scene: "Entry drift",
    beat: "Drift stars 1–18 · trail grows",
    actionType: "tap (pulsing drift star) ×18", minimumActions: 18, minimumTaps: 18,
    variableActions: "Each tap connects the next drift star, grows the trail and shifts parallax/nebula. No decoys here; optional map/sound taps never count. Skip dot (1 tap) still bypasses the whole intro to her saved Beat.",
    gate: "Tap 18 → constellation clusters",
    implemented: "astralJourney drift segment, tapAstralTarget, step 0→18",
  },
  {
    destination: "The Astral Plane", scene: "Constellation clusters",
    beat: "Clusters 1–6 · pulse order",
    actionType: "tap (cluster star) ×36", minimumActions: 36, minimumTaps: 36,
    variableActions: "6 clusters × 6 stars in heartbeat-pulse order among 5 dim decoys per star. Decoy tap = +1 attempt, dims, hints strengthen (≥2 guide line, ≥4 next tap numbered); progress never resets, no death/lockout. Decoys never count toward the minimum.",
    gate: "Tap 54 → starfield approach",
    implemented: "clusters segment, astralDecoyPositions, step 18→54",
  },
  {
    destination: "The Astral Plane", scene: "Starfield approach",
    beat: "Spiral inward · destination brightens",
    actionType: "tap (approach star) ×30", minimumActions: 30, minimumTaps: 30,
    variableActions: "Golden-angle spiral targets draw nearer the destination star; parallax streaks and nebula shift every tap. Fork arcs fade in over the last approach taps.",
    gate: "Tap 84 → the first fork",
    implemented: "approach segment, step 54→84",
  },
  {
    destination: "The Astral Plane", scene: "The first fork (Crossroad)",
    beat: "Two ways home · choose rose or pearl",
    actionType: "choice tap ×1 (tap 85)", minimumActions: 1, minimumTaps: 1,
    variableActions: "Rose/memory (petals, remembering) left or pearl/quiet (quiet, held gently) right — diegetic routes, not a menu. Neither is wrong; both merge at the house with equal 50-tap branches. Choice persists locally + server-side and is journal-logged; it cannot be un-chosen on the main path, but the other route is revisit-able from the star map after reaching the house.",
    gate: "Tap 85 → chosen branch",
    implemented: "tapFork, fork persisted via saveAstralJourney",
  },
  {
    branch: "rose" as const,
    destination: "The Astral Plane", scene: "Rose route (branch)",
    beat: "Petal blooms 1–50 · memory question · rose reward",
    actionType: "tap (blooming petal-star) ×50", minimumActions: 50, minimumTaps: 50,
    variableActions: "Opening-spiral blooms with petal scenery and memory fragments; mid-branch question “which memory do you carry home?” (flavour — continuing is the answer, no extra tap); decoys as clusters. Reward at merge: a rose memory for the house.",
    gate: "Tap 135 → merge",
    implemented: "branchPosition(rose), step 85→135, reward set",
  },
  {
    branch: "pearl" as const,
    destination: "The Astral Plane", scene: "Pearl route (branch)",
    beat: "Pearl rings 1–50 · wish question · pearl reward",
    actionType: "tap (ring pearl) ×50", minimumActions: 50, minimumTaps: 50,
    variableActions: "Pearls on 5 expanding concentric rings with quiet blue scenery and wish fragments; mid-branch question “what quiet wish do you carry home?”; decoys as clusters. Reward at merge: a pearl wish for the house. Exactly the rose branch's tap count.",
    gate: "Tap 135 → merge",
    implemented: "branchPosition(pearl), step 85→135, reward set",
  },
  {
    destination: "The Astral Plane", scene: "Merge · tiny-planet approach",
    beat: "Orbit stars 1–24 · planet resolves · house glows",
    actionType: "tap (orbit star) ×24", minimumActions: 24, minimumTaps: 24,
    variableActions: "Both routes merge: orbit targets circle the resolving tiny planet as the house appears and glows. Branch reward is carried visibly in hint/star-map text.",
    gate: "Tap 159 → house ready",
    implemented: "merge segment, step 135→159, planet resolve",
  },
  {
    destination: "Tiny Planet House", scene: "Planet house entry",
    beat: "Enter",
    actionType: "tap (little house) ×1 (tap 160)", minimumActions: 1, minimumTaps: 1,
    variableActions: "One tap. Before entering she may open the star map and revisit either fork route (50 taps each, optional, never counted in the minimum); revisits persist and journal-log.",
    gate: "entering phase 1.5s → intro done → Stage 5, The Nested World",
    implemented: "tapAstral step 159→160 → entering → onDone/finishIntro",
  },
] satisfies StageAuditBeat[];

/** Shared rows + ONE branch (branch rows are alternatives). */
const stage4Minimum = (key: "minimumActions" | "minimumTaps") =>
  stage4Beats.filter((b) => !b.branch).reduce((n, b) => n + b[key], 0) +
  Math.max(
    stage4Beats.filter((b) => b.branch === "rose").reduce((n, b) => n + b[key], 0),
    stage4Beats.filter((b) => b.branch === "pearl").reduce((n, b) => n + b[key], 0),
  );

/**
 * Stage 4 audit — Astral Navigation expanded to a 160-tap journey
 * (18+36+30+1 fork+50 branch+24+1 house) on either branch of ILY's
 * first fork, comparable in time to Stages 1+2 combined. Two
 * Destinations, 8 built-in Scenes (incl. Crossroad + 2 branch Scenes),
 * 8 Beat rows (2 are branch alternatives). Totals count shared rows
 * plus one branch.
 */
export const STAGE_4_AUDIT = {
  stageNumber: 4,
  stageName: "Astral Navigation",
  area: "The Astral Interior",
  destinations: ["The Astral Plane", "Tiny Planet House"],
  destinationIds: ["astral-plane", "planet-house"],
  sceneIds: ["astral-drift", "astral-clusters", "astral-approach", "astral-fork", "astral-rose", "astral-pearl", "astral-merge", "planet-house-entry"],
  entryGate:
    "Automatic from Stage 3: touching the white dot runs the 2.3s opening into the astral phase at her persisted journey step (0 fresh). Reload/return with journey progress and approach complete resumes directly in the astral phase — never back through Surgery. The tiny skip dot (1 tap) bypasses the intro to her current saved Beat, so Stage 4 is never a hard blocker.",
  completionGate:
    "159 counted taps to the tiny planet house (fork choice at tap 85, either branch), then tap the house (tap 160): 1.5s entering, intro finishes, approach progress resets, Stage 5 begins at her current saved Beat.",
  nextStage: "The Nested World",
  routeStars: 159,
  decoyStars: 5,
  forkStep: 84,
  branchTaps: 50,
  roseMinimumTaps: 160,
  pearlMinimumTaps: 160,
  minimumActions: stage4Minimum("minimumActions"),
  minimumTaps: stage4Minimum("minimumTaps"),
  failureRetry:
    "No failure state, death, timer or progress loss on either branch. Decoy taps (clusters/branch/revisit) only increment attempts, dim briefly, vibrate and strengthen hints (≥2 guide line to the pulsing star, ≥4 next tap numbered). Expected taps = 160 + decoy taps + optional map/sound/revisit taps; wrong/optional taps never count toward the 160 minimum.",
  persistence:
    "Journey step, fork choice, attempts, branch reward and revisits persist locally every tap (ily-astral-journey; legacy ily-astral-nav migrates: done → house-ready step 159, partial stars → cluster segment) and server-side at milestones/fork/merge/house via saveAstralJourney (monotonic, fork immutable, journal-logged). Reload resumes in astral at the exact step. Restart-opening replay keeps journey/fork/rewards; only owner Reset-everything (resetWorld + local clear) erases them. Fresh device with server progress resumes from the server copy.",
  recordsNote:
    "Built-in Scenes are the eight above, including the Crossroad and both branch Scenes with Routes astral-plane → planet-house; the astral star map shows fork-rose/fork-pearl nodes merging at the house, and the unchosen branch is revisit-able there after reaching the house (wired, 50 taps, persisted + journal-logged). Saved connector/crossroad/puzzle records still never insert into this required path; Riss only receives accepted records.",
  authoredVsImplemented:
    "Authored and implemented agree: one continuous astral screen whose scenery, geometry and palette change per segment/branch (drift arc, cluster constellations, inward spiral, fork arcs, rose petal spiral vs pearl rings, merge orbit, planet/house). Branch question/reward are flavour carried into hint, star-map and journal text — no extra answer tap, so accounting stays exact.",
  beats: stage4Beats,
} as const;

const stage5Beats = [
  {
    destination: "The Heart-Seed", scene: "Beat 1 Scene · A heart, waiting",
    beat: "Tap the heart in time with its beat — five gentle taps.",
    actionType: "tap (heart) ×5", minimumActions: 5, minimumTaps: 5,
    variableActions: "Any 5 heart taps count: “in time” is flavour, there is no rhythm window, wrong tap, timer or failure. Extra taps after the fifth are inert. Hint button is +1 optional tap (or the hint auto-appears after 20s). Keyboard: 5 activations of the heart button.",
    gate: "5th tap → puzzle completion saves server-side",
    implemented: "Puzzle heartbeat, HEARTBEAT_PUZZLE_TAPS = 5, completePuzzle",
  },
  {
    destination: "The Heart-Seed", scene: "Beat 1 Scene · A heart, waiting",
    beat: "Coupon + fragments",
    actionType: "automatic (server award)", minimumActions: 0, minimumTaps: 0,
    variableActions: "None. Awards coupon handwritten-note (unless owner-disabled via content override, or already held — earnCoupon is idempotent), fragments p0-0 + p0-1, discovered seed, progress beat 0. If the save fails she stays on the puzzle with a notice and one more heart tap retries (fixed in this audit; previously the puzzle's done-guard stranded her).",
    gate: "Automatic on puzzle completion, before the message",
    implemented: "earnCoupon + saveProgress in completePuzzle",
  },
  {
    destination: "The Heart-Seed", scene: "Beat 1 Scene · A heart, waiting",
    beat: "Message blooms",
    actionType: "tap (continue button)", minimumActions: 1, minimumTaps: 1,
    variableActions: "The message, coupon and fragment count are shown automatically; exactly 1 tap on “Two flowers have questions ✿” advances. Optional overlays (coupon tree, memories, star map) are extra taps and return to the message.",
    gate: "Continue tap → questions, flower 1 of 2",
    implemented: "stage message → questions",
  },
  {
    destination: "The Heart-Seed", scene: "Beat 1 Scene · A heart, waiting",
    beat: "Two favourite-things questions",
    actionType: "choice tap ×2 (colour, then flower; skip counts)",
    minimumActions: 2, minimumTaps: 2,
    variableActions: "Each question is 1 tap on an option (6 colour, 6 flower) or 1 tap on “Skip this flower” — both complete it. Free-text instead costs typing + 1 “Plant it” submit tap; blank submit shows an error and does not advance. No wrong answer. A failed save leaves the same question up for a retry tap; answers upsert, so re-answering overwrites.",
    gate: "2nd answer/skip → saveProgress beat 1 → Kafka house room 1 (Permit Door)",
    implemented: "QuestionCard ×2, answerBeatQuestion, beatIdx 0→1",
  },
  ...[
    ["The Kafka House", "Permit Door", "Take Form 27-B/6, stamp it, open the door.", 3,
      "Wrong order (stamp/door first) only raises attempts and strengthens hints; no lockout."],
    ["The Kafka House", "Forced Perspective", "Tap the key 3 times until apparent size matches the outline, then the door.", 4,
      "Key size cycles through 5 scales; overshooting costs extra cycles, never a reset."],
    ["The Kafka House", "Ames Room", "Flip the slanted corner twice until both figures are equal, then the door.", 3,
      "Door before equality only hints; distortion flips are free."],
    ["The Kafka House", "Necker Landing", "Flip the ambiguous cube twice until the pink corner meets the door, then the door.", 3,
      "Door before alignment only hints."],
    ["The Kafka House", "Penrose Stairs", "Tap the four glowing impossible steps in turn, then the landing door.", 5,
      "Door early only hints; steps never un-climb."],
    ["The Kafka House", "Transforming Room", "Rotate, reflect, shear the shape into its silhouette, then the door.", 4,
      "Wrong transform order raises attempts; applied transforms are kept."],
    ["The Kafka House", "The Same Room, Again", "Spot the flipped heart picture (the one changed detail), then the door.", 2,
      "Tapping the unchanged window star only hints; the loop is intentional, not a maze."],
    ["The Lab", "Shrink Ray", "Discover terrarium, prepare battery, calibrate dial ×3, aim ×2, FIRE, enter leaf door.", 9,
      "Out-of-order taps (including early FIRE) only hint; the ray cannot fire before calibration/aim and cannot strand her. Scale transition is automatic on entering."],
    ["Terrarium Rainforest", "Rainforest Path", "Follow three firefly lights through rain/mist/giant leaves, then the garden gate.", 4,
      "Gate before the fireflies only hints; return via star map/window star preserved."],
  ].map(([destination, scene, beat, taps, variable]) => ({
    destination: destination as string,
    scene: `House Scene · ${scene as string}`,
    beat: beat as string,
    actionType: `tap ×${taps as number}`,
    minimumActions: taps as number, minimumTaps: taps as number,
    variableActions: `${variable as string} Hints strengthen at 2 and 4 attempts. Window star opens the star map from every room and returns to the exact room.`,
    gate: "Room complete → next room (persisted server + local)",
    implemented: "HouseJourney.tsx; saveHouseJourney (room monotonic, journal at lab + completion)",
  })),
] satisfies StageAuditBeat[];

/**
 * Stage 5 audit — The Nested World: the single Heart-Seed
 * Destination and its one Beat-1 Scene (4 authored Beats, played as
 * puzzle → automatic award → message → two questions). Minimum
 * 8 taps/actions. Totals computed from the Beat rows.
 */
export const STAGE_5_AUDIT = {
  stageNumber: 5,
  stageName: "The Nested World",
  area: "Inside the Heart",
  destinations: ["The Heart-Seed", "The Kafka House", "The Lab", "Terrarium Rainforest"],
  destinationIds: ["heart-seed", "kafka-house", "lab", "terrarium"],
  sceneIds: ["beat-0", "house-permit", "house-perspective", "house-ames", "house-necker",
    "house-penrose", "house-transform", "house-loop", "lab", "terrarium"],
  entryGate:
    "Stage 4's house tap (160) → 1.5s entering → Heart-Seed room (Beat 1). After its questions, the Kafka house begins automatically. Reload mid-house/lab/terrarium resumes in that exact room (server house_journey + local fallback); reload after the Surgery checkpoint otherwise resumes at saved Astral progress via the lit Astral Plane star shortcut — never Opening/Surgery again. Ordinary restart offers Return to checkpoint / Replay opening (keeps everything); only owner Reset-everything clears checkpoint, fork, house and rewards.",
  completionGate:
    "Garden gate at the end of the terrarium (after Heart-Seed 8 + Kafka rooms 24 + lab 9 + terrarium 4 = 45 taps minimum) → house completion journal-logged → Stage 6 Beat 2, “The garden wakes up”.",
  nextStage: "Organ Zones & House",
  heartbeatTaps: 5,
  questions: 2,
  coupon: "handwritten-note",
  fragments: ["p0-0", "p0-1"],
  minimumActions: stage5Beats.reduce((n, b) => n + b.minimumActions, 0),
  minimumTaps: stage5Beats.reduce((n, b) => n + b.minimumTaps, 0),
  failureRetry:
    "No failure, wrong answer or death. Skipping either question completes it exactly like answering. Server-save failure on puzzle completion: notice shown, she remains on the heart and one more tap retries the idempotent award (guard fixed in this audit). Server-save failure on an answer: same question stays up, retry by tapping again. Free-text blank submit is the only rejected action, with an inline error.",
  persistence:
    "Server-side: beat, seed, fragments, coupon, answers, checkpoint (astral_journey.checkpoint, set on Surgery extraction, journal-logged once), astral fork/progress, and house_journey (room, puzzle sub-state, attempts, completed; room monotonic) all persist for Riss/Dayne, with local fallbacks (ily-checkpoint, ily-astral-journey, ily-house-journey). Heart-tap count/message stage still do not persist, but coupon/fragments/answers never double-award. Star map: Astral Plane is the first navigable star, dim/locked before checkpoint, shortcut to saved astral position after; lab/terrarium stars discover when reached; window star in every interior returns to the exact room.",
  recordsNote:
    "Built-in Scene is Beat 1 only; a saved scene:beat-0 refinement is owner metadata and changes nothing playable. Content overrides can retitle the Beat/message/question prompts, rename or disable the coupon, or blank the message, but cannot change tap counts or gates. Connector/Crossroad records never insert into the required Beat-advance path; an accepted record from heart-seed could only play on optional App star-map travel away from seed to a discovered location (none is discovered yet during Stage 5 beyond seed itself), so requested/draft/ready/accepted records do not affect completing Stage 5. Riss only receives accepted records.",
  authoredVsImplemented:
    "Heart-Seed room (existing beat, unchanged rewards) followed by 7 Kafka illusion rooms, lab shrink sequence and terrarium, all procedural SVG/emoji-free line scenes with strengthening hints and no dead ends. House total after seed: 37 taps; Stage 5 minimum 45. Later stages keep their numbering.",
  beats: stage5Beats,
} as const;

export const DESTINATION_BY_ID = new Map(DESTINATIONS.map((d) => [d.id, d]));
export const destinationTitle = (id: string) => DESTINATION_BY_ID.get(id)?.title ?? id;

/** Ordered Routes between consecutive Destinations in progression order. */
const ROUTE_DESTINATIONS = DESTINATIONS.filter((d) => !d.planned);
export const ROUTES: { from: string; to: string }[] = ROUTE_DESTINATIONS
  .slice(0, -1)
  .map((d, i) => ({ from: d.id, to: ROUTE_DESTINATIONS[i + 1]!.id }));

export const routesFor = (destId: string) => ({
  incoming: ROUTES.filter((r) => r.to === destId),
  outgoing: ROUTES.filter((r) => r.from === destId),
});

export const ROUTE_TYPES = [
  "threshold", "drift", "constellation path", "memory gate",
  "breathing gate", "fragment trail", "question gate", "crossroad",
] as const;

export const TONES = ["sweet", "silly", "romantic", "spicy", "quiet", "ecstatic"];
export const DIFFICULTIES = ["gentle", "easy", "medium", "tricky"];
export const PALETTES = ["pink-night", "rainbow", "reef-teal", "lavender", "gold-dawn", "midnight-neon"];
export const MOTIONS = ["drift", "heartbeat pulse", "orbit", "bloom", "tide", "sparkle trail"];
export const INTERACTIONS = [
  "tap-sequence", "constellation path", "breathing hold", "fragment trail",
  "question choice", "crossroad choice", "trace", "memory pairs",
];

const ROUTE_COPY: Record<string, { title: string; purpose: string; opening: string; beats: string[]; interaction: string }> = {
  threshold: {
    title: "Threshold", purpose: "A doorway Beat between Destinations: cross only when the heart pulses open.",
    opening: "a door, breathing", beats: ["Approach the arch", "Tap each pulse-light in order", "Cross as it blooms"],
    interaction: "tap-sequence",
  },
  drift: {
    title: "Drift", purpose: "A slow drift through petals/stars from one Destination to the next.",
    opening: "let go, drift", beats: ["Catch drifting lights", "Follow the current", "Arrive softened"],
    interaction: "tap-sequence",
  },
  "constellation path": {
    title: "Constellation Path", purpose: "Navigate by stars between Destinations, in heartbeat-pulse order.",
    opening: "follow the heartbeat", beats: ["Find the first star", "Connect the constellation", "Destination star brightens"],
    interaction: "constellation path",
  },
  "memory gate": {
    title: "Memory Gate", purpose: "A gate that opens when its memory fragments are gathered in order.",
    opening: "remember this", beats: ["Gather fragments", "Set them in the frame", "Gate opens"],
    interaction: "fragment trail",
  },
  "breathing gate": {
    title: "Breathing Gate", purpose: "Breathe with the gate: hold, release, pass.",
    opening: "breathe with me", beats: ["Hold to inhale", "Release to exhale", "Pass through"],
    interaction: "breathing hold",
  },
  "fragment trail": {
    title: "Fragment Trail", purpose: "Follow a trail of photo fragments between Destinations.",
    opening: "pieces of us", beats: ["Tap each fragment", "Trail brightens", "Arrive"],
    interaction: "fragment trail",
  },
  "question gate": {
    title: "Question Gate", purpose: "A favourite-things question guards the Route; any answer is loved.",
    opening: "one question", beats: ["Read the question", "Choose an answer", "Gate blooms"],
    interaction: "question choice",
  },
  crossroad: {
    title: "Crossroad", purpose: "Routes split here: choose which Destination to travel to next.",
    opening: "which way, love?", beats: ["Arrive at the split", "Weigh the branches", "Choose a Destination"],
    interaction: "crossroad choice",
  },
};

export interface GeneratedDraft {
  ckey: string; kind: "connector" | "crossroad"; title: string; purpose: string;
  openingText: string; beats: string[]; interaction: string; difficulty: string;
  tone: string; palette: string; motion: string; reward: string;
  nextDestination: string; fromDestination: string; toDestination: string;
  routeType: string; status: "draft"; recipe: string; branches: string[];
  sortOrder: number;
}

/** Deterministic procedural recipe so a generated Scene is a playable screen. */
export function generateConnectorScenes(args: {
  from: string; to: string; count: number; routeType: string;
  tone: string; difficulty: string; palette: string; motion: string;
  branchC?: string; sortBase: number; stamp: number;
}): GeneratedDraft[] {
  const copy = ROUTE_COPY[args.routeType] ?? ROUTE_COPY.threshold!;
  const fromT = destinationTitle(args.from);
  const toT = destinationTitle(args.to);
  const nodes = args.difficulty === "tricky" ? 7 : args.difficulty === "medium" ? 6
    : args.difficulty === "easy" ? 5 : 4;
  return Array.from({ length: args.count }, (_, i) => {
    const isCrossroad = args.routeType === "crossroad";
    const seed = Math.abs([...`${args.from}>${args.to}>${args.routeType}>${i}`]
      .reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)) % 100000;
    const recipe = {
      version: 1, seed, routeType: args.routeType, palette: args.palette,
      motion: args.motion, nodes: nodes + (i % 2), decoys: 6 + i * 2,
      hue: (seed % 70) + 310, arch: args.routeType === "threshold",
      stars: args.routeType === "constellation path" || args.routeType === "crossroad",
      fragments: args.routeType === "memory gate" || args.routeType === "fragment trail",
    };
    return {
      ckey: `gen-${args.stamp}-${i}`,
      kind: isCrossroad ? "crossroad" : "connector",
      title: args.count > 1
        ? `${copy.title} ${i + 1}: ${fromT} → ${toT}`
        : `${copy.title}: ${fromT} → ${toT}`,
      purpose: `${copy.purpose} Route: ${fromT} → ${toT}.`,
      openingText: copy.opening,
      beats: copy.beats,
      interaction: copy.interaction,
      difficulty: args.difficulty, tone: args.tone,
      palette: args.palette, motion: args.motion,
      reward: `arrival at ${toT}`,
      nextDestination: args.to, fromDestination: args.from, toDestination: args.to,
      routeType: args.routeType, status: "draft" as const,
      recipe: JSON.stringify(recipe),
      branches: isCrossroad
        ? [...new Set([args.to, args.from, ...(args.branchC ? [args.branchC] : [])])]
        : [],
      sortOrder: args.sortBase + i,
    };
  });
}

export function parseRecipe(raw: string): {
  seed: number; nodes: number; decoys: number; hue: number;
  arch: boolean; stars: boolean; fragments: boolean;
} {
  try {
    const r = JSON.parse(raw) as Record<string, unknown>;
    return {
      seed: Number(r.seed ?? 7), nodes: Math.min(9, Math.max(3, Number(r.nodes ?? 5))),
      decoys: Math.min(18, Math.max(0, Number(r.decoys ?? 8))),
      hue: Number(r.hue ?? 335), arch: r.arch === true,
      stars: r.stars === true, fragments: r.fragments === true,
    };
  } catch {
    return { seed: 7, nodes: 5, decoys: 8, hue: 335, arch: false, stars: true, fragments: false };
  }
}

export const LOCK_CONDITIONS = [
  "open", "discovered", "beat complete", "fragments gathered",
  "finale", "owner unlock", "puzzle solved",
];
export const TRAVEL_TYPES = [
  "star-map", "walk", "drift", "threshold", "portal", "swim", "climb",
];
export const PUZZLE_TYPES = [
  "constellation navigation", "memory pairs", "trace", "rhythm",
  "breathing hold", "fragment trail", "question choice", "alignment",
  "tap-sequence", "crossroad choice",
];

/** Playable procedural draft generated from a puzzle request. */
export function puzzleDraftFromRequest(req: ProgressionRecord, stamp: number) {
  let meta: Record<string, unknown> = {};
  try { meta = JSON.parse(req.recipe) as Record<string, unknown>; } catch { /* defaults */ }
  const nodes = req.difficulty === "tricky" ? 7 : req.difficulty === "medium" ? 6
    : req.difficulty === "easy" ? 5 : 4;
  return {
    ckey: `gen-puzzle-${stamp}`,
    kind: "connector" as const,
    title: req.title.replace(/^Puzzle request:\s*/i, "") || "Requested puzzle",
    purpose: req.purpose || "A requested puzzle Scene, generated as a playable draft.",
    openingText: req.openingText || "a puzzle, for you",
    beats: req.beats.length ? req.beats : ["Notice the pattern", "Play the Beats", "The way opens"],
    interaction: req.interaction,
    difficulty: req.difficulty, tone: req.tone, palette: req.palette,
    motion: req.motion, reward: req.reward,
    nextDestination: req.nextDestination || req.toDestination,
    fromDestination: req.fromDestination, toDestination: req.toDestination,
    routeType: req.routeType === "crossroad" ? "crossroad" : "threshold",
    status: "draft" as const,
    recipe: JSON.stringify({
      version: 1, seed: stamp % 100000, nodes, decoys: 8, hue: 335,
      stars: req.interaction.includes("constellation"),
      fragments: req.interaction.includes("fragment") || req.interaction.includes("memory"),
      arch: req.interaction === "trace" || req.interaction === "alignment",
      fromRequest: req.ckey, duration: meta.duration ?? "", notes: meta.notes ?? "",
    }),
    branches: req.branches,
    sortOrder: req.sortOrder + 1,
  };
}
