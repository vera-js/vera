import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-listbox]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const listboxPlainSurface = {
  description: 'Your own list of options, each with a checkbox or a radio that the form sends, or with none.',
  attributes: [
    { name: 'data-vera-listbox', on: 'a <ul> or an <ol>', description: 'Marks the list. It only has to be there.' },
    { name: 'data-vera-selection', on: 'the list', values: ['single', 'multiple', 'extended'], description: 'For rows with no control: how many can be chosen. Without it, none.' },
    { name: 'data-vera-layout', on: 'the list', values: ['grid'], description: 'As many to a line as fit. Without it, one under the other.' },
    { name: 'data-vera-required', on: 'the list', description: `Something has to be chosen. It only has to be there; "false" is as if it were not. Without it, only what a control's own required asks.` },
    { name: 'data-vera-required-message', on: 'the list', description: "What is said when nothing is: any text. Without it, the browser's own words." },
    { name: 'data-vera-disabled', on: 'the list', description: 'Nothing in it can be chosen or sent. It only has to be there; "false" is as if it were not. Without it, as a <fieldset> around it says.' },
    { name: 'data-vera-look', on: 'the list', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
    { name: 'checkValidity', entry: './plain', description: 'Whether it holds a valid choice; shows nothing.' },
    { name: 'reportValidity', entry: './plain', description: 'The same, and shows what is wrong.' },
  ],
  events: [
    { name: 'beforelistboxselect', detail: "{ items: Element[], reason: 'pointer' | 'keyboard' }", description: "Rows with no control: before the choice changes, bubbling and cancelable. items is what would be chosen. With controls, cancel the control's own click." },
    { name: 'listboxselect', detail: "{ items: Element[], reason: 'pointer' | 'keyboard' }", description: 'Rows with no control: after the choice changed, bubbling. With controls, listen to their own input and change.' },
  ],
  parts: [
    { name: 'group-label', description: "A group's name: the first element of an <li> that holds a nested list." },
    { name: 'separator', description: 'An <hr>, or an <li role="separator">, made presentational.' },
    { name: 'description', description: "Written by the author in a row: the option's description, left out of its name and of typeahead." },
    { name: 'error', description: 'The line after the list that says what a blocked submit asks for.' },
  ],
  states: [
    { on: 'the list', attribute: 'aria-disabled', values: ['true'] },
    { on: 'the list', attribute: 'aria-multiselectable', values: ['true'] },
    { on: 'the list', attribute: 'aria-required', values: ['true'] },
    { on: 'an option, your <li>', attribute: 'aria-selected', values: ['true', 'false'] },
    { on: 'the line after the list', attribute: 'data-vera-listbox-error', values: [''] },
  ],
  tokens: ['--vera-accent', '--vera-border', '--vera-border-control', '--vera-danger', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-surface'],
} as const satisfies AttributeSurface;
