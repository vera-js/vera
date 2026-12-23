/** **@vera-components/data-grid's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'data-grid-no-table': () => ['holds no <table>, so there is nothing to go through.', 'Write your own <table> inside it.'],
  'data-grid-spans': () => [
    'holds a table with a colspan or a rowspan, which the arrow keys cannot go through, so it was left a plain table.',
    'Take the spans off, or use the table without <vera-data-grid>.',
  ],
  'data-grid-type': () => [
    'has a column whose data-editable is no input type with a text for its value, so it is edited as text.',
    'Use text, number, date, time, datetime-local, month, week, email, tel, url or search, or write the field in <template data-vera-part="editor">.',
  ],
  'data-grid-no-filter': () => [
    'has a field marked data-vera-part="search", which this entry does not read, so no row is filtered.',
    "Import '@vera-components/data-grid/filter' in place of '@vera-components/data-grid'.",
  ],
  'data-grid-filter-too-late': () => [
    "was registered by '@vera-components/data-grid' before '@vera-components/data-grid/filter' was imported, so its rows are not filtered.",
    "Import '@vera-components/data-grid/filter' first, or alone.",
  ],
  'data-grid-no-key': () => [
    'has an editable column with no data-key, so its edits do not say which column they are of.',
    'Write data-key on its <th>, and on each <tr> too.',
  ],
};
