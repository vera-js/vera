import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-chip-group]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const chipGroupPlainSurface = {
  description: 'Your own chips as one group: one Tab stop, the arrows between them, and the focus kept as one is taken out.',
  attributes: [
    { name: 'data-vera-chip-group', on: 'an element of yours around the chips', description: 'Marks the group. It only has to be there.' },
    { name: 'data-vera-chip', on: 'each chip', description: 'A chip of @vera-components/chip, or of your own look: its own button, link or checkbox is an item. It only has to be there. Without it, what is there is no item.' },
    { name: 'data-vera-look', on: 'the group', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [],
  parts: [],
  states: [],
  tokens: [],
} as const satisfies AttributeSurface;
