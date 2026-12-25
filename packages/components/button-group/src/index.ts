/**
 * **@vera-components/button-group: buttons that belong together, on the `role="group"` you write.** Importing it adopts the
 * sheet into the document and listens there once for a press in a `data-vera-toggles` group (its one side effect); nothing is
 * set up per group. `adopt(root)` adopts the sheet into a shadow root, and listens there too, for a closed one. Nothing
 * happens where there is no document (a server).
 */
import { adoptOwnSheet, either } from '@verajs/components-utils';
import { sayRenamed } from '@verajs/shared-utils';
import { LOOK, SHEET } from './sheet.js';

/** The detail of `beforebuttongrouptoggle` (cancelable) and `buttongrouptoggle`, fired on the button and bubbling. */
export type ButtonGroupToggleDetail = { on: boolean };

/** On a root: it is listened to. On a click: it is handled, so a root and its document never flip a button twice. */
const LISTENING = '_$veraButtonGroupListening$';
const HANDLED = '_$veraButtonGroupHandled$';

const TOGGLES = `[data-vera-button-group]${either('data-vera-toggles')}`;

type Marked = { [LISTENING]?: true; [HANDLED]?: true };

/** A press flips the `aria-pressed` button of a `data-vera-toggles` group, unless the click or the event before it is canceled. */
const onClick = (event: Event): void => {
  const marked = event as Event & Marked;
  if (event.defaultPrevented || marked[HANDLED]) return;
  /** On the press's whole path: it may begin in a shadow root inside the button, where `closest` stops. */
  const button = event.composedPath().find((node) => (node as Element).matches?.('[aria-pressed]')) as Element | undefined;
  if (button === undefined || button.getAttribute('aria-disabled') === 'true') return;
  if (button.closest('[role="group"],[role="toolbar"]')?.matches(TOGGLES) !== true) return;
  marked[HANDLED] = true;
  const { CustomEvent } = button.ownerDocument.defaultView ?? globalThis;
  const detail: ButtonGroupToggleDetail = { on: button.getAttribute('aria-pressed') !== 'true' };
  if (!button.dispatchEvent(new CustomEvent('beforebuttongrouptoggle', { detail, bubbles: true, cancelable: true }))) return;
  button.setAttribute('aria-pressed', String(detail.on));
  button.dispatchEvent(new CustomEvent('buttongrouptoggle', { detail, bubbles: true }));
};

/** Adopts the look into `root` (a document or a shadow root) and listens there, once. */
export const adopt = (root: Document | ShadowRoot): void => {
  adoptOwnSheet(root, SHEET, LOOK);
  if (__DEV__) sayRenamed(root, 'button-group', [['[data-vera-button-group]', 'data-orientation'], ['[data-vera-button-group]', 'data-toggles']]);
  const marked = root as Marked;
  if (marked[LISTENING]) return;
  marked[LISTENING] = true;
  root.addEventListener('click', onClick);
};

if (typeof document !== 'undefined') adopt(document);

declare global {
  /** Types these events for `addEventListener` on an element, the document or the window, and for a TSX handler. */
  // eslint-disable-next-line no-restricted-syntax -- GlobalEventHandlersEventMap is the DOM library's interface; only an interface merges into it
  interface GlobalEventHandlersEventMap {
    beforebuttongrouptoggle: CustomEvent<ButtonGroupToggleDetail>;
    buttongrouptoggle: CustomEvent<ButtonGroupToggleDetail>;
  }
}
