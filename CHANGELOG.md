# Changelog

Dev versions are strict semver (`vD:` channel prefix outside the
core) and bump on every dev commit. Pub (`vA:`) only moves when a
pub snapshot is published to `gemquota/Ily-pub`.

## vD:0.19.47 — 2027-01-02

- ILY X message + heart start (Dayne): the long redacted
  lander message and its heading are removed entirely — no
  trace of that text on the lander. In their place, the
  ILY X lander quote, exact two lines: "so the pain is
  another chance" / "to fall in love again every time" —
  delicate centred luster type, slightly faint
  semi-transparent off-white. The neon heart is now the
  start button (accessible label "Start", no "tap to
  start" text): tapping it starts the retained game with
  exactly the secret start's semantics — fresh viewer at
  the tiny red dot in the Dark Room, saved journey resumed,
  owner preview unchanged; neon glow, slow beat and
  reduced-motion handling kept. Respond stays available
  but discreet below the quote — all six options, response
  saving/relay and past responses unchanged. Preserved
  exactly: invisible 100x100 top-right triple-tap secret
  start (2s per tap), in-game top-left Reset pill with
  confirm, recipient/owner row separation, broken-heart
  telemetry, Prism gated, dev/demo/restart hidden, all
  game state/data untouched. Same lander exported to the
  GitHub Pages (Ily-dev) bundle, pages-shim telemetry
  relay preserved.

## vD:0.19.46 — 2027-01-02

- Neon-heart lander (Dayne): the broken-heart lander is
  restyled to the ILY X lander language — dark ground,
  delicate centred typography with a subtle rose luster,
  generous negative space, calm minimal composition. Where
  ILY X carries a large delicate cursive x high on the page,
  this lander carries a glowing neon heart: fine pink/red
  neon outline over a faint fill, layered glow and breathing
  halo, one slow soft beat (reduced-motion respected).
  "Happy New Years.", the exact redacted message text and
  sentence order (█ bars solid, copy yields the exact █
  string), the Respond button and all six options, response
  saving/relay, the invisible 100x100 top-right triple-tap
  secret start (2s per tap), in-game Reset pill,
  recipient/owner row separation, fresh red-dot start,
  dev/demo/restart hidden, Prism gated, broken-heart
  telemetry and all game state/data are unchanged from
  vD:0.19.45. Same lander exported to the GitHub Pages
  (Ily-dev) bundle, pages-shim telemetry relay preserved.

## vD:0.19.45 — 2027-01-01

- Lander message redaction (Dayne): the example-world stretch
  of the broken-heart lander message is blacked out — function
  words kept (that, a, to, with, into, about, your, for, and,
  every, under, each), every content word replaced by █
  characters, one per letter, rendered black-on-black so each
  run reads as a solid black rectangle while copy/select still
  yields the exact █ string. "A dark room" stays visible;
  everything before and after the stretch is unchanged,
  including the corrected ending order ("You might have
  removed me…" before "I spent four days building it…", "I
  still wish you well." last). Smaller lander text, Respond,
  Reset button, invisible 100x100 top-right triple-tap with 2s
  per tap, lander telemetry, recipient/owner row separation,
  fresh red-dot start, dev/demo/restart hidden, Prism gated
  and all game state/data unchanged from vD:0.19.44. Same
  redaction exported to the GitHub Pages (Ily-dev) bundle.

## vD:0.19.44 — 2027-01-01

- Lander message sentence order corrected (Dayne): the
  "You might have removed me from the space, but I kept
  working on a piece for you since." sentence moves to
  immediately before "I spent four days building it and I
  was going to keep going for weeks, until it was
  finished.", so the message ends "…hidden under each one.
  You might have removed me from the space, but I kept
  working on a piece for you since. I spent four days
  building it and I was going to keep going for weeks,
  until it was finished. I still wish you well." Wording of
  every sentence unchanged; only that one sentence moves.
  Reset button, smaller lander text, invisible 100x100
  top-right triple-tap with 2s per tap, Respond, lander
  telemetry, recipient/owner row separation, fresh red-dot
  start, dev/demo/restart hidden, Prism gated and all game
  state/data unchanged from vD:0.19.43.

## vD:0.19.43 — 2027-01-01

- In-game Reset button (Dayne): a small visible `↻ Reset`
  pill fixed top-left while the game runs (never on the
  lander), guarded by a confirm/cancel sheet so a stray tap
  cannot destroy progress. Confirming calls the new
  `resetJourney` action, which resets only the current
  viewer's saved-state rows (progress / astral_journey /
  house_journey for their row — hers row 1, Dayne's preview
  row 2) and returns to the tiny red dot; the other row,
  answers, coupons, grown things, journal, lander responses,
  telemetry and Shimmer upgrades are untouched. On-device
  journey keys clear exactly like the owner reset path.
  The astral star-map star shifts down below the pill so
  both stay tappable in the astral phase.
- Lander text slightly smaller (Dayne): "Happy New Years."
  heading 30px → 24px (36px → 30px at `sm`), message
  paragraph 18px → 16px (20px → 18px at `sm`). Heart,
  layout and Respond unchanged. Last two message sentences
  swapped (Dayne, same pass; wording unchanged): "You might
  have removed me from the space, but I kept working on a
  piece for you since. I still wish you well."
- Triple-tap delay 2s per tap (Dayne; the 2+2 top-right/
  bottom-left sequence was proposed and immediately
  withdrawn — the top-right triple-tap stays, no bottom-left
  button): each tap may land up to 2000ms after the previous
  one (per-gap allowance, not a total-span window, so taps
  at 0/1.9s/3.8s start); a gap over 2000ms resets the count
  and that tap is the first of a fresh sequence. Still the
  invisible 100x100 top-right button, primary-pointer
  `pointerdown` in a ref, click never double-counted.
- Version constants caught up: `DEV_VERSION_CORE` 0.19.37 →
  0.19.43 (previous 0.19.42), `package.json` carries
  `"version": "0.19.43"`.

## vD:0.19.42 — 2027-01-01

- Robust invisible triple-tap start (repair): the vD:0.19.41
  button counted `onClick` within a sliding 800ms window and
  failed the live Pages retest — three taps spanning more
  than 800ms (browser-automation round-trips, slower real
  fingers) silently expired the first tap, so the count
  never reached 3. It now counts primary-pointer
  `pointerdown` events (on press, not release) within a
  1500ms window, kept in a ref so re-renders/telemetry
  heartbeats cannot reset it; the subsequent click is never
  counted, so one physical tap counts exactly once. The
  revealing `aria-label="Start the game"` is removed; the
  button is `aria-hidden`, non-focusable, and has no
  outline/background/tap-highlight/pressed gradient. Still
  100x100 fixed top-right; single/double taps and taps
  elsewhere do nothing. Lander message, Respond, lander
  telemetry, game state/data, fresh red-dot start,
  dev/demo/restart hidden and Prism gated — all unchanged.

## vD:0.19.41 — 2027-01-01

- Invisible triple-tap start (Dayne): a truly invisible
  100x100 button fixed at the top-right corner of the
  broken-heart lander; three taps within 800ms render the
  retained game (`App`) in place of the lander. Single/double
  taps and taps elsewhere do nothing. Lander content, Respond
  and lander telemetry (scene `broken-heart`) unchanged; the
  recipient still starts fresh at the tiny red dot with
  dev/demo/restart hidden and Prism gated.

## vD:0.19.40 — 2027-01-01

- "Respond" button on the broken-heart lander (Dayne): options
  "I don't believe you, let me see it", "Bullshit, prove it?",
  "I don't care.", "It looked dumb anyway.", "I'm sorry, I love
  you" and "Other:" with free text. Sends save to
  `lander_responses` (migration 0023, `respondToLander`);
  recipient sends are journal-logged (kind `response`) so ILY
  Activity imports them with the journal, and they show in the
  owner activity dashboard (`getTelemetry.responses`) and under
  the button for the owner. Owner test sends are stored as
  owner, never journalled as hers.
- Lander message gains: "You might have removed me from the
  space, but I kept working on a piece for you since."
- GitHub Pages lander tracking: the public copy has no backend,
  so the telemetry hook posts the same anonymous payload
  (scene `broken-heart`, taps, heatmap cells) to the
  ily-telemetry relay ILY Activity reads when served from
  *.github.io; preset Respond choices report there as
  `responded-<key>`. "Other:" free text never goes to the
  public relay — it saves only in the Space, and the public
  link says so instead of pretending.
- The lander is tracked now: it previously rendered instead of
  `App`, so no telemetry ran. `HiddenScreen` runs the same
  recipient telemetry with scene `broken-heart` — visits, taps,
  heatmap and last activity reach ILY Activity like gameplay.

## vD:0.19.39 — 2027-01-01

- Hidden (Dayne): the visible UI is replaced by a single
  massive broken heart emoji 💔 centred on screen with the
  text "Happy New Years." Nothing else visible — no menus,
  buttons or dev UI. All files, code and data retained
  untouched; `client/src/main.tsx` renders `HiddenScreen`
  instead of `App`, and restoring the game is re-importing
  `App` there.

## vD:0.19.38 — 2027-01-01

- Her progress is hers alone (Dayne): saved state split by
  viewer — row 1 is Riss's canonical journey, row 2 is
  Dayne's owner preview (`stateRowIdForViewer` in
  `server/src/auth.ts`, unit-tested). Every gameplay
  read/write (approach, checkpoint, astral, house, chain,
  Shimmer/Prism) routes by verified viewer, so owner testing
  can never advance her opening or skip her to Surgery;
  owner answers/coupons/grown writes are dropped, never
  stored or journalled as hers. Explicit owner admin stays:
  snapshot restore (undo) and resetWorld name her row
  directly; dev unlock/checkpoint/upgrade controls act on
  the preview row.
