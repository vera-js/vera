/**
 * **<vera-dialog>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * A modal dialog over the author's own `<dialog>`, wired in place and left in light DOM, so a `<form method="dialog">`
 * inside closes it with a `returnValue` and the platform does the modal work: the top layer, inert outside, Escape, the
 * initial focus (`autofocus` decides it), and focus back to the opener. Opened by the platform's own invokers (`<button
 * commandfor command="show-modal">`, anywhere on the page, no script), by a direct child `slot="trigger"` button the
 * element wires the same way, or by the host's `open` attribute, which binds both ways: a user close removes it, so a
 * framework's bound state stays in step. Every user close goes through the platform's cancelable `cancel`, which holds one Escape and not
 * the next: `dismiss="ask"`, with the `./ask` entry, asks each time. `dismiss="outside"` closes on a press outside, `"none"` on nothing of the user's but a button.
 *
 * **`nonmodal`** on the host opens it by `show()`: no top layer, nothing inert, no lock, and the page beside it in use. A `popover` would
 * have the top layer, but a `<form method="dialog">` does not close one (Chromium, Firefox and WebKit, 2026-12-03).
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, type Begin, latePart, nextId } from '@verajs/components-utils';
import { afterMove, diagnostic, warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { plainMarkup } from './dialog/checks.js';
import { dragOut } from './dialog/drag.js';
import { ask, CLOSEDBY, focusOf, hold, INVOKERS, lock, MODAL, nameIt, onBesideEscape, pressOutside, sayClosed, showAgain, showModal, unlock } from './dialog/open.js';
import { GUTTER, LOCK, LOCK_SHEET, RULES, SHEET } from './dialog/styles.js';

/** The tag and the element's declared attributes, handed to core's `define` by `register.ts`. */
export const options = { tag: 'vera-dialog', attributes: ['open'], ownsChildren: true } as const;

/** What `define` hands the setup: the element, with its declared attribute as a prop. */
interface DialogHost extends HTMLElement {
  open: string | null;
}

/** The look into the host's root, and the page's lock rule into the document (a shadow root's sheet cannot reach :root). */
const sheets = (host: Element): void => {
  adoptOwnSheet(host, SHEET, RULES);
  adoptOwnSheet(host.ownerDocument.documentElement, LOCK_SHEET, GUTTER, LOCK);
};

/**
 * On a nonmodal dialog: whether the focus was inside as it began to close; undefined before its first setup. At `close` that cannot be read:
 * with no opener Chromium has put the focus on the body and Firefox and WebKit left it in the closed dialog.
 */
const INSIDE = '_$veraDialogInside$';
interface Beside extends HTMLDialogElement { [INSIDE]?: boolean }
/** The host opens it beside the page. An alert dialog asks for an answer, so it is modal all the same. */
const isBeside = (host: Element, dialog: Element): boolean => host.hasAttribute('nonmodal') && dialog.getAttribute('role') !== 'alertdialog';
/** `dismiss="none"`: only the page closes it, or a button in it. */
const staysOf = (host: Element): boolean => host.getAttribute('dismiss') === 'none';
/** On the class that the `./ask` entry registered: what development reads of it. */
export const ASKS = '_$veraDialogAsks$';
/** The class of an element that asks before each close, as the `./ask` entry marks it. */
export type Asks = { [ASKS]?: boolean };
const dialogOf = (host: Element): HTMLDialogElement | null => host.querySelector<HTMLDialogElement>(':scope > dialog');

export const setup = (host: DialogHost) => {
  host.setAttribute('data-vera-dialog', '');
  const dialog = dialogOf(host);
  if (dialog === null) /*@__NOINLINE__*/ wait(host);
  else serve(host, dialog, effect);
};

/** With no dialog yet: its own function, so an element that has one makes no closure for this. */
const wait = (host: DialogHost): void => {
  effect(() => sheets(host), { timing: 'layout' });
  /*@__NOINLINE__*/ latePart(
    effect,
    host,
    () => dialogOf(host),
    (dialog, begin) => serve(host, dialog, begin),
    () => {
      if (__DEV__) console.warn(diagnostic('dialog', '<vera-dialog>', 'dialog-no-dialog', __DEV__ && PROSE['dialog-no-dialog']()));
    },
  );
};

