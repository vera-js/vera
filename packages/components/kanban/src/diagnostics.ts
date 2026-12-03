/** **@vera-components/kanban's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'kanban-no-column': () => [
    'has no <ul data-column> or <ol data-column> in it, so there is no column.',
    'Mark each column\'s own list: <ul data-column="todo">.',
  ],
  'kanban-no-handle': () => [
    'has cards and no <button data-vera-part="handle"> in any, so none can be moved. The handle must be a real <button>: its click is what a keyboard and a screen reader send.',
    'Start each card with <button type="button" data-vera-part="handle" aria-label="Move Fix login"></button>.',
  ],
  'kanban-bad-limit': (limit: string) => [
    `has a column whose data-limit="${limit}" is not a whole number of cards, so it has no limit.`,
    'Write the most cards the column takes: data-limit="3".',
  ],
  'kanban-no-name': () => [
    'has a column with no name, so a screen reader is not told where a card went.',
    'Name the section around the list by its heading: <section aria-labelledby="todo"><h3 id="todo">To do</h3><ul data-column="todo">.',
  ],
};
