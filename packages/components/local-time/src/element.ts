/**
 * **<vera-local-time>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the
 * `./element` entry registers nothing.
 *
 * The date is the author's own `<time>`, whose text is right with no script. The element rewrites that text and nothing
 * else, because only the reader's machine knows the reader's zone, and leaves it as it stands when it goes: the page may
 * have written its own by then, and an old one put back would be wrong.
 */
import { effect, isServer } from '@verajs/core';
import { momentOf, optionsOf, plainStart, servingText } from '@verajs/components-utils';
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { createWriter, NAMES, warnOptions, warnTime } from './local-time/text.js';

/** The tag, handed to core's `define` by `register.ts`. No declared attribute: the one observer hears the host's too. */
export const options = {
  tag: 'vera-local-time',
  /** Nothing is rendered: the `<time>` is the author's, so light slots never park it. */
  ownsChildren: true,
} as const;

/** What the observer hears, on the host and on the `<time>`. */
const HEARD = ['datetime', 'lang', ...NAMES];

/** The moment written while connected. Returns the release. */
const telling = (host: Element): (() => void) | undefined => {
  const write = createWriter();
  /** What development last checked the attributes for. */
  let warned: string | undefined;
  /** Development: the warnings this host calls for, and once for a page that the tag goes. */
  const look = (time: HTMLTimeElement | null): void => {
    const subject = `<${host.localName}>`;
    warnTime(subject, time);
    if (time === null) return;
    warnOnce('local-time', subject, 'local-time-tag-goes', __DEV__ && PROSE['local-time-tag-goes'](plainStart(host, time, 'data-vera-local-time', NAMES.map((name) => [name, `data-vera-${name}`]))));
    const now = JSON.stringify([momentOf(time.getAttribute('datetime') ?? '')?.timed, optionsOf(host, NAMES)]);
    if (warned === now) return;
    warned = now;
    warnOptions(subject, host, time);
  };
  return servingText<HTMLTimeElement>(host, 'time', HEARD, (time) => time !== null && write(host, time), __DEV__ ? look : undefined)?.release;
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
