/** **@vera-components/menubar's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'menubar-no-name': () => [
    'has no name, so a screen reader does not say what it is the menu bar of.',
    'Give it aria-label="Document", or aria-labelledby with the id of a heading.',
  ],
  'menubar-navigation': () => [
    'holds links only, which is navigation: a menu bar takes the arrow keys and the link list from screen reader users.',
    'Use <nav> with a list of links, or @vera-components/nav.',
  ],
};
