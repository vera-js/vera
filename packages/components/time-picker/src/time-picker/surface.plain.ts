import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-time-picker]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const timePickerPlainSurface = {
  description: `Your own box around an <input type="time"> with a list of times for it: a button opens it under the input, and a chosen time is written to the input as a user's edit.`,
  attributes: [
    { name: 'data-vera-time-picker', on: 'an element of yours around an <input type="time">', description: 'Marks the picker. It only has to be there.' },
    { name: 'data-vera-interval', on: 'the box', description: "Minutes between two times, counted from the input's min: a number. Without it, 30." },
    { name: 'data-vera-hour-cycle', on: 'the box', values: ['h23', 'h12'], description: "How the list writes the hour. Without it, as the browser's language does." },
    { name: 'data-vera-now-label', on: 'the box', description: "The word on a first row that writes the reader's own time when it is chosen: any text. Without it no such row." },
    { name: 'data-vera-clear-label', on: 'the box', description: 'The word on a row that empties the input and closes: any text. Without it no such row.' },
    { name: 'data-vera-trigger-label', on: 'the box', description: `What the button and the list are called, before the input's own label: any text. Without it, "Choose time".` },
    { name: 'data-vera-look', on: 'the box', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [],
  parts: [
    { name: 'trigger', description: 'The button that opens the list. Yours, when you write a button with this part; you then name it.' },
    { name: 'popup', description: 'The popover, role="listbox".' },
    { name: 'option', description: 'A time, role="option", made at each opening.' },
    { name: 'point', description: 'An empty aria-hidden node the popover is placed by where an ancestor is transformed, made then.' },
  ],
  states: [
    { on: 'option', attribute: 'aria-selected', values: ['true', 'false'] },
    { on: 'option', attribute: 'aria-disabled', values: ['true'] },
  ],
  tokens: ['--vera-accent', '--vera-accent-fg', '--vera-border', '--vera-border-control', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies AttributeSurface;
