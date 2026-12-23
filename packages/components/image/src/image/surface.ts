import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-image]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const imageSurface = {
  description: 'A placeholder behind the <img> you write, and your own fallback over it when it fails.',
  attributes: [
    { name: 'data-vera-image', on: 'the box around the <img>', description: 'Marks the box, whose first <img> is its picture. Its value is written: see the states.' },
    { name: 'data-vera-look', on: 'the box', values: ['none'], description: 'Drops the look. The fallback still shows and hides.' },
  ],
  functions: [{ name: 'adopt', description: 'Adopts the look into a shadow root and listens there, once. Called again, it reads the images there again: one that ended elsewhere and was then put in.' }],
  events: [],
  parts: [{ name: 'fallback', description: 'What shows over an image that failed. Serve it hidden, with aria-hidden="true" unless it holds a control.' }],
  states: [{ on: 'the box', attribute: 'data-vera-image', values: ['loaded', 'failed'] }],
  tokens: ['--vera-image-placeholder', '--vera-fg-muted', '--vera-hover'],
} as const satisfies AttributeSurface;
