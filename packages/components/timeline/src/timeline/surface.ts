import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-timeline]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const timelineSurface = {
  description: 'A look for your own ordered list of events, down a line.',
  attributes: [
    { name: 'data-vera-timeline', on: 'the <ol>', description: 'Marks the list. Keep role="list" and a name on it.' },
    { name: 'aria-current', on: 'the current event, an <li>', description: '"true" on the event that is now: a filled disc.' },
    { name: 'data-vera-status', on: 'an event, an <li>', values: ['complete', 'error'], description: 'A check, or an exclamation mark. Neither is read, so say it in words too.' },
    { name: 'data-vera-align', on: 'the list', values: ['alternate'], description: 'Every other event on the other side of the line, where the list is at least 40em wide.' },
    { name: 'data-vera-look', on: 'the list', values: ['none'], description: 'Drops the look.' },
  ],
  functions: [{ name: 'adopt', description: "Adopts the look into a shadow root, or another window's document, once. The document has it from the import." }],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-accent', '--vera-border-control', '--vera-danger', '--vera-surface'],
} as const satisfies AttributeSurface;
