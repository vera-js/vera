/**
 * **<vera-menu>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * An action menu over the author's own markup, wired in place. A direct child `<button slot="trigger">` opens it (or, with
 * `opener="context"`, a `contextmenu` on the `slot="target"` child); a direct child `slot="menu"` holds the items:
 * `<button>`s, `<a href>`s, `<hr>`s and groups. The menu is the platform's `popover="auto"` (top layer, light dismiss,
 * Escape), placed under its trigger by CSS anchor positioning with flips, and the trigger opens it by `popovertarget`.
 * Served with `popover` and `popovertarget` already written, it opens and closes before any script runs.
 *
 * Focus follows how it opened: a key (or a screen reader's click, `detail === 0`) focuses the first item, ArrowUp the
 * last; a pointer focuses the menu itself, and the first arrow then moves to an item. The arrows, Home and End move one
 * tab stop (`@verajs/hooks/roving-focus`), and typing jumps (`@verajs/hooks/typeahead`). A natively `disabled` or hidden item is
 * skipped; an `aria-disabled="true"` item is reachable and does nothing (the APG). Choosing an item: its own `click` runs
 * first (the author's handler), then a bubbling, cancelable `menuaction` on the host (canceling keeps the menu open; it
 * cannot undo the click). Enter and a pointer close the menu; Space on a checkbox or radio item toggles it and keeps the
 * menu open (React Aria's split, the APG's), and an item marked `data-keep-open` always stays.
 *
 * A `<vera-menu>` among the items is a submenu (`menu/submenu.ts`): its trigger is an item here, and its own items are its own.
 */
import { effect } from '@verajs/core';
import { adoptOwnSheet, borrow, borrowStyle, createStandIn, isPopoverOpen, itemText, markCrossed, nextId, platformOf, serveFound, shortcutModifier, type ShortcutModifier } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { rovingFocus } from '@verajs/hooks/roving-focus';
import { createTypeahead } from '@verajs/hooks/typeahead';
import { PROSE } from './diagnostics.js';
import { LOOK, SHEET } from './menu/styles.js';
import { hoverOpens, listOf, outerOf, topOf, type StackHost } from './menu/submenu.js';

/** Where focus goes as the menu opens: an item, the menu itself, or nowhere (it stays where it is). */
export type MenuFocus = 'first' | 'last' | 'menu' | 'none';

/** The tag, the element's declared attributes and its method, handed to core's `define` by `register.ts`. */
export const options = {
  tag: 'vera-menu',
  attributes: ['opener'],
  ownsChildren: true,
  methods: {
    /** Opens the menu as a press on its trigger does; open already, it moves focus only. */
    show(this: MenuHost, focus: MenuFocus = 'first') {
      this._$menuShow$?.(focus);
    },
  },
} as const;

/** What `define` hands the setup: the element, with its declared attribute as a prop. */
export interface MenuHost extends HTMLElement {
  opener: string | null;
  show(focus?: MenuFocus): void;
  /** The connected setup's own opening, for `show()`. `_$`, so no build mangles it. */
  _$menuShow$?: (focus: MenuFocus) => void;
  /** Closes the menu and gives focus back, for a submenu whose item was chosen. */
  _$menuClose$?: () => void;
}

/** Why an item was chosen. */
export type MenuActionReason = 'pointer' | 'keyboard';
/** `menuaction`'s detail: the item, its `value` (else its text), its checked state after the choice where it has one. */
export type MenuActionDetail = { item: Element; value: string; checked: boolean | null; reason: MenuActionReason };

const ITEM = 'button, a[href], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]';
const CHECKABLE = /^menuitem(checkbox|radio)$/;
/** What the user types in, whose native menu has paste and spelling: an input that holds text, a textarea, or rich text. */
const WRITABLE = 'textarea,input:not([type="button"],[type="checkbox"],[type="color"],[type="file"],[type="image"],[type="radio"],[type="range"],[type="reset"],[type="submit"]),[contenteditable]:not([contenteditable="false"])';
const inert = (item: Element): boolean => item.getAttribute('aria-disabled') === 'true';

