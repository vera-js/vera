/** The types that more than one file of the package uses, or that it gives out. */

/** Why a control toggled. */
export type ToolbarReason = 'pointer' | 'keyboard';

/** The detail of the toggle events: the item, whether it is on, and what did it. */
export type ToolbarToggleDetail = { item: Element; on: boolean; reason: ToolbarReason };

/** A child of the toolbar on that line: its two sides, and whether it is a separator. */
export type Place = { left: number; right: number; separator: boolean };
