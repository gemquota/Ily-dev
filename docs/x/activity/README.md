# ILY X Activity (public Pages copy — deployment status only, private dashboard withheld)

Static bundle served from `docs/x/activity/` so GitHub Pages exposes it at
`/Ily-dev/x/activity/`, beside ILY X itself at `/Ily-dev/x/`.

Same three tabs as the private ILY X Activity space (Combined / Space /
Pages, Combined first), with the private side withheld:

1. **Combined** — labelled public-only: GitHub Pages deployment activity
   for `gemquota/Ily-dev`, live from the public GitHub API (deployments +
   statuses, auto-refreshing every 60 seconds), plus the honest note that
   her ILY X activity stays in the private space.
2. **Space** — a private/not-published notice. Presence, journey progress,
   sessions, X-lander sightings and the tap heatmap from the private ILY X
   Space live only in Dayne's ILY X Activity space; none of it is embedded
   in, fetched by, or shown on this page.
3. **Pages** — ILY X's public build at `/x` has no anonymous telemetry
   relay wired up yet, so there are no live Pages activity numbers to
   show. The original ILY relay (`ily-telemetry.vercel.app`) carries only
   the original game and is deliberately never shown here as X activity.
   Deployment status is shown below the notice.

`pages-shim.js` sets `window.__ILY_X_ACTIVITY_PUBLIC__ = true`, which makes
the bundle render that public form (its private dashboard query is
disabled), and answers any stray backend action call with an empty
dashboard. It contains no recipient identity, progress, session or tap
data, and fetches none. ILY X has no Respond button, so there are no
lander responses anywhere in this dashboard; the private space counts
sessions seen on the big-X lander instead.
