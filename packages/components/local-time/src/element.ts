/**
 * **<vera-local-time>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the
 * `./element` entry registers nothing.
 *
 * The date is the author's own `<time>`, whose text is right with no script. The element rewrites that text and nothing
 * else, because only the reader's machine knows the reader's zone, and leaves it as it stands when it goes: the page may
 * have written its own by then, and an old one put back would be wrong.
 */
import { effect, isServer } from '@verajs/core';
import { holdsMarkup, languageOf, momentOf, optionsOf, servingText, standing, writeText } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import type { IntlOptions, Moment } from '@verajs/components-utils';
import { PROSE } from './diagnostics.js';

/** The tag, handed to core's `define` by `register.ts`. No declared attribute: the one observer hears the host's too. */
export const options = {
  tag: 'vera-local-time',
  /** Nothing is rendered: the `<time>` is the author's, so light slots never park it. */
  ownsChildren: true,
} as const;

/** The attributes that say which parts of the date show, and those of the time of day. */
const DATE = ['date-style', 'weekday', 'year', 'month', 'day'];
const TIME = ['time-style', 'hour', 'minute', 'second', 'time-zone-name'];
/** Those that say how, whatever shows. */
const HOW = ['time-zone', 'hour-cycle'];

/** What the observer hears, on the host and on the `<time>`. */
const HEARD = ['datetime', 'lang', ...DATE, ...TIME, ...HOW];

const formatter = (language: string | undefined, given: IntlOptions): Intl.DateTimeFormat => new Intl.DateTimeFormat(language, given as Intl.DateTimeFormatOptions);

/** A whole day has no time of day to show, so those attributes are not asked of it. */
const given = (host: Element, moment: Moment): IntlOptions => optionsOf(host, moment.timed ? [...DATE, ...TIME, ...HOW] : DATE);

/** The date, and the time of day if there is one, when no attribute says which parts show. */
const DAY: IntlOptions = { year: 'numeric', month: 'short', day: 'numeric' };
const CLOCK: IntlOptions = { hour: 'numeric', minute: '2-digit' };

/** The formatter for what stands of the host's attributes, in the zone the moment calls for. */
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

/** The moment written while connected. Returns the release. */
const telling = (host: Element): (() => void) | undefined => {
  /** The last formatter, and what it was made for; and what development last warned about the attributes for. */
  let format: Intl.DateTimeFormat | undefined;
  let key = '';
  let warned = '';

  /** Development: the warnings this host calls for. Each code is named literally at its call. */
  const warn = (time: HTMLTimeElement | null): void => {
    const subject = `<${host.localName}>`;
    const value = time?.getAttribute('datetime') ?? null;
    const moment = momentOf(value ?? '');
    if (time === null || value === null) console.warn(diagnostic('local-time', subject, 'local-time-no-time', __DEV__ && PROSE['local-time-no-time']()));
    else if (moment === null) console.warn(diagnostic('local-time', subject, 'local-time-bad-datetime', __DEV__ && PROSE['local-time-bad-datetime'](value)));
    else if (moment.timed && !moment.zoned) console.warn(diagnostic('local-time', subject, 'local-time-no-offset', __DEV__ && PROSE['local-time-no-offset'](value)));
    if (time !== null && holdsMarkup(time)) console.warn(diagnostic('local-time', subject, 'local-time-markup', __DEV__ && PROSE['local-time-markup']()));
    if (moment === null || warned === key) return;
    warned = key;
    standing((each) => formatter(undefined, each), given(host, moment), (name, refused) =>
      console.warn(diagnostic('local-time', subject, 'local-time-bad-option', __DEV__ && PROSE['local-time-bad-option'](name, refused))),
    );
  };

  const served = servingText<HTMLTimeElement>(
    host,
    'time',
    HEARD,
    (time) => {
      const moment = momentOf(time?.getAttribute('datetime') ?? '');
      if (time === null || moment === null) return;
      const language = languageOf(time);
      const asked = given(host, moment);
      const now = JSON.stringify([language, moment.zoned, moment.timed, asked]);
      if (format === undefined || key !== now) {
        format = formatFor(language, moment, asked);
        key = now;
      }
      writeText(time, format.format(moment.at));
    },
    __DEV__ ? warn : undefined,
  );
  return served?.release;
};

/**
 * The setup: no render (the `<time>` is the author's). One effect, before paint, so the author's text is not painted
 * first once the script is there. A server does nothing: it does not know the reader's zone.
 */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(() => telling(host), { timing: 'layout' });
  return undefined;
};
