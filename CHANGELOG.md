# Changelog

Dev versions are strict semver (`vD:` channel prefix outside the
core) and bump on every dev commit. Pub (`vA:`) only moves when a
pub snapshot is published to `gemquota/Ily-pub`.

## vD:0.19.2 — 2026-12-29

- Dark room dynamics: tap flash chance now terminates
  (100/50/25/12.5/0%). Rainbow sparkles are tap-rate driven —
  passive virtually none at first in the top-centred 90° arc,
  tap ejection across the top 180°, both from a ~30px ring
  trending straight up (tap fan slower/wider); ejected count
  scales with taps/sec over the trailing 3s; holding ≥90% of
  the 3s baseline grows sparkles ×1→×2.6 over 3–15s, then
  brightness/spin tiers every 15s up to 1 minute. Ripples now
  originate at the tap point, reach at most ¼ phone height,
  and interact with the invisible award rings (solid shimmers/
  blocks, holes every 5% of circumference pass with a glint).
  Border tap-combo perimeter verified present and wired.
- Navigation drawer (NAV ♡, owner): full interactive Navigation
  (the former Dev Progression section, renamed) in its own drawer;
  Dev Progression replaced by the same Navigation version. Star
  map deferred until after the astral plane / Kafka house.
- Source-only snapshot pushed to `gemquota/Ily-dev` main
  (52 files). Excluded: app.db/data, blobs, photos/media
  (photos-data stub, Riss muse id redacted), secrets,
  node_modules, audits, build output.

## vD:0.19.1 — 2026-12-29

- SYNC drawer (🏗️/Agentacles pattern): pub/dev version lines with
  repo links, hash and date; branches/commits module; multi-stage
  Gang-run sync (scan → snapshot → push → verify → notify → drawer
  retained) with a token-gated confirm, honest waiting/unresolved,
  and a sync log whose status, fill bar, stage count and icons all
  derive from the same stage list.
- First source-only snapshot pushed to `gemquota/Ily-dev` main.
  Excluded: app.db/data, blobs, photos/media (photos-data stub),
  secrets, node_modules, audits.

## vA:0.19.0 — pub baseline

- ILY v19 + Atlas as it stood before the sync drawer. Pub repo
  `gemquota/Ily-pub` created; no pub snapshot pushed yet.
