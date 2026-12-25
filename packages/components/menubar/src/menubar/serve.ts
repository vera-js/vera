/** **One menu bar served**, the tag's or the page's own (`./plain`): its roles, its one tab stop, its keys and the mouse. */
import { isPopoverOpen, itemText } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { rovingFocus } from '@verajs/hooks/roving-focus';
import { createTypeahead } from '@verajs/hooks/typeahead';
import { PROSE } from '../diagnostics.js';

/** What the bar asks of a menu: opening with focus left where it is. `<vera-menu>` has it. */
interface MenuHost extends HTMLElement { show?: (focus: 'none') => void }

/** What one of the page's own (`@vera-components/menu/plain`) reads as it opens: where the focus goes. */
interface OwnMenu extends HTMLElement { _$veraMenuFocus$?: 'none' }

/** An item's menu: the one its button names, or beside it in a `<vera-menu>`. */
const menuOf = (item: Element): HTMLElement | null => {
  const id = item.getAttribute('popovertarget');
  const own = id ? (item.getRootNode() as Document | ShadowRoot).getElementById?.(id) : null;
  return own?.matches('[data-vera-menu][popover]') ? own : (item.parentElement?.querySelector<HTMLElement>(':scope>[slot="menu"]') ?? null);
};
/** Shows it with the focus left on its item; false where there is nothing that can. */
const show = (item: HTMLElement, menu: HTMLElement): boolean => {
  const host = item.parentElement as MenuHost;
  if (menu.getAttribute('slot') === 'menu') {
    host.show?.('none');
    return host.show !== undefined;
  }
  (menu as OwnMenu)._$veraMenuFocus$ = 'none';
  menu.showPopover({ source: item });
  return true;
};
/** Focusable and inert, as the APG asks. */
const off = (item: Element): boolean => item.getAttribute('aria-disabled') === 'true';

/** The bar's items, in order: each menu's trigger, and a button or a link that is a child itself. */
const itemsOf = (host: Element): HTMLElement[] =>
  [...host.children].flatMap((child) => {
    const item = child.matches('button,a[href]') ? child : child.querySelector(':scope>[slot="trigger"]');
    return item === null ? [] : [item as HTMLElement];
  });

/** Development: what is missing, or a bar that is a site's navigation. */
const warn = (host: Element, subject: string): void => {
  if (!host.hasAttribute('aria-label') && !host.hasAttribute('aria-labelledby')) console.warn(diagnostic('menubar', subject, 'menubar-no-name', __DEV__ && PROSE['menubar-no-name']()));
  const ends = [...host.querySelectorAll('button,a[href]')].filter((node) => !node.matches('[slot="trigger"],[popovertarget]'));
  if (ends.length > 0 && ends.every((node) => node.localName === 'a')) console.warn(diagnostic('menubar', subject, 'menubar-navigation', __DEV__ && PROSE['menubar-navigation']()));
};

/** Everything of ours goes with the release. `subject` is how development names it. */
export const serveBar = (host: HTMLElement, subject: string): (() => void) => {
  const win = host.ownerDocument.defaultView as Window & typeof globalThis;
  /** What has a role of ours, and which. */
  const roled = new Map<Element, string>();
  const role = (node: Element, name: string): void => {
    if (node.hasAttribute('role')) return;
    node.setAttribute('role', name);
    roled.set(node, name);
  };
  /** A role the page has written since is the page's. */
  const unrole = (node: Element): void => {
    if (node.getAttribute('role') === roled.get(node)) node.removeAttribute('role');
    roled.delete(node);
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
    if (was === item || (was === null && !switching)) return;
    const menu = menuOf(item);
    if (menu !== null && !off(item) && !item.matches(':disabled') && show(item as HTMLElement, menu)) return;
    if (was !== null) menuOf(was)?.hidePopover();
  };
  /** A hover closed the open menu over an item with none to open: until the mouse, focus or a press says otherwise it still switches. */
  let switching = false;
  const stop = (): void => {
    switching = false;
  };
  const onLeave = (event: FocusEvent): void => {
    if (!host.contains(event.relatedTarget as Node | null)) stop();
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
      const to = typeahead.type(event.key, event.timeStamp, all.map((each) => ({ label: itemText(each) })), Math.max(0, all.indexOf(item)));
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
    /** Counted with the disabled ones in: the open one's own item may have become one. */
    const whole = items();
    let at = whole.indexOf(from);
    do at = (at + by + whole.length) % whole.length;
    while (whole[at] !== from && whole[at].matches(':disabled'));
    if (whole[at] !== from) go(whole[at]);
  };

  /** In capture, before the page's own: an `aria-disabled` button or link of the bar does nothing. A menu's trigger is the menu's to refuse. */
  const onDisabled = (event: Event): void => {
    const item = itemAt(event);
    if (item === null || !off(item) || menuOf(item) !== null) return;
    event.preventDefault();
    event.stopPropagation();
  };

  /** A mouse with no button down, and only while a menu is open: a hover opens nothing by itself. */
  const onOver = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse' || event.buttons !== 0) return;
    const was = open();
    if (was === null && !switching) return;
    const item = itemAt(event);
    if (item === null || item === was || item.matches(':disabled')) return;
    switching = true;
    go(item);
  };

  const track = (): void => {
    const now = items();
    for (const node of [...roled.keys()]) if (node !== host && !now.includes(node as HTMLElement)) unrole(node);
    for (const item of now) role(item, 'menuitem');
    roving.refresh();
  };
  track();
  /** A menu or an item added later, or a trigger rendered after its menu. */
  const observer = new win.MutationObserver((records) => {
    /** Not what changes inside a menu. */
    if (records.some(({ target }) => target === host || (target.parentNode === host && !(target as Element).matches('[popover]')))) track();
  });
  observer.observe(host, { childList: true, subtree: true });
  host.addEventListener('click', onDisabled, true);
  host.addEventListener('keydown', onKey);
  host.addEventListener('pointerover', onOver);
  host.addEventListener('pointerleave', stop);
  host.addEventListener('pointerdown', stop);
  host.addEventListener('keydown', stop, true);
  host.addEventListener('focusout', onLeave);
  /** Development: a task later, so a framework that appends the menus after the host has run. */
  const timer = __DEV__ ? win.setTimeout(() => host.isConnected && warn(host, subject), 0) : 0;
  return () => {
    if (__DEV__) win.clearTimeout(timer);
    observer.disconnect();
    roving.release();
    host.removeEventListener('click', onDisabled, true);
    host.removeEventListener('keydown', onKey);
    host.removeEventListener('pointerover', onOver);
    host.removeEventListener('pointerleave', stop);
    host.removeEventListener('pointerdown', stop);
    host.removeEventListener('keydown', stop, true);
    host.removeEventListener('focusout', onLeave);
    for (const node of [...roled.keys()]) unrole(node);
  };
};
