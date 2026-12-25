/**
 * **<vera-avatar>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The picture is the author's own `<img>`, read where it is and never made, moved or copied, so it shows before the
 * script runs and its `srcset`, `loading` and `<picture>` are the platform's. The element writes one mark onto it, and
 * renders one part of its own: the fallback (initials, or a person when there is no name), only while there is no
 * picture to show.
 *
 * **The name is announced exactly once, by whoever already has it.** An `<img>` with an `alt` names the avatar, loaded
 * or failed (the look makes a failed one transparent and leaves it in the accessibility tree), so the fallback over it
 * is `aria-hidden`; an empty `alt` says the avatar is decoration, and it stays silent. Only with no `alt` to speak does
 * the fallback take `role="img"` and the name. The role is on the fallback, never the host: an image's children are
 * presentational, and the status part's words would be lost.
 */
import { effect, html, isServer, signal, untrack } from '@verajs/core';
import { adoptOwnSheet, beginsAlone, plainStart } from '@verajs/components-utils';
import { quoted, warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { warn } from './avatar/checks.js';
import { hueOf, initialsOf } from './avatar/initials.js';
import { fallbackFor, following, hasSource, pictureOf, same, namingOf } from './avatar/picture.js';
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

/** What the host's attributes are on an element of the page's own. Its `scale` is its mark's value. */
const MARKS = [['name', 'data-vera-name'], ['shape', 'data-vera-shape'], ['fallback-delay', 'data-vera-fallback-delay'], ['data-vera-look', 'data-vera-look']] as const;

/** Development: the warnings this avatar calls for, and once for a page that the tag goes. */
const look = (host: AvatarHost): void => {
  const subject = `<${host.localName}>`;
  const scale = host.getAttribute('scale');
  warn(subject, host, host.name, 'name');
  warnOnce('avatar', subject, 'avatar-tag-goes', __DEV__ && PROSE['avatar-tag-goes'](plainStart(host, host.ownerDocument.createElement('span'), `data-vera-avatar${scale ? `=${quoted(scale)}` : ''}`, MARKS)));
};

/**
 * The setup. The host takes its mark (the sheet keys on it, never the tag), on a server too. The first render is the
 * server's: an `<img>` with a source counts as on its way, so server markup hydrates with no change, and the layout
 * effect then reads what the picture really did, before paint.
 */
export const setup = (host: AvatarHost) => {
  host.setAttribute('data-vera-avatar-host', '');
  const first = pictureOf(host);
  const begin = fallbackFor(first, first && (hasSource(first) ? 'loading' : 'failed'));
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
