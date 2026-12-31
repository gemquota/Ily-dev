import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { IS_PUBLIC_PAGES, reportResponseToRelay } from "./Telemetry";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();

/**
 * "Respond" button on the broken-heart lander (Dayne,
 * 2027-01-01). Options verbatim; "Other:" takes free text.
 * Sending saves server-side (lander_responses) and, for the
 * recipient, journal-logs it so ILY Activity imports it.
 * The owner sees every saved response under the button;
 * the recipient sees their own latest send confirmed.
 */

const OPTIONS = [
  { key: "believe", label: "I don't believe you, let me see it" },
  { key: "bullshit", label: "Bullshit, prove it?" },
  { key: "dont-care", label: "I don't care." },
  { key: "dumb", label: "It looked dumb anyway." },
  { key: "sorry", label: "I'm sorry, I love you" },
  { key: "other", label: "Other:" },
] as const;

type ChoiceKey = (typeof OPTIONS)[number]["key"];

export function Respond() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<ChoiceKey | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [justSent, setJustSent] = useState(false);

  const lander = useQuery({
    queryKey: ["lander-state"],
    queryFn: () => api.getLanderState({}),
    enabled: !IS_PUBLIC_PAGES,
    retry: false,
  });

  const [sentLabel, setSentLabel] = useState("");
  const send = useMutation({
    mutationFn: async (args: { choice: ChoiceKey; text: string }) => {
      if (IS_PUBLIC_PAGES) {
        // No backend on the public link: the preset choice is
        // reported to the relay ILY Activity reads. Free text
        // is never sent to the public relay.
        if (args.choice === "other") {
          throw new Error(
            "Words can't be saved from this public link — pick one of the responses above, or open the Space I shared with you to write your own.");
        }
        await reportResponseToRelay(args.choice);
        return null;
      }
      const result = await api.respondToLander(args);
      if (!result.ok) {
        throw new Error(
          "That didn't save — responses only save for the person this was made for.");
      }
      return result;
    },
    onSuccess: (_data, args) => {
      setSentLabel(args.choice === "other"
        ? args.text
        : OPTIONS.find((o) => o.key === args.choice)?.label ?? args.choice);
      setJustSent(true);
      setOpen(false);
      setError("");
      void queryClient.invalidateQueries({ queryKey: ["lander-state"] });
      void queryClient.invalidateQueries({ queryKey: ["telemetry"] });
    },
    onError: (e) => setError(e.message),
  });

  const mine = lander.data?.mine ?? null;
  const canSend = choice !== null &&
    (choice !== "other" || text.trim().length > 0) && !send.isPending;

  const submit = () => {
    if (choice === null) {
      setError("Pick a response first.");
      return;
    }
    if (choice === "other" && !text.trim()) {
      setError("Write something first, then send.");
      return;
    }
    setError("");
    send.mutate({ choice, text: choice === "other" ? text.trim() : "" });
  };

  return (
    <div className="w-full max-w-md">
      {!open && (
        <button
          type="button"
          aria-label="Respond"
          aria-expanded={false}
          onClick={() => { setOpen(true); setJustSent(false); }}
          className="font-display w-full rounded-full border border-pink-400/50 bg-pink-500/10 px-6 py-3 text-lg font-bold text-pink-100 transition active:scale-95"
        >
          Respond
        </button>
      )}

      {(justSent || (!open && mine)) && (
        <p className="mt-3 text-base font-medium" style={{ color: "var(--dim)" }}
          role="status">
          Sent{sentLabel || mine
            ? <>: “{sentLabel || mine?.text || mine?.label}”</> : "."}
        </p>
      )}

      {open && (
        <div className="ily-rise mt-1 text-left">
          <div role="radiogroup" aria-label="Choose a response" className="space-y-2">
            {OPTIONS.map((option) => {
              const selected = choice === option.key;
              // Free text can't be saved from the public link
              // (no backend; the relay is public) — say so on
              // the option itself, before selection.
              const unavailable = IS_PUBLIC_PAGES && option.key === "other";
              return (
                <button
                  key={option.key}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={unavailable
                    ? "Other: write your own in the Space I shared with you"
                    : option.label}
                  disabled={unavailable}
                  onClick={() => { setChoice(option.key); setError(""); }}
                  className={`w-full rounded-2xl border px-4 py-3 text-left text-base font-semibold transition active:scale-[0.98] disabled:opacity-50 ${
                    selected
                      ? "border-pink-400 bg-pink-500/25 text-white"
                      : "border-pink-400/30 bg-white/[0.04] text-pink-100"
                  }`}
                >
                  {option.label}
                  {unavailable && (
                    <span className="block text-sm font-medium text-pink-300">
                      Write your own in the Space I shared with you —
                      words can't be saved from this public link.
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {choice === "other" && (
            <label className="mt-3 block">
              <span className="mb-1 block text-sm font-bold text-pink-300">
                Your response
              </span>
              <textarea
                aria-label="Your response"
                value={text}
                onChange={(e) => { setText(e.target.value); setError(""); }}
                {...FIELDS.respondToLander.text}
                rows={3}
                placeholder="Say it your way…"
                className="w-full rounded-2xl border border-pink-400/30 bg-black/50 px-4 py-3 text-base text-pink-50 outline-none placeholder:text-pink-300/50 focus:border-pink-400"
              />
            </label>
          )}

          {error && (
            <p className="mt-2 text-sm font-semibold text-pink-300" role="alert">
              {error}
            </p>
          )}

          <div className="mt-3 flex gap-2">
            <button
              type="button"
              aria-label="Send response"
              disabled={!canSend}
              onClick={submit}
              className="font-display flex-1 rounded-full bg-[var(--accent)] px-6 py-3 text-lg font-bold text-[var(--on-accent)] transition active:scale-95 disabled:opacity-40"
            >
              {send.isPending ? "Sending…" : "Send"}
            </button>
            <button
              type="button"
              aria-label="Cancel responding"
              onClick={() => { setOpen(false); setError(""); }}
              className="rounded-full border border-pink-400/30 px-5 py-3 text-base font-semibold text-pink-200 transition active:scale-95"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {lander.data?.isOwner && (
        <section aria-label="Saved responses" className="mt-6 text-left">
          <h2 className="font-display mb-2 text-base font-bold text-white">
            Responses
          </h2>
          {lander.data.responses.length === 0 ? (
            <p className="text-sm font-medium" style={{ color: "var(--dim)" }}>
              No responses saved yet. Lander visits and taps are tracked in
              ILY Activity (scene “broken-heart”).
            </p>
          ) : (
            <ul className="space-y-1.5">
              {lander.data.responses.map((r, i) => (
                <li key={`${r.createdAt}-${i}`}
                  className="rounded-2xl bg-white/[0.05] px-4 py-2.5 text-sm">
                  <span className="font-bold text-pink-50">
                    {r.viewerKind === "owner" ? "Dayne (test)" : "Riss"}
                  </span>{" "}
                  <span className="font-medium text-pink-100">
                    “{r.text || r.label}”
                  </span>{" "}
                  <span className="text-xs font-semibold text-pink-300">
                    {new Date(r.createdAt).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