- She starts at the tiny red dot and completes the opening:
  migration `0022_recipient_state_separation_red_dot`
  resets her stored journey/answers/coupons/grown/Prism to
  fresh (journal + telemetry kept) and clears the preview
  row; a one-time local epoch v2 clears stale on-device
  journey keys so no device resumes her mid-Surgery.
  Progress from this build on saves local + server and
  resumes; exact approach progress now also flushes to the
  server on hide/close, not just on the debounce.
- Tracking: `getTelemetry` now also returns her canonical
  saved state (approach/checkpoint/astral/house/answers/
  coupons/Prism + last saved), shown as "Her saved state"
  in the owner activity dashboard, alongside active
  sessions, last activity, tap counter and heatmap.

## vD:0.19.37 — 2027-01-01

- Dark-room required taps halved (Dayne): a dark-room tap
  scale (x2) multiplies the base award and every tap-count
  bonus factor in the opening approach only, so tap N pays
  twice what tap 2N paid before — reference run ~194 -> 97
  taps, 360-progress choreography/narration thresholds and
  Shimmer per full run unchanged. Ball hoops after 5 taps
  (orbit step 20%), ball gone 10 taps, hoop/direct-hit
  bonuses doubled. Astral/rainforest/Wonderland/Caldera/
  Temple required taps unchanged.
- Dark-room messages last twice as long: opening narration
  3.6s -> 7.2s fade (7.3s removal); later stages unchanged.
