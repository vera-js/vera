import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-steps]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const stepsSurface = {
  description: 'A look for your own ordered list: where someone is in a sequence.',
  attributes: [
    { name: 'data-vera-steps', on: 'the <ol>', description: 'Marks the list. Keep role="list" and a name on it.' },
    { name: 'aria-current', on: 'the current item, or the link in it', values: ['step'], description: 'The current step: a filled number.' },
    { name: 'data-vera-status', on: 'an item', values: ['complete', 'error'], description: 'A check, or an exclamation mark. Neither is read, so say it in words too.' },
    { name: 'data-vera-orientation', on: 'the list', values: ['vertical'], description: 'One step under the other.' },
    { name: 'data-vera-look', on: 'the list', values: ['none'], description: 'Drops the look.' },
  ],
  functions: [{ name: 'adopt', description: "Adopts the look into a shadow root, or another window's document, once. The document has it from the import." }],
  events: [],
  parts: [
    { name: 'note', description: "A few words under a step's name, its item's child; in the danger color on a step with an error." },
    { name: 'said', description: 'In an item: a word for a screen reader alone, as "done" on a complete step. Not shown, with the look off too.' },
  ],
  states: [],
  tokens: ['--vera-accent', '--vera-accent-fg', '--vera-border-control', '--vera-danger', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-radius', '--vera-surface'],
} as const satisfies AttributeSurface;
