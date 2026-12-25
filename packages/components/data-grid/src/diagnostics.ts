/** **@vera-components/data-grid's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'data-grid-tag-goes': () => [
    'does nothing that a mark on your own <table> does not, and goes away in the next minor version.',
    `Import '@vera-components/data-grid/plain' (or '/plain-filter'), link data-grid.css, and write <table data-vera-data-grid>, with data-vera-key, data-vera-editable and data-vera-value for data-key, data-editable and data-value. With a search field or a note beside the table, write the mark on your own element around them.`,
  ],
  'data-grid-no-table': () => ['is no <table> and holds none, so there is nothing to go through.', 'Mark your own <table data-vera-data-grid>, or an element of yours around it.'],
  'data-grid-spans': () => [
    'holds a table with a colspan or a rowspan, which the arrow keys cannot go through, so it was left a plain table.',
    'Take the spans off, or use the table without the grid.',
  ],
  'data-grid-type': (data: string) => [
    `has a column whose ${data}editable is no input type with a text for its value, so it is edited as text.`,
    'Use text, number, date, time, datetime-local, month, week, email, tel, url or search, or write the field in <template data-vera-part="editor">.',
  ],
  'data-grid-no-filter': () => [
    'has a field marked data-vera-part="search", which this entry does not read, so no row is filtered.',
    "Import '@vera-components/data-grid/plain-filter' in place of '@vera-components/data-grid/plain', or '/filter' in place of the package itself.",
  ],
  'data-grid-filter-too-late': () => [
    "was served by the entry without a filter ('@vera-components/data-grid', or '/plain') before the one with it, so its rows are not filtered.",
    "Import '@vera-components/data-grid/plain-filter' ('/filter' for the tag) first, or alone.",
  ],
  'data-grid-no-key': (data: string) => [
    `has an editable column with no ${data}key, so its edits do not say which column they are of.`,
    `Write ${data}key on its <th>, and on each <tr> too.`,
  ],
};
