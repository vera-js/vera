/**
 * **The `.` entry: registers <vera-toast>.** The guard runs before core's `define`: a tag another copy already holds
 * is left to it, with a development warning, so two copies on one page never throw the app down.
 */
import { define } from '@verajs/core';
import { diagnostic, SHARED } from '@verajs/shared-utils';
import { options, setup } from './element.js';
import type { ToastCloseDetail } from './toast/protocol.js';

export { toast } from './toast/toast.js';
export type { ToastCall, ToastContent, ToastHandle, ToastLook, ToastOptions, ToastUntil, ToastVariant } from './toast/toast.js';
export type { ToastCloseDetail, ToastCloseReason } from './toast/protocol.js';

if (!customElements.get(options.tag) || (__DEV__ && (customElements.get(options.tag) as unknown as Record<symbol, unknown>)[Symbol.for('vera.hot')] === true)) define(options, setup);
else if (__DEV__ && typeof console !== 'undefined')
  console.warn(diagnostic('toast', `<${options.tag}>`, 'defined-twice', __DEV__ && SHARED.definedTwice('@vera-components/toast', 'element')));

/** The class that serves the tag: the registered one, so `instanceof` tells the truth under a stand-down and under hot. */
export const element = customElements.get(options.tag);

declare global {
  /**
   * Types `document.createElement('vera-toast')`, `querySelector` and a TSX element's handlers (`e.currentTarget`).
   * Under a stand-down (another copy already holds the tag) the type is still this copy's; the two can differ by a version.
   */
  // eslint-disable-next-line no-restricted-syntax -- HTMLElementTagNameMap is the DOM library's interface; only an interface merges into it
  interface HTMLElementTagNameMap {
    'vera-toast': Parameters<typeof setup>[0];
  }
  /** Types these events for `addEventListener` on an element, the document or the window, and for a TSX handler. */
  // eslint-disable-next-line no-restricted-syntax -- GlobalEventHandlersEventMap is the DOM library's interface; only an interface merges into it
  interface GlobalEventHandlersEventMap {
    beforetoastclose: CustomEvent<ToastCloseDetail>;
    toastclose: CustomEvent<ToastCloseDetail>;
  }
}
