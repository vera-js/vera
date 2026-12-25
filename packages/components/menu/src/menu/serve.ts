/**
 * **One menu served**: its items, its keys, its submenus and its place, for the tag and for the page's own menu (`./plain`). It is served for one opener: another button, or another
 * element whose context menu it is, has it served anew.
 */
import { ariaShortcut, borrow, borrowStyle, createStandIn, focusBack, isNews, isPopoverOpen, itemText, keepPlaced, markPlaced, nextId, platformOf, unmarkPlaced } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { rovingFocus } from '@verajs/hooks/roving-focus';
import { createTypeahead } from '@verajs/hooks/typeahead';
import { PROSE } from '../diagnostics.js';
import type { BeforeMenuOpenDetail, MenuActionDetail, MenuActionReason, MenuFocus, Served, StackHost } from '../types.js';
import { hoverOpens, listOf, opensMenu, outerOf, topOf } from './submenu.js';

const ITEM = 'button, a[href], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]';
const inert = (item: Element): boolean => item.getAttribute('aria-disabled') === 'true';

type Seat = {
  /** What sends the events, and what a stack finds the menu by: the tag, or the page's own menu itself. */
  host: StackHost;
  menu: HTMLElement;
  /** The button that opens it, or the element whose context menu it is. */
  trigger: HTMLElement | null;
  target: HTMLElement | null;
  /** How development names it. */
  subject: string;
  /** Where the one node of ours goes, in the menu's own tree. */
  parent: Node;
  /** The items, each time they are read anew. */
  dressed?: (items: readonly HTMLElement[]) => void;
};

