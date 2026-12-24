/** **A `<time>` in words, kept true**, for the element, whose attributes say how, and for the plain form, whose own attributes do, under `data-vera-`. */
import { holdsMarkup, languageOf, momentOf, writeText } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { follow, formatFor, unfollow } from './clock.js';
import { DAY, dayReading, reading } from './relative.js';

/** What says how: the element, or the page's own `<time>`. */
export interface Asking extends HTMLElement {
  /** The time the page gave, in epoch milliseconds: on the element, so a move in the page keeps it. `_$`, so no build mangles it. */
  _$relativeTimeNow$?: number;
  /** Writes it again, while it is served. */
  _$relativeTimeUpdate$?: () => void;
}

/** Each may have `data-vera-` before it. */
export const NAMES = ['clock', 'threshold', 'with-title'];

/** Writes the words again: by the reader's clock, or off it (`clock="manual"`) by `now`, the page's own time. */
export const update = (from: Asking, now?: Date | number): void => {
  from._$relativeTimeNow$ = now === undefined ? NaN : new Date(now).getTime();
  from._$relativeTimeUpdate$?.();
};

/** Off the page's shared clock: the page says when, and may say what time it is. */
const isManual = (from: Element, prefix: string): boolean => from.getAttribute(`${prefix}clock`) === 'manual';
/** "false" is off on an element of the page's own: a framework writes that word for a false one. */
const isOn = (from: Element, name: string): boolean => from.hasAttribute(name) && (!name.startsWith('data-') || from.getAttribute(name) !== 'false');

/** The live regions that could speak each change of the words. */
const LIVE = '[aria-live]:not([aria-live="off"]),[role="status"],[role="alert"],[role="log"],output';

/** The threshold in days, 30 when there is none; `undefined` for one that is no number of days. */
const thresholdOf = (from: Element, prefix: string): number | undefined => {
  const written = from.getAttribute(`${prefix}threshold`)?.trim();
  if (written === undefined) return 30;
  return written !== '' && Number(written) >= 0 ? Number(written) : undefined;
};

/** Development: what is wrong with `time` and with what `from` asks. Each code is named literally at its call. */
export const warn = (subject: string, from: Element, time: HTMLTimeElement | null, prefix = ''): void => {
  const value = time?.getAttribute('datetime') ?? null;
  const moment = momentOf(value ?? '');
  if (time === null || value === null) console.warn(diagnostic('relative-time', subject, 'relative-time-no-time', __DEV__ && PROSE['relative-time-no-time']()));
  else if (moment === null) console.warn(diagnostic('relative-time', subject, 'relative-time-bad-datetime', __DEV__ && PROSE['relative-time-bad-datetime'](value)));
  else if (moment.timed && !moment.zoned) console.warn(diagnostic('relative-time', subject, 'relative-time-no-offset', __DEV__ && PROSE['relative-time-no-offset'](value)));
  if (time !== null && holdsMarkup(time)) console.warn(diagnostic('relative-time', subject, 'relative-time-markup', __DEV__ && PROSE['relative-time-markup']()));
  if (thresholdOf(from, prefix) === undefined)
    console.warn(diagnostic('relative-time', subject, 'relative-time-bad-threshold', __DEV__ && PROSE['relative-time-bad-threshold'](from.getAttribute(`${prefix}threshold`) ?? '')));
  if (from.closest(LIVE) !== null) console.warn(diagnostic('relative-time', subject, 'relative-time-live', __DEV__ && PROSE['relative-time-live']()));
};

/**
 * What writes the words of `from`: `pass` now, by the clock that is asked for, which calls `tick` when they are next due, and `stop` when they are kept no more.
 */
export const createWords = (from: Asking, tick: () => void, prefix = ''): { pass: (time: HTMLTimeElement | null) => void; stop: () => void } => {
  const doc = from.ownerDocument;
  /** The `<time>` we gave a title, and what that title was made for, so a tick builds no formatter for it. */
  let titled: Element | null = null;
  let titleFor = '';
  /** The title as we wrote it: one the page wrote over it since is the page's, and stays. */
  let written: string | null = null;
  const ours = (): boolean => titled !== null && titled.getAttribute('title') === written;
  const title = (time: Element | null, key: string, text: () => string): void => {
    if (titled !== time) {
      if (ours()) titled?.removeAttribute('title');
      titled = time;
      titleFor = '';
      written = null;
    }
    if (time === null || titleFor === key) return;
    titleFor = key;
    written = text();
    time.setAttribute('title', written);
  };

  /** Writes the words, and answers the milliseconds until they change. */
  const write = (time: HTMLTimeElement | null): number => {
    const moment = momentOf(time?.getAttribute('datetime') ?? '');
    /** A time with no offset could be hours from the truth for another zone's reader, so the author's text is better than a count. */
    if (time === null || moment === null || (moment.timed && !moment.zoned)) {
      title(null, '', String);
      return Infinity;
    }
    const language = languageOf(time);
    const { timed, at } = moment;
    /** A whole day was read as UTC and is written as UTC, so no zone moves it. */
    const timeZone = timed ? undefined : 'UTC';
    const limit = (thresholdOf(from, prefix) ?? 30) * DAY;
    const given = from._$relativeTimeNow$ ?? NaN;
    const now = Number.isNaN(given) ? new Date() : new Date(given);
    const { count, unit, next } = timed ? reading(now.getTime() - at, limit) : dayReading(at, now, limit);
    /** "yesterday" is a calendar day, so only a whole day says it: 30 hours ago can be two days back. */
    const auto = count === 0 || (!timed && unit === 'day');
    writeText(
      time,
      count === undefined ? new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone }).format(at) : formatFor(doc, language, auto).format(count, unit),
    );
    const wanted = isOn(from, `${prefix}with-title`) && (!time.hasAttribute('title') || (titled === time && ours()));
    title(wanted ? time : null, `${at}|${timed}|${language ?? ''}`, () =>
      new Intl.DateTimeFormat(language, timed ? { dateStyle: 'full', timeStyle: 'long' } : { dateStyle: 'full', timeZone }).format(at),
    );
    return next;
  };

  return {
    pass: (time) => {
      const manual = isManual(from, prefix);
      /** The shared clock takes no time from the page, and keeps none for later. */
      if (!manual) from._$relativeTimeNow$ = NaN;
      const next = write(time);
      if (next === Infinity || manual) unfollow(doc, tick);
      else follow(doc, tick, next);
    },
    stop: () => {
      unfollow(doc, tick);
      title(null, '', String);
    },
  };
};
