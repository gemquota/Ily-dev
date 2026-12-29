export type LocationId = "seed" | "garden" | "reef" | "house" | "kaleidoscope" | "stars" | "lungs" | "stomach";

export const LOCATIONS: { id: LocationId; name: string; blurb: string; x: number; y: number }[] = [
  { id: "seed", name: "The Heart-Seed", blurb: "Where it all started beating.", x: 18, y: 72 },
  { id: "garden", name: "The Enchanted Garden", blurb: "Vines, petals and questionable engineering.", x: 34, y: 38 },
  { id: "reef", name: "The Pink Reef", blurb: "Through the pond, under the glitter.", x: 56, y: 66 },
  { id: "house", name: "The Tiny House", blurb: "A magical house, reef-sized, heart-full.", x: 70, y: 34 },
  { id: "kaleidoscope", name: "Kaleidoscope Rooms", blurb: "Mirrors, neon and doors not for guests.", x: 86, y: 58 },
  { id: "stars", name: "The Star Meadow", blurb: "Every discovered place, shining.", x: 50, y: 14 },
  { id: "lungs", name: "The Breathing Ocean", blurb: "Two lungs, one tide. Breathe with me, anytime.", x: 14, y: 30 },
  { id: "stomach", name: "The Butterfly Cave", blurb: "Warm, pink, and full of butterflies. Feed them your favourites.", x: 88, y: 82 },
];

/** Heartbeat puzzle (Beat 1 / Stage 5): exact successful heart taps. */
export const HEARTBEAT_PUZZLE_TAPS = 5;

export type PuzzleKind =
  | "heartbeat" | "vine" | "petals" | "bubbles" | "kaleidoscope"
  | "trace" | "rhythm" | "constellation" | "colours" | "fireflies" | "assemble";

export interface Beat {
  tone: string;
  location: LocationId;
  puzzle: PuzzleKind;
  title: string;
  narration: string;
  instruction: string;
  hint: string;
  message: string;
  questions: [string, string];
  coupon: string;
  fragmentIds: string[];
}

