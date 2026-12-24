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
import { adoptOwnSheet, serveFound } from '@verajs/components-utils';
import { diagnostic, warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { contextOf } from './menu/context.js';
import { serve } from './menu/serve.js';
import { RULES, SHEET } from './menu/styles.js';
import type { StackHost } from './menu/submenu.js';
import type { MenuFocus } from './types.js';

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
export interface MenuHost extends StackHost {
  opener: string | null;
  show(focus?: MenuFocus): void;
}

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
  /** What it draws with it is its own to change. */
  else if (host.closest('[data-vera-file-browser]') === null) warnOnce('menu', '<vera-menu>', 'menu-tag-goes', __DEV__ && PROSE['menu-tag-goes']());
};

export const setup = (host: MenuHost) => {
  host.setAttribute('data-vera-menu', '');
  effect(() => adoptOwnSheet(host, SHEET, RULES), { timing: 'layout' });
  effect(() => {
    if (host.ownerDocument.defaultView === null) return undefined;
    return serveFound(
      host,
      () => partsOf(host),
      ({ menu, trigger, target }) => {
        if (menu === null || (trigger ?? target) === null) return null;
        const served = /*@__NOINLINE__*/ serve({ host, menu, trigger, target, subject: '<vera-menu>', parent: host });
        const unhear = target === null ? undefined : contextOf(target, () => target, (_target, keyed, x, y) => served.at(keyed, x, y));
        return () => {
          unhear?.();
          served.release();
        };
      },
      (parts) => {
        if (__DEV__) check(host, parts);
      },
    );
  });
};
