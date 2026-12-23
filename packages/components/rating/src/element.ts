/**
 * **<vera-rating>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's words ("3.7 out of 5") stay the content: a screen reader, a translation and a page with no script have them.
 * The element adds the stars, one `aria-hidden` part, so nothing is said twice and it needs no role and no name.
 */
import { effect, html, isServer, signal } from '@verajs/core';
import { adoptOwnSheet, beginsAlone } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { LOOK, SHEET, WORKS } from './rating/sheet.js';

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

/** As many stars as a reader counts at a glance, several times over: a `max` of a million draws no million nodes. */
const MOST = 20;

/**
 * How many tenths of each star are filled, for a value held to 0 and `max`. No value, or not a number, fills none. Where fewer
 * stars are drawn than `max` (over `MOST`, or a `max` that is no whole number), the value is scaled to them: 50 of 100 is half.
 */
export const tenths = (value: string | null, max: string | null): number[] => {
  const top = Number(max || 5) > 0 ? Number(max || 5) : 5;
  const of = Math.min(MOST, Math.max(1, Math.round(top)));
  const at = ((Number(value || 0) || 0) / top) * of;
  return Array.from({ length: of }, (_, star) => Math.round(Math.min(1, Math.max(0, at - star)) * 10));
};

/** Development: what the markup lacks. Each code is named literally at its call. */
const warn = (host: RatingHost): void => {
  const subject = `<${host.localName}>`;
  if (host.closest('[aria-hidden="true"]') === null && !host.textContent?.trim())
    console.warn(diagnostic('rating', subject, 'rating-no-text', __DEV__ && PROSE['rating-no-text']()));
  if (!host.value || Number.isNaN(Number(host.value)))
    console.warn(diagnostic('rating', subject, 'rating-no-value', __DEV__ && PROSE['rating-no-value']()));
};

/** The setup: the mark the look keys on (on a server too), the sheet before paint, and the stars. */
export const setup = (host: RatingHost) => {
  host.setAttribute('data-vera-rating', '');
  /** Beside the author's words the stars come just after the first render, before paint. */
  const drawn = signal(isServer() || beginsAlone(host, 'stars'));
  effect(
    () => {
      if (isServer()) return;
      adoptOwnSheet(host, SHEET, LOOK, WORKS);
      drawn.value = true;
    },
    { timing: 'layout' },
  );
  if (__DEV__)
    effect(() => {
      const win = host.ownerDocument.defaultView;
      if (isServer() || win === null) return undefined;
      /** A task after connect, so a framework that fills the host in its own effect has run. */
      const timer = win.setTimeout(() => warn(host), 0);
      return () => win.clearTimeout(timer);
    });
  return () => drawn.value ? html`<span data-vera-part="stars" data-vera-rating-stars="" aria-hidden="true">${tenths(host.value, host.max).map((fill) => html`<i data-fill=${fill}></i>`)}</span>` : null;
};
