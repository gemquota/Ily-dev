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

Broken-heart lander (2027-01-01): HiddenScreen runs recipient
telemetry (scene "broken-heart") so lander visits/taps/last
activity are tracked like gameplay. The Respond button saves
to lander_responses (migration 0023); recipient sends are
journal-logged (kind "response") so ILY Activity imports them
via getJournal, and getTelemetry returns them for the owner
dashboard. "Other:" free text is the one deliberate exception
to the no-free-text telemetry rule — text she explicitly sends.
Public Pages copy: telemetry hook posts anonymous payloads to
https://ily-telemetry.vercel.app/api/telemetry (relay verified
2027-01-01: GET shape + POST accepted, CORS pinned to
gemquota.github.io) when hostname is *.github.io; preset
lander responses report as progress "responded-<key>".
Free text is never sent to that public relay.

Triple-tap start (2027-01-01): the lander carries a truly
invisible 100x100 button fixed at the top-right corner; three
primary-pointer pointerdown taps render the retained game
(App) in place of HiddenScreen (vD:0.19.42 repair: the
original onClick/800ms window failed the live Pages retest;
vD:0.19.43: up to 2000ms allowed per tap — per-gap, a longer
gap resets the count). No state/data change — recipient row
still starts fresh at the tiny red dot, owner preview
separate. In-game Reset (vD:0.19.43): top-left pill with
confirm/cancel; resetJourney resets only the current
viewer's progress/astral/house rows, never the other row,
lander responses or telemetry.

Lander redaction (2027-01-01, vD:0.19.45): the example-world
stretch of the broken-heart lander message is blacked out in
client/src/main.tsx (Bar component: █ runs black-on-black,
copy/select yields the exact █ string; function words and
"a dark room" kept, corrected sentence order preserved).
Exported to ~/workspace/ily-export-latest/ source-only
(identity value redacted, photos-data absent) with the docs/
Pages bundle rebuilt from the same build, preserving
docs/pages-shim.js telemetry relay forwarding and
docs/.nojekyll; docs/activity is repo-only and untouched by
the export. Parent pushes one batched commit to
gemquota/Ily-dev (vD:0.19.44 sentence order + this redaction).
