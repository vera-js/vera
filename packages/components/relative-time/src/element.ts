/**
 * **<vera-relative-time>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the
 * `./element` entry registers nothing.
 *
 * The date is the author's own `<time>`, whose text is right with no script. The element rewrites that text and nothing
 * else (a `title` only when `with-title` asks), and leaves it as it stands when it goes: the page may have written its
 * own by then, and an old one put back would be wrong.
 */
import { effect, isServer } from '@verajs/core';
import { plainStart, servingText } from '@verajs/components-utils';
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { createWords, NAMES, update, warn } from './relative-time/words.js';
import type { Asking } from './types.js';
export type { Asking as RelativeTimeHost } from './types.js';

/** The tag, handed to core's `define` by `register.ts`. No declared attribute: the one observer hears the host's too. */
export const options = {
  tag: 'vera-relative-time',
  /** Nothing is rendered: the `<time>` is the author's, so light slots never park it. */
  ownsChildren: true,
  methods: {
    /** Writes the words again: by the reader's clock, or with `clock="manual"` by `now`, the page's own time. */
    update(this: Asking, now?: Date | number): void {
      update(this, now);
    },
  },
} as const;

/** What `define` hands the setup. */

/** What the observer hears, on the host and on the `<time>`. */
const HEARD = ['datetime', 'lang', ...NAMES];

/** Development: the warnings this host calls for, and once for a page that the tag goes. */
const look = (host: Element, time: HTMLTimeElement | null): void => {
  const subject = `<${host.localName}>`;
  warn(subject, host, time);
  if (time !== null) warnOnce('relative-time', subject, 'relative-time-tag-goes', __DEV__ && PROSE['relative-time-tag-goes'](plainStart(host, time, 'data-vera-relative-time', NAMES.map((name) => [name, `data-vera-${name}`]))));
};

/** The words kept true while connected. Returns the release. */
const telling = (host: Asking): (() => void) | undefined => {
  const words = createWords(host, () => served?.pass());
  const served = servingText<HTMLTimeElement>(host, 'time', HEARD, words.pass, __DEV__ ? (time) => look(host, time) : undefined);
  if (served === undefined) return undefined;
  host._$relativeTimeUpdate$ = served.pass;
  return () => {
    host._$relativeTimeUpdate$ = undefined;
    served.release();
    words.stop();
  };
};

/**
 * The setup: no render (the `<time>` is the author's). One effect, before paint, so the author's date is not painted
 * first once the script is there. A server does nothing: the author's text is the page's until the reader's clock is known.
 */
export const setup = (host: Asking) => {
  if (isServer()) return undefined;
  effect(() => telling(host), { timing: 'layout' });
  return undefined;
};
