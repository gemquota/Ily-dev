import { defineAction, z, type Ctx } from "@hatch/space-sdk";
import { and, desc, eq, inArray, lte } from "drizzle-orm";
import * as schema from "./schema";
import { validateStageDone, validateConfirm } from "./syncEvidence";

/* ---------------- SYNC drawer (multi-stage sync via GitHub) ----------------
   The 🏗️/Agentacles pattern, retargeted for ILY (Dayne, 2026-12-29):
   the vertical left-edge SYNC tab (owner only) opens a drawer whose
   pub/dev version lines read live from GitHub — pub is
   gemquota/Ily-pub, dev is gemquota/Ily-dev (both public, branch
   main). Pressing Sync records a run with six stages Gang executes
   outside the Space (the Space cannot push git itself): scan the
   staged files for private data/photos/secrets, stage the
   source-only snapshot, push to Ily-dev main, read the commit back
   to verify, notify Dayne, and verify this drawer is retained in
   the pushed source. Gang records each stage with evidence via
   advanceSyncStage and finishes via confirmSync, both gated by the
   single-use token issued at press time; nothing is marked
   done/synced without evidence. A two-hour silence is unresolved —
   honestly waiting, never auto-failed. Repo commits/branches shown
   are real git data fetched server-side from the public GitHub
   commits feeds + info/refs, cached with an honest fetched-at
   time; no SHA is ever invented. Code only: app.db, blobs, photos
   (especially private/explicit), secrets, node_modules and audits
   never sync. */

export const PUB_REPO = {
  fullName: "gemquota/Ily-pub",
  url: "https://github.com/gemquota/Ily-pub",
};
export const DEV_REPO = {
  fullName: "gemquota/Ily-dev",
  url: "https://github.com/gemquota/Ily-dev",
};

/* pub/dev version lines + strict semver on dev (🏗️ pattern):
   "vA:"/"vD:" are channel prefixes OUTSIDE the version core — A =
   pub, D = dev. The dev core bumps on EVERY dev commit (patch
   fixes, minor features, major breaking); the pub core only moves
   when a pub snapshot is published. ILY was at v19 when the drawer
   landed, so pub core is 0.19.0, the drawer was dev 0.19.1,
   dark-room dynamics + the Navigation drawer are dev 0.19.2, and
   target-ring toggle/solid ripples + NAV-in-Dev + Atlas-bound
   authoring removal are dev 0.19.3, the opening-narration
   message redistribution (6 / 6 / 9) is dev 0.19.4, and
   ripples bouncing off the invisible target rings is dev
   0.19.5, slower ripples with bigger ring holes is dev
   0.19.6, slower/fainter/thinner crowd-coloured ripples is
   dev 0.19.7, crumpled faceted shimmers + 10× slower ripples
   is dev 0.19.8, and smaller/fainter/fewer shimmers spreading
   to the full width at the very top, room rotation removed
   (standard cube room in the distance), and evenly spaced
   target rings with rebalanced awards + 50/50 solid/gaps is
   dev 0.19.9, and half the rings spaced out to the largest
   ring with a 2.5% gap every 7.5% of circumference plus the DEV/SYNC
   sidebar FPS readout, rings toggle and instant full reset
   is dev 0.19.10, and streak-merged ripples (taps within
   350ms combine into one ripple held at minimum radius,
   charging thickness/colour/brightness/speed, wearing the
   border combo bar's colour with a tether streak to the
   border) is dev 0.19.11, and unlinked ripples (bar-height
   hold window timed by a shimmer travelling the bar from its
   highest filled point to the bottom centre, speed effect
   lowered to ×1.5, frozen satellite ripples collecting every
   20 combo up to 5) plus astral space FX (stardust bursts,
   orbital rings, comets, cosmic dust, pulsar beams) is dev
   0.19.12, and flowing shimmers (shared current, streamed
   tap ejection) plus higher fps (allocation-free rendering,
   no shadowBlur in hot paths, adaptive resolution, explosion
   shader uncapped) is dev 0.19.13, and per-streak satellite
   collection (fresh ripple/astral streak starts with no extra
   rings, collecting one per 20 streak taps) plus the
   double-speed iridescent release-shimmer drop (two passes per
   hold, brighter glow, rainbow sheen line, cheaper bar canvas)
   plus the longer bouncy red-dot sequence (340 total, orb-sized
   dot roaming the bottom half, rainbow ripples, second dot
   from a centre pixel, messages spaced over the extra taps)
   is dev 0.19.14, and shimmers moving 4× as fast (all
   translational speeds quadrupled, same paths/spread landing
   in a quarter of the time; release-shimmer drop two → eight
   passes per hold) plus the bouncing orb smaller,
   minimalist (flat disc, no gloss/glow/chevrons/heart),
   faster and jumping erratically is dev 0.19.15, and the
   first dot starting smaller/red, pinking slowly and growing
   half as much/half as fast is dev 0.19.16, and all four
   dark-room systems affecting approach progress (bounce
   +8%, border bar +1%/16 units to +10%, frozen +2% each to
   +10%, charge +1% per 2 above 1 to +8%; base awards scaled
   0.81, hundredths storage) is dev 0.19.17. Shimmer
   upgrades + every-stage narration + astral/dark-room
   tapper merge with sign stacking + rainforest tapper
   after the Kafka house is dev 0.19.18. Lil' Lava Lamp as
   Caldera Minima's stage item (heat/blobs/light) is dev
   0.19.19. Soft-cap scaling (uncapped bounce/bar/frozen,
   diminishing charge, streak milestones, base ~15% down)
   + no tap screen-flash + proximity-scaled ball bounce is
   dev 0.19.20. Soft ceilings +200/+100% roaming/late zero
   upgrades, +300/+200% max Prism (exponential saturation,
   base 0.60×, Shimmer 1.50 bonus-progress each) + catch
   and throw the roaming ball at the other dot is dev
   0.19.21. Smaller slower initial dot (0.9px, pops out at
   progress 14, full ~96) + ball perspective + three hoops
   as the throw target (lit 2.70 / unlit 1.80 / dot 1.80) +
   Prism hidden behind a rainbow sparkle, shown as a prism
   talent tree, is dev 0.19.22. Ball as bonus extra (tap the
   unlocked ball 10 times, two big hoops rotate in from off
   screen at ~47% width each, throw through both — each glows
   and disappears — ball gone 20s, repeat 20% smaller; flat
   +0.25/hoop, no Shimmer, dot tapping stays the earner),
   Prism renamed just Prism with the Lens centre upgrade
   (next-only tree until fitted, then lens icon/gold border,
   full tree + earning values), and Wonderland psychedelic
   tapper (90) between Terrarium and Caldera, is dev 0.19.23.
   No approach instruction text (glowing orbit dot stepping
   10% of a circle per counted ball tap, hoops at the very
   top, thrown ball shrinking and slowing with perspective),
   streak only through the Lens, and the Lens on by default
   for the owner during development, is dev 0.19.24.
   (0.19.25–0.19.32 landed in the changelog without catching
   these constants up.) All dev UI hidden behind one release
   gate + Lens dev-default off, is dev 0.19.33. Demo/Restart
   buttons hidden, Prism menu/button only once found, and all
   photos removed, is dev 0.19.34. Prism reset to unfound
   (migration 0019 clears upgrade_state), is dev 0.19.35.
   Fresh start at the tiny red dot (one-time local journey
   epoch clear + migration 0020 resets stored progress), is
   dev 0.19.36. Dark-room required taps halved (tap scale x2,
   dark room only), dark-room messages last twice as long,
   and recipient activity telemetry for the owner dashboard
   (migration 0021), is dev 0.19.37.
   (0.19.38–0.19.42 landed in the changelog without catching
   these constants up: recipient state separation + red-dot
   reset, broken-heart lander + Respond + lander telemetry,
   invisible top-right triple-tap start and its robust
   pointerdown repair.) In-game top-left Reset button with
   confirm/cancel (per-viewer row only), slightly smaller
   lander text, and the triple-tap allowance widened to 2s
   per tap, is dev 0.19.43. Lander message sentence order
   corrected (the "You might have removed me…" sentence now
   sits before "I spent four days building it…"), is dev
   0.19.44. Lander message example-world stretch redacted
   (function words kept, content words blacked out with █
   bars), is dev 0.19.45. Lander restyled to the ILY X lander
   language (delicate centred luster type, negative space)
   with a glowing neon heart where ILY X has its cursive x;
   message/Respond/triple-tap unchanged, is dev 0.19.46.
   Long redacted lander message + heading removed, ILY X
   lander quote in their place, neon heart is now the start
   button (Respond discreet below, triple-tap preserved),
   is dev 0.19.47.
   This module throws at load if either core is not strict semver
   or dev is not exactly one bump above the previous dev core. */
