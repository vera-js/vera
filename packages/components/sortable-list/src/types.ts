import type { SortableChange } from '@verajs/hooks/sortable';

/** What moved an item: the hook's own reasons. */
export type SortableReason = SortableChange['reason'];

/** `beforesortablechange`'s and `sortablechange`'s detail: `from` and `to` are indexes among the list's items, from 0. */
export type SortableChangeDetail = { item: HTMLElement; from: number; to: number; reason: SortableReason };
