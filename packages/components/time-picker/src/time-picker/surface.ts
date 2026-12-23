import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-time-picker>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is
 * generated from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added
 * to the element is added here in the same change, and renaming one is a breaking change.
 */
export const timePickerSurface = {
  tag: 'vera-time-picker',
  description:
    "A list of times for your own <input type=\"time\">: a button opens it under the input, a chosen time is written to the input as a user's edit, and the form, the validity and the typing stay the platform's.",
  attributes: [
    { name: 'interval', description: 'Minutes between two times, counted from the input\'s min. 30 where it is absent or not a positive number. Whole minutes.' },
    { name: 'hour-cycle', description: '"h23" or "h12": how the list writes the hour. Absent: as the browser\'s language does.' },
    { name: 'now-label', description: 'The word on a first row that writes the reader\'s own time when it is chosen. Absent: no such row. Not shown beside a <datalist> of yours, and aria-disabled while now is outside min and max.' },
    { name: 'clear-label', description: 'The word on a row before the times, after now-label\'s, that empties the input and closes. Absent: no such row. aria-disabled while the input is empty.' },
    { name: 'trigger-label', description: 'What the button and the list are called, before the input\'s own label. Default "Choose time". Read at connect and at each opening.' },
    { name: 'data-vera-look', description: '"none" on the host: no look. The placement stays, and the engine\'s own picker button stays hidden where it can be.' },
  ],
  properties: [],
  events: [],
  methods: [],
  slots: [],
  parts: [
    { name: 'trigger', description: 'The button that opens the list. Yours, when you write a button with this part; you then name it.' },
    { name: 'popup', description: 'The popover, role="listbox".' },
    { name: 'option', description: 'A time, role="option", made at each opening. aria-selected="true" on the input\'s own time, aria-disabled="true" on a slot that is taken.' },
    { name: 'point', description: 'An empty aria-hidden node the popover is placed by where an ancestor is transformed, made then.' },
  ],
  states: [],
  customStates: [],
  tokens: ['--vera-accent', '--vera-accent-fg', '--vera-border', '--vera-border-control', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies ComponentSurface;
