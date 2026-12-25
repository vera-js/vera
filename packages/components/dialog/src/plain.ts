/**
 * **The `./plain` entry: what `<vera-dialog>` does, on your own `<dialog data-vera-dialog>`, with no element of ours around it and no core.**
 * The look, the placement and the page's lock are `dialog.css` alone. Importing this listens once on the document (its one side effect); `adopt(root)` in a shadow root.
 *
 * **Nothing is set up for a dialog that is closed.** Every way to open one, `showModal()`, `show()` and an invoker, says `beforetoggle` first, in the same task, and
 * the document hears it. While one is open a `ResizeObserver` on it alone tells when it is taken out of the page, by itself, with a parent or with a
 * shadow host, which fires no event: without it the page would stay locked.
 */
import { listenIn, nextId } from '@verajs/components-utils';
import { dragOut } from './dialog/drag.js';
import { ask, CLOSEDBY, focusOf, hold, INVOKERS, isPlainBeside, lock, MODAL, nameIt, onBesideEscape, pressOutside, sayClosed, showAgain, showModal, unlock } from './dialog/open.js';
import { ADOPTED, ANIMATION, ASKS, NAME, PLAIN, WANTED } from './dialog/plain-names.js';
import { check } from './dialog/checks.js';

/** On a dialog that opened: how, and what ends when it closes. */
const OPENED = '_$veraDialogOpened$';
/** On one beside the page: the focus was inside as it began to close. */
const INSIDE = '_$veraDialogInside$';
type Opened = { modal: boolean; stop: () => void };
interface Plain extends HTMLDialogElement { [OPENED]?: Opened; [INSIDE]?: boolean }

/** While one that asks is open its `closedby` is ours. */
const staysOf = (dialog: Element): boolean => dialog.getAttribute('closedby') === 'none' && !dialog.matches(ASKS);
/** Its buttons, wherever they stand in its root. */
const buttonsOf = (dialog: Element): NodeListOf<HTMLElement> => (dialog.getRootNode() as Document | ShadowRoot).querySelectorAll(`[commandfor="${CSS.escape(dialog.id)}"]`);
const expand = (dialog: HTMLDialogElement): void => {
  if (isPlainBeside(dialog)) for (const button of buttonsOf(dialog)) button.setAttribute('aria-expanded', String(dialog.open));
};

const open = (dialog: Plain): void => {
  if (isPlainBeside(dialog)) dialog.show();
  else showModal(dialog);
  /** In this step and not at `toggle`, a task later: the page may take the attribute off, or move it, before that. */
  if (dialog.open) begin(dialog);
  /** A `beforetoggle` listener canceled it: the attribute never sits on a closed dialog. */
  else dialog.removeAttribute(NAME);
};

/** Open, and out of the page or in another place of it. */
const settle = (dialog: Plain): void => {
  if (!dialog.isConnected) return unlock(dialog.ownerDocument);
  if (!dialog.open) {
    /** With it or something around it hidden it would be a modal nobody sees, over a page that is locked: it opens as it is shown, which starts its animation. */
    if (dialog.matches(WANTED) && dialog.checkVisibility()) open(dialog);
  } else if (dialog[OPENED]?.modal && !dialog.matches(':modal')) {
    const wanted = dialog.getAttribute(NAME);
    showAgain(dialog);
    if (wanted !== null) dialog.setAttribute(NAME, wanted);
    begin(dialog);
  }
};

const begin = (dialog: Plain): void => {
  dialog[OPENED]?.stop();
  const modal = dialog.matches(':modal');
  const stops: (() => void)[] = [];
  const { ResizeObserver, MutationObserver, setTimeout } = dialog.ownerDocument.defaultView as Window & typeof globalThis;
  if (modal) {
    /** A task later: shown again in its own callback, the engine reports a loop as an error of the page. */
    const moved = new ResizeObserver(() => setTimeout(settle, 0, dialog));
    moved.observe(dialog);
    stops.push(() => moved.disconnect());
    if (!CLOSEDBY && dialog.getAttribute('closedby') === 'any') stops.push(pressOutside(dialog));
  } else if (isPlainBeside(dialog)) {
    const onKey = (event: KeyboardEvent): void => onBesideEscape(event, dialog, staysOf(dialog));
    dialog.addEventListener('keydown', onKey);
    stops.push(() => dialog.removeEventListener('keydown', onKey));
  }
  if (dialog.matches(WANTED)) {
    const wanted = new MutationObserver(() => dialog.matches(WANTED) || dialog.close());
    wanted.observe(dialog, { attributeFilter: [NAME] });
    stops.push(() => wanted.disconnect());
  }
  const handle = dialog.getAttribute('role') === 'alertdialog' ? null : dialog.querySelector<HTMLElement>(':scope > [data-vera-part="handle"]');
  if (handle !== null)
    stops.push(
      dragOut(
        dialog,
        handle,
        (narrow) => (narrow ? dialog.getAttribute('data-vera-placement-narrow') : null) ?? dialog.getAttribute('data-vera-placement') ?? '',
        () => staysOf(dialog),
      ),
    );
  dialog[OPENED] = { modal, stop: () => stops.forEach((stop) => stop()) };
};

