import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-relative-time]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const relativeTimePlainSurface = {
  description: 'Your own <time>, written as how long ago or how soon, and as a date further away.',
  attributes: [
    { name: 'data-vera-relative-time', on: 'a <time datetime>', description: 'Marks it. It only has to be there.' },
    { name: 'data-vera-threshold', on: 'the <time>', description: 'Days from now after which the date shows: a number; "0" is always the date, "Infinity" never. Without it, 30.' },
    { name: 'data-vera-with-title', on: 'the <time>', description: 'The full date is its title. It only has to be there; "false" is as if it were not. Without it, no title.' },
    { name: 'data-vera-clock', on: 'the <time>', values: ['manual'], description: 'The page keeps the time, by update(). Without it the words follow the clock.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
    { name: 'update', entry: './plain', description: 'Writes the words again, as of the time given or now.' },
  ],
  events: [],
  parts: [],
  states: [],
  tokens: [],
} as const satisfies AttributeSurface;
