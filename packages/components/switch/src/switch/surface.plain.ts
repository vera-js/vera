import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-switch]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const switchPlainSurface = {
  description: 'Your own checkbox drawn as a switch by its stylesheet alone. The import only checks the markup in development.',
  attributes: [
    { name: 'data-vera-switch', on: 'an <input type="checkbox" role="switch">', description: 'Marks the switch. It only has to be there.' },
    { name: 'data-vera-look', on: 'the input', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-accent', '--vera-accent-fg', '--vera-border-control', '--vera-danger', '--vera-focus', '--vera-surface'],
} as const satisfies AttributeSurface;