- Recipient activity telemetry for the owner dashboard
  (Gardener's Journal): active sessions, progress, last
  activity, tap counter and a tap heatmap (migration 0021,
  `recordTelemetry`/`getTelemetry`). Privacy: ILY gameplay
  only — recording pauses while overlays/dev surfaces are
  open, tap coordinates are bucketed into a 20x32 grid
  client-side, owner-vs-recipient is derived server-side
  from the verified viewer, and no muse ids or free text
  are stored. Dashboard read is owner-only server-side.

## vD:0.19.36 — 2027-01-01

- Fresh start at the tiny red dot (Dayne): saved development
  journey state resumed the opening mid-Surgery. A one-time
  local epoch (`ily-fresh-start-2027-01-01`, cleared before any
  component reads storage) removes approach/surgery/checkpoint/
  astral/house/chain/lava/shimmer-pending keys per device, and
  migration `0020_fresh_start_red_dot` resets the stored
  progress/astral/house rows, answers, coupons, grown things
  and upgrade state. Progress made from this build on saves
  and resumes normally; dev tuning/snapshots/sync state stay.

## vD:0.19.35 — 2027-01-01

- Prism reset (Dayne): migration `0019_reset_prism` clears the
  stored upgrade state — Prism back to unfound, tiers empty,
  Shimmer balance/credit/lifetime zeroed — so it is discovered
  fresh by tapping its shard, with no menu or button before then.

## vD:0.19.34 — 2027-01-01

- Demo and Restart buttons hidden (Dayne): DEMO stays behind the
  `SHOW_DEV_UI = false` release gate and the Restart pill/sheet
  now sit behind the same gate; flipping the flag restores both.
- No Prism menu or button until the Prism is found (Dayne):
  gathered Shimmer no longer reveals it (`lifetimeEarned >= 5`
  inference removed from `upgradeStateOut`); only tapping its
  shard unlocks it, with socketed tiers as proof it was found.
- All photos removed (Dayne): seed bytes deleted
  (`server/src/photos-data.ts` gone), photo serving/upload/swap
  actions and journal/dev photo UI removed, `getState` carries
  no photo slots, and `purgeAllPhotos` deletes any stored photo
  rows and blobs on load. Memories bloom abstractly from the
  same 20 fragments.

## vD:0.19.33 — 2027-01-01

- Explicit photos removed (Dayne): the two deepest-chamber
  memories (slots 5, 6) are gone — seed bytes deleted from
  `photos-data.ts`, `unlockExplicit` action deleted, album/
  kaleidoscope/journal deepest-chamber UI removed, p5/p6
  fragments removed from beats (20 fragments, five memories),
  photo slot schemas capped at 4, and `purgeExplicitPhotos`
  deletes any stored slot 5/6 rows and their blobs on load.
  Stored p5/p6 fragment ids are filtered out everywhere.
- All dev UI hidden for the shipped build (Dayne): one release
  gate (`SHOW_DEV_UI = false` in `client/src/App.tsx`) removes
  the DEV/SYNC/DEMO tabs and drawers, the reset/rings/FPS rail,
  the owner Astral shortcut, the Prism dev prototype controls,
  hitboxes/target rings and the Ctrl+Shift+D toggle; shipped
  dev-param defaults rule over any stored tuning. The Lens
  dev-default is off (`LENS_ON_BY_DEFAULT_DURING_DEVELOPMENT =
  false`) so the Lens is earned/fitted as designed, owner
  included. Dev code stays in tree behind the flag. Owner
  story features (Gardener's Journal, Restart incl. its reset)
  are not dev UI and remain. Sync version constants caught up
  (were 0.19.24 against changelog 0.19.32; now previous
  0.19.32, dev 0.19.33) and `package.json` carries the version.

## vD:0.19.32 — 2026-12-31

- Card 03 hardening merged onto latest live (Stage 4 rerun):
  empty-id auth spoof fix (`server/src/auth.ts` — a redacted/
  unconfigured authorized id matches nobody), strict persisted-
  list parsing (`parseListStrict` — corrupt progress fails loudly
  naming the field, original preserved, never false-empty),
  progression merge guards (`server/src/progression.ts`), and
  sync stage/confirm evidence bound to the exact full 40-char
  pushed SHA (`server/src/syncEvidence.ts`; rejected reports
  leave the run and its token untouched). Pure-module suites
  under `server/src/*.test.ts` (`bun test server/src/`).
- Viewport zoom re-enabled: `user-scalable=no` removed.
- DEMO tab (left edge, under DEV/SYNC): pops out a subtab
  list; first demo is Prism — starts with just 1 visible
  upgrade (the Prism), collecting a shard unlocks one of the
  first ring of six (Bounce, then clockwise) and shows a
  black circle after it in its branch. Local demo state only;
  real upgrade state untouched.
- Card 20 verified on latest: Restart recedes at progress 0
  (44px target + dialog kept, full pill returns with progress),
  mute is a 56px pill, failed state load shows a visible
  Try-again retry instead of silent progress 0. Tiny-dot
  opening, data and reduced-motion preserved.

## vD:0.19.31 — 2026-12-31

- Camera flicker fixed (Dayne): on the approach → ILY
  transition frame, phase time was still measured from the
  approach start, so the tilt drew one frame already looking
  at the heart from above before the actual rotation. Phase
  time is now recomputed after every transition, so the
  camera move starts from the laid-down heart and rotates
  continuously overhead.
- ILY letters (Dayne): slightly smaller (0.62r → 0.5r,
  spacing 0.68r → 0.55r), centred exactly on the top-down
  heart centre, and transparent (alpha 0.62 → 0.38, softer
  glow) so the heart shows through them.
- “I really do” about 20% faster, words fading slowly
  (Dayne): slow 1.6s word fades now overlap on a 0.7s
  stagger, hold 1.4s, slow 2.0s fade-out — 6.4s total, was
  8.2s. The surgery fade is gradual and blurry at first
  (13px blur), shifting into focus as the second reverse
  swell crescendos, white lifting over it.
- Dark-room opening audio (Dayne), all synthesized on one
  shared context (`client/src/openingAudio.ts`): ambient
  progressive music (Am9–Fmaj7–Cmaj7–G) gaining layers with
  progress — sparse low notes in the prelude, pad, bass,
  plucked arpeggio, high melody, brightening as the heart
  forms. Separate effects for tapping the dot or near it
  (pitch shifted down and dulled with distance), a tinkle
  for the prism shard appearing and a fuller separate
  tinkle for getting the Prism/shards, the ball appearing,
  tapping the ball, holding it (wobbling hum), releasing it
  (throw-speed whoosh), going through a hoop, disappearing,
  a ripple being released, a ripple colliding with the
  target, the orb transforming into the heart, and the
  heart laying down and settling.
- Reverse-swell choreography (Dayne): reverse-cymbal noise
  swell begins as the camera moves over the heart, builds
  through the ILY hold, rapidly peaks during the
  kaleidoscope, then abruptly cuts to silence on the white
  (ambient music cuts with it). Quiet pink noise builds
  under “I really do”, blending with low-volume surgery
  opening audio (faint heartbeat/ECG); a second, subtler
  reverse swell peaks through the surgery fade, then cuts
  with the pink noise on entry to surgery, leaving only the
  full-volume surgery audio, louder by contrast. Surgery
  audio stays at 35% through the fade for that contrast.

## vD:0.19.30 — 2026-12-31

- Ripples faster again (Dayne): wavefront 10 → 100px/s,
  back to the pre-creep speed (260→160→100→10→100); a full
  ¼-phone-height path takes ~2.1s again (was ~21s), charged
  release 100→150px/s. Bounce/hole/crowd-colour behaviour
  unchanged.
- Prism shards rise from near the dot (Dayne): a due shard
  (first Shimmer gathered for the Prism, 5 held for a skill)
  no longer pops in at a fixed corner — each counted tap in
  any tapper layer rolls a 5% chance for it to appear with
  the rainbow shimmers coming from near the dot (top arc,
  just outside their ~30px spawn ring), growing to full
  crystal as it rides the stream up and drifting sideways
  with it, tappable for ~9s before it drifts out of reach;
  untapped, later taps roll again at 5%. Unlocking holds it
  in place; acquisition costs/mechanics unchanged.
- Rainbow particles are jointed lines (Dayne): each shimmer
  scrap carries a bent 4-point skeleton drawn over its
  facets as three rainbow segments with a pale node at each
  interior joint, tumbling in the same 3D rotation and scaled
  ×2.4 so it reads as an articulated line, not a dot. Prism
  shards stay crystals (no skeleton), distinct as before.
- Ball bounces in 3D (Dayne): real depth axis (z, back wall
  → front) with its own velocity, bouncing off the back and
  front of the room; idle hops, floor/wall bounces, hint
  hops and taps (poked away from the viewer) all kick it in
  depth, and throws fly in depth too (up = away, down =
  toward). Projection about the centre vanishing point:
  mid-depth identity (taps/hoops/grab unchanged there),
  nearer pushes down/out and grows (×1.22), farther pulls
  up/in and shrinks (×0.68), floor shadow tracks depth,
  apparent pace scales with depth, and hoop/dot scoring
  reads projected points so what passes through the ring on
  screen is what scores. Height perspective on top unchanged.

- Ball comes back every 20 taps (Dayne): after both hoops
  score, the ball disappears for 20 counted approach taps
  (was 20 seconds), then returns with the glow pop and the
  cycle repeats with hoops 20% smaller. Tap countdown in
  aria/data only, no on-screen text.
- Start stretched a bit longer (Dayne): red-dot prelude
  60 → 80 progress, approach total 340 → 360, ball returns/
  merges at 118–150, full growth ~116; narration thresholds
  warped to match (red-dot messages spaced ~22, later lines
  +20), triple-30 resets recomputed from the 360 base, and
  in-progress approaches shift +20 once so nobody replays
  the stretched start. Staging timing after the prelude
  unchanged.

## vD:0.19.29 — 2026-12-31

- Wonderland rebuilt abstract psychedelic (Dayne: too poor
  quality; astral is the bar): the flat checker floor,
  mushrooms and playing cards over rainforest canopy/mist/rain
  are gone. New renderer (`client/src/Wonderland.tsx`) in the
  astral's language — deep near-black ground, layered colour
  fields, warped tunnel rings expanding past the viewer,
  spiral dot arms, flowing contour ribbons, wireframe shards,
  radial streaks and dust, a destination core opening into a
  petal rose-window, and the Cheshire grin as gradient light
  with diffraction eyes, echo arcs and orbiting moonlets.
  Palette/geometry morph continuously by segment
  (violet/cyan falling → teal/gold orbiting → rose/gold/green
  blooming); tap rings are warped contour echoes and drops
  take palette hues. Mechanics untouched (90 progress, same
  target path/rings/awards/bonus/Prism/Shimmer/persistence).
  Canvas capped at 1.25x backing store (was up to 2x), cached
  viewport, frame-preserving resize, no shadowBlur, batched
  particles — richer and cheaper on moto-class phones.
- Prism shards (Dayne): the Prism/skill facet sparkle is no
  longer a ✦ glyph — it is a visually distinct, superior
  version of the rainbow shimmers. Same faceted geometry and
  tumble lighting, but a cut crystal: twelve ordered-spectrum
  faces (shimmers: 5–9 jittered, ≤300°) fanning from a raised
  symmetric apex to a tall spike/valley ring, rendered large
  and near-opaque with hard white creases, a white-hot core
  diamond, diffraction spikes, a longer specular flash and
  three satellite mini-shards orbiting it. Labels now say
  prism shard; acquisition mechanics unchanged.
- Astral button (Dayne): owner-only ✦ Astral pill immediately
  left of Restart, in every scene, jumps straight to the
  start of Astral (step 0) — Wonderland included. Preview
  only via the dev jump: saved astral progress, fork and
  checkpoint never persist over or regress; Restart → Return
  to checkpoint resumes the real journey. Stale preview jumps
  are cleared on Restart/checkpoint/skip/benchmark restore so
  a remounted Intro can't bounce back into a preview.

## vD:0.19.28 — 2026-12-31

- FPS benchmark (Dayne): owner Dev → FPS benchmark runs six
  scripted loads on the real scenes full-screen (drawer closes,
  no 70% scene scale) — idle pink room, dark-room tapping 6/s,
  saturated 18/s, astral 6/s, Wonderland 6/s, explosion shader
  looped — synthetic detail-1 clicks on the actual tap surfaces,
  0.4s settle + 1s warmup + 5s measure each (~38s). Raw rAF
  deltas per load: avg fps, median/p95/p99 frame ms, 1% low,
  worst frame, dropped frames vs estimated refresh, jank counts,
  render scale (canvas backing vs CSS, sampled through the run).
  Results table plus copyable/downloadable JSON with raw deltas.
  Sandboxed state: approach/astral/chain saves, Shimmer credit,
  checkpoint and dev-log writes suppressed during the run,
  ily-* localStorage snapshotted and restored, pre-run scene
  restored, Wonderland remounted from 0, vibration stubbed;
  tap combo is session-only and decays. HUD with cancel while
  running; partial results kept on cancel.

## vD:0.19.27 — 2026-12-30

- The tap wash, actually found (Dayne: translucent white,
  whole screen brighter every tap, sustained fast tapping):
  the SDK base layer paints every button `:active` with a
  16% currentColor gradient background-image (9% `:hover`)
  as press feedback. ILY's tap surfaces are full-screen
  buttons inheriting near-white text colour, so each tap
  washed the screen white; `bg-transparent` never touched
  it (background-color ≠ background-image), which is why
  the overlay/tap-highlight/canvas fixes changed nothing.
  Press/hover background-image now killed in theme.css
  base layer (designed gradient utilities still win).
  Probe proof: 8 rapid taps, mean frame luminance
  3.13 idle → 3.41–3.58 (dot/combo only, no +35 wash);
  hover frame identical to idle (3.04 = 3.04).

## vD:0.19.26 — 2026-12-30

- Whole-screen tap flash, root-caused past the removed
  overlay (Dayne): platform tap-highlight/callout/selection
  killed globally in CSS (not just the full-screen tap
  surfaces); the full-screen tap buttons' inset focus ring
  no longer paints on touch devices (hover/keyboard only);
  canvas backing-store resizes preserve the current frame
  and same-size resizes are skipped, so a resize can never
  present a blank black frame; adaptive render resolution
  only steps down within a mount (no up/down oscillation
  under tap load); the scene-scale transform no longer
  transitions, so phone-chrome viewport changes land
  instantly instead of animating the whole scene.
- Orbit dots accumulate (Dayne): one more floating dot
  joins the circle around the ball per successful tap, left
  at the step position the moving dot vacated and gently
  bobbing — ten taps ring the ball with ten dots as the
  hoops rotate in; dots clear each fresh cycle.

## vD:0.19.25 — 2026-12-30

- Skills (Dayne): each branch's first talent (centre ring)
  is a skill, acquired the same way as the Prism — tapping
  its rainbow facet sparkle. Acquiring the Prism sockets
  Bounce I (top centre) to use straight away; then one
  facet sparkle per skill clockwise (Bar, Frozen, Charge,
  Shimmer, Ripple), appearing at 5 Shimmer held and
  spending 5 on tap. Tier II/III still bought from the
  tree; tier-I menu buys refused server-side. Max-all cost
  365 → 360.
- Opening chrome: Restart recedes at progress 0 (quiet, no
  pill/glow, same 44px target and dialog; full emphasis
  from first progress or with a checkpoint); mute grows to
  a 56px pill; a failed state load now shows a visible
  retry instead of silently opening at progress 0, and
  loading shows only the tiny dot.

## vD:0.19.24 — 2026-12-30

- Approach instructions removed (Dayne): no "tap", tap-the-ball,
  throw-through-the-hoops, countdown or direct-hit text. A
  little glowing dot orbits the ball instead, stepping 10% of
  a circle (36°) per counted ball tap with a brightening arc;
  ten taps complete the orbit and rotate the hoops in. The
  tap-count pips are gone.
- Hoops at the very top (Dayne): the pair settle with their
  top edge just inside the screen, still ~47% width each,
  ±18°, 20% smaller per repeat cycle. A thrown ball now
  slows as it rises as well as shrinking — apparent time
  scales with the perspective depth factor (×0.55 at the
  ceiling, ×1.14 at the floor), throw reach unchanged.
- The streak only shows through the Lens (Dayne): dark-room
  milestone pill, astral milestone hint and chain-tapper
  status are Lens-gated. During development the Lens is on
  by default for the owner (`LENS_ON_BY_DEFAULT_DURING_DEVELOPMENT`
  in `server/src/upgrades.ts` (shared client/server), unpersisted and uncharged,
  labelled "dev-default"; non-owners unlock Prism and fit the
  Lens normally — set it false for release).

## vD:0.19.23 — 2026-12-30

- Ball hoops reworked (Dayne): the ball is a bonus extra
  interspersed with tapping the dot, not the primary way of
  earning Shimmer. Once the ball unlocks (pops out at
  progress 14), tapping it 10 times (pips count up over it)
  rotates two big hoops in from off screen — nearly 50% of
  the screen width each (47%), tilted ±18° in front of the
  room. The ball can then be caught and thrown through each
  hoop; a scored hoop glows, expands and disappears and
  can't score again. Through both, the ball itself glows and
  disappears for 20s (countdown in the hint, rings re-centre
  on the dot so tapping earns as normal), then returns and
  the cycle repeats with the hoops 20% smaller each time.
- Ball economy demoted: hoop throws pay a small flat +0.25
  progress each and a direct hit on the other dot +0.12 —
  no combo unit, no streak, no bonus multiplier, no Shimmer
  credit (was 2.70/1.80 base through the tap pipeline).
  Tapping the dot stays how progress and Shimmer are earned.
  Reduced-motion/keyboard equivalent: tap a hoop (or press
  the key) to put the ball through it.

- Prism is just **Prism** now, and its centre holds the **Lens**
  (5 Shimmer): before it, only each branch's next talent is visible
  (the rest are faint placeholders); fitting the Lens turns Prism
  into a lens — aperture lens icon, gold double border, "upgraded"
  symbol on pill, panel and centre — revealing the whole talent
  tree including yet-to-be-unlocked talents, plus the value every
  tap earns (award/base/bonus%/Shimmer credit/streak/milestone,
  live on the pill and in the panel, fed by every tapper layer).
  Total to max everything 365.
- **Wonderland** added between the Terrarium Rainforest and
  Caldera Minima: an extra psychedelic tapper, 90 progress (down
  the rabbit hole 0–30, the mad tea party 30–60, the queen's
  garden 60–90) — hue-cycling spiral and wash, warped checker
  floor, mushrooms, drifting playing cards, and a Cheshire grin
  for a target. Same rings/bonus/Prism/Shimmer; progress persists
  (`house_journey.wonderland_hundredths`, migration 0018), reload
  resumes, anyone already into Caldera is grandfathered past it.

## vD:0.19.22 — 2026-12-30

- Initial dot smaller and slower (Dayne): starts at 0.9px
  radius (was 1.75), takes longer to get bigger, and only
  pops out as the ball at progress 14 (was 6, still ~4px
  radius there), reaching full size/pink at ~96 (was ~87).
  Roaming window is now 14–98 in both pacing models.
- Ball perspective: largest near the floor (×1.14), true
  size at the centre line, shrinking as it is thrown up and
  away (×0.62 high, ×0.55 at the ceiling) — hops shrink as
  they rise, high throws visibly recede. Tap/grab/reaction
  radii follow the perspective size.
- Little hoops (Dayne): three glowing rings float above the
  midline, bobbing, drawn in perspective (back arc behind
  the ball, front arc over it, so it threads the ring).
  One hoop is lit and is the throw target that matters —
  through the lit hoop pays 2.70 base (half again a
  bullseye), an unlit hoop 1.80, a direct hit on the other
  dot still 1.80. Hoops more than the dot. One score per
  throw, rim clips deflect, the lit hoop moves on after a
  score, bright aim line to the lit hoop while held.
- Prism hidden at first (Dayne): no pill or panel until the
  first Shimmer gathers, then one extra-bright rainbow
  sparkle glows and hue-cycles among the shimmers, standing
  out from all the others; tapping it unlocks the Prism
  (persisted `prism_unlocked`, migration 0017; buying is
  gated server-side until then; rows that already socketed
  a tier or earned ≥5 stay unlocked).
- Prism talent tree (Dayne): minimal, icons only — six
  branches branching from a central prism, three nodes
  each, alternate outer nodes joined into two triangles so
  the tree is shaped like a prism. Owned nodes fill
  rainbow, the next node pulses with its cost, tap a node
  for its detail and buy button. Dev controls gain
  "Reset + hide Prism".

## vD:0.19.21 — 2026-12-30

- Bonus ceilings raised (Dayne: "increase to +200/100 and
  +300/200"): each bonus system now saturates exponentially
  toward a soft ceiling — percent =
  round(ceiling × (1 − e^(−raw/tau))) — instead of growing
  uncapped. Zero upgrades: bounce 100 (tau 35 consecutive
  hits: +3% first hit, +25% at 10, +44% at 20, +76% at 50)
  + bar 34 (tau 90) + frozen 33 (tau 6 satellites) + charge
  33 (tau 150) = **+200% roaming / +100% late**. Max Prism
  doubles the bar/frozen/charge ceilings (68/66/66, tier II
  partway) and shrinks every tau (bounce 18, bar 45, frozen
  3, charge 75) = **+300% roaming / +200% late**. Astral
  signs and lava-lamp heat still stack +10% each on top.
  - Base rebalanced to 0.60× the old flat awards:
    1.80/0.66/0.30/0.12, keyboard 0.60. Sustained first-ring
    averages (continuous streak, no bounce): 0.69/tap over
    10 taps, 1.07 over 100, 1.43 over 200, 2.00 over 400 —
    bonus +10/+71/+89/+99% approaching the late ceiling.
    Reference run ~186 taps vs 241 old flat (~129 max
    Prism, mean bonus +64% zero / +152% maxed); early and
    streak-breaking taps run slower on the cut base.
  - Shimmer recalibrated to 1.50 bonus-progress per Shimmer
    (bullseye drop 0.15 = 0.10 Shimmer) so the economy holds
    despite larger bonus percents: first tier ~tap 33, ~67
    Shimmer per fresh run, ~5.4 runs to max all 360. Costs
    unchanged; milestone multiplier still does not mint.
  - Prism branch text/effects rewritten to ceilings/taus;
    Dev checks assert both ceilings exactly at saturation
    (+200/+100, +300/+200) and maxed streak-200 +298%.
- Catch and throw the ball (Dayne): tap-and-hold (160ms) or
  drag (14px) on the roaming ball grabs it — aim line to the
  other dot while held — and releasing flings it with the
  finger's velocity (clamped 2600px/s). Thrown flight
  crosses the midline; hitting the other dot counts as a
  tap on it (bullseye base + bounce hit, "direct hit ♥"),
  a slow release just drops it, a missed throw lands back
  into roaming. Quick taps unchanged; throw releases never
  also score as taps; disabled under reduced motion
  (keyboard/tap path unchanged).

## vD:0.19.20 — 2026-12-30

- Soft-cap scaling (Dayne: "Build soft-cap scaling"): the
  four bonus systems no longer hard-cap, so a sustained
  streak keeps paying more instead of plateauing at
  +36%/+28%. Same mechanics, Prism upgrades and Shimmer
  earning in every tapper layer — dark room, astral plane,
  rainforest, Caldera Minima, Tiny Temple (signs/lamp heat
  still stack where they apply).
  - Bounce: +8% on a target hit, +1% per 10 consecutive
    hits, uncapped (miss resets the count; keyboard counts
    as a hit).
  - Border bar: +1% per 16 units to +10% at a full 160,
    then +1% per 20 streak taps past 160, uncapped.
  - Frozen: +2% per scoring satellite (one per 20 streak
    taps), uncapped — only the drawn satellites cap at 5
    (6 with Frozen II, now explicitly visual-only).
  - Charge: +1% per 2 above 1 to the +8% soft knee at
    charge 17 (+9% by 19), then diminishing sqrt returns
    past ~20 (charge 60/300/1200 → +12/+19/+32%).
  - Streak milestones: whole award ×1.25 at 50 streak
    taps, ×1.5 at 100, ×2 at 200; broken streak drops to
    ×1. Milestone pill/hint/status shows in each layer.
  - Base rebalanced ~15% down: 2.43/0.89/0.41/0.16 →
    2.07/0.76/0.35/0.14, keyboard 0.81 → 0.69 (0.6885×
    the old flat awards). Sustained first-ring averages
    (continuous streak, no bounce hits): 0.81/tap over 10
    taps, 1.05 over 100, 1.36 over 200, 2.00 over 400 —
    still rising where hard caps flattened at 1.14.
    Continuous reference run 195 taps vs 241 old flat;
    streaks breaking before 50 run slower than the
    hard-cap era on the cut base. Shimmer minting excludes
    the milestone multiplier (bonus progress only), so the
    Prism economy holds: first tier ~tap 31, ~66 Shimmer
    per fresh run, ~5.4 runs to max all 360.
  - Prism branch text/effects updated to rates/knees/
    visual caps (no maximum bonus); all-upgrades streak-
    200 probe +125% before the ×2 milestone.
- No screen flash on tap (Dayne): the 100/50/25/12.5/0%
  tap-flash decay and its render are removed;
  flashProbability stays exported returning 0 so Dev
  checks assert it stays off.
- Ball bounce scales with tap closeness (Dayne): no
  reaction at 3× ball radius, normal at 2×, double
  tapping the actual ball, triple in the centre 10%,
  linear between anchors (bouncyDotTapReaction); impulse
  scales with the reaction, reaction 0 touches nothing
  (no flee, no hint hop — idle hops still hint), keyboard
  taps get the normal reaction.

## vD:0.19.19 — 2026-12-30

- Lil' Lava Lamp 🪔 (Dayne: "Lil' Lava Lamp lol") is Caldera
  Minima's stage item, found glowing in the ash on first
  entering the microscopic volcano world (journalled once,
  narration cue `lava-lamp-found`: "a lil' lava lamp. of
  course."). Light source: warm glow spills into the Caldera
  and Tiny Temple scenes from the lamp's corner, swelling
  with heat; the ember mote/lantern moth glow grows too.
  - Heat 0–100: Caldera taps stoke it (+1.5 heat per
    progress earned, ≈+2/reference tap, full in ~50 taps);
    cools 1.2°/s while in volcano/temple scenes. Bonus
    +1% award per 10° to +10%, stacking with the four
    systems + upgrades, carried hot into the Tiny Temple.
  - Blobs are the readout: 3 big blobs at rest, +1 per 12°
    to 11 at full heat, rising faster/higher/bigger as it
    heats; tiny beads along the base count socketed
    Shimmer Prism tiers (0–18). Corner lamp pill (above
    Restart) + tap sheet explaining heat/blobs/beads.
  - Persists on `house_journey` (`lava_lamp_found`,
    `lava_heat_hundredths`, migration 0016) via
    `saveChainStage`; reset deletes the row so the lamp is
    re-found fresh, upgrades untouched. Players already
    past Caldera are granted it on load.

## vD:0.19.18 — 2026-12-30

- Shimmer upgrade prototype (Dayne: "Build upgrade
  prototype"): bonus progress mints Shimmer, spent on six
  branches × three tiers. Earn rate reconciled: the agreed
  "1 per 10 bonus-progress" cannot reach a 5-Shimmer first
  tier in ~30 taps (reference bonus-progress is ~4.78 by
  tap 30, so 1-per-10 first unlocks ~tap 195 and earns
  ~6.5 per whole run), so implemented 1.00 bonus-progress
  = 1 Shimmer, bullseye +0.10 drop, fractional credit
  carried in hundredths. First tier ~tap 31 reference,
  ~65 Shimmer per fresh 340 run, 360 total to max all
  (~5.5 runs). Costs 5/15/40 per branch. Tiers persist
  across every reset (`upgrade_state` outside reset scope)
  and are never required: zero-upgrade max bonus stays
  +36% roaming / +28% after, all-upgrades +58% / +44%.
  - Bounce: hit radius 2.4×→3.0×; bounce +8%→+11%;
    +14% and rainbow trail.
  - Bar: combo grace ×1.5; decay ×0.65; bar +1%/12 units,
    max +13% (was /16, +10%).
  - Frozen: satellite every 15 streak taps (was 20);
    cap 5→6; +3% each, max +18% (was +2%).
  - Charge: +1 charge weight per merged tap; cap
    +8%→+11%; +1% per charge above 1, cap +13%.
  - Shimmer: tap leaves ×1.5; ×1.5 brighter, ×1.15
    larger; earnings ×1.25, leaves collect on corner UI.
  - Ripple: hold window +150ms (350→500 empty,
    1600→1750 full); reach ×1.25; ring gaps 2.5%→3.5%.
  - Named/UI as the Shimmer Prism, first zone upgrade
    object: sockets the branches, splits the dot's light
    into rainbow (spectrum bar fills per socketed tier).
    One new thing per stage: Nothing · Astral Map ·
    Teleporter · Terrarium · Log · Nothing · Photo Album.
  - Corner prism pill + sheet UI in every scene; purchases
    server-validated (`buyUpgrade`), credit flushed via
    `earnShimmer`, owner Dev grant/refund.
- Narration in every stage (Dayne): sparse story cues now
  cover opening, revelation, surgery, astral, nested world
  (beats, Kafka rooms, lab, terrarium, rainforest), organ
  zones/house visits, reef/memories/coupons, finale/endless
  — one registry (`server/src/story.ts`), overrides via
  `story:<cue-id>` in dev_content, managed in Dev →
  Content → Story (edit/disable/restore/JSON download),
  exported by the `exportStory` action for the Atlas Story
  tab (Atlas tab itself tasked separately).
- Astral plane merged with the dark-room tapper (Dayne):
  same rings/base awards/bonus/upgrades/Shimmer in space,
  centred on an orbiting special star (drift / sign /
  destination / fork / rose-bloom / pearl / orbit / house
  star, hit within 14px × Bounce radius multiplier)
  instead of the red/pink orb. Journey is now 160
  fractional progress (not 160 counted taps); fork gate
  clamps at 84.99, house at 159.99, revisit 50 progress.
  Existing constellation system retained and interspersed
  as stacking star signs: ♈♉♊♋♌♍♎♏♐♑ light at progress
  18/24/30/36/42/48/54/84/135/159, +1% each to +10%
  (max astral bonus +68% with all upgrades), glyphs orbit
  the special star. Decoys break the streak, no award.
- Chain after the terrarium (Dayne): rainforest →
  Caldera Minima (microscopic volcano world, 90 progress,
  ember mote) → The Tiny Temple (90, lantern moth) →
  wormhole back into space (stars), each tapper stage
  same mechanics/upgrades/Shimmer, persisted monotonic.
- Rainforest tapper after the Kafka house (Dayne): 120
  progress (canopy 0–30, understory 30–70, river 70–100,
  clearing 100–120), firefly target hopping away on hits,
  rain ripples/frozen rings/leaf shimmers, same
  bonus/upgrades/Shimmer. Persists server
  (`house_journey.rainforest_hundredths`, monotonic) +
  local; reload resumes mid-rainforest; owner reset
  clears it, upgrades kept.

## vD:0.19.17 — 2026-12-30

- All 4 affect progress (Dayne): bounce feedback, border
  bar, frozen ripples and ripple charge now multiply every
  approach tap's award, rebalanced so average pacing is
  preserved.
  - Formula: `award = base × (1 + bonus%/100)`, rounded to
    exact hundredths, where bonus% = bounce + bar + frozen
    + charge, each read after the tap lands (bar includes
    its own press; charge/frozen include it merged).
    - Bounce: +8% when the tap hits the roaming orb (within
      2.4× its radius; keyboard taps count), 0 on a miss or
      after the roaming phase.
    - Border bar: +1% per full 16 combo units, max +10% at
      a full 160 bar.
    - Frozen satellites: +2% each, max +10% at 5.
    - Charge: `min(8, floor((charge − 1)/2))%`, max +8% at
      charge 17+.
    - Max bonus +36% while roaming, +28% after; outside the
      outer ring base is 0 and stays 0.
  - Rebalance: base awards are the old flat awards scaled
    by 0.81 to hundredths — bullseye 3→2.43, first ring
    1.1→0.89, mid 0.5→0.41, outer 0.2→0.16, keyboard
    1→0.81. Charge weight is by base award (≥0.89 → 3,
    ≥0.41 → 2, else 1), so weights are unchanged per ring.
  - Pacing: reference run (continuous tapping, focus-model
    mean aim, weight-3 charge, 85% roaming bounce hits)
    takes 241 taps for a fresh 340 approach vs 241.1 under
    the old flat awards; per focus level 296/278/251/179
    vs 298.3/279.3/251.1/176.2 old. Mean bonus +23.7%,
    +24% by tap 100, +28% steady at a full bar. Early taps
    pay less (first-ring tap 1: 0.89×1.01=0.90 vs old 1.1),
    built-up taps pay more (full bar: 0.89×1.28=1.14,
    bullseye 2.43×1.36=3.30 roaming-max). Slow,
    streak-breaking play earns little bonus and runs slower
    than before; sustained play builds up.
  - Scoring streak (charge/frozen) is tracked on every tap
    independent of the visual ripple, so reduced motion
    earns identical bonuses; the visual ripple mirrors it.
  - Progress storage moves tenths → hundredths (migration
    0011 multiplies stored tenths by 10; 160.0 stays
    160.00). Dev readout/table show base vs final award
    with the four-way bonus breakdown; Dev checks assert
    each factor's steps/caps, max awards, outside-stays-0
    and the reference-run pacing.
  - Sync version constants caught up (were 0.19.15 against
    changelog 0.19.16; now previous 0.19.16, dev 0.19.17).

## vD:0.19.16 — 2026-12-30

- First dot starts smaller and red, pinks slowly, grows half
  as much before jumping and half as fast again once jumping
  (Dayne).
  - Start radius halved (3.5→1.75px) and colour starts red
    (`rgb(220,38,38)`), interpolating to pink
    (`rgb(255,93,162)`) in step with growth; a good tap only
    lightens the current colour, never jumps it ahead.
  - Growth pacing: by jump-off (progress 6) it has grown only
    half as much as the old curve had (~13% of full growth,
    ~4.2px radius on a 390px phone, still red); once jumping
    it grows half as fast again (half the pre-jump rate), so
    full orb size (~20px radius) and full pink arrive around
    progress 87, late in the 6–98 roam — was full by 18. At
    progress 50 it is ~60% grown, ~13px radius, mid-pink.
  - Click multiplier unchanged, and it is the same system as
    the old target: the invisible award rings simply re-centre
    on the bouncing orb while it roams (progress 6–98);
    before/after they centre on the staged dot/orb/heart as
    before. Awards by tap distance from the centre: within
    0.75% of width (~2.9px on 390px) +3, within 13% (~51px)
    +1.1, within 25.25% (~98px) +0.5, within 37.5% (~146px)
    +0.2, outside +0; keyboard/assistive taps +1. The
    bounce-away/rainbow feedback is separate: it needs a tap
    within 2.4× the orb's current radius (~10px at jump-off,
    ~49px at full size), so a tap can earn +1.1 yet still
    count as a miss for the bounce and trigger the hint hop.
    The border combo bar still gains exactly one unit per
    physical tap whatever the award.
  - Dev checks assert start radius/colour, half growth at
    jump-off, half-rate jumping growth, full-growth timing,
    and red→pink endpoints/midpoint.

## vD:0.19.15 — 2026-12-30

- Shimmer 4× as fast; bouncing orb smaller, minimalist, faster,
  erratic (Dayne).
  - Shimmers move four times as fast: every translational speed
    quadrupled (`SHIMMER_SPEED_MULTIPLIER`) — outward ejection,
    upward bias, terminal rise (centre 54→216px/s, passive
    38→152px/s), align rate, spread drift (clamp 48→192px/s),
    flow current/updraft and its clock, stream timing
    (~0.2s→~0.05s), travel-life bounds and the fade envelope —
    so the same trajectories and full-width spread landing at
    the very top play out in a quarter of the time (life
    ~2–4s). Counts, sizes, opacity and tumble unchanged. The
    combo-bar release-shimmer drop also moves 4× as fast:
    two passes per hold → eight, the last still arriving
    exactly at release (hold/merge window unchanged, reduced
    motion still one pass).
  - Bouncing orb: a third smaller (~20px radius on a 390px
    phone, was ~30px) and minimalist — one flat disc, no
    gradient, gloss, glow halo, chevrons or heart pop; thin
    landing shadow, hint ring only while hinting, rainbow
    ripple kept. Faster and erratic: gravity 1500→2150, idle
    hops every 0.45–1.05s with varied heights/directions
    (deterministic hop hash, reproducible in Dev checks),
    livelier wall/floor bounces, tap flee 330→520px/s. Tap
    hit radius unchanged in proportion (2.4× radius).
  - Dev checks assert the 4× speeds, quarter-length travel
    life, spread landing at the new pace, smaller orb radius,
    and erratic idle jumping (hop count/variety, max speed,
    ground covered over 600 steps, bounds held).

## vD:0.19.14 — 2026-12-30

- Rings collect per streak; shimmer drop twice as fast, brighter,
  iridescent, cheaper to render (Dayne).
  - Why it started on multiple rings: a fresh ripple inherited
    the border bar's total combo, so at an already-high bar its
    first tap spawned with up to 5 frozen satellites at once
    instead of collecting them. Now satellites collect one per
    20 taps merged into that ripple's own streak (20/40/60/80/
    100 → 1–5); a fresh ripple always starts with none, however
    high the bar is. The bar's height still sets the hold
    window. Astral orbital rings mirror this: one per 20
    consecutive correct taps, a wrong star breaks the streak,
    fresh streak starts on one ring.
  - Shimmer drop twice as fast: the release shimmer falls from
    the bar's highest filled point to the bottom centre at
    double the hold-window rate — two top-to-bottom passes per
    hold, the second arriving exactly at release (hold/merge
    window unchanged; reduced motion keeps one pass). Glow
    brighter (wake/head alphas and widths up) with an
    iridescent rainbow sheen line running through the drop,
    hue cycling over each pass and sweeping head-to-tail.
  - Double-fps rendering for the bar canvas: backing store
    capped at 1.25× instead of 2× (under 40% of the pixels),
    static track+fill cached in an offscreen base redrawn only
    when the fill changes, static frames not presented at all,
    branch geometry cached, dataset/aria writes throttled.
    Per-frame work is one drawImage plus pulse/shimmer strokes.
  - Dev checks assert per-streak collection (full bar + fresh
    streak = no extra rings), the two-pass drop timing and the
    sheen hue cycle.
  - Longer bouncy red-dot sequence (Dayne): +60 progress prelude
    (280 → 340 total; staging after it unchanged, just later;
    in-progress approaches and stored base migrate +60). The
    first dot swells orb-sized, drops into the bottom half and
    bounces around there — tapping it pulses a rainbow ripple
    out and it bounces away from the tap with squash, glow and
    a heart pop (right-thing feedback); idle/missed taps make
    it hop with a landing-shadow hint ring and chevrons,
    bouncing to show where to tap. Tapping it still advances
    toward a second red dot that appears as a single pixel at
    the centre where the first dot was and grows through the
    old staging; at progress 98–130 the bouncy dot returns and
    merges into it. Scoring rings/shimmers/ripples centre on
    the roaming dot. The extra taps space the messages: the 6
    red-dot lines now land every 18 progress (1–91), orb/podium
    lines +60; reset sets warped the same way, triple-30 base
    340 (resets 238…23, cumulative ≈6.07 progress/message).
    Reduced motion parks the dot at bottom centre.

## vD:0.19.13 — 2026-12-30

- Shimmer flow + higher fps (Dayne).
  - Flow: shimmers ride one shared current
    (`shimmerFlowInto`) instead of each fluttering on its own
    clock — coherent sway (≤18px) and bob (≤7px) as functions
    of position and time, an oscillating sideways current
    (≤4px/s) added to the spread drift, and a gentle 3.5px/s
    updraft (life re-sized against rise + updraft), so
    neighbours stream together and the field bends as a
    whole like leaves on slow water. Tumble speed eases with
    the current's gust. Tap bursts stream out over ~0.2s
    (`shimmerStreamDelaySec`, held at negative age) as a
    ribbon instead of appearing as one clump. Counts, sizes
    and opacity unchanged; full-width spread landing
    preserved within the bounded sway (Dev sim includes the
    current).
  - Higher fps: allocation-free shimmer rendering (one
    rotation matrix per shimmer instead of per-point trig,
    scratch buffers, insertion sort, crease strokes only on
    large scraps — bench: shimmer math 5.34→1.18ms/frame at
    600 shimmers, identical output); ripples sampled into a
    reusable buffer with ray stride 1/2/3 by crowd and glow
    as a Path2D under-stroke instead of `shadowBlur` (also
    removed from the combo bar's per-frame strokes); opaque
    main canvas, cached viewport size (no per-frame layout
    reads), and adaptive render resolution that steps down
    only while vsync is missed and back up after sustained
    headroom (`data-render-scale` on the canvas); explosion
    shader uncapped from ~30fps to display rate under its
    adaptive resolution.
  - Dev checks assert flow bounds/coherence/updraft/stream
    delays and exact equivalence of the matrix, lighting and
    buffer-sampling fast paths.

## vD:0.19.12 — 2026-12-30

- Ripples unlinked from the combo bar; bar-height hold timed
  by a travelling shimmer; frozen satellite ripples; astral
  space FX (Dayne).
  - Not visually linked: the tether streak and combo-bar
    colour from 0.19.11 are gone — the ripple keeps its own
    colour and nothing connects it to the border. Instead
    the time before release is a subtle shimmer on the bar
    itself, travelling from the bar's highest filled point
    (the fill frontier — top centre at a full bar) down both
    branches to the bottom centre, arriving exactly when the
    ripple releases; every merged tap restarts it from the
    new frontier. A higher bar means a longer shimmer
    journey and a longer hold window
    (`rippleHoldWindowMs`: 350ms empty → ~550ms bottom filled
    → 1400ms sides filled → 1600ms full), so a higher bar
    lets the ripple build more before it must release.
  - Speed effect lowered substantially: charge now raises
    release speed ×1→×1.5 at most (10→15px/s, was ×6/60px/s);
    thickness/colour/brightness scaling unchanged.
  - Frozen satellites: at 20 combo the ripple spawns a
    second ripple frozen around itself, collecting another
    every further 20 combo up to 5 (at 100 combo). They sit
    at fixed 10px path offsets around the main ripple while
    it builds and travel locked at those offsets on release,
    fainter/thinner further out, bouncing off the invisible
    rings along the same traced paths and counting toward
    the crowd colour. Telemetry reports frozen count + hold
    window.
  - Astral plane space FX (`astralFx.ts`): tapping the
    pulsing star bursts stardust (grains + four-point
    diffraction sparkles swirling into brief orbit;
    rose pinks/gold, pearl blue-white/violet, neutral
    pink/violet/cyan; count scales with tap rate, combo and
    milestones) and launches orbital rings with moonlets
    riding them — extra rings collect every 20 combo up to
    5 extra, mirroring the frozen satellites. A wrong star
    flares dull red with embers. Ambient: drifting
    branch-tinted nebula wisps (violet/cyan/gold variety),
    80 cosmic dust motes with parallax, periodic comets
    with tapered tails, twin pulsar beams sweeping from the
    destination star (fading as the planet resolves), a
    light pulse travelling the connected trail, and
    diffraction spikes + orbiting moonlets on the target
    star. Reduced motion: quarter burst, single ring, no
    comets, static spikes/beams.
  - Dev checks assert hold-window growth, frozen thresholds
    (20/40/60/80/100 → 1–5), ×1.5 speed cap, and the astral
    FX models (burst scaling, ring stagger/expand/fade,
    comet/dust/pulsar determinism).

## vD:0.19.11 — 2026-12-30

- Streak-merged ripples linked to the border tap-combo bar
  (Dayne). Taps landing within 350ms of the previous tap
  (`RIPPLE_MERGE_WINDOW_MS`) combine into the same ripple
  instead of spawning a new one: it stays at minimum radius
  while the streak is alive and charges by each tap's ripple
  weight (1–3 by award — the old 1–3 staggered echoes folded
  into one ripple, so one ripple per tap/streak). Charge
  (`rippleStreakStyle`, full at 12) raises thickness
  (×1→×4), colour (saturation floor 0→95%), brightness
  (alpha ×1→×2.4, lightness +0→+16, glow) and release speed
  (10→60px/s); when the streak breaks (gap >350ms) the
  ripple releases from minimum radius at its charged speed.
  A lone tap is unchanged apart from the 350ms hold before
  expanding (~3.5px of travel at 10px/s). Visual link to the
  border bar: a merged ripple (2+ taps combined) wears the bar's
  exact current colour (read from the combo snapshot after
  the tap's press, so it journeys orange→…→hottest pink
  with the bar) and trails a faint tether streak from its
  origin to the nearest border point at the combo line's
  inset, flowing toward the border, brightening on each
  merged tap and fading ~0.45s after release. Dev checks
  assert the merge window boundary and charge scaling;
  telemetry reports ripple weight/charge/MERGED.

## vD:0.19.10 — 2026-12-29

- Half the target rings, smaller ring gaps, and a DEV/SYNC
  sidebar rail (Dayne). Rings: bullseye plus three rings
  spaced evenly between it and the current largest ring
  (radii step 12.25% of width; diameters 1.5/26/50.5/75%,
  every second ring of the seven-ring scheme) with awards
  +3/+1.1/+0.5/+0.2, keeping the focus-model mean at
  1.41 progress/tap (seven rings 1.39, clustered 1.46).
  Ring gaps: a 2.5% gap every 7.5% of circumference with
  5% solid between gaps (was 50/50 every 10%), tiled as 13
  gaps so the pattern closes exactly around the ring
  (7.69% spacing, ~5.19% solid, 32.5% open — 7.5% spacing
  alone would leave a merged double gap at the seam),
  adjacent rings offset by half a cycle so gaps never line
  up radially; the ◎ rings display draws the same pattern. Sidebar: an
  always-visible FPS readout attached to the DEV/SYNC tab
  rail (measured whenever owner chrome is up, not only with
  Dev open), the target-rings toggle moved there from the
  top-right pill, and an instant full-reset button — one
  tap clears everything and restarts from the red dot with
  no sheet or confirm (owner only; the Restart pill with
  replay/checkpoint stays for Riss). Dev checks assert the
  halved rings, boundaries, same-average focus mean,
  32.5% open, adjacent-ring offset and centre-ripple
  containment.

## vD:0.19.9 — 2026-12-29

- Dark room shimmers smaller, fainter, fewer, spreading to
  the full width at the very top; room rotation removed;
  target rings evenly spaced with rebalanced awards and
  50/50 solid/gaps (Dayne). Shimmers: passive rate roughly halved
  (0.04→1.14/beat becomes 0.02→0.47/beat) and per-tap
  ejection roughly halved (centre 26 @3tps → 13, 38 @5tps →
  19, outside 3 → 1, cap 44 → 22); size roughly halved
  (passive 1.6–4.0 → 0.85–2.1, tap 2.0–4.9 → 1.05–2.6, rare
  large scrap 8%×1.9 → 5%×1.55) and alpha roughly halved
  (passive 0.75 → 0.38, tap 1.3 → 0.62, specular star and
  face lightness dimmed); particle cap 520 → 300. Each
  shimmer now drifts sideways to a target x mapped from its
  spawn-arc position across the full width
  (`shimmerSpreadTargetX`/`shimmerSpreadDriftPxPerSec`:
  horizontal velocity trends to the drift that lands it
  there), so they spread out as they climb until they
  basically cover the full width by the very top. Life now
  includes the align lag of near-horizontal edge spawns
  (`shimmerTravelLifeSec` spawn-up/align terms) and the
  envelope holds full strength until y=10, so shimmers reach
  the very top still visible and fade crossing the edge
  instead of dissolving below it. Room: the skew/lowered
  orthogonality from the extreme-perspective change is gone
  — a standard cube-shaped room in the distance (true
  rectangle back wall at 24%W/23.5%H half-extents, symmetric
  near opening, rectangular depth frames) — and the
  walking-gait camera roll/rotation is removed entirely
  (bob/sway translation only; scoring centre is the drawn
  centre). Dev checks assert the halved counts/sizes/alphas,
  simulate spread-to-full-width finishing at the top, and
  assert the orthogonal room and roll-free gait. Target
  rings: seven roughly evenly spaced centred circles (radii
  step evenly by 6.125% of width; diameters
  1.5/13.75/26/38.25/50.5/62.75/75%, was clustered
  1.5/3/7.5/15/75 with a huge outer gap) with awards
  rebalanced for roughly the same average per tap — bullseye
  keeps +3, first ring around it +1.1 (was +2 for the old
  3% circle; far easier at 13.75%), then slightly less
  further out (+0.7/+0.5/+0.3/+0.2/+0.1) so reaching the
  first ring beats several outer taps. Focus model now
  computed from Gaussian aim sigmas (3.6/2.1/1.4/0.7% width,
  the sigmas that reproduced the old modelled values):
  mean Low–Near-perfect 1.46 → 1.39 progress/tap (−5%),
  low focus up (0.77 → 1.08), near-perfect down
  (2.34 → 1.93), literally perfect still +3. Each ring is
  50% solid / 50% gaps alternating every 10% of
  circumference (36° segments, five solid/five open,
  adjacent rings offset by one segment so gaps never line
  up radially; was holes every 5%, 40% open) for ripple
  bounce, and the owner ◎ Target rings display draws the
  same 10%-solid/10%-gap pattern. Dev checks assert even
  spacing, boundaries, same-average focus mean, exactly
  50% open, adjacent-ring alternation and centre-ripple
  containment. Sync drawer
  dev version caught up to the changelog (0.19.6 → 0.19.9,
  previous 0.19.8).

## vD:0.19.8 — 2026-12-29

- Dark room shimmers are now crumpled faceted leaves /
  scrunched paper (Dayne), and ripples are 10× slower.
  Shimmers: each is a variable scrap of 5–9 triangular
  faces at many angles (`makeShimmerShape`: elongation
  1–2.5× round-ball→long-leaf, crumple depth, leaf
  pointedness, 140–300° of rainbow hue spread across its
  faces), tumbling in 3D on independent per-axis angular
  velocities (sustain tiers speed the tumble). Faces are
  lit by their rotated normals (`shimmerFacetLight`):
  diffuse shading plus a specular spike, so faces sparkle
  as they catch the light, flash a brief star, and darken
  as they turn away; back sides show in a shifted hue like
  a leaf underside. They flutter sideways as they climb
  and their life is sized from spawn height / rise speed
  (`shimmerTravelLifeSec`, ~8–13s at phone heights, was
  1.4–3s) so they travel all the way up to the top of the
  screen and fade at the top edge. Particle cap 380 → 520
  for the longer lives; per-particle shadow blur dropped
  (the specular flash replaces it). Ripples: wavefront
  100 → 10px/s, so a full ¼-phone-height path takes ~21s
  on an 844px-tall phone (was ~2.1s); same-tap stagger
  0.09 → 0.9s so a tap's rings stay separate, cap 24 → 36
  for the accumulation, fade-in now ~0.4s of wall time
  instead of 8% of life. Bounce/hole/crowd-colour behaviour
  unchanged. Dev check asserts facet counts, hue spread,
  unit normals, specular/diffuse range over a simulated
  tumble, travel-to-top life, and the 10px/s speed/duration.

## vD:0.19.7 — 2026-12-29

- Dark room ripples slower, fainter, thinner, and
  crowd-coloured (Dayne): wavefront speed 160 → 100px/s
  (full ¼-phone-height path ~2.1s on an 844px-tall phone,
  so ripples linger and accumulate while tapping); line
  2.9→0.7px thinned to 1.4→0.35px; peak alpha roughly
  halved (centre 0.58 → 0.32, outside 0.2 → 0.08). Colour
  and opacity now come from how many ripples are on screen,
  recomputed live every frame (`rippleCrowdStyle`): a lone
  ripple is virtually transparent greyscale (0% saturation,
  ×0.10 alpha), a single tap's 1–3 staggered ripples stay
  near-grey, and every ripple gains saturation/lightness/
  opacity as more join it — ~38% saturation ×0.46 at 6 on
  screen, full 95% ×1.0 at 12+ — draining back toward grey
  as they expire. Bounce/hole behaviour unchanged. Dev
  check asserts the 100px/s speed, lone-grey and full-crowd
  endpoints, monotonic ramp, faint peak alphas and thin
  line widths.

## vD:0.19.6 — 2026-12-29

- Dark room ripples slowed and ring holes made bigger
  (Dayne): wavefront speed 260 → 160px/s, so a full
  ¼-phone-height path takes ~1.3s on an 844px-tall phone
  (was ~0.8s); ring holes doubled — the middle 40% of each
  18° segment open (7.2° spaces, was 20% / 3.6°), still one
  hole every 5% of circumference, phase-offset per ring.
  Bounce behaviour unchanged: solid ring reflects, holes let
  the wavefront through, rings never drawn. Dev check now
  asserts the 160px/s speed, the matching duration and the
  ~40% open share.

## vD:0.19.5 — 2026-12-29

- Dark room ripples now actually bounce off the invisible
  target rings instead of making them visible (Dayne). The
  wavefront is traced as 360 rays from the tap point once per
  tap and sampled per frame: solid ring reflects each ray
  (angle in = angle out about the ring's radial normal), only
  the small holes (every 5% of circumference, middle 20% of
  each 18° segment open) let it through, and nothing is drawn
  on the rings — the shimmer/glint reveal is gone, so a ring
  reads only from how the ripple folds back. Path length
  (bounces included) is still capped at ¼ phone height, the
  line is still solid, breaking only at real wavefront
  discontinuities beside holes. Literal consequence: a
  dead-centre tap's ripple is contained by the rings (rays
  only meet the same antipodal points), leaking out ring by
  ring the further off-centre the tap is. Dev check asserts
  solid reflection, hole pass-through, outside reflection and
  centre containment. ◎ Target rings toggle unchanged.

## vD:0.19.4 — 2026-12-29

- Opening narration message distribution adjusted 3 / 6 / 12 →
  6 / 6 / 9 (Dayne): six messages in the red dot (progress 1–38,
  thresholds 1, 8, 15, 22, 29, 36), six in the orb (39–112;
  48, 60, 72, 84, 96, 108) and nine on the podium sequence
  (transform → lay-down, 151–270; 154, 168, 182, 196, 214, 232,
  246, 258, 268). The other three of the Original's 24 exact lines
  stay between phases: two in the clear-orb/room reveal (126, 140)
  and the final "look closer." (276). Reset 1–20 thresholds warped
  through the same anchor mapping, so restarts keep the new pacing;
  line counts, decay A and the cumulative 5.00 are unchanged.
  Progression scene text/beats and the Dev narration check now
  state and assert the 6 / 6 / 9 split.

## vD:0.19.3 — 2026-12-29

- Dark room target rings: owner ◎ Target rings toggle (pill in
  the dark room, Dev → State, Dev → Audio & Visual) displays the
  approach target rings; outer 75% ring brighter/thicker with
  smaller dash spaces (10px dash / 2.5px gap, was 7/6). Ring
  holes smaller too (middle 20% of each 18° segment open, was
  40%). Tap ripples are now solid lines — one unbroken circle,
  never dashed/segmented/dimmed at ring crossings; rings still
  shimmer/glint at intersections.
- NAV drawer moved into the Dev menu (Dev → Navigation),
  superseding the Dev drawer's former Navigation version; the
  standalone right-hand NAV tab/drawer is gone. Runtime only:
  journey list, live status, furthest reached, jump, connector
  preview, puzzle jumps, scene tour.
- Removed from ILY (belongs in ILY Atlas): Navigation Tree tab
  (Area→Stage taxonomy tree incl. Connector/Crossroad, Routes
  and Requested Puzzle sections), Graph tab (ProgressionMap
  pan/zoom graph + authoring toolbar, custom Route add/edit/
  delete, insert connector/crossroad, request puzzle, route
  editor/reorder), Overview/Terminology tab, Stage 2–5 audit
  readouts, Generate tab (Connector/Crossroad generator),
  Destination/Scene/record refinement editor (save draft/ready/
  accept/duplicate/delete, puzzle-request → playable draft),
  planned content in nav/dev (Spine Zone destination/scene,
  Planned puzzles node/view), Dev sidebar Graph/Terminology/
  Generate/Connectors/Routes/Puzzle-requests nodes, and the
  ProgressionPanel/ProgressionMap components (OpeningNarration
  List kept, moved to its own file). Saved progression records
  and owner-gated record actions remain: accepted connectors
  still play at runtime, authored via Atlas instructions.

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
