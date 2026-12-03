/**
 * **How a pane resizes under a hand, one rule for every component that resizes one**, so that a resizer and a split view feel the
 * same: the pixels a key moves it, and where a drag collapses it.
 */

/** Pixels an arrow moves a bar, and with Shift. */
export const RESIZE_STEP = 10;
export const RESIZE_FAR = 50;

/** A pane with no minimum collapses this near to nothing, in pixels. */
const NEAR = 12;

/** Whether a pane dragged to `size` collapses: past half the way to its minimum, or within 12 pixels of nothing where it has none. */
export const shutsAt = (size: number, min: number): boolean => size < Math.max(min / 2, NEAR);
