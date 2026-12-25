/**
 * **The `./plain` entry: your own `<div popover data-vera-menu>` as an action menu, opened by your own `<button popovertarget>` or as the context menu of any number of your elements, with no
 * element of ours and no core.** The look and the place are `menu.css`, which the page links. The platform opens and closes it, with no script too; nothing is written on it, and nothing
 * listens to it, until its first opening. Importing this listens (its one side effect); `adopt(root)` in a shadow root.
 */
import { isPopoverOpen, listenIn } from '@verajs/components-utils';
import { watchMenus } from './menu/checks.js';
import { contextOf } from './menu/context.js';
import { CONTEXT, contextBy, isOwn, MENU, menuBy } from './menu/mark.js';
import { serve } from './menu/serve.js';
import { listOf } from './menu/submenu.js';
import type { MenuFocus, Served, StackHost } from './types.js';

type Root = Document | ShadowRoot;
/** On a menu, by whichever copy of this file served it: what it is served for now, and how that ends. */
interface Held extends Served { trigger: HTMLElement | null; target: HTMLElement | null }
interface Own extends StackHost { _$veraMenuPlain$?: Held | undefined }

const rootOf = (node: Node): Root => node.getRootNode() as Root;
const triggerOf = (menu: Element): HTMLElement | null => [...rootOf(menu).querySelectorAll<HTMLElement>('[popovertarget]')].find((button) => menuBy(button) === menu) ?? null;

/** `menu` served for this opener. For another than the last it is let go and served anew: a menu that is open closes, asks the page again and opens there. */
const serveFor = (menu: Own, trigger: HTMLElement | null, target: HTMLElement | null): Served => {
  const was = menu._$veraMenuPlain$;
  if (was?.trigger === trigger && was.target === target) return was;
  was?.release();
  const root = rootOf(menu);
  const served = serve({
    host: menu,
    menu,
    trigger,
    target,
    subject: '[data-vera-menu]',
    parent: (root as Document).body ?? root,
    /** A submenu opens under a resting mouse, so it is served as the menu around it opens. */
    dressed: (items) => {
      for (const item of items) {
        const inner = menuBy(item);
        if (inner !== null && inner !== menu && menu.contains(inner)) serveFor(inner, item, null);
      }
    },
  });
  /** With its mark taken off it is the page's own again. */
  const observer = new MutationObserver(() => void (isOwn(menu) || release()));
  const release = (): void => {
    observer.disconnect();
    menu._$veraMenuPlain$ = undefined;
    served.release();
  };
  observer.observe(menu, { attributeFilter: ['data-vera-menu', 'popover'] });
  const held: Held = { ...served, trigger, target, release };
  menu._$veraMenuPlain$ = held;
  return held;
};

/** Heard in capture, so a menu is served before the press, the key or the opening is at it. */
const onEvent = (event: Event): void => {
  const at = event.target as Element;
  if (event.type === 'beforetoggle') {
    if ((event as ToggleEvent).newState !== 'open' || !isOwn(at)) return;
    const { source } = event as ToggleEvent & { source?: Element | null };
    if (source && menuBy(source) === at) serveFor(at as Own, source as HTMLElement, null);
    /** Shown by a script of the page's. */
    else if (!(at as Own)._$veraMenuPlain$) serveFor(at as Own, triggerOf(at), null);
    return;
  }
  const key = (event as KeyboardEvent).key;
  const button = event.type === 'click' || key === 'ArrowDown' || key === 'ArrowUp' ? at.closest?.<HTMLElement>('[popovertarget]') : null;
  const menu = button ? menuBy(button) : null;
  if (menu !== null) serveFor(menu, button!, null);
};

/** The nearest one with the mark: with an empty one, or "false", the browser's own menu shows there. In the menu itself too. */
const targetOf = (event: Event): Element | null => {
  const at = event.target as Element;
  const target = at.closest?.(`[${CONTEXT}]`) ?? null;
  return target !== null && contextBy(target) !== null && !target.contains(at.closest(MENU)) ? target : null;
};

/**
 * Opens `menu` as its button does, and focuses `focus`; open already, it moves focus only. `at` is the button, or the element whose context menu it is, that it opens for: without one, the
 * one it was last opened by, or its first button.
 */
export const show = (menu: HTMLElement, focus: MenuFocus = 'first', at?: HTMLElement): void => {
  const own = menu as Own;
  const outer = listOf(menu.parentElement) as Own | null;
  /** A submenu is shown in an open menu. */
  if (outer !== null && isOwn(outer) && !outer._$veraMenuPlain$) serveFor(outer, triggerOf(outer), null);
  const target = at !== undefined && contextBy(at) === menu ? at : null;
  const served = at === undefined && own._$veraMenuPlain$ ? own._$veraMenuPlain$ : serveFor(own, target === null ? (at ?? triggerOf(menu)) : null, target);
  served.show(focus);
};

/** Serves `root` (a document or a shadow root), once. `menu.css` is yours to link in it. */
export const adopt = (root: Root): void => {
  if (!listenIn(root, '_$veraMenuRoot$', ['click', 'keydown', 'beforetoggle'], onEvent)) return;
  contextOf(root, targetOf, (target, keyed, x, y) => {
    const menu = contextBy(target);
    if (menu !== null) serveFor(menu, null, target as HTMLElement).at(keyed, x, y);
  });
  /** Opened before this came. */
  for (const menu of root.querySelectorAll<HTMLElement>(MENU)) if (isOwn(menu) && isPopoverOpen(menu)) serveFor(menu, triggerOf(menu), null);
  if (__DEV__) watchMenus(root);
};

if (typeof document !== 'undefined') adopt(document);

export type { BeforeMenuOpenDetail, MenuActionDetail, MenuActionReason, MenuFocus } from './types.js';
