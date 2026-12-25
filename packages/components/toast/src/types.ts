/** The types that more than one file of the package uses, or that it gives out. */

/** Why a toast closed. `api` is the handle's `close()`. */
export type ToastCloseReason = 'timeout' | 'close' | 'action' | 'swipe' | 'escape' | 'api';

/** The detail of `beforetoastclose` (cancelable) and `toastclose`, both fired on the toast and bubbling. */
export type ToastCloseDetail = { reason: ToastCloseReason };

/**
 * The four the look colors, or a preset of yours: any other name is written as `data-variant` and colored by one rule of
 * yours setting `--vera-toast-accent` (`(string & {})` keeps the four in an editor's completions).
 */
export type ToastVariant = 'neutral' | 'success' | 'warning' | 'danger' | (string & {});

/** What a toast says: text, or a node of the caller's own. */
export type ToastContent = string | Node;

/** How a toast looks, and how long it stays. */
export type ToastLook = {
  variant?: ToastVariant;
  /** Milliseconds, or `Infinity` to stay. Default: until answered with an action, else the region's, else by the text's length. */
  duration?: number;
};

/** A toast that stays while `until` is pending and then says how it ended. */
export type ToastUntil<T> = {
  until: PromiseLike<T>;
  /** Without it, the toast closes when `until` is fulfilled. */
  done?: string | ((value: T) => ToastContent);
  /** Without it, the region's `failed-label`. */
  failed?: string | ((error: unknown) => ToastContent);
};

/** A toast in the page's hands. */
export type ToastHandle = {
  /** New content, look and time. Does nothing once the toast is closing. */
  update: (content: ToastContent, look?: ToastLook) => void;
  close: () => void;
};

/** The options of `toast()`. */
export interface ToastOptions extends ToastLook {
  /** An action button's text. The toast then stays until it is answered, unless `duration` says otherwise. */
  action?: string;
  /** Called on the action's click, before the toast closes. `event.preventDefault()` keeps it open. */
  onAction?: (event: MouseEvent) => void;
  /** Called once the toast has closed. */
  onClose?: (reason: ToastCloseReason) => void;
  /** A second `toast()` with the same id updates the first one's message, look and time while it is up. */
  id?: string;
  /** `assertive` interrupts the user: for errors that block them. Default `polite`. */
  politeness?: 'polite' | 'assertive';
  /** The region to use. Default: the one in the topmost modal, else the document's, else one made on `body`. */
  in?: Element;
}

/** `toast()`'s signature, without `with`: what a preset hands back. */
export type ToastCall = <T = unknown>(content: ToastContent, options?: ToastOptions & (ToastUntil<T> | { until?: undefined })) => ToastHandle;