/** `begin` is core's `effect` in a setup, and one that starts at once after it (`latePart`). */
const serve = (host: DialogHost, dialog: HTMLDialogElement, begin: Begin): void => {
  const id = nextId('vd');
  if (!dialog.id) dialog.id = id;
  dialog.setAttribute('data-vera-part', 'dialog');
  const alert = dialog.getAttribute('role') === 'alertdialog';
  const beside = isBeside(host, dialog);
  /** Served open, it shows with no script and takes no focus. Its first setup only: what the app wrote on the host while it was out of the page stands. */
  if (beside) {
    if ((dialog as Beside)[INSIDE] === undefined && dialog.open) host.setAttribute('open', '');
    (dialog as Beside)[INSIDE] ??= false;
  }

  const named = nameIt(dialog, id);
  if (__DEV__ && !named.title) console.warn(diagnostic('dialog', '<vera-dialog>', 'dialog-no-label', __DEV__ && PROSE['dialog-no-label']()));
  /** Once for a page, and not of `confirm()`, whose markup is ours. */
  if (__DEV__ && !host.hasAttribute('data-vera-confirm')) warnOnce('dialog', '<vera-dialog>', 'dialog-tag-goes', __DEV__ && PROSE['dialog-tag-goes'](...plainMarkup(host, dialog)));
  if (__DEV__ && alert) {
    if (dialog.querySelector('[autofocus]') === null)
      console.warn(diagnostic('dialog', '<vera-dialog>', 'dialog-alert-no-autofocus', __DEV__ && PROSE['dialog-alert-no-autofocus']()));
    if (!named.description)
      console.warn(diagnostic('dialog', '<vera-dialog>', 'dialog-alert-no-description', __DEV__ && PROSE['dialog-alert-no-description']()));
  }

  /** The trigger: the platform's invoker where the engine has it (it opens before any script), else a click. */
  const trigger = host.querySelector<HTMLButtonElement>(':scope > [slot="trigger"]');
  if (trigger !== null) {
    trigger.setAttribute('aria-haspopup', 'dialog');
    /** The platform has no command for `show()`. */
    if (!beside && !trigger.hasAttribute('commandfor')) trigger.setAttribute('commandfor', dialog.id);
    if (!beside && !trigger.hasAttribute('command')) trigger.setAttribute('command', 'show-modal');
  }
  /** Light dismiss on request, an alert dialog's too: `closedby` where the engine has it. */
  const dismiss = host.getAttribute('dismiss') === 'outside';
  if (__DEV__ && beside && dismiss) console.warn(diagnostic('dialog', '<vera-dialog>', 'dialog-nonmodal-outside', __DEV__ && PROSE['dialog-nonmodal-outside']()));
  const outside = dismiss && !beside;
  if (outside && CLOSEDBY) dialog.setAttribute('closedby', 'any');

  const modal = MODAL && !isServer();
  /** Beside the page: the dialog's open state when the host's `open` was last in step with it (null before the first). */
  let echoed: boolean | null = null;

  /**
   * **The open state's events, on the dialog, by three shared functions** (`beforetoggle`, `toggle`, `close`): each finds
   * its host by DOM shape (a `<dialog>` whose parent is `[data-vera-dialog]`, the `open` attribute), so a closed
   * dialog's creation makes no closure. Per dialog they were a listeners effect of closures costing ~16 µs of each closed
   * dialog's creation on Firefox (1,000 closed dialogs: 100.5 → 84.5 ms without it). On the dialog itself, not its root:
   * a move into another root in one task keeps the element as it is (core runs nothing), so a listener on the old root
   * would no longer hear it. Added at every setup: the same function and options twice is one listener (DOM), so a
   * reconnect adds nothing.
   */
  if (modal) {
    dialog.addEventListener('beforetoggle', onBefore);
    dialog.addEventListener('toggle', onToggle);
    dialog.addEventListener('close', onClose);
  }

  /**
   * The host's `open`: written by the app, it opens or closes; a user's open or close writes it back. A move keeps it:
   * an open modal removed and appended again stays `open` but is no longer modal on every engine (no `close` fires;
   * measured on Chromium, Firefox and WebKit), so this effect, run again on the reconnect, makes it modal again. The
   * app sees that as one `close` and one `toggle` pair at the reconnect, not at the removal.
   *
   * **One effect with the sheets**, which are adopted first (so the page's lock rule is there before a `showModal` in
   * the same run): each effect is a hook every closed dialog pays for at creation (WebKit, 200 closed dialogs: 31 → 28 ms
   * without a second one). A change of `open` adopts again, which finds the sheets there and does nothing.
   */
  begin(() => {
    sheets(host);
    if (!modal) return;
    const wanted = host.open !== null;
    if (!beside && wanted && dialog.open && !dialog.matches(':modal')) dialog.close();
    /**
     * Beside the page, a host `open` equal to the one last in step with the dialog is its echo, not a request: acted on,
     * a close that came before this effect ran (the trigger's open and a form's close in one task) would be undone by
     * a second `show()`, and the dialog would stay open with nothing left to close it.
     */
    const asked = !beside || wanted !== echoed;
    if (asked && wanted && !dialog.open) {
      if (beside) dialog.show();
      else showModal(dialog);
      /** A `beforetoggle` listener canceled the open: the host's `open` goes, once, so it never sits on a closed dialog. */
      if (!dialog.open) host.removeAttribute('open');
    } else if (asked && !wanted && dialog.open) dialog.close();
    if (beside) echoed = dialog.open;
    return () => {
      /**
       * Removed while open, it fires no close (measured), so the page's lock goes here unless another modal of ours holds
       * it. Asked only while the page is locked, so removing many closed dialogs asks nothing.
       */
      if (host.ownerDocument.documentElement.hasAttribute('data-vera-locked')) unlock(host.ownerDocument);
    };
  }, { timing: 'layout' });

  /** Opened by a click on the trigger where the engine has no invokers: its own effect, made only there. */
  if (modal && trigger !== null && !INVOKERS && !beside)
    begin(() => {
      const onTrigger = (event: MouseEvent) => {
        /** An engine that knows no `commandfor` takes it for a plain button, which submits a form around it. */
        event.preventDefault();
        if (!dialog.open) showModal(dialog);
      };
      trigger.addEventListener('click', onTrigger);
      return () => trigger.removeEventListener('click', onTrigger);
    });

  /** Beside the page: the trigger opens and closes it, Escape closes it from inside, and the host's `open` follows the dialog's own, however that is written. */
  if (modal && beside)
    begin(() => {
      const follow = () => {
        echoed = dialog.open;
        trigger?.setAttribute('aria-expanded', String(dialog.open));
        if (dialog.open !== host.hasAttribute('open')) host.toggleAttribute('open', dialog.open);
      };
      const observer = new (dialog.ownerDocument.defaultView as Window & typeof globalThis).MutationObserver(follow);
      const onTrigger = (event: MouseEvent) => {
        if (event.defaultPrevented) return;
        /** With no `commandfor` it is a plain button, which submits a form around it. */
        event.preventDefault();
        if (dialog.open) ask(dialog);
        else dialog.show();
      };
      const onKey = (event: KeyboardEvent) => onBesideEscape(event, dialog, staysOf(host));
      trigger?.setAttribute('aria-expanded', String(dialog.open));
      observer.observe(dialog, { attributeFilter: ['open'] });
      trigger?.addEventListener('click', onTrigger);
      dialog.addEventListener('keydown', onKey);
      return () => {
        observer.disconnect();
        trigger?.removeEventListener('click', onTrigger);
        dialog.removeEventListener('keydown', onKey);
      };
    });

  /** Light dismiss where the engine has no `closedby`: its own effect, made only there. */
  if (modal && outside && !CLOSEDBY)
    begin(() => pressOutside(dialog));

  /** A drawer's handle: its own effect, made only where there is one. */
  const handle = !alert ? dialog.querySelector<HTMLElement>(':scope > [data-vera-part="handle"]') : null;
  if (__DEV__ && handle !== null && dialog.querySelector('button') === null)
    console.warn(diagnostic('dialog', '<vera-dialog>', 'dialog-handle-no-button', __DEV__ && PROSE['dialog-handle-no-button']()));
  if (modal && handle !== null)
    begin(() =>
      dragOut(
        dialog,
        handle,
        (narrow) => (narrow ? host.getAttribute('placement-narrow') : null) ?? host.getAttribute('placement') ?? '',
        () => staysOf(host),
      ),
    );
};

