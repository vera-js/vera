import type { Moment } from './types.js';

const SPELLING = /^([1-9]\d{3})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d)(?:\.(\d+))?)?(Z|[+-]\d\d:?\d\d)?)?$/;

/**
 * **HTML's dates and date-times, and nothing else**, else `null`. Never `Date.parse`: it reads a date alone as midnight
 * UTC (the day before, west of Greenwich), rolls February 30 into March on some engines, and reads other spellings as
 * each engine likes. Years before 1000 are refused (`Date.UTC` reads 0 to 99 as 1900 and on).
 */
export const momentOf = (value: string): Moment | null => {
  const found = SPELLING.exec(value.trim());
  if (found === null) return null;
  const [, year, month, day, hour, minute = 0, second = 0, fraction = 0, offset] = found;
  const midnight = Date.UTC(+year, +month - 1, +day);
  /** A day or month that does not exist rolls over, so the date no longer reads back as written. */
  if (new Date(midnight).toISOString().slice(0, 10) !== `${year}-${month}-${day}`) return null;
  if (+(hour ?? 0) > 23 || +minute > 59 || +second > 59) return null;
  let at = midnight + (+(hour ?? 0) * 3600 + +minute * 60 + +second) * 1000 + Math.trunc(+`0.${fraction}` * 1000);
  if (offset !== undefined && offset !== 'Z') {
    /** HTML's offsets end at 23:59. */
    if (+offset.slice(1, 3) > 23 || +offset.slice(-2) > 59) return null;
    const minutes = +offset.slice(1, 3) * 60 + +offset.slice(-2);
    at -= (offset[0] === '-' ? -minutes : minutes) * 60_000;
  }
  return { at, zoned: offset !== undefined, timed: hour !== undefined };
};
