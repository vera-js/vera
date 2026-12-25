import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-range]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const rangePlainSurface = {
  description: 'Your own slider, or two as the ends of a range, with a fill, a value in text and a mark to fill from.',
  attributes: [
    { name: 'data-vera-range', on: 'an <input type="range">', values: ['sm', 'md', 'lg'], description: 'Marks the slider. Its value is the size; without one, md.' },
    { name: 'data-vera-range-pair', on: 'an element of yours around two marked sliders', description: 'The two are the ends of one range. It only has to be there. Without it each is a slider of its own.' },
    { name: 'data-vera-variant', on: 'the slider', values: ['brand', 'neutral'], description: 'The intent. Without it, brand.' },
    { name: 'data-vera-orientation', on: 'the slider, or the pair', values: ['vertical'], description: 'Upright, up is more. Without it, across.' },
    { name: 'data-vera-origin', on: 'the slider', description: 'The value its fill starts at: a number. Without it, the least.' },
    { name: 'data-vera-unit', on: 'the slider, or the pair', description: 'The unit its value is told in: one Intl.NumberFormat knows ("percent"). Without it, a plain number.' },
    { name: 'data-vera-value-in', on: 'the slider, or the pair', description: 'The id of the element whose text is kept as the value. Without it no text is.' },
    { name: 'data-vera-look', on: 'the slider', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-accent', '--vera-border', '--vera-border-control', '--vera-fg', '--vera-focus', '--vera-range-size', '--vera-surface'],
} as const satisfies AttributeSurface;
