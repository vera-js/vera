/**
 * **Which words a moment takes now, and how long they stay true: pure.** The clock and the zone come in as arguments,
 * so the whole ladder is checked without waiting.
 */

/** The words: a count of a unit for `Intl.RelativeTimeFormat`, or the date itself; and the milliseconds until they change. */
type Reading = {
  /** Negative is past. Absent: past the threshold, so the date shows. */
  count: number | undefined;
  unit: Intl.RelativeTimeFormatUnit;
  /** `Infinity`: never again. */
  next: number;
};

export const DAY = 86_400_000;

/** Each unit's length and the count at which the next takes over. Days go to 30, so the default threshold never says "1 month". */
const LADDER: [Intl.RelativeTimeFormatUnit, number, number][] = [
  ['minute', 60_000, 60],
  ['hour', 3_600_000, 24],
  ['day', DAY, 31],
  ['month', 30.4375 * DAY, 12],
  ['year', 365.25 * DAY, Infinity],
];

/**
 * `since` is milliseconds since the moment, negative while it is ahead. A count is rounded to the nearest, the same rule
 * both ways, so a deadline set for three hours ahead reads "in 3 hours" and not "in 2". There are no seconds: a text
 * that changes every second distracts (and WCAG 2.2.2 asks for a way to stop it), so under half a minute it is "now".
 */
export const reading = (since: number, limit: number): Reading => {
  const away = Math.abs(since);
  const past = since >= 0;
  if (away >= limit) return { count: undefined, unit: 'second', next: past || limit === 0 ? Infinity : away - limit + 1 };
  /** Where this unit took over from the one below: the text changes there when a future moment comes closer. */
  let floor = 0;
  for (const [unit, size, cap] of LADDER) {
    const count = Math.round(away / size);
    if (count < cap) {
      const until = (count + 0.5) * size;
      let next = Math.min(until, limit) - away;
      if (!past) next = count === 0 ? away + Math.min(until, limit) : away - Math.max((count - 0.5) * size, floor) + 1;
      return { count: past ? -count : count, unit: count === 0 ? 'second' : unit, next: Math.ceil(next) };
    }
    floor = (cap - 0.5) * size;
  }
  /** Not reached: the last unit has no cap. */
  return { count: undefined, unit: 'second', next: Infinity };
};

/**
 * A whole day, which has no hour to count from: the difference is in the reader's calendar days, and changes at their
 * midnight. `day` is the date's midnight read as UTC, `now` the reader's clock.
 */
export const dayReading = (day: number, now: Date, limit: number): Reading => {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const since = today - day;
  const read = reading(since, limit);
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime();
  return { count: read.count, unit: since === 0 ? 'day' : read.unit, next: read.next === Infinity ? Infinity : midnight };
};
