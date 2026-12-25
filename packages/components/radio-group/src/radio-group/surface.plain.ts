import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-radio-group]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const radioGroupPlainSurface = {
  description: 'Your own <fieldset> of radios, drawn as segments, buttons, cards or stars, that can be made read-only or cleared.',
  attributes: [
    { name: 'data-vera-radio-group', on: 'a <fieldset> around the radios', description: 'Marks the group. It only has to be there.' },
    { name: 'data-vera-appearance', on: 'the <fieldset>', values: ['segmented', 'button', 'card', 'rating'], description: "How the radios are drawn. Without it, the browser's own in the accent." },
    { name: 'data-vera-orientation', on: 'the <fieldset>', values: ['vertical'], description: 'One under the other. Without it, side by side.' },
    { name: 'data-vera-readonly', on: 'the <fieldset>', description: 'The choice is seen and sent, and cannot change. It only has to be there; "false" is as if it were not. Without it, it can.' },
    { name: 'data-vera-deselect', on: 'the <fieldset>', description: 'A press on the chosen one clears the group. It only has to be there; "false" is as if it were not. Without it one stays chosen.' },
    { name: 'data-vera-look', on: 'the <fieldset>', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [],
  parts: [
    { name: 'title', description: "Yours, in a radio's label: the radio's accessible name, so a description beside it is not part of the name." },
    { name: 'description', description: "Yours, in a radio's label: the radio's accessible description." },
  ],
  states: [],
  tokens: ['--vera-accent', '--vera-border', '--vera-border-control', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radio-group-glyph', '--vera-radius', '--vera-surface'],
} as const satisfies AttributeSurface;
