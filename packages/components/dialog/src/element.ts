/**
 * **<vera-dialog>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * A modal dialog over the author's own `<dialog>`, wired in place and left in light DOM, so a `<form method="dialog">`
 * inside closes it with a `returnValue` and the platform does the modal work: the top layer, inert outside, Escape, the
 * initial focus (`autofocus` decides it), and focus back to the opener. Opened by the platform's own invokers (`<button
 * commandfor command="show-modal">`, anywhere on the page, no script), by a direct child `slot="trigger"` button the
 * element wires the same way, or by the host's `open` attribute, which binds both ways: a user close removes it, so a
 * framework's bound state stays in step. Every user close goes through the platform's cancelable `cancel`.
 *
 * **`nonmodal`** on the host opens it by `show()`: no top layer, nothing inert, no lock, and the page beside it in use. A `popover` would
 * have the top layer, but a `<form method="dialog">` does not close one (Chromium, Firefox and WebKit, 2026-12-03).
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, type Begin, borrowStyle, composing, dragOn, latePart, nextId } from '@verajs/components-utils';
import { diagnostic, warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { LOCK, LOCK_SHEET, LOOK, NARROW, SHEET } from './dialog/styles.js';

/** The tag and the element's declared attributes, handed to core's `define` by `register.ts`. */
export const options = { tag: 'vera-dialog', attributes: ['open'], ownsChildren: true } as const;

/** What `define` hands the setup: the element, with its declared attribute as a prop. */
interface DialogHost extends HTMLElement {
  open: string | null;
}

/** Whether the engine has the platform's invokers, `closedby`, and `requestClose()`. */
const INVOKERS = typeof HTMLButtonElement !== 'undefined' && 'commandForElement' in HTMLButtonElement.prototype;
const CLOSEDBY = typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;
/**
 * Whether the DOM can show a modal at all: every engine can; jsdom (25) has `<dialog>` with no `showModal` or `close`,
 * and an app's own jsdom tests must still mount the element, so the open state is then left to the attribute alone.
 */
const MODAL = typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal === 'function';
const REQUEST = typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.requestClose === 'function';

/**
 * A user close: the platform's `requestClose()`, which fires a cancelable `cancel` first. Where it is missing, the same
 * contract by hand: a cancelable `cancel`, then `close()` unless it was canceled.
 */
const ask = (dialog: HTMLDialogElement): void => {
  if (REQUEST) dialog.requestClose();
  else if (dialog.dispatchEvent(new (dialog.ownerDocument.defaultView as Window & typeof globalThis).Event('cancel', { cancelable: true }))) dialog.close();
};

/** Let go past this share of its size, or outward faster than this many pixels a millisecond, a dragged drawer asks to close. */
const FAR = 0.25;
const FAST = 0.5;
/** The time a speed is read over, in milliseconds: an event's own step is too short for the engines' coarse clocks. */
const WINDOW = 40;

/** A point inside the dialog's own box (its border box: the backdrop is outside it, its scrollbar inside). */
const inside = (dialog: Element, event: PointerEvent): boolean => {
  const box = dialog.getBoundingClientRect();
  return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
};

/** The look into the host's root, and the page's lock rule into the document (a shadow root's sheet cannot reach :root). */
const sheets = (host: Element): void => {
  adoptOwnSheet(host, SHEET, LOOK);
  adoptOwnSheet(host.ownerDocument.documentElement, LOCK_SHEET, LOCK);
};

/**
 * A document's open modals, on its root element, where a second copy of the package finds them too. A query from the document
 * would not see one in a shadow root.
 */
const OPEN = '_$veraDialogsOpen$';
type Locked = HTMLElement & { [OPEN]?: Set<HTMLDialogElement> };

/**
 * On a nonmodal dialog: whether the focus was inside as it began to close; undefined before its first setup. At `close` that cannot be read:
 * with no opener Chromium has put the focus on the body and Firefox and WebKit left it in the closed dialog.
 */
