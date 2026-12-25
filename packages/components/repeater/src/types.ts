/** The types that more than one file of the package uses, or that it gives out. */

/** What was done to the rows. */
export type RepeaterKind = 'add' | 'copy' | 'remove' | 'move' | 'undo';

/**
 * `beforerepeaterchange`'s and `repeaterchange`'s detail: the row, and its place after the change, or before a removal, from 0.
 * A copy is a new row, and `from` the row it was copied from.
 */
export type RepeaterChangeDetail = { kind: RepeaterKind; row: HTMLElement; index: number; from?: HTMLElement };
