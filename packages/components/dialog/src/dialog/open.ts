/**
 * **What opens a modal dialog, holds the page behind it and closes it**, for the element and for the plain form alike. It knows a `<dialog>` and no host.
 */
import { composing } from '@verajs/components-utils';
import { BESIDE } from './plain-names.js';

/** The plain form's: beside the page. An alert dialog asks for an answer, so it is modal all the same. */
export const isPlainBeside = (dialog: Element): boolean => dialog.matches(BESIDE) && dialog.getAttribute('role') !== 'alertdialog';

/** Whether the engine has the platform's invokers, `closedby`, and `requestClose()`. */
export const INVOKERS = typeof HTMLButtonElement !== 'undefined' && 'commandForElement' in HTMLButtonElement.prototype;
export const CLOSEDBY = typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;
/**
 * Whether the DOM can show a modal at all: every engine can; jsdom (25) has `<dialog>` with no `showModal` or `close`,
 * and an app's own jsdom tests must still mount the element, so the open state is then left to the attribute alone.
 */
export const MODAL = typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal === 'function';
const REQUEST = typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.requestClose === 'function';

/**
 * A user close: the platform's `requestClose()`, which fires a cancelable `cancel` first. Where it is missing, the same
 * contract by hand: a cancelable `cancel`, then `close()` unless it was canceled.
 */
export const ask = (dialog: HTMLDialogElement): void => {
  if (REQUEST) dialog.requestClose();
  else if (dialog.dispatchEvent(new (dialog.ownerDocument.defaultView as Window & typeof globalThis).Event('cancel', { cancelable: true }))) dialog.close();
};

/** A point inside the dialog's own box (its border box: the backdrop is outside it, its scrollbar inside). */
export const inside = (dialog: Element, event: PointerEvent): boolean => {
  const box = dialog.getBoundingClientRect();
  return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
};

/**
 * A document's open modals, on its root element, where a second copy of the package finds them too. A query from the document
 * would not see one in a shadow root.
 */
export const OPEN = '_$veraDialogsOpen$';
interface Locked extends HTMLElement { [OPEN]?: Set<HTMLDialogElement> }

/** A layer whose own Escape this is, wherever it stands in the dialog's root: a menu opened from in here may be elsewhere. One with `popover="manual"` has none. */
const LAYERS = ['[popover]:not([popover="manual"]):popover-open', 'select:open'];

export const hasLayer = (dialog: Element): boolean => LAYERS.some((layer) => CSS.supports(`selector(${layer})`) && (dialog.getRootNode() as Document | ShadowRoot).querySelector(layer) !== null);

/** On a modal that was opened to stay: the `closedby` it had, null for none. */
const STAYS = '_$veraDialogStays$';
interface Staying extends HTMLDialogElement { [STAYS]?: string | null }
/** At each opening, so a page that has something behind its dialog by then may let it go. */
export const hold = (dialog: Staying, stays: boolean): void => {
  const had = dialog[STAYS];
  if (stays) {
    if (had === undefined) dialog[STAYS] = dialog.getAttribute('closedby');
    if (CLOSEDBY) dialog.setAttribute('closedby', 'none');
    else dialog.ownerDocument.defaultView?.addEventListener('keydown', onEscape);
  } else if (had !== undefined) {
    if (had === null) dialog.removeAttribute('closedby');
    else dialog.setAttribute('closedby', had);
    delete dialog[STAYS];
  }
};
/** The topmost modal of ours, when this Escape is its own: nothing in it wants the key, and no modal that is none of ours is over it. */
export const escaped = (event: KeyboardEvent): HTMLDialogElement | undefined => {
  if (event.key !== 'Escape' || composing(event)) return undefined;
  const top = [...((event.currentTarget as Window).document.documentElement as Locked)[OPEN] ?? []].at(-1);
  const around = event.composedPath().find((node) => (node as Partial<Element>).matches?.('dialog:modal'));
  return top !== undefined && (around === undefined || around === top) && !hasLayer(top) ? top : undefined;
};
/**
 * Where the engine has no `closedby`: the key's own work is taken from Escape while one that stays is the topmost, after whatever in it wanted the key. A canceled
 * `cancel` would not do: the second Escape in a row asks nobody.
 */
const onEscape = (event: KeyboardEvent): void => {
  if ((escaped(event) as Staying | undefined)?.[STAYS] !== undefined) event.preventDefault();
};

/** The page's lock goes once no modal of ours is open. */
export const unlock = (doc: Document): void => {
  const root = doc.documentElement as Locked;
  for (const dialog of root[OPEN] ?? []) if (!dialog.isConnected || dialog.ownerDocument !== doc || !dialog.matches(':modal')) root[OPEN]?.delete(dialog);
  if (!root[OPEN]?.size) {
    root.removeAttribute('data-vera-locked');
    doc.defaultView?.removeEventListener('keydown', onEscape);
  }
};

