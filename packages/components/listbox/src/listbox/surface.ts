import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-listbox>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const listboxSurface = {
  tag: 'vera-listbox',
  description:
    "A listbox over your own list of checkboxes or radios, wired in place: the controls stay the form's value, and the list becomes one Tab stop with arrows, typeahead and ranges. Rows with no control choose through events.",
  attributes: [
    { name: 'selection', description: 'For rows with no control: "single", "multiple", or "extended", where a press alone chooses that row and no other, and Ctrl or Cmd adds. With checkboxes the list is multiple and with radios single, whatever this says.' },
    { name: 'layout', description: '"grid": the options stand in lines of as many as fit, and all four arrows move, Up and Down by where the options are drawn. Absent: one under the other.' },
    { name: 'required', description: 'At least one control must be checked. A control\'s own required keeps its native meaning: that checkbox, or one radio of its name.' },
    { name: 'required-message', description: "The validation message when something required is missing. Absent: the browser's own, in the browser's language." },
    { name: 'disabled', description: 'Every control is disabled, so none is submitted, and the list is no Tab stop. A disabled fieldset around it does the same, with no script too.' },
    { name: 'aria-label', description: 'Names the list. aria-labelledby, aria-describedby and aria-invalid are carried to it too, and a <label for> the element names it.' },
    { name: 'data-vera-look', description: '"none" on the host: no look at all, and the behavior stays.' },
  ],
  properties: [
    { name: 'form', type: 'HTMLFormElement | null', description: "Read only, as on a native control, and so are the next four. Absent until the element first connects." },
    { name: 'labels', type: 'NodeList', description: 'Its labels.' },
    { name: 'validity', type: 'ValidityState', description: 'valueMissing when something required is missing.' },
    { name: 'validationMessage', type: 'string', description: 'The message, or "".' },
    { name: 'willValidate', type: 'boolean', description: 'False while disabled.' },
  ],
  events: [
    {
      name: 'beforelistboxselect',
      detail: "{ items: Element[], reason: 'pointer' | 'keyboard' }",
      description: 'Rows with no control: before the choice changes, bubbling and cancelable. items is what would be chosen. With controls, cancel the control\'s own click.',
    },
    { name: 'listboxselect', detail: "{ items: Element[], reason: 'pointer' | 'keyboard' }", description: 'Rows with no control: after the choice changed, bubbling. With controls, listen to their own input and change.' },
  ],
  methods: [
    { name: 'checkValidity', description: 'As on a native control.' },
    { name: 'reportValidity', description: 'As on a native control.' },
  ],
  slots: [],
  parts: [
    { name: 'list', description: "The author's direct child <ul> or <ol>: role=\"listbox\"." },
    { name: 'group-label', description: "A group's name: the first element of an <li> that holds a nested list." },
    { name: 'separator', description: 'An <hr>, or an <li role="separator">, made presentational.' },
    { name: 'description', description: "Written by the author in a row: the option's description, left out of its name and of typeahead." },
  ],
  states: [
    { on: 'list', attribute: 'aria-disabled', values: ['true'] },
    { on: 'list', attribute: 'aria-multiselectable', values: ['true'] },
    { on: 'list', attribute: 'aria-required', values: ['true'] },
    { on: 'an option, your <li>', attribute: 'aria-selected', values: ['true', 'false'] },
  ],
  customStates: [],
  tokens: ['--vera-accent', '--vera-border', '--vera-border-control', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-surface'],
} as const satisfies ComponentSurface;
