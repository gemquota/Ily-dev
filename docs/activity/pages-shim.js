// Static GitHub Pages shim: no Muse space backend here.
// Public mode: the bundle renders ONLY the GitHub Pages deployment
// panel (live from the public GitHub API). No recipient, activity,
// progress or tap data is embedded, fetched or shown. The fetch
// intercept below is a backstop: any stray action call gets an
// empty dashboard, never real data. Writes persist nothing.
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
    taps: { total: 0, last24h: 0, lastTapAt: null, byScene: [] },
    heatmap: { cols: 18, rows: 24, cells: Array(432).fill(0), max: 0, plotted: 0 },
    activityByDay: [],
    timeline: [],
    progressHistory: [],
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
          : action === "refreshFromIly"
            ? {
                started: false,
                reason:
                  "Public deployment-only copy: live recipient data stays in the private ILY Activity space.",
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
