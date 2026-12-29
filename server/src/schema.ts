import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const progress = sqliteTable("progress", {
  id: integer("id").primaryKey(),
  beat: integer("beat").notNull().default(0),
  discovered: text("discovered").notNull().default("[]"),
  fragments: text("fragments").notNull().default("[]"),
  finale: integer("finale").notNull().default(0),
  growth: integer("growth").notNull().default(0),
  // Stored as integer tenths of one approach-progress unit
  // (1600 = 160.0) so fractional awards persist exactly.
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
  // Counted Stage 4 taps completed, 0..160 (fork tap is the 85th).
  step: integer("step").notNull().default(0),
  fork: text("fork").notNull().default(""),
  attempts: integer("attempts").notNull().default(0),
  reward: text("reward").notNull().default(""),
  revisited: text("revisited").notNull().default("[]"),
  // First checkpoint: set on successful Surgery extraction.
  checkpoint: integer("checkpoint").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const houseJourney = sqliteTable("house_journey", {
  id: integer("id").primaryKey(),
  // Kafka house room index (0 = not entered, 1..7 rooms, 8 lab, 9 terrarium).
  room: integer("room").notNull().default(0),
  state: text("state").notNull().default("{}"),
  attempts: integer("attempts").notNull().default(0),
  completed: integer("completed").notNull().default(0),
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
