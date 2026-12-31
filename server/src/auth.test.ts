import { describe, expect, test } from "bun:test";
import {
  OWNER_PREVIEW_STATE_ROW, RECIPIENT_STATE_ROW,
  stateRowIdForViewer, viewerIsOwner, viewerIsRissOrOwner,
} from "./auth";

const RISS = "muse-riss-verified-id";

describe("viewerIsRissOrOwner", () => {
  test("owner passes regardless of source/id", () => {
    expect(viewerIsRissOrOwner({ isOwner: true }, RISS)).toBe(true);
    expect(viewerIsRissOrOwner({ isOwner: true, source: "peer", museId: "x" }, RISS)).toBe(true);
    expect(viewerIsOwner({ isOwner: true })).toBe(true);
    expect(viewerIsOwner({ isOwner: false })).toBe(false);
  });
  test("authorized peer and delegated local viewer pass", () => {
    expect(viewerIsRissOrOwner({ source: "peer", museId: RISS }, RISS)).toBe(true);
    expect(viewerIsRissOrOwner({ source: "local", onBehalfOf: { museId: RISS } }, RISS)).toBe(true);
  });
  test("unauthorized, guest and missing viewers fail", () => {
    expect(viewerIsRissOrOwner({ source: "peer", museId: "muse-stranger" }, RISS)).toBe(false);
    expect(viewerIsRissOrOwner({ source: "guest" }, RISS)).toBe(false);
    expect(viewerIsRissOrOwner(null, RISS)).toBe(false);
    expect(viewerIsRissOrOwner(undefined, RISS)).toBe(false);
    expect(viewerIsRissOrOwner({}, RISS)).toBe(false);
  });
  test("spoofed identity shapes fail", () => {
    // right id, wrong source
    expect(viewerIsRissOrOwner({ source: "guest", museId: RISS }, RISS)).toBe(false);
    // peer claiming delegation, local claiming peer id directly
    expect(viewerIsRissOrOwner({ source: "peer", onBehalfOf: { museId: RISS } }, RISS)).toBe(false);
    expect(viewerIsRissOrOwner({ source: "local", museId: RISS }, RISS)).toBe(false);
    expect(viewerIsRissOrOwner({ source: "local", onBehalfOf: null }, RISS)).toBe(false);
    // truthy-but-not-true isOwner
    expect(viewerIsRissOrOwner({ isOwner: 1 as unknown as boolean }, RISS)).toBe(false);
  });
  test("unconfigured (redacted) id authorizes nobody, incl. empty museId", () => {
    expect(viewerIsRissOrOwner({ source: "peer", museId: "" }, "")).toBe(false);
    expect(viewerIsRissOrOwner({ source: "local", onBehalfOf: { museId: "" } }, "")).toBe(false);
    expect(viewerIsRissOrOwner({ source: "peer" }, "")).toBe(false);
    expect(viewerIsRissOrOwner({ isOwner: true }, "")).toBe(true); // owner unaffected
  });
});

describe("stateRowIdForViewer", () => {
  test("recipient play reads/writes only her canonical row 1", () => {
    expect(stateRowIdForViewer({ source: "peer", museId: RISS }, RISS))
      .toBe(RECIPIENT_STATE_ROW);
    expect(stateRowIdForViewer(
      { source: "local", onBehalfOf: { museId: RISS } }, RISS))
      .toBe(RECIPIENT_STATE_ROW);
  });
  test("owner preview is a separate row, never hers", () => {
    expect(stateRowIdForViewer({ isOwner: true }, RISS))
      .toBe(OWNER_PREVIEW_STATE_ROW);
    expect(OWNER_PREVIEW_STATE_ROW).not.toBe(RECIPIENT_STATE_ROW);
  });
  test("strangers, guests and spoofed shapes get no state row", () => {
    expect(stateRowIdForViewer({ source: "peer", museId: "x" }, RISS)).toBeNull();
    expect(stateRowIdForViewer({ source: "guest", museId: RISS }, RISS)).toBeNull();
    expect(stateRowIdForViewer(null, RISS)).toBeNull();
    expect(stateRowIdForViewer({ source: "peer", museId: "" }, "")).toBeNull();
  });
});
