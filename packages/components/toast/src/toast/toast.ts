/**
 * **`toast()`: builds a toast and puts it in a region.** It only appends a child: everything after that is the region's,
 * as for a child the server or a framework wrote. Text is written as text, never as markup.
 */
import { REGION, topModal } from './dom.js';
import { CLOSE, MADE, STATE } from './protocol.js';
import type { ToastCloseDetail, ToastCloseReason, ToastRegion } from './protocol.js';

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

/** The options of `toast()`. */
export type ToastOptions = ToastLook & {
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

const FAILED = 'Something went wrong';

/** On a server there is nobody to show it to: nothing happens, and the handle does nothing. */
const NOWHERE: ToastHandle = { update: () => {}, close: () => {} };

/** The topmost modal's own region, else the document's first one outside any dialog, else a new one on `body`. */
const regionIn = (doc: Document): ToastRegion => {
  const inModal = topModal(doc)?.querySelector<ToastRegion>(`[${REGION}]`);
  if (inModal != null) return inModal;
  for (const region of doc.querySelectorAll<ToastRegion>(`[${REGION}]`)) if (region.closest('dialog') === null) return region;
  const made = doc.createElement('vera-toast') as ToastRegion;
  doc.body.append(made);
  return made;
};

const isUp = (region: Element, toast: Element): boolean => toast.parentNode === region && toast.getAttribute(STATE) !== 'leaving';

const dress = (toast: Element, { variant, duration }: ToastLook): void => {
  if (variant !== undefined) toast.setAttribute('data-variant', variant);
  if (duration === undefined) toast.removeAttribute('data-duration');
  else toast.setAttribute('data-duration', duration === Infinity ? 'none' : String(duration));
};

const button = (doc: Document, part: 'action' | 'close'): HTMLButtonElement => {
  const made = doc.createElement('button');
  made.type = 'button';
  made.setAttribute('data-vera-part', part);
  return made;
};

/** The toast's node: its message, its action where one is asked for, and its close button. */
const build = (doc: Document, region: Element, content: ToastContent, options: ToastOptions): HTMLElement => {
  const made = doc.createElement('div');
  made.setAttribute(MADE, '');
  if (options.id !== undefined) made.setAttribute('data-toast-id', options.id);
  if (options.politeness !== undefined) made.setAttribute('data-politeness', options.politeness);
  const message = doc.createElement('div');
  message.setAttribute('data-vera-part', 'message');
  message.append(content);
  made.append(message);
  if (options.action !== undefined) {
    const action = button(doc, 'action');
    action.textContent = options.action;
    if (options.onAction !== undefined) action.addEventListener('click', options.onAction);
    made.append(action);
  }
  const close = button(doc, 'close');
  close.setAttribute('aria-label', region.getAttribute('close-label') ?? 'Close');
  close.textContent = '×';
  made.append(close);
  const { onClose } = options;
  if (onClose !== undefined) made.addEventListener('toastclose', (event) => onClose((event as CustomEvent<ToastCloseDetail>).detail.reason));
  return made;
};

export const toast = <T = unknown>(content: ToastContent, options: ToastOptions & (ToastUntil<T> | { until?: undefined }) = {}): ToastHandle => {
  if (typeof document === 'undefined') return NOWHERE;
  const doc = options.in?.ownerDocument ?? document;
  const region = (options.in as ToastRegion | undefined) ?? regionIn(doc);
  /** Pending, it stays until the promise settles. */
  const duration = options.until === undefined ? options.duration : Infinity;
  const look: ToastLook = { ...(options.variant === undefined ? {} : { variant: options.variant }), ...(duration === undefined ? {} : { duration }) };

  let found: Element | undefined;
  if (options.id !== undefined)
    for (const child of region.children) if (child.getAttribute('data-toast-id') === options.id && isUp(region, child)) found = child;
  const node = found ?? build(doc, region, content, options);
  const handle: ToastHandle = {
    update: (next, nextLook = {}) => {
      if (!isUp(region, node)) return;
      dress(node, nextLook);
      node.querySelector('[data-vera-part="message"]')?.replaceChildren(next);
    },
    close: () => region[CLOSE]?.(node, 'api'),
  };
  if (found === undefined) {
    dress(node, look);
    region.append(node);
  } else handle.update(content, look);

  if (options.until !== undefined) {
    const { until, done, failed } = options;
    until.then(
      (value) => {
        if (done === undefined) handle.close();
        else handle.update(typeof done === 'function' ? done(value) : done, { variant: 'success' });
      },
      (error: unknown) => {
        const text = typeof failed === 'function' ? failed(error) : (failed ?? region.getAttribute('failed-label') ?? FAILED);
        /** Closed by the user while it was pending: a failure is still news, so it is a toast of its own. */
        if (isUp(region, node)) handle.update(text, { variant: 'danger' });
        else toast(text, { variant: 'danger', ...(options.in === undefined ? {} : { in: options.in }) });
      },
    );
  }
  return handle;
};

/** `toast()`'s signature, without `with`: what a preset hands back. */
export type ToastCall = <T = unknown>(content: ToastContent, options?: ToastOptions & (ToastUntil<T> | { until?: undefined })) => ToastHandle;

/**
 * **A preset: `toast()` with these defaults**, a variant of yours, a time, an action, a region. What a call passes wins
 * over the preset's, option by option: `const saved = toast.with({ variant: 'brand', duration: 3000 })`, then
 * `saved('Draft saved')`. Nothing is kept between calls, so a preset is a plain function and costs nothing until called.
 */
toast.with = (defaults: ToastOptions): ToastCall => (content, options = {}) => toast(content, { ...defaults, ...options });
