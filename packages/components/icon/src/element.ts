/**
 * **<vera-icon>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The icon is either the user's own `<svg>` child, kept byte-identical, or a `src` rendered as `<svg><use href>` (no
 * markup is ever fetched or parsed: string → DOM is refused by construction). Its accessible role lives on the HOST, so
 * the user's markup is never written to: decorative by default (`aria-hidden`), or `role="img"` with `aria-label` when
 * `label` is set. The `<svg>` of a `src` is as large as a letter (`1em`), by attributes, so any rule of the page's sizes it; the user's own is as they wrote it.
 */
import { effect, html, isServer } from '@verajs/core';
import { diagnostic, quoted, warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { warnSource } from './icon/checks.js';
import { vet } from './icon/source.js';

/** The tag and the element's declared attributes, handed to core's `define` by `register.ts`, and ownsChildren: its child `<svg>` is the author's, so a page wiring light-DOM slots must not park it. */
export const options = { tag: 'vera-icon', attributes: ['label', 'src'], ownsChildren: true } as const;

/** What `define` hands the setup: the element, with its two declared attributes as props. */
interface IconHost extends HTMLElement {
  label: string | null;
  src: string | null;
}

/** The user's own `<svg>` child, if they wrote one (a direct child: a nested one belongs to whatever holds it). One marked as our part is ours: the server drew it, and hydration adopts it. */
const ownSvg = (host: Element) => {
  for (const child of host.children) if (child.localName === 'svg' && child.getAttribute('data-vera-part') !== 'svg') return child;
  return null;
};

/** The setup: keeps the host's role in step with `label`, and renders `src` when there is no child `<svg>`. */
export const setup = (host: IconHost) => {
  effect(() => {
    const label = host.label;
    if (label) {
      host.removeAttribute('aria-hidden');
      host.setAttribute('role', 'img');
      host.setAttribute('aria-label', label);
    } else {
      host.removeAttribute('role');
      host.removeAttribute('aria-label');
      host.setAttribute('aria-hidden', 'true');
    }
  });
  if (__DEV__ && !isServer())
    effect(() => {
      const said = host.label ? `role="img" aria-label=${quoted(host.label)}` : 'aria-hidden="true"';
      const inside = host.src ? `<use href=${quoted(host.src)}></use></svg>` : '';
      warnOnce('icon', `<${host.localName}>`, 'icon-tag-goes', __DEV__ && PROSE['icon-tag-goes'](`<svg data-vera-icon ${said}>${inside}`));
    });
  return () => {
    const src = host.src;
    if (!src) return null;
    if (ownSvg(host)) {
      if (__DEV__) console.warn(diagnostic('icon', '<vera-icon>', 'icon-two-sources', __DEV__ && PROSE['icon-two-sources']()));
      return null;
    }
    const verdict = vet(src, host.ownerDocument);
    if (verdict !== 'ok') {
      /** The author's value, quoted and capped as every diagnostic quotes one, so a hostile src prints as data. */
      if (__DEV__) warnSource(`<vera-icon src=${quoted(src)}>`, verdict);
      return null;
    }
    return html`<svg data-vera-part="svg" width="1em" height="1em" aria-hidden="true" focusable="false"><use href=${src}></use></svg>`;
  };
};