const MOVED = '_$veraDialogMoved$';
const onMove = (host: Node): void => {
  const dialog = dialogOf(host as Element);
  if (dialog !== null && !isBeside(host as Element, dialog)) showAgain(dialog);
};

/** The event's dialog when it is one of ours (the `<dialog>` child of a `<vera-dialog>`), else null. */
const ours = (event: Event): HTMLDialogElement | null => {
  const target = event.target as Element;
  return target.localName === 'dialog' && target.parentElement?.hasAttribute('data-vera-dialog') ? (target as HTMLDialogElement) : null;
};

const onBefore = (event: Event) => {
  const dialog = ours(event);
  if (dialog === null) return;
  if (isBeside(dialog.parentElement!, dialog)) {
    /** It locks nothing. */
    if ((event as ToggleEvent).newState !== 'open') (dialog as Beside)[INSIDE] = dialog.contains(focusOf(dialog));
    return;
  }
  if ((event as ToggleEvent).newState !== 'open') return;
  hold(dialog, staysOf(dialog.parentElement!));
  lock(dialog);
  /** An append of a host that is in the page runs no setup again, so the move is heard here, once for each class. */
  afterMove(dialog.parentElement!, MOVED, onMove, undefined);
};

/** The state, back to the host: an invoker's open sets `open`, any close removes it. */
const onToggle = (event: Event) => {
  const dialog = ours(event);
  if (dialog === null) return;
  const host = dialog.parentElement!;
  if ((event as ToggleEvent).newState === 'open') {
    if (__DEV__ && staysOf(host) && dialog.querySelector('button, input[type="submit"], input[type="button"], [role="button"]') === null)
      warnOnce('dialog', '<vera-dialog>', 'dialog-stays-no-button', __DEV__ && PROSE['dialog-stays-no-button']());
    if (__DEV__ && host.getAttribute('dismiss') === 'ask' && dialog.matches(':modal') && !(host.constructor as Asks)[ASKS])
      warnOnce('dialog', '<vera-dialog>', 'dialog-no-ask', __DEV__ && PROSE['dialog-no-ask']());
    /** One the page shows with `show()` is no modal, and the host's `open` would make it one. */
    if (dialog.matches(':modal') && !host.hasAttribute('open')) host.setAttribute('open', '');
  } else if (!dialog.open && host.hasAttribute('open')) host.removeAttribute('open');
};

