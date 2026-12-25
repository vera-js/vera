import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-mention-input]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const mentionInputPlainSurface = {
  description: 'Your own box around a text field and its <datalist>: after @ your suggestions open at the caret, and the value stays plain text.',
  attributes: [
    { name: 'data-vera-mention-input', on: 'an element of yours around the field and its <datalist>', description: 'Marks it. It only has to be there.' },
    { name: 'data-vera-trigger', on: 'the marked box, and a <datalist> in it', description: 'On the box: any text, what opens the list, several with spaces between: "@ #". Without it, "@". On a <datalist>: the one trigger it is for; one without is for every trigger that has none of its own.' },
    { name: 'data-vera-filter', on: 'the marked box', values: ['none'], description: '"none": every suggestion is shown, and the page filters, by writing the options again at mentionquery. Without it, those that hold what is typed.' },
    { name: 'data-vera-count-label', on: 'the marked box', description: 'Said when the count changes. {total} is the count: any text. Without it, "Suggestions: {total}".' },
    { name: 'data-vera-more-label', on: 'the marked box', description: 'Shown under the rows and said when there are more than are drawn: any text. Without it, "{shown} of {total}".' },
    { name: 'data-vera-empty-label', on: 'the marked box', description: 'Said when nothing holds the text: any text. Without it, "No suggestions".' },
    { name: 'data-vera-loading-label', on: 'the marked box', description: 'Shown and said while the datalist has aria-busy="true": any text. Without it, "Loading".' },
    { name: 'data-vera-look', on: 'the marked box', values: ['none'], description: 'Drops the look. Without it, the look.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
  ],
  events: [
    { name: 'mentionquery', detail: '{ trigger: string, query: string }', description: 'What is typed after a trigger changed, bubbling: the moment to write the options for it.' },
    { name: 'beforementionselect', detail: '{ trigger: string, value: string, label: string, option: HTMLOptionElement }', description: 'Before a choice is written, bubbling and cancelable. A value the listener puts in the detail is written in its place.' },
    { name: 'mentionselect', detail: '{ trigger: string, value: string, label: string, option: HTMLOptionElement }', description: "After a choice is written, bubbling. The field's own input event came before it." },
  ],
  parts: [
    { name: 'list', description: 'The suggestions, role="listbox", a manual popover at the caret.' },
    { name: 'option', description: 'A suggestion, role="option".' },
    { name: 'option-value', description: "A suggestion's value." },
    { name: 'option-label', description: "A suggestion's label, where it is not the value." },
    { name: 'marks', description: 'Over the field, hidden from a screen reader and taking no pointer: its text laid out again, transparent, with each mention in a <mark>. Hidden while there is none.' },
    { name: 'more', description: 'The last line: that there are more than are drawn, or that more is loading. Hidden from a screen reader, which is told.' },
  ],
  states: [],
  tokens: ['--vera-accent', '--vera-border', '--vera-fg', '--vera-fg-muted', '--vera-hover', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies AttributeSurface;
