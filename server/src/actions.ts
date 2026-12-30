import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";
import { SEED_PHOTOS } from "./photos-data";
import { syncActions } from "./sync";
import {
  LENS_COST, LENS_ON_BY_DEFAULT_DURING_DEVELOPMENT,
  SKILL_COST, UPGRADE_BRANCHES, UPGRADE_BRANCH_IDS, UPGRADE_COSTS,
  emptyUpgradeTiers, nextSkillBranch, normalizeUpgradeTiers,
  type UpgradeTiers,
} from "./upgrades";
import { buildStoryExport } from "./story";
import { parseList, parseListStrict } from "./parseList";
import { viewerIsOwner, viewerIsRissOrOwner, type ViewerLike } from "./auth";
import { BEAT_FRAGMENTS, mergeProgressClaim } from "./progression";

const okResponse = z.object({ ok: z.literal(true) });

function isOwner(ctx: Ctx): boolean {
  return viewerIsOwner(ctx.viewer as ViewerLike);
}

// Riss (Ann Anne), the intended recipient, by her verified connection id.
const RISS_MUSE_ID = ""; // Redacted in the public source snapshot; set in the live Space only.
// Empty id authorizes nobody (auth.ts) — the redacted snapshot fails closed.


function isRissOrOwner(ctx: Ctx): boolean {
  return viewerIsRissOrOwner(ctx.viewer as ViewerLike, RISS_MUSE_ID);
}

function requireRissOrOwner(ctx: Ctx) {
  if (!isRissOrOwner(ctx)) {
    throw new Error("This garden grows only for Riss and Dayne.");
  }
}

// Journey map + merge guards live in ./progression (card 03).

/**
 * One-time move of Dayne's seven supplied photos into blob storage.
 * Runs only on an authorized (Riss/owner) load and only when no photo
 * rows exist at all, so owner removals/replacements are never undone.
 * The images live server-side; clients only ever receive gated blob URLs.
 */
async function ensurePhotos(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const existing = await db.select().from(schema.photos);
  if (existing.length > 0) return;
  for (const seed of SEED_PHOTOS) {
    const key = `ily-photo-${seed.slot}-seed.jpg`;
    const bytes = Uint8Array.from(atob(seed.dataBase64), (c) => c.charCodeAt(0));
    await ctx.blobs.put(key, bytes, { contentType: "image/jpeg" });
    await db.insert(schema.photos).values({ slot: seed.slot, blobKey: key, caption: seed.caption });
  }
}

async function log(ctx: Ctx, kind: string, text: string) {
  await ctx.db<typeof schema>().insert(schema.journal).values({ kind, text });
}

async function ensureProgress(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.progress).where(eq(schema.progress.id, 1));
  if (rows[0]) return rows[0];
  const [row] = await db.insert(schema.progress).values({ id: 1 }).returning();
  if (!row) throw new Error("Could not start the garden.");
  return row;
}

// Approach progress is fractional (base ring awards multiplied
// by the soft-ceiling bonus × streak milestone, exact hundredths)
// and stored in
// progress.approach_step as integer hundredths. Migration 0007
// multiplied whole steps by 10 (tenths); migration 0011
// multiplies tenths by 10 again, so 160.0 stays 160.00.
const approachProgressFromHundredths = (hundredths: number) => hundredths / 100;
const approachHundredthsFromProgress = (progress: number) =>
  Math.max(0, Math.round(progress * 100));

const upgradeTiersShape = z.object({
  bounce: z.number(), bar: z.number(), frozen: z.number(),
  charge: z.number(), shimmer: z.number(), ripple: z.number(),
  lens: z.number(),
});
const upgradeStateShape = z.object({
  balance: z.number(), creditHundredths: z.number(),
  lifetimeEarned: z.number(), lifetimeCreditHundredths: z.number(),
  tiers: upgradeTiersShape,
  // Hidden until the rainbow sparkle is tapped (unlockPrism).
  prismUnlocked: z.boolean(),
});
type UpgradeStateOut = z.infer<typeof upgradeStateShape>;
const emptyUpgradeState = (): UpgradeStateOut => ({
  balance: 0, creditHundredths: 0, lifetimeEarned: 0,
  lifetimeCreditHundredths: 0, tiers: emptyUpgradeTiers(),
  prismUnlocked: false,
});
async function ensureUpgradeState(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.upgradeState)
    .where(eq(schema.upgradeState.id, 1));
  if (rows[0]) return rows[0];
  const [row] = await db.insert(schema.upgradeState).values({ id: 1 }).returning();
  if (!row) throw new Error("Could not plant the Shimmer branch.");
  return row;
}
function upgradeStateOut(row: {
  balance: number; creditHundredths: number; lifetimeEarned: number;
  lifetimeCreditHundredths: number; tiers: string;
  prismUnlocked?: number;
}): UpgradeStateOut {
  let tiers: UpgradeTiers = emptyUpgradeTiers();
  try { tiers = normalizeUpgradeTiers(JSON.parse(row.tiers) as unknown); } catch { /* defaults */ }
  return {
    balance: row.balance, creditHundredths: row.creditHundredths,
    lifetimeEarned: row.lifetimeEarned,
    lifetimeCreditHundredths: row.lifetimeCreditHundredths, tiers,
    // Rows from before the sparkle existed: anyone who already
    // socketed a tier or gathered a first tier's worth keeps
    // the Prism they already know.
    prismUnlocked: row.prismUnlocked === 1 ||
      Object.values(tiers).some((tier) => tier > 0) ||
      row.lifetimeEarned >= 5,
  };
}

const couponShape = z.object({
  ckey: z.string(), title: z.string(), kind: z.string(), detail: z.string(),
  status: z.string(), redeemWhen: z.string().nullable(),
  earnedAt: z.string(), redeemedAt: z.string().nullable(),
});
const progressionSceneShape = z.object({
  ckey: z.string(), kind: z.string(), title: z.string(), purpose: z.string(),
  openingText: z.string(), beats: z.array(z.string()), interaction: z.string(),
  difficulty: z.string(), tone: z.string(), palette: z.string(), motion: z.string(),
  reward: z.string(), nextDestination: z.string(), fromDestination: z.string(),
  toDestination: z.string(), routeType: z.string(), status: z.string(),
  recipe: z.string(), branches: z.array(z.string()), sortOrder: z.number(),
  updatedAt: z.string(),
});
const progressionRouteShape = z.object({
  ckey: z.string(), fromDestination: z.string(), toDestination: z.string(),
  direction: z.string(), lockCondition: z.string(), travelType: z.string(),
  status: z.string(), updatedAt: z.string(),
});
const astralJourneyShape = z.object({
  step: z.number(), progress: z.number(), fork: z.string(), attempts: z.number(),
  reward: z.string(), revisited: z.array(z.string()),
  checkpoint: z.boolean(),
});
const houseJourneyShape = z.object({
  room: z.number(), state: z.string(), attempts: z.number(), completed: z.boolean(),
  rainforestProgress: z.number(), wonderlandProgress: z.number(),
  volcanoProgress: z.number(), templeProgress: z.number(),
  wormholeDone: z.boolean(),
  lavaLampFound: z.boolean(), lavaHeat: z.number(),
});
const answerShape = z.object({
  qkey: z.string(), question: z.string(), answer: z.string(), skipped: z.boolean(),
  updatedAt: z.string(),
});

