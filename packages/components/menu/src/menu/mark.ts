/** **What a menu of the page's own is found by** (`./plain`), apart from the look, so the script carries none of it. */

/** A menu that is served: the page's own, or the tag's list. */
export const MENU = '[data-vera-menu][popover]';
/** On an element: the id of the menu that is its context menu. Empty or "false" is the browser's own, in one that is in another's. */
export const CONTEXT = 'data-vera-context-menu';

/** The page's own menu, and not the list of a `<vera-menu>`, which its host marks. */
export const isOwn = (node: Element): boolean => node.matches(MENU) && !(node.slot === 'menu' && node.parentElement?.matches('[data-vera-menu]:not([popover])'));

const named = (node: Element, attribute: string): HTMLElement | null => {
  const id = node.getAttribute(attribute);
  const found = id ? (node.getRootNode() as Document | ShadowRoot).getElementById?.(id) : null;
  return found && isOwn(found) ? found : null;
};
/** The menu that `button` opens, in its own root. */
export const menuBy = (button: Element): HTMLElement | null => named(button, 'popovertarget');
/** The menu that is the context menu of `target`. */
export const contextBy = (target: Element): HTMLElement | null => named(target, CONTEXT);
