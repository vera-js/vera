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
    { name: 'data-vera-look', description: '"none" on the host: no look. The placement stays, and the engine\'s own picker button stays hidden where it can be.' },
  ],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [
    { name: 'trigger', description: 'The button that opens the calendar. Yours, when you write a button with this part; you then name it.' },
    { name: 'popup', description: 'The popover, role="dialog". Yours, when you write it as a child of the host: put a <vera-calendar> in it to set that one up, and anything else beside it.' },
    { name: 'point', description: 'An empty aria-hidden node the popover is placed by where an ancestor is transformed, made then.' },
  ],
  states: [],
  customStates: [],
  tokens: ['--vera-border', '--vera-border-control', '--vera-fg', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies ComponentSurface;