const INSIDE = '_$veraDialogInside$';
type Beside = HTMLDialogElement & { [INSIDE]?: boolean };
/** The host opens it beside the page. An alert dialog asks for an answer, so it is modal all the same. */
const isBeside = (host: Element, dialog: Element): boolean => host.hasAttribute('nonmodal') && dialog.getAttribute('role') !== 'alertdialog';
/** The focused element as the dialog's own root knows it; null on the body. */
const focusOf = (dialog: Element): Element | null => {
  const { activeElement } = dialog.getRootNode() as Document | ShadowRoot;
  return activeElement === dialog.ownerDocument.body ? null : activeElement;
};
/** A layer whose own Escape this is, wherever it stands in the dialog's root: a menu opened from in here may be elsewhere. One with `popover="manual"` has none. */
const LAYERS = ['[popover]:not([popover="manual"]):popover-open', 'select:open'];

const hasLayer = (dialog: Element): boolean => LAYERS.some((layer) => CSS.supports(`selector(${layer})`) && (dialog.getRootNode() as Document | ShadowRoot).querySelector(layer) !== null);

/** `dismiss="none"`: only the page closes it, or a button in it. */
const staysOf = (host: Element): boolean => host.getAttribute('dismiss') === 'none';
/** On a modal that was opened with `dismiss="none"` or `"ask"`. */
const STAYS = '_$veraDialogStays$';
type Watcher = { onclose: (() => void) | null; destroy: () => void };
type Stay = {
  /** The `closedby` it had, null for none. */
  had: string | null;
  /** `dismiss="ask"`: each try to leave asks the page. */
  asks?: boolean;
  /** A press began outside it. */
  pressed?: boolean;
  watcher?: Watcher | undefined;
  /** Whether what lay over it was closed in this task. */
  over?: { closed: () => boolean; release: () => void } | undefined;
};
type Staying = HTMLDialogElement & { [STAYS]?: Stay };
type Realm = Window & { CloseWatcher?: new () => Watcher };
const realmOf = (dialog: Element): Realm => dialog.ownerDocument.defaultView as Realm;

/** At each opening, so a page that has something behind its dialog by then may let it go. */
const hold = (dialog: Staying): void => {
  const mode = dialog.parentElement!.getAttribute('dismiss');
  const asks = mode === 'ask';
  if (asks || mode === 'none') {
    (dialog[STAYS] ??= { had: dialog.getAttribute('closedby') }).asks = asks;
    if (CLOSEDBY) dialog.setAttribute('closedby', 'none');
    if (asks ? watcherOf(dialog) === undefined : !CLOSEDBY) realmOf(dialog).addEventListener('keydown', onEscape);
    if (asks) for (const type of ['pointerdown', 'pointerup'] as const) dialog.addEventListener(type, onPress);
  } else if (dialog[STAYS] !== undefined) {
    const { had } = dialog[STAYS];
    if (had === null) dialog.removeAttribute('closedby');
    else dialog.setAttribute('closedby', had);
    delete dialog[STAYS];
  }
};
/**
 * Where the engine has no `closedby`, or for one that asks no `CloseWatcher` beside it: the key's own work is taken from Escape while one that stays is the topmost, after
 * whatever in it wanted the key. A canceled `cancel` would not do: the second Escape in a row asks nobody.
 */
