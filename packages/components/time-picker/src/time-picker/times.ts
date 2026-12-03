/**
 * **Times of day as minutes after midnight: which are offered, and which is nearest.** No DOM and no clock, so it is right on
 * an engine whose time field is a text field, and its rows need no browser.
 */

const DAY = 1440;

/** `HH:MM`, with seconds and a fraction where written: what a time input's value, `min` and `max` can say. */
const TIME = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d(?:\.\d{1,3})?))?$/;

/** The minutes a time names, with a fraction for its seconds; null for any other text. */
export const minutesOf = (value: string): number | null => {
  const found = TIME.exec(value);
  return found === null ? null : +found[1]! * 60 + +found[2]! + +(found[3] ?? 0) / 60;
};

/** `HH:MM` of a whole minute, past midnight too. */
export const timeOf = (minutes: number): string => {
  const at = minutes % DAY;
  return `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`;
};

/** The minutes between two times: 30 where the text is absent or no positive number, else whole, and at least 1. */
export const intervalOf = (text: string | null): number => {
  const said = Number(text ?? '');
  return said > 0 && Number.isFinite(said) ? Math.max(1, Math.round(said)) : 30;
};

/** Whether the limits pass midnight: a `min` later than `max`, as the platform has it for a time and no other type. */
export const passesMidnight = (min: number | null, max: number | null): boolean => min !== null && max !== null && min > max;

/** Within the limits, as the platform judges it. */
export const inRange = (at: number, min: number | null, max: number | null): boolean =>
  passesMidnight(min, max) ? at >= min! || at <= max! : at >= (min ?? 0) && at <= (max ?? DAY);

/** Every `interval` minutes, counted from `from` (`min`, else midnight), up to and with `max`. Whole minutes only, each below a day's 1,440. */
export const timesBetween = (min: number | null, max: number | null, interval: number, from = min ?? 0): number[] => {
  const last = passesMidnight(min, max) ? max! + DAY : (max ?? DAY - 1);
  const times: number[] = [];
  for (let at = Math.ceil(from); at <= last; at += interval) times.push(at % DAY);
  return times;
};

/**
 * The index of the time nearest to `at`, -1 where there is none; a tie takes the earlier. `around` measures through
 * midnight, for limits that pass it: there 23:50 is nearer to 00:00 than to 23:30.
 */
export const nearestOf = (times: readonly number[], at: number, around: boolean): number => {
  let best = -1;
  let least = Infinity;
  times.forEach((time, index) => {
    let away = time - at;
    if (around && away > DAY / 2) away -= DAY;
    else if (around && away <= -DAY / 2) away += DAY;
    if (Math.abs(away) > Math.abs(least) || (Math.abs(away) === Math.abs(least) && away >= least)) return;
    best = index;
    least = away;
  });
  return best;
};
