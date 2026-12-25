/** **@vera-components/menu's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 * The subject (the tag) is printed by `diagnostic` before each message, so a message never repeats it. Each is said
 * once per element.
 */
export const PROSE: Record<string, Prose> = {
  'menu-tag-goes': () => [
    'does nothing that marks on your own elements do not, and goes away in the next minor version.',
    `Import '@vera-components/menu/plain', link menu.css, and write <button type="button" popovertarget="actions" aria-haspopup="menu"> and <div id="actions" popover data-vera-menu> around the items, a submenu's the same way among them, with data-vera-keep-open and data-vera-placement for data-keep-open and data-placement. For a context menu, write data-vera-context-menu="actions" on each element that has it.`,
  ],
  'menu-no-popover': () => ['has no popover attribute, so nothing opens it and it is not served.', 'Write popover on it, and popovertarget with its id on the button that opens it.'],
  'menu-no-haspopup': () => [
    'opens a menu and does not say so, so a screen reader says a button only.',
    'Write aria-haspopup="menu" on the button: nothing of the menu runs before its first opening.',
  ],
  'menu-context-nothing': (id) => [`names ${id}, and there is no element with that id, popover and data-vera-menu in the same document or shadow root, so the browser's own menu shows.`, 'Write the id of the menu.'],
  'menu-no-list': () => [
    'has no direct child marked slot="menu", so there are no items to wire and nothing opens.',
    'Put the items in one container, such as <div slot="menu">.',
  ],
  'menu-no-trigger': () => [
    'has no direct child marked slot="trigger", so nothing opens the menu.',
    'Add <button slot="trigger">, or set opener="context" and mark the element whose context menu opens it slot="target".',
  ],
  'menu-no-target': () => [
    'has opener="context" but no direct child marked slot="target", so no context menu opens it. The menu never takes the native context menu of an element it was not given.',
    'Mark the element whose context menu opens the menu slot="target".',
  ],
  'menu-no-label': () => [
    'opens as a context menu with no trigger to name it, and its menu has no aria-label or aria-labelledby, so a screen reader announces an unnamed menu.',
    'Give the slot="menu" container an aria-label.',
  ],
  'menu-link-no-href': () => [
    'has an <a> item without href, which is not a link: it takes no focus and no key activates it.',
    'Give the link an href, or write the item as <button>.',
  ],
};
