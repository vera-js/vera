import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-mention-input>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const mentionInputSurface = {
  tag: 'vera-mention-input',
  description: 'Names and tags while typing: after @ your own suggestions open at the caret, and the value stays plain text.',
  attributes: [
    { name: 'trigger', description: 'What opens the list, several with spaces between: "@ #". Default "@". A <datalist data-trigger="#"> is for that one; one without is for every trigger that has none of its own.' },
    { name: 'filter', description: '"none": every suggestion is shown, and the page filters, by writing the options again at mentionquery.' },
    { name: 'count-label', description: 'Said when the count changes. {total} is the count. Default "Suggestions: {total}".' },
    { name: 'more-label', description: 'Shown under the rows and said when there are more than are drawn. Default "{shown} of {total}".' },
    { name: 'empty-label', description: 'Said when nothing holds the text. Default "No suggestions".' },
    { name: 'loading-label', description: 'Shown and said while the datalist has aria-busy="true". Default "Loading".' },
    { name: 'data-vera-look', description: '"none" on the host: no look. The list is placed and scrolls as before.' },
  ],
  properties: [],
  events: [
    { name: 'mentionquery', detail: '{ trigger: string, query: string }', description: 'What is typed after a trigger changed, bubbling: the moment to write the options for it.' },
    {
      name: 'beforementionselect',
      detail: '{ trigger: string, value: string, label: string, option: HTMLOptionElement }',
      description: 'Before a choice is written, bubbling and cancelable. A value the listener puts in the detail is written in its place.',
    },
    { name: 'mentionselect', detail: '{ trigger: string, value: string, label: string, option: HTMLOptionElement }', description: "After a choice is written, bubbling. The field's own input event came before it." },
  ],
  methods: [],
  slots: [],
  parts: [
    { name: 'list', description: 'The suggestions, role="listbox", a manual popover at the caret.' },
    { name: 'option', description: 'A suggestion, role="option".' },
    { name: 'option-value', description: "A suggestion's value." },
    { name: 'option-label', description: "A suggestion's label, where it is not the value." },
    { name: 'marks', description: 'Over the field, hidden from a screen reader and taking no pointer: its text laid out again, transparent, with each mention in a <mark>. Hidden while there is none.' },
    { name: 'more', description: 'The last line: that there are more than are drawn, or that more is loading. Hidden from a screen reader, which is told.' },
  ],
  states: [
    { on: 'option', attribute: 'aria-selected', values: ['true'] },
    { on: 'option', attribute: 'aria-disabled', values: ['true'] },
  ],
  customStates: [],
  tokens: ['--vera-accent', '--vera-border', '--vera-fg', '--vera-fg-muted', '--vera-hover', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies ComponentSurface;
