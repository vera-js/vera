/**
 * **The `.` entry: registers <vera-command-palette>.** The guard runs before core's `define`: a tag another copy already holds
 * is left to it, with a development warning, so two copies on one page never throw the app down.
 */
import { define } from '@verajs/core';
import { diagnostic, SHARED } from '@verajs/shared-utils';
import { options, setup } from './element.js';
import type { CommandDetail } from './element.js';

if (!customElements.get(options.tag) || (__DEV__ && (customElements.get(options.tag) as unknown as Record<symbol, unknown>)[Symbol.for('vera.hot')] === true)) define(options, setup);
else if (__DEV__ && typeof console !== 'undefined')
  console.warn(diagnostic('command-palette', `<${options.tag}>`, 'defined-twice', __DEV__ && SHARED.definedTwice('@vera-components/command-palette', 'element')));

/** The class that serves the tag: the registered one, so `instanceof` tells the truth under a stand-down and under hot. */
export const element = customElements.get(options.tag);

declare global {
  /**
   * Types `document.createElement('vera-command-palette')`, `querySelector` and a TSX element's handlers (`e.currentTarget`).
   * Under a stand-down (another copy already holds the tag) the type is still this copy's; the two can differ by a version.
   */
  // eslint-disable-next-line no-restricted-syntax -- HTMLElementTagNameMap is the DOM library's interface; only an interface merges into it
  interface HTMLElementTagNameMap {
    /** `'~events'` is type-only, for a TSX `onBeforecommand`: a name an app, or the platform beside its own `command`, may use, so it is not claimed globally. */
    'vera-command-palette': Parameters<typeof setup>[0] & { show(): void; readonly '~events'?: { beforecommand: CustomEvent<CommandDetail> } };
  }
}
