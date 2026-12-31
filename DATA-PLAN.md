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

Recipient state (2027-01-01): row 1 in progress/astral_journey/
house_journey/upgrade_state is Riss's canonical saved journey;
row 2 is the owner preview. Gameplay actions route by verified
viewer (auth.ts stateRowIdForViewer), so owner testing cannot
advance her state. Migration 0022 reset her row to the red-dot
start (journal/telemetry preserved); her progress then saves
and resumes, and getTelemetry exposes her saved state to the
owner dashboard. The GitHub Pages (Ily-dev) copy has no backend:
there her state is on-device localStorage only and does not
report telemetry — Space play is the tracked/saved copy.
