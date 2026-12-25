/** The types that more than one file of the package uses, or that it gives out. */

/** What moved it: a drag or a double click, a key, or find-in-page. */
export type ResizerReason = 'pointer' | 'keyboard' | 'find';

/** The target's size in whole pixels, 0 while it is collapsed. */
export type ResizerResizeDetail = { size: number; collapsed: boolean; reason: ResizerReason };