/** On a dialog whose events are said by hand. */
const SAYS = '_$veraDialogSays$';
interface Said extends HTMLDialogElement { [SAYS]?: boolean }
const say = (dialog: HTMLDialogElement, type: 'beforetoggle' | 'toggle', newState: 'open' | 'closed'): void => {
  const { Event } = dialog.ownerDocument.defaultView as Window & typeof globalThis;
  dialog.dispatchEvent(Object.assign(new Event(type), { oldState: newState === 'open' ? 'closed' : 'open', newState }));
};
/**
 * Opens it as a modal. Before Chromium 132, Firefox 133 and Safari 26 a `<dialog>` fired neither `beforetoggle` nor `toggle`, and all that is done at an opening
 * is done by them: where the platform's own has not put it among the open ones, both are said here, and `toggle` at its close too (`onClose`).
 */
export const showModal = (dialog: Said): void => {
  dialog.showModal();
  if (!dialog.open || (dialog.ownerDocument.documentElement as Locked)[OPEN]?.has(dialog)) return;
  dialog[SAYS] = true;
  say(dialog, 'beforetoggle', 'open');
  dialog.ownerDocument.defaultView?.setTimeout(() => {
    if (dialog.open) say(dialog, 'toggle', 'open');
  }, 0);
};

/** Development and the element's close: true for a dialog whose `toggle` is said by hand, which is then said here at its close. */
export const sayClosed = (dialog: Said): void => {
  if (dialog[SAYS]) say(dialog, 'toggle', 'closed');
};

/** A modal that was moved is open and no modal, on every engine, over a page that is still locked: closed and shown again. Its `close` comes when it is open again, and is stale. */
export const showAgain = (dialog: HTMLDialogElement): void => {
  if (!dialog.open || dialog.matches(':modal')) return;
  dialog.close();
  showModal(dialog);
};

/**
 * Before it opens (`beforetoggle` is synchronous, so the lock and the mark land in the same style): the page keeps its
 * scrollbar's room while locked only when it had one, since a gutter on a page that never scrolled moves its content
 * (7.6 px on Chromium with classic scrollbars, measured), so one read marks the root.
 */
export const lock = (dialog: HTMLDialogElement): void => {
  const root = dialog.ownerDocument.documentElement as Locked;
  /** The bar itself, not the overflow: a short page may always show one. Not under a lock, which has taken it away. */
  if (!root.hasAttribute('data-vera-locked')) root.toggleAttribute('data-vera-scrolled', (dialog.ownerDocument.defaultView?.innerWidth ?? 0) > root.clientWidth);
  root.toggleAttribute('data-vera-locked', true);
  (root[OPEN] ??= new Set()).add(dialog);
  /** A later listener may cancel the opening, and the page's own `show()` opens no modal: neither locks the page for longer than this task (a microtask comes before an invoker's `showModal()`). */
  dialog.ownerDocument.defaultView?.setTimeout(unlock, 0, dialog.ownerDocument);
};

/** The focused element as the dialog's own root knows it; null on the body. */
export const focusOf = (dialog: Element): Element | null => {
  const { activeElement } = dialog.getRootNode() as Document | ShadowRoot;
  return activeElement === dialog.ownerDocument.body ? null : activeElement;
};

/** Named by its own label, else by its first heading; described by a part marked `description`. What it found. */
export const nameIt = (dialog: Element, id: string): { title: boolean; description: boolean } => {
  const labeled = dialog.hasAttribute('aria-label') || dialog.hasAttribute('aria-labelledby');
  const title = labeled ? null : dialog.querySelector('h1, h2, h3, h4, h5, h6, [data-vera-part="title"]');
  if (title !== null) {
    if (!title.id) title.id = `${id}-title`;
    dialog.setAttribute('aria-labelledby', title.id);
  }
  const description = dialog.querySelector('[data-vera-part="description"]');
  if (description !== null && !dialog.hasAttribute('aria-describedby')) {
    if (!description.id) description.id = `${id}-description`;
    dialog.setAttribute('aria-describedby', description.id);
  }
  return { title: labeled || title !== null, description: dialog.hasAttribute('aria-describedby') };
};

/**
 * Light dismiss where the engine has no `closedby`: the platform's rule, a press AND its release both outside the
 * dialog's box (a drag out of the dialog does not close it, nor does its own scrollbar). Returns the release.
 */
export const pressOutside = (dialog: HTMLDialogElement): (() => void) => {
  let pressed = false;
  const onDown = (event: PointerEvent) => {
    pressed = dialog.open && !inside(dialog, event);
  };
  const onUp = (event: PointerEvent) => {
    if (pressed && dialog.open && !inside(dialog, event)) ask(dialog);
    pressed = false;
  };
  dialog.addEventListener('pointerdown', onDown);
  dialog.addEventListener('pointerup', onUp);
  return () => {
    dialog.removeEventListener('pointerdown', onDown);
    dialog.removeEventListener('pointerup', onUp);
  };
};

/** Escape in one beside the page, heard on the dialog, so only with the focus inside; `closedby` would hear it wherever the focus is. One key closes one layer, the innermost. */
export const onBesideEscape = (event: KeyboardEvent, dialog: HTMLDialogElement, stays: boolean): void => {
  if (stays || event.key !== 'Escape' || event.defaultPrevented || composing(event) || !dialog.open || (event.target as Element).closest('dialog') !== dialog) return;
  if (hasLayer(dialog)) return;
  event.preventDefault();
  ask(dialog);
};
