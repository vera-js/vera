/**
 * **<vera-menubar>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * A thin parent over menus that work alone: each child with a `slot="trigger"` button and a `slot="menu"` popover beside it (a
 * `<vera-menu>`) is one item of the bar, and so is a plain button or link. The bar adds what a row of them lacks: the roles, one Tab
 * stop, Left and Right along it and across an open menu, letters, and a mouse that switches menus only while one is open. The
 * platform keeps one menu open (`popover="auto"`) and closes it.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, isPopoverOpen } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { rovingFocus } from '@vera-hooks/roving-focus';
import { createTypeahead } from '@vera-hooks/typeahead';
import { PROSE } from './diagnostics.js';
import { LOOK, SHEET } from './menubar/sheet.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. */
export const options = { tag: 'vera-menubar', ownsChildren: true } as const;

/** What the bar asks of a menu: opening with focus left where it is. `<vera-menu>` has it. */
type MenuHost = HTMLElement & { show?: (focus: 'none') => void };

const MARK = 'data-vera-menubar';
const menuOf = (item: Element): HTMLElement | null => item.parentElement?.querySelector<HTMLElement>(':scope>[slot="menu"]') ?? null;
/** Focusable and inert, as the APG asks. */
const off = (item: Element): boolean => item.getAttribute('aria-disabled') === 'true';

/** The bar's items, in order: each menu's trigger, and a button or a link that is a child itself. */
const itemsOf = (host: Element): HTMLElement[] =>
  [...host.children].flatMap((child) => {
    const item = child.matches('button,a[href]') ? child : child.querySelector(':scope>[slot="trigger"]');
    return item === null ? [] : [item as HTMLElement];
  });

/** Development: what is missing, or a bar that is a site's navigation. */
const warn = (host: Element): void => {
  const subject = `<${host.localName}>`;
  if (!host.hasAttribute('aria-label') && !host.hasAttribute('aria-labelledby')) console.warn(diagnostic('menubar', subject, 'menubar-no-name', __DEV__ && PROSE['menubar-no-name']()));
  const ends = [...host.querySelectorAll('button,a[href]')].filter((node) => !node.matches('[slot="trigger"]'));
  if (ends.length > 0 && ends.every((node) => node.localName === 'a')) console.warn(diagnostic('menubar', subject, 'menubar-navigation', __DEV__ && PROSE['menubar-navigation']()));
};

/** The setup: no render (the children are the author's). One effect, before paint: the roles are there before focus can be. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      const win = host.ownerDocument.defaultView;
      if (win === null) return undefined;
      adoptOwnSheet(host, SHEET, LOOK);
      host.setAttribute(MARK, '');
      const roled: Element[] = [];
      const role = (node: Element, name: string): void => {
        if (node.hasAttribute('role')) return;
        node.setAttribute('role', name);
        roled.push(node);
      };
      role(host, 'menubar');

      const items = (): HTMLElement[] => itemsOf(host);
      const open = (): HTMLElement | null =>
        items().find((item) => {
          const menu = menuOf(item);
          return menu !== null && isPopoverOpen(menu);
        }) ?? null;
      /** Another item is the bar's now: its menu opens with focus left on the item, or, where it has none to open, the open one closes. */
      const follow = (item: Element): void => {
        const was = open();
        if (was === null || was === item) return;
        const next = item.parentElement as MenuHost;
        if (menuOf(item) !== null && next.show !== undefined && !off(item) && !item.matches(':disabled')) next.show('none');
        else menuOf(was)?.hidePopover();
      };
      const roving = rovingFocus(host, { items, orientation: 'horizontal', onMove: follow });
      const go = (item: HTMLElement): void => {
        roving.focus(item);
        follow(item);
      };
      const typeahead = createTypeahead();

      /** The item a key or a pointer is on: the bar's own, not one inside its menu. */
      const itemAt = (event: Event): HTMLElement | null => {
        const path = event.composedPath();
        return items().find((item) => path.includes(item)) ?? null;
      };

      const onKey = (event: KeyboardEvent): void => {
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
        const all = items().filter((item) => !item.matches(':disabled'));
        const item = itemAt(event);
        if (item !== null) {
          /** A letter goes to the bar's next item that starts with it. Space is the button's own. */
          if (event.key.length !== 1 || event.key === ' ') return;
          const to = typeahead.type(event.key, event.timeStamp, all.map((each) => ({ label: (each.textContent ?? '').trim() })), Math.max(0, all.indexOf(item)));
          if (to >= 0 && all[to] !== item) go(all[to]);
          return;
        }
        /** From inside the open menu, which has no use for Left and Right, unless a field in it does. */
        if (event.shiftKey || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
        const target = event.composedPath()[0] as Element;
        const from = open();
        if (from === null || !menuOf(from)?.contains(target) || target.matches('input,textarea,select,[contenteditable]')) return;
        event.preventDefault();
        const by = (event.key === 'ArrowRight') === host.matches(':dir(rtl)') ? -1 : 1;
        const to = all[(all.indexOf(from) + by + all.length) % all.length];
        if (to !== undefined && to !== from) go(to);
      };

      /** First, in capture: an `aria-disabled` item takes focus and opens nothing, by a press or by its arrows. */
      const onDisabled = (event: Event): void => {
        const { key } = event as KeyboardEvent;
        if (event.type === 'keydown' && key !== 'ArrowDown' && key !== 'ArrowUp') return;
        const item = itemAt(event);
        if (item === null || !off(item)) return;
        event.preventDefault();
        event.stopPropagation();
      };

      /** A mouse with no button down, and only while a menu is open: a hover opens nothing by itself. */
      const onOver = (event: PointerEvent): void => {
        if (event.pointerType !== 'mouse' || event.buttons !== 0 || open() === null) return;
        const item = itemAt(event);
        if (item !== null && !item.matches(':disabled') && open() !== item) go(item);
      };

      const track = (): void => {
        for (const item of items()) role(item, 'menuitem');
        roving.refresh();
      };
      track();
      /** A menu or an item added later, or a trigger rendered after its menu. */
      const observer = new win.MutationObserver(track);
      observer.observe(host, { childList: true, subtree: true });
      host.addEventListener('click', onDisabled, true);
      host.addEventListener('keydown', onDisabled, true);
      host.addEventListener('keydown', onKey);
      host.addEventListener('pointerover', onOver);
      /** Development: a task later, so a framework that appends the menus after the host has run. */
      const timer = __DEV__ ? win.setTimeout(() => warn(host), 0) : 0;
      return () => {
        if (__DEV__) win.clearTimeout(timer);
        observer.disconnect();
        roving.release();
        host.removeEventListener('click', onDisabled, true);
        host.removeEventListener('keydown', onDisabled, true);
        host.removeEventListener('keydown', onKey);
        host.removeEventListener('pointerover', onOver);
        for (const node of roled) node.removeAttribute('role');
        host.removeAttribute(MARK);
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
