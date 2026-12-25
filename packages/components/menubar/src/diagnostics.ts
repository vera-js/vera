/** **@vera-components/menubar's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'menubar-tag-goes': () => [
    'does nothing that a mark on your own element does not, and goes away in the next minor version.',
    `Import '@vera-components/menubar/plain' and '@vera-components/menu/plain', link menubar.css and menu.css, and write <div data-vera-menubar aria-label="Document"> around the menus' buttons, each <button type="button" popovertarget="file" aria-haspopup="menu"> with its <div id="file" popover data-vera-menu> right after it.`,
  ],
  'menubar-no-name': () => [
    'has no name, so a screen reader does not say what it is the menu bar of.',
    'Give it aria-label="Document", or aria-labelledby with the id of a heading.',
  ],
  'menubar-navigation': () => [
    'holds links only, which is navigation: a menu bar takes the arrow keys and the link list from screen reader users.',
    'Use <nav> with a list of links, or @vera-components/nav.',
  ],
};