/** After a close: the lock goes with the last modal, and with no opener the platform could return to, the focus goes to a button that opens it. */
const finish = (dialog: Plain): void => {
  sayClosed(dialog);
  unlock(dialog.ownerDocument);
  expand(dialog);
  /** Beside the page the focus may be on the page, and stays there. */
  if (isPlainBeside(dialog) && !dialog[INSIDE]) return;
  const focused = focusOf(dialog);
  if (focused === null || dialog.contains(focused)) buttonsOf(dialog)[0]?.focus({ preventScroll: true });
};

const onBefore = (dialog: Plain, opens: boolean): void => {
  if (!opens) {
    /** Now, and not at `close`, which comes a task later: by then the page may want it open again, or have opened it. */
    dialog[OPENED]?.stop();
    dialog[OPENED] = undefined;
    dialog.removeAttribute(NAME);
    dialog[INSIDE] = dialog.contains(focusOf(dialog));
    /** Closed and taken out in one step, its `close` is said where nobody hears it. */
    dialog.ownerDocument.defaultView?.setTimeout(unlock, 0, dialog.ownerDocument);
    return;
  }
  const id = nextId('vd');
  if (!dialog.id) dialog.id = id;
  nameIt(dialog, id);
  if (isPlainBeside(dialog)) return;
  if (!CLOSEDBY) hold(dialog, staysOf(dialog));
  lock(dialog);
};

/** What a button asks of a dialog, where the platform does not do it: our own command, and each one in an engine that knows none. */
const command = (dialog: Plain, asked: string | null): void => {
  if (asked === '--vera-toggle' ? dialog.open : asked === 'request-close') ask(dialog);
  else if (asked === '--vera-toggle' || (asked === 'show-modal' && !dialog.open)) open(dialog);
  else if (asked === 'close') dialog.close();
};

const onEvent = (event: Event): void => {
  const dialog = event.target as Plain;
  if (!dialog.matches?.(PLAIN)) return;
  const { type } = event;
  if (type === 'animationstart') {
    if ((event as AnimationEvent).animationName === ANIMATION) settle(dialog);
  } else if (type === 'command') {
    if ((event as Event & { command: string }).command.startsWith('--')) command(dialog, (event as Event & { command: string }).command);
  } else if (type === 'beforetoggle') onBefore(dialog, (event as ToggleEvent).newState === 'open');
  else if (type === 'toggle') {
    if (!dialog.open) return;
    /** Opened by an invoker or a script. One we opened is set up already, and may have been moved since: read now, it would be taken for no modal. */
    if (dialog[OPENED] === undefined) begin(dialog);
    expand(dialog);
    if (__DEV__) check(dialog);
    /** A `close` that comes while it is open again is stale. */
  } else if (!dialog.open) finish(dialog);
};

/** Heard after the page's own listeners, which may refuse the press. Its default would send a form around the button. */
const onPress = (event: Event): void => {
  const button = event.composedPath().find((node) => (node as Element).matches?.('button[commandfor]')) as HTMLElement | undefined;
  const dialog = button && (button.getRootNode() as Document | ShadowRoot).getElementById(button.getAttribute('commandfor')!);
  if (event.defaultPrevented || !dialog?.matches(PLAIN)) return;
  event.preventDefault();
  command(dialog as Plain, button!.getAttribute('command'));
};

/** Listens in `root` (a document or a shadow root); asked again, what was added since. `dialog.css` is yours to link in it, and in the document for the page's lock. */
export const adopt = (root: Document | ShadowRoot): void => {
  /** jsdom has `<dialog>` and no modal: an app's own tests are left to the attributes. */
  if (!MODAL) return;
  if (listenIn(root, ADOPTED, ['beforetoggle', 'toggle', 'close', 'command', 'animationstart'], onEvent) && !INVOKERS) root.addEventListener('click', onPress);
  for (const dialog of root.querySelectorAll<Plain>(PLAIN))
    if (dialog.matches(':modal') && dialog[OPENED] === undefined) {
      /** Opened by its button before this file came. */
      onBefore(dialog, true);
      begin(dialog);
    } else settle(dialog);
};

if (typeof document !== 'undefined') adopt(document);
