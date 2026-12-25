import type { SortableChange, SortablePlace, SortableReason } from '@verajs/hooks/sortable';

/** A place in a column: its list, and the index among its cards, from 0. */
export type KanbanPlace = SortablePlace;
/** What moved a card: the sortable list's own reasons. */
export type KanbanReason = SortableReason;

/** `beforekanbanchange`'s and `kanbanchange`'s detail. */
export type KanbanChangeDetail = SortableChange;
