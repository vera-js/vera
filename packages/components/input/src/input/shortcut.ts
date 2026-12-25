import { ariaShortcut, borrow, composing, ownNodes, platformOf, shortcutPress, WRITABLE } from '@verajs/components-utils';
import { diagnostic, quoted } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';

/**
 * Somebody types where the key was pressed, also inside a shadow root that is open, or where the focus is by now, which is where the engine types it:
 * a closed <vera-select> gives a letter to its search so. A select takes letters too.
 */
export const typedIn = (event: KeyboardEvent, doc: Document): boolean => {
  let at = doc.activeElement;
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
  return [event.composedPath()[0] as Element, at].some((node) => node?.closest?.(`${WRITABLE},select`));
};

/** Asks the platform for the focus, and whether it came: a disabled input, one that is hidden, inert or behind an open modal takes none. */
export const takesFocus = (input: HTMLInputElement): boolean => {
  input.focus();
  return (input.getRootNode() as Document | ShadowRoot).activeElement === input;
};

/**
 * **The key that moves focus to the input, while `shortcut` is set** ("/", "Mod+K"): one `keydown` listener on the document,
 * `aria-keyshortcuts` on the input, and the author's own `shortcut` part shown. The part is `aria-hidden`: the input says the key
 * itself, and inside a `<label>` the part would be read as the end of the input's name. Returns the release.
 *
 * **The platform answers whether the input can be reached.** A disabled input, one that is hidden, inert or behind an open
 * modal takes no focus, so the focus is asked for and then read, and the key is left to the page (or to another field with the
 * same shortcut) where it did not come.
 */
export const hearing = (host: HTMLElement, input: HTMLInputElement, written: string): (() => void) | undefined => {
  const doc = input.ownerDocument;
  const apple = platformOf(doc.defaultView?.navigator ?? {}) === 'apple';
  /** A shortcut nobody could be told of is not heard either. */
  const said = ariaShortcut(written, apple);
  const pressed = said === null ? null : shortcutPress(said, apple, true);
  if (pressed === null) {
    if (__DEV__) console.warn(diagnostic('input', `<${host.localName}>`, 'input-bad-shortcut', __DEV__ && PROSE['input-bad-shortcut'](quoted(written))));
    return undefined;
  }
  const lent = borrow();
  if (!input.hasAttribute('aria-keyshortcuts')) lent.write(input, 'aria-keyshortcuts', said);
  /** Each once: one the page hides again stays so. */
  const shown = new Set<Element>();
  const show = (): void => {
    for (const hint of ownNodes(host, '[data-vera-part="shortcut"]')) {
      if (shown.has(hint)) continue;
      shown.add(hint);
      lent.write(hint, 'hidden', null);
      lent.write(hint, 'aria-hidden', 'true');
    }
  };
  show();
  /** It may come after the input, as a parser or a framework adds it. */
  const observer = new (doc.defaultView as Window & typeof globalThis).MutationObserver(show);
  observer.observe(host, { childList: true, subtree: true });
  /** The key now held down was ours: its repeats come to the input, and are not typed in it. */
  let held = false;
  const onKeydown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || composing(event) || !pressed(event)) return;
    if (!event.repeat) held = !typedIn(event, doc) && takesFocus(input);
    if (held) event.preventDefault();
  };
  doc.addEventListener('keydown', onKeydown);
  return () => {
    observer.disconnect();
    doc.removeEventListener('keydown', onKeydown);
    lent.giveBack();
  };
};