const onEscape = (event: KeyboardEvent): void => {
  if (event.key !== 'Escape' || composing(event)) return;
  const top: Staying | undefined = [...((event.currentTarget as Window).document.documentElement as Locked)[OPEN] ?? []].at(-1);
  const stay = top?.[STAYS];
  if (top === undefined || stay === undefined || hasLayer(top)) return;
  /** A modal that is none of ours is over it, and the key is that one's. */
  const around = event.composedPath().find((node) => (node as Partial<Element>).matches?.('dialog:modal'));
  if (around !== undefined && around !== top) return;
  const taken = event.defaultPrevented;
  event.preventDefault();
  if (stay.asks === true && !taken && !event.repeat) ask(top);
};
/** What this rests on, and only both: with no `closedby` (Chromium 126 to 133) the platform's own watcher for the dialog is alive under ours, and closes it. */
const watcherOf = (dialog: Element) => (CLOSEDBY ? realmOf(dialog).CloseWatcher : undefined);
const OVER = ['cancel', 'beforetoggle'];
/** The page's window, and the dialog's own root: neither event leaves a shadow root. */
const overs = (dialog: Element): EventTarget[] => [realmOf(dialog), dialog.getRootNode()];
/**
 * The platform's own way to hear Escape, a phone's back and a screen reader's dismissal, innermost first, so a menu or a select in the dialog has them before it.
 * Its own `cancel` is cancelable only once for each press on the page, so its `close` is the try, and one that was refused has a new watcher.
 *
 * Watchers made with no press between them are one group to the platform, and one key closes it all, from the last made on. So a question the page opened
 * over this one, closed by the same key, says that the key was not for this one: it is heard to close first, in the same task.
 */
const watch = (dialog: Staying): void => {
  const stay = dialog[STAYS];
  const Watcher = watcherOf(dialog);
  if (stay?.asks !== true || Watcher === undefined) return;
  stay.watcher?.destroy();
  if (stay.over === undefined) {
    let closed = false;
    const onOver = (event: Event): void => {
      if (event.target === dialog || (event as ToggleEvent).newState === 'open') return;
      closed = true;
      realmOf(dialog).setTimeout(() => {
        closed = false;
      }, 0);
    };
    const on = overs(dialog);
    for (const target of on) for (const type of OVER) target.addEventListener(type, onOver, true);
    stay.over = {
      closed: () => closed,
      release: () => {
        for (const target of on) for (const type of OVER) target.removeEventListener(type, onOver, true);
      },
    };
  }
  stay.watcher = new Watcher();
  stay.watcher.onclose = () => {
    /** The new one first: what the page opens as it is asked has to lie over it. */
    watch(dialog);
    if (!stay.over?.closed()) ask(dialog);
    if (!dialog.open) unwatch(stay);
  };
};
const unwatch = (stay: Stay | undefined): void => {
  stay?.watcher?.destroy();
  stay?.over?.release();
  if (stay !== undefined) stay.watcher = stay.over = undefined;
};
/** One that asks: the platform's rule for a press outside, both its ends there. One that closes a layer in the dialog is that layer's. */
const onPress = (event: PointerEvent): void => {
  const dialog = event.currentTarget as Staying;
  const stay = dialog[STAYS];
  if (stay === undefined) return;
  const out = event.target === dialog && !inside(dialog, event);
  const both = stay.pressed === true && out;
  stay.pressed = event.type === 'pointerdown' && out && !hasLayer(dialog);
  if (both && event.type === 'pointerup' && stay.asks === true && dialog.open && dialog.getAttribute('role') !== 'alertdialog') ask(dialog);
};

