// Static GitHub Pages shim: no Muse space backend here.
// Public mode: the bundle renders the same three tabs as the
// private Space (Combined / Space / Pages), but the Space tab is
// a private/not-published notice, Combined and Pages show only
// GitHub Pages deployment status (live from the public GitHub
// API), and the Pages tab states plainly that ILY X has no
// anonymous telemetry relay yet — the original ILY relay carries
// only the original game and is never shown as X activity. No
// recipient identity, progress, sessions or tap data is embedded,
// fetched or shown. The fetch intercept below is a backstop: any
// stray action call gets an empty dashboard, never real data.
// Writes persist nothing.
(function () {
  window.__ILY_X_ACTIVITY_PUBLIC__ = true;
  const empty = {
    snapshot: null,
    presence: {
      lastActivityAt: null,
      activeNow: false,
      currentScene: null,
      currentProgress: "",
      snapshotCapturedAt: null,
      snapshotStale: false,
    },
    sessions: [],
    ownerSessionCount: 0,
    lander: {
      recipientSessionsSeen: 0,
      ownerSessionsSeen: 0,
      lastSeenAt: null,
    },
    taps: { recipient: 0, owner: 0, recordedTotal: 0, recorded24h: 0, byScene: [] },
    heatmap: { cols: 20, rows: 32, cells: Array(640).fill(0), max: 0, plotted: 0, source: "none" },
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
          : action === "refreshFromIlyX"
            ? {
                started: false,
                reason:
                  "Public copy: the private recipient dashboard stays in the ILY X Activity space.",
              }
            : { ok: true, cleared: true, recorded: 0 };
      return new Response(JSON.stringify({ data }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    return orig ? orig(input, init) : Promise.reject(new Error("no fetch"));
  };
})();