/**
 * After a close: the page's lock goes once no modal of ours is open, and when the platform found no opener to return to,
 * the trigger takes focus. At `close` that reads as focus on the body (Firefox) or still inside the closed dialog
 * (Chromium and WebKit, measured), so both count. Chosen: an app-opened dialog (the host's `open`, focus on the body)
 * also returns focus to the trigger when there is one. A `close` that arrives while the dialog is open again (queued
 * before a reconnect reopened it) is stale and changes nothing.
 */
const onClose = (event: Event) => {
  const dialog = ours(event);
  if (dialog === null || dialog.open) return;
  sayClosed(dialog);
  const host = dialog.parentElement!;
  const doc = dialog.ownerDocument;
  unlock(doc);
  if (host.hasAttribute('open')) host.removeAttribute('open');
  const trigger = host.querySelector<HTMLElement>(':scope > [slot="trigger"]');
  /** Beside the page the focus may be on it, and stays there: only one that was inside and has no place now goes to the trigger. */
  if (isBeside(host, dialog)) {
    const focused = focusOf(dialog);
    if ((dialog as Beside)[INSIDE] && (focused === null || dialog.contains(focused))) trigger?.focus({ preventScroll: true });
    return;
  }
  const active = doc.activeElement;
  if (trigger !== null && trigger.isConnected && (active === null || active === doc.body || dialog.contains(active)))
    trigger.focus({ preventScroll: true });
};
