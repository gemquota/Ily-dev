// Static GitHub Pages shim for ILY X (docs/x/), following the
// existing ily Pages pattern (docs/pages-shim.js): no Muse Space
// backend here, so the client's action calls are answered locally.
//
// What this does, honestly:
// - getState/saveJourney/answers/coupons/grown/journal persist in
//   this browser's localStorage on this device only. It is a guest
//   save: it never reaches the ily-x Space, never touches the
//   recipient's or owner's server rows, and does not sync. If
//   localStorage is unavailable it falls back to in-memory
//   (ephemeral: gone on reload) and the game still plays.
// - Verified recipient/owner identity cannot exist on static
//   Pages, so this copy always plays as a guest: isOwner and
//   isRecipient are false, no dev drawer, no server journal.
// - recordTelemetry (presence/scene/progress/tap buckets, incl.
//   the x-lander start) is acknowledged locally and NOT forwarded:
//   the existing ily telemetry relay feeds ILY Activity, and ILY X
//   taps must not pollute it. Set X_TELEMETRY_RELAY_URL when an
//   ILY X activity relay exists and the same anonymous payload
//   (no identity, answers or free text) will be forwarded there.
// - Surgery models ship as base64 text (assets/*.glb.b64) because
//   the combined snapshot push to gemquota/Ily-dev is UTF-8 text
//   only and rejects binary files. Fetches for ./assets/*.glb are
//   intercepted below: the matching .b64 text is fetched, decoded
//   back to the exact original bytes, and returned as a
//   model/gltf-binary Response, so the three.js GLTF loader loads
//   the real models unchanged. The live Space bundle keeps real
//   .glb assets; only this Pages copy is text-encoded.
(function () {
  var X_TELEMETRY_RELAY_URL = "";
  var STORAGE_KEY = "ily-x-pages-state-v1";

  var EMPTY_JOURNEY = {
    stage: "dark", approach: 0, deaths: 0, totalFailures: 0,
    checkpoint: false, astral: 0, fork: "", houseRoom: 0,
    houseDone: false, rainforest: 0, wonderland: 0, caldera: 0,
    temple: 0, wormholeDone: false, beat: 0, fragments: [],
    discovered: [], finale: false, shimmer: 0, shimmerCredit: 0,
    prismUnlocked: false, tiers: {}, lavaFound: false, lavaHeat: 0,
    taps: 0, darkScale: 750 / 360
  };
  var LANDER_LABELS = {
    believe: "I don't believe you, let me see it",
    bullshit: "Bullshit, prove it?",
    "dont-care": "I don't care.",
    dumb: "It looked dumb anyway.",
    sorry: "I'm sorry, I love you",
    other: "Other"
  };

  function freshState() {
    return {
      journey: JSON.parse(JSON.stringify(EMPTY_JOURNEY)),
      answers: [], coupons: [], grown: [], journal: [],
      landerResponse: null, nextId: 1
    };
  }
  var memoryState = null;
  function load() {
    if (memoryState) return memoryState;
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.journey) { memoryState = parsed; return memoryState; }
      }
    } catch (e) { /* private mode etc: ephemeral fallback */ }
    memoryState = freshState();
    return memoryState;
  }
  function persist() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryState));
    } catch (e) { /* ephemeral: keep playing from memory */ }
  }
  function now() { return new Date().toISOString(); }
  function log(state, kind, text) {
    state.journal.push({
      id: state.nextId++, rowId: 1, kind: kind, text: text,
      createdAt: now()
    });
    if (state.journal.length > 400) {
      state.journal = state.journal.slice(-400);
    }
  }

  function handle(action, args) {
    var state = load();
    switch (action) {
      case "getState":
        return {
          isOwner: false, isRecipient: false, locked: false,
          journey: state.journey, answers: state.answers,
          coupons: state.coupons, grown: state.grown
        };
      case "saveJourney": {
        var next = args.journey || {};
        // Mirror the server: checkpoint and finale never regress.
        if (state.journey.checkpoint) next.checkpoint = true;
        if (state.journey.finale) next.finale = true;
        state.journey = next;
        if (args.event) log(state, "journey", String(args.event));
        persist();
        return { ok: true };
      }
      case "answerQuestion": {
        var existing = null;
        for (var i = 0; i < state.answers.length; i++) {
          if (state.answers[i].qkey === args.qkey) existing = state.answers[i];
        }
        var row = {
          qkey: args.qkey, question: args.question,
          answer: args.answer || "", skipped: !!args.skipped,
          updatedAt: now()
        };
        if (existing) {
          for (var k in row) existing[k] = row[k];
        } else state.answers.push(row);
        log(state, "answer", args.skipped
          ? "Skipped: " + args.question
          : args.question + " — “" + (args.answer || "") + "”");
        persist();
        return { ok: true };
      }
      case "earnCoupon": {
        var held = state.coupons.some(function (c) { return c.ckey === args.ckey; });
        if (!held) {
          state.coupons.push({
            ckey: args.ckey, title: args.title, kind: args.kind || "sweet",
            detail: args.detail || "", status: "earned",
            redeemWhen: null, earnedAt: now(), redeemedAt: null
          });
          log(state, "coupon", "Coupon earned: " + args.title);
          persist();
        }
        return { ok: true };
      }
      case "redeemCoupon": {
        var coupon = null;
        for (var j = 0; j < state.coupons.length; j++) {
          if (state.coupons[j].ckey === args.ckey) coupon = state.coupons[j];
        }
        if (!coupon) return { ok: true };
        coupon.status = args.status;
        coupon.redeemWhen = args.redeemWhen || null;
        coupon.redeemedAt = args.status === "redeemed" ? now() : null;
        log(state, "coupon", "Coupon " + args.status +
          (args.redeemWhen ? " (" + args.redeemWhen + ")" : "") +
          ": " + coupon.title);
        persist();
        return { ok: true };
      }
      case "growBack":
        state.grown.push({
          id: state.nextId++, kind: args.kind || "flower",
          text: args.text || "", colour: args.colour || "#ff6fa5",
          createdAt: now()
        });
        log(state, "grown", args.text
          ? "Grew back: “" + args.text + "”" : "Grew a flower back.");
        persist();
        return { ok: true };
      case "getJournal":
        return { entries: state.journal.slice().reverse() };
      case "resetJourney":
        // Journey only; answers/coupons/journal/grown stay, as server-side.
        state.journey = JSON.parse(JSON.stringify(EMPTY_JOURNEY));
        persist();
        return { ok: true };
      case "respondToLander": {
        var text = args.choice === "other" ? String(args.text || "").trim() : "";
        if (args.choice === "other" && !text) return { ok: false };
        state.landerResponse = {
          choice: args.choice,
          label: LANDER_LABELS[args.choice] || args.choice,
          text: text, createdAt: now()
        };
        log(state, "response", "Lander response: “" +
          (text || state.landerResponse.label) + "”");
        persist();
        return { ok: true };
      }
      case "getLanderState":
        return {
          isOwner: false, locked: false,
          mine: state.landerResponse, responses: []
        };
      case "recordTelemetry":
        // Acknowledged locally; forwarded only if an ILY X relay
        // is configured above (see header comment).
        return { ok: true };
      case "getTelemetry":
        return {
          now: now(), sessions: [],
          totalTaps: { owner: 0, recipient: 0 }, heatmap: []
        };
      case "devRecipientState":
        return { journey: state.journey };
      case "devReset":
        state.journey = JSON.parse(JSON.stringify(EMPTY_JOURNEY));
        state.answers = []; state.coupons = []; state.grown = [];
        persist();
        return { ok: true };
      default:
        return { ok: true };
    }
  }

  var orig = window.fetch ? window.fetch.bind(window) : null;

  // --- Base64 surgery models (text-only Pages bundle) ---
  // Matches the bundle's "./assets/<name>.glb" URLs and the same
  // path resolved absolute under /Ily-dev/x/; query/hash ignored.
  var GLB_ASSET_RE = /(^|\/)assets\/[^/?#]+\.glb(?:[?#].*)?$/;
  function decodeBase64ToBytes(text) {
    var clean = String(text).replace(/\s+/g, "");
    var binary = atob(clean);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i) & 0xff;
    }
    return bytes;
  }
  async function fetchGlbAsBinary(url, input, init) {
    if (!orig) throw new Error("no fetch");
    var b64Url = url.replace(/([?#].*)?$/, ".b64");
    var b64Init = {};
    var signal = (init && init.signal) ||
      (input && typeof input === "object" ? input.signal : null);
    if (signal) b64Init.signal = signal;
    var res = await orig(b64Url, b64Init);
    // A missing/corrupt .b64 surfaces as the fetch failure it is,
    // so the loader's procedural fallback still engages honestly.
    if (!res.ok) return res;
    var bytes = decodeBase64ToBytes(await res.text());
    return new Response(bytes, {
      status: 200,
      headers: {
        "content-type": "model/gltf-binary",
        "content-length": String(bytes.byteLength)
      }
    });
  }

  window.fetch = async function (input, init) {
    var url = typeof input === "string" ? input
      : (input && (input.url || String(input))) || "";
    if (url && GLB_ASSET_RE.test(url)) {
      return fetchGlbAsBinary(url, input, init);
    }
    if (url && url.indexOf("/actions") !== -1) {
      var action = "", args = {};
      try {
        var body = JSON.parse((init && init.body) || "{}");
        action = body.action || "";
        args = body.args || {};
      } catch (e) { /* keep defaults */ }
      if (action === "recordTelemetry" && X_TELEMETRY_RELAY_URL && orig) {
        try {
          orig(X_TELEMETRY_RELAY_URL, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(args), keepalive: true
          }).catch(function () {});
        } catch (e) { /* telemetry must never interrupt play */ }
      }
      var data = handle(action, args);
      return new Response(JSON.stringify({ data: data }), {
        status: 200, headers: { "content-type": "application/json" }
      });
    }
    return orig ? orig(input, init) : Promise.reject(new Error("no fetch"));
  };
})();
