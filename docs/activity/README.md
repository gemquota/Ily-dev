# ILY Activity (public Pages copy — live anonymous activity + deployment status)

Static bundle served from `docs/activity/` so GitHub Pages exposes it at
`/Ily-dev/activity/`.

This public copy shows two live panels:

1. **Live activity from the public ILY link** — anonymous telemetry from
   the GitHub Pages build of ILY, read from the relay at
   `https://ily-telemetry.vercel.app/api/telemetry` (polled every
   5 seconds): active now / last activity, current scene and progress,
   tap totals (all time and last 24 hours), sessions in the last
   24 hours, taps by scene, a 20×32 tap heatmap, and a recent-moments
   timeline (test events labelled as test).
2. **GitHub Pages deployment activity** for `gemquota/Ily-dev`, live
   from the public GitHub API (deployments + statuses, auto-refreshing
   every 60 seconds).

`pages-shim.js` sets `window.__ILY_ACTIVITY_PUBLIC__ = true`, which
makes the bundle render only those two panels. It contains no
recipient identity, photos, answers or private progress/journal data,
and fetches none: the shim answers any stray backend action call with
an empty dashboard. The private recipient dashboard lives solely in
the ILY Activity Muse space (which shows these same two panels plus
the private dashboard; there the telemetry is read server-side
because the relay's CORS is pinned to this Pages origin).
