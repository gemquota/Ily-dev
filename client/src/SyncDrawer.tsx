import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";

/* SYNC drawer (🏗️/Agentacles pattern, retargeted for ILY):
   vertical left-edge SYNC tab below the DEV tab, owner only.
   Version lines pub/dev with repo links, hash and date read live
   from GitHub; branches/commits module under them; Sync log below
   with each run as a summary minicard (status icon, fill bar =
   stages done/total, stage dots, boolean evidence) expanding on
   tap to the full stage-by-stage entry. Status, bar, count and
   icons all derive from the same stage list so they cannot
   disagree. Waiting/unresolved reads amber and honest — never
   auto-failed, never invented. */

type SyncState = ApiResponse<typeof api, "getSyncState">;
type SyncRun = SyncState["history"][number];
type SyncStage = SyncRun["stages"][number];
type SyncRepo = SyncState["devRepo"];
type SyncView = "branches" | "commits";
type SyncLogFilter = "all" | "open" | "done" | "failed";

const SYNC_LOG_STATE: Record<SyncRun["status"], Exclude<SyncLogFilter, "all">> = {
  pending: "open",
  running: "open",
  unresolved: "open",
  synced: "done",
  failed: "failed",
};

function syncDate(iso: string | null): string {
  if (!iso) return "never yet";
  return new Date(iso).toLocaleString("en-AU", {
    timeZone: "Australia/Brisbane",
    day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit",
  });
}

/* dd/MM-hh:mm Brisbane, for the pub/dev version lines. */
function syncStamp(iso: string | null): string {
  if (!iso) return "pending";
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Brisbane",
    day: "2-digit", month: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "??";
  return `${get("day")}/${get("month")}-${get("hour")}:${get("minute")}`;
}

function syncStampSeconds(iso: string | null): string {
  if (!iso) return "pending";
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Brisbane",
    day: "2-digit", month: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "??";
  return `${get("day")}/${get("month")}-${get("hour")}:${get("minute")}:${get("second")}`;
}

function syncAge(iso: string | null, now: number): string {
  if (!iso) return "—";
  const mins = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h${String(mins % 60).padStart(2, "0")}m`;
  return `${Math.floor(hours / 24)}d${String(hours % 24).padStart(2, "0")}h`;
}

function syncDuration(ms: number | null): string | null {
  if (ms === null) return null;
  const mins = Math.round(ms / 60_000);
  if (mins < 1) return "<1m";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h${String(mins % 60).padStart(2, "0")}m`;
  return `${Math.floor(hours / 24)}d${String(hours % 24).padStart(2, "0")}h`;
}

/* Dayne's pub/dev version lines:
   [pub 💗 vA:0.19.0] [hash] 29/12-15:31 [i commits]
   [dev 🐦 vD:0.19.1] [hash] 29/12-15:31 [i changelog]
   44m ✅ Up to date! 🆚 + sync drawer
   Identity → version → commit → when → info action, centred, no
   title or pill around them, branch/commits module underneath. */
