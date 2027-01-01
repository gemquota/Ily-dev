import { spaceQueryClient } from "@hatch/space-sdk/client";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  StrictMode,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createRoot } from "react-dom/client";
import "./theme.css";
import { App } from "./App";
import { Respond } from "./Respond";
import { useRecipientTelemetry } from "./Telemetry";

/* Hidden (Dayne, 2027-01-01): the game is replaced on screen by a
   single massive broken heart and "Happy New Years." All game
   files, code and data are retained untouched — App.tsx and
   everything it pulls in still live in the repo, just not
   rendered until started. Triple-tapping the invisible
   100x100 button fixed at the top-right corner starts the
   retained game in place of this lander (Dayne, 2027-01-01);
   single/double taps and taps elsewhere do nothing. The
   button is truly invisible — no background, border, outline,
   tap highlight or accessible name — and fixed out of flow,
   so it shifts nothing and never covers the message or the
   Respond button.
   Robust triple-tap (vD:0.19.42): the first cut counted
   onClick within a sliding 800ms window and failed the live
   Pages retest — three real/automated taps whose total span
   exceeded 800ms silently expired the first tap, so the
   count never reached 3. Now pointerdown (primary pointer
   only, counted on press, not release), kept in a ref so
   re-renders/telemetry heartbeats cannot reset it. The
   subsequent click is never counted, so one physical tap
   counts exactly once; the button is non-focusable and
   aria-hidden, so there is no keyboard path to double-count
   either.
   Per-tap delay (vD:0.19.43, Dayne): each tap may land up
   to 2000ms after the previous one — the allowance is per
   gap, not a total-span window, so taps at 0/1.9s/3.8s
   start the game. A gap over 2000ms resets the count and
   that tap counts as the first of a fresh sequence.
   The lander itself is tracked (Dayne, 2027-01-01): the same
   recipient telemetry the game uses runs here with scene
   "broken-heart", so visits, taps and last activity reach
   the owner dashboard / ILY Activity. Before this the lander
   rendered instead of App and recorded nothing. */
/* Redaction bars (vD:0.19.45, Dayne): the lander message's
   example-world stretch is blacked out — function words kept,
   every content word replaced by █ characters, one per letter.
   Each run renders black-on-black with tightened letter-spacing
   so it reads as one solid black rectangle whatever the font's
   █ glyph bearings, while the underlying text stays the exact
   █ string (copy/select yields it verbatim). */
function Bar({ children }: { children: string }) {
  return (
    <span
      style={{
        background: "#000",
        color: "#000",
        letterSpacing: "-0.14em",
        paddingRight: "0.14em",
        borderRadius: 1,
      }}
    >
      {children}
    </span>
  );
}

function HiddenScreen({ onStartGame }: { onStartGame: () => void }) {
  useRecipientTelemetry({
    enabled: true,
    scene: "broken-heart",
    progress: "lander",
  });
  const cornerTapsRef = useRef<{ count: number; last: number }>({
    count: 0,
    last: 0,
  });
  const handleCornerPointerDown = (
    e: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    // Primary pointer only: a second finger resting in the
    // corner must not count, and right/middle mouse buttons
    // are not taps.
    if (!e.isPrimary) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // No focus, no compat mouse/click sequence to double-count.
    e.preventDefault();
    const now = performance.now();
    const prev = cornerTapsRef.current;
    // 2s allowed per tap: a gap over 2000ms since the previous
    // tap resets the count, and this tap is the first of a
    // fresh sequence.
    const count = now - prev.last <= 2000 ? prev.count + 1 : 1;
    if (count >= 3) {
      cornerTapsRef.current = { count: 0, last: 0 };
      onStartGame();
    } else {
      cornerTapsRef.current = { count, last: now };
    }
  };
  return (
    <main
      className="flex h-dvh-safe w-full flex-col items-center justify-start gap-6 overflow-y-auto px-6 py-10 text-center [&>*:last-child]:mb-auto"
      style={{ background: "var(--bg)", color: "var(--text)" }}
    >
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        onPointerDown={handleCornerPointerDown}
        className="fixed top-0 right-0 z-50 m-0 border-0 bg-transparent p-0 outline-none select-none focus:outline-none"
        style={{
          width: 100,
          height: 100,
          background: "transparent",
          backgroundImage: "none",
          boxShadow: "none",
          color: "transparent",
          cursor: "default",
          WebkitTapHighlightColor: "transparent",
          WebkitUserSelect: "none",
          touchAction: "manipulation",
          appearance: "none",
        }}
      />
      <div
        role="img"
        aria-label="Broken heart"
        className="mt-auto leading-none select-none"
        style={{ fontSize: "min(64vw, 42dvh)" }}
      >
        💔
      </div>
      <p className="font-display text-2xl font-semibold tracking-wide sm:text-3xl">
        Happy New Years.
      </p>
      <p
        className="-mt-2 max-w-md text-base leading-relaxed sm:text-lg"
        style={{ color: "var(--dim)" }}
      >
        I made this for you! A whole world to wander — a dark room that{" "}
        <Bar>██████</Bar> to <Bar>████</Bar>, a <Bar>████</Bar> <Bar>███</Bar>,
        a <Bar>█████</Bar> that <Bar>█████</Bar>, a <Bar>█████████</Bar>{" "}
        <Bar>██████████</Bar>, <Bar>██████████</Bar>, a <Bar>████</Bar>{" "}
        <Bar>███████</Bar>, a <Bar>██████</Bar> — with <Bar>███████</Bar> that{" "}
        <Bar>██████</Bar> into <Bar>████████</Bar>, <Bar>███████</Bar> about
        your <Bar>██████████</Bar>, <Bar>███</Bar> <Bar>███████</Bar> for{" "}
        <Bar>███████</Bar> and <Bar>████████</Bar>, a <Bar>█████</Bar>{" "}
        <Bar>███████</Bar> into every <Bar>█████</Bar> and a <Bar>███████</Bar>{" "}
        <Bar>██████</Bar> under each one. You might have removed me from the
        space, but I kept working on a piece for you since. I spent four days
        building it and I was going to keep going for weeks, until it was
        finished. I still wish you well.
      </p>
      <Respond />
    </main>
  );
}

/* The lander shows first; the retained game replaces it only
   after the corner triple-tap. Game state/data are untouched —
   App resumes (or starts fresh at the tiny red dot) exactly
   as it did before the lander existed. */
function Root() {
  const [started, setStarted] = useState(false);
  return started ? (
    <App />
  ) : (
    <HiddenScreen onStartGame={() => setStarted(true)} />
  );
}

const rootEl = document.querySelector<HTMLElement>("[data-generated-space-root]");
if (!rootEl) {
  throw new Error("missing generated space root element");
}

// If you edit this file: keep `<QueryClientProvider client={spaceQueryClient}>`
// wrapping the app (every space shares the SDK's QueryClient), and keep
// BOTH the `hatch-space-root` class AND the `data-hatch-space-root`
// attribute on the outer div. The SDK styles select on
// `.hatch-space-root[data-hatch-space-root]` to apply mobile safe-area
// insets (notches, gesture bars, etc.), correct viewport sizing, and the
// hosting header/chrome offsets — dropping either breaks layout silently.
createRoot(rootEl).render(
  <StrictMode>
    <QueryClientProvider client={spaceQueryClient}>
      <div className="hatch-space-root" data-hatch-space-root>
        <Root />
      </div>
    </QueryClientProvider>
  </StrictMode>,
);