const PUB_VERSION_CORE = "0.19.0";
const PREVIOUS_DEV_VERSION_CORE = "0.19.46";
const DEV_VERSION_CORE = "0.19.47";
const PUB_VERSION = `vA:${PUB_VERSION_CORE}`;
const DEV_VERSION = `vD:${DEV_VERSION_CORE}`;
const STRICT_SEMVER =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;
function parseSemver(core: string): { major: number; minor: number; patch: number; prerelease: string | null } {
  const match = STRICT_SEMVER.exec(core);
  if (!match) throw new Error(`Version "${core}" is not strict semver (MAJOR.MINOR.PATCH).`);
  return {
    major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]),
    prerelease: match[4] ?? null,
  };
}
function isExactlyOneSemverBump(previousCore: string, nextCore: string): boolean {
  const prev = parseSemver(previousCore);
  const next = parseSemver(nextCore);
  if (next.major === prev.major + 1 && next.minor === 0 && next.patch === 0) return true;
  if (next.major === prev.major && next.minor === prev.minor + 1 && next.patch === 0) return true;
  if (next.major === prev.major && next.minor === prev.minor && next.patch === prev.patch + 1) return true;
  if (next.major === prev.major && next.minor === prev.minor && next.patch === prev.patch &&
      prev.prerelease !== null && nextCore !== previousCore) {
    if (next.prerelease === null) return true;
    const prevNum = /^\d+$/.test(prev.prerelease) ? Number(prev.prerelease) : null;
    const nextNum = /^\d+$/.test(next.prerelease) ? Number(next.prerelease) : null;
    if (prevNum !== null && nextNum === prevNum + 1) return true;
  }
  return false;
}
parseSemver(PUB_VERSION_CORE);
if (!isExactlyOneSemverBump(PREVIOUS_DEV_VERSION_CORE, DEV_VERSION_CORE)) {
  throw new Error(
    `Dev version vD:${DEV_VERSION_CORE} is not exactly one strict-semver bump above ` +
    `the previous dev version ${PREVIOUS_DEV_VERSION_CORE}. Every dev commit must bump ` +
    `the version (patch/minor/major) — update DEV_VERSION_CORE, ` +
    `PREVIOUS_DEV_VERSION_CORE, package.json "version" and CHANGELOG.md together.`,
  );
}

