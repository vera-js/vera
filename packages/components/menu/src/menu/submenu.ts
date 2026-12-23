/**
 * **A menu inside another menu's items**, opened and closed as menus with submenus are: ArrowRight goes in and ArrowLeft
 * comes back (they swap right to left), a mouse resting on its item opens it, and one that moves to another item closes it.
 * The platform keeps the menu around it open: a popover inside an open one is part of its stack.
 */

/** The menu host around a submenu's host, as it closes and opens the whole stack. `_$`, so no build mangles them. */
export interface StackHost extends HTMLElement {
  _$menuShow$?: (focus: 'none') => void;
  _$menuClose$?: () => void;
}

/** The menu list a node belongs to: the nearest above it, so a submenu's items are its own and never the outer menu's. */
export const listOf = (node: Element): Element | null => node.closest('[slot="menu"]');

/** The menu host a host sits in, or null for a menu that is no submenu. */
export const outerOf = (host: Element): StackHost | null => {
  const outer = host.parentElement === null ? null : (listOf(host.parentElement)?.parentElement ?? null);
  return outer?.hasAttribute('data-vera-menu') ? (outer as StackHost) : null;
};

/** The first menu of the stack a host is in: itself, when it is no submenu. */
export const topOf = (host: StackHost): StackHost => {
  let top = host;
  for (let outer = outerOf(top); outer !== null; outer = outerOf(top)) top = outer;
  return top;
};

/** A mouse passing over the item opens nothing. */
const OPEN_MS = 100;
/** Long enough to cross a corner of the next item on the way to the submenu. */
const CLOSE_MS = 300;

/**
 * Opens a submenu under a resting mouse, and closes it once the mouse has rested elsewhere in the outer menu. Focus stays
 * where it is: a key goes on from there. A touch or a pen presses the item instead.
 *
 * @param host The submenu's host, inside `list`
 * @param list The outer menu
 * @return Takes the listeners off
 */
export const hoverOpens = (host: Element, list: Element, win: Window, menu: { opens: () => boolean; isOpen: () => boolean; open: () => void; close: () => void }): (() => void) => {
  let timer = 0;
  /** What the timer will do, so moving inside one item does not start it again. */
  let waiting: 'open' | 'close' | null = null;
  const wait = (what: 'open' | 'close' | null) => {
    if (waiting === what) return;
    win.clearTimeout(timer);
    waiting = what;
    if (what === null) return;
    timer = win.setTimeout(() => {
      waiting = null;
      if (what === 'close') menu.close();
      else if (menu.opens()) menu.open();
    }, what === 'open' ? OPEN_MS : CLOSE_MS);
  };
  const onOver = (event: Event) => {
    if ((event as PointerEvent).pointerType !== 'mouse') return;
    const over = host.contains(event.target as Node);
    if (menu.isOpen() === over) wait(null);
    else wait(over ? 'open' : 'close');
  };
  /** Off the menu altogether, a submenu that is open stays: the way to it may lead over the page. */
  const onLeave = () => wait(null);
  list.addEventListener('pointerover', onOver);
  list.addEventListener('pointerleave', onLeave);
  return () => {
    win.clearTimeout(timer);
    list.removeEventListener('pointerover', onOver);
    list.removeEventListener('pointerleave', onLeave);
  };
};
