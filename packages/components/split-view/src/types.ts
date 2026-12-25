/** The types that more than one file of the package uses, or that it gives out. */

/** What changed it: a drag or a double click, a key, or find-in-page. */
export type SplitViewReason = 'pointer' | 'keyboard' | 'find';

/** Of both events. `sizes` is the attribute's new text (what a drag's end would write, while it goes on), `collapsed` which panes are, `pane` the one before the bar. */
export type SplitViewResizeDetail = { sizes: string; collapsed: boolean[]; pane: HTMLElement; reason: SplitViewReason };

/** A pane as it was when a hand came to a bar, in pixels. `small` is its size once collapsed, null where it may not be; `rims` its paddings and borders. */
export type Pane = { size: number; min: number; max: number; small: number | null; rims: number };