/** Each modifier by ARIA's name. The words an author may write for one are components-utils' (`Mod` is Meta on Apple platforms, Control elsewhere). */
const ARIA_MODIFIER: Readonly<Record<ShortcutModifier, string>> = { ctrl: 'Control', alt: 'Alt', shift: 'Shift', meta: 'Meta' };
/**
 * A shown shortcut in `aria-keyshortcuts`' form ("Control+Shift+K"), or null when it does not parse as words: glyphs
 * such as ⌘ are not guessed. The last part is one character (upper-cased), a function key, or a key name of one word.
 */
const shortcut = (text: string, mac: boolean): string | null => {
  const parts = text.trim().split(/\s*\+\s*/);
  const key = parts.pop() ?? '';
  const said: string[] = [];
  for (const part of parts) {
    const modifier = shortcutModifier(part, mac);
    if (modifier === undefined) return null;
    said.push(ARIA_MODIFIER[modifier]);
  }
  if (/^[!-~]$/.test(key)) said.push(key.toUpperCase());
  else if (/^(F([1-9]|1\d|2[0-4])|[A-Z][a-z]+([A-Z][a-z]+)*)$/.test(key)) said.push(key);
  else return null;
  return said.join('+');
};

type Parts = { menu: HTMLElement | null; trigger: HTMLElement | null; target: HTMLElement | null };
/** The host's own parts, read again whenever its children change: a menu, trigger or target may come after connect. */
const partsOf = (host: MenuHost): Parts => {
  const context = host.opener === 'context';
  return {
    menu: host.querySelector<HTMLElement>(':scope > [slot="menu"]'),
    trigger: context ? null : host.querySelector<HTMLElement>(':scope > [slot="trigger"]'),
    target: context ? host.querySelector<HTMLElement>(':scope > [slot="target"]') : null,
  };
};
/** Development: what is missing, a task after connect, so a framework that appends the parts after the host has run. */
const check = (host: MenuHost, { menu, trigger, target }: Parts): void => {
  if (menu === null) console.warn(diagnostic('menu', '<vera-menu>', 'menu-no-list', __DEV__ && PROSE['menu-no-list']()));
  else if (host.opener === 'context' && target === null) console.warn(diagnostic('menu', '<vera-menu>', 'menu-no-target', __DEV__ && PROSE['menu-no-target']()));
  else if (host.opener !== 'context' && trigger === null) console.warn(diagnostic('menu', '<vera-menu>', 'menu-no-trigger', __DEV__ && PROSE['menu-no-trigger']()));
};

export const setup = (host: MenuHost) => {
  host.setAttribute('data-vera-menu', '');
  effect(() => adoptOwnSheet(host, SHEET, LOOK), { timing: 'layout' });
  effect(() => {
    if (host.ownerDocument.defaultView === null) return undefined;
    return serveFound(
      host,
      () => partsOf(host),
      ({ menu, trigger, target }) => (menu === null || (trigger ?? target) === null ? null : serve(host, menu, trigger, target)),
      (parts) => {
        if (__DEV__) check(host, parts);
      },
    );
  });
};

