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

/** The first day of the week, Sunday 0, the language around the element, and the hours shown first, `HH:MM` each: a day has the others too. `monthOnly`: a month has no days of its neighbors. */
export type SchedulerRules = { first: number; language: string | undefined; hours: readonly [from: string, to: string]; monthOnly?: boolean };

/** One day on show: the page's own `<li data-day>`, or one of ours where the page wrote none, and its list. */
export type SchedulerDay = { day: string; item: HTMLElement; list: HTMLElement };

/**
 * What a view is given. It writes classes and properties of its own and moves no node; one it puts into the list is an `<li>` with a name in `data-vera-own`, and is taken out at release. `days` is each day of `range`, in order; `before` is the page's earlier
 * days that hold an event which reaches into it, and they are not on show. `again`: this view was on show just now, and the user's place in it is to stay; the
 * element puts the list's own scroll back.
 */
export type SchedulerFrame = { host: HTMLElement; range: readonly [first: number, last: number]; days: readonly SchedulerDay[]; before: readonly SchedulerDay[]; rules: SchedulerRules; again: boolean };

/** What a view answers. Choosing, the keys between days, the drags and what is said are the element's. */
export type SchedulerServed = {
  /** The place under a point of the viewport. */
  placeAt(x: number, y: number): SchedulerPlace | null;
  /** Where it is drawn: the mark of a drop, and what is scrolled into sight. */
  rectOf(place: SchedulerPlace): DOMRect | null;
  /** The place an arrow leads to; null lets the element decide, by days. */
  next(place: SchedulerPlace, key: string): SchedulerPlace | null;
  /** Events changed, and the days did not: all of them are given, and the earlier ones that reach in. For another range, or a day that came or went, the view is released and served again. */
  refresh(days: readonly SchedulerDay[], before: readonly SchedulerDay[]): void;
  release(): void;
};

/** A way to show days: which are on show, how to go on from them, and what draws them. */
export type SchedulerView = {
  /** A list, with no places beside each other: the arrows lead a cut event nowhere, and stay the page's. */
  flat?: boolean;
  /** One tab stop, a day, walked by the arrows, with Enter into its events. Without it the events are in the Tab order as the page wrote them. */
  single?: boolean;
  /** The first and the last day on show, for a date in it. */
  range(day: number, rules: SchedulerRules): readonly [first: number, last: number];
  /** The date `by` steps on: the next month, the next week. A date the next month has not is its last, and stays that: 31 January, 28 February, 28 March. */
  step(day: number, by: number, rules: SchedulerRules): number;
  /** What the heading says. Without it the range's two ends, in the language. */
  label?(day: number, rules: SchedulerRules): string;
  serve(frame: SchedulerFrame): SchedulerServed;
};

/** What `define` hands the setup: the element, with its declared attributes and properties. */
export interface SchedulerHost extends HTMLElement {
  view: string | null;
  date: string | null;
  today: string | null;
  firstDay: string | null;
  monthOnly: string | null;
  from: string | null;
  to: string | null;
  selectable: string | null;
  multiple: string | null;
  views: Readonly<Record<string, SchedulerView>> | null;
  unavailable: ((date: string) => boolean) | null;
  moveTo(items: Iterable<HTMLElement>, to: { day: string; time?: string | null }): boolean;
  pick(items: Iterable<HTMLElement>): void;
  resizeTo(item: HTMLElement, end: { day: string; time?: string | null }): boolean;
  takeDrag(event: DragEvent | TouchEvent, data: unknown, may?: (to: SchedulerPlace) => boolean): boolean;
}

/** `YYYY-MM-DD`, `YYYY-MM-DDTHH:MM`, or an instant with `Z` or an offset. A day as the end is its last day, and a time of 24:00, which the element's events give, is an end's alone. */
export type SchedulerEvent = { start: string; end?: string };

/** What `data-start` and `data-end` hold: null where there is none, and a day before the time where the end is on a later day. An end at midnight is `24:00` of the day before. */
export type SchedulerEntry<T> = { event: T; start: string | null; end: string | null };

/** One day, with the events on it. */
export type SchedulerDayOf<T> = { day: string; events: SchedulerEntry<T>[] };

/** Makes an event longer or shorter, by its edge, by keys or by the page's own form. */
export type Length = {
  /** A key: true where it was this one's. */
  key: (event: KeyboardEvent, item: HTMLElement) => boolean;
  /** The page's own way, such as a form's. */
  to: (item: HTMLElement, end: SchedulerPlace) => boolean;
  release: () => void;
};

/** Moves events, by a drag or by cut and paste. */
export type Moving = {
  /** What Ctrl+X marked and the page still has. */
  cut: () => HTMLElement[];
  /** Whether the page took away all that was marked. */
  lost: () => boolean;
  mark: (items: readonly HTMLElement[]) => void;
  takeDrag: (event: DragEvent | TouchEvent, data: unknown, may: (to: SchedulerPlace) => boolean) => boolean;
  /** What `movable` asks of the list. */
  refresh: () => void;
  release: () => void;
};

/** Which events are picked. */
export type Picking = {
  picked: () => HTMLElement[];
  /** The events that go with `item`: those picked where it is one of them, itself first. */
  withIt: (item: HTMLElement) => HTMLElement[];
  /** Exactly these, of those on show; the page's own call tells nobody. */
  set: (items: Iterable<HTMLElement>, reason: SchedulerReason) => void;
  toggle: (item: HTMLElement, reason: SchedulerReason) => void;
  /** From the last one picked without Shift, or `from`, to `item`. */
  widen: (item: HTMLElement, from: HTMLElement, reason: SchedulerReason) => void;
  /** After each time the days were read. Answers whether some are no longer picked; `told` is called once the page's changes are heard again. */
  refresh: () => boolean;
  told: () => void;
  release: () => void;
};

/** A view's arithmetic without its drawing. */
export type SchedulerSpan = Pick<SchedulerView, 'flat' | 'single' | 'range' | 'step' | 'label'>;
