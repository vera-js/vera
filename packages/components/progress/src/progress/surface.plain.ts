import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-progress]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const progressPlainSurface = {
  description: 'Your own <progress>, drawn as a bar or a ring, with the value kept as text and a word at the end.',
  attributes: [
    { name: 'data-vera-progress', on: 'a <progress>', values: ['sm', 'md', 'lg'], description: 'Marks the bar. Its value is the size; without one, md.' },
    { name: 'data-vera-variant', on: 'the <progress>', values: ['brand', 'neutral', 'danger'], description: 'The intent. Without it, brand.' },
    { name: 'data-vera-shape', on: 'the <progress>', values: ['circle'], description: 'A ring. Without it, a bar.' },
    { name: 'data-vera-buffer', on: 'the <progress>', description: "What has loaded ahead of the value: a number, in the bar's own units. Without it, nothing is drawn ahead." },
    { name: 'data-vera-unit', on: 'the <progress>', description: `The unit of the value's text: one Intl.NumberFormat knows ("megabyte"). Without it the text is a whole percentage.` },
    { name: 'data-vera-value-in', on: 'the <progress>', description: 'The id of the element whose text is kept as the value. Without it no text is.' },
    { name: 'data-vera-done', on: 'the <progress>', description: 'Said once as the bar comes to its end: any text. Without it, nothing.' },
    { name: 'data-vera-look', on: 'the <progress>', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-accent', '--vera-border', '--vera-border-control', '--vera-danger', '--vera-fg', '--vera-progress-size', '--vera-surface'],
} as const satisfies AttributeSurface;
