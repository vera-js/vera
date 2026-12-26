import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-toolbar>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is
 * generated from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added
 * to the element is added here in the same change, and renaming one is a breaking change.
 */
export const toolbarSurface = {
  tag: 'vera-toolbar',
  description:
    "A toolbar over the author's own controls, wired in place: role=\"toolbar\" and one tab stop moved by the arrows, Home and End; a text field keeps the keys its caret needs; with toggles, pressed toggles and radios work on a press, cancelably; separators are turned across the toolbar.",
  attributes: [
    { name: 'orientation', description: 'Observed. "vertical": a column, moved by Up and Down, with aria-orientation="vertical". Absent: a row, moved by Left and Right.' },
    {
      name: 'toggles',
      description:
        'Read at each press. Present: a press flips aria-pressed on a toggle button and checks a role="radio", clearing its radiogroup\'s others, and Space or Enter press a control that is not a native button. Absent: those attributes are the page\'s own.',
    },
  ],
  properties: [
    { name: 'orientation', type: 'string | null', description: 'The orientation attribute.' },
    { name: 'toggles', type: 'string | null', description: 'The toggles attribute.' },
  ],
  events: [
    {
      name: 'beforetoolbartoggle',
      detail: "{ item: Element, on: boolean, reason: 'pointer' | 'keyboard' }",
      description: 'Before a toggle (aria-pressed) flips or a radio checks, on the control, bubbling and cancelable.',
    },
    { name: 'toolbartoggle', detail: "{ item: Element, on: boolean, reason: 'pointer' | 'keyboard' }", description: 'After a toggle flipped or a radio checked, on the control, bubbling.' },
  ],
  methods: [],
  slots: [],
  parts: [
    {
      name: 'more',
      description:
        'Yours: a `<button>`. With it the toolbar stays one row, and the controls that do not fit are behind it. It is shown only while there are any. A press opens the row and closes it, and Escape closes it. Not used in a vertical toolbar.',
    },
  ],
  states: [
    { on: 'more', attribute: 'aria-expanded', values: ['true', 'false'] },
    { on: 'a toggle button, with toggles', attribute: 'aria-pressed', values: ['true', 'false'] },
    { on: 'a role="radio" button, with toggles', attribute: 'aria-checked', values: ['true', 'false'] },
  ],
  markup: [
    { on: 'a control', name: 'aria-disabled', values: ['true'], description: 'The arrow keys reach it, and a press changes nothing. A disabled one is passed over.' },
  ],
  customStates: [],
  tokens: ['--vera-accent', '--vera-border'],
} as const satisfies ComponentSurface;
