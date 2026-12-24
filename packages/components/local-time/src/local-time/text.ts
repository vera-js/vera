/** **The moment as the reader's text**, for the element, whose attributes say how, and for the plain form, whose own attributes do, under `data-vera-`. */
import { holdsMarkup, languageOf, momentOf, optionsOf, standing, writeText } from '@verajs/components-utils';
import type { IntlOptions, Moment } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';

/** The attributes that say which parts of the date show, and those of the time of day. */
const DATE = ['date-style', 'weekday', 'year', 'month', 'day'];
const TIME = ['time-style', 'hour', 'minute', 'second', 'time-zone-name'];
/** Those that say how, whatever shows. */
const HOW = ['time-zone', 'hour-cycle'];

export const NAMES = [...DATE, ...TIME, ...HOW];

const formatter = (language: string | undefined, given: IntlOptions): Intl.DateTimeFormat => new Intl.DateTimeFormat(language, given as Intl.DateTimeFormatOptions);

/** A whole day has no time of day to show, so those attributes are not asked of it. */
const given = (from: Element, prefix: string, moment: Moment): IntlOptions => optionsOf(from, moment.timed ? NAMES : DATE, prefix);

/** The date, and the time of day if there is one, when no attribute says which parts show. */
const DAY: IntlOptions = { year: 'numeric', month: 'short', day: 'numeric' };
const CLOCK: IntlOptions = { hour: 'numeric', minute: '2-digit' };

/** The formatter for what stands of the attributes, in the zone the moment calls for. */
const formatFor = (language: string | undefined, moment: Moment, options: IntlOptions): Intl.DateTimeFormat => {
  const kept = { ...standing((each) => formatter(language, each), options) };
  if (!Object.keys(kept).some((name) => !/^(?:timeZone|timeZoneName|hourCycle)$/.test(name))) Object.assign(kept, DAY, moment.timed ? CLOCK : {});
  /**
   * Read as UTC, so written as UTC: a whole day, and a time that names no zone, are never moved by one. And no zone is named,
   * which the long and full time styles do too.
   */
  if (!moment.zoned) {
    kept.timeZone = 'UTC';
    delete kept.timeZoneName;
    if (kept.timeStyle === 'long' || kept.timeStyle === 'full') kept.timeStyle = 'medium';
  }
  return formatter(language, kept);
};

/** Writes the moment of a `<time>` as `from` asks. The last formatter is kept, and what it was made for: those in one list are nearly always asked for alike. */
export const createWriter = (prefix = ''): ((from: Element, time: HTMLTimeElement) => void) => {
  let format: Intl.DateTimeFormat | undefined;
  let key = '';
  return (from, time) => {
    const moment = momentOf(time.getAttribute('datetime') ?? '');
    if (moment === null) return;
    const language = languageOf(time);
    const asked = given(from, prefix, moment);
    const now = JSON.stringify([language, moment.zoned, moment.timed, asked]);
    if (format === undefined || key !== now) {
      format = formatFor(language, moment, asked);
      key = now;
    }
    writeText(time, format.format(moment.at));
  };
};

/** Development: what is wrong with `time`. Each code is named literally at its call. */
export const warnTime = (subject: string, time: HTMLTimeElement | null): void => {
  const value = time?.getAttribute('datetime') ?? null;
  const moment = momentOf(value ?? '');
  if (time === null || value === null) console.warn(diagnostic('local-time', subject, 'local-time-no-time', __DEV__ && PROSE['local-time-no-time']()));
  else if (moment === null) console.warn(diagnostic('local-time', subject, 'local-time-bad-datetime', __DEV__ && PROSE['local-time-bad-datetime'](value)));
  else if (moment.timed && !moment.zoned) console.warn(diagnostic('local-time', subject, 'local-time-no-offset', __DEV__ && PROSE['local-time-no-offset'](value)));
  if (time !== null && holdsMarkup(time)) console.warn(diagnostic('local-time', subject, 'local-time-markup', __DEV__ && PROSE['local-time-markup']()));
};
/** Development: what `from` asks that Intl refuses, of a moment that can be read. */
export const warnOptions = (subject: string, from: Element, time: HTMLTimeElement, prefix = ''): void => {
  const moment = momentOf(time.getAttribute('datetime') ?? '');
  if (moment === null) return;
  standing((each) => formatter(undefined, each), given(from, prefix, moment), (name, refused) =>
    console.warn(diagnostic('local-time', subject, 'local-time-bad-option', __DEV__ && PROSE['local-time-bad-option'](prefix + name, refused))),
  );
};
