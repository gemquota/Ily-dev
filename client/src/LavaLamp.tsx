import { useState } from "react";
import {
  LAVA_HEAT_MAX, LAVA_LAMP_NAME, lavaBlobCount, lavaLampBonusPercent,
} from "../../server/src/lavaLamp";

/**
 * Lil' Lava Lamp — Caldera Minima's stage item, found on
 * first entering the microscopic volcano world. A light
 * source carried onward (its glow spills into the Caldera
 * and Tiny Temple scenes). The blobs are the readout: big
 * blobs multiply/rise/speed with heat (Caldera taps stoke
 * it, it cools in-scene; +1% award per 10 heat, max +10%),
 * tiny beads along the base count socketed Prism
 * tiers. Tapping the lamp opens its sheet.
 */

function blobParams(i: number) {
  const rand = (k: number) => {
    const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  return {
    left: 12 + rand(1) * 62,
    size: 22 + rand(2) * 30,
    phase: rand(3),
    drift: (rand(4) - 0.5) * 14,
  };
}

export function LavaLampVessel({
  heat, tiers, large = false,
}: {
  heat: number;
  tiers: number;
  large?: boolean;
}) {
  const heatK = Math.min(1, Math.max(0, heat / LAVA_HEAT_MAX));
  const blobs = lavaBlobCount(heat);
  // Hotter = faster blobs: 9s lazy rise at rest, 3.2s at full.
  const cycleSec = 9 - heatK * 5.8;
  return (
    <span
      aria-hidden="true"
      className={`relative flex flex-col items-center ${large ? "w-20" : "w-9"}`}
      style={{
        filter: `drop-shadow(0 0 ${6 + heatK * 22}px rgba(255,${Math.round(110 + heatK * 60)},40,${0.45 + heatK * 0.5}))`,
      }}
    >
      <span className={`block rounded-t-md bg-[#2a1408] ${large ? "h-3 w-9" : "h-1.5 w-4"}`} />
      <span
        className={`relative block overflow-hidden ${large ? "h-32 w-20" : "h-14 w-9"}`}
        style={{
          clipPath: "polygon(30% 0, 70% 0, 96% 100%, 4% 100%)",
          background: `linear-gradient(180deg, rgba(255,${Math.round(120 + heatK * 80)},50,${0.32 + heatK * 0.3}), rgba(160,30,10,0.55) 70%, rgba(90,10,5,0.75))`,
        }}
      >
        {Array.from({ length: blobs }, (_, i) => {
          const b = blobParams(i);
          const size = b.size * (0.75 + heatK * 0.55);
          return (
            <span
              key={i}
              className="ily-lava-blob absolute rounded-full"
              style={{
                left: `${b.left}%`,
                bottom: "4%",
                width: `${size}%`,
                aspectRatio: "1",
                background: `radial-gradient(circle at 38% 32%, rgba(255,230,170,0.98), rgba(255,${Math.round(120 + heatK * 60)},40,0.95) 55%, rgba(220,60,20,0.9))`,
                animationDuration: `${cycleSec * (0.8 + b.phase * 0.5)}s`,
                animationDelay: `${-b.phase * cycleSec}s`,
                ["--lava-drift" as string]: `${b.drift}%`,
                ["--lava-rise" as string]: `${-(120 + heatK * 260)}%`,
              }}
            />
          );
        })}
        {/* Tiny beads: one per socketed Prism tier. */}
        <span className="absolute inset-x-[14%] bottom-[3%] flex flex-wrap justify-center gap-[2px]">
          {Array.from({ length: tiers }, (_, i) => (
            <span
              key={i}
              className={`rounded-full ${large ? "h-1.5 w-1.5" : "h-[3px] w-[3px]"}`}
              style={{
                background: `hsl(${(i * 47) % 360} 90% 72%)`,
                boxShadow: "0 0 4px rgba(255,220,160,0.9)",
              }}
            />
          ))}
        </span>
      </span>
      <span className={`block rounded-b-md bg-[#2a1408] ${large ? "h-4 w-14" : "h-2 w-6"}`} />
    </span>
  );
}

export function LavaLampChrome({
  heat, tiers,
}: {
  heat: number;
  tiers: number;
}) {
  const [open, setOpen] = useState(false);
  const bonus = lavaLampBonusPercent(heat);
  const blobs = lavaBlobCount(heat);
  return (
    <div data-tap-combo="exclude">
      <button
        type="button"
        aria-label={`${LAVA_LAMP_NAME}: heat ${Math.round(heat)} of ${LAVA_HEAT_MAX}, +${bonus}% award bonus, ${blobs} blobs, ${tiers} upgrade beads. Tap for details.`}
        aria-haspopup="dialog"
        data-lava-lamp="found"
        data-lava-heat={heat.toFixed(1)}
        data-lava-bonus={bonus}
        data-lava-blobs={blobs}
        onClick={() => setOpen(true)}
        className="fixed bottom-safe-offset-4 right-3 z-[70] mb-[6.75rem] flex min-h-11 items-center gap-2 rounded-full border border-orange-300/40 bg-black/75 py-1.5 pl-3 pr-3.5 shadow-[0_0_18px_rgba(255,110,40,0.4)] backdrop-blur transition active:scale-95"
      >
        <LavaLampVessel heat={heat} tiers={tiers} />
        <span className="text-left leading-tight">
          <span className="block font-display text-sm font-black tabular-nums text-orange-50">
            {Math.round(heat)}°{bonus > 0 ? ` · +${bonus}%` : ""}
          </span>
          <span className="block h-1 w-14 overflow-hidden rounded-full bg-white/15">
            <span
              className="block h-full rounded-full bg-gradient-to-r from-[#ff5a28] to-[#ffd166] transition-all"
              style={{ width: `${Math.round((heat / LAVA_HEAT_MAX) * 100)}%` }}
            />
          </span>
        </span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[86] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center"
          role="dialog" aria-modal="true" aria-label={LAVA_LAMP_NAME}
        >
          <button
            type="button" aria-label={`Close ${LAVA_LAMP_NAME}`}
            onClick={() => setOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default"
          />
          <div className="ily-rise relative max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-orange-200/15 bg-[#140704]/95 p-5 pb-safe text-orange-50 sm:rounded-3xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold">🪔 {LAVA_LAMP_NAME}</h2>
                <p className="mt-1 text-sm font-medium text-orange-100/90">
                  Caldera Minima's treasure, found glowing in the ash.
                  A light source for tiny dark places — its warmth
                  spills into the caldera and the Tiny Temple alike.
                </p>
              </div>
              <button
                type="button" aria-label={`Close ${LAVA_LAMP_NAME}`}
                onClick={() => setOpen(false)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-xl font-bold transition active:scale-90"
              >✕</button>
            </div>
            <div className="my-4 flex justify-center">
              <LavaLampVessel heat={heat} tiers={tiers} large />
            </div>
            <p role="status" className="text-center text-sm font-bold text-orange-100">
              Heat {Math.round(heat)}/{LAVA_HEAT_MAX} · +{bonus}% award bonus ·
              {" "}{blobs} blobs · {tiers} beads
            </p>
            <div aria-hidden="true" className="mx-auto mt-2 h-1.5 max-w-xs overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#ff5a28] to-[#ffd166] transition-all"
                style={{ width: `${Math.round((heat / LAVA_HEAT_MAX) * 100)}%` }}
              />
            </div>
            <ul className="mt-4 space-y-2 text-sm font-medium text-orange-100/90">
              <li>🔥 <strong>Big blobs are heat.</strong> Taps in Caldera Minima stoke the lamp (+1.5 heat per progress earned); it cools 1.2°/s while you linger in the caldera or temple.</li>
              <li>✦ <strong>Heat pays:</strong> +1% award per 10°, up to +10%, stacking with bounce, bar, frozen, charge and upgrades. Carry a hot lamp into the Tiny Temple and the bonus travels with you.</li>
              <li>◆ <strong>Tiny beads are upgrades:</strong> one bead per Prism tier socketed ({tiers}/18), settling along the base.</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
