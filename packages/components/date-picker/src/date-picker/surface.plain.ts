import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-date-picker]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const datePickerPlainSurface = {
  description: `Your own box around an <input type="date"> with a calendar for it: a button opens it under the input, and a chosen day is written to the input as a user's edit. Two such inputs are a range: its first day and its last.`,
  attributes: [
    { name: 'data-vera-date-picker', on: 'an element of yours around an <input type="date"> or an <input type="datetime-local">, or two of them', description: 'Marks the picker. It only has to be there.' },
    { name: 'data-vera-trigger-label', on: 'the box', description: `What the button and the opened calendar are called, before the input's own label: any text. Without it, "Choose date".` },
    { name: 'data-vera-clear-label', on: 'the box', description: 'The word on a button under the calendar that empties the input, or both of a range: any text. Without it no such button.' },
    { name: 'data-vera-look', on: 'the box', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [],
  parts: [
    { name: 'trigger', description: 'The button that opens the calendar. Yours, when you write a button with this part; you then name it.' },
    { name: 'popup', description: 'The popover, role="dialog". Yours, when you write it as a child of the box: put a <vera-calendar> in it to set that one up, and anything else beside it.' },
    { name: 'clear', description: 'The button that empties the input, or both of a range, and closes. Made with data-vera-clear-label; or yours, a <button type="button"> with this part in your popover. Disabled while there is nothing to clear.' },
    { name: 'preset', description: 'A <button type="button"> of yours in your popover, whose value is the days it writes: 2026-12-24, today, today+7, or two with a slash between for a range, today-6/today. aria-disabled while they are outside min and max.' },
    { name: 'point', description: 'An empty aria-hidden node the popover is placed by where an ancestor is transformed, made then.' },
  ],
  states: [
    { on: 'a preset', attribute: 'aria-disabled', values: ['true'] },
  ],
  tokens: ['--vera-border', '--vera-border-control', '--vera-fg', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies AttributeSurface;
