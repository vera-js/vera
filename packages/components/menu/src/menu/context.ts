/**
 * **When a context menu opens, and where**: the pointer, a touch held and the keys, on three engines. Heard at `at`: the tag's one target, or a root with any number of them.
 */
import { WRITABLE } from '@verajs/components-utils';

/**
 * @param at What listens
 * @param targetOf The element whose context menu it is, for an event; null for one that is not ours, where the browser shows its own
 * @param open Opens it: at the block end of `keyed`, what had the focus as a key asked, or at `x`, `y`
 * @return Takes the listeners off
 */
export const contextOf = (at: Node, targetOf: (event: Event) => Element | null, open: (target: Element, keyed: Element | null, x: number, y: number) => void): (() => void) => {
  const doc = at.ownerDocument ?? (at as Document);
  const win = doc.defaultView as Window;
  /**
   * Context mode: open at the pointer, over the target; the native menu is not shown. Where `contextmenu` fires on the
   * press (Firefox and WebKit, and macOS), the platform's light dismiss would close a menu shown then at the release
   * (the press began outside it), so it opens in a task after the release: measured on all three engines.
   */
  let held = false;
  /**
   * A press on the target came before this `contextmenu`: then one with `button` -1 is a touch held, placed at the finger.
   * A long press on a touch screen comes as -1, being no mouse button: in Android's WebView (Chromium 158, by hand on an
   * Android phone; Chrome itself not yet read), read as a key, every held card opened its menu below the card, not at the finger. One with no press before it, a context key's or an
   * assistive technology's own, is placed at the target with its first item focused. Kept past the press's end, since an
   * engine may cancel a long press before its `contextmenu`; a key or the `contextmenu` itself clears it.
   */
  let pointed = false;
  /** The native menu of a text field inside the target is the user's; a target that is itself one was given to us. */
  const writes = (event: Event, target: Element): boolean => {
    const path = event.composedPath();
    return path.slice(0, path.indexOf(target)).some((node) => (node as Element).matches?.(WRITABLE));
  };
  let later = 0;
  /** Where it opens once the press has ended. */
  let waits: (() => void) | null = null;
  const soon = (open: () => void) => {
    win.clearTimeout(later);
    later = win.setTimeout(open, 0);
  };
  /**
   * Any press down on the target, not the right button alone: Ctrl with a press on macOS, and a touch held on Android, fire
   * `contextmenu` with the press still down. Its end is heard on the document from the press to its end, and an engine that
   * turns a long press into a cancel ends it too. A press also marks the next `contextmenu` as a pointer's (`pointed`).
   */
  const onPress = (event: Event) => {
    if (targetOf(event) === null) return;
    held = true;
    pointed = true;
    doc.addEventListener('pointerup', onRelease, true);
    doc.addEventListener('pointercancel', onRelease, true);
  };
  const onRelease = () => {
    held = false;
    doc.removeEventListener('pointerup', onRelease, true);
    doc.removeEventListener('pointercancel', onRelease, true);
    if (waits !== null) soon(waits);
    waits = null;
  };
  /**
   * The keys: Shift with the tenth function key, and the ContextMenu key. Chromium fires its own `contextmenu` for them (`button` -1, at the
   * focused element's center); Firefox and WebKit fire none (measured on Windows, all three engines). So a key marks
   * itself, and after its release the menu opens in a task only if no `contextmenu` came: never both.
   */
  let keyed = false;
  let heard = false;
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
      keyed = true;
      pointed = false;
      heard = false;
    }
  };
  const onKeyUp = (event: KeyboardEvent) => {
    if (!keyed || !(event.key === 'ContextMenu' || event.key === 'F10')) return;
    keyed = false;
    const at = event.target as Element;
    const target = targetOf(event);
    if (target === null || writes(event, target)) return;
    soon(() => {
      if (!heard) open(target, at, 0, 0);
    });
  };
  const onContext = (event: MouseEvent) => {
    heard = true;
    /** Read and cleared first, so a contextmenu that is not ours (a text field's, one the page took) leaves no mark either. */
    const touched = pointed;
    pointed = false;
    const target = event.defaultPrevented ? null : targetOf(event);
    if (target === null || writes(event, target)) return;
    event.preventDefault();
    const keyed = event.button === -1 && !touched ? (event.target as Element) : null;
    const { clientX, clientY } = event;
    const show = () => open(target, keyed, clientX, clientY);
    if (held) waits = show;
    else show();
  };

  const hear = (on: boolean): void => {
    const method = (on ? 'addEventListener' : 'removeEventListener') as 'addEventListener';
    at[method]('contextmenu', onContext as EventListener);
    at[method]('pointerdown', onPress);
    at[method]('keydown', onKey as EventListener);
    at[method]('keyup', onKeyUp as EventListener);
  };
  hear(true);
  return () => {
    hear(false);
    waits = null;
    onRelease();
    win.clearTimeout(later);
  };
};
