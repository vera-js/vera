/** **What keeps a card open after the pointer and the focus have left it**: something the reader started inside it. */

/** An open layer whose opener is inside `scope`, in any shadow root under it. */
const opened = (scope: Element | ShadowRoot): boolean => {
  if (scope.querySelector(':popover-open,dialog[open],[aria-expanded="true"][aria-haspopup]') !== null) return true;
  const root = scope.getRootNode() as Document | ShadowRoot;
  for (const el of scope.querySelectorAll('*')) {
    const id = el.getAttribute('popovertarget');
    if (id !== null && root.getElementById?.(id)?.matches(':popover-open')) return true;
    if (el.shadowRoot !== null && opened(el.shadowRoot)) return true;
  }
  return false;
};

/**
 * True while a press that began in the card is still down, a text selection is in it, a layer opened from it is open, or
 * a modal dialog is open that neither the link nor the card is in (one around them was there before the card).
 */
export const holds = (card: HTMLElement, link: Element): boolean => {
  if (card.matches(':active')) return true;
  const selection = card.ownerDocument.getSelection();
  if (selection !== null && !selection.isCollapsed && card.contains(selection.anchorNode)) return true;
  if (opened(card)) return true;
  for (const modal of card.ownerDocument.querySelectorAll('dialog:modal')) if (!modal.contains(link) && !modal.contains(card)) return true;
  return false;
};
