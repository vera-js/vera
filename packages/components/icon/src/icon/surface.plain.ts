import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-icon]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const iconPlainSurface = {
  description: 'Your own <svg>, or one that uses a sprite, sized to the text around it by its stylesheet alone. The import only checks the markup in development.',
  attributes: [
    { name: 'data-vera-icon', on: 'an <svg>', description: 'Marks the icon. It only has to be there.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [],
  parts: [],
  states: [],
  tokens: [],
} as const satisfies AttributeSurface;
