# Changelog

Dev versions are strict semver (`vD:` channel prefix outside the
core) and bump on every dev commit. Pub (`vA:`) only moves when a
pub snapshot is published to `gemquota/Ily-pub`.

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
