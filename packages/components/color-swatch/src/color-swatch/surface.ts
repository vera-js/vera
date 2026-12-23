import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-color-swatch]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const colorSwatchSurface = {
  description: 'A look for your own button, radio or checkbox that stands for a color, painted over a checkerboard so a transparent one shows how much.',
  attributes: [
    { name: 'data-vera-color-swatch', on: 'a <button>, a <label> around a radio or a checkbox, or a <span>', description: 'Marks the swatch. A <span> only shows a color. Name it in words.' },
    { name: 'aria-pressed', on: 'a <button>', values: ['true'], description: 'Chosen: a ring around the color. A radio or a checkbox says it by being checked.' },
    { name: 'aria-disabled', on: 'a <button>', values: ['true'], description: 'Drawn as disabled, a line across the color, and still focusable.' },
    { name: 'data-vera-look', on: 'the button, the label or the span', values: ['none'], description: 'Drops the look.' },
  ],
  functions: [{ name: 'adopt', description: "Adopts the look into a shadow root, or another window's document, once. The document has it from the import." }],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-color-swatch-color', '--vera-color-swatch-size', '--vera-bg', '--vera-border', '--vera-border-control', '--vera-fg', '--vera-focus', '--vera-radius', '--vera-surface'],
} as const satisfies AttributeSurface;