const SYNC_STALE_MS = 2 * 3_600_000;
const SYNC_REPO_CACHE_MS = 5 * 60_000;

type SyncRunRow = typeof schema.syncRuns.$inferSelect;

const SYNC_STAGE_DEFS = [
  { key: "scan", label: "Scan staged files — no data, photos or secrets" },
  { key: "snapshot", label: "Stage source-only snapshot" },
  { key: "push", label: "Push to gemquota/Ily-dev main" },
  { key: "verify", label: "Read commit back from GitHub" },
  { key: "notify", label: "Dayne notified" },
  { key: "overlay", label: "Sync drawer retained in pushed source" },
] as const;
type SyncStageKey = (typeof SYNC_STAGE_DEFS)[number]["key"];
type SyncStageStatus =
  | "pending" | "active" | "waiting" | "done" | "failed" | "skipped" | "unknown";
interface StoredSyncStage {
  key: SyncStageKey;
  label: string;
  status: SyncStageStatus;
  at: string | null;
  detail: string | null;
  sha: string | null;
}
interface SyncFlags {
  scanClean: boolean | null;
  pushed: boolean | null;
  verified: boolean | null;
  notified: boolean | null;
  drawerRetained: boolean | null;
  dataPreserved: boolean | null;
}

function freshSyncStages(): StoredSyncStage[] {
  return SYNC_STAGE_DEFS.map((def) => ({
    key: def.key, label: def.label, status: "pending",
    at: null, detail: null, sha: null,
  }));
}

function parseSyncStages(row: SyncRunRow): StoredSyncStage[] | null {
  if (!row.stages) return null;
  try {
    const parsed = JSON.parse(row.stages) as StoredSyncStage[];
    if (!Array.isArray(parsed)) return null;
    return SYNC_STAGE_DEFS.map((def) => {
      const found = parsed.find((stage) => stage.key === def.key);
      return found
        ? { ...found, label: def.label }
        : { key: def.key, label: def.label, status: "unknown" as const, at: null, detail: null, sha: null };
    });
  } catch {
    return null;
  }
}

function parseSyncFlags(row: SyncRunRow): SyncFlags {
  const empty: SyncFlags = {
    scanClean: null, pushed: null, verified: null,
    notified: null, drawerRetained: null, dataPreserved: null,
  };
  if (!row.flags) return empty;
  try {
    return { ...empty, ...(JSON.parse(row.flags) as Partial<SyncFlags>) };
  } catch {
    return empty;
  }
}

function syncStagesOut(row: SyncRunRow): StoredSyncStage[] {
  const stored = parseSyncStages(row);
  if (stored) return stored;
  return SYNC_STAGE_DEFS.map((def) => ({
    key: def.key, label: def.label, status: "unknown" as const,
    at: null, detail: "Not recorded — this run predates stage tracking.", sha: null,
  }));
}

function stageBoolean(
  stages: StoredSyncStage[],
  key: SyncStageKey,
  flag: boolean | null,
): boolean | null {
  if (flag !== null) return flag;
  const stage = stages.find((s) => s.key === key);
  if (!stage || stage.status === "unknown") return null;
  if (stage.status === "done") return true;
  if (stage.status === "failed" || stage.status === "skipped") return false;
  return null;
}

const syncStageResponse = z.object({
  key: z.enum(["scan", "snapshot", "push", "verify", "notify", "overlay"]),
  label: z.string(),
  status: z.enum(["pending", "active", "waiting", "done", "failed", "skipped", "unknown"]),
  at: z.string().nullable(),
  detail: z.string().nullable(),
  sha: z.string().nullable(),
});

const syncRunResponse = z.object({
  id: z.number(),
  requestedBy: z.string(),
  status: z.enum(["pending", "running", "synced", "failed", "unresolved"]),
  summary: z.string(),
  detail: z.string().nullable(),
  versionLabel: z.string().nullable(),
  pushedSha: z.string().nullable(),
  pubSha: z.string().nullable(),
  fileCount: z.number().nullable(),
  comparison: z.string().nullable(),
  stages: z.array(syncStageResponse),
  doneCount: z.number(),
  fillPercent: z.number(),
  booleans: z.object({
    scanClean: z.boolean().nullable(),
    pushed: z.boolean().nullable(),
    verified: z.boolean().nullable(),
    notified: z.boolean().nullable(),
    drawerRetained: z.boolean().nullable(),
    dataPreserved: z.boolean().nullable(),
  }),
  legacy: z.boolean(),
  createdAt: z.string(),
  completedAt: z.string().nullable(),
  durationMs: z.number().nullable(),
});

const syncRepoCommit = z.object({
  sha: z.string(),
  shortSha: z.string(),
  message: z.string(),
  authorName: z.string(),
  committedAt: z.string(),
  url: z.string(),
});

const syncRepoStateSchema = z.object({
  fullName: z.string(),
  url: z.string(),
  defaultBranch: z.string().nullable(),
  headSha: z.string().nullable(),
  headMessage: z.string().nullable(),
  headAt: z.string().nullable(),
  commits: z.array(syncRepoCommit),
  fetchedAt: z.string().nullable(),
  error: z.string().nullable(),
  empty: z.boolean(),
  branches: z.array(
    z.object({ name: z.string(), sha: z.string(), url: z.string() }),
  ),
  branchesFetchedAt: z.string().nullable(),
  branchesError: z.string().nullable(),
});

