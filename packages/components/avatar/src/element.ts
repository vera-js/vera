/**
 * **<vera-avatar>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The image is the author's own `<img>`, read where it is and never made, moved or copied, so it shows before the
 * script runs and its `srcset`, `loading` and `<picture>` are the platform's. The element writes one mark onto it, and
 * renders one part of its own: the fallback (initials, or a person when there is no name), only while there is no
 * image to show.
 *
 * **The name is announced exactly once, by whoever already has it.** An `<img>` with an `alt` names the avatar, loaded
 * or failed (the look makes a failed one transparent and leaves it in the accessibility tree), so the fallback over it
 * is `aria-hidden`; an empty `alt` says the avatar is decoration, and it stays silent. Only with no `alt` to speak does
 * the fallback take `role="img"` and the name. The role is on the fallback, never the host: an image's children are
 * presentational, and the status part's words would be lost.
 */
import { effect, html, isServer, signal, untrack } from '@verajs/core';
import { adoptOwnSheet, beginsAlone } from '@verajs/components-utils';
import { warn } from './avatar/checks.js';
import { hueOf, initialsOf } from './avatar/initials.js';
import { fallbackFor, following, hasSource, imageOf, same, namingOf } from './avatar/image.js';
import { LOOK, SHEET } from './avatar/sheet.js';
import type { Fallback } from './types.js';

/** The tag and the element's declared attribute, handed to core's `define` by `register.ts`. */
export const options = {
  tag: 'vera-avatar',
  attributes: ['name'],
  /** The fallback is rendered beside the author's children, which a render never owns. */
  foreignNodes: 'preserve',
  /** The `<img>` and the status are the author's, so light slots never park them. */
  ownsChildren: true,
} as const;

/** What `define` hands the setup: the element, with its declared attribute as a prop. */
interface AvatarHost extends HTMLElement {
  name: string | null;
}

/** Development: the warnings this avatar calls for. */
const look = (host: AvatarHost): void => {
  const subject = `<${host.localName}>`;
  warn(subject, host, host.name, 'name');
};

/**
 * The setup. The host takes its mark (the sheet keys on it, never the tag), on a server too. The first render is the
 * server's: an `<img>` with a source counts as on its way, so server markup hydrates with no change, and the layout
 * effect then reads what the image really did, before paint.
 */
export const setup = (host: AvatarHost) => {
  host.setAttribute('data-vera-avatar-host', '');
  const first = imageOf(host);
  const sourced = first !== null && hasSource(first);
  /** Its mark goes out with the page, so the image has its look before the script comes, and with none. Whether a source loads only the script can tell: that mark has no state. */
  if (isServer()) first?.setAttribute('data-vera-avatar', sourced ? '' : 'failed');
  const begin = fallbackFor(first, first && (sourced ? 'loading' : 'failed'));
  /** Beside the author's nodes it begins with nothing, and the layout effect reads what to show. */
  const fallback = signal<Fallback>(isServer() || beginsAlone(host, 'fallback') ? begin : null);
  effect(
    () => {
      if (isServer()) return undefined;
      adoptOwnSheet(host, SHEET, LOOK);
      return following(host, 'fallback-delay', (next) => {
        if (!same(next, untrack(() => fallback.value))) fallback.value = next;
      });
    },
    { timing: 'layout' },
  );
  if (__DEV__)
    effect(() => {
      const win = host.ownerDocument.defaultView;
      if (isServer() || win === null) return undefined;
      /** Read a task after connect, so a framework that fills the host in its own effect has run first. */
      const timer = win.setTimeout(() => look(host), 0);
      return () => win.clearTimeout(timer);
    });
  return () => {
    const shown = fallback.value;
    if (shown === null) return null;
    const { name, speaks } = namingOf(host.name, shown);
    return html`<span data-vera-part="fallback" data-vera-avatar-fallback=${name === '' ? '' : hueOf(name)} translate="no" role=${speaks ? 'img' : null} aria-label=${speaks ? name : null} aria-hidden=${speaks ? null : 'true'}>${
      name === ''
        ? html`<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M4 20a8 6 0 0 1 16 0z"></path></svg>`
        : initialsOf(name)
    }</span>`;
  };
};
