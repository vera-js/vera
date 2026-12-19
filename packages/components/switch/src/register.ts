/**
 * **The `.` entry: registers <vera-switch>.** The guard runs before core's `define`: a tag another copy already holds
 * is left to it, with a development warning, so two copies on one page never throw the app down.
 */
import { define } from '@verajs/core';
import { diagnostic, SHARED } from '@verajs/shared-utils';
import { switchOptions, switchSetup } from './element.js';

if (!customElements.get(switchOptions.tag) || (__DEV__ && (customElements.get(switchOptions.tag) as unknown as Record<symbol, unknown>)[Symbol.for('vera.hot')] === true)) define(switchOptions, switchSetup);
else if (__DEV__ && typeof console !== 'undefined')
  console.warn(diagnostic('switch', `<${switchOptions.tag}>`, 'defined-twice', __DEV__ && SHARED.definedTwice('@vera-components/switch', 'element')));

/** The class that serves the tag: the registered one, so `instanceof` tells the truth under a stand-down and under hot. */
export const element = customElements.get(switchOptions.tag);

declare global {
  /**
   * Types `document.createElement('vera-switch')`, `querySelector` and a TSX element's handlers (`e.currentTarget`).
   * Under a stand-down (another copy already holds the tag) the type is still this copy's; the two can differ by a version.
   */
  // eslint-disable-next-line no-restricted-syntax -- HTMLElementTagNameMap is the DOM library's interface; only an interface merges into it
  interface HTMLElementTagNameMap {
    'vera-switch': Parameters<typeof switchSetup>[0];
  }
}
