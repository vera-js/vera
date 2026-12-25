import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-checkbox]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const checkboxPlainSurface = {
  description: 'Your own checkbox, drawn on the input itself at any size, with a mixed state in the markup.',
  attributes: [
    { name: 'data-vera-checkbox', on: 'an <input type="checkbox">', description: 'Marks the checkbox. It only has to be there.' },
    { name: 'data-vera-indeterminate', on: 'the input', description: 'Mixed, until a press. It only has to be there; "false" is as if it were not. Without it the box is as its checked says.' },
    { name: 'data-vera-shape', on: 'the input', values: ['circle'], description: 'A round box. Without it, a square one.' },
    { name: 'data-vera-look', on: 'the input', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-accent', '--vera-accent-fg', '--vera-border-control', '--vera-danger', '--vera-focus', '--vera-hover', '--vera-surface'],
} as const satisfies AttributeSurface;