const syncStateResponse = z.object({
  canSync: z.boolean(),
  pubRepo: syncRepoStateSchema,
  devRepo: syncRepoStateSchema,
  pubVersion: z.string(),
  devVersion: z.string(),
  status: z.enum(["idle", "pending", "running", "synced", "failed", "unresolved"]),
  lastSyncedAt: z.string().nullable(),
  lastPushedSha: z.string().nullable(),
  history: z.array(syncRunResponse),
});

type SyncRepoState = z.infer<typeof syncRepoStateSchema>;

function syncRunOut(row: SyncRunRow): z.infer<typeof syncRunResponse> {
  const stages = syncStagesOut(row);
  const flags = parseSyncFlags(row);
  const done = stages.filter((stage) => stage.status === "done").length;
  return {
    id: row.id,
    requestedBy: row.requestedBy,
    status: row.status,
    summary: row.summary,
    detail: row.detail,
    versionLabel: row.versionLabel,
    pushedSha: row.pushedSha,
    pubSha: row.pubSha,
    fileCount: row.fileCount,
    comparison: row.comparison,
    stages,
    doneCount: done,
    fillPercent: Math.round((done / stages.length) * 100),
    booleans: {
      scanClean: stageBoolean(stages, "scan", flags.scanClean),
      pushed: stageBoolean(stages, "push", flags.pushed),
      verified: stageBoolean(stages, "verify", flags.verified),
      notified: stageBoolean(stages, "notify", flags.notified),
      drawerRetained: stageBoolean(stages, "overlay", flags.drawerRetained),
      dataPreserved: flags.dataPreserved,
    },
    legacy: !row.stages,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
    durationMs: row.completedAt
      ? row.completedAt.getTime() - row.createdAt.getTime()
      : null,
  };
}

/* Real git data from the repo's public GitHub commits feed, cached
   in-process for a few minutes with the fetched-at time shown in
   the drawer. The unauthenticated GitHub API is rate-limited on
   this host's shared egress, so the Atom feed + git smart-HTTP
   info/refs are the sources: real SHAs, messages, authors, times
   and branch tips, no token needed. An empty repo (no commits, no
   branch refs) reads empty honestly; any other failure returns an
   honest error state — never invented SHAs. */
const syncRepoCache = new Map<string, { at: number; repo: SyncRepoState }>();

function decodeXmlText(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
}

