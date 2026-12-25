/**
 * **The `./confirm` entry: a question with two answers, asked from script.** `await confirm({ title })` opens a `<dialog data-vera-dialog>` of its
 * own and answers true or false. An entry of its own, so a page that writes its dialogs pays nothing for it. The page imports
 * `@vera-components/dialog/plain` as well, which does the names, the light dismiss and the page's lock. Where it has only `<vera-dialog>`, the question is one, until that tag goes.
 */
import { adoptOwnSheet, afterMotion } from '@verajs/components-utils';
import { misuse } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { CONFIRM_LOOK, CONFIRM_SHEET } from './dialog/confirm-styles.js';
import { showModal } from './dialog/open.js';
import { ADOPTED } from './dialog/plain-names.js';

/** What `confirm()` asks, and how. */
export type ConfirmOptions = {
  /** The question: the dialog's heading and its name. Text, never markup, as every option here. */
  title: string;
  /** What follows from the answer, under the heading; a line break in it is kept. */
  body?: string;
  /** The button that answers true; default "OK". Say what it does: "Delete". */
  confirmLabel?: string;
  /** The button that answers false; default "Cancel". */
  cancelLabel?: string;
  /** What is confirmed cannot be undone: an alert dialog, whose first focus is the cancel button and which a press outside leaves open. */
  danger?: boolean;
  /** How long the confirm button can't be pressed, in milliseconds the question is on the screen; the first focus is on cancel then. Anything but a number over 0 is no wait. */
  wait?: number;
  /** Closes it, and the answer is false. */
  signal?: AbortSignal;
  /** Where the dialog is put while it is open; default the document's body. For another window, or a shadow root. */
  parent?: Element | ShadowRoot;
};

/** The dialog's `returnValue` for the one answer that is true. Escape, a press outside and the signal leave it empty. */
const YES = 'confirm';
/** The most one frame counts toward the wait, in ms: a page out of sight has no frames, and the first one after it is long. */
const LONGEST_FRAME = 100;

/**
 * Asks, and answers true for the confirm button alone: the cancel button, Escape, a press outside and the signal are false. Each call
 * has a dialog of its own, so two at once stand one over the other, the later on top, and each has its own answer. Rejects
 * where there is no page to ask on (a server) and where nothing serves the dialog: an answer nobody gave is not false.
 */
export const confirm = async ({ title, body, confirmLabel = 'OK', cancelLabel = 'Cancel', danger = false, wait, signal, parent }: ConfirmOptions): Promise<boolean> => {
  const at = parent ?? (typeof document === 'undefined' ? null : document.body);
  const doc = at?.ownerDocument;
  const win = doc?.defaultView;
  if (at == null || doc == null || typeof win?.HTMLDialogElement?.prototype.showModal !== 'function')
    throw new Error(misuse('confirm()', 'dialog-confirm-no-page', __DEV__ && PROSE['dialog-confirm-no-page']()));
  const plain = (at.getRootNode() as { [ADOPTED]?: boolean })[ADOPTED];
  if (!plain && win.customElements.get('vera-dialog') === undefined) throw new Error(misuse('confirm()', 'dialog-confirm-no-element', __DEV__ && PROSE['dialog-confirm-no-element']()));
  if (signal?.aborted) return false;

  const make = <K extends keyof HTMLElementTagNameMap>(name: K, part: string, text: string): HTMLElementTagNameMap[K] => {
    const node = doc.createElement(name);
    node.setAttribute('data-vera-part', part);
    node.textContent = text;
    return node;
  };
  const no = make('button', 'cancel', cancelLabel);
  const yes = make('button', 'confirm', confirmLabel);
  no.type = yes.type = 'button';
  /** What is left of the wait. */
  let left = typeof wait === 'number' && wait > 0 ? wait : 0;
  if (left > 0) yes.setAttribute('aria-disabled', 'true');
  (danger || left > 0 ? no : yes).setAttribute('autofocus', '');
  const actions = doc.createElement('div');
  actions.append(no, yes);
  const dialog = doc.createElement('dialog');
  dialog.append(make('h2', 'title', title));
  if (body !== undefined) dialog.append(make('p', 'description', body));
  dialog.append(actions);
  const host = plain ? dialog : doc.createElement('vera-dialog');
  host.setAttribute('data-vera-confirm', danger ? 'danger' : '');
  if (danger) dialog.setAttribute('role', 'alertdialog');
  if (plain) {
    dialog.setAttribute('data-vera-dialog', '');
    if (!danger) dialog.setAttribute('closedby', 'any');
  } else {
    host.setAttribute('open', '');
    if (!danger) host.setAttribute('dismiss', 'outside');
    host.append(dialog);
  }

  return new Promise<boolean>((answer) => {
    const letGo = (): void => {
      if (!plain) host.removeAttribute('open');
    };
    /** The tag's `open` first: closed in the task it opened in, the element would come to it later and open the dialog again. */
    const closeWith = (value: string): void => {
      letGo();
      dialog.close(value);
    };
    const close = (): void => closeWith('');
    const end = (): void => {
      signal?.removeEventListener('abort', close);
      letGo();
      answer(dialog.returnValue === YES);
      /** It is closed, and the focus is back: what is left is the look's way out. */
      afterMotion(dialog, () => host.remove());
    };
    no.addEventListener('click', close);
    yes.addEventListener('click', () => {
      if (left <= 0) closeWith(YES);
    });
    /** One that is open again was only moved. */
    dialog.addEventListener('close', () => {
      if (!dialog.open) end();
    });
    /**
     * The Enter or Space that asked is no answer: held down it repeats on the button that has the focus now, and an Enter heard at
     * `keydown` still sends its `keypress` there, which is what presses a button. Only a key pressed anew counts, and on the confirm button only one pressed after the wait.
     */
    let anew = false;
    const onKey = (event: KeyboardEvent): void => {
      if (event.type === 'keydown' && !event.repeat) anew = left <= 0 || event.target !== yes;
      if (!anew && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
    };
    dialog.addEventListener('keydown', onKey);
    dialog.addEventListener('keypress', onKey);
    signal?.addEventListener('abort', close);
    at.append(host);
    adoptOwnSheet(host, CONFIRM_SHEET, CONFIRM_LOOK);
    /** Now, and not when the element comes to its `open`: the focus to give back is the one there is at the call. */
    if (plain) showModal(dialog);
    else if (!dialog.open) dialog.showModal();
    /** Counted from the first frame that draws it, by the frames after it. */
    let last = 0;
    const count = (now: number): void => {
      if (last > 0) left -= Math.min(now - last, LONGEST_FRAME);
      last = now;
      if (left <= 0) yes.removeAttribute('aria-disabled');
      else if (dialog.open) win.requestAnimationFrame(count);
    };
    /** A `beforetoggle` listener of the page canceled it. */
    if (!dialog.open) end();
    else if (left > 0) win.requestAnimationFrame(count);
  });
};