/** One menu with its trigger or its target. Everything written on the author's nodes is given back at the release. */
export const serve = ({ host, menu, trigger, target, subject, parent, dressed }: Seat): Served => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const lent = borrow();
  const menuStyle = borrowStyle(menu);
  const triggerStyle = trigger === null ? null : borrowStyle(trigger);
  /** The page's own menu is served anew for each of its openers, and says a thing once. */
  const isNew = __DEV__ && (host !== menu || isNews(menu, '_$veraMenuServed$', ''));
  /**
   * The menu this one is a submenu of, looked for when it matters: under a tag of its own (the `./element` entry) the outer
   * menu can be defined after this one. A context menu is opened from its target, never from an item.
   */
  const outer = (): StackHost | null => (trigger === null ? null : outerOf(menu));
  const id = nextId('vm');
  const name = `--_vera-menu-${id}`;
  if (!menu.id) lent.write(menu, 'id', `${id}-menu`);
  lent.write(menu, 'role', 'menu');
  if (host !== menu) {
    lent.write(menu, 'data-vera-part', 'menu');
    lent.write(menu, 'data-vera-menu', '');
  }
  lent.write(menu, 'tabindex', '-1');
  if (!menu.hasAttribute('popover')) lent.write(menu, 'popover', 'auto');
  lent.write(menu, 'hidden', null);
  const use = (anchorName: string) => menuStyle.write('--_vera-menu-anchor', anchorName);
  use(name);

  if (trigger !== null) {
    if (!trigger.id) lent.write(trigger, 'id', `${id}-trigger`);
    lent.write(trigger, 'aria-haspopup', 'menu');
    lent.write(trigger, 'aria-controls', menu.id);
    lent.write(trigger, 'popovertarget', menu.id);
    triggerStyle?.write('anchor-name', name);
    if (!menu.hasAttribute('aria-label')) lent.write(menu, 'aria-labelledby', trigger.id);
  } else {
    if (__DEV__ && isNew && !menu.hasAttribute('aria-label') && !menu.hasAttribute('aria-labelledby'))
      console.warn(diagnostic('menu', subject, 'menu-no-label', __DEV__ && PROSE['menu-no-label']()));
  }

  /** Passed over by keys, typing and opening: natively `disabled`, or hidden, itself or by a group in the menu. `aria-disabled` stays reachable (the APG). */
  const skip = (item: Element): boolean => (item as HTMLButtonElement).disabled === true || menu.contains(item.closest('[hidden]'));
  /** Whether a node is this menu's own, and not a submenu's. */
  const own = (node: Element): boolean => listOf(node) === menu;
  /** The items, roles set: `menuitem` unless the author wrote a checkable role; `<hr>` a separator. Written only where it differs: each key asks for them. */
  const items = (): HTMLElement[] => {
    const all = [...menu.querySelectorAll<HTMLElement>(ITEM)].filter(own);
    for (const item of all) {
      if (!item.getAttribute('role')?.startsWith('menuitem')) lent.write(item, 'role', 'menuitem');
    }
    for (const rule of menu.querySelectorAll('hr')) if (own(rule)) lent.write(rule, 'role', 'separator');
    return all;
  };
  const mac = platformOf(win.navigator) === 'apple';
  /**
   * The items as they are now: here, and at each opening, since the page may have added some. What left the menu since
   * is given back first, so a menu the page renders anew at each opening holds none of its old items.
   */
  const dress = (): void => {
    lent.giveBack((node) => node !== trigger && !menu.contains(node));
    const all = items();
    for (const item of all) {
      /** A shown shortcut is hidden from the item's name and, where it parses as words, said by `aria-keyshortcuts`. */
      const shown = item.querySelector(':scope > kbd, :scope > vera-kbd, :scope > [data-vera-keys]');
      if (shown === null) continue;
      lent.write(shown, 'aria-hidden', 'true');
      const said = ariaShortcut(shown.getAttribute(shown.localName === 'vera-kbd' ? 'keys' : 'data-vera-keys') ?? shown.textContent ?? '', mac);
      if (said !== null && !item.hasAttribute('aria-keyshortcuts')) lent.write(item, 'aria-keyshortcuts', said);
    }
    dressed?.(all);
  };
  dress();
  if (__DEV__ && isNew && menu.querySelector('a:not([href])') !== null)
    console.warn(diagnostic('menu', subject, 'menu-link-no-href', __DEV__ && PROSE['menu-link-no-href']()));

  /** Where focus goes when the menu opens: set by the gesture that opens it, read as we open it, or at the `toggle` of an opening that is not ours. */
  let focusOnOpen: MenuFocus = 'menu';
  /** Whether this opening has taken the focus: its `toggle` leaves it where a fast key has moved it since. */
  let entered = false;
  /** The key that is about to click an item (Enter or Space), read by the click it causes. */
  let pressed: string | null = null;
  const typeahead = createTypeahead();

  /**
   * Made at the first open that needs it: over a trigger a transform moves (Firefox anchors the menu where the trigger
   * would be without it), and at the pointer in context mode, in the top layer so no transformed ancestor offsets it.
   */
  const standIn = /*@__NOINLINE__*/ createStandIn({ popup: menu, trigger, parent, name, use, part: 'point' });

  {
    const roving = rovingFocus(menu, {
      items,
      orientation: 'vertical',
      skip,
    });
    const reachable = () => items().filter((item) => !skip(item));
    const focusAt = (where: MenuFocus) => {
      if (where === 'menu') return menu.focus();
      if (where === 'none') return;
      const item = reachable().at(where === 'first' ? 0 : -1);
      if (item) roving.focus(item);
    };
    /** Read from the popover itself: its `toggle` comes a task later. */
    const open = () => isPopoverOpen(menu);
    /** On a menu that another component shows itself: where its next `toggle` puts the focus. */
    const asked = menu as { _$veraMenuFocus$?: MenuFocus | undefined };
    /** Open, with its items as they are now and the focus in it. */
    const enter = (where: MenuFocus) => {
      entered = true;
      dress();
      /** Asked again, for its word on a menu that opens with no item to reach. */
      if (__DEV__ && reachable().length === 0) roving.refresh();
      focusAt(where);
      asked._$veraMenuFocus$ = undefined;
      changes.observe(menu, { childList: true, subtree: true });
    };
    /**
     * Our own opening, with its trigger as the source, so the platform ties the two as it does for a press. Entered at once: the `toggle` comes a task
     * later, and a key pressed before it would go to what had the focus.
     */
    const reveal = (where: MenuFocus) => {
      focusOnOpen = where;
      menu.showPopover(trigger === null ? undefined : { source: trigger });
      /** The page may have kept it closed. */
      if (open()) enter(where);
    };
    /** The arrow that goes into a submenu, and the one that comes back out of it. */
    const inward = () => (menu.matches(':dir(rtl)') ? 'ArrowLeft' : 'ArrowRight');
    const outward = () => (menu.matches(':dir(rtl)') ? 'ArrowRight' : 'ArrowLeft');
    const holdsFocus = () => menu.contains((menu.getRootNode() as Document | ShadowRoot).activeElement);
    /** Focus goes back only from the menu, or from nowhere: a command that moved it (to a rename field, into a dialog) keeps it. */
    const close = () => {
      const back = holdsFocus() || doc.activeElement === null || doc.activeElement === doc.body;
      if (open()) menu.hidePopover();
      if (back) (trigger ?? target)?.focus();
    };

    /** The whole stack: hiding the first menu hides every submenu in it. */
    const closeAll = () => (/*@__NOINLINE__*/ topOf(menu, host)._$menuClose$ ?? close)();

    /** The trigger: the platform toggles the popover; the keys and the click only say where focus goes. */
    const onTriggerKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      /** On a submenu's item, Up and Down are the outer menu's. */
      if (outer() === null ? event.key === 'ArrowDown' || event.key === 'ArrowUp' : event.key === inward()) {
        event.preventDefault();
        /** A menu a script opened is still gone into. */
        if (inert(event.currentTarget as Element) && !open()) return;
        show(event.key === 'ArrowUp' ? 'last' : 'first');
      }
    };
    const onTriggerClick = (event: MouseEvent) => {
      /** Focusable and inert: the platform's own opening runs after this event, and not after a canceled one. A menu a script opened still closes. */
      if (inert(event.currentTarget as Element) && !open()) return event.preventDefault();
      focusOnOpen = event.detail === 0 ? 'first' : 'menu';
      /** A submenu the mouse has already opened is gone into: the platform's own action would close it. */
      if (open() && outer() !== null) {
        event.preventDefault();
        return focusAt(focusOnOpen);
      }
      /** Before the platform's own `popovertarget` action, which runs after this event. */
      if (!open()) standIn.over();
    };

    /** Placed at the pointer, or for a key at the focused element's block end, and focused by how it opened, or where asked. */
    const at = (keyed: Element | null, x: number, y: number, where: MenuFocus = keyed === null ? 'menu' : 'first') => {
      const box = keyed?.getBoundingClientRect();
      /** The line's start: its right edge, right to left. */
      const start = box === undefined ? 0 : keyed !== null && win.getComputedStyle(keyed).direction === 'rtl' ? box.right : box.left;
      if (open()) menu.hidePopover();
      if (box) standIn.at(start, box.bottom);
      else standIn.at(x, y);
      reveal(where);
    };

    const onBeforeToggle = (event: Event) => {
      const inside = outer() !== null;
      if ((event as ToggleEvent).newState === 'open') {
        entered = false;
        /** The page may set the items for what was pressed, or keep the menu closed. */
        const detail: BeforeMenuOpenDetail = { target };
        if (!host.dispatchEvent(new win.CustomEvent('beforemenuopen', { detail, bubbles: true, cancelable: true }))) {
          focusOnOpen = 'menu';
          return event.preventDefault();
        }
        /** The sheet reads one name; the tag's own is the author's on its menu. */
        lent.write(menu, 'data-vera-placement', menu.getAttribute(host === menu ? 'data-vera-placement' : 'data-placement') ?? (inside ? 'inline-end' : null));
        markPlaced(menu);
      } else {
        keepPlaced(menu);
        /** The platform gives focus back for the first popover of a stack only: Escape in a submenu would leave it nowhere. */
        if (inside && holdsFocus()) trigger?.focus();
      }
      if (!inside) focusBack(menu, event);
    };

    /**
     * The mark of the button that opened it while it is open, for a sheet to ask. In its place `:has(> [slot="menu"]:popover-open)` made every popover of a page, ours or not,
     * restyle all of it where the page had a `:has()` of its own on the body (an app of 6,000 elements, Chrome 159: 38 ms a popover against 0.6).
     */
    const tell = () => {
      if (trigger !== null) lent.write(trigger, 'data-vera-expanded', open() ? '' : null);
    };
    /** The popover opened or closed: focus by modality on open; back to the trigger when focus was inside on close. */
    const onToggle = (event: Event) => {
      const opened = (event as ToggleEvent).newState === 'open';
      tell();
      if (opened) {
        if (!entered) enter(asked._$veraMenuFocus$ ?? focusOnOpen);
      } else {
        changes.disconnect();
        pressed = null;
        standIn.closed();
      }
      /** Said for one opening; asked of an open menu, it is done with at its close. */
      focusOnOpen = 'menu';
    };

    /** Items the page puts in while the menu is open are items too, and one that had the focus as it was replaced leaves it to the menu. */
    let within = false;
    const onFocus = (event: Event) => {
      const to = event.type === 'focusin' ? event.target : (event as FocusEvent).relatedTarget;
      if (to !== null) within = menu.contains(to as Node);
    };
    const changes = new win.MutationObserver(() => {
      dress();
      const at = (menu.getRootNode() as Document | ShadowRoot).activeElement;
      if (within && (at === null || at === doc.body)) menu.focus();
    });

    /** In the menu: from the menu itself the first arrow reaches an item; Tab closes and moves on; typing jumps. */
    const onMenuKey = (event: KeyboardEvent) => {
      /** A submenu's keys come through here too. */
      if (!own(event.target as Element)) return;
      if (event.key === 'Tab') {
        closeAll();
        return;
      }
      if (event.key === outward() && outer() !== null) {
        event.preventDefault();
        close();
        return;
      }
      if (event.target === menu && (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End')) {
        event.preventDefault();
        focusAt(event.key === 'ArrowUp' || event.key === 'End' ? 'last' : 'first');
        return;
      }
      const item = (event.target as Element).closest?.(ITEM);
      if (event.key === 'Enter' || event.key === ' ') {
        /** Held down: the press that opened the menu, or one that has chosen already. */
        if (item && event.repeat) return event.preventDefault();
        if (item) pressed = event.key;
        /** A link or a non-button item takes Space as a click, as a button does. */
        if (event.key === ' ' && item && item.localName !== 'button') {
          event.preventDefault();
          (item as HTMLElement).click();
        }
        return;
      }
      if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && event.key !== ' ') {
        const all = reachable();
        const index = typeahead.type(event.key, event.timeStamp, all.map((entry) => ({ label: itemText(entry) })), Math.max(0, all.indexOf(item as HTMLElement)));
        if (index >= 0) roving.focus(all[index]);
      }
    };

    /**
     * An Enter that went down elsewhere, where the page opened this menu, and is pressed on: its keypress comes to the item that has the focus now, and would
     * choose it. A field of the page's own in the menu keeps its Enter.
     */
    const onMenuPress = (event: KeyboardEvent) => {
      if (event.key === 'Enter' && pressed === null && own(event.target as Element) && (event.target as Element).closest?.(ITEM)) event.preventDefault();
    };

    /** An item chosen: its own click has run (it is this event); then `menuaction`, then close unless kept open. */
    const onMenuClick = (event: MouseEvent) => {
      const item = (event.target as Element).closest?.(ITEM);
      /** A submenu answers for its own items. */
      if (item && !own(item)) return;
      /** A pointer's click has a count: a key whose click never came (it was let go elsewhere) says nothing about this one. */
      const key = event.detail === 0 ? pressed : null;
      pressed = null;
      if (!item || !menu.contains(item)) return;
      if (inert(item)) {
        event.preventDefault();
        return;
      }
      /** A submenu's item opens it, and is no choice. */
      if (opensMenu(item)) return;
      const role = item.getAttribute('role');
      let checked: boolean | null = null;
      if (role === 'menuitemradio') {
        const group = item.closest('[role="group"], fieldset') ?? menu;
        for (const other of group.querySelectorAll('[role="menuitemradio"]')) if (own(other)) other.setAttribute('aria-checked', String(other === item));
        checked = true;
      } else if (role === 'menuitemcheckbox') {
        checked = item.getAttribute('aria-checked') !== 'true';
        item.setAttribute('aria-checked', String(checked));
      }
      const reason: MenuActionReason = event.detail === 0 ? 'keyboard' : 'pointer';
      const detail: MenuActionDetail = { item, value: item.getAttribute('value') ?? itemText(item), checked, reason, target };
      const go = host.dispatchEvent(new win.CustomEvent('menuaction', { detail, bubbles: true, cancelable: true }));
      const stay = !go || item.hasAttribute(host === menu ? 'data-vera-keep-open' : 'data-keep-open') || (key === ' ' && checked !== null);
      if (!stay) closeAll();
    };

    /** The menu list around this one, whoever serves it. */
    const list = trigger === null ? null : listOf(menu.parentElement);
    const show = (where: MenuFocus): void => {
      /** Its `toggle` may not have come yet: this call says where focus goes. */
      if (open()) return enter(where);
      if (target !== null) return at(target, 0, 0, where);
      /** A submenu is shown in an open menu. */
      const around = outer();
      if (around !== null && !isPopoverOpen(list as HTMLElement)) around._$menuShow$?.('none');
      standIn.over();
      reveal(where);
    };
    host._$menuShow$ = show;
    host._$menuClose$ = close;
    const unhover =
      list === null
        ? undefined
        : /*@__NOINLINE__*/ hoverOpens(list, win, {
            over: (node) => trigger!.contains(node) || menu.contains(node),
            isOpen: open,
            opens: () => trigger !== null && !skip(trigger) && !inert(trigger) && outer() !== null,
            open: () => {
              standIn.over();
              reveal('none');
            },
            close,
          });
    /** One list, so none that is put on is left on. */
    const hear = (on: boolean): void => {
      /** Both take the same arguments; the type is the first one's, since a union of the two cannot be called with a listener. */
      const method = (on ? 'addEventListener' : 'removeEventListener') as 'addEventListener';
      trigger?.[method]('keydown', onTriggerKey);
      trigger?.[method]('click', onTriggerClick);
      menu[method]('beforetoggle', onBeforeToggle);
      menu[method]('toggle', onToggle);
      menu[method]('keydown', onMenuKey);
      menu[method]('keypress', onMenuPress);
      menu[method]('click', onMenuClick);
      menu[method]('focusin', onFocus);
      menu[method]('focusout', onFocus);
    };
    hear(true);
    /** One opened before the script came. */
    tell();
    const release = () => {
      changes.disconnect();
      host._$menuShow$ = undefined;
      host._$menuClose$ = undefined;
      unhover?.();
      hear(false);
      standIn.release();
      roving.release();
      if (open()) menu.hidePopover();
      unmarkPlaced(menu);
      triggerStyle?.giveBack();
      menuStyle.giveBack();
      lent.giveBack();
    };
    return { show, at, release };
  }
};
