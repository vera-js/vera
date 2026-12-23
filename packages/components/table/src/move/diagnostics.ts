/** **@vera-components/table/move's diagnostics: DEVELOPMENT ONLY prose**, in a table of its own, so the main entry carries none of it. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'table-move-spans': () => [
    'has a cell across several columns or rows, so none of its columns was moved: the cells under one header are not one to a row.',
    'Repeat the cell in each row and column, or move the columns yourself on beforetablecolumnmove.',
  ],
  'table-move-no-key': () => [
    'can be moved by a pointer alone: nothing in it takes the focus, so there is nowhere to press Shift and an arrow.',
    'Write a <button> in it (a sort button does), or put the table in <vera-data-grid>.',
  ],
};
