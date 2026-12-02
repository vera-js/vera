/**
 * **<vera-relative-time>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the
 * `./element` entry registers nothing.
 *
 * The date is the author's own `<time>`, whose text is right with no script. The element rewrites that text and nothing
 * else (a `title` only when `with-title` asks), and leaves it as it stands when it goes: the page may have written its
 * own by then, and an old one put back would be wrong.
 */
import { effect, isServer } from '@verajs/core';
import { diagnostic, holdsMarkup, languageOf, momentOf, servingText, writeText } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { follow, formatFor, unfollow } from './relative-time/clock.js';
import { DAY, dayReading, reading } from './relative-time/relative.js';

/** The tag, handed to core's `define` by `register.ts`. No declared attribute: the one observer hears the host's too. */
export const options = {
  tag: 'vera-relative-time',
  /** Nothing is rendered: the `<time>` is the author's, so light slots never park it. */
  ownsChildren: true,
} as const;

/** What the observer hears, on the host and on the `<time>`. */
const HEARD = ['datetime', 'threshold', 'with-title', 'lang'];

/** The live regions that could speak each change of the words. */
const LIVE = '[aria-live]:not([aria-live="off"]),[role="status"],[role="alert"],[role="log"],output';

/** The threshold in days, 30 when there is none; `undefined` for one that is no number of days. */
const thresholdOf = (host: Element): number | undefined => {
  const written = host.getAttribute('threshold')?.trim();
  if (written === undefined) return 30;
  return written !== '' && Number(written) >= 0 ? Number(written) : undefined;
};

/** Development: the warnings this host calls for. Each code is named literally at its call. */
const warn = (host: Element, time: HTMLTimeElement | null): void => {
  const subject = `<${host.localName}>`;
  const value = time?.getAttribute('datetime') ?? null;
  const moment = momentOf(value ?? '');
  if (time === null || value === null) console.warn(diagnostic('relative-time', subject, 'relative-time-no-time', __DEV__ && PROSE['relative-time-no-time']()));
  else if (moment === null) console.warn(diagnostic('relative-time', subject, 'relative-time-bad-datetime', __DEV__ && PROSE['relative-time-bad-datetime'](value)));
  else if (moment.timed && !moment.zoned) console.warn(diagnostic('relative-time', subject, 'relative-time-no-offset', __DEV__ && PROSE['relative-time-no-offset'](value)));
  if (time !== null && holdsMarkup(time)) console.warn(diagnostic('relative-time', subject, 'relative-time-markup', __DEV__ && PROSE['relative-time-markup']()));
  if (thresholdOf(host) === undefined)
    console.warn(diagnostic('relative-time', subject, 'relative-time-bad-threshold', __DEV__ && PROSE['relative-time-bad-threshold'](host.getAttribute('threshold') ?? '')));
  if (host.closest(LIVE) !== null) console.warn(diagnostic('relative-time', subject, 'relative-time-live', __DEV__ && PROSE['relative-time-live']()));
};

/** The words kept true while connected. Returns the release. */
const telling = (host: Element): (() => void) | undefined => {
  const doc = host.ownerDocument;
  /** The `<time>` we gave a title, and what that title was made for, so a tick builds no formatter for it. */
  let titled: Element | null = null;
  let titleFor = '';
  const title = (time: Element | null, key: string, text: () => string): void => {
    if (titled !== time) {
      titled?.removeAttribute('title');
      titled = time;
      titleFor = '';
    }
    if (time === null || titleFor === key) return;
    titleFor = key;
    time.setAttribute('title', text());
  };

  /** Writes the words, and answers the milliseconds until they change. */
  const write = (time: HTMLTimeElement | null): number => {
    const moment = momentOf(time?.getAttribute('datetime') ?? '');
    if (time === null || moment === null) {
      title(null, '', String);
      return Infinity;
    }
    const language = languageOf(time);
    const { timed, zoned } = moment;
    /** A time with no offset is on the reader's own wall: the ISO spelling without its `Z` is read that way. */
    const at = timed && !zoned ? new Date(new Date(moment.at).toISOString().slice(0, -1)).getTime() : moment.at;
    /** A whole day was read as UTC and is written as UTC, so no zone moves it. */
    const timeZone = timed ? undefined : 'UTC';
    const limit = (thresholdOf(host) ?? 30) * DAY;
    const now = new Date();
    const { count, unit, next } = timed ? reading(now.getTime() - at, limit) : dayReading(at, now, limit);
    /** "yesterday" is a calendar day, so only a whole day says it: 30 hours ago can be two days back. */
    const auto = count === 0 || (!timed && unit === 'day');
    writeText(
      time,
      count === undefined ? new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone }).format(at) : formatFor(doc, language, auto).format(count, unit),
    );
    const wanted = host.hasAttribute('with-title') && (titled === time || !time.hasAttribute('title'));
    title(wanted ? time : null, `${at}|${timed}|${language ?? ''}`, () =>
      new Intl.DateTimeFormat(language, timed ? { dateStyle: 'full', timeStyle: 'long' } : { dateStyle: 'full', timeZone }).format(at),
    );
    return next;
  };

  const tick = (): void => served?.pass();
  const served = servingText<HTMLTimeElement>(
    host,
    'time',
    HEARD,
    (time) => {
      const next = write(time);
      if (next === Infinity) unfollow(doc, tick);
      else follow(doc, tick, next);
    },
    __DEV__ ? (time) => warn(host, time) : undefined,
  );
  if (served === undefined) return undefined;
  return () => {
    served.release();
    unfollow(doc, tick);
    title(null, '', String);
  };
};

/**
 * The setup: no render (the `<time>` is the author's). One effect, before paint, so the author's date is not painted
 * first once the script is there. A server does nothing: the author's text is the page's until the reader's clock is known.
 */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(() => telling(host), { timing: 'layout' });
  return undefined;
};
