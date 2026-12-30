/**
 * Lil' Lava Lamp — Caldera Minima's stage item (Dayne picked
 * it from the item list: "Lil' Lava Lamp lol"). One new thing
 * per stage: the Prism is the first zone's, this is
 * the microscopic volcano world's.
 *
 * Found on first entering Caldera Minima. It is a light
 * source: its warm glow spills into the scene (and is carried
 * into the Tiny Temple), brighter as it heats up. The blobs
 * are the readout — big blobs rise with heat, tiny beads
 * along the base count socketed Prism tiers.
 *
 * Heat 0..100: Caldera taps stoke it (award × 1.5, so a
 * reference tap ≈ +2 heat, full in ~50 taps of the ~70-tap
 * stage); it cools 1.2/sec while in the volcano/temple
 * scenes, so pausing lets it settle. Bonus: +1% award per
 * 10 heat, max +10%, stacking with the four systems and
 * upgrades in Caldera and (while the heat lasts) the Temple.
 * Heat is never gained outside Caldera. The lamp and its
 * heat persist server-side on house_journey, so a reset
 * re-hides it for a fresh find; upgrades are untouched.
 */

export const LAVA_LAMP_NAME = "Lil' Lava Lamp";
export const LAVA_HEAT_MAX = 100;
/** Heat gained per point of tap award in Caldera Minima. */
export const LAVA_HEAT_PER_AWARD = 1.5;
/** Cooling rate while in the volcano/temple scenes. */
export const LAVA_HEAT_DECAY_PER_SEC = 1.2;
/** +1% award per this much heat… */
export const LAVA_HEAT_PER_BONUS_PERCENT = 10;
/** …up to this cap. */
export const LAVA_BONUS_MAX_PERCENT = 10;

export function clampLavaHeat(heat: number): number {
  if (!Number.isFinite(heat)) return 0;
  return Math.min(LAVA_HEAT_MAX, Math.max(0, heat));
}

/** Whole-percent award bonus the lamp's current heat grants. */
export function lavaLampBonusPercent(heat: number): number {
  return Math.min(
    LAVA_BONUS_MAX_PERCENT,
    Math.floor(clampLavaHeat(heat) / LAVA_HEAT_PER_BONUS_PERCENT),
  );
}

/** Heat after one Caldera tap awarding `award` progress. */
export function lavaHeatAfterTap(heat: number, award: number): number {
  return clampLavaHeat(heat + Math.max(0, award) * LAVA_HEAT_PER_AWARD);
}

/** Heat after `seconds` of cooling in-scene. */
export function lavaHeatAfterDecay(heat: number, seconds: number): number {
  return clampLavaHeat(heat - Math.max(0, seconds) * LAVA_HEAT_DECAY_PER_SEC);
}

/**
 * Big blobs in the vessel: 3 at rest, one more per 12 heat,
 * 11 at full heat. Blob size/speed also scale with heat in
 * the UI; tiny base beads separately count upgrade tiers.
 */
export function lavaBlobCount(heat: number): number {
  return 3 + Math.floor(clampLavaHeat(heat) / 12);
}
