/**
 * **The `./ask` entry: registers <vera-dialog> with `dismiss="ask"`**, in place of `.`, which carries none of it. Any other dialog is as with `.`.
 * Imported after the plain entry it can change nothing, since the tag is taken, and development says so (`dialog-ask-too-late`).
 */
import { define } from '@verajs/core';
import { diagnostic, SHARED } from '@verajs/shared-utils';
import { setupAsking } from './ask.js';
import { PROSE } from './diagnostics.js';
import { ASKS, type Asks, options } from './element.js';

type Taken = CustomElementConstructor & Asks;
const taken = customElements.get(options.tag) as Taken | undefined;
if (taken === undefined || (__DEV__ && (taken as unknown as Record<symbol, unknown>)[Symbol.for('vera.hot')] === true)) {
  define(options, setupAsking);
  /** For the plain entry, which stands down to this one without a word. */
  if (__DEV__) (customElements.get(options.tag) as Taken)[ASKS] = true;
} else if (__DEV__ && typeof console !== 'undefined') {
  if (taken[ASKS]) console.warn(diagnostic('dialog', `<${options.tag}>`, 'defined-twice', __DEV__ && SHARED.definedTwice('@vera-components/dialog', 'element')));
  else console.warn(diagnostic('dialog', `<${options.tag}>`, 'dialog-ask-too-late', __DEV__ && PROSE['dialog-ask-too-late']()));
}

/** The class that serves the tag: the registered one, so `instanceof` tells the truth under a stand-down. */
export const element = customElements.get(options.tag);

declare global {
  /** The tag of the plain entry, which a page with this one does not import. */
  // eslint-disable-next-line no-restricted-syntax -- HTMLElementTagNameMap is the DOM library's interface; only an interface merges into it
  interface HTMLElementTagNameMap {
    'vera-dialog': Parameters<typeof setupAsking>[0];
  }
}