/** One menu with its trigger or its target. Everything written on the author's nodes is given back at the release. */
const serve = (host: MenuHost, menu: HTMLElement, trigger: HTMLElement | null, target: HTMLElement | null): (() => void) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const lent = borrow();
  const menuStyle = borrowStyle(menu);
  const triggerStyle = trigger === null ? null : borrowStyle(trigger);
  /**
   * The menu this one is a submenu of, looked for when it matters: under a tag of its own (the `./element` entry) the outer
   * menu can be defined after this one. A context menu is opened from its target, never from an item.
   */
  const outer = (): StackHost | null => (trigger === null ? null : outerOf(host));
  const id = nextId('vm');
  const name = `--_vera-menu-${id}`;
  if (!menu.id) lent.write(menu, 'id', `${id}-menu`);
  lent.write(menu, 'role', 'menu');
  lent.write(menu, 'data-vera-part', 'menu');
  lent.write(menu, 'data-vera-menu', '');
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
    if (__DEV__ && !menu.hasAttribute('aria-label') && !menu.hasAttribute('aria-labelledby'))
      console.warn(diagnostic('menu', '<vera-menu>', 'menu-no-label', __DEV__ && PROSE['menu-no-label']()));
  }

  /** Passed over by keys, typing and opening: natively `disabled`, or hidden, itself or by a group in the menu. `aria-disabled` stays reachable (the APG). */
  const skip = (item: Element): boolean => {
    if ((item as HTMLButtonElement).disabled === true) return true;
    const unseen = item.closest('[hidden]');
    return unseen !== null && menu.contains(unseen);
  };
  /** Whether a node is this menu's own, and not a submenu's. */
  const own = (node: Element): boolean => listOf(node) === menu;
  /** The items, roles set: `menuitem` unless the author wrote a checkable role; `<hr>` a separator. Written only where it differs: each key asks for them. */
  const items = (): HTMLElement[] => {
    const all = [...menu.querySelectorAll<HTMLElement>(ITEM)].filter(own);
    for (const item of all) {
      const role = item.getAttribute('role');
      if (role === null || !role.startsWith('menuitem')) lent.write(item, 'role', 'menuitem');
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
    for (const item of items()) {
      /** A shown shortcut is hidden from the item's name and, where it parses as words, said by `aria-keyshortcuts`. */
      const shown = item.querySelector(':scope > kbd, :scope > vera-kbd');
      if (shown === null) continue;
      lent.write(shown, 'aria-hidden', 'true');
      const said = shortcut(shown.localName === 'vera-kbd' ? (shown.getAttribute('keys') ?? '') : (shown.textContent ?? ''), mac);
      if (said !== null && !item.hasAttribute('aria-keyshortcuts')) lent.write(item, 'aria-keyshortcuts', said);
    }
  };
  dress();
  if (__DEV__ && menu.querySelector('a:not([href])') !== null)
    console.warn(diagnostic('menu', '<vera-menu>', 'menu-link-no-href', __DEV__ && PROSE['menu-link-no-href']()));

  /** Where focus goes when the menu opens: set by the gesture that opens it, read at the popover's `toggle`. */
  let focusOnOpen: MenuFocus = 'menu';
  /** The key that is about to click an item (Enter or Space), read by the click it causes. */
  let pressed: string | null = null;
  const typeahead = createTypeahead();

  /**
   * Made at the first open that needs it: over a trigger a transform moves (Firefox anchors the menu where the trigger
   * would be without it), and at the pointer in context mode, in the top layer so no transformed ancestor offsets it.
   */
  const standIn = /*@__NOINLINE__*/ createStandIn({ popup: menu, trigger, parent: host, name, use, part: 'point' });

  {
    const roving = rovingFocus(menu, {
      items,
      orientation: 'vertical',
      skip,
    });
    const reachable = () => items().filter((item) => !skip(item));
    const focusEnd = (end: 'first' | 'last') => {
      const all = reachable();
      const item = end === 'first' ? all[0] : all[all.length - 1];
      if (item) roving.focus(item);
    };
    const focusAt = (where: MenuFocus) => {
      if (where === 'menu') menu.focus();
      else if (where !== 'none') focusEnd(where);
    };
    /** Read from the popover itself: its `toggle` comes a task later. */
    const open = () => isPopoverOpen(menu);
    /** With its trigger as the source, so the platform ties the two as it does for a press. */
    const reveal = () => menu.showPopover(trigger === null ? undefined : { source: trigger });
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
    const closeAll = () => (/*@__NOINLINE__*/ topOf(host as StackHost)._$menuClose$ ?? close)();

    /** The trigger: the platform toggles the popover; the keys and the click only say where focus goes. */
    const onTriggerKey = (event: KeyboardEvent) => {
      /** On a submenu's item, Up and Down are the outer menu's. */
      if (outer() === null ? event.key === 'ArrowDown' || event.key === 'ArrowUp' : event.key === inward()) {
        event.preventDefault();
        /** A menu a script opened is still gone into. */
        if (inert(event.currentTarget as Element) && !open()) return;
        focusOnOpen = event.key === 'ArrowUp' ? 'last' : 'first';
        if (open()) focusEnd(focusOnOpen);
        else {
          standIn.over();
          reveal();
        }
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

    /**
     * Context mode: open at the pointer, over the target; the native menu is not shown. Where `contextmenu` fires on the
     * press (Firefox and WebKit, and macOS), the platform's light dismiss would close a menu shown then at the release
     * (the press began outside it), so it opens in a task after the release: measured on all three engines.
     */
    let held = false;
    /**
     * A press on the target came before this `contextmenu`: then one with `button` -1 is a touch held, placed at the finger.
     * A long press on a touch screen comes as -1, being no mouse button: in Android's WebView (Chromium 158, by hand on an
     * Android phone; Chrome itself not yet read), read as a key, every held card opened its menu below the card, not at the finger. One with no press before it, a context key's or an
     * assistive technology's own, is placed at the target with its first item focused. Kept past the press's end, since an
     * engine may cancel a long press before its `contextmenu`; a key or the `contextmenu` itself clears it.
     */
    let pointed = false;
    /** The native menu of a text field inside the target is the user's; a target that is itself one was given to us. */
    const writes = (event: Event): boolean => {
      const path = event.composedPath();
      return path.slice(0, path.indexOf(target as Element)).some((node) => (node as Element).matches?.(WRITABLE));
    };
    let later = 0;
    let pointAt: [x: number, y: number] = [0, 0];
    const show = () => {
      if (open()) menu.hidePopover();
      standIn.at(...pointAt);
      reveal();
    };
    /**
     * Any press down on the target, not the right button alone: Ctrl with a press on macOS, and a touch held on Android, fire
     * `contextmenu` with the press still down. Its end is heard on the document from the press to its end, and an engine that
     * turns a long press into a cancel ends it too. A press also marks the next `contextmenu` as a pointer's (`pointed`).
     */
    const onPress = () => {
      held = true;
      pointed = true;
      doc.addEventListener('pointerup', onRelease, true);
      doc.addEventListener('pointercancel', onRelease, true);
    };
    const onRelease = () => {
      held = false;
      doc.removeEventListener('pointerup', onRelease, true);
      doc.removeEventListener('pointercancel', onRelease, true);
    };
    /** Placed at the pointer, or for a key at the focused element's block end, and focused by how it opened. */
    const place = (keyed: Element | null, x: number, y: number) => {
      const at = keyed?.getBoundingClientRect();
      /** The line's start: its right edge, right to left. */
      const start = at === undefined ? 0 : keyed !== null && win.getComputedStyle(keyed).direction === 'rtl' ? at.right : at.left;
      pointAt = at ? [start, at.bottom] : [x, y];
      focusOnOpen = at ? 'first' : 'menu';
    };
    /**
     * The keys: Shift with the tenth function key, and the ContextMenu key. Chromium fires its own `contextmenu` for them (`button` -1, at the
     * focused element's center); Firefox and WebKit fire none (measured on Windows, all three engines). So a key marks
     * itself, and after its release the menu opens in a task only if no `contextmenu` came: never both.
     */
    let keyed = false;
    let heard = false;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
        keyed = true;
        pointed = false;
        heard = false;
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (!keyed || !(event.key === 'ContextMenu' || event.key === 'F10')) return;
      keyed = false;
      const at = event.target as Element;
      if (writes(event)) return;
      later = win.setTimeout(() => {
        if (heard) return;
        place(at, 0, 0);
        show();
      }, 0);
    };
    const onHeldEnd = () => {
      doc.removeEventListener('pointerup', onHeldEnd, true);
      doc.removeEventListener('pointercancel', onHeldEnd, true);
      later = win.setTimeout(show, 0);
    };
    const onContext = (event: MouseEvent) => {
      heard = true;
      /** Read and cleared first, so a contextmenu that is not ours (a text field's, one the page took) leaves no mark either. */
      const touched = pointed;
      pointed = false;
      if (event.defaultPrevented || writes(event)) return;
      event.preventDefault();
      place(event.button === -1 && !touched ? (event.target as Element) : null, event.clientX, event.clientY);
      if (!held) return show();
      doc.addEventListener('pointerup', onHeldEnd, true);
      doc.addEventListener('pointercancel', onHeldEnd, true);
    };

    const onBeforeToggle = (event: Event) => {
      const inside = outer() !== null;
      if ((event as ToggleEvent).newState === 'open') {
        if (inside && !menu.hasAttribute('data-placement')) lent.write(menu, 'data-placement', 'inline-end');
        markCrossed(menu);
      } else if (inside && holdsFocus()) {
        /** The platform gives focus back for the first popover of a stack only: Escape in a submenu would leave it nowhere. */
        trigger?.focus();
      }
    };

    /** The popover opened or closed: focus by modality on open; back to the trigger when focus was inside on close. */
    const onToggle = (event: Event) => {
      const opened = (event as ToggleEvent).newState === 'open';
      if (opened) {
        dress();
        focusAt(focusOnOpen);
      } else {
        pressed = null;
        standIn.closed();
      }
      /** Said for one opening; asked of an open menu, it is done with at its close. */
      focusOnOpen = 'menu';
    };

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
        focusEnd(event.key === 'ArrowUp' || event.key === 'End' ? 'last' : 'first');
        return;
      }
      const item = (event.target as Element).closest?.(ITEM);
      if (event.key === 'Enter' || event.key === ' ') {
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
      if (item.getAttribute('slot') === 'trigger') return;
      const role = item.getAttribute('role') ?? '';
      let checked: boolean | null = null;
      if (CHECKABLE.test(role)) {
        if (role === 'menuitemradio') {
          const group = item.closest('[role="group"], fieldset') ?? menu;
          for (const other of group.querySelectorAll('[role="menuitemradio"]')) if (own(other)) other.setAttribute('aria-checked', String(other === item));
          checked = true;
        } else {
          checked = item.getAttribute('aria-checked') !== 'true';
          item.setAttribute('aria-checked', String(checked));
        }
      }
      const reason: MenuActionReason = event.detail === 0 ? 'keyboard' : 'pointer';
      const detail: MenuActionDetail = { item, value: item.getAttribute('value') ?? itemText(item), checked, reason };
      const go = host.dispatchEvent(new win.CustomEvent('menuaction', { detail, bubbles: true, cancelable: true }));
      const stay = !go || item.hasAttribute('data-keep-open') || (key === ' ' && checked !== null);
      if (!stay) closeAll();
    };

    /** The menu list around this one, whoever serves it. */
    const list = trigger === null || host.parentElement === null ? null : listOf(host.parentElement);
    host._$menuShow$ = (where) => {
      if (target !== null && !open()) place(target, 0, 0);
      /** Kept for an opening whose `toggle` has not come yet: the last call says where focus goes. */
      focusOnOpen = where;
      if (open()) return focusAt(where);
      if (target !== null) return show();
      /** A submenu is shown in an open menu. */
      const around = outer();
      if (around !== null && !isPopoverOpen(list as HTMLElement)) around._$menuShow$?.('none');
      standIn.over();
      reveal();
    };
    host._$menuClose$ = close;
    const unhover =
      list === null
        ? undefined
        : /*@__NOINLINE__*/ hoverOpens(host, list, win, {
            isOpen: open,
            opens: () => trigger !== null && !skip(trigger) && !inert(trigger) && outer() !== null,
            open: () => {
              focusOnOpen = 'none';
              standIn.over();
              reveal();
            },
            close,
          });
    trigger?.addEventListener('keydown', onTriggerKey);
    trigger?.addEventListener('click', onTriggerClick);
    target?.addEventListener('contextmenu', onContext);
    target?.addEventListener('pointerdown', onPress);
    target?.addEventListener('keydown', onKey);
    target?.addEventListener('keyup', onKeyUp);
    menu.addEventListener('beforetoggle', onBeforeToggle);
    menu.addEventListener('toggle', onToggle);
    menu.addEventListener('keydown', onMenuKey);
    menu.addEventListener('click', onMenuClick);
    return () => {
      host._$menuShow$ = undefined;
      host._$menuClose$ = undefined;
      unhover?.();
      trigger?.removeEventListener('keydown', onTriggerKey);
      trigger?.removeEventListener('click', onTriggerClick);
      target?.removeEventListener('contextmenu', onContext);
      target?.removeEventListener('pointerdown', onPress);
      target?.removeEventListener('keydown', onKey);
      target?.removeEventListener('keyup', onKeyUp);
      onRelease();
      doc.removeEventListener('pointerup', onHeldEnd, true);
      doc.removeEventListener('pointercancel', onHeldEnd, true);
      win.clearTimeout(later);
      menu.removeEventListener('beforetoggle', onBeforeToggle);
      menu.removeEventListener('toggle', onToggle);
      menu.removeEventListener('keydown', onMenuKey);
      menu.removeEventListener('click', onMenuClick);
      standIn.release();
      roving.release();
      if (open()) menu.hidePopover();
      triggerStyle?.giveBack();
      menuStyle.giveBack();
      lent.giveBack();
    };
  }
};