function SyncVersionLines({ data }: { data: SyncState }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const linkClass =
    "min-h-0 min-w-0 text-center font-semibold leading-[1.2] underline decoration-dotted underline-offset-2";
  const lineClass =
    "mx-auto my-0 flex w-full flex-nowrap items-baseline justify-center gap-x-[0.6em] whitespace-nowrap text-center font-mono text-[12px] leading-[1.35] tracking-[-0.02em] min-[700px]:text-[13px]";
  const line = (
    label: string,
    version: string,
    repo: SyncRepo,
    infoUrl: string,
    infoLabel: string,
  ) => (
    <p data-sync-line className={lineClass}>
      <a
        href={repo.url}
        target="_blank"
        rel="noreferrer"
        className={`${linkClass} flex flex-nowrap justify-center gap-x-[0.6em] whitespace-nowrap`}
      >
        <span className="whitespace-nowrap">{label}</span>
        <span className="whitespace-nowrap">{version}</span>
      </a>
      <span className="inline-flex flex-nowrap items-baseline gap-x-[0.6em] whitespace-nowrap">
        {repo.headSha ? (
          <a
            href={`${repo.url}/commit/${repo.headSha}`}
            target="_blank"
            rel="noreferrer"
            className={linkClass}
          >
            {repo.headSha.slice(0, 7)}
          </a>
        ) : (
          <span>{repo.empty ? "empty" : "pending"}</span>
        )}
        <span>{syncStamp(repo.headAt)}</span>
        <a
          href={infoUrl}
          target="_blank"
          rel="noreferrer"
          className={`${linkClass} -m-1 inline-flex items-center justify-center self-center rounded-full p-1`}
          aria-label={infoLabel}
          title={infoLabel}
        >
          <span aria-hidden="true" className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border border-current text-[9px] font-black leading-none">i</span>
        </a>
      </span>
    </p>
  );
  const status =
    data.status === "running" || data.status === "pending"
      ? "⏳ Syncing…"
      : data.status === "unresolved"
        ? "🕐 Unresolved — waiting"
        : data.status === "failed"
          ? "❌ Last sync failed"
          : data.devRepo.empty
            ? "⚠️ dev push pending — repo empty"
            : data.lastPushedSha && data.devRepo.headSha === data.lastPushedSha
              ? "✅ Up to date!"
              : data.devRepo.headSha
                ? "⚠️ dev HEAD not from a confirmed sync"
                : "⚠️ dev state unknown";
  return (
    <div aria-label="pub and dev versions">
      {line(
        "pub 💗",
        data.pubVersion,
        data.pubRepo,
        `${data.pubRepo.url}/commits/${data.pubRepo.defaultBranch ?? "main"}`,
        `💗 pub commit history — ${data.pubRepo.fullName} commits on GitHub`,
      )}
      {line(
        "dev 🐦",
        data.devVersion,
        data.devRepo,
        `${data.devRepo.url}/blob/main/CHANGELOG.md`,
        `🐦 dev changelog — ${data.devRepo.fullName} CHANGELOG on GitHub`,
      )}
      <p data-sync-line className={lineClass}>
        <span className="whitespace-nowrap">{syncAge(data.devRepo.headAt, now)}</span>
        <span className="whitespace-nowrap">{status}</span>
        <span className="whitespace-nowrap">🆚 + sync drawer</span>
      </p>
    </div>
  );
}

function syncRunColor(status: SyncRun["status"]): string {
  return status === "synced"
    ? "#2fbf71"
    : status === "failed"
      ? "#ff4d6d"
      : status === "pending"
        ? "#8a8a8a"
        : "#ff8a00";
}

function syncStageColor(status: SyncStage["status"]): string {
  return status === "done"
    ? "#2fbf71"
    : status === "failed"
      ? "#ff4d6d"
      : status === "active" || status === "waiting"
        ? "#ff8a00"
        : "#8a8a8a";
}

const SYNC_STAGE_ICON: Record<SyncStage["status"], string> = {
  done: "✅",
  active: "⏳",
  waiting: "🕐",
  pending: "○",
  failed: "❌",
  skipped: "↷",
  unknown: "?",
};

const SYNC_RUN_ICON: Record<SyncRun["status"], string> = {
  synced: "✅",
  failed: "❌",
  pending: "○",
  running: "⏳",
  unresolved: "🕐",
};

const SYNC_RUN_LABEL: Record<SyncRun["status"], string> = {
  synced: "Synced",
  failed: "Failed",
  pending: "Queued",
  running: "Syncing…",
  unresolved: "Unresolved — waiting",
};

const SYNC_BOOLEANS: { key: keyof SyncRun["booleans"]; icon: string; label: string }[] = [
  { key: "scanClean", icon: "🔍", label: "scan clean" },
  { key: "pushed", icon: "⬆️", label: "pushed" },
  { key: "verified", icon: "✔️", label: "read back" },
  { key: "notified", icon: "🔔", label: "Dayne notified" },
  { key: "drawerRetained", icon: "🐦", label: "drawer retained" },
  { key: "dataPreserved", icon: "💾", label: "data preserved" },
];

function syncBooleanSymbol(run: SyncRun, value: boolean | null): string {
  if (value === true) return "✅";
  if (value === false) return "❌";
  return run.legacy ? "—" : "○";
}

