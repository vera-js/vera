/**
 * **<vera-format-number>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the
 * `./element` entry registers nothing.
 *
 * The number is the author's own `<data value>`, whose text is right with no script. The element rewrites that text and
 * nothing else, and leaves it as it stands when it goes: the page may have written its own by then, and an old one put
 * back would be wrong.
 */
import { effect, isServer } from '@verajs/core';
import { optionsOf, plainStart, servingText } from '@verajs/components-utils';
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { createWriter, NAMES, warnData, warnOptions } from './format-number/text.js';

/** The tag, handed to core's `define` by `register.ts`. No declared attribute: the one observer hears the host's too. */
export const options = {
  tag: 'vera-format-number',
  /** Nothing is rendered: the `<data>` is the author's, so light slots never park it. */
  ownsChildren: true,
} as const;

/** What the observer hears, on the host and on the `<data>`. */
const HEARD = ['value', 'lang', ...NAMES];

/** The number written while connected. Returns the release. */
const telling = (host: Element): (() => void) | undefined => {
  const write = createWriter();
  /** The attributes development last checked. */
  let warned: string | undefined;
  /** Development: the warnings this host calls for, and once for a page that the tag goes. */
  const look = (data: HTMLDataElement | null): void => {
    const subject = `<${host.localName}>`;
    warnData(subject, data);
    if (data !== null) warnOnce('format-number', subject, 'format-number-tag-goes', __DEV__ && PROSE['format-number-tag-goes'](plainStart(host, data, 'data-vera-format-number', NAMES.map((name) => [name, `data-vera-${name}`]))));
    const now = JSON.stringify(optionsOf(host, NAMES));
    if (warned === now) return;
    warned = now;
    warnOptions(subject, host);
  };
  return servingText<HTMLDataElement>(host, 'data', HEARD, (data) => data !== null && write(host, data), __DEV__ ? look : undefined)?.release;
};

/**
 * The setup: no render (the `<data>` is the author's). One effect, before paint, so the plain number is not painted
 * first once the script is there. A server does nothing: what it has already formatted shows.
 */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(() => telling(host), { timing: 'layout' });
  return undefined;
};
