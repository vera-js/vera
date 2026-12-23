/**
 * **The `./oklch` entry: registers <vera-color-picker> with a second kind of area**, in place of `.`. There `space="oklch"` on an element makes its
 * area and its hue slider count in OKLCH; every other element is as with `.`, which carries none of this. Imported after the plain entry it can change
 * nothing, since the tag is taken, and development says so (`color-picker-oklch-too-late`).
 */
import { define } from '@verajs/core';
import { diagnostic, SHARED } from '@verajs/shared-utils';
import { OKLCH } from './color-picker/oklch.js';
import { HSV } from './color-picker/space.js';
import { PROSE } from './diagnostics.js';
import { BOTH, options, setupIn } from './element.js';

type Taken = CustomElementConstructor & { [BOTH]?: boolean };
const taken = customElements.get(options.tag) as Taken | undefined;
if (taken === undefined || (__DEV__ && (taken as unknown as Record<symbol, unknown>)[Symbol.for('vera.hot')] === true)) {
  define(options, setupIn((host) => (host.getAttribute('space') === 'oklch' ? OKLCH : HSV)));
  /** For the plain entry, which stands down to this one without a word. */
  if (__DEV__) (customElements.get(options.tag) as Taken)[BOTH] = true;
} else if (__DEV__ && typeof console !== 'undefined') {
  if (taken[BOTH]) console.warn(diagnostic('color-picker', `<${options.tag}>`, 'defined-twice', __DEV__ && SHARED.definedTwice('@vera-components/color-picker', 'element')));
  else console.warn(diagnostic('color-picker', `<${options.tag}>`, 'color-picker-oklch-too-late', __DEV__ && PROSE['color-picker-oklch-too-late']()));
}

/** The class that serves the tag: the registered one, so `instanceof` tells the truth under a stand-down. */
export const element = customElements.get(options.tag);

declare global {
  /** The tag of the plain entry, which a page with this one does not import. */
  // eslint-disable-next-line no-restricted-syntax -- HTMLElementTagNameMap is the DOM library's interface; only an interface merges into it
  interface HTMLElementTagNameMap {
    'vera-color-picker': HTMLElement;
  }
}
