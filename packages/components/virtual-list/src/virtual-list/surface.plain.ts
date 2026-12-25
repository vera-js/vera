import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-virtual-list]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const virtualListPlainSurface = {
  description: 'Your own list of many rows, of which only those near what is seen are in the page.',
  attributes: [
    { name: 'data-vera-virtual-list', on: 'an element of yours that scrolls', description: 'Marks the list. It only has to be there.' },
    { name: 'data-vera-count', on: 'the list', description: 'How many rows there are in all: a number. Without it, none.' },
    { name: 'data-vera-estimate', on: 'the list', description: "A row's size in pixels until it is measured: a number. Without it, 40." },
    { name: 'data-vera-overscan', on: 'the list', description: 'How many rows more are kept at each side of what is seen: a number. Without it, 4.' },
    { name: 'data-vera-orientation', on: 'the list', values: ['horizontal'], description: 'The rows go across. Without it, down.' },
    { name: 'data-vera-columns', on: 'the list', description: 'How many to a line: a number. Without it, 1.' },
    { name: 'data-vera-index', on: 'each row, an <li>', description: 'Which row of all it is: a number, from 0. Without it, it is not one of them.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
    { name: 'scrollToIndex', entry: './plain', description: 'Brings a row into sight, at the start, the center or the end, or as near as it is.' },
    { name: 'splice', entry: './plain', description: 'Says that rows came or went at a place, so what is seen stays where it is.' },
    { name: 'rangeOf', entry: './plain', description: 'The rows that are in the page and those that are seen.' },
  ],
  events: [
    { name: 'virtualrange', description: 'Render the rows from start up to, and without, end, and the one at keep (-1: none), which has focus and is out of view. Does not bubble.', detail: '{ start: number; end: number; keep: number }' },
  ],
  parts: [],
  states: [],
  tokens: [],
} as const satisfies AttributeSurface;
