/** **How far each star is filled**, for the tag and for an element of the page's own. */

/** As many stars as a reader counts at a glance, several times over: a `max` of a million draws no million nodes. */
const MOST = 20;

/**
 * How many tenths of each star are filled, for a value held to 0 and `max`. No value, or not a number, fills none. Where fewer
 * stars are drawn than `max` (over `MOST`, or a `max` that is no whole number), the value is scaled to them: 50 of 100 is half.
 */
export const tenths = (value: string | null, max: string | null): number[] => {
  const top = Number(max || 5) > 0 ? Number(max || 5) : 5;
  const of = Math.min(MOST, Math.max(1, Math.round(top)));
  const at = ((Number(value || 0) || 0) / top) * of;
  return Array.from({ length: of }, (_, star) => Math.round(Math.min(1, Math.max(0, at - star)) * 10));
};