/** The page's lock goes once no modal of ours is open. */
const unlock = (doc: Document): void => {
  const root = doc.documentElement as Locked;
  for (const dialog of (root[OPEN] ?? []) as Set<Staying>)
    if (!dialog.isConnected || dialog.ownerDocument !== doc || !dialog.matches(':modal')) {
      root[OPEN]?.delete(dialog);
      unwatch(dialog[STAYS]);
    }
  if (!root[OPEN]?.size) {
    root.removeAttribute('data-vera-locked');
    doc.defaultView?.removeEventListener('keydown', onEscape);
  }
};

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

  /** Named by its own label, else by its first heading; described by a part marked `description`. */
  if (!dialog.hasAttribute('aria-label') && !dialog.hasAttribute('aria-labelledby')) {
    const title = dialog.querySelector('h1, h2, h3, h4, h5, h6, [data-vera-part="title"]');
    if (title !== null) {
      if (!title.id) title.id = `${id}-title`;
      dialog.setAttribute('aria-labelledby', title.id);
    } else if (__DEV__) console.warn(diagnostic('dialog', '<vera-dialog>', 'dialog-no-label', __DEV__ && PROSE['dialog-no-label']()));
  }
  const description = dialog.querySelector('[data-vera-part="description"]');
  if (description !== null && !dialog.hasAttribute('aria-describedby')) {
    if (!description.id) description.id = `${id}-description`;
    dialog.setAttribute('aria-describedby', description.id);
  }
  if (__DEV__ && alert) {
    if (dialog.querySelector('[autofocus]') === null)
      console.warn(diagnostic('dialog', '<vera-dialog>', 'dialog-alert-no-autofocus', __DEV__ && PROSE['dialog-alert-no-autofocus']()));
    if (description === null && !dialog.hasAttribute('aria-describedby'))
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
  /** Light dismiss on request, never for an alert dialog: `closedby` where the engine has it. */
  const dismiss = host.getAttribute('dismiss') === 'outside';
  if (__DEV__ && beside && dismiss) console.warn(diagnostic('dialog', '<vera-dialog>', 'dialog-nonmodal-outside', __DEV__ && PROSE['dialog-nonmodal-outside']()));
  const outside = dismiss && !alert && !beside;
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
      else dialog.showModal();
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
        if (!dialog.open) dialog.showModal();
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
      /** Heard here, so only with the focus inside; `closedby` would hear it wherever the focus is. One key closes one layer, the innermost. */
      const onKey = (event: KeyboardEvent) => {
        if (staysOf(host) || event.key !== 'Escape' || event.defaultPrevented || composing(event) || !dialog.open || (event.target as Element).closest('dialog') !== dialog) return;
        if (hasLayer(dialog)) return;
        event.preventDefault();
        ask(dialog);
      };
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

  /**
   * Light dismiss where the engine has no `closedby`: the platform's rule, a press AND its release both outside the
   * dialog's box (a drag out of the dialog does not close it, nor does its own scrollbar). Its own effect, made only there.
   */
  if (modal && outside && !CLOSEDBY)
    begin(() => {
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
    });

  /**
   * **A drawer's handle**, the author's and the dialog's own child: dragged outward it takes the drawer with it. Only the handle drags, so a
   * scroll or a selection in the content never does. Its own effect, made only where there is one.
   */
  const handle = !alert ? dialog.querySelector<HTMLElement>(':scope > [data-vera-part="handle"]') : null;
  if (__DEV__ && handle !== null && dialog.querySelector('button') === null)
    console.warn(diagnostic('dialog', '<vera-dialog>', 'dialog-handle-no-button', __DEV__ && PROSE['dialog-handle-no-button']()));
  if (modal && handle !== null)
    begin(() => {
      const styles = borrowStyle(dialog);
      /** Up and down, the way out (1 toward the right or the bottom), and the dialog's size along it. */
      let tall = false;
      let out = 1;
      let size = 0;
      let from = 0;
      let by = 0;
      let speed = 0;
      /** Where it was a window ago, and when. */
      let past = 0;
      let then = 0;
      const now = () => (dialog.ownerDocument.defaultView as Window).performance.now();
      const drop = dragOn(handle, {
        start: (event) => {
          const narrow = (dialog.ownerDocument.defaultView as Window).matchMedia(NARROW).matches ? host.getAttribute('placement-narrow') : null;
          const placement = narrow ?? host.getAttribute('placement') ?? '';
          if (!dialog.open || staysOf(host) || !['end', 'start', 'top', 'bottom'].includes(placement)) return false;
          tall = placement === 'top' || placement === 'bottom';
          out = placement === 'bottom' || (!tall && (placement === 'end') !== dialog.matches(':dir(rtl)')) ? 1 : -1;
          const box = dialog.getBoundingClientRect();
          size = tall ? box.height : box.width;
          from = tall ? event.clientY : event.clientX;
          by = speed = past = 0;
          then = now();
          return true;
        },
        move: (event) => {
          if (event.buttons === 0) return false;
          by = Math.max(0, ((tall ? event.clientY : event.clientX) - from) * out);
          const at = now();
          if (at - then >= WINDOW) {
            speed = (by - past) / (at - then);
            past = by;
            then = at;
          }
          styles.write('transition', 'none');
          styles.write('translate', tall ? `0 ${by * out}px` : `${by * out}px`);
          return true;
        },
        end: (back) => {
          const since = now() - then;
          /** Held still before the release, it is slow: the time since the last move counts. */
          if (since >= WINDOW / 2) speed = (by - past) / since;
          /**
           * Given back before the close: closing returns the focus, which computes the style, and with the drag's `transition: none` still on it
           * Chromium 159 slid nothing. Closed, it slides on from here; refused or short, it slides back.
           */
          styles.giveBack();
          if (!back && dialog.open && by > 0 && (by > size * FAR || speed > FAST)) ask(dialog);
        },
      });
      return () => {
        drop();
        styles.giveBack();
      };
    });
};

