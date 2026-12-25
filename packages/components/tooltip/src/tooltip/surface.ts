import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-tooltip]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`. */
export const tooltipSurface = {
  description: 'A tooltip on the markup you write, for the element whose aria-labelledby or aria-describedby names it. Touch opens nothing: the words are read already.',
  attributes: [
    { name: 'data-vera-tooltip', on: 'the tooltip, an element with an id', description: 'Marks the tooltip. Text only: for anything to click, use a popover.' },
    { name: 'popover', on: 'the tooltip', values: ['manual'], description: 'Hides the tooltip before any script runs. Without it the package writes it, and development warns.' },
    { name: 'aria-labelledby', on: 'the trigger', description: "The tooltip's id, where the tooltip is the control's name (an icon alone)." },
    { name: 'aria-describedby', on: 'the trigger', description: "The tooltip's id, where it describes a control that has a name." },
    { name: 'data-vera-placement', on: 'the tooltip', values: ['block-end', 'inline-start', 'inline-end'], description: 'The side it shows on; above its trigger without it. It flips when there is no room.' },
    { name: 'data-vera-delay', on: 'the tooltip', description: 'Its own wait under the pointer, in milliseconds. Default 500. Focus by the keyboard shows it at once.' },
    { name: 'data-vera-look', on: 'the tooltip, or anything around it', values: ['none'], description: 'Drops the look and keeps the placement.' },
  ],
  functions: [{ name: 'adopt', description: 'Adopts the look into a shadow root and listens there, once. The document has both from the import.' }],
  events: [],
  parts: [],
  states: [],
  tokens: ['--vera-bg', '--vera-fg', '--vera-radius', '--vera-shadow'],
} as const satisfies AttributeSurface;
