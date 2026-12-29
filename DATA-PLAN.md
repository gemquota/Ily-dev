# Data Plan

No external data sources: the artifact is populated by user input and its own actions.

The seven couple photos were supplied by Dayne in chat (2026-12-27). They are
held server-side only (`server/src/photos-data.ts`), seeded once into blob
storage on first authorized (Riss/owner) load, and served exclusively through
the identity- and fragment-gated actions. They are never bundled into the
client. The two explicit deepest-chamber photos release only via
`unlockExplicit` after all four fragments are gathered and a deliberate open.

Sync drawer (2026-12-29): pub lane gemquota/Ily-pub, dev lane
gemquota/Ily-dev (both public, main). Version lines, branches and
commits are fetched live server-side from GitHub's public commits
Atom feeds + info/refs (cached 5m, fetched-at shown). Sync runs are
recorded in sync_runs; Gang executes the stages outside the Space
and confirms with a single-use token. Pushes are source-only:
app.db/data, blobs, photos/media (photos-data.ts ships as an empty
stub), secrets, node_modules and audits are excluded and scanned
for before pushing.
