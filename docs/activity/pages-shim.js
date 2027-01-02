// Static GitHub Pages shim: no Muse space backend here.
// Public mode: the bundle renders the same three tabs as the
// private Space (Pages / Space / Combined), but Pages shows only
// the live anonymous public-ILY activity panel (from the
// telemetry relay at https://ily-telemetry.vercel.app/api/telemetry,
// whose CORS allows this origin) and the GitHub Pages deployment
// panel (live from the public GitHub API); the Space tab is a
// private/not-published notice, and Combined counts public Pages
// data only, labelled as such (its private dashboard query is
// disabled). Metrics log is owner-only and never mounted here. No recipient identity,
// photos, answers/lander responses or private dashboard data is embedded,
// fetched or shown. The fetch intercept below is a backstop:
// any stray action call gets an empty dashboard, never real
// data. Writes persist nothing.
(function () {
  window.__ILY_ACTIVITY_PUBLIC__ = true;
  const empty = {
    snapshot: null,
    presence: {
      lastActivityAt: null,
      activeNow: false,
      snapshotCapturedAt: null,
      snapshotStale: false,
    },
    taps: { total: 0, last24h: 0, lastTapAt: null, byScene: [], byActor: [] },
    heatmap: { cols: 18, rows: 24, cells: Array(432).fill(0), max: 0, plotted: 0 },
    activityByDay: [],
    timeline: [],
    progressHistory: [],
    responses: [],
    landerResponses: [],
  };
  const orig = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = async function (input, init) {
    const url = typeof input === "string" ? input : input.url;
    if (url && url.includes("/actions")) {
      let action = "";
      try {
        action = JSON.parse(init.body).action || "";
      } catch (e) {}
      const data =
        action === "getDashboard"
          ? empty
          : action === "getMetrics"
            ? { events: [], exactCount: 0, legacyCount: 0, instrumentationPublished: false, generatedAt: new Date().toISOString() }
          : action === "refreshFromIly"
            ? {
                started: false,
                reason:
                  "Public copy: the private recipient dashboard stays in the ILY Activity space.",
              }
            : { ok: true, cleared: true };
      return new Response(JSON.stringify({ data }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    return orig ? orig(input, init) : Promise.reject(new Error("no fetch"));
  };
})();