function SyncLogCard({
  run,
  expanded,
  onToggle,
  devRepoUrl,
}: {
  run: SyncRun;
  expanded: boolean;
  onToggle: () => void;
  devRepoUrl: string;
}) {
  const color = syncRunColor(run.status);
  const duration = syncDuration(run.durationMs);
  const statusLabel = run.legacy
    ? `${SYNC_RUN_LABEL[run.status]} · legacy`
    : SYNC_RUN_LABEL[run.status];
  return (
    <li className="overflow-hidden rounded-2xl border border-pink-300/20 bg-white/[0.04]">
      <button
        type="button"
        aria-expanded={expanded}
        aria-label={`Sync #${run.id}, ${statusLabel}, ${syncStampSeconds(run.createdAt)} — ${expanded ? "collapse" : "expand"} for full sync log entry`}
        onClick={onToggle}
        className="block w-full p-3 text-left"
      >
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm font-bold text-pink-50">
          <span aria-hidden="true">{SYNC_RUN_ICON[run.status]}</span>
          <span>#{run.id}</span>
          <span className="font-mono text-xs font-semibold text-pink-200/70">
            {syncStampSeconds(run.createdAt)}
          </span>
          <span
            className="ml-auto inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-bold"
            style={{ borderColor: color, color }}
          >
            {statusLabel}
          </span>
          <span aria-hidden="true" className="shrink-0 text-pink-200/70">{expanded ? "▴" : "▾"}</span>
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-xs text-pink-200/70">
          <span>
            💗 {run.pubSha ? run.pubSha.slice(0, 7) : "·······"} → 🐦{" "}
            {run.pushedSha ? run.pushedSha.slice(0, 7) : "·······"}
          </span>
          {run.fileCount !== null && <span>{run.fileCount} files</span>}
          {duration && <span>⏱ {duration}</span>}
          {!run.legacy && (
            <span>
              {run.doneCount}/{run.stages.length} stages
            </span>
          )}
        </span>
        {run.legacy ? (
          <span
            role="img"
            aria-label="Legacy run — completed before stage tracking; stage progress not recorded"
            title="Legacy run — completed before stage tracking; stage progress not recorded"
            className="mt-2 block h-2 overflow-hidden rounded-full border border-pink-300/20"
            style={{
              background:
                "repeating-linear-gradient(45deg, rgba(47,191,113,0.55) 0 6px, rgba(47,191,113,0.25) 6px 12px)",
            }}
          />
        ) : (
          <>
            <span
              role="progressbar"
              aria-valuenow={run.fillPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Sync progress ${run.fillPercent}% — ${run.doneCount} of ${run.stages.length} stages done`}
              className="mt-2 block h-2 overflow-hidden rounded-full border border-pink-300/20 bg-black/60"
            >
              <span
                className="block h-full rounded-full transition-[width] duration-500"
                style={{ width: `${run.fillPercent}%`, background: color }}
              />
            </span>
            <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs">
              <span className="flex items-center gap-1" aria-hidden="true">
                {run.stages.map((stage, index) => (
                  <span
                    key={stage.key}
                    title={`Stage ${index + 1} ${stage.label}: ${stage.status}`}
                    className="h-2 w-2 rounded-full"
                    style={{ background: syncStageColor(stage.status) }}
                  />
                ))}
              </span>
              {SYNC_BOOLEANS.map(({ key, icon, label }) => (
                <span
                  key={key}
                  title={`${label}: ${run.booleans[key] === true ? "yes" : run.booleans[key] === false ? "no" : "not yet"}`}
                  aria-label={`${label}: ${run.booleans[key] === true ? "yes" : run.booleans[key] === false ? "no" : "not yet"}`}
                  className="whitespace-nowrap"
                >
                  {icon}
                  {syncBooleanSymbol(run, run.booleans[key])}
                </span>
              ))}
            </span>
          </>
        )}
      </button>
      {expanded && (
        <div className="border-t border-pink-300/20 px-3 pb-3 pt-2.5 text-sm leading-relaxed text-pink-50">
          <p>{run.summary}</p>
          {run.detail && <p className="mt-1 text-pink-200/80">{run.detail}</p>}
          <p className="mt-1.5 text-xs text-pink-200/70">
            Pressed by Dayne · {syncDate(run.createdAt)}
            {run.completedAt ? ` · finished ${syncDate(run.completedAt)}` : ""}
            {duration ? ` · took ${duration}` : ""}
          </p>
          {(run.pubSha || run.pushedSha || run.versionLabel) && (
            <p className="mt-1 text-xs font-semibold" style={{ color: "#2fbf71" }}>
              {run.pushedSha && (
                <>
                  dev{" "}
                  <a
                    href={`${devRepoUrl}/commit/${run.pushedSha}`}
                    target="_blank"
                    rel="noreferrer"
                    className="underline decoration-dotted underline-offset-2"
                  >
                    <code>{run.pushedSha.slice(0, 7)}</code>
                  </a>
                </>
              )}
              {run.versionLabel ? ` · ${run.versionLabel}` : ""}
            </p>
          )}
          {run.comparison && (
            <div className="mt-2.5 rounded-xl border border-pink-300/20 bg-black/40 p-2.5">
              <p className="text-xs font-bold">📝 Comparison / snapshot note</p>
              <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-pink-200/80">
                {run.comparison}
              </p>
            </div>
          )}
          <ol className="mt-2.5 space-y-1.5">
            {run.stages.map((stage, index) => (
              <li key={stage.key} className="flex gap-2 text-xs leading-relaxed">
                <span aria-hidden="true" className="shrink-0">{SYNC_STAGE_ICON[stage.status]}</span>
                <span>
                  <span className="font-bold">{index + 1}. {stage.label}</span>
                  <span className="text-pink-200/70"> · {stage.status}</span>
                  {stage.at && (
                    <span className="text-pink-200/70"> · {syncStampSeconds(stage.at)}</span>
                  )}
                  {stage.sha && (
                    <>
                      {" · "}
                      <a
                        href={`${devRepoUrl}/commit/${stage.sha}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono underline decoration-dotted underline-offset-2"
                      >
                        {stage.sha.slice(0, 7)}
                      </a>
                    </>
                  )}
                  {stage.detail && <span className="block text-pink-200/80">{stage.detail}</span>}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </li>
  );
}

function RepoModule({ data }: { data: SyncState }) {
  const [view, setView] = useState<SyncView>("commits");
  const [lane, setLane] = useState<"pub" | "dev">("dev");
  const repo = lane === "pub" ? data.pubRepo : data.devRepo;
  return (
    <section aria-label="Branches and commits" className="mt-3 rounded-2xl border border-pink-300/20 bg-white/[0.04] p-3">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Repository lane">
        {(["pub", "dev"] as const).map((which) => (
          <button
            key={which}
            type="button"
            aria-pressed={lane === which}
            onClick={() => setLane(which)}
            className={`rounded-full px-3 py-1 text-xs font-black ${lane === which ? "bg-[#ff2e88] text-white" : "border border-pink-300/40 text-pink-100"}`}
          >
            {which === "pub" ? "💗 pub" : "🐦 dev"}
          </button>
        ))}
        <a
          href={repo.url}
          target="_blank"
          rel="noreferrer"
          className="ml-1 font-mono text-xs font-semibold text-pink-100 underline decoration-dotted underline-offset-2"
        >
          {repo.fullName}
        </a>
        <span className="ml-auto flex gap-1.5" role="group" aria-label="Branches or commits">
          {(["branches", "commits"] as const).map((which) => (
            <button
              key={which}
              type="button"
              aria-pressed={view === which}
              onClick={() => setView(which)}
              className={`rounded-full px-3 py-1 text-xs font-black capitalize ${view === which ? "bg-pink-100 text-[#0d040c]" : "border border-pink-300/40 text-pink-100"}`}
            >
              {which}
            </button>
          ))}
        </span>
      </div>
      {repo.error && <p role="alert" className="mt-2 text-xs font-semibold text-amber-300">{repo.error}</p>}
      {view === "branches" ? (
        repo.branchesError ? (
          <p className="mt-2 text-xs text-amber-300">{repo.branchesError}</p>
        ) : repo.branches.length === 0 ? (
          <p className="mt-2 text-xs text-pink-200/80">
            {repo.empty ? "No branches yet — this repo is empty, push pending." : "No branches fetched."}
          </p>
        ) : (
          <ul className="mt-2 space-y-1">
            {repo.branches.map((branch) => (
              <li key={branch.name} className="flex items-baseline gap-2 font-mono text-xs">
                <span aria-hidden="true">🌿</span>
                <a href={branch.url} target="_blank" rel="noreferrer" className="font-bold text-pink-50 underline decoration-dotted underline-offset-2">
                  {branch.name}
                </a>
                <a href={`${repo.url}/commit/${branch.sha}`} target="_blank" rel="noreferrer" className="text-pink-200/70 underline decoration-dotted underline-offset-2">
                  {branch.sha.slice(0, 7)}
                </a>
                {branch.name === (repo.defaultBranch ?? "main") && (
                  <span className="rounded-full border border-pink-300/40 px-1.5 text-[10px] font-bold text-pink-100">default</span>
                )}
              </li>
            ))}
          </ul>
        )
      ) : repo.commits.length === 0 ? (
        <p className="mt-2 text-xs text-pink-200/80">
          {repo.empty
            ? "No commits yet — this repo is empty, push pending."
            : "No commits fetched — see the error above rather than guessing."}
        </p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {repo.commits.map((commit) => (
            <li key={commit.sha} className="text-xs leading-relaxed">
              <a href={commit.url} target="_blank" rel="noreferrer" className="font-mono font-bold text-pink-50 underline decoration-dotted underline-offset-2">
                {commit.shortSha}
              </a>{" "}
              <span className="font-mono text-pink-200/70">{syncStamp(commit.committedAt)}</span>{" "}
              <span className="text-pink-50">{commit.message}</span>
              {commit.authorName && <span className="text-pink-200/60"> · {commit.authorName}</span>}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-[11px] text-pink-200/60">
        Fetched {repo.fetchedAt ? syncDate(repo.fetchedAt) : "never"} · live from GitHub, cached 5m
      </p>
    </section>
  );
}

export function SyncDrawer() {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<SyncLogFilter>("all");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const queryClient = useQueryClient();
  const state = useQuery({
    queryKey: ["ily-sync-state"],
    queryFn: () => api.getSyncState({}),
    enabled: open,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return open && (status === "running" || status === "pending" || status === "unresolved")
        ? 15_000
        : false;
    },
  });
  const sync = useMutation({
    mutationFn: () => api.requestSync({}),
    onSuccess: (result) => {
      queryClient.setQueryData(["ily-sync-state"], result.state);
      setExpandedId(result.run.id);
      setNotice(result.started
        ? `Sync #${result.run.id} dispatched — Gang runs the stages and records evidence here.`
        : `Sync #${result.run.id} is already ${result.run.status} — not duplicated.`);
    },
    onError: (error) => {
      setNotice(error instanceof Error ? error.message : "Sync could not start.");
    },
  });
  const data = state.data;
  const history = (data?.history ?? []).filter(
    (run) => filter === "all" || SYNC_LOG_STATE[run.status] === filter,
  );
  const busy = data?.status === "running" || data?.status === "pending";
  return (
    <>
      <button
        type="button"
        data-tap-combo="exclude"
        aria-label={open ? "Close SYNC drawer" : "Open SYNC drawer (owner only)"}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="fixed left-0 z-[72] flex h-32 w-9 items-center justify-center rounded-r-2xl border-2 border-l-0 border-[#ff2e88] bg-black/90 text-sm font-black tracking-[0.3em] text-[#ff2e88] shadow-[0_0_18px_rgba(255,46,136,0.55)] transition-all duration-500 active:scale-95"
        style={{
          writingMode: "vertical-rl",
          top: "calc(50dvh + 8.5rem)",
          transform: "translateY(-50%)",
        }}
      >
        {open ? "SYNC ‹" : "SYNC ›"}
      </button>
      {open && (
        <aside
          aria-label="SYNC drawer"
          data-tap-combo="exclude"
          className="fixed inset-y-0 left-0 z-[73] flex w-[min(94vw,430px)] flex-col border-r-2 border-[#ff2e88]/70 bg-[#0d040c]/98 shadow-2xl"
        >
          <div className="flex items-center gap-2 border-b border-pink-300/20 px-3 py-2.5">
            <h2 className="font-display text-lg font-black tracking-wide text-[#ff2e88]">SYNC</h2>
            <span className="text-[11px] font-semibold text-pink-200/70">
              source-only · data &amp; photos never sync
            </span>
            <button
              type="button"
              aria-label="Refresh sync state"
              onClick={() => void state.refetch()}
              className="ml-auto rounded-full border border-pink-300/40 px-3 py-1 text-xs font-black text-pink-100 active:scale-95"
            >
              ↻ Refresh
            </button>
            <button
              type="button"
              aria-label="Close SYNC drawer"
              onClick={() => setOpen(false)}
              className="rounded-full border border-pink-300/40 px-3 py-1 text-xs font-black text-pink-100 active:scale-95"
            >
              ✕
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-safe pt-3">
            {state.isPending ? (
              <p role="status" className="text-sm font-semibold text-pink-100">Reading GitHub…</p>
            ) : state.isError ? (
              <p role="alert" className="text-sm font-semibold text-amber-300">
                {state.error instanceof Error ? state.error.message : "Sync state could not load."}
              </p>
            ) : data ? (
              <>
                <SyncVersionLines data={data} />
                <RepoModule data={data} />
                <button
                  type="button"
                  disabled={sync.isPending || busy}
                  onClick={() => { setNotice(""); sync.mutate(); }}
                  className="mt-3 w-full rounded-full bg-[#ff2e88] px-4 py-3 font-display text-base font-black text-white shadow-[0_0_22px_rgba(255,46,136,0.5)] transition active:scale-[0.98] disabled:opacity-50"
                >
                  {sync.isPending
                    ? "Dispatching Gang…"
                    : busy
                      ? "⏳ Sync running — stages below"
                      : data.status === "unresolved"
                        ? "🕐 Re-dispatch unresolved sync"
                        : "🔀 Sync to Ily-dev"}
                </button>
                {notice && (
                  <p role="status" className="mt-2 text-center text-xs font-semibold text-pink-100">{notice}</p>
                )}
                <div className="mt-4 flex items-center gap-1.5" role="group" aria-label="Filter sync log">
                  <h3 className="mr-1 text-sm font-black text-pink-50">Sync log</h3>
                  {(["all", "open", "done", "failed"] as const).map((which) => (
                    <button
                      key={which}
                      type="button"
                      aria-pressed={filter === which}
                      onClick={() => setFilter(which)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-black capitalize ${filter === which ? "bg-pink-100 text-[#0d040c]" : "border border-pink-300/40 text-pink-100"}`}
                    >
                      {which}
                    </button>
                  ))}
                  <span className="ml-auto text-[11px] font-semibold text-pink-200/60">
                    {history.length} of {data.history.length}
                  </span>
                </div>
                {history.length === 0 ? (
                  <p className="mt-2 rounded-2xl border border-pink-300/20 bg-white/[0.04] p-3 text-xs leading-relaxed text-pink-200/80">
                    {data.history.length === 0
                      ? "No sync runs yet. Press Sync and Gang will scan, stage, push, verify and record every stage here — nothing reads done without evidence."
                      : "No runs in this filter."}
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {history.map((run) => (
                      <SyncLogCard
                        key={run.id}
                        run={run}
                        expanded={expandedId === run.id}
                        onToggle={() => setExpandedId(expandedId === run.id ? null : run.id)}
                        devRepoUrl={data.devRepo.url}
                      />
                    ))}
                  </ul>
                )}
                <p className="mt-3 pb-4 text-[11px] leading-relaxed text-pink-200/60">
                  Gang runs the stages outside the Space and confirms with evidence;
                  a silent run goes unresolved after two hours, never auto-failed.
                  Last synced {syncDate(data.lastSyncedAt)}
                  {data.lastPushedSha ? ` · dev ${data.lastPushedSha.slice(0, 7)}` : ""}.
                </p>
              </>
            ) : null}
          </div>
        </aside>
      )}
    </>
  );
}
