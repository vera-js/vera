import type { AttributeSurface } from '@verajs/shared-types';

/** **[data-vera-data-grid]'s declared surface: every name a page can depend on, as data**, held to the source by `tests/attribute-surfaces.test.mjs`, and `vera-plain` in `custom-elements.json`. */
export const dataGridPlainSurface = {
  description: 'Your own table with its cells edited in place and, with ./plain-filter, its rows filtered by a search.',
  attributes: [
    { name: 'data-vera-data-grid', on: 'a <table>, or an element of yours around it', description: 'Marks the grid. It only has to be there.' },
    { name: 'data-vera-count-label', on: 'the marked element', description: 'With ./plain-filter: said once typing in a search rests: any text, {count} the rows that show; empty says nothing. Without it, "{count} rows found".' },
    { name: 'data-vera-empty-label', on: 'the marked element', description: 'With ./plain-filter: said when no row holds what was typed: any text. Without it, "No rows found".' },
    { name: 'data-vera-key', on: 'a <th>, and a <tr>', description: "The column's key and the row's, which the events say: any text. Without it, the events say its place alone." },
    { name: 'data-vera-editable', on: 'a <th>, or a <td>', description: `The column's cells can be edited, in an input of the type written: any type of an <input>, empty is text; "false" on a <td> leaves it out. Without it they cannot.` },
    { name: 'data-vera-value', on: 'a <td>', description: 'What is edited, where the text is not it: any text. Without it, the text.' },
    { name: 'data-vera-table-scroll', on: 'your element around the table that scrolls', description: 'The mark of @vera-components/table. It only has to be there. Without it, the field stands right after the table.' },
  ],
  functions: [
    { name: 'adopt', entry: './plain', description: "Serves a shadow root, or another window's document. The document is served by the import. Again: what was added since, for a page whose rules turn animations off." },
    { name: 'adopt', entry: './plain-filter', description: 'The same, with the filter.' },
  ],
  events: [
    { name: 'beforecelledit', detail: '{ key: string | null; column: string | null; cell: HTMLTableCellElement; before: string; value: string }', description: 'Bubbling and cancelable, as a cell is to be opened. Canceled, it stays closed.' },
    { name: 'celledit', detail: '{ key: string | null; column: string | null; cell: HTMLTableCellElement; before: string; value: string }', description: 'Bubbling, once a changed and valid value is kept. The page writes it.' },
    { name: 'celleditcancel', detail: "{ key: string | null; column: string | null; cell: HTMLTableCellElement; before: string; value: string; reason: 'removed' | 'left' | 'disconnected' }", description: 'Bubbling, when a changed value is not kept, other than by Escape.' },
    { name: 'gridfilter', detail: '{ count: number }', description: 'With the ./filter entry: bubbling, after a search showed and hid rows. count is how many show.' },
  ],
  parts: [
    { name: 'editor', description: 'The box over the open cell. On a <template> of yours in a header: the field of that column.' },
    { name: 'message', description: 'What is wrong with the value, under the field.' },
    { name: 'search', description: 'Yours, with ./plain-filter: an <input> that filters the rows as one types. In a header it searches that column alone.' },
    { name: 'empty', description: 'Yours, with ./plain-filter: what shows when nothing is found, served hidden.' },
  ],
  states: [
    { on: 'the field in the editor part', attribute: 'aria-invalid', values: ['true'] },
  ],
  tokens: ['--vera-danger', '--vera-fg', '--vera-focus', '--vera-surface'],
} as const satisfies AttributeSurface;
