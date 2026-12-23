import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-stat]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const statSurface = {
  description: 'Figures on the <dl> you write: a muted label over a large value, and a change that says up, down or flat by shape as well as color.',
  attributes: [
    { name: 'data-vera-stat', on: 'the <dl>', description: 'Marks the list. Each figure is a <div> in it, with its <dt> and its <dd>.' },
    { name: 'data-vera-trend', on: 'the change', values: ['up', 'down', 'flat'], description: "An arrow, or a bar, and its color. It is not read, so the change's text says its direction too." },
    { name: 'data-vera-sense', on: 'the change, or the <dl>', values: ['inverse'], description: 'Up is bad here (a cost, an error rate): the two colors change places.' },
    { name: 'data-vera-look', on: 'the <dl>, or anything around it', values: ['none'], description: 'Drops the look.' },
  ],
  functions: [{ name: 'adopt', description: "Adopts the look into a shadow root, or another window's document, once. The document has it from the import." }],
  events: [],
  parts: [{ name: 'change', description: "Another <dd> of the figure: how the value moved, in words of your own." }],
  states: [],
  tokens: ['--vera-danger', '--vera-fg-muted', '--vera-success'],
} as const satisfies AttributeSurface;
