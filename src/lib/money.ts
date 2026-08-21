/**
 * Money-safe helpers (money spec §41 — never use floating point for
 * amounts). Every financial model stores `amount`/`value`/`balance` as an
 * integer in **minor units** (e.g. paisa/cents: NPR 500.00 → 50000). These
 * helpers are the only place that converts between that and the major-unit
 * number a form field or a chat message deals in.
 */

const MINOR_PER_MAJOR = 100;

/** Major-unit number (e.g. 500 or 500.5) → minor-unit integer (50000 / 50050). */
export function toMinor(major: number): number {
  return Math.round(major * MINOR_PER_MAJOR);
}

/** Minor-unit integer → major-unit number, safe for display/math (e.g. 50000 → 500). */
export function fromMinor(minor: number): number {
  return minor / MINOR_PER_MAJOR;
}

/** Locale-formatted "NPR 32,450" (or with decimals if the amount has minor-unit change). */
export function formatMoney(minor: number, currency = "NPR"): string {
  const major = fromMinor(minor);
  const hasCents = !Number.isInteger(major);
  const formatted = major.toLocaleString(undefined, {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return `${currency} ${formatted}`;
}

/**
 * Percentage of `numerator` over `denominator`, rounded to the nearest
 * whole percent. Guards the zero-denominator case (money spec §18/§41 —
 * "handle zero-investment cases safely") by returning 0 instead of NaN/Infinity.
 */
export function safePercent(numerator: number, denominator: number): number {
  if (!denominator) return 0;
  return Math.round((numerator / denominator) * 100);
}

/** Investment/goal return math shares this exact zero-guarded shape. */
export function safeDivide(numerator: number, denominator: number): number {
  if (!denominator) return 0;
  return numerator / denominator;
}