/** The event's dialog when it is one of ours (the `<dialog>` child of a `<vera-dialog>`), else null. */
const ours = (event: Event): HTMLDialogElement | null => {
  const target = event.target as Element;
  return target.localName === 'dialog' && target.parentElement?.hasAttribute('data-vera-dialog') ? (target as HTMLDialogElement) : null;
};

/**
 * Before it opens (`beforetoggle` is synchronous, so the lock and the mark land in the same style): the page keeps its
 * scrollbar's room while locked only when it had one, since a gutter on a page that never scrolled moves its content
 * (7.6 px on Chromium with classic scrollbars, measured), so one read marks the root.
 */
const onBefore = (event: Event) => {
  const dialog = ours(event);
  if (dialog === null) return;
  if (isBeside(dialog.parentElement!, dialog)) {
    /** It locks nothing. */
    if ((event as ToggleEvent).newState !== 'open') (dialog as Beside)[INSIDE] = dialog.contains(focusOf(dialog));
    return;
  }
  if ((event as ToggleEvent).newState !== 'open') return;
  hold(dialog);
  const root = dialog.ownerDocument.documentElement as Locked;
  /** The bar itself, not the overflow: a short page may always show one. Not under a lock, which has taken it away. */
  if (!root.hasAttribute('data-vera-locked')) root.toggleAttribute('data-vera-scrolled', (dialog.ownerDocument.defaultView?.innerWidth ?? 0) > root.clientWidth);
  root.toggleAttribute('data-vera-locked', true);
  (root[OPEN] ??= new Set()).add(dialog);
  /** A later listener may cancel the opening, and the page's own `show()` opens no modal: neither locks the page for longer than this task (a microtask comes before an invoker's `showModal()`). */
  dialog.ownerDocument.defaultView?.setTimeout(unlock, 0, dialog.ownerDocument);
};

/** The state, back to the host: an invoker's open sets `open`, any close removes it. */
const onToggle = (event: Event) => {
  const dialog = ours(event);
  if (dialog === null) return;
  const host = dialog.parentElement!;
  if ((event as ToggleEvent).newState === 'open') {
    if (__DEV__ && staysOf(host) && dialog.querySelector('button, input[type="submit"], input[type="button"], [role="button"]') === null)
      warnOnce('dialog', '<vera-dialog>', 'dialog-stays-no-button', __DEV__ && PROSE['dialog-stays-no-button']());
    /** One the page shows with `show()` is no modal, and the host's `open` would make it one. */
    if (dialog.matches(':modal')) {
      if (!host.hasAttribute('open')) host.setAttribute('open', '');
      /** After the platform's own watcher for it, which does nothing under `closedby="none"`: the last one made is asked first. */
      watch(dialog);
    }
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
