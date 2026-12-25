import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-badge]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const badgeSurface = {
  description: 'A small label on the markup you write: a tone, soft, filled or outlined, sized to the text around it. It is text, with no role.',
  attributes: [
    { name: 'data-vera-badge', on: 'the badge, a <span> most often', values: ['accent', 'success', 'warning', 'danger'], description: 'Marks the badge. Its value is the tone; without one, or with any other, it is neutral.' },
    { name: 'data-vera-appearance', on: 'the badge', values: ['filled', 'outlined'], description: 'Filled with the tone, or an edge alone. Without it the badge is a soft tint.' },
    { name: 'data-vera-look', on: 'the badge, or anything around it', values: ['none'], description: 'Drops the look.' },
  ],
  functions: [{ name: 'adopt', description: "Adopts the look into a shadow root, or another window's document, once. The document has it from the import." }],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-badge-color', '--vera-accent', '--vera-accent-fg', '--vera-danger', '--vera-fg-muted', '--vera-success', '--vera-warning'],
} as const satisfies AttributeSurface;
