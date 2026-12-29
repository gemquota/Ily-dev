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
