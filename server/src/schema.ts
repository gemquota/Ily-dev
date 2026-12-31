import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/* Saved-state rows: id 1 = Riss's canonical journey (her play
   only; starts at the tiny red dot, opening completed by her),
   id 2 = Dayne's owner preview. Same split for astral_journey,
   house_journey and upgrade_state. Routing: stateRowIdForViewer
   in auth.ts; migration 0022 reset row 1 and cleared row 2. */
export const progress = sqliteTable("progress", {
  id: integer("id").primaryKey(),
  beat: integer("beat").notNull().default(0),
  discovered: text("discovered").notNull().default("[]"),
  fragments: text("fragments").notNull().default("[]"),
  finale: integer("finale").notNull().default(0),
  growth: integer("growth").notNull().default(0),
  // Stored as integer hundredths of one approach-progress
  // unit (16000 = 160.00) so bonus-multiplied awards persist
  // exactly.
  approachStep: integer("approach_step").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const answers = sqliteTable("answers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  qkey: text("qkey").notNull().unique(),
  question: text("question").notNull(),
  answer: text("answer").notNull().default(""),
  skipped: integer("skipped").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const coupons = sqliteTable("coupons", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  ckey: text("ckey").notNull().unique(),
  title: text("title").notNull(),
  kind: text("kind").notNull().default("sweet"),
  detail: text("detail").notNull().default(""),
  status: text("status").notNull().default("earned"),
  redeemWhen: text("redeem_when"),
  earnedAt: integer("earned_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  redeemedAt: integer("redeemed_at", { mode: "timestamp_ms" }),
});

export const journal = sqliteTable("journal", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind").notNull(),
  text: text("text").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const photos = sqliteTable("photos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slot: integer("slot").notNull().unique(),
  blobKey: text("blob_key").notNull(),
  caption: text("caption").notNull().default(""),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const devContent = sqliteTable("dev_content", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  ckey: text("ckey").notNull().unique(),
  value: text("value").notNull().default(""),
  enabled: integer("enabled").notNull().default(1),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const grown = sqliteTable("grown", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind").notNull().default("flower"),
  text: text("text").notNull().default(""),
  colour: text("colour").notNull().default("#ff6fa5"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const progressionScenes = sqliteTable("progression_scenes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  ckey: text("ckey").notNull().unique(),
  kind: text("kind").notNull().default("connector"),
  title: text("title").notNull(),
  purpose: text("purpose").notNull().default(""),
  openingText: text("opening_text").notNull().default(""),
  beats: text("beats").notNull().default("[]"),
  interaction: text("interaction").notNull().default("tap-sequence"),
  difficulty: text("difficulty").notNull().default("gentle"),
  tone: text("tone").notNull().default("sweet"),
  palette: text("palette").notNull().default("pink-night"),
  motion: text("motion").notNull().default("drift"),
  reward: text("reward").notNull().default(""),
  nextDestination: text("next_destination").notNull().default(""),
  fromDestination: text("from_destination").notNull().default(""),
  toDestination: text("to_destination").notNull().default(""),
  routeType: text("route_type").notNull().default("threshold"),
  status: text("status").notNull().default("draft"),
  recipe: text("recipe").notNull().default("{}"),
  branches: text("branches").notNull().default("[]"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const progressionRoutes = sqliteTable("progression_routes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  ckey: text("ckey").notNull().unique(),
  fromDestination: text("from_destination").notNull(),
  toDestination: text("to_destination").notNull(),
  direction: text("direction").notNull().default("one-way"),
  lockCondition: text("lock_condition").notNull().default("open"),
  travelType: text("travel_type").notNull().default("star-map"),
  status: text("status").notNull().default("ready"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const astralJourney = sqliteTable("astral_journey", {
  id: integer("id").primaryKey(),
  // Stage 4 journey step (floor of progress), 0..160; fork at 84.
  step: integer("step").notNull().default(0),
  // Fractional tapper progress in hundredths (dark-room mechanics
  // merged into the astral plane); step is its floor.
  progressHundredths: integer("progress_hundredths").notNull().default(0),
  fork: text("fork").notNull().default(""),
  attempts: integer("attempts").notNull().default(0),
  reward: text("reward").notNull().default(""),
  revisited: text("revisited").notNull().default("[]"),
  // First checkpoint: set on successful Surgery extraction.
  checkpoint: integer("checkpoint").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

/* Shimmer upgrade prototype: currency + branch tiers.
   Deliberately outside every reset scope — resetWorld,
   death restarts and approach resets never touch this row,
   so upgrades persist across resets. Credit is fractional
   bonus-progress in hundredths toward the next Shimmer. */
export const upgradeState = sqliteTable("upgrade_state", {
  id: integer("id").primaryKey(),
  balance: integer("balance").notNull().default(0),
  creditHundredths: integer("credit_hundredths").notNull().default(0),
  lifetimeEarned: integer("lifetime_earned").notNull().default(0),
  lifetimeCreditHundredths: integer("lifetime_credit_hundredths").notNull().default(0),
  // JSON tiers per branch: {bounce,bar,frozen,charge,shimmer,ripple} 0..3.
  tiers: text("tiers").notNull().default("{}"),
  // The Prism is hidden until its extra-bright rainbow sparkle
  // is tapped (once the first Shimmer has gathered). Existing
  // rows with tiers / lifetime earnings read as unlocked.
  prismUnlocked: integer("prism_unlocked").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const houseJourney = sqliteTable("house_journey", {
  id: integer("id").primaryKey(),
  // Kafka house room index (0 = not entered, 1..7 rooms, 8 lab, 9 terrarium).
  room: integer("room").notNull().default(0),
  state: text("state").notNull().default("{}"),
  attempts: integer("attempts").notNull().default(0),
  completed: integer("completed").notNull().default(0),
  // Rainforest tapper after the house: fractional progress
  // hundredths, 0..12000 (120 progress), monotonic.
  rainforestHundredths: integer("rainforest_hundredths").notNull().default(0),
  // Wonderland psychedelic tapper between terrarium rainforest
  // and Caldera Minima: fractional progress hundredths, 0..9000.
  wonderlandHundredths: integer("wonderland_hundredths").notNull().default(0),
  // Chain after terrarium: rainforest -> Wonderland (90) ->
  // microscopic volcano (90) -> Tiny Temple (90) -> wormhole.
  volcanoHundredths: integer("volcano_hundredths").notNull().default(0),
  templeHundredths: integer("temple_hundredths").notNull().default(0),
  wormholeDone: integer("wormhole_done").notNull().default(0),
  // Lil' Lava Lamp, Caldera Minima's stage item: found on
  // first entering the volcano; heat hundredths 0..10000.
  // Reset deletes this row, so the lamp is re-found fresh.
  lavaLampFound: integer("lava_lamp_found").notNull().default(0),
  lavaHeatHundredths: integer("lava_heat_hundredths").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

/* Sync drawer runs (the Sync log): one row per press of the
   multi-stage Sync button. Code-only sync via GitHub: this Space's
   source is pushed source-only to gemquota/Ily-dev (dev lane);
   gemquota/Ily-pub is the pub lane shown on the version lines.
   This Space's data, photos and private media never sync. A run is
   only ever marked "synced" by confirmSync presenting the
   single-use token issued when Sync was pressed — a dispatched
   task that never reports back goes unresolved honestly, never
   assumed. The token is cleared on every confirmation/failure. */
export const syncRuns = sqliteTable("sync_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  requestedBy: text("requested_by").notNull().default("dayne"),
  // "unresolved" = no stage report for a while: honestly waiting,
  // never auto-failed.
  status: text("status", {
    enum: ["pending", "running", "synced", "failed", "unresolved"],
  }).notNull().default("pending"),
  token: text("token"),
  summary: text("summary").notNull().default(""),
  detail: text("detail"),
  versionLabel: text("version_label"),
  // Full git SHA of gemquota/Ily-dev HEAD this run pushed, when confirmed.
  pushedSha: text("pushed_sha"),
  pubSha: text("pub_sha"),
  fileCount: integer("file_count"),
  comparison: text("comparison"),
  // Stages JSON: six stages, each status/timestamp/detail/evidence.
  stages: text("stages"),
  // Boolean evidence JSON (scanClean, pushed, verified, notified,
  // drawerRetained, dataPreserved).
  flags: text("flags"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  completedAt: integer("completed_at", { mode: "timestamp_ms" }),
});

/* Recipient activity telemetry (Dayne, 2027-01-01): owner-only
   dashboard of ILY gameplay activity — active sessions,
   progress, last activity, tap counter, tap heatmap. Privacy:
   gameplay only. No muse ids, no answer text, no free text;
   viewer_kind is derived server-side from the verified viewer
   (owner vs recipient), tap coordinates are bucketed into a
   20x32 grid client-side before they are sent, and recording
   pauses while any overlay/dev surface is open. */
export const telemetrySessions = sqliteTable("telemetry_sessions", {
  // Client-generated per-tab session id (sessionStorage).
  id: text("id").primaryKey(),
  viewerKind: text("viewer_kind", { enum: ["owner", "recipient"] })
    .notNull().default("recipient"),
  scene: text("scene").notNull().default(""),
  progress: text("progress").notNull().default(""),
  tapCount: integer("tap_count").notNull().default(0),
  startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  lastSeenAt: integer("last_seen_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

/* Broken-heart lander responses (Dayne, 2027-01-01): the
   "Respond" button under the 💔 lander. Each send is a row;
   recipient sends are also journal-logged (kind "response")
   so ILY Activity imports them with the journal. Owner test
   sends are stored as viewer_kind "owner" and never
   journalled as hers. This is the one deliberate free-text
   field ("Other:") — text she explicitly sends to Dayne. */
export const landerResponses = sqliteTable("lander_responses", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  viewerKind: text("viewer_kind", { enum: ["owner", "recipient"] })
    .notNull().default("recipient"),
  choice: text("choice").notNull(),
  text: text("text").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const telemetryHeatmap = sqliteTable("telemetry_heatmap", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  viewerKind: text("viewer_kind", { enum: ["owner", "recipient"] })
    .notNull().default("recipient"),
  scene: text("scene").notNull().default(""),
  // Grid cell: x 0..19, y 0..31 (normalised tap position).
  cellX: integer("cell_x").notNull(),
  cellY: integer("cell_y").notNull(),
  tapCount: integer("tap_count").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
