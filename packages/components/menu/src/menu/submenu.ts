/**
 * **A menu inside another menu's items**, opened and closed as menus with submenus are: ArrowRight goes in and ArrowLeft
 * comes back (they swap right to left), a mouse resting on its item opens it, and one that moves to another item closes it.
 * The platform keeps the menu around it open: a popover inside an open one is part of its stack.
 */

import type { MenuFocus } from '../types.js';
import { isOwn, MENU, menuBy } from './mark.js';

/** The menu host around a submenu's host, as it closes and opens the whole stack. `_$`, so no build mangles them. */
export interface StackHost extends HTMLElement {
  _$menuShow$?: ((focus: MenuFocus) => void) | undefined;
  _$menuClose$?: (() => void) | undefined;
}

/** The menu list a node belongs to: the nearest above it, so a submenu's items are its own and never the outer menu's. */
export const listOf = (node: Element | null): Element | null => node?.closest(`[slot="menu"],${MENU}`) ?? null;

/** An item that opens a submenu: a trigger in the submenu's host, or a button of the page's that names one. */
export const opensMenu = (item: Element): boolean => item.getAttribute('slot') === 'trigger' || menuBy(item) !== null;

/** What has the closing and the opening of the menu around `menu`, or null for a menu that is no submenu: the outer menu's host, or itself where it is the page's own. */
export const outerOf = (menu: Element): StackHost | null => {
  const list = listOf(isOwn(menu) ? menu.parentElement : (menu.parentElement?.parentElement ?? null));
  if (list === null || isOwn(list)) return list as StackHost | null;
  const outer = list.parentElement;
  return outer?.hasAttribute('data-vera-menu') ? (outer as StackHost) : null;
};

/** The first menu of the stack `menu` is in, by its host: its own, when it is no submenu. */
export const topOf = (menu: Element, host: StackHost): StackHost => {
  const outer = outerOf(menu);
  return outer === null ? host : topOf(isOwn(outer) ? outer : outer.querySelector(':scope > [slot="menu"]')!, outer);
};

/** A mouse passing over the item opens nothing. */
const OPEN_MS = 100;
/** Long enough to cross a corner of the next item on the way to the submenu. */
const CLOSE_MS = 300;

/**
 * Opens a submenu under a resting mouse, and closes it once the mouse has rested elsewhere in the outer menu. Focus stays
 * where it is: a key goes on from there. A touch or a pen presses the item instead.
 *
 * @param list The outer menu
 * @return Takes the listeners off
 */
export const hoverOpens = (list: Element, win: Window, menu: { over: (node: Node) => boolean; opens: () => boolean; isOpen: () => boolean; open: () => void; close: () => void }): (() => void) => {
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
    const over = menu.over(event.target as Node);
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
