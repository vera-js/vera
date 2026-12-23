import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-meter]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const meterSurface = {
  description: 'A look for the native <meter> you write: a pill track, and a fill in the tone its value earns. value, min, max, low, high and optimum are the platform\'s.',
  attributes: [
    { name: 'data-vera-meter', on: 'the <meter>', description: 'Marks the meter. With no low, high or optimum it is a plain gauge, in the accent; with one, the engine judges the value and the fill says it.' },
    { name: 'data-vera-look', on: 'the meter, or anything around it', values: ['none'], description: 'Drops the look.' },
  ],
  functions: [{ name: 'adopt', description: "Adopts the look into a shadow root, or another window's document, once. The document has it from the import." }],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-meter-width', '--vera-accent', '--vera-border-control', '--vera-danger', '--vera-fg', '--vera-success', '--vera-warning'],
} as const satisfies AttributeSurface;
