# Data Plan

No external data sources: the artifact is populated by user input and its own actions.

All photos were removed 2027-01-01 (Dayne): the couple-photo seed
(`server/src/photos-data.ts`, supplied 2026-12-27) is deleted, photo
serving/upload/swap actions and UI are gone, `getState` carries no
photo slots, and `purgeAllPhotos` deletes any stored photo rows and
their blobs on load. Five abstract memories (20 fragments) remain.

Sync drawer (2026-12-29): pub lane gemquota/Ily-pub, dev lane
gemquota/Ily-dev (both public, main). Version lines, branches and
commits are fetched live server-side from GitHub's public commits
Atom feeds + info/refs (cached 5m, fetched-at shown). Sync runs are
recorded in sync_runs; Gang executes the stages outside the Space
and confirms with a single-use token. Pushes are source-only:
app.db/data, blobs, media, secrets, node_modules and audits are
excluded and scanned for before pushing.