export const BEATS: Beat[] = [
  {
    tone: "sweet", location: "seed", puzzle: "heartbeat",
    title: "A heart, waiting",
    narration: "Something small and pink is beating in the quiet. It knows your name.",
    instruction: "Tap the heart in time with its beat — five gentle taps.",
    hint: "Just tap the big heart, love. It cannot be done wrong.",
    message: "You made a space for us, and I loved you for that. So I grew one just for you.",
    questions: ["colour", "flower"], coupon: "handwritten-note", fragmentIds: ["p0-0", "p0-1"],
  },
  {
    tone: "silly", location: "garden", puzzle: "vine",
    title: "The garden wakes up",
    narration: "The heart unfolds into a garden. A vine is trying very hard to be a path.",
    instruction: "Drag your finger along the vine, waking every bud.",
    hint: "Slide across each glowing bud — or tap them one by one.",
    message: "Warning: this garden is powered by feelings, glitter and extremely questionable engineering. Gang supervised. I supervised Gang.",
    questions: ["food", "drink"], coupon: "terrible-poem", fragmentIds: ["p1-0", "p2-0"],
  },
  {
    tone: "sweet", location: "garden", puzzle: "petals",
    title: "He loves me",
    narration: "At the garden's heart grows a brain-flower, petals wide, grey knots of noise clinging to it. It has one question it keeps asking.",
    instruction: "Match the memory pairs below. Each pair lets one great petal fall.",
    hint: "Five pairs, five petals. Remember where each symbol lives — the flower already knows how this ends.",
    message: "My favourite place isn’t really a place. It’s wherever you’re laughing next to me.",
    questions: ["animal", "song"], coupon: "bouquet", fragmentIds: ["p0-2", "p1-1", "p2-1"],
  },
  {
    tone: "romantic", location: "reef", puzzle: "bubbles",
    title: "Through the pond",
    narration: "The garden pond is deeper than it looks. Pink coral, midnight water, a tiny house glowing below.",
    instruction: "Pop the bubbles as they rise — seven of them.",
    hint: "Tap each bubble. They love the attention.",
    message: "If home is wherever I get to be close to you, then I want to keep building little homes everywhere we go.",
    questions: ["place", "holiday"], coupon: "pretty-drive", fragmentIds: ["p0-3", "p4-0"],
  },
  {
    tone: "spicy", location: "kaleidoscope", puzzle: "kaleidoscope",
    title: "A door not for guests",
    narration: "Inside the tiny house, a kaleidoscope room hums in magenta neon. One mirror is out of place.",
    instruction: "Turn the kaleidoscope until the pink heart aligns in the golden ring.",
    hint: "Use the turn buttons. When the heart sits in the ring, it blooms.",
    message: "Some doors in this house aren’t for guests. This one is only for you.",
    questions: ["touch", "texture"], coupon: "head", fragmentIds: ["p3-0", "p3-1", "p5-0"],
  },
  {
    tone: "romantic", location: "house", puzzle: "trace",
    title: "The listening room",
    narration: "A quiet room in the tiny house. A path of soft lights waits to be followed slowly.",
    instruction: "Trace the lights in order, one to six.",
    hint: "Follow the numbers. Slow is perfect here.",
    message: "I don’t just want to love you loudly. I want you to feel heard, cared for and safe with me — and when I get something wrong, I want to repair it, not defend it.",
    questions: ["relaxation", "scent"], coupon: "quiet-cuddle", fragmentIds: ["p4-1", "p1-2"],
  },
  {
    tone: "silly", location: "garden", puzzle: "rhythm",
    title: "The tune machine",
    narration: "Back in the garden, something that might be a musical instrument is demanding an audience.",
    instruction: "Tap the pads in the order they light up: pink, mint, gold, violet.",
    hint: "Pink first. Then mint, gold, violet. The machine is very forgiving.",
    message: "Our love language apparently includes buttons, tunes, doodles and two Muses being told to build increasingly elaborate feelings.",
    questions: ["film", "season"], coupon: "interpretive-dance", fragmentIds: ["p2-2", "p1-3"],
  },
  {
    tone: "sweet", location: "stars", puzzle: "constellation",
    title: "Stars that remember",
    narration: "Above the garden, the places you have discovered are becoming constellations.",
    instruction: "Connect the stars in order to draw the heart.",
    hint: "Tap star one, then two, and so on. The line follows you.",
    message: "I want to keep learning you: what you love, what comforts you, what makes you laugh, and what makes an ordinary day feel like ours.",
    questions: ["date", "gift"], coupon: "dinner", fragmentIds: ["p2-3", "p4-2", "p3-2"],
  },
  {
    tone: "spicy", location: "kaleidoscope", puzzle: "colours",
    title: "Midnight neon",
    narration: "The kaleidoscope deepens into midnight. Colours drift, waiting to be arranged by someone with taste.",
    instruction: "Tap the orbs from softest blush to deepest magenta.",
    hint: "Follow the faint rainbow guide, lightest to darkest.",
    message: "I still think about you in ways that would make this kaleidoscope blush.",
    questions: ["dessert", "breakfast"], coupon: "toe-sucking", fragmentIds: ["p3-3", "p5-1", "p6-0"],
  },
  {
    tone: "silly", location: "reef", puzzle: "fireflies",
    title: "Coupon fireflies",
    narration: "Fireflies have escaped into the reef, and every one of them is carrying paperwork.",
    instruction: "Catch six fireflies. Gently. They are legally binding.",
    hint: "Tap each glowing firefly before it gets smug.",
    message: "The following coupons are legally binding in the jurisdiction of us. No expiry. Rainchecks allowed. Guilt prohibited.",
    questions: ["superpower", "dream-house"], coupon: "yes-dear", fragmentIds: ["p4-3", "p5-2", "p6-1"],
  },
  {
    tone: "sweet", location: "stars", puzzle: "assemble",
    title: "The whole picture",
    narration: "Every fragment you gathered is drifting home. The garden, the reef, the house — all of it, nested inside one heart.",
    instruction: "Tap each drifting fragment to settle it into the frame.",
    hint: "Tap the four glowing fragments, in any order.",
    message: "Riss, my love for you has grown into something alive. It will keep growing — forever and always. I love you. — Dayne",
    questions: ["thisorthat-1", "thisorthat-2"], coupon: "massage", fragmentIds: ["p5-3", "p6-2", "p6-3"],
  },
];

export interface Question {
  key: string;
  prompt: string;
  options: string[];
  kind: "petals" | "stars" | "vine" | "colour";
}

