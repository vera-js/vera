/** **@vera-components/menu's public types**: where focus goes, and what its events carry. */

/** Where focus goes as the menu opens: an item, the menu itself, or nowhere (it stays where it is). */
export type MenuFocus = 'first' | 'last' | 'menu' | 'none';

/** Why an item was chosen. */
export type MenuActionReason = 'pointer' | 'keyboard';
/** `menuaction`'s detail: the item, its `value` (else its text), its checked state after the choice where it has one, and the element whose context menu it was in,
 * null for a button's. */
export type MenuActionDetail = { item: Element; value: string; checked: boolean | null; reason: MenuActionReason; target: Element | null };
/** `beforemenuopen`'s detail: the element whose context menu is about to open, null for a button's. */
export type BeforeMenuOpenDetail = { target: Element | null };

declare global {
  /** Types these events for `addEventListener` on an element, the document or the window, and for a TSX handler. */
  // eslint-disable-next-line no-restricted-syntax -- GlobalEventHandlersEventMap is the DOM library's interface; only an interface merges into it
  interface GlobalEventHandlersEventMap {
    beforemenuopen: CustomEvent<BeforeMenuOpenDetail>;
    menuaction: CustomEvent<MenuActionDetail>;
  }
}

/** A menu that is served: shown from its trigger, or at a point. */
export type Served = { show: (focus: MenuFocus) => void; at: (keyed: Element | null, x: number, y: number) => void; release: () => void };

/** The menu host around a submenu's host, as it closes and opens the whole stack. `_$`, so no build mangles them. */
export interface StackHost extends HTMLElement {
  _$menuShow$?: ((focus: MenuFocus) => void) | undefined;
  _$menuClose$?: (() => void) | undefined;
}
