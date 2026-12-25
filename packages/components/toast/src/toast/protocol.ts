/**
 * **What the region and `toast()` share, by name on the element**, so a `toast()` from one copy of this package works
 * with a region another copy serves. `_$…$` names are left alone by the minifier.
 */

/** Why a toast closed. `api` is the handle's `close()`. */
export type ToastCloseReason = 'timeout' | 'close' | 'action' | 'swipe' | 'escape' | 'api';

/** The detail of `beforetoastclose` (cancelable) and `toastclose`, both fired on the toast and bubbling. */
export type ToastCloseDetail = { reason: ToastCloseReason };

/** On the region: closes one of its toasts. */
export const CLOSE = '_$veraToastClose$';

/** On a node `toast()` made: the only ones the region removes. */
export const MADE = 'data-vera-toast-made';

/** On each toast, the region's word for where it is: `waiting`, `shown`, `leaving` or `closed`. */
export const STATE = 'data-vera-toast-state';

/** The region, with what a toast in it is closed by. */
export type ToastRegion = HTMLElement & { [CLOSE]?: (toast: Element, reason: ToastCloseReason) => void };
