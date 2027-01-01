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

/* Hidden (Dayne, 2027-01-01): the game is replaced on screen by
   the lander and "Happy New Years." (vD:0.19.46: restyled to
   the ILY X lander language — delicate centred luster type,
   negative space — with a glowing neon heart where ILY X has
   its cursive x; message/Respond/triple-tap unchanged.) All game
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
      className="flex h-dvh-safe w-full flex-col items-center justify-start gap-7 overflow-y-auto px-6 pt-16 pb-12 text-center [&>*:last-child]:mb-auto"
      style={{
        background:
          "radial-gradient(ellipse 90% 52% at 50% 21%, rgba(255,46,136,.13), rgba(255,20,70,.05) 46%, transparent 72%), #030102",
        color: "var(--text)",
      }}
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
      {/* Neon heart (vD:0.19.46): where the ILY X lander
          carries its large delicate cursive x high on the
          page, this lander carries a glowing neon heart —
          fine pink/red neon outline over a faint fill,
          layered glow, one slow soft beat, negative space
          all around. Message, Respond and the corner
          triple-tap below are unchanged. */}
      <div
        role="img"
        aria-label="Neon heart"
        className="relative mt-auto leading-none select-none"
        style={{ width: "min(46vw, 30dvh)", aspectRatio: "1" }}
      >
        <div
          aria-hidden="true"
          className="ily-neon-halo absolute inset-[-38%] rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(255,46,136,.30) 0%, rgba(255,20,70,.13) 42%, transparent 68%)",
          }}
        />
        <svg
          viewBox="0 0 100 100"
          className="ily-neon-heart relative h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="ily-neon-stroke" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffd7ea" />
              <stop offset="34%" stopColor="#ff7ab8" />
              <stop offset="68%" stopColor="#ff2e88" />
              <stop offset="100%" stopColor="#ff174f" />
            </linearGradient>
            <radialGradient id="ily-neon-fill" cx="50%" cy="38%" r="72%">
              <stop offset="0%" stopColor="rgba(255,120,180,.30)" />
              <stop offset="58%" stopColor="rgba(255,46,136,.14)" />
              <stop offset="100%" stopColor="rgba(255,20,70,.05)" />
            </radialGradient>
          </defs>
          <path
            d="M50 84 C22 62 10 47 10 32 C10 19 20 10 31.5 10 C40 10 47 15 50 22 C53 15 60 10 68.5 10 C80 10 90 19 90 32 C90 47 78 62 50 84 Z"
            fill="url(#ily-neon-fill)"
            stroke="url(#ily-neon-stroke)"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M50 84 C22 62 10 47 10 32 C10 19 20 10 31.5 10 C40 10 47 15 50 22 C53 15 60 10 68.5 10 C80 10 90 19 90 32 C90 47 78 62 50 84 Z"
            fill="none"
            stroke="rgba(255,240,248,.85)"
            strokeWidth="0.55"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <p className="ily-luster font-display text-[26px] font-light tracking-[0.14em] sm:text-3xl">
        Happy New Years.
      </p>
      <p
        className="-mt-3 max-w-md text-[15px] leading-[1.85] font-light tracking-wide sm:text-base"
        style={{ color: "rgba(255,214,232,.78)" }}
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
