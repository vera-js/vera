import type { ComponentDemo } from '@verajs/shared-types';

const menu = (name: string, items: string, more = ''): string => `<vera-menu><button type="button" slot="trigger"${more}>${name}</button><div slot="menu" popover>${items}</div></vera-menu>`;
const FILE = menu('File', '<button type="button">New</button><button type="button">Open</button><hr><button type="button">Close</button>');
const EDIT = menu('Edit', '<button type="button">Undo</button><button type="button" aria-disabled="true">Redo</button>');

/**
 * **<vera-menubar>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change). The menus are `@vera-components/menu`'s.
 */
export const menubarDemo = {
  ask: 'Open one with the mouse and slide along the bar; then with the keys: Down, Right, Right, Escape, a letter. Judge whether the open item is clear.',
  states: [
    { title: 'Two menus, one that is off, and a plain button', markup: `<vera-menubar aria-label="Document">${FILE}${EDIT}${menu('View', '<button type="button">Zoom in</button>', ' aria-disabled="true"')}<button type="button">Help</button></vera-menubar>` },
    { title: 'Look none', markup: `<vera-menubar aria-label="Plain" data-vera-look="none">${FILE}${EDIT}</vera-menubar>` },
  ],
} as const satisfies ComponentDemo;
