import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-menubar]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const menubarPlainSurface = {
  description: 'Your own element around the buttons of several menus, as one bar: one Tab stop, the arrows between them, and a pointer that switches.',
  attributes: [
    { name: 'data-vera-menubar', on: 'an element of yours around the buttons and their menus', description: 'Marks the bar. It only has to be there.' },
    { name: 'data-vera-menu', on: 'each menu in it', description: 'The mark of @vera-components/menu/plain, which it needs. It only has to be there. Without it, it is no menu of the bar.' },
    { name: 'data-vera-look', on: 'the bar', values: ['none'], description: 'Drops the look of the bar; its menus keep theirs. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-fg', '--vera-focus', '--vera-hover', '--vera-radius'],
} as const satisfies AttributeSurface;