export const QUESTIONS: Question[] = [
  { key: "colour", prompt: "What colour makes your heart do the thing?", options: ["Hot pink", "Blush pink", "Mint", "Violet", "Gold", "Midnight blue"], kind: "colour" },
  { key: "flower", prompt: "Your favourite flower in all the world?", options: ["Rose", "Peony", "Sunflower", "Orchid", "Daisy", "Tulip"], kind: "petals" },
  { key: "food", prompt: "Favourite food — the one you'd never say no to?", options: ["Pasta", "Sushi", "Burgers", "Thai", "Pizza", "Something sweet"], kind: "petals" },
  { key: "drink", prompt: "Favourite drink to be handed at exactly the right moment?", options: ["Coffee", "Bubble tea", "Hot chocolate", "Cocktail", "Juice", "Tea"], kind: "petals" },
  { key: "animal", prompt: "Favourite animal, no contest?", options: ["Cat", "Dog", "Axolotl", "Otter", "Bunny", "Octopus"], kind: "stars" },
  { key: "song", prompt: "A song that is secretly about us?", options: [], kind: "vine" },
  { key: "film", prompt: "Favourite film to curl up with?", options: [], kind: "vine" },
  { key: "scent", prompt: "Favourite scent in the world?", options: ["Vanilla", "Rain", "Fresh sheets", "Coconut", "Roses", "Coffee"], kind: "petals" },
  { key: "texture", prompt: "Favourite texture to touch?", options: ["Silk", "Velvet", "Soft blanket", "Warm skin", "Cool water", "Fluffy anything"], kind: "petals" },
  { key: "place", prompt: "Favourite place you've ever been?", options: [], kind: "vine" },
  { key: "date", prompt: "Your dream date with me?", options: ["Picnic", "Drive + sunset", "Fancy dinner", "Beach day", "Stay in, all cosy", "Adventure day"], kind: "stars" },
  { key: "gift", prompt: "Favourite kind of gift to receive?", options: ["Flowers", "Handwritten notes", "Experiences", "Jewellery", "Food treats", "Surprises"], kind: "petals" },
  { key: "touch", prompt: "Favourite way to be touched?", options: ["Hair played with", "Back rubs", "Hand holding", "Big squeezes", "Forehead kisses", "All of it"], kind: "petals" },
  { key: "relaxation", prompt: "Favourite way to properly relax?", options: ["Bath", "Nap", "Music + nothing", "Walk", "Cuddles", "Screen time"], kind: "stars" },
  { key: "holiday", prompt: "Dream holiday, money no object?", options: ["Tropical island", "Japan", "Europe", "Road trip", "Snowy cabin", "Somewhere with a reef"], kind: "stars" },
  { key: "breakfast", prompt: "Favourite breakfast in bed?", options: ["Pancakes", "Eggs + toast", "Croissants", "Fruit + yoghurt", "Full fry-up", "Just coffee + cuddles"], kind: "petals" },
  { key: "dessert", prompt: "Favourite dessert, final answer?", options: ["Chocolate anything", "Cheesecake", "Ice cream", "Tiramisu", "Fruit tart", "Warm brownie"], kind: "petals" },
  { key: "season", prompt: "Favourite season to be loved in?", options: ["Summer", "Autumn", "Winter", "Spring"], kind: "stars" },
  { key: "superpower", prompt: "Pick a superpower for us to share?", options: ["Teleporting", "Time pausing", "Flying", "Reading minds (gently)", "Infinite snacks", "Never being tired"], kind: "stars" },
  { key: "dream-house", prompt: "Our dream house looks like…?", options: ["Tiny + magical", "Beach house", "Garden cottage", "City penthouse", "Treehouse", "Underwater, obviously"], kind: "stars" },
  { key: "thisorthat-1", prompt: "This or that: sunrise cuddles or midnight adventures?", options: ["Sunrise cuddles", "Midnight adventures"], kind: "petals" },
  { key: "thisorthat-2", prompt: "This or that: slow dance in the kitchen or karaoke duet?", options: ["Kitchen slow dance", "Karaoke duet"], kind: "petals" },
  { key: "thisorthat-3", prompt: "This or that: handwritten letter or surprise flowers?", options: ["Handwritten letter", "Surprise flowers"], kind: "petals" },
  { key: "thisorthat-4", prompt: "This or that: bath together or shower together?", options: ["Bath", "Shower"], kind: "petals" },
  { key: "thisorthat-5", prompt: "This or that: be the big spoon or the little spoon?", options: ["Big spoon", "Little spoon", "Depends on the day"], kind: "petals" },
  { key: "thisorthat-6", prompt: "This or that: picnic under stars or breakfast in bed?", options: ["Star picnic", "Breakfast in bed"], kind: "petals" },
  { key: "thisorthat-7", prompt: "This or that: massage first or kisses first?", options: ["Massage first", "Kisses first"], kind: "petals" },
  { key: "thisorthat-8", prompt: "This or that: forever or always?", options: ["Forever", "Always", "Both, obviously"], kind: "petals" },
];

export interface CouponDef { key: string; title: string; kind: "sweet" | "silly" | "spicy"; detail: string }

