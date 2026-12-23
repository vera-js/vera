import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-repeater>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const repeaterSurface = {
  tag: 'vera-repeater',
  description: 'Rows of a form that the user adds, copies, removes, undoes, reorders and folds: your own rows and buttons, real nodes moved, names counted from their order.',
  attributes: [
    { name: 'name', description: 'What the names of its fields start with: "items" for items[0][name]. The index is counted from the order. Observed.' },
    { name: 'names', description: '"keep" counts nothing again. Observed.' },
    { name: 'min', description: 'The fewest rows: remove is aria-disabled there. Default 0. Observed.' },
    { name: 'max', description: 'The most rows: add is aria-disabled there. Default none. Observed.' },
    { name: 'focus-on', description: '"field" focuses the first field of the row, not the row.' },
    { name: 'removed-message', description: 'Said after a removal, with {number} and {count}. An empty one says nothing.' },
    { name: 'moved-message', description: 'Said after a move, as removed-message.' },
    { name: 'undone-message', description: 'Said after an undo, as removed-message.' },
    { name: 'data-vera-look', description: '"none" drops the look, which is the focus ring of a row. Read by the sheet.' },
  ],
  properties: [{ name: 'name', type: 'string | null', description: 'What the names of its fields start with. A write sets the attribute, and null or undefined removes it.' }],
  events: [
    {
      name: 'beforerepeaterchange',
      detail: "{ kind: 'add' | 'copy' | 'remove' | 'move' | 'undo'; row: HTMLElement; index: number; from?: HTMLElement }",
      description: 'Bubbling, cancelable, before the rows change. index is where the row goes, or where it is before a removal, from 0. A copy is the new row, from the row copied.',
    },
    { name: 'repeaterchange', detail: "{ kind: 'add' | 'copy' | 'remove' | 'move' | 'undo'; row: HTMLElement; index: number; from?: HTMLElement }", description: 'Bubbling, once they have, with the names counted again.' },
  ],
  methods: [{ name: 'add', description: 'add() adds a row at the end and answers it, or null where max or the page refused. Focus stays.' }],
  slots: [],
  parts: [
    { name: 'rows', description: 'Yours, where the rows are not in a list that is a child of the element.' },
    { name: 'number', description: "Yours, in a row: its text is the row's number, from 1." },
    { name: 'add', description: 'Yours: the button that adds a row from the template.' },
    { name: 'copy', description: 'Yours, in a row: the button that puts a copy of it after it, from the template, with its values.' },
    { name: 'remove', description: 'Yours, in a row: the button that takes it out.' },
    { name: 'earlier', description: 'Yours, in a row: the button that moves it one place up.' },
    { name: 'later', description: 'Yours, in a row: the button that moves it one place down.' },
    { name: 'fold', description: 'Yours, in a row: the button that shows and hides the part of the row marked body. Write it hidden; the element shows it. With aria-expanded="false" the row starts folded.' },
    { name: 'body', description: 'Yours, in a row: what the fold button hides. Its fields are still sent, and it opens by itself when one is invalid or find-in-page finds its text.' },
    { name: 'undo', description: 'Yours: the button that puts the last removed row back. Write it hidden; it is shown until the next change.' },
  ],
  states: [],
  customStates: [],
  tokens: ['--vera-focus'],
} as const satisfies ComponentSurface;
