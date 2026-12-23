import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-data-grid>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const dataGridSurface = {
  tag: 'vera-data-grid',
  description: 'Your own table, its cells gone through by the arrow keys with one tab stop, and edited in a field laid over the cell.',
  attributes: [
    { name: 'count-label', description: 'With the ./filter entry: said once typing in a search rests. {count} is how many rows show. Default "{count} rows found"; count-label-one and the rest where a language counts in forms. Empty says nothing.' },
    { name: 'empty-label', description: 'With the ./filter entry: said when no row holds what was typed. Default "No rows found".' },
  ],
  properties: [],
  events: [
    {
      name: 'beforecelledit',
      detail: '{ key: string | null; column: string | null; cell: HTMLTableCellElement; before: string; value: string }',
      description: 'Bubbling and cancelable, as a cell is to be opened. Canceled, it stays closed.',
    },
    {
      name: 'celledit',
      detail: '{ key: string | null; column: string | null; cell: HTMLTableCellElement; before: string; value: string }',
      description: 'Bubbling, once a changed and valid value is kept. The page writes it.',
    },
    {
      name: 'celleditcancel',
      detail: "{ key: string | null; column: string | null; cell: HTMLTableCellElement; before: string; value: string; reason: 'removed' | 'left' | 'disconnected' }",
      description: 'Bubbling, when a changed value is not kept, other than by Escape.',
    },
    {
      name: 'gridfilter',
      detail: '{ count: number }',
      description: 'With the ./filter entry: bubbling, after a search showed and hid rows. count is how many show.',
    },
  ],
  methods: [],
  slots: [],
  parts: [
    { name: 'editor', description: 'The box over the open cell. On a <template> of yours in a header: the field of that column.' },
    { name: 'message', description: 'What is wrong with the value, under the field.' },
    { name: 'search', description: 'Yours, with the ./filter entry: an <input> that filters the rows as one types. In a header it searches that column alone.' },
    { name: 'empty', description: 'Yours, with the ./filter entry: what shows when nothing is found, served hidden. A <tr> in the body, or an element beside the table.' },
  ],
  states: [
    { on: 'the field in the editor part', attribute: 'aria-invalid', values: ['true'] },
  ],
  markup: [
    { on: 'a <th>', name: 'data-key', description: "The column's key, which the events say." },
    { on: 'a <tr>', name: 'data-key', description: "The row's key, which the events say and by which the grid finds the row again." },
    { on: 'a <th>', name: 'data-editable', description: "The column's cells can be edited; its value is the input's type, and empty is text." },
    { on: 'a <td>', name: 'data-editable', values: ['false'], description: 'This cell is left out.' },
    { on: 'a <td>', name: 'data-value', description: 'What is edited, where the text is not it.' },
  ],
  customStates: [],
  tokens: ['--vera-danger', '--vera-fg', '--vera-focus', '--vera-surface'],
} as const satisfies ComponentSurface;