async function fetchSyncRepo(
  def: { fullName: string; url: string },
): Promise<SyncRepoState> {
  const cached = syncRepoCache.get(def.fullName);
  if (cached && Date.now() - cached.at < SYNC_REPO_CACHE_MS) return cached.repo;
  const emptyState: SyncRepoState = {
    fullName: def.fullName, url: def.url, defaultBranch: null,
    headSha: null, headMessage: null, headAt: null, commits: [],
    fetchedAt: null, error: null, empty: false, branches: [],
    branchesFetchedAt: null, branchesError: null,
  };
  try {
    const [feedRes, refsRes] = await Promise.all([
      fetch(`${def.url}/commits.atom`, {
        headers: { accept: "application/atom+xml", "user-agent": "ily-sync-drawer" },
      }),
      fetch(`${def.url}.git/info/refs?service=git-upload-pack`, {
        headers: {
          accept: "application/x-git-upload-pack-advertisement",
          "user-agent": "ily-sync-drawer",
        },
      }),
    ]);
    let branches: SyncRepoState["branches"] = [];
    let branchesError: string | null = null;
    if (refsRes.ok) {
      const refs = await refsRes.text();
      const seen = new Set<string>();
      for (const match of refs.matchAll(/([0-9a-f]{40}) refs\/heads\/([^\s\u0000]+)/g)) {
        const name = match[2] ?? "";
        const sha = match[1] ?? "";
        if (!name || seen.has(name) || /^0+$/.test(sha)) continue;
        seen.add(name);
        branches.push({ name, sha, url: `${def.url}/tree/${encodeURIComponent(name)}` });
      }
      branches.sort((a, b) =>
        a.name === "main" ? -1 : b.name === "main" ? 1 : a.name.localeCompare(b.name),
      );
    } else {
      branchesError = `Couldn't fetch ${def.fullName} branches from GitHub (${refsRes.status}).`;
    }
    if (!feedRes.ok) throw new Error(`GitHub answered ${feedRes.status}`);
    const feed = await feedRes.text();
    const branchMatch = /\/commits\/([^/<"]+)<\/id>/.exec(feed);
    const commits: z.infer<typeof syncRepoCommit>[] = [];
    for (const entry of feed.split("<entry>").slice(1)) {
      const sha = /Grit::Commit\/([0-9a-f]{40})/.exec(entry)?.[1];
      if (!sha) continue;
      const title = /<title>([\s\S]*?)<\/title>/.exec(entry)?.[1] ?? "";
      const updated = /<updated>([^<]+)<\/updated>/.exec(entry)?.[1] ?? "";
      const author = /<author>\s*<name>([\s\S]*?)<\/name>/.exec(entry)?.[1] ?? "";
      commits.push({
        sha,
        shortSha: sha.slice(0, 7),
        message: decodeXmlText(title).split("\n")[0] ?? "",
        authorName: decodeXmlText(author),
        committedAt: updated.trim(),
        url: `${def.url}/commit/${sha}`,
      });
      if (commits.length >= 15) break;
    }
    const head = commits[0];
    const repo: SyncRepoState = {
      fullName: def.fullName,
      url: def.url,
      defaultBranch: branchMatch?.[1] ?? (branches[0]?.name ?? null),
      headSha: head?.sha ?? branches.find((b) => b.name === "main")?.sha ?? null,
      headMessage: head?.message ?? null,
      headAt: head?.committedAt || null,
      commits,
      fetchedAt: new Date().toISOString(),
      error: null,
      empty: commits.length === 0 && branches.length === 0,
      branches,
      branchesFetchedAt: new Date().toISOString(),
      branchesError,
    };
    syncRepoCache.set(def.fullName, { at: Date.now(), repo });
    return repo;
  } catch (error) {
    return {
      ...emptyState,
      fetchedAt: new Date().toISOString(),
      error:
        error instanceof Error
          ? `Couldn't fetch ${def.fullName} commits from GitHub (${error.message}). Showing no repo commits rather than guessing.`
          : `Couldn't fetch ${def.fullName} commits from GitHub. Showing no repo commits rather than guessing.`,
    };
  }
}

/* A sync with no stage report for two hours is unresolved, not
   failed: a timeout proves nothing either way. The run stays in
   the Sync log amber/waiting, its token stays valid so a late
   stage report revives it, and pressing Sync again re-dispatches
   Gang for the same run instead of starting a duplicate. */
async function expireStaleSyncRuns(ctx: Ctx): Promise<void> {
  const db = ctx.db<typeof schema>();
  const cutoff = new Date(Date.now() - SYNC_STALE_MS);
  const stale = await db
    .select()
    .from(schema.syncRuns)
    .where(
      and(
        inArray(schema.syncRuns.status, ["pending", "running"]),
        lte(schema.syncRuns.updatedAt, cutoff),
      ),
    );
  for (const row of stale) {
    const stages = parseSyncStages(row) ?? freshSyncStages();
    for (const stage of stages) {
      if (stage.status === "active") {
        stage.status = "waiting";
        stage.detail =
          (stage.detail ? `${stage.detail} ` : "") +
          "No stage report within two hours — unresolved, not failed.";
      }
    }
    await db
      .update(schema.syncRuns)
      .set({
        status: "unresolved",
        stages: JSON.stringify(stages),
        detail:
          "No stage report within two hours — unresolved, not failed. " +
          "Press Sync to re-dispatch Gang for this same run.",
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(schema.syncRuns.id, row.id),
          inArray(schema.syncRuns.status, ["pending", "running"]),
        ),
      );
  }
}

function isOwner(ctx: Ctx): boolean {
  return ctx.viewer?.isOwner === true;
}

async function loadSyncState(ctx: Ctx): Promise<z.infer<typeof syncStateResponse>> {
  await expireStaleSyncRuns(ctx);
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.syncRuns)
    .orderBy(desc(schema.syncRuns.id))
    .limit(50);
  const latest = rows[0];
  const lastSynced = rows.find((row) => row.status === "synced");
  const [pubRepo, devRepo] = await Promise.all([
    fetchSyncRepo(PUB_REPO),
    fetchSyncRepo(DEV_REPO),
  ]);
  return {
    canSync: isOwner(ctx),
    pubRepo,
    devRepo,
    pubVersion: PUB_VERSION,
    devVersion: DEV_VERSION,
    status: latest ? latest.status : "idle",
    lastSyncedAt:
      lastSynced?.completedAt?.toISOString() ??
      lastSynced?.createdAt.toISOString() ??
      null,
    lastPushedSha: lastSynced?.pushedSha ?? null,
    history: rows.map(syncRunOut),
  };
}

function newSyncToken(): string {
  return [...crypto.getRandomValues(new Uint8Array(24))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function syncTaskMessage(row: SyncRunRow, token: string): string {
  return [
    `🔀 MULTI-STAGE SYNC — ILY source → ${DEV_REPO.fullName} main (sync run #${row.id}).`,
    `Dayne pressed Sync in ILY's SYNC drawer. The Space cannot push git itself, so Gang runs every stage outside the Space and records evidence for each stage in the Sync log. Pub lane is ${PUB_REPO.fullName} (${PUB_VERSION}); dev lane is ${DEV_REPO.fullName} (${DEV_VERSION}).`,
    "",
    "Record every stage as you go by calling advanceSyncStage with this run's id and token (below), the stage key, its status (active/waiting/done/failed/skipped), a plain detail, and evidence where you have it (sha, fileCount, comparison, boolean flags). Never mark a stage done without evidence; waiting on an approval is 'waiting', a timeout is unresolved — neither is a failure.",
    "",
    "Stage 1 — scan: Stage the source-only file list, then scan every staged file. Exclude app.db and any data, blobs, media (all photos were removed 2027-01-01; no photo seed exists), secrets, node_modules, audits and build output. Check the action ledger (~/workspace/kb/action_ledger.py) for idempotency before dispatching the push. Mark scan done only with the scan result as evidence.",
    "Stage 2 — snapshot: Assemble the exact source-only snapshot (record the file count).",
    `Stage 3 — push: Push the snapshot to ${DEV_REPO.fullName} branch main via the GitHub connector (Dayne's repo; his approval card may appear — that is expected, wait honestly). Record the full commit SHA.`,
    "Stage 4 — verify: Read the commit back from GitHub (list_commits / get_file_contents) and confirm the SHA and file count match what was pushed.",
    "Stage 5 — notify: Notify Dayne with the full SHA and file count, then mark notify done only after he has actually been notified.",
    "Stage 6 — overlay: Verify the SYNC drawer source is present in the pushed snapshot and the live Space still renders it; mark overlay done only with that verification note.",
    "",
    "- Code only: ILY's data and locks are untouched by a sync.",
    "- A claimed sync that did not land is worse than an honest failure or an honest wait.",
    "",
    `Finish by calling the expected action confirmSync with id ${row.id}, synced true or false, a one-line summary of what actually happened, optional detail, pushedSha (exact full ${DEV_REPO.fullName} HEAD SHA, only if real), pubSha if observed, fileCount, comparison, the boolean evidence you actually have (scanClean, pushed, verified, notified, drawerRetained, dataPreserved), an optional versionLabel, and token "${token}". Confirm false honestly on any failure. If you are still legitimately waiting on an approval, leave that stage 'waiting' instead of confirming a failure.`,
  ].join("\n");
}

async function logSync(ctx: Ctx, text: string) {
  await ctx.db<typeof schema>().insert(schema.journal).values({ kind: "sync", text });
}

export const syncActions = {
  getSyncState: defineAction({
    description:
      "Owner-only: loads the SYNC drawer state — live gemquota/Ily-pub and gemquota/Ily-dev commits and branches from GitHub (cached, with fetched-at time), pub/dev version lines, and the Sync log (multi-stage runs with per-stage status, fill percent and boolean evidence; honest waiting/unresolved, never invented SHAs).",
    request: z.object({}),
    response: syncStateResponse,
    async handler(ctx): Promise<z.infer<typeof syncStateResponse>> {
      if (!isOwner(ctx)) throw new Error("The SYNC drawer is Dayne's alone.");
      return loadSyncState(ctx);
    },
  }),

  requestSync: defineAction({
    description:
      "Owner-only: starts the multi-stage sync (scan staged files, stage source-only snapshot, push to gemquota/Ily-dev main, read the commit back, notify Dayne, verify the sync drawer is retained): records the run with its six stages, issues a single-use confirm token, and dispatches Gang immediately. Pressing again while a run is unresolved re-dispatches Gang for that same run; a dispatch failure is recorded honestly.",
    request: z.object({}),
    response: z.object({
      started: z.boolean(),
      run: syncRunResponse,
      state: syncStateResponse,
    }),
    async handler(ctx) {
      if (!isOwner(ctx)) throw new Error("The SYNC drawer is Dayne's alone.");
      await expireStaleSyncRuns(ctx);
      const db = ctx.db<typeof schema>();
      const active = await db
        .select()
        .from(schema.syncRuns)
        .where(inArray(schema.syncRuns.status, ["pending", "running", "unresolved"]))
        .orderBy(desc(schema.syncRuns.id))
        .limit(1);
      const existing = active[0];
      if (existing && existing.status !== "unresolved") {
        return { started: false, run: syncRunOut(existing), state: await loadSyncState(ctx) };
      }
      if (existing && existing.token) {
        let accepted = false;
        try {
          const result = await ctx.agent.spawnTask(
            syncTaskMessage(existing, existing.token),
            { expectsAction: "confirmSync", dedupeKey: `ily-sync-${existing.id}-retry-${Date.now()}` },
          );
          accepted = result.ok;
        } catch {
          accepted = false;
        }
        const stages = parseSyncStages(existing) ?? freshSyncStages();
        const waiting = stages.find((stage) => stage.status === "waiting");
        if (accepted && waiting) {
          waiting.status = "active";
          waiting.at = new Date().toISOString();
          waiting.detail = "Re-dispatched by Dayne after an unresolved wait; Gang resumes from the recorded evidence.";
        }
        const [settled] = await db
          .update(schema.syncRuns)
          .set(
            accepted
              ? { status: "running", stages: JSON.stringify(stages), updatedAt: new Date() }
              : { updatedAt: new Date() },
          )
          .where(eq(schema.syncRuns.id, existing.id))
          .returning();
        await logSync(ctx, accepted
          ? `Dayne re-dispatched the unresolved sync run #${existing.id} from the SYNC drawer.`
          : `Dayne tried to re-dispatch unresolved sync run #${existing.id}; dispatch failed and the run stays unresolved, not failed.`);
        ctx.invalidateQueries();
        return {
          started: accepted,
          run: syncRunOut(settled ?? existing),
          state: await loadSyncState(ctx),
        };
      }
      const token = newSyncToken();
      const stages = freshSyncStages();
      const [created] = await db
        .insert(schema.syncRuns)
        .values({
          requestedBy: "dayne",
          status: "pending",
          token,
          summary: `Multi-stage sync pressed by Dayne — scan, snapshot, push to ${DEV_REPO.fullName} main, verify, notify, keep the drawer.`,
          stages: JSON.stringify(stages),
        })
        .returning();
      if (!created) throw new Error("Couldn't record the sync.");
      let accepted = false;
      try {
        const result = await ctx.agent.spawnTask(syncTaskMessage(created, token), {
          expectsAction: "confirmSync",
          dedupeKey: `ily-sync-${created.id}`,
        });
        accepted = result.ok;
      } catch {
        accepted = false;
      }
      const now = new Date();
      const scan = stages.find((stage) => stage.key === "scan");
      if (scan) {
        scan.at = now.toISOString();
        if (accepted) {
          scan.status = "active";
          scan.detail = "Gang dispatched to scan and stage the source-only snapshot outside the Space (the Space itself cannot push git).";
        } else {
          scan.status = "failed";
          scan.detail = "The pickup task could not be dispatched, so nothing was scanned or pushed.";
        }
      }
      const [settled] = await db
        .update(schema.syncRuns)
        .set(
          accepted
            ? { status: "running", stages: JSON.stringify(stages), updatedAt: now }
            : {
                status: "failed",
                token: null,
                stages: JSON.stringify(stages),
                summary: "Sync could not start — the pickup task could not be dispatched.",
                detail: "Nothing was scanned or pushed. Press Sync again; if it keeps failing here, the dispatch path itself needs fixing before a sync can land.",
                updatedAt: now,
                completedAt: now,
              },
        )
        .where(
          and(
            eq(schema.syncRuns.id, created.id),
            eq(schema.syncRuns.status, "pending"),
            eq(schema.syncRuns.token, token),
          ),
        )
        .returning();
      await logSync(ctx, accepted
        ? `Dayne pressed Sync in the SYNC drawer (run #${created.id}); Gang dispatched for the multi-stage pipeline.`
        : `Dayne pressed Sync in the SYNC drawer (run #${created.id}); dispatch failed and was recorded honestly.`);
      ctx.invalidateQueries();
      return {
        started: accepted,
        run: syncRunOut(settled ?? created),
        state: await loadSyncState(ctx),
      };
    },
  }),

  advanceSyncStage: defineAction({
    description:
      "Records one stage of a multi-stage ILY sync run (scan, snapshot, push, verify, notify, overlay) with its status and evidence. Requires the run's token issued when Sync was pressed; the token is not burned here — confirmSync burns it. A stage is only marked done with evidence Gang actually has; waiting on an approval is 'waiting', never a failure.",
    request: z.object({
      id: z.number().int().positive(),
      token: z.string().min(1).max(200),
      stage: z.enum(["scan", "snapshot", "push", "verify", "notify", "overlay"]),
      status: z.enum(["pending", "active", "waiting", "done", "failed", "skipped"]),
      detail: z.string().trim().max(2000).optional(),
      summary: z.string().trim().max(500).optional(),
      sha: z.string().trim().regex(/^[0-9a-f]{7,40}$/i, "sha must be a git commit SHA").optional(),
      fileCount: z.number().int().min(0).max(100000).optional(),
      comparison: z.string().trim().max(4000).optional(),
      scanClean: z.boolean().optional(),
      notified: z.boolean().optional(),
      dataPreserved: z.boolean().optional(),
    }),
    response: z.object({ ok: z.boolean(), run: syncRunResponse.nullable() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db
        .select()
        .from(schema.syncRuns)
        .where(
          and(
            eq(schema.syncRuns.id, args.id),
            inArray(schema.syncRuns.status, ["pending", "running", "unresolved"]),
            eq(schema.syncRuns.token, args.token),
          ),
        )
        .limit(1);
      if (!row) return { ok: false, run: null };
      const now = new Date();
      const stages = parseSyncStages(row) ?? freshSyncStages();
      // Evidence binding: a `done` report without stage evidence (exact
      // full SHA for push/verify, matching SHAs, clean scan) is rejected
      // and leaves the run + token untouched — never recorded as proof.
      const advanceError = validateStageDone(args.stage, args.status, args, stages);
      if (advanceError) return { ok: false, run: syncRunOut(row) };
      const stage = stages.find((s) => s.key === args.stage);
      if (stage) {
        stage.status = args.status;
        stage.at = now.toISOString();
        if (args.detail) stage.detail = args.detail;
        if (args.sha) stage.sha = args.sha.toLowerCase();
      }
      const flags = parseSyncFlags(row);
      if (args.scanClean !== undefined) flags.scanClean = args.scanClean;
      if (args.notified !== undefined) flags.notified = args.notified;
      if (args.dataPreserved !== undefined) flags.dataPreserved = args.dataPreserved;
      const [settled] = await db
        .update(schema.syncRuns)
        .set({
          status: "running",
          stages: JSON.stringify(stages),
          flags: JSON.stringify(flags),
          ...(args.summary ? { summary: args.summary } : {}),
          ...(args.sha && (args.stage === "push" || args.stage === "verify") && args.status === "done"
            ? { pushedSha: args.sha.toLowerCase() }
            : {}),
          ...(args.fileCount !== undefined ? { fileCount: args.fileCount } : {}),
          ...(args.comparison ? { comparison: args.comparison } : {}),
          updatedAt: now,
        })
        .where(
          and(
            eq(schema.syncRuns.id, args.id),
            inArray(schema.syncRuns.status, ["pending", "running", "unresolved"]),
            eq(schema.syncRuns.token, args.token),
          ),
        )
        .returning();
      if (!settled) return { ok: false, run: null };
      await logSync(ctx, `Sync run #${settled.id} stage "${args.stage}" → ${args.status}${args.detail ? `: ${args.detail}` : ""}`);
      ctx.invalidateQueries();
      return { ok: true, run: syncRunOut(settled) };
    },
  }),

  confirmSync: defineAction({
    description:
      "Reports the final outcome of a multi-stage ILY sync started from the SYNC drawer, with the boolean evidence actually gathered (scanClean, pushed, verified, notified, drawerRetained, dataPreserved). Requires the single-use token issued when Sync was pressed; the token is burned on confirmation, and nothing is marked synced — or any stage done — without that evidence.",
    request: z.object({
      id: z.number().int().positive(),
      synced: z.boolean(),
      summary: z.string().trim().min(1).max(500),
      detail: z.string().trim().max(2000).optional(),
      versionLabel: z.string().trim().max(200).optional(),
      pushedSha: z.string().trim().regex(/^[0-9a-f]{7,40}$/i, "pushedSha must be a git commit SHA").optional(),
      pubSha: z.string().trim().regex(/^[0-9a-f]{7,40}$/i, "pubSha must be a git commit SHA").optional(),
      fileCount: z.number().int().min(0).max(100000).optional(),
      comparison: z.string().trim().max(4000).optional(),
      scanClean: z.boolean().optional(),
      pushed: z.boolean().optional(),
      verified: z.boolean().optional(),
      notified: z.boolean().optional(),
      drawerRetained: z.boolean().optional(),
      dataPreserved: z.boolean().optional(),
      token: z.string().min(1).max(200),
    }),
    response: z.object({ ok: z.boolean(), run: syncRunResponse.nullable() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db
        .select()
        .from(schema.syncRuns)
        .where(
          and(
            eq(schema.syncRuns.id, args.id),
            inArray(schema.syncRuns.status, ["pending", "running", "unresolved"]),
            eq(schema.syncRuns.token, args.token),
          ),
        )
        .limit(1);
      if (!row) return { ok: false, run: null };
      const now = new Date();
      const stages = parseSyncStages(row) ?? freshSyncStages();
      const flags = parseSyncFlags(row);
      // A synced confirmation without SHA-bound scan/push/verify evidence
      // is rejected; the token is NOT burned, so a corrected report can
      // still land. Honest synced=false is always accepted.
      const confirmError = validateConfirm(args, stages, flags, row.pushedSha);
      if (confirmError) return { ok: false, run: syncRunOut(row) };
      const applyBoolean = (
        key: SyncStageKey,
        value: boolean | undefined,
        flagKey: keyof SyncFlags,
        doneDetail: string,
      ) => {
        if (value === undefined) return;
        flags[flagKey] = value;
        const stage = stages.find((s) => s.key === key);
        if (!stage || stage.status === "done") return;
        if (value) {
          stage.status = "done";
          stage.at = now.toISOString();
          if (!stage.detail) stage.detail = doneDetail;
        } else if (stage.status === "active" || stage.status === "waiting") {
          stage.status = "failed";
          stage.at = now.toISOString();
          stage.detail = "Reported not done at final confirm.";
        }
      };
      applyBoolean("scan", args.scanClean, "scanClean", "Staged files scanned clean (confirmed at final report).");
      applyBoolean("push", args.pushed, "pushed", `Pushed to ${DEV_REPO.fullName} main (confirmed at final report).`);
      applyBoolean("verify", args.verified, "verified", "Commit read back from GitHub (confirmed at final report).");
      applyBoolean("notify", args.notified, "notified", "Dayne notified (confirmed at final report).");
      applyBoolean("overlay", args.drawerRetained, "drawerRetained", "Sync drawer verified retained (confirmed at final report).");
      if (args.dataPreserved !== undefined) flags.dataPreserved = args.dataPreserved;
      const snapshot = stages.find((s) => s.key === "snapshot");
      if (snapshot && args.synced && snapshot.status !== "done" && args.fileCount !== undefined) {
        snapshot.status = "done";
        snapshot.at = now.toISOString();
        if (!snapshot.detail) snapshot.detail = `Source-only snapshot of ${args.fileCount} files staged.`;
      }
      if (args.pushedSha) {
        for (const key of ["push", "verify"] as const) {
          const stage = stages.find((s) => s.key === key);
          if (stage && !stage.sha) stage.sha = args.pushedSha.toLowerCase();
        }
      }
      if (!args.synced) {
        for (const stage of stages) {
          if (stage.status === "active" || stage.status === "waiting") {
            stage.status = "failed";
            stage.at = now.toISOString();
            if (!stage.detail) stage.detail = args.summary;
          }
        }
      }
      const [settled] = await db
        .update(schema.syncRuns)
        .set({
          status: args.synced ? "synced" : "failed",
          token: null,
          summary: args.summary,
          detail: args.detail || null,
          stages: JSON.stringify(stages),
          flags: JSON.stringify(flags),
          versionLabel: args.synced ? args.versionLabel || null : null,
          pushedSha: args.synced
            ? args.pushedSha?.toLowerCase() || row.pushedSha
            : row.pushedSha,
          ...(args.pubSha ? { pubSha: args.pubSha.toLowerCase() } : {}),
          ...(args.fileCount !== undefined ? { fileCount: args.fileCount } : {}),
          ...(args.comparison ? { comparison: args.comparison } : {}),
          updatedAt: now,
          completedAt: now,
        })
        .where(
          and(
            eq(schema.syncRuns.id, args.id),
            inArray(schema.syncRuns.status, ["pending", "running", "unresolved"]),
            eq(schema.syncRuns.token, args.token),
          ),
        )
        .returning();
      if (!settled) return { ok: false, run: null };
      await logSync(ctx, args.synced
        ? `Sync run #${settled.id} confirmed: ILY source pushed to ${DEV_REPO.fullName} with the sync drawer retained. ${args.summary}`
        : `Sync run #${settled.id} confirmed failed — nothing marked pushed. ${args.summary}`);
      ctx.invalidateQueries();
      return { ok: true, run: syncRunOut(settled) };
    },
  }),
};
