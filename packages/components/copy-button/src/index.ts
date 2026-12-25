/**
 * **@vera-components/copy-button: a copy on the button you write, with no element of its own.** Importing it adopts the
 * sheet into the document and listens there once for a click on a `[data-vera-copy-button]` (its one side effect);
 * nothing is set up per button, so buttons can be added, swapped and served. `adopt(root)` adopts the sheet into a shadow
 * root, and listens there too, for a closed one. Nothing happens where there is no document (a server).
 */
import { announce } from '@verajs/hooks/announce';
import { adoptOwnSheet, optionOf } from '@verajs/components-utils';
import { diagnostic, sayRenamed } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { LOOK, SHEET } from './sheet.js';

/** The detail of `copying`, `copydone` and `copyfail`, each fired on the button and bubbling. `copying`'s `text` may be changed. */
export type CopyingDetail = { text: string };
/** The detail of `copydone`: what was copied. */
export type CopyDoneDetail = { text: string };
/** The detail of `copyfail`: what the clipboard refused with. */
export type CopyFailDetail = { error: unknown };

/** On a root: it is listened to. On a click: it is handled, so a root and its document never copy twice. */
const LISTENING = '_$veraCopyListening$';
const HANDLED = '_$veraCopyHandled$';
/** On a button: the timer that ends its feedback. */
const TIMER = '_$veraCopyTimer$';

const FEEDBACK_MS = 2000;

type Marked = { [LISTENING]?: true; [HANDLED]?: true; [TIMER]?: number };

/** The element `data-vera-copy-from` names, in the button's own root first. */
const sourceOf = (button: Element): HTMLElement | null => {
  const id = optionOf(button, 'data-vera-copy-from');
  if (id === null) return null;
  return (button.getRootNode() as Document | ShadowRoot).getElementById(id) ?? button.ownerDocument.getElementById(id);
};

const isControl = (el: Element): el is HTMLInputElement => ['input', 'textarea', 'select'].includes(el.localName);

/**
 * The text as it is seen: `innerText` keeps a `<br>`'s and a block's line breaks and leaves out what is not rendered (a `hidden` line
 * number), and is the `textContent` of a source that is not rendered at all. An engine without it (a server's DOM) reads `textContent`.
 */
const textOf = (button: Element, source: HTMLElement | null): string =>
  source === null ? (optionOf(button, 'data-vera-copy') ?? '') : isControl(source) ? source.value : (source.innerText ?? source.textContent ?? '');

/** The way for a page with no clipboard API (plain http) or a refused one: a success only if our listener was asked. */
const copyByCommand = (doc: Document, text: string): boolean => {
  let asked = false;
  const onCopy = (event: ClipboardEvent): void => {
    if (event.clipboardData === null) return;
    event.clipboardData.setData('text/plain', text);
    event.preventDefault();
    event.stopImmediatePropagation();
    asked = true;
  };
  doc.addEventListener('copy', onCopy, true);
  try {
    doc.execCommand('copy');
  } catch {
    /* An engine without it: nothing was asked, which is the answer. */
  }
  doc.removeEventListener('copy', onCopy, true);
  return asked;
};

/**
 * Leaves the source's text selected, so the user's own copy key works where ours was refused. Focus stays where it is, so
 * a field is left alone: what is selected in a field without focus is not what the copy key takes.
 */
const select = (source: HTMLElement): void => {
  if (!isControl(source)) source.ownerDocument.defaultView?.getSelection()?.selectAllChildren(source);
};

/** Shows how it went on the button for two seconds, and says it once. */
const show = (button: HTMLElement, copied: boolean): void => {
  const win = button.ownerDocument.defaultView;
  const marked = button as Marked;
  win?.clearTimeout(marked[TIMER]);
  button.setAttribute('data-copied', String(copied));
  const timer = win?.setTimeout(() => button.removeAttribute('data-copied'), FEEDBACK_MS);
  if (timer !== undefined) marked[TIMER] = timer;
  announce(button, copied ? (optionOf(button, 'data-vera-copied-label') ?? 'Copied') : (optionOf(button, 'data-vera-failed-label') ?? 'Could not copy'));
};

const copy = async (button: HTMLElement): Promise<void> => {
  const { CustomEvent } = button.ownerDocument.defaultView ?? globalThis;
  const source = sourceOf(button);
  /** The page's last word on what is copied (a shell prompt taken off), or no copy at all. */
  const asked: CopyingDetail = { text: textOf(button, source) };
  if (!button.dispatchEvent(new CustomEvent<CopyingDetail>('copying', { detail: asked, bubbles: true, cancelable: true }))) return;
  const text = String(asked.text);
  if (text === '') {
    if (__DEV__) console.warn(diagnostic('copy-button', '[data-vera-copy-button]', 'copy-button-nothing', __DEV__ && PROSE['copy-button-nothing']()));
    show(button, false);
    button.dispatchEvent(new CustomEvent<CopyFailDetail>('copyfail', { detail: { error: new Error('nothing to copy') }, bubbles: true }));
    return;
  }
  const { clipboard } = button.ownerDocument.defaultView?.navigator ?? {};
  let error: unknown = new Error('no clipboard');
  try {
    if (clipboard !== undefined) {
      await clipboard.writeText(text);
      error = undefined;
    }
  } catch (refused) {
    error = refused;
  }
  if (error !== undefined && copyByCommand(button.ownerDocument, text)) error = undefined;
  show(button, error === undefined);
  if (error === undefined) button.dispatchEvent(new CustomEvent<CopyDoneDetail>('copydone', { detail: { text }, bubbles: true }));
  else {
    if (source !== null) select(source);
    button.dispatchEvent(new CustomEvent<CopyFailDetail>('copyfail', { detail: { error }, bubbles: true }));
  }
};

const onClick = (event: Event): void => {
  const marked = event as Event & Marked;
  if (event.defaultPrevented || marked[HANDLED]) return;
  /** On the press's whole path: it may begin in a shadow root inside the button, where `closest` stops. */
  const button = event.composedPath().find((node) => (node as Element).matches?.('[data-vera-copy-button]')) as Element | undefined;
  if (button === undefined || button.getAttribute('aria-disabled') === 'true') return;
  marked[HANDLED] = true;
  if (__DEV__ && (button as HTMLButtonElement).type === 'submit' && (button as HTMLButtonElement).form !== null)
    console.warn(diagnostic('copy-button', '[data-vera-copy-button]', 'copy-button-submits', __DEV__ && PROSE['copy-button-submits']()));
  void copy(button as HTMLElement);
};

/** Adopts the look into `root` (a document or a shadow root) and listens there, once. */
export const adopt = (root: Document | ShadowRoot): void => {
  adoptOwnSheet(root, SHEET, LOOK);
  if (__DEV__) sayRenamed(root, 'copy-button', [['[data-vera-copy-button]', 'data-copy'], ['[data-vera-copy-button]', 'data-copy-from'], ['[data-vera-copy-button]', 'data-copied-label'], ['[data-vera-copy-button]', 'data-failed-label']]);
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
    copying: CustomEvent<CopyingDetail>;
    copydone: CustomEvent<CopyDoneDetail>;
    copyfail: CustomEvent<CopyFailDetail>;
  }
}
