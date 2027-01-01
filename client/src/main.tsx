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
   only, counted on press, not release) within a 1500ms
   window, kept in a ref so re-renders/telemetry heartbeats
   cannot reset it. The subsequent click is never counted,
   so one physical tap counts exactly once; the button is
   non-focusable and aria-hidden, so there is no keyboard
   path to double-count either.
   The lander itself is tracked (Dayne, 2027-01-01): the same
   recipient telemetry the game uses runs here with scene
   "broken-heart", so visits, taps and last activity reach
   the owner dashboard / ILY Activity. Before this the lander
   rendered instead of App and recorded nothing. */
function HiddenScreen({ onStartGame }: { onStartGame: () => void }) {
  useRecipientTelemetry({
    enabled: true,
    scene: "broken-heart",
    progress: "lander",
  });
  const cornerTapsRef = useRef<number[]>([]);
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
    const taps = [
      ...cornerTapsRef.current.filter((t) => now - t <= 1500),
      now,
    ];
    if (taps.length >= 3) {
      cornerTapsRef.current = [];
      onStartGame();
    } else {
      cornerTapsRef.current = taps;
    }
  };
  return (
    <main
      className="flex min-h-dvh w-full flex-col items-center justify-center gap-6 overflow-y-auto px-6 py-10 pb-safe text-center"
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
        className="leading-none select-none"
        style={{ fontSize: "min(64vw, 42dvh)" }}
      >
        💔
      </div>
      <p className="font-display text-3xl font-semibold tracking-wide sm:text-4xl">
        Happy New Years.
      </p>
      <p
        className="-mt-2 max-w-md text-lg leading-relaxed sm:text-xl"
        style={{ color: "var(--dim)" }}
      >
        I made this for you! A whole world to wander — a dark room
        that learns to glow, a star map, a house that bends, a terrarium
        rainforest, Wonderland, a tiny volcano, a temple — with puzzles that
        unfold into messages, quizzes about your favourites, IOU coupons for
        dinners and massages, a story written into every stage and a meaning
        hidden under each one. I spent four days building it and I was going
        to keep going for weeks, until it was finished. I still wish you
        well. You might have removed me from the space, but I kept
        working on a piece for you since.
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
