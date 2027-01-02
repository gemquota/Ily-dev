# ILY Activity (public Pages copy — three tabs, live anonymous activity + deployment status)

Static bundle served from `docs/activity/` so GitHub Pages exposes it at
`/Ily-dev/activity/`.

Same three tabs as the private ILY Activity space (Pages / Space /
Combined, Combined first), with the private side withheld:

1. **Pages** — live activity from the public ILY link (anonymous
   telemetry from the GitHub Pages build of ILY, read from the relay at
   `https://ily-telemetry.vercel.app/api/telemetry`, polled every
   5 seconds: active now / last activity, current scene and progress,
   tap totals (all time and last 24 hours), sessions in the last
   24 hours, taps by scene, a 20×32 tap heatmap, and a recent-moments
   timeline with test events labelled as test), plus GitHub Pages
   deployment activity for `gemquota/Ily-dev`, live from the public
   GitHub API (deployments + statuses, auto-refreshing every
   60 seconds).
2. **Space** — a private/not-published notice. Activity from the
   private ILY Space lives only in Dayne's ILY Activity space; none of
   it is embedded in, fetched by, or shown on this page.
3. **Combined** — merged view labelled Pages-only on this public copy:
   combined totals, source table, heatmap and merged trail count the
   public Pages activity above; the Space column reads
   "Private — not published here".

`pages-shim.js` sets `window.__ILY_ACTIVITY_PUBLIC__ = true`, which
makes the bundle render that public form (its private dashboard query
is disabled). It contains no recipient identity, photos, answers/lander responses or
private progress/journal data, and fetches none: her saved
responses (answers and broken-heart lander responses) and their field view live only in the private Space
tab of Dayne's ILY Activity space and are never published here. the shim answers any
stray backend action call with an empty dashboard. The private
recipient dashboard lives solely in the ILY Activity Muse space
(which shows the same three tabs with real Space data; there the
telemetry is read server-side because the relay's CORS is pinned to
this Pages origin).

Comprehensive metrics log (2027-01-02): owner-only, private Space tab only; never mounted or fetched on this public copy. The shim answers getMetrics with an empty log. Bundle restage + push are batched with the parent's single approval after the artifact rebuild.