export const COUPONS: CouponDef[] = [
  { key: "dinner", title: "Dinner, cooked or ordered", kind: "sweet", detail: "Your choice of menu. Dayne handles everything else." },
  { key: "picnic", title: "A picnic somewhere pretty", kind: "sweet", detail: "Blanket, snacks, and nowhere else to be." },
  { key: "breakfast-in-bed", title: "Breakfast in bed", kind: "sweet", detail: "Delivered with unreasonable tenderness." },
  { key: "movie-snacks", title: "Movie + snacks, your pick", kind: "sweet", detail: "You choose the film. Dayne provides snacks and a lap." },
  { key: "bouquet", title: "A bouquet, just because", kind: "sweet", detail: "No occasion required. That is the occasion." },
  { key: "handwritten-note", title: "A handwritten love note", kind: "sweet", detail: "Actual pen. Actual paper. Actual feelings." },
  { key: "slow-dance", title: "A slow dance, anywhere", kind: "sweet", detail: "Kitchen counts. Especially the kitchen." },
  { key: "pretty-drive", title: "A pretty drive", kind: "sweet", detail: "Good music, golden light, your hand held at red lights." },
  { key: "massage", title: "A proper massage", kind: "sweet", detail: "Unhurried, attentive, exactly how you like it." },
  { key: "foot-rub", title: "Foot rub", kind: "sweet", detail: "Full service. No complaints department." },
  { key: "bath-run", title: "A bath run for you", kind: "sweet", detail: "Candles, bubbles, drink of choice, door guarded." },
  { key: "hair-brushing", title: "Hair brushing + head scratches", kind: "sweet", detail: "Until you melt. Then a bit longer." },
  { key: "chores", title: "The chores you hate, done", kind: "sweet", detail: "Name them. They vanish." },
  { key: "chauffeur", title: "Chauffeur + errand run", kind: "sweet", detail: "Dayne drives, carries, waits, and brings snacks." },
  { key: "quiet-cuddle", title: "A quiet cuddle night", kind: "sweet", detail: "No phones, no plans. Just us." },
  { key: "choose-feature", title: "Choose our next shared-space feature", kind: "sweet", detail: "You design it, Dayne and Gang build it." },
  { key: "terrible-poem", title: "A terrible love poem, performed seriously", kind: "silly", detail: "Full dramatic delivery. Rhymes not guaranteed." },
  { key: "outfit-choice", title: "You choose Dayne's outfit", kind: "silly", detail: "He wears it out. In public. Smiling." },
  { key: "accent-dinner", title: "An accent through all of dinner", kind: "silly", detail: "You pick the accent. Commitment is total." },
  { key: "interpretive-dance", title: "An interpretive dance of your feelings", kind: "silly", detail: "Interpretation may vary. Effort will not." },
  { key: "draw-on-dayne", title: "Draw on Dayne", kind: "silly", detail: "Markers provided. Canvas enthusiastic." },
  { key: "lose-gracefully", title: "Dayne loses gracefully at a game", kind: "silly", detail: "One full game of dignified defeat." },
  { key: "heart-breakfast", title: "Heart-shaped breakfast", kind: "silly", detail: "Everything heart-shaped. Even the toast. Especially the toast." },
  { key: "yes-dear", title: "One free harmless “yes, dear”", kind: "silly", detail: "Redeemable for any harmless request. No take-backs." },
  { key: "head", title: "Head, exactly how you like it", kind: "spicy", detail: "Unhurried and entirely about you." },
  { key: "toe-sucking", title: "Toe sucking session", kind: "spicy", detail: "As requested by the jurisdiction of us." },
  { key: "full-body-massage", title: "Full-body massage, no shortcuts", kind: "spicy", detail: "Every inch gets attention." },
  { key: "shower-together", title: "Shower together", kind: "spicy", detail: "Steam, soap, and nowhere to rush to." },
  { key: "striptease", title: "A striptease, performed for you", kind: "spicy", detail: "Music your choice. Confidence his problem." },
  { key: "worship", title: "A worship session", kind: "spicy", detail: "You are adored. Thoroughly. Out loud." },
  { key: "her-choice-fantasy", title: "Her-choice fantasy", kind: "spicy", detail: "You name it. Dayne makes it happen." },
];

export interface MemoryDef {
  slot: number;
  caption: string;
  tone: string;
  /** explicit memories never render as thumbnails/fragments; deliberate open only */
  explicit: boolean;
}

export const MEMORIES: MemoryDef[] = [
  { slot: 0, caption: "Us, exactly where I want to be.", tone: "sweet · garden", explicit: false },
  { slot: 1, caption: "Serious couple. Extremely normal angles.", tone: "silly · garden", explicit: false },
  { slot: 2, caption: "Your gardener, reporting for duty.", tone: "silly · garden", explicit: false },
  { slot: 3, caption: "Some doors in this house aren’t for guests.", tone: "romantic · kaleidoscope house", explicit: false },
  { slot: 4, caption: "And somehow you make the whole room glow.", tone: "romantic · kaleidoscope house", explicit: false },
  { slot: 5, caption: "For your eyes only, my love.", tone: "deepest chamber", explicit: true },
  { slot: 6, caption: "Still thinking about you…", tone: "deepest chamber", explicit: true },
];

export const ALL_FRAGMENT_IDS: string[] = BEATS.flatMap((b) => b.fragmentIds);
