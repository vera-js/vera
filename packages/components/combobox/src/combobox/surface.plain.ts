import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-combobox]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const comboboxPlainSurface = {
  description: "Your own box around an <input list> and its <datalist>, as a text field with suggestions: what is submitted is the text, and with no script it is the platform's own field.",
  attributes: [
    { name: 'data-vera-combobox', on: 'an element of yours around the input', description: 'Marks it. It only has to be there.' },
    { name: 'data-vera-filter', on: 'the marked box', values: ['none'], description: '"none": every suggestion is shown, and the page filters, by writing the options again at input. Without it, those that hold the text.' },
    { name: 'data-vera-auto-highlight', on: 'the marked box', description: 'The first suggestion becomes active once forward typing rests, so Enter then takes it in place of what was typed. It only has to be there; "false" is as if it were not. Without it, none is active until an arrow.' },
    { name: 'data-vera-start-at', on: 'the marked box', description: 'The value of the row the list opens at while the field is empty: any text. Without it, the list opens at its top.' },
    { name: 'data-vera-complete-inline', on: 'the marked box', description: 'After a letter typed at the end of the text, the rest of the first suggestion that starts with it is added and selected. It only has to be there; "false" is as if it were not. Without it, nothing is added.' },
    { name: 'data-vera-strict', on: 'the marked box', description: 'A text that is no suggestion makes the input invalid at change. It only has to be there; "false" is as if it were not. Without it, any text is valid.' },
    { name: 'data-vera-strict-message', on: 'the marked box', description: 'The validity message under data-vera-strict: any text. Without it, "Choose one of the suggestions."' },
    { name: 'data-vera-count-label', on: 'the marked box', description: 'Said when the count changes. {total} is the count: any text. Without it, "Suggestions: {total}".' },
    { name: 'data-vera-more-label', on: 'the marked box', description: 'Shown under the rows and said when there are more than are drawn: any text. Without it, "{shown} of {total}".' },
    { name: 'data-vera-empty-label', on: 'the marked box', description: 'Said when nothing holds the text: any text. Without it, "No suggestions".' },
    { name: 'data-vera-loading-label', on: 'the marked box', description: 'Shown and said while the datalist, or your own list, has aria-busy="true": any text. Without it, "Loading".' },
    { name: 'data-vera-look', on: 'the marked box', values: ['none'], description: 'Drops the look. Without it, the look.' },
    { name: 'data-vera-value', on: 'an <li> of your own list', description: "The row's value, where its text is not it: any text. Without it, the text." },
    { name: 'aria-disabled', on: 'an <li> of your own list', values: ['true'], description: 'The row is shown and cannot be chosen. Without it, it can.' },
    { name: 'aria-busy', on: 'the datalist, or your own list', values: ['true'], description: 'More rows are on their way, and the list says so. Without it, the rows are all there.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [
    { name: 'beforecomboboxselect', detail: "{ value: string, label: string, option: HTMLElement, reason: 'pointer' | 'keyboard' }", description: 'Before a choice is written, bubbling and cancelable. option is your own <option> or row.' },
    { name: 'comboboxselect', detail: "{ value: string, label: string, option: HTMLElement, reason: 'pointer' | 'keyboard' }", description: "After a choice is written, bubbling. The input's own input event came before it, and its change comes when the input is left." },
  ],
  parts: [
    { name: 'list', description: 'The suggestions, role="listbox", a manual popover. Yours, when you write a <ul> with this part: each <li> is then a row, with data-vera-value where its text is not the value.' },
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
    { on: 'trigger', attribute: 'aria-expanded', values: ['true', 'false'] },
  ],
  tokens: ['--vera-accent', '--vera-border', '--vera-border-control', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies AttributeSurface;
