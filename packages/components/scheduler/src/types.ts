/** **What a page hears and sets.** A view's own types are in `scheduler/views.ts`, beside the arithmetic. */

/** Why something is asked for. */
export type SchedulerReason = 'pointer' | 'keyboard' | 'script';

/**
 * Where an event can be. `time` is null in a day without hours, and a move there keeps the time the event has; `lane` is null until a view has lanes. `24:00` is a
 * day's end and only ever an end: the next day's `00:00` may be out of the range.
 */
export type SchedulerPlace = { day: string; time: string | null; lane: string | null };

/** `schedulermove`'s detail: the events' own `<li>`s and where each is now. The page writes its data; canceled, nothing is said. */
export type SchedulerMoveDetail = { items: HTMLElement[]; from: SchedulerPlace[]; to: SchedulerPlace; reason: SchedulerReason };

/** `schedulerpick`'s detail: all that is picked now. `script`: some went from the page, or are no longer on show. */
export type SchedulerPickDetail = { items: HTMLElement[]; reason: SchedulerReason };

/** `schedulerresize`'s detail: the new end, and the old one, `was`. `time` is `24:00` at a day's end, and null for an event of whole days, whose end is its last day. */
export type SchedulerResizeDetail = { item: HTMLElement; end: SchedulerPlace; was: SchedulerPlace; reason: SchedulerReason };

/** `schedulerselect`'s detail: an empty place was chosen. In a day without hours both are that day. */
export type SchedulerSelectDetail = { start: SchedulerPlace; end: SchedulerPlace; reason: SchedulerReason };

/** `schedulerdrop`'s detail: what the page gave `takeDrag`, and where it was put down. */
export type SchedulerDropDetail = { data: unknown; to: SchedulerPlace };

/** `schedulerrange`'s detail: the user went to other days, `from` and `to` both on show. Load what is in them. */
export type SchedulerRangeDetail = { date: string; from: string; to: string; reason: SchedulerReason };
