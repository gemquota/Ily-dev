# ILY Activity (public Pages copy — deployment status only)

Static bundle served from `docs/activity/` so GitHub Pages exposes it at
`/Ily-dev/activity/`.

This public copy shows **GitHub Pages deployment activity only** for
`gemquota/Ily-dev`, live from the public GitHub API (deployments +
statuses, auto-refreshing every 60 seconds). `pages-shim.js` sets
`window.__ILY_ACTIVITY_PUBLIC__ = true`, which makes the bundle render
only the deployment panel.

It contains no recipient, activity, progress or tap data, and fetches
none: the shim answers any stray backend action call with an empty
dashboard. Recipient monitoring lives solely in the private ILY
Activity Muse space.
