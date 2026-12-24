/**
 * Dismissal — the "click outside or press Escape and it goes away" contract, written once so a
 * select, a menu, a tooltip and a dialog can never drift apart on it.
 *
 * Escape rides the platform's CloseWatcher where it exists — the UA stacks close requests and
 * arbitrates innermost-first, exactly as native <dialog>, and the same request arrives from
 * gestures a keydown listener never sees (Android back, screen-reader dismiss). Engines without
 * it (and jsdom) fall back to a consuming capture-phase keydown listener.
 *
 * Listeners are installed only while active — an idle widget costs the document nothing — and the
 * element's own subtree is recognized through `composedPath()`, so the check is correct from
 * inside a shadow root, where `event.target` would name the host and a `contains()` test would
 * lie about slotted content.
 *
 * Deactivation is registered into the element's `_$c$` — the cross-boundary release-on-unmount
 * contract `init()` creates and `tests/core-structural-contracts.test.mjs` holds unmangled — so a
 * component removed while its menu is open never strands a document listener.
 */
import type { DismissController, LifecycleElement } from './types.js';

/** The platform's stacked close-request primitive. Typed locally: it is newer than the lib.dom this repo pins. */
type CloseWatcherLike = { onclose: (() => void) | null; destroy: () => void };
/**
 * **The element's own window, read at each activation** (Phase 0 item 5, 2026-11-21): its document takes the listeners
 * and its `CloseWatcher` (feature-detected there) takes Escape. Both were the module's: `CloseWatcher` from `globalThis`
 * at load, listeners on the global `document`. So an element in an iframe or a popped-out window was never dismissed by
 * a press or an Escape in its own window (`tests/browser/light-dismiss-realm.test.js`). Read at activation, not at
 * creation, because an element can be adopted into another document between two opens.
 */
interface RealmWindow extends Window {
  CloseWatcher?: new () => CloseWatcherLike;
  KeyboardEvent: typeof KeyboardEvent;
}

/**
 * @param element The component the dismissable region belongs to.
 * @param onDismiss Called on an outside pointerdown or on Escape. Escape passes the event so the
 *   caller can distinguish (and, say, refocus its trigger); an outside press passes nothing.
 * @return `activate`/`deactivate` — call them as the region opens and closes. Idempotent both ways.
 */
export const lightDismiss = (element: LifecycleElement, onDismiss: (event?: KeyboardEvent) => void): DismissController => {
  let active = false;

  const onPointerDown = (event: Event) => {
    if (!event.composedPath().includes(element)) onDismiss();
  };
  /**
   * **The first press after a native drag is a `pointermove` in WebKit and in Safari**, with button 0 and no other held, and
   * no `pointerdown` comes (`docs/BROWSER-LEDGER.md`). Heard only while active, as the rest is.
   */
  const onPointerMove = (event: PointerEvent) => {
    if (event.button === 0 && event.buttons === 1) onPointerDown(event);
  };
  /** Not the input method's, while text is being composed; 229 is what Safari gives the key that ends it. */
  const isEscape = (event: KeyboardEvent): boolean => event.key === 'Escape' && !event.isComposing && event.keyCode !== 229;
  const onKeyDown = (event: KeyboardEvent) => {
    if (!isEscape(event)) return;
    /**
     * FALLBACK PATH (no CloseWatcher — older engines, jsdom): Escape is consumed — preventDefault
     * and stopPropagation — so a page-level handler (a modal underneath) does not also act on the
     * keystroke (measured: it did). The known cost, recorded rather than overclaimed: this is an
     * outermost-capture consume, not innermost arbitration — a coexisting foreign auto popover
     * loses its Escape to us here. Engines with CloseWatcher take the branch below instead, where
     * the UA stacks close requests and arbitrates innermost-first.
     */
    event.preventDefault();
    event.stopPropagation();
    onDismiss(event);
  };

  /**
   * CLOSE-WATCHER PATH: the UA owns Escape arbitration (innermost-first, exactly like native
   * <dialog>), and the same close request also arrives from platform gestures a keydown listener
   * never sees — Android back, VoiceOver's dismiss (two-finger scrub). A SYNTHETIC Escape does not
   * dismiss here, because CloseWatcher ignores untrusted events — which is why the browser suite
   * drives this with real keys (sendKeys) and jsdom exercises the fallback.
   *
   * **The key stops at the element.** It went on to the page, so a form that closes on Escape closed
   * together with a list open in it, in the engines with a CloseWatcher and in no other. Stopped on
   * the way UP, so whatever is inside still hears it, and never canceled: a canceled key does not
   * reach the watcher. One that something inside canceled goes on, since it closes nothing. A key
   * pressed with the focus outside the element does not pass here, and a listener of the page's in
   * the capture phase has heard it before.
   */
  const onOwnKeyDown = (event: KeyboardEvent) => {
    if (event.isTrusted && !event.defaultPrevented && isEscape(event)) event.stopPropagation();
  };
  let watcher: CloseWatcherLike | null = null;
  /** The document the listeners went on at activation, so deactivation removes them from that one. */
  let doc: Document | null = null;

  const deactivate = () => {
    if (!active) return;
    active = false;
    doc?.removeEventListener('pointerdown', onPointerDown, true);
    doc?.removeEventListener('pointermove', onPointerMove, true);
    doc?.removeEventListener('keydown', onKeyDown, true);
    element.removeEventListener('keydown', onOwnKeyDown);
    doc = null;
    watcher?.destroy();
    watcher = null;
  };

  const activate = () => {
    if (active) return;
    active = true;
    doc = element.ownerDocument;
    const view = doc.defaultView as RealmWindow | null;
    /** Capture phase, so a stopPropagation() inside unrelated UI cannot hold the region open. */
    doc.addEventListener('pointerdown', onPointerDown, true);
    doc.addEventListener('pointermove', onPointerMove, true);
    if (view?.CloseWatcher) {
      watcher = new view.CloseWatcher();
      element.addEventListener('keydown', onOwnKeyDown);
      /** The close request carries no KeyboardEvent; a shaped one keeps the callback's contract
       *  (an event means "keyboard-like dismissal, refocus the trigger"), made by the same window. */
      const Keyboard = view.KeyboardEvent;
      watcher.onclose = () => onDismiss(new Keyboard('keydown', { key: 'Escape' }));
    } else {
      doc.addEventListener('keydown', onKeyDown, true);
    }
    /**
     * Registered at ACTIVATE, into the element's cleanup set - not once at creation: a re-init
     * drains the set, so a creation-time registration lived in the first connect only, and an
     * element moved in the DOM then removed while open leaked both document listeners (measured: a
     * document Escape drove a detached element's controller). The set exists once anything
     * registers a cleanup (core creates it lazily), so it is added to through `??=`.
     */
    (element._$c$ ??= new Set()).add(deactivate);
  };


  return { activate, deactivate };
};
