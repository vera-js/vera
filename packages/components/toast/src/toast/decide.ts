/**
 * **<vera-toast>'s decisions, as pure functions of what was read**, so each is a node row with no DOM: how long a toast
 * stays, what stops its time, which toasts show, and what a swipe means.
 */

/** Enough for a short line, and the least a timed toast should have: a development warning is said under it. */
export const LEAST_MS = 5000;
/** About 150 words a minute, so a long message stays long enough to read. */
const MS_PER_CHARACTER = 80;

/**
 * A duration as written (`data-duration`, the region's `duration`): milliseconds, or `none` to stay. Anything else is
 * not a duration, and the next place is asked.
 */
export const parseDuration = (value: string | null): number | null => {
  if (value === null) return null;
  const text = value.trim();
  if (text === 'none') return Infinity;
  return /^\d+(\.\d+)?$/.test(text) && Number(text) > 0 ? Number(text) : null;
};

/**
 * **How long a toast stays**: its own duration, else forever while it asks something (a control besides close), else the
 * region's, else the larger of five seconds and the time to read it. The region's default never takes a question away.
 */
export const durationOf = (given: number | null, region: number | null, asks: boolean, length: number): number =>
  given ?? (asks ? Infinity : (region ?? Math.max(LEAST_MS, length * MS_PER_CHARACTER)));

/** What the region knows when it asks whether time may run. */
export type Attention = { hovered: boolean; focused: boolean; hidden: boolean; behindModal: boolean };

/**
 * **Time runs only while a toast can be read, and reached if it has something to reach.** Behind a modal the region is
 * inert: a toast that is only text was still seen and said, so its time runs; one that asks waits for the modal to close.
 */
export const paused = (attention: Attention, asks: boolean): boolean =>
  attention.hovered || attention.focused || attention.hidden || (attention.behindModal && asks);

/**
 * **Which of the toasts may show**, in order: one that stays always shows; timed ones show up to `max` at a time, and the
 * rest wait their turn. Only timed toasts count, so a question nobody answered never holds "Saved" back.
 */
export const admitted = (timed: readonly boolean[], max: number): boolean[] => {
  let used = 0;
  return timed.map((is) => !is || ++used <= max);
};

/** `max` as written, a whole number from 1; anything else is the default. */
export const parseMax = (value: string | null): number => (value !== null && /^[1-9]\d*$/.test(value.trim()) ? Number(value) : 3);

/** The distance (px) or the speed (px/ms) past which a released swipe closes the toast. */
const SWIPE_PX = 45;
const SWIPE_SPEED = 0.11;
/** The travel after which a drag is decided as a swipe or as the page's own scroll. */
const SLOP_PX = 8;

/** Undecided until the finger has moved, then a swipe when the inline travel is the larger. */
export const axisOf = (dx: number, dy: number): 'none' | 'inline' | 'block' =>
  Math.hypot(dx, dy) < SLOP_PX ? 'none' : Math.abs(dx) > Math.abs(dy) ? 'inline' : 'block';

export const swiped = (dx: number, ms: number): boolean => Math.abs(dx) >= SWIPE_PX || Math.abs(dx) / Math.max(ms, 1) > SWIPE_SPEED;