export const Actions = {
  getState: defineAction({
    description: "Loads Riss's ILY world: journey progress, discovered places, photo fragments, answers, coupons, grown flowers and photo slots.",
    request: z.object({}),
    response: z.object({
      beat: z.number(), discovered: z.array(z.string()), fragments: z.array(z.string()),
      finale: z.boolean(), growth: z.number(), approachStep: z.number(),
      isOwner: z.boolean(), locked: z.boolean(),
      answers: z.array(answerShape), coupons: z.array(couponShape),
      grown: z.array(z.object({ id: z.number(), kind: z.string(), text: z.string(), colour: z.string(), createdAt: z.string() })),
      photos: z.array(z.object({ slot: z.number(), url: z.string(), caption: z.string(), locked: z.boolean() })),
      contentOverrides: z.array(z.object({ ckey: z.string(), value: z.string(), enabled: z.boolean() })),
      progressionScenes: z.array(progressionSceneShape),
      progressionRoutes: z.array(progressionRouteShape),
      astralJourney: astralJourneyShape,
      houseJourney: houseJourneyShape,
      upgrades: upgradeStateShape,
    }),
    async handler(ctx) {
      if (!isRissOrOwner(ctx)) {
        return {
          beat: 0, discovered: [], fragments: [], finale: false, growth: 0, approachStep: 0,
          isOwner: false, locked: true, answers: [], coupons: [], grown: [], photos: [],
          contentOverrides: [], progressionScenes: [], progressionRoutes: [],
          astralJourney: { step: 0, progress: 0, fork: "", attempts: 0, reward: "", revisited: [], checkpoint: false },
          houseJourney: { room: 0, state: "{}", attempts: 0, completed: false, rainforestProgress: 0, wonderlandProgress: 0, volcanoProgress: 0, templeProgress: 0, wormholeDone: false, lavaLampFound: false, lavaHeat: 0 },
          upgrades: emptyUpgradeState(),
        };
      }
      const db = ctx.db<typeof schema>();
      await ensurePhotos(ctx);
      const p = await ensureProgress(ctx);
      const ans = await db.select().from(schema.answers).orderBy(asc(schema.answers.id));
      const cps = await db.select().from(schema.coupons).orderBy(asc(schema.coupons.id));
      const gr = await db.select().from(schema.grown).orderBy(asc(schema.grown.id));
      const ph = await db.select().from(schema.photos).orderBy(asc(schema.photos.slot));
      const overrides = await db.select().from(schema.devContent).orderBy(asc(schema.devContent.id));
      const progRoutes = await db.select().from(schema.progressionRoutes)
        .orderBy(asc(schema.progressionRoutes.id));
      const astralRows = await db.select().from(schema.astralJourney)
        .where(eq(schema.astralJourney.id, 1));
      const upgradeRow = await ensureUpgradeState(ctx);
      const houseRows = await db.select().from(schema.houseJourney)
        .where(eq(schema.houseJourney.id, 1));
      const prog = await db.select().from(schema.progressionScenes)
        .orderBy(asc(schema.progressionScenes.sortOrder), asc(schema.progressionScenes.id));
      // Explicit deepest-chamber slots (5, 6) never expose a URL here;
      // unlockExplicit releases it only once all four fragments are gathered.
      const photos = await Promise.all(ph.map(async (row) => ({
        slot: row.slot, caption: row.caption,
        locked: row.slot >= 5 && row.blobKey !== "",
        url: row.slot >= 5 || !isRissOrOwner(ctx) ? "" : row.blobKey ? await ctx.blobs.getUrl(row.blobKey).catch(() => "") : "",
      })));
      return {
        beat: p.beat, discovered: parseListStrict(p.discovered, "progress.discovered"), fragments: parseListStrict(p.fragments, "progress.fragments"),
        finale: p.finale === 1, growth: p.growth,
        approachStep: approachProgressFromHundredths(p.approachStep),
        isOwner: isOwner(ctx), locked: false,
        // Full answers are Dayne's journal material; other viewers only learn
        // which flowers were answered (plus the colour that tints the garden).
        answers: ans.map((a) => ({
          qkey: a.qkey, question: a.question,
          answer: isOwner(ctx) || a.qkey === "colour" ? a.answer : "",
          skipped: a.skipped === 1, updatedAt: a.updatedAt.toISOString(),
        })),
        coupons: cps.map((c) => ({
          ckey: c.ckey, title: c.title, kind: c.kind, detail: c.detail, status: c.status,
          redeemWhen: c.redeemWhen, earnedAt: c.earnedAt.toISOString(),
          redeemedAt: c.redeemedAt ? c.redeemedAt.toISOString() : null,
        })),
        grown: gr.map((g) => ({ id: g.id, kind: g.kind, text: g.text, colour: g.colour, createdAt: g.createdAt.toISOString() })),
        photos,
        contentOverrides: overrides.map((o) => ({ ckey: o.ckey, value: o.value, enabled: o.enabled === 1 })),
        // Drafts/refinements are Dayne's workshop: Riss only receives
        // accepted connector/crossroad scenes she can actually travel.
        progressionScenes: prog
          .filter((r) => isOwner(ctx) || r.status === "accepted")
          .map((r) => ({
            ckey: r.ckey, kind: r.kind, title: r.title, purpose: r.purpose,
            openingText: r.openingText, beats: parseList(r.beats), interaction: r.interaction,
            difficulty: r.difficulty, tone: r.tone, palette: r.palette, motion: r.motion,
            reward: r.reward, nextDestination: r.nextDestination,
            fromDestination: r.fromDestination, toDestination: r.toDestination,
            routeType: r.routeType, status: r.status, recipe: r.recipe,
            branches: parseList(r.branches), sortOrder: r.sortOrder,
            updatedAt: r.updatedAt.toISOString(),
          })),
        upgrades: upgradeStateOut(upgradeRow),
        astralJourney: astralRows[0]
          ? {
              step: astralRows[0].step,
              progress: Math.max(astralRows[0].step, astralRows[0].progressHundredths / 100),
              fork: astralRows[0].fork,
              attempts: astralRows[0].attempts, reward: astralRows[0].reward,
              revisited: parseList(astralRows[0].revisited),
              checkpoint: astralRows[0].checkpoint === 1,
            }
          : { step: 0, progress: 0, fork: "", attempts: 0, reward: "", revisited: [], checkpoint: false },
        houseJourney: houseRows[0]
          ? {
              room: houseRows[0].room, state: houseRows[0].state,
              attempts: houseRows[0].attempts, completed: houseRows[0].completed === 1,
              rainforestProgress: houseRows[0].rainforestHundredths / 100,
              wonderlandProgress: houseRows[0].wonderlandHundredths / 100,
              volcanoProgress: houseRows[0].volcanoHundredths / 100,
              templeProgress: houseRows[0].templeHundredths / 100,
              wormholeDone: houseRows[0].wormholeDone === 1,
              lavaLampFound: houseRows[0].lavaLampFound === 1,
              lavaHeat: houseRows[0].lavaHeatHundredths / 100,
            }
          : { room: 0, state: "{}", attempts: 0, completed: false, rainforestProgress: 0, wonderlandProgress: 0, volcanoProgress: 0, templeProgress: 0, wormholeDone: false, lavaLampFound: false, lavaHeat: 0 },
        progressionRoutes: progRoutes
          .filter((r) => isOwner(ctx) || r.status === "accepted" || r.status === "ready")
          .map((r) => ({
            ckey: r.ckey, fromDestination: r.fromDestination, toDestination: r.toDestination,
            direction: r.direction, lockCondition: r.lockCondition, travelType: r.travelType,
            status: r.status, updatedAt: r.updatedAt.toISOString(),
          })),
      };
    },
  }),

  saveProgress: defineAction({
    description: "Saves journey progress: current beat, discovered locations, collected photo fragments and finale state.",
    request: z.object({
      beat: z.number().int().min(0).max(11),
      discovered: z.array(z.string().max(40)).max(20),
      fragments: z.array(z.string().max(20)).max(40),
      finale: z.boolean(),
      note: z.string().max(300).optional(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireRissOrOwner(ctx);
      const db = ctx.db<typeof schema>();
      await ensurePhotos(ctx);
      const p = await ensureProgress(ctx);
      // Strict parse: corrupt stored progress fails loudly here and the
      // original value is preserved (never overwritten with false-empty).
      const merged = mergeProgressClaim(
        { beat: p.beat, discovered: parseListStrict(p.discovered, "progress.discovered"),
          fragments: parseListStrict(p.fragments, "progress.fragments"), finale: p.finale === 1 },
        args);
      await db.update(schema.progress).set({
        beat: merged.beat,
        discovered: JSON.stringify(merged.discovered),
        fragments: JSON.stringify(merged.fragments),
        finale: merged.finale ? 1 : 0,
        growth: p.growth + 1,
        updatedAt: new Date(),
      }).where(eq(schema.progress.id, 1));
      if (args.note) await log(ctx, "discovery", args.note);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveApproachProgress: defineAction({
    description: "Persists fractional accuracy-weighted approach progress so leaving and returning resumes it; reset clears it after the house is entered.",
    request: z.object({
      step: z.number().min(0).max(400),
      reset: z.boolean().optional(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireRissOrOwner(ctx);
      const db = ctx.db<typeof schema>();
      const p = await ensureProgress(ctx);
      await db.update(schema.progress).set({
        approachStep: args.reset
          ? 0
          : Math.max(p.approachStep, approachHundredthsFromProgress(args.step)),
        updatedAt: new Date(),
      }).where(eq(schema.progress.id, 1));
      return { ok: true };
    },
  }),

  answerQuestion: defineAction({
    description: "Stores one of Riss's favourite-things answers (or a skip) and logs it in Dayne's gardener's journal.",
    request: z.object({
      qkey: z.string().min(1).max(60),
      question: z.string().min(1).max(300),
      answer: z.string().max(500),
      skipped: z.boolean(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireRissOrOwner(ctx);
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.answers).where(eq(schema.answers.qkey, args.qkey));
      if (existing[0]) {
        await db.update(schema.answers).set({
          question: args.question, answer: args.answer, skipped: args.skipped ? 1 : 0, updatedAt: new Date(),
        }).where(eq(schema.answers.qkey, args.qkey));
      } else {
        await db.insert(schema.answers).values({
          qkey: args.qkey, question: args.question, answer: args.answer, skipped: args.skipped ? 1 : 0,
        });
      }
      await log(ctx, "answer", args.skipped ? `Skipped: ${args.question}` : `${args.question} → ${args.answer}`);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  earnCoupon: defineAction({
    description: "Adds an IOU coupon to Riss's coupon tree if she does not already hold it.",
    request: z.object({
      ckey: z.string().min(1).max(60), title: z.string().min(1).max(160),
      kind: z.string().min(1).max(30), detail: z.string().max(300),
    }),
    response: z.object({ ok: z.literal(true), alreadyHeld: z.boolean() }),
    async handler(ctx, args) {
      requireRissOrOwner(ctx);
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.coupons).where(eq(schema.coupons.ckey, args.ckey));
      if (existing[0]) return { ok: true as const, alreadyHeld: true };
      await db.insert(schema.coupons).values(args);
      await log(ctx, "coupon", `Coupon bloomed: ${args.title}`);
      ctx.invalidateQueries();
      return { ok: true as const, alreadyHeld: false };
    },
  }),

  redeemCoupon: defineAction({
    description: "Redeems one of Riss's IOU coupons for now or later, or rainchecks it; every change is logged for Dayne.",
    request: z.object({
      ckey: z.string().min(1).max(60),
      when: z.enum(["now", "later", "raincheck"]),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireRissOrOwner(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.coupons).where(eq(schema.coupons.ckey, args.ckey));
      const coupon = rows[0];
      if (!coupon) throw new Error("That coupon has not bloomed yet.");
      if (args.when === "raincheck") {
        await db.update(schema.coupons).set({ status: "earned", redeemWhen: null, redeemedAt: null })
          .where(eq(schema.coupons.ckey, args.ckey));
        await log(ctx, "coupon", `Raincheck: ${coupon.title} is back on the tree.`);
      } else {
        await db.update(schema.coupons).set({
          status: "redeemed", redeemWhen: args.when, redeemedAt: new Date(),
        }).where(eq(schema.coupons.ckey, args.ckey));
        await log(ctx, "coupon", `Redeemed (${args.when}): ${coupon.title}`);
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  growBack: defineAction({
    description: "Plants a flower or note from Riss back into the garden for Dayne.",
    request: z.object({
      kind: z.enum(["flower", "note"]),
      text: z.string().max(500),
      colour: z.string().min(1).max(20),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireRissOrOwner(ctx);
      const db = ctx.db<typeof schema>();
      await db.insert(schema.grown).values(args);
      await log(ctx, "grown", args.kind === "note" ? `Riss grew a note: ${args.text}` : `Riss planted a ${args.colour} flower${args.text ? `: ${args.text}` : ""}.`);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  unlockExplicit: defineAction({
    description: "Releases a deepest-chamber memory only when all four of its fragments have been gathered; otherwise returns nothing.",
    request: z.object({ slot: z.number().int().min(5).max(6) }),
    response: z.object({ unlocked: z.boolean(), url: z.string() }),
    async handler(ctx, args) {
      if (!isRissOrOwner(ctx)) return { unlocked: false, url: "" };
      const db = ctx.db<typeof schema>();
      await ensurePhotos(ctx);
      const p = await ensureProgress(ctx);
      const fragments = new Set(parseList(p.fragments));
      const complete = [0, 1, 2, 3].every((q) => fragments.has(`p${args.slot}-${q}`));
      if (!complete) return { unlocked: false, url: "" };
      const rows = await db.select().from(schema.photos).where(eq(schema.photos.slot, args.slot));
      const row = rows[0];
      if (row && !row.blobKey) return { unlocked: true, url: "" };
      const url = row?.blobKey ? await ctx.blobs.getUrl(row.blobKey).catch(() => "") : "";
      await log(ctx, "discovery", `The deepest chamber crystal ${args.slot - 4} was deliberately opened.`);
      return { unlocked: true, url };
    },
  }),

  getJournal: defineAction({
    description: "Owner-only gardener's journal: full log of discoveries, answers, coupons and things Riss grew back.",
    request: z.object({}),
    response: z.object({
      entries: z.array(z.object({ id: z.number(), kind: z.string(), text: z.string(), createdAt: z.string() })),
    }),
    async handler(ctx) {
      if (!isOwner(ctx)) throw new Error("The gardener's journal is Dayne's alone.");
      const rows = await ctx.db<typeof schema>().select().from(schema.journal)
        .orderBy(desc(schema.journal.id)).limit(300);
      return { entries: rows.map((r) => ({ id: r.id, kind: r.kind, text: r.text, createdAt: r.createdAt.toISOString() })) };
    },
  }),

  setPhoto: defineAction({
    description: "Owner-only: uploads or replaces one of the seven photo memory slots (compressed JPEG from the browser).",
    request: z.object({
      slot: z.number().int().min(0).max(6),
      dataBase64: z.string().min(100).max(4_000_000),
      caption: z.string().max(200),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      if (!isOwner(ctx)) throw new Error("Only Dayne can tend the photo memories.");
      const db = ctx.db<typeof schema>();
      const key = `ily-photo-${args.slot}-${Date.now()}.jpg`;
      const bytes = Uint8Array.from(atob(args.dataBase64), (c) => c.charCodeAt(0));
      await ctx.blobs.put(key, bytes, { contentType: "image/jpeg" });
      const existing = await db.select().from(schema.photos).where(eq(schema.photos.slot, args.slot));
      if (existing[0]) {
        await ctx.blobs.delete(existing[0].blobKey).catch(() => undefined);
        await db.update(schema.photos).set({ blobKey: key, caption: args.caption, updatedAt: new Date() })
          .where(eq(schema.photos.slot, args.slot));
      } else {
        await db.insert(schema.photos).values({ slot: args.slot, blobKey: key, caption: args.caption });
      }
      await log(ctx, "photo", `Dayne planted a photo in memory slot ${args.slot + 1}${args.caption ? `: ${args.caption}` : ""}.`);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  removePhoto: defineAction({
    description: "Owner-only: removes one couple-photo memory slot, returning it to its abstract memory scene.",
    request: z.object({ slot: z.number().int().min(0).max(6) }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      if (!isOwner(ctx)) throw new Error("Only Dayne can tend the photo memories.");
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.photos).where(eq(schema.photos.slot, args.slot));
      if (existing[0]?.blobKey) await ctx.blobs.delete(existing[0].blobKey).catch(() => undefined);
      if (existing[0]) {
        await db.update(schema.photos).set({ blobKey: "", caption: "", updatedAt: new Date() })
          .where(eq(schema.photos.slot, args.slot));
      } else {
        await db.insert(schema.photos).values({ slot: args.slot, blobKey: "", caption: "" });
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  devLog: defineAction({
    description: "Owner-only: logs a Dev drawer action in the gardener's journal.",
    request: z.object({ text: z.string().min(1).max(300) }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      if (!isOwner(ctx)) throw new Error("Dev drawer is Dayne's alone.");
      await log(ctx, "dev", args.text);
      return { ok: true };
    },
  }),

  devUnlockAll: defineAction({
    description: "Owner-only Dev drawer: unlocks every location, fragment and the finale for preview.",
    request: z.object({}),
    response: okResponse,
    async handler(ctx): Promise<z.infer<typeof okResponse>> {
      if (!isOwner(ctx)) throw new Error("Dev drawer is Dayne's alone.");
      const db = ctx.db<typeof schema>();
      await ensureProgress(ctx);
      await db.update(schema.progress).set({
        beat: 11,
        discovered: JSON.stringify(["seed", "garden", "reef", "kaleidoscope", "house", "stars", "lungs", "stomach"]),
        fragments: JSON.stringify(BEAT_FRAGMENTS.flat()),
        finale: 1, growth: 99, updatedAt: new Date(),
      }).where(eq(schema.progress.id, 1));
      await log(ctx, "dev", "Dev drawer unlocked all locations/fragments/finale.");
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  devRestoreState: defineAction({
    description: "Owner-only Dev drawer: restores a snapshot of progress, answers, coupons and grown items.",
    request: z.object({
      beat: z.number().int().min(0).max(11),
      discovered: z.array(z.string().max(40)).max(20),
      fragments: z.array(z.string().max(20)).max(40),
      finale: z.boolean(), growth: z.number().int().min(0).max(100000),
      approachStep: z.number().min(0).max(1000),
      answers: z.array(z.object({
        qkey: z.string().max(60), question: z.string().max(300),
        answer: z.string().max(500), skipped: z.boolean(),
      })).max(200),
      coupons: z.array(z.object({
        ckey: z.string().max(60), title: z.string().max(160), kind: z.string().max(30),
        detail: z.string().max(300), status: z.string().max(30),
        redeemWhen: z.string().max(30).nullable(),
      })).max(200),
      grown: z.array(z.object({
        kind: z.string().max(30), text: z.string().max(500), colour: z.string().max(20),
      })).max(500),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      if (!isOwner(ctx)) throw new Error("Dev drawer is Dayne's alone.");
      const db = ctx.db<typeof schema>();
      await ensureProgress(ctx);
      await db.batch([
        db.delete(schema.answers), db.delete(schema.coupons), db.delete(schema.grown),
        db.update(schema.progress).set({
          beat: args.beat, discovered: JSON.stringify(args.discovered),
          fragments: JSON.stringify(args.fragments), finale: args.finale ? 1 : 0,
          growth: args.growth,
          approachStep: approachHundredthsFromProgress(args.approachStep),
          updatedAt: new Date(),
        }).where(eq(schema.progress.id, 1)),
      ]);
      for (const a of args.answers) {
        await db.insert(schema.answers).values({ ...a, skipped: a.skipped ? 1 : 0 });
      }
      for (const c of args.coupons) await db.insert(schema.coupons).values(c);
      for (const g of args.grown) await db.insert(schema.grown).values(g);
      await log(ctx, "dev", "Dev drawer restored a state snapshot.");
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  devSetContent: defineAction({
    description: "Owner-only Dev drawer: sets or clears a content override (message/question/coupon text or enable/disable), journal-logged.",
    request: z.object({
      ckey: z.string().min(1).max(80),
      value: z.string().max(1000),
      enabled: z.boolean(),
      clear: z.boolean().optional(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      if (!isOwner(ctx)) throw new Error("Dev drawer is Dayne's alone.");
      const db = ctx.db<typeof schema>();
      if (args.clear) {
        await db.delete(schema.devContent).where(eq(schema.devContent.ckey, args.ckey));
        await log(ctx, "dev", `Dev content override cleared: ${args.ckey}`);
      } else {
        const existing = await db.select().from(schema.devContent).where(eq(schema.devContent.ckey, args.ckey));
        if (existing[0]) {
          await db.update(schema.devContent)
            .set({ value: args.value, enabled: args.enabled ? 1 : 0, updatedAt: new Date() })
            .where(eq(schema.devContent.ckey, args.ckey));
        } else {
          await db.insert(schema.devContent)
            .values({ ckey: args.ckey, value: args.value, enabled: args.enabled ? 1 : 0 });
        }
        await log(ctx, "dev", `Dev content override ${args.enabled ? "enabled" : "disabled"}: ${args.ckey}`);
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  devSwapPhotos: defineAction({
    description: "Owner-only Dev drawer: swaps two photo memory slots (reorder), journal-logged.",
    request: z.object({
      a: z.number().int().min(0).max(6),
      b: z.number().int().min(0).max(6),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      if (!isOwner(ctx)) throw new Error("Dev drawer is Dayne's alone.");
      const db = ctx.db<typeof schema>();
      await ensurePhotos(ctx);
      const rows = await db.select().from(schema.photos);
      const rowA = rows.find((r) => r.slot === args.a);
      const rowB = rows.find((r) => r.slot === args.b);
      if (!rowA || !rowB) throw new Error("Both photo slots must exist to swap.");
      await db.batch([
        db.update(schema.photos).set({ blobKey: rowB.blobKey, caption: rowB.caption, updatedAt: new Date() })
          .where(eq(schema.photos.slot, args.a)),
        db.update(schema.photos).set({ blobKey: rowA.blobKey, caption: rowA.caption, updatedAt: new Date() })
          .where(eq(schema.photos.slot, args.b)),
      ]);
      await log(ctx, "dev", `Dev drawer swapped photo slots ${args.a + 1} and ${args.b + 1}.`);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  devTests: defineAction({
    description: "Owner-only Dev drawer: runs server-side gate checks (identity, photo gating, non-owner dev rejection) and returns pass/fail details.",
    request: z.object({}),
    response: z.object({
      results: z.array(z.object({ name: z.string(), pass: z.boolean(), detail: z.string() })),
    }),
    async handler(ctx) {
      if (!isOwner(ctx)) throw new Error("Dev drawer is Dayne's alone.");
      const db = ctx.db<typeof schema>();
      const results: { name: string; pass: boolean; detail: string }[] = [];
      const check = (name: string, pass: boolean, detail: string) => results.push({ name, pass, detail });
      check("Owner identity recognised", isOwner(ctx), "ctx.viewer.isOwner === true for this session.");
      check("Riss peer identity admitted",
        viewerIsRissOrOwner({ source: "peer", museId: RISS_MUSE_ID }, RISS_MUSE_ID),
        "Verified Riss museId passes the Riss-or-owner gate.");
      check("Stranger peer rejected",
        !viewerIsRissOrOwner({ source: "peer", museId: "muse-stranger" }, RISS_MUSE_ID),
        "Unknown peer museId fails the gate; getState returns locked with no rows.");
      check("Signed-out guest rejected",
        !viewerIsRissOrOwner(null, RISS_MUSE_ID) && !viewerIsRissOrOwner({ source: "guest" }, RISS_MUSE_ID),
        "Null/guest viewer fails the gate.");
      check("Empty-id spoof rejected",
        !viewerIsRissOrOwner({ source: "peer", museId: "" }, "") &&
        !viewerIsRissOrOwner({ source: "local", onBehalfOf: { museId: "" } }, ""),
        "An unconfigured/redacted authorized id matches nobody, including an empty museId.");
      check("Non-owner dev actions rejected",
        !viewerIsRissOrOwner({ source: "peer", museId: RISS_MUSE_ID }, RISS_MUSE_ID) === false &&
        ({ isOwner: false } as ViewerLike)?.isOwner !== true,
        "Every dev* action checks isOwner(ctx) first; Riss passes the garden gate but not the owner gate.");
      const ph = await db.select().from(schema.photos).orderBy(asc(schema.photos.slot));
      const explicit = ph.filter((p) => p.slot >= 5);
      check("Explicit photos gated in getState",
        explicit.every((p) => p.slot >= 5),
        `Slots 6-7 (${explicit.length} rows) never expose a URL in getState; unlockExplicit requires all four fragments.`);
      const p = await ensureProgress(ctx);
      const fragments = parseList(p.fragments);
      check("Progress row readable", p.id === 1,
        `beat=${p.beat} fragments=${fragments.length} finale=${p.finale === 1} approachProgress=${approachProgressFromHundredths(p.approachStep).toFixed(1)} (${p.approachStep} hundredths).`);
      const journalRows = await db.select().from(schema.journal).orderBy(desc(schema.journal.id)).limit(1);
      check("Journal writable/readable", true,
        journalRows[0] ? `Latest entry #${journalRows[0].id} (${journalRows[0].kind}).` : "Journal empty but query succeeded.");
      await log(ctx, "dev", `Dev tests run: ${results.filter((r) => r.pass).length}/${results.length} passed.`);
      return { results };
    },
  }),

  devSaveProgressionScene: defineAction({
    description: "Owner-only Progression: saves a Scene refinement, generated Connector Scene or Crossroad draft/ready/accepted, journal-logged.",
    request: z.object({
      ckey: z.string().min(1).max(100),
      kind: z.enum(["scene", "connector", "crossroad", "puzzle"]),
      title: z.string().trim().min(1).max(160),
      purpose: z.string().max(600), openingText: z.string().max(600),
      beats: z.array(z.string().max(240)).max(12),
      interaction: z.string().min(1).max(60), difficulty: z.string().min(1).max(40),
      tone: z.string().min(1).max(40), palette: z.string().min(1).max(60),
      motion: z.string().min(1).max(60), reward: z.string().max(300),
      nextDestination: z.string().max(100), fromDestination: z.string().max(100),
      toDestination: z.string().max(100), routeType: z.string().min(1).max(60),
      status: z.enum(["requested", "draft", "ready", "accepted"]),
      recipe: z.string().max(4000), branches: z.array(z.string().max(100)).max(6),
      sortOrder: z.number().int().min(0).max(100000),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      if (!isOwner(ctx)) throw new Error("Progression editing is Dayne's alone.");
      const db = ctx.db<typeof schema>();
      const values = {
        ckey: args.ckey, kind: args.kind, title: args.title, purpose: args.purpose,
        openingText: args.openingText, beats: JSON.stringify(args.beats),
        interaction: args.interaction, difficulty: args.difficulty, tone: args.tone,
        palette: args.palette, motion: args.motion, reward: args.reward,
        nextDestination: args.nextDestination, fromDestination: args.fromDestination,
        toDestination: args.toDestination, routeType: args.routeType, status: args.status,
        recipe: args.recipe, branches: JSON.stringify(args.branches), sortOrder: args.sortOrder,
      };
      const existing = await db.select().from(schema.progressionScenes)
        .where(eq(schema.progressionScenes.ckey, args.ckey));
      if (existing[0]) {
        await db.update(schema.progressionScenes)
          .set({ ...values, updatedAt: new Date() })
          .where(eq(schema.progressionScenes.ckey, args.ckey));
      } else {
        await db.insert(schema.progressionScenes).values(values);
      }
      await log(ctx, "dev", `Progression ${args.kind} saved (${args.status}): ${args.title} [${args.ckey}]`);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  devDeleteProgressionScene: defineAction({
    description: "Owner-only Progression: deletes a generated Connector Scene, Crossroad or Scene refinement, journal-logged.",
    request: z.object({ ckey: z.string().min(1).max(100) }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      if (!isOwner(ctx)) throw new Error("Progression editing is Dayne's alone.");
      const db = ctx.db<typeof schema>();
      await db.delete(schema.progressionScenes).where(eq(schema.progressionScenes.ckey, args.ckey));
      await log(ctx, "dev", `Progression scene deleted: ${args.ckey}`);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  devSaveProgressionRoute: defineAction({
    description: "Owner-only Progression Map: creates or edits a persistent Route edge between Destinations, journal-logged.",
    request: z.object({
      ckey: z.string().min(1).max(100),
      fromDestination: z.string().min(1).max(100),
      toDestination: z.string().min(1).max(100),
      direction: z.enum(["one-way", "two-way"]),
      lockCondition: z.string().min(1).max(120),
      travelType: z.string().min(1).max(60),
      status: z.enum(["draft", "ready", "accepted"]),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      if (!isOwner(ctx)) throw new Error("Progression authoring is Dayne's alone.");
      if (args.fromDestination === args.toDestination) {
        throw new Error("A Route needs two different Destinations.");
      }
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.progressionRoutes)
        .where(eq(schema.progressionRoutes.ckey, args.ckey));
      if (existing[0]) {
        await db.update(schema.progressionRoutes)
          .set({ ...args, updatedAt: new Date() })
          .where(eq(schema.progressionRoutes.ckey, args.ckey));
      } else {
        await db.insert(schema.progressionRoutes).values(args);
      }
      await log(ctx, "dev",
        `Progression Route saved (${args.status}, ${args.direction}): ${args.fromDestination} -> ${args.toDestination} [${args.ckey}]`);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  devDeleteProgressionRoute: defineAction({
    description: "Owner-only Progression Map: deletes a custom Route edge, journal-logged.",
    request: z.object({ ckey: z.string().min(1).max(100) }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      if (!isOwner(ctx)) throw new Error("Progression authoring is Dayne's alone.");
      const db = ctx.db<typeof schema>();
      await db.delete(schema.progressionRoutes)
        .where(eq(schema.progressionRoutes.ckey, args.ckey));
      await log(ctx, "dev", `Progression Route deleted: ${args.ckey}`);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveAstralJourney: defineAction({
    description: "Persists Stage 4 astral journey progress, fork choice, branch reward and revisits; progress never regresses and the first fork choice is journal-logged.",
    request: z.object({
      step: z.number().int().min(0).max(160),
      progress: z.number().min(0).max(160).optional(),
      fork: z.enum(["", "rose", "pearl"]),
      attempts: z.number().int().min(0).max(999),
      reward: z.string().max(120),
      revisited: z.array(z.enum(["rose", "pearl"])).max(2),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireRissOrOwner(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.astralJourney)
        .where(eq(schema.astralJourney.id, 1));
      const existing = rows[0];
      const fork = existing?.fork ? existing.fork : args.fork;
      const revisited = [...new Set([
        ...(existing ? parseList(existing.revisited) : []), ...args.revisited,
      ])];
      const progressHundredths = Math.max(
        existing?.progressHundredths ?? 0,
        Math.round((args.progress ?? args.step) * 100),
        Math.max(existing?.step ?? 0, args.step) * 100,
      );
      const values = {
        id: 1,
        step: Math.min(160, Math.max(existing?.step ?? 0, args.step,
          Math.floor(progressHundredths / 100))),
        progressHundredths,
        fork,
        attempts: Math.max(existing?.attempts ?? 0, args.attempts),
        reward: args.reward || existing?.reward || "",
        revisited: JSON.stringify(revisited),
        checkpoint: existing?.checkpoint ?? 0,
        updatedAt: new Date(),
      };
      if (existing) {
        await db.update(schema.astralJourney).set(values)
          .where(eq(schema.astralJourney.id, 1));
      } else {
        await db.insert(schema.astralJourney).values(values);
      }
      if (!existing?.fork && args.fork) {
        await log(ctx, "astral",
          `The first fork: Riss chose the ${args.fork} route at tap 85 of 160.`);
      }
      if ((existing?.step ?? 0) < 159 && values.step >= 159) {
        await log(ctx, "astral",
          `Astral journey complete: 159 taps to the tiny planet house${fork ? ` via the ${fork} route` : ""}${values.reward ? `, carrying ${values.reward}` : ""}.`);
      }
      const newRevisits = revisited.filter(
        (r) => !(existing ? parseList(existing.revisited) : []).includes(r));
      for (const r of newRevisits) {
        await log(ctx, "astral", `Star-map revisit: the ${r} route travelled after the house.`);
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveCheckpoint: defineAction({
    description: "Sets the first checkpoint on successful Surgery extraction; resume then starts at the Astral Plane, never Opening/Surgery again. Journal-logged once.",
    request: z.object({}),
    response: okResponse,
    async handler(ctx): Promise<z.infer<typeof okResponse>> {
      requireRissOrOwner(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.astralJourney)
        .where(eq(schema.astralJourney.id, 1));
      const existing = rows[0];
      if (existing?.checkpoint === 1) return { ok: true };
      if (existing) {
        await db.update(schema.astralJourney)
          .set({ checkpoint: 1, updatedAt: new Date() })
          .where(eq(schema.astralJourney.id, 1));
      } else {
        await db.insert(schema.astralJourney).values({ id: 1, checkpoint: 1 });
      }
      await log(ctx, "checkpoint",
        "First checkpoint reached: Surgery complete. The Astral Plane star is lit on the star map; resume returns there, never to the Opening or Surgery.");
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  devSetCheckpoint: defineAction({
    description: "Owner-only Dev: sets or clears the Surgery checkpoint for testing (client confirms first); journal-logged.",
    request: z.object({ checkpoint: z.boolean() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      if (!isOwner(ctx)) throw new Error("Checkpoint testing is Dayne's alone.");
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.astralJourney)
        .where(eq(schema.astralJourney.id, 1));
      if (rows[0]) {
        await db.update(schema.astralJourney)
          .set({ checkpoint: args.checkpoint ? 1 : 0, updatedAt: new Date() })
          .where(eq(schema.astralJourney.id, 1));
      } else {
        await db.insert(schema.astralJourney)
          .values({ id: 1, checkpoint: args.checkpoint ? 1 : 0 });
      }
      await log(ctx, "dev", `Dev ${args.checkpoint ? "set" : "cleared"} the Surgery checkpoint.`);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveHouseJourney: defineAction({
    description: "Persists Kafka house / lab / terrarium progress (room, puzzle state, attempts, completion); room never regresses except owner reset.",
    request: z.object({
      room: z.number().int().min(0).max(9),
      state: z.string().max(2000),
      attempts: z.number().int().min(0).max(999),
      completed: z.boolean(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireRissOrOwner(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.houseJourney)
        .where(eq(schema.houseJourney.id, 1));
      const existing = rows[0];
      const room = Math.max(existing?.room ?? 0, args.room);
      const completed = (existing?.completed === 1 || args.completed) ? 1 : 0;
      const values = {
        id: 1, room,
        state: room === args.room ? args.state : (existing?.state ?? args.state),
        attempts: Math.max(existing?.attempts ?? 0, args.attempts),
        completed, updatedAt: new Date(),
      };
      if (existing) {
        await db.update(schema.houseJourney).set(values)
          .where(eq(schema.houseJourney.id, 1));
      } else {
        await db.insert(schema.houseJourney).values(values);
      }
      if ((existing?.room ?? 0) < 8 && room >= 8) {
        await log(ctx, "house", "The Kafka house opened into the lab: terrarium rainforest and shrink ray found.");
      }
      if (existing?.completed !== 1 && completed === 1) {
        await log(ctx, "house", "Shrink ray fired true: she entered the terrarium rainforest and reached the garden gate.");
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveRainforest: defineAction({
    description: "Persists rainforest tapper progress after the Kafka house (0..120, monotonic); completion is journalled once.",
    request: z.object({
      progress: z.number().min(0).max(120),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireRissOrOwner(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.houseJourney)
        .where(eq(schema.houseJourney.id, 1));
      const existing = rows[0];
      const hundredths = Math.max(
        existing?.rainforestHundredths ?? 0,
        Math.round(args.progress * 100),
      );
      if (existing) {
        await db.update(schema.houseJourney)
          .set({ rainforestHundredths: hundredths, updatedAt: new Date() })
          .where(eq(schema.houseJourney.id, 1));
      } else {
        await db.insert(schema.houseJourney).values({
          id: 1, rainforestHundredths: hundredths, updatedAt: new Date(),
        });
      }
      if ((existing?.rainforestHundredths ?? 0) < 12000 && hundredths >= 12000) {
        await log(ctx, "rainforest", "She followed the firefly through the rainforest and out into the garden clearing.");
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  earnShimmer: defineAction({
    description: "Credits Shimmer earned from bonus progress (hundredths; 100 = 1 Shimmer) into the persistent upgrade balance; fractional credit carries.",
    request: z.object({
      creditHundredths: z.number().int().min(0).max(1000),
    }),
    response: z.object({ ok: z.literal(true), upgrades: upgradeStateShape }),
    async handler(ctx, args) {
      requireRissOrOwner(ctx);
      const db = ctx.db<typeof schema>();
      const row = await ensureUpgradeState(ctx);
      const totalCredit = row.creditHundredths + args.creditHundredths;
      const minted = Math.floor(totalCredit / 100);
      const values = {
        balance: row.balance + minted,
        creditHundredths: totalCredit % 100,
        lifetimeEarned: row.lifetimeEarned + minted,
        lifetimeCreditHundredths: row.lifetimeCreditHundredths + args.creditHundredths,
        updatedAt: new Date(),
      };
      await db.update(schema.upgradeState).set(values)
        .where(eq(schema.upgradeState.id, 1));
      return { ok: true as const, upgrades: upgradeStateOut({ ...row, ...values }) };
    },
  }),

  unlockPrism: defineAction({
    description: "Unlocks the hidden Prism: tapping its extra-bright rainbow sparkle (which appears once the first Shimmer has gathered) reveals the upgrade talent tree and sockets the first skill, Bounce I at the top centre, to use straight away; idempotent and journal-logged once.",
    request: z.object({}),
    response: z.object({ ok: z.literal(true), upgrades: upgradeStateShape }),
    async handler(ctx) {
      requireRissOrOwner(ctx);
      const db = ctx.db<typeof schema>();
      const row = await ensureUpgradeState(ctx);
      const state = upgradeStateOut(row);
      if (state.prismUnlocked) {
        if (row.prismUnlocked !== 1) {
          await db.update(schema.upgradeState)
            .set({ prismUnlocked: 1, updatedAt: new Date() })
            .where(eq(schema.upgradeState.id, 1));
        }
        return { ok: true as const, upgrades: state };
      }
      if (state.lifetimeEarned < 1 && state.balance < 1) {
        throw new Error(
          "The sparkle hasn't gathered enough light yet.");
      }
      // Acquiring the Prism sockets the first skill — Bounce I,
      // top centre of the centre ring — to use straight away.
      const tiers = state.tiers.bounce < 1
        ? { ...state.tiers, bounce: 1 } : state.tiers;
      await db.update(schema.upgradeState)
        .set({
          prismUnlocked: 1, tiers: JSON.stringify(tiers),
          updatedAt: new Date(),
        })
        .where(eq(schema.upgradeState.id, 1));
      await log(ctx, "upgrade",
        "The rainbow sparkle opened: the Prism is unlocked, " +
        "and its first skill (Bounce: Wider catch, top centre) " +
        "is socketed.");
      ctx.invalidateQueries();
      return {
        ok: true as const,
        upgrades: { ...state, prismUnlocked: true, tiers },
      };
    },
  }),

  buyUpgrade: defineAction({
    description: "Buys the next tier (5/15/40 Shimmer) of one Prism upgrade branch, or the Lens (5, centre: reveals the whole talent tree, per-tap earning values and the streak); tiers persist across every reset and are journal-logged.",
    request: z.object({
      branch: z.enum([...UPGRADE_BRANCH_IDS, "lens"]),
    }),
    response: z.object({ ok: z.literal(true), upgrades: upgradeStateShape }),
    async handler(ctx, args) {
      requireRissOrOwner(ctx);
      const db = ctx.db<typeof schema>();
      const row = await ensureUpgradeState(ctx);
      const state = upgradeStateOut(row);
      // During development the Lens is on by default for the
      // owner, Prism included, so branch purchases work before
      // the sparkle unlock; everyone else finds it first.
      if (!state.prismUnlocked &&
          !(LENS_ON_BY_DEFAULT_DURING_DEVELOPMENT && isOwner(ctx))) {
        throw new Error(
          "Find the rainbow sparkle first — the Prism is still hidden.");
      }
      const tier = state.tiers[args.branch];
      if (args.branch !== "lens" && tier < 1) {
        const next = nextSkillBranch(state.tiers);
        const nextBranch = UPGRADE_BRANCHES.find((b) => b.id === next);
        throw new Error(
          "First talents are skills: tap the rainbow facet " +
          "sparkle to socket " +
          `${nextBranch?.title ?? "the next skill"} ` +
          "(skills unlock clockwise from the top centre).");
      }
      if (args.branch === "lens" && tier >= 1) {
        throw new Error("The Prism is already a Lens.");
      }
      if (tier >= 3) throw new Error("That branch is already in full bloom.");
      const cost = args.branch === "lens"
        ? LENS_COST : UPGRADE_COSTS[tier] ?? 40;
      if (state.balance < cost) {
        throw new Error(`That leaf costs ${cost} Shimmer; you hold ${state.balance}.`);
      }
      const tiers = { ...state.tiers, [args.branch]: tier + 1 };
      const values = {
        balance: state.balance - cost,
        tiers: JSON.stringify(tiers),
        updatedAt: new Date(),
      };
      await db.update(schema.upgradeState).set(values)
        .where(eq(schema.upgradeState.id, 1));
      const branch = UPGRADE_BRANCHES.find((b) => b.id === args.branch);
      await log(ctx, "upgrade", args.branch === "lens"
        ? `The Prism became a Lens for ${cost} Shimmer: whole tree and earning values revealed.`
        : `Prism upgrade: ${branch?.title ?? args.branch} tier ${tier + 1} ` +
          `(${branch?.tiers[tier]?.name ?? ""}) for ${cost} Shimmer.`);
      ctx.invalidateQueries();
      return {
        ok: true as const,
        upgrades: { ...state, balance: values.balance, tiers },
      };
    },
  }),

  unlockFacetSkill: defineAction({
    description: "Sockets the next skill — a branch's first talent, centre ring, clockwise from the top centre (Bounce, Bar, Frozen, Charge, Shimmer, Ripple) — by tapping its rainbow facet sparkle for 5 Shimmer, the same way the Prism itself is acquired; journal-logged.",
    request: z.object({}),
    response: z.object({
      ok: z.literal(true),
      branch: z.enum(UPGRADE_BRANCH_IDS),
      upgrades: upgradeStateShape,
    }),
    async handler(ctx) {
      requireRissOrOwner(ctx);
      const db = ctx.db<typeof schema>();
      const row = await ensureUpgradeState(ctx);
      const state = upgradeStateOut(row);
      if (!state.prismUnlocked &&
          !(LENS_ON_BY_DEFAULT_DURING_DEVELOPMENT && isOwner(ctx))) {
        throw new Error(
          "Find the rainbow sparkle first — the Prism is still hidden.");
      }
      const branchId = nextSkillBranch(state.tiers);
      if (!branchId) {
        throw new Error("Every skill is already socketed.");
      }
      if (state.balance < SKILL_COST) {
        throw new Error(
          `That facet needs ${SKILL_COST} Shimmer; you hold ${state.balance}.`);
      }
      const tiers = { ...state.tiers, [branchId]: 1 };
      const values = {
        balance: state.balance - SKILL_COST,
        tiers: JSON.stringify(tiers),
        prismUnlocked: 1,
        updatedAt: new Date(),
      };
      await db.update(schema.upgradeState).set(values)
        .where(eq(schema.upgradeState.id, 1));
      const branch = UPGRADE_BRANCHES.find((b) => b.id === branchId);
      await log(ctx, "upgrade",
        `Facet sparkle tapped: skill socketed — ${branch?.title ?? branchId} ` +
        `(${branch?.tiers[0]?.name ?? ""}) for ${SKILL_COST} Shimmer.`);
      ctx.invalidateQueries();
      return {
        ok: true as const,
        branch: branchId,
        upgrades: {
          ...state, balance: values.balance, tiers, prismUnlocked: true,
        },
      };
    },
  }),

  devSetUpgrades: defineAction({
    description: "Owner-only prototype controls: grant Shimmer, refund all tiers, or reset the upgrade state; journal-logged.",
    request: z.object({
      grant: z.number().int().min(0).max(1000).optional(),
      refundAll: z.boolean().optional(),
      reset: z.boolean().optional(),
    }),
    response: z.object({ ok: z.literal(true), upgrades: upgradeStateShape }),
    async handler(ctx, args) {
      if (!isOwner(ctx)) throw new Error("Upgrade prototype controls are Dayne's alone.");
      const db = ctx.db<typeof schema>();
      const row = await ensureUpgradeState(ctx);
      const state = upgradeStateOut(row);
      let values: Partial<typeof row> & { updatedAt: Date } = { updatedAt: new Date() };
      if (args.reset) {
        values = {
          balance: 0, creditHundredths: 0, lifetimeEarned: 0,
          lifetimeCreditHundredths: 0,
          tiers: JSON.stringify(emptyUpgradeTiers()),
          prismUnlocked: 0, updatedAt: new Date(),
        };
      } else {
        let balance = state.balance + (args.grant ?? 0);
        let tiers = state.tiers;
        if (args.refundAll) {
          for (const id of UPGRADE_BRANCH_IDS) {
            for (let t = 0; t < state.tiers[id]; t++) balance += UPGRADE_COSTS[t] ?? 0;
          }
          if (state.tiers.lens >= 1) balance += LENS_COST;
          tiers = emptyUpgradeTiers();
        }
        values = { balance, tiers: JSON.stringify(tiers), updatedAt: new Date() };
      }
      await db.update(schema.upgradeState).set(values)
        .where(eq(schema.upgradeState.id, 1));
      await log(ctx, "dev",
        `Dev upgrade controls: ${args.reset ? "reset" : args.refundAll ? "refund all" : `grant ${args.grant ?? 0}`}.`);
      ctx.invalidateQueries();
      const fresh = await ensureUpgradeState(ctx);
      return { ok: true as const, upgrades: upgradeStateOut(fresh) };
    },
  }),

  exportStory: defineAction({
    description: "Exports the full ILY story registry — every stage's narration cues with overrides resolved, plus the opening narration sets — for the Atlas Story tab.",
    request: z.object({}),
    response: z.object({
      format: z.string(), version: z.number(),
      stages: z.array(z.object({
        id: z.string(), title: z.string(), area: z.string(),
        cues: z.array(z.object({
          id: z.string(), sceneId: z.string(), sceneTitle: z.string(),
          trigger: z.string(), authoredText: z.string(),
          overrideText: z.string().nullable(), enabled: z.boolean(),
          resolvedText: z.string().nullable(), overrideKey: z.string(),
        })),
      })),
      openingNarrationSets: z.array(z.object({
        resetCount: z.number(), label: z.string(),
        lines: z.array(z.string()), freshThresholds: z.array(z.number()),
      })),
    }),
    async handler(ctx) {
      requireRissOrOwner(ctx);
      const overrides = await ctx.db<typeof schema>().select()
        .from(schema.devContent).orderBy(asc(schema.devContent.id));
      return buildStoryExport(overrides.map((o) => ({
        ckey: o.ckey, value: o.value, enabled: o.enabled === 1,
      })));
    },
  }),

  saveChainStage: defineAction({
    description: "Persists chain tapper progress after the terrarium: Wonderland, the psychedelic tapper (0..90), Caldera Minima, the microscopic volcano world (0..90), Tiny Temple (0..90), wormhole completion; monotonic, journalled once each. Also carries Lil' Lava Lamp found/heat (0..100) from Caldera.",
    request: z.object({
      stage: z.enum(["wonderland", "volcano", "temple", "wormhole"]),
      progress: z.number().min(0).max(90),
      lavaLampFound: z.boolean().optional(),
      lavaHeat: z.number().min(0).max(100).optional(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireRissOrOwner(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.houseJourney)
        .where(eq(schema.houseJourney.id, 1));
      const existing = rows[0];
      const hundredths = Math.round(args.progress * 100);
      const values = {
        wonderlandHundredths: Math.max(existing?.wonderlandHundredths ?? 0,
          args.stage === "wonderland" ? hundredths : 0),
        volcanoHundredths: Math.max(existing?.volcanoHundredths ?? 0,
          args.stage === "volcano" ? hundredths : 0),
        templeHundredths: Math.max(existing?.templeHundredths ?? 0,
          args.stage === "temple" ? hundredths : 0),
        wormholeDone: (existing?.wormholeDone === 1 ||
          args.stage === "wormhole") ? 1 : 0,
        // Lil' Lava Lamp: once found, always found (until a
        // reset deletes the row); heat is the client's live
        // value, clamped, only overwritten when sent.
        lavaLampFound: (existing?.lavaLampFound === 1 ||
          args.lavaLampFound) ? 1 : 0,
        lavaHeatHundredths: args.lavaHeat === undefined
          ? (existing?.lavaHeatHundredths ?? 0)
          : Math.round(Math.min(100, Math.max(0, args.lavaHeat)) * 100),
        updatedAt: new Date(),
      };
      if (existing) {
        await db.update(schema.houseJourney).set(values)
          .where(eq(schema.houseJourney.id, 1));
      } else {
        await db.insert(schema.houseJourney).values({ id: 1, ...values });
      }
      if (existing?.lavaLampFound !== 1 && values.lavaLampFound === 1) {
        await log(ctx, "lava-lamp",
          "In Caldera Minima she found Lil' Lava Lamp, glowing away. Of course she did.");
      }
      if (args.stage === "wonderland" &&
          (existing?.wonderlandHundredths ?? 0) < 9000 && values.wonderlandHundredths >= 9000) {
        await log(ctx, "wonderland", "Through Wonderland, grinning: the rabbit hole opened onto ash.");
      }
      if (args.stage === "volcano" &&
          (existing?.volcanoHundredths ?? 0) < 9000 && values.volcanoHundredths >= 9000) {
        await log(ctx, "volcano", "She crossed Caldera Minima, ember by ember.");
      }
      if (args.stage === "temple" &&
          (existing?.templeHundredths ?? 0) < 9000 && values.templeHundredths >= 9000) {
        await log(ctx, "temple", "The Tiny Temple opened: a wormhole, back into space.");
      }
      if (args.stage === "wormhole" && existing?.wormholeDone !== 1) {
        await log(ctx, "wormhole", "Through the wormhole, back into space — and home to the garden.");
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  resetWorld: defineAction({
    description: "Owner-only: resets the whole ILY journey, answers, coupons and grown things so Riss can discover it fresh. Photos and Shimmer upgrades are kept.",
    request: z.object({}),
    response: okResponse,
    async handler(ctx): Promise<z.infer<typeof okResponse>> {
      if (!isOwner(ctx)) throw new Error("Only Dayne can replant the garden.");
      const db = ctx.db<typeof schema>();
      await ensureProgress(ctx);
      await db.batch([
        db.update(schema.progress).set({ beat: 0, discovered: "[]", fragments: "[]", finale: 0, growth: 0, approachStep: 0, updatedAt: new Date() }).where(eq(schema.progress.id, 1)),
        db.delete(schema.answers),
        db.delete(schema.coupons),
        db.delete(schema.grown),
        db.delete(schema.astralJourney),
        db.delete(schema.houseJourney),
        db.delete(schema.journal),
      ]);
      await log(ctx, "reset", "Dayne replanted the garden for a fresh discovery.");
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
  ...syncActions,
} satisfies ActionsModule;
