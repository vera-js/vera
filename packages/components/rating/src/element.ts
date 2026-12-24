/**
 * **<vera-rating>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's words ("3.7 out of 5") stay the content: a screen reader, a translation and a page with no script have them.
 * The element adds the stars, one `aria-hidden` part, so nothing is said twice and it needs no role and no name.
 */
import { effect, html, isServer, signal } from '@verajs/core';
import { adoptOwnSheet, beginsAlone, plainStart } from '@verajs/components-utils';
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { warn } from './rating/checks.js';
import { RULES, SHEET } from './rating/sheet.js';
import { tenths } from './rating/tenths.js';

/** The tag and the element's declared attributes, handed to core's `define` by `register.ts`. */
export const options = {
  tag: 'vera-rating',
  attributes: ['value', 'max'],
  /** The stars are rendered beside the author's words, which a render never owns. */
  foreignNodes: 'preserve',
  ownsChildren: true,
} as const;

interface RatingHost extends HTMLElement {
  value: string | null;
  max: string | null;
}

/** What the host's attributes are on an element of the page's own. */
const MARKS = [['value', 'data-vera-value'], ['max', 'data-vera-max'], ['data-vera-look', 'data-vera-look']] as const;

/** Development: what the markup lacks, and once for a page that the tag goes. */
const look = (host: RatingHost): void => {
  const subject = `<${host.localName}>`;
  warn(subject, host, host.value, 'value');
  warnOnce('rating', subject, 'rating-tag-goes', __DEV__ && PROSE['rating-tag-goes'](plainStart(host, host.ownerDocument.createElement('span'), 'data-vera-rating', MARKS)));
};

/** The setup: the mark the look keys on (on a server too), the sheet before paint, and the stars. */
export const setup = (host: RatingHost) => {
  host.setAttribute('data-vera-rating', '');
  /** Beside the author's words the stars come just after the first render, before paint. */
  const drawn = signal(isServer() || beginsAlone(host, 'stars'));
  effect(
    () => {
      if (isServer()) return;
      adoptOwnSheet(host, SHEET, RULES);
      drawn.value = true;
    },
    { timing: 'layout' },
  );
  if (__DEV__)
    effect(() => {
      const win = host.ownerDocument.defaultView;
      if (isServer() || win === null) return undefined;
      /** A task after connect, so a framework that fills the host in its own effect has run. */
      const timer = win.setTimeout(() => look(host), 0);
      return () => win.clearTimeout(timer);
    });
  return () => drawn.value ? html`<span data-vera-part="stars" data-vera-rating-stars="" aria-hidden="true">${tenths(host.value, host.max).map((fill) => html`<i data-fill=${fill}></i>`)}</span>` : null;
};
