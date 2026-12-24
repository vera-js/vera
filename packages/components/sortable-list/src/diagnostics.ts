/** **@vera-components/sortable-list's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'sortable-list-tag-goes': () => [
    'does nothing that a mark on your own list does not, and goes away in the next minor version.',
    `Import '@vera-components/sortable-list/plain', link sortable-list.css, and write <ul data-vera-sortable-list> with no element around it. Its words are data-vera-lifted-message and the rest.`,
  ],
  'sortable-list-no-list': () => [
    'is no <ul> or <ol>, and has none as a direct child, so there is nothing to sort.',
    'Mark your own list, <ul data-vera-sortable-list>, or put it directly inside, one <li> per item.',
  ],
  'sortable-list-no-handle': () => [
    'has items and no <button data-vera-part="handle"> or data-vera-part="earlier" or "later" in any, so none can be moved. The handle must be a real <button>: its click is what a keyboard and a screen reader send.',
    'Start each item with <button type="button" data-vera-part="handle" aria-label="Move Milk"></button>.',
  ],
  'sortable-list-no-name': (part) => [
    `has a ${part} button with no name, so a screen reader says only "button".`,
    'Name it for its item: aria-label="Move Milk".',
  ],
  'sortable-list-not-vertical': () => [
    'has items side by side, and it sorts one column only: the row would follow the pointer up and down.',
    'Stack the items, or give them data-vera-part="earlier" and "later" buttons and no handle.',
  ],
};
