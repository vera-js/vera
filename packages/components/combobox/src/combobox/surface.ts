import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-combobox>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const comboboxSurface = {
  tag: 'vera-combobox',
  description:
    'A text field with suggestions over your own <input list> and <datalist>: what is submitted is the text. Suggestions are found by any part of the value or the label, marks and case aside; nothing is taken until the user takes it, undo brings the typed text back, and with no script it is the platform\'s own field.',
  attributes: [
    { name: 'filter', description: '"none": every suggestion is shown, and the page filters, by writing the options again at input. Absent: those that hold the text.' },
    { name: 'auto-highlight', description: 'The first suggestion becomes active once forward typing rests, so Enter then takes it in place of what was typed. Never after a deletion.' },
    { name: 'start-at', description: 'The value of the row the list opens at while the field is empty: it is scrolled to, and the first arrow goes to it. Nothing is chosen by it.' },
    { name: 'complete-inline', description: 'After a letter typed at the end of the text, the rest of the first suggestion that starts with it is added and selected, so the next letter replaces it. Enter, Tab and leaving the input keep it, Escape and Backspace drop it.' },
    { name: 'strict', description: 'A text that is no suggestion makes the input invalid at change. The text is left as it is; another case is valid.' },
    { name: 'strict-message', description: 'The validity message under strict. Default "Choose one of the suggestions."' },
    { name: 'count-label', description: 'Said when the count changes. {total} is the count. Default "Suggestions: {total}".' },
    { name: 'more-label', description: 'Shown under the rows and said when there are more than are drawn. Default "{shown} of {total}".' },
    { name: 'empty-label', description: 'Said when nothing holds the text. Default "No suggestions".' },
    { name: 'loading-label', description: 'Shown and said while the datalist, or your own list, has aria-busy="true". Default "Loading".' },
    { name: 'data-vera-look', description: '"none" on the host: no look. The list is placed and scrolls as before.' },
  ],
  properties: [],
  events: [
    {
      name: 'beforecomboboxselect',
      detail: "{ value: string, label: string, option: HTMLElement, reason: 'pointer' | 'keyboard' }",
      description: 'Before a choice is written, bubbling and cancelable. option is your own <option> or row.',
    },
    {
      name: 'comboboxselect',
      detail: "{ value: string, label: string, option: HTMLElement, reason: 'pointer' | 'keyboard' }",
      description: "After a choice is written, bubbling. The input's own input event came before it, and its change comes when the input is left.",
    },
  ],
  methods: [],
  slots: [],
  parts: [
    { name: 'list', description: 'The suggestions, role="listbox", a manual popover. Yours, when you write a <ul> with this part: each <li> is then a row, with data-value where its text is not the value.' },
    { name: 'option', description: 'A suggestion, role="option".' },
    { name: 'option-value', description: "A datalist suggestion's value." },
    { name: 'option-label', description: "A datalist suggestion's label, where it is not the value." },
    { name: 'group', description: 'The rows of one <optgroup> with a label, role="group", named by that label. Shown while one of its rows is.' },
    { name: 'group-label', description: "A group's heading. No row: no key goes to it, and it is hidden from a screen reader, which is given the group's name." },
    { name: 'more', description: 'The last line: that there are more than are drawn, or that more is loading. Hidden from a screen reader, which is told.' },
    { name: 'box', description: 'Yours, around the input: the list is placed under it and is as wide at least, in place of the input. For a border drawn around the input and what is beside it.' },
    { name: 'trigger', description: 'The open button, when you write a button with this part, and name it. It shows every suggestion.' },
  ],
  states: [
    { on: 'option', attribute: 'aria-selected', values: ['true'] },
    { on: 'option', attribute: 'aria-disabled', values: ['true'] },
    { on: 'trigger', attribute: 'aria-expanded', values: ['true', 'false'] },
  ],
  markup: [
    { on: 'option', name: 'data-value', description: "On an <li> of your own list: the row's value, where its text is not it." },
    { on: 'option', name: 'aria-disabled', values: ['true'], description: 'On an <li> of your own list: the row is shown and cannot be chosen.' },
    { on: 'list', name: 'aria-busy', values: ['true'], description: 'On your own list, or on the datalist: more rows are on their way, and the list says so.' },
  ],
  customStates: [],
  tokens: ['--vera-accent', '--vera-border', '--vera-border-control', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies ComponentSurface;
