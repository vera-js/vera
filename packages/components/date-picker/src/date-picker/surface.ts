import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-date-picker>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is
 * generated from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added
 * to the element is added here in the same change, and renaming one is a breaking change.
 */
export const datePickerSurface = {
  tag: 'vera-date-picker',
  description:
    "A calendar for your own <input type=\"date\">: a button opens it under the input, a chosen day is written to the input as a user's edit, and the form, the validity and the typing stay the platform's. Two such inputs are a range: its first day and its last.",
  attributes: [
    { name: 'trigger-label', description: 'What the button and the opened calendar are called, before the input\'s own label. Default "Choose date". Read at connect and at each opening.' },
    { name: 'clear-label', description: 'The word on a button under the calendar that empties the input, or both of a range. Absent: no such button. Read when the button is made, at an opening.' },
    { name: 'data-vera-look', description: '"none" on the host: no look. The placement stays, and the engine\'s own picker button stays hidden where it can be.' },
  ],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [
    { name: 'trigger', description: 'The button that opens the calendar. Yours, when you write a button with this part; you then name it.' },
    { name: 'popup', description: 'The popover, role="dialog". Yours, when you write it as a child of the host: put a <vera-calendar> in it to set that one up, and anything else beside it.' },
    { name: 'clear', description: 'The button that empties the input, or both of a range, and closes. Made with clear-label; or yours, a <button type="button"> with this part in your popover. Disabled while there is nothing to clear.' },
    { name: 'preset', description: "A <button type=\"button\"> of yours in your popover, whose value is the days it writes: 2026-12-24, today, today+7, or two with a slash between for a range, today-6/today. aria-disabled while they are outside min and max." },
    { name: 'point', description: 'An empty aria-hidden node the popover is placed by where an ancestor is transformed, made then.' },
  ],
  states: [],
  customStates: [],
  tokens: ['--vera-border', '--vera-border-control', '--vera-fg', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies ComponentSurface;
