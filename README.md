# ILY

A minimal procedural love letter: a red dot in a dark room becomes a
beating heart, ILY, an anatomical heart in surgery, the astral star
map and a tiny planet house — opening into the nested
garden/reef/kaleidoscope journey with questionnaires, photo memories
and IOU coupons.

This repo (`gemquota/Ily-dev`, dev lane) is a **source-only snapshot**
pushed by Gang from the live Muse Space. The pub lane is
`gemquota/Ily-pub`. Version lines, branches/commits and the sync log
live in the Space's owner-only SYNC drawer.

## What is deliberately NOT here

- `app.db`, blobs and all Space data
- Photos/media — `server/src/photos-data.ts` ships as an empty stub;
  the real photo seed lives only in the Space
- Secrets, `node_modules`, audits and build output

Every push is scanned for the above before it lands, and the commit
is read back from GitHub to verify. See `CHANGELOG.md` for versions.

## Build reproducibility note

`package.json` depends on `@hatch/space-sdk` via a machine-local tarball
(`file:/opt/hatch/skills/spaces/ts-runtime/dist/space-sdk.tgz`), provisioned
by the Muse spaces runtime — it is not on the public npm registry, so this
snapshot does not build standalone outside that runtime as-is. Do not guess
a substitute version; provision the SDK tarball at that path (or update the
dependency when the SDK is published) before `bun install`/typecheck.
Pure modules with no SDK import (e.g. `server/src/parseList.ts`) can still
be unit-tested standalone: `bun test server/src/parseList.test.ts`.

## Validation (standalone, no SDK needed)

Pure modules carry no SDK import and are unit-tested standalone:
`bun test server/src/` (auth incl. empty-id spoof, progression
skip/unlock, sync SHA/scan evidence binding, strict persisted-list
parsing, fresh/upgrade/rollback migrations on a disposable in-memory
DB). Full typecheck/build still requires the Muse spaces runtime SDK
tarball above and the artifact builder — not a standalone `bun install`.

## Recovery

Corrupt persisted progress (malformed `discovered`/`fragments` JSON) now
fails loudly naming the field and is never overwritten with false-empty
state; repair the stored value in the live Space DB, then reload.
Excluded runtime data (app.db, photo blobs, `photos-data.ts` seed) is
restored only from the live Space / Dayne's originals — this snapshot
cannot reconstruct it, by design. Sync runs are only confirmed `synced`
with a full pushed SHA plus clean-scan, push and read-back evidence
bound to that SHA; a rejected confirmation does not burn the token.
