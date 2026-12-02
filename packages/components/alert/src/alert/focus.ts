/** **Where focus goes when the box that held it is dismissed.** */

const FOCUSABLE = 'a[href],button,input,select,textarea,summary,iframe,[contenteditable],[tabindex]';

/**
 * Focuses the next focusable element after `box` in its own root, else the nearest before it, without scrolling. Each
 * candidate is tried and read back, so a hidden, disabled or inert one is passed over by the engine's own rule. With none,
 * focus is left to fall where it does when its element is hidden.
 */
export const moveOn = (box: Element): void => {
  const root = box.getRootNode() as Document | ShadowRoot;
  const before: HTMLElement[] = [];
  const after: HTMLElement[] = [];
  for (const el of root.querySelectorAll<HTMLElement>(FOCUSABLE)) {
    if (box.contains(el) || el.tabIndex < 0) continue;
    // eslint-disable-next-line no-bitwise -- compareDocumentPosition answers in the platform's own bitmask
    (box.compareDocumentPosition(el) & 4 /* DOCUMENT_POSITION_FOLLOWING */ ? after : before).push(el);
  }
  for (const el of [...after, ...before.reverse()]) {
    el.focus({ preventScroll: true });
    if (root.activeElement === el) return;
  }
};
