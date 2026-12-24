import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-command-palette>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const commandPaletteSurface = {
  tag: 'vera-command-palette',
  description:
    'Finding and running a command over your own links and buttons, in your own <dialog> or popover: a text field finds them, the arrows and Enter run them by a click of their own, and a shortcut opens it.',
  attributes: [
    { name: 'shortcut', description: 'The keys that open the dialog or the popover, and close it again: "mod+k". mod is Command on Apple systems and Control elsewhere. It needs mod, ctrl, meta or alt. Absent: none.' },
    {
      name: 'filter',
      description:
        '"fuzzy": those that hold the letters of each word in order, best first. "none": every command is shown, and the page filters, by writing the list again at input. Absent: those that hold each word, in your order.',
    },
    { name: 'recent', description: 'How many commands run last come first while there is no text, the latest first. Absent: none.' },
    { name: 'recent-key', description: 'The localStorage key they are kept under, by value. Default "vera-command-palette".' },
    { name: 'count-label', description: 'Said when the count changes. {total} is the count. Default "Results: {total}".' },
    { name: 'empty-label', description: 'Said when nothing holds the text; not while nothing is typed. Default "No results".' },
    { name: 'loading-label', description: 'Said while your list has aria-busy="true". Default "Loading".' },
    { name: 'data-vera-look', description: '"none" on the host: no look. The list scrolls inside itself as before.' },
  ],
  properties: [],
  events: [
    {
      name: 'beforecommand',
      detail: '{ value: string, item: HTMLElement }',
      description: 'Before a command runs, bubbling and cancelable. item is your own link or button, and value its value attribute, else its name. Canceled, nothing runs and it stays open.',
    },
  ],
  methods: [{ name: 'show', description: 'Opens the dialog as a modal, or the popover, with no text. Nothing where it is open.' }],
  slots: [],
  parts: [
    { name: 'list', description: 'Your first <ul> or <ol>, role="listbox".' },
    { name: 'option', description: 'A link or button in it, role="option".' },
    { name: 'group', description: 'A list inside one of its rows, role="group".' },
    { name: 'group-label', description: "What stands before that list in the row: the group's name." },
    { name: 'empty', description: 'Yours, when you write an element with this part: shown while nothing is found.' },
  ],
  states: [
    { on: 'option', attribute: 'aria-selected', values: ['true'] },
    { on: 'option', attribute: 'aria-disabled', values: ['true'] },
  ],
  markup: [
    { on: 'a command', name: 'data-keywords', description: 'More words it is found by.' },
    { on: 'a command', name: 'data-stay', description: 'The dialog stays open when it is chosen.' },
    { on: 'a command', name: 'aria-disabled', values: ['true'], description: 'It is reached, and does nothing.' },
  ],
  customStates: [],
  tokens: [
    '--vera-accent',
    '--vera-border',
    '--vera-command-palette-backdrop',
    '--vera-fg',
    '--vera-fg-muted',
    '--vera-focus',
    '--vera-hover',
    '--vera-radius',
    '--vera-shadow',
    '--vera-surface',
  ],
} as const satisfies ComponentSurface;
