import { ask, escaped, hasLayer, inside } from './open.js';

type Watcher = { onclose: (() => void) | null; destroy: () => void };
type Realm = Window & { CloseWatcher?: new () => Watcher };
/** What says that something lying over the dialog closes. Neither leaves a shadow root, so they are heard on the window and on the dialog's own root. */
const OVER = ['cancel', 'beforetoggle'];
const PRESS = ['pointerdown', 'pointerup'] as const;

/** Hears each try to leave an open modal, until what it returns is called. */
export const hear = (dialog: HTMLDialogElement): (() => void) => {
  const realm = dialog.ownerDocument.defaultView as Realm;
  const roots = [realm, dialog.getRootNode()];
  /** With no `closedby` (Chromium 132 and 133, and any engine with no `CloseWatcher`) the platform's own watcher for the dialog is alive under ours, and closes it: the key is taken there instead. */
  const known = 'closedBy' in dialog;
  const Watcher = known ? realm.CloseWatcher : undefined;
  let watcher: Watcher | undefined;
  /** Something over it was closed in this task. */
  let closed = false;
  /** A press began outside it. */
  let pressed = false;
  /** The dialog's own, given back as it closes. */
  const had = dialog.getAttribute('closedby');

  /**
   * The platform's own way to hear Escape, a phone's back and a screen reader's dismissal, innermost first, so a menu or a select in the dialog has them before it.
   * Its own `cancel` is cancelable only once for each press on the page, so its `close` is the try, and one that was refused has a new watcher.
   */
  const watch = (Made: new () => Watcher): void => {
    watcher = new Made();
    watcher.onclose = () => {
      /** The new one first: what the page opens as it is asked has to lie over it. */
      watch(Made);
      if (!closed) ask(dialog);
      if (!dialog.open) watcher?.destroy();
    };
  };
  /**
   * Watchers made with no press between them are one group to the platform, and one key closes it all, from the last made on. So a question the page opened
   * over this one, closed by the same key, says that the key was not for this one: it is heard to close first, in the same task.
   */
  const onOver = (event: Event): void => {
    if (event.target === dialog || (event as ToggleEvent).newState === 'open') return;
    closed = true;
    realm.setTimeout(() => {
      closed = false;
    }, 0);
  };
  const onEscape = (event: KeyboardEvent): void => {
    if (escaped(event) !== dialog) return;
    const taken = event.defaultPrevented;
    event.preventDefault();
    if (!taken && !event.repeat) ask(dialog);
  };
  /** The platform's rule for a press outside, both its ends there. One that closes a layer in the dialog is that layer's. */
  const onPress = (event: PointerEvent): void => {
    const out = event.target === dialog && !inside(dialog, event);
    const both = pressed && out && event.type === 'pointerup';
    pressed = event.type === 'pointerdown' && out && !hasLayer(dialog);
    if (both && dialog.open) ask(dialog);
  };

  if (known) dialog.setAttribute('closedby', 'none');
  if (Watcher === undefined) realm.addEventListener('keydown', onEscape);
  else {
    for (const root of roots) for (const type of OVER) root.addEventListener(type, onOver, true);
    watch(Watcher);
  }
  for (const type of PRESS) dialog.addEventListener(type, onPress);
  return () => {
    watcher?.destroy();
    if (known && had === null) dialog.removeAttribute('closedby');
    else if (known) dialog.setAttribute('closedby', had!);
    realm.removeEventListener('keydown', onEscape);
    for (const root of roots) for (const type of OVER) root.removeEventListener(type, onOver, true);
    for (const type of PRESS) dialog.removeEventListener(type, onPress);
  };
};
