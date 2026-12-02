/** What moved the item: a pointer (a drag, or a press on a button or a place), or the keyboard, a screen reader's press included. */
export type SortableReason = 'pointer' | 'keyboard';

/** `beforesortablechange`'s and `sortablechange`'s detail: `from` and `to` are indexes among the list's items, from 0. */
export type SortableChangeDetail = { item: HTMLElement; from: number; to: number; reason: SortableReason };
