/** What a `datetime` says: `at` in epoch milliseconds, read as UTC when it names no offset. */
export type Moment = {
  at: number;
  /** It names an offset (`Z`, `+02:00`), so `at` is an instant. Else it is a date or a time on the wall, in no zone. */
  zoned: boolean;
  /** It has a time of day. Else it is a whole day, which no zone may move. */
  timed: boolean;
};

/** What `servingText` hands back: `pass` writes again (a clock's tick), `release` stops following. */
export type ServedText = {
  pass: () => void;
  release: () => void;
};

/**
 * **Intl options written as attributes**: `date-style="long"` is `dateStyle: 'long'`. Values stay strings, which Intl
 * reads as it would the option (a digit count included).
 */
export type IntlOptions = Record<string, string>;

/** A range chosen with Shift, as `createRanging` keeps it. */
export type Ranging<T> = {
  /** An item was chosen or toggled alone: the next range begins there. Null: nowhere. */
  start: (item: T | null) => void;
  /** The range under way is over: the next one leaves it as it is. */
  end: () => void;
  /**
   * The range now reaches `item`, one of `items` (those that can be seen, in order). `left` is the item a key with Shift held
   * moved from: a range that did not end there begins there. Answers what each item of this range and of the last should be.
   */
  to: (items: readonly T[], item: T, left?: T) => Map<T, boolean>;
  /** Where the range under way began, or the next one will; null: nowhere. */
  from: () => T | null;
};

/**
 * **What a checkbox-like element serves now** (`trackCheckable`): a plain holder the element keeps, read by its own
 * listeners and by the development check at their time.
 */
export type CheckableServed = {
  /** The input served, or null while the host holds none. */
  input: HTMLInputElement | null;
  /** Gives the input back to what the author wrote; undefined while none is served. */
  release: (() => void) | undefined;
  /** Development: the pending check's timer. */
  timer: number | undefined;
};

/**
 * **Attributes written on nodes the author owns, and given back.** Each goes back to what it was only where it is still as it was
 * written: a value the page wrote meanwhile is the page's. One record an attribute, however often it is written: with two values in turn a
 * record a write could not tell the page's from an older one of ours.
 */
export type Borrowed = {
  /** Writes the attribute where it differs; null takes it off. */
  write: (node: Element, name: string, value: string | null) => void;
  /** Whether the attribute is written and still as it was left. */
  isOurs: (node: Element, name: string) => boolean;
  /** Gives one attribute back. */
  undo: (node: Element, name: string) => void;
  /** Gives back what was written, on the nodes `which` answers true for or on all. */
  giveBack: (which?: (node: Element) => boolean) => void;
};

/** The week's shape in a language: its first day and its weekend, Sunday 0. */
export type Week = { first: number; weekend: readonly number[] };

/**
 * **One pointer's drag on a node**: capture, a second finger left out, Escape and a canceled pointer put back, and a scroll or a button
 * released outside missed by none of it. What is moved is the caller's.
 */
export type DragCalls = {
  /** Whether the press starts one. */
  start: (event: PointerEvent) => boolean;
  /** False ends it where it is. */
  move: (event: PointerEvent) => boolean;
  /** `back`: Escape, or the pointer was taken away. */
  end: (back: boolean) => void;
};

/** A file, and the folder it was dropped in: `''`, or `'Trip/Day 1/'`. */
export type DroppedFile = { file: File; folder: string };

/** One kind of layer that a hover or a focus opens: its times, how it is found, and how it is shown. */
export type HoverLayer = {
  /** The document's key for the state, and a root's key for "listening": `_$…$` names the minifier leaves alone. */
  state: string;
  listening: string;
  /** Milliseconds: before a hover opens (a layer's own `data-vera-delay` wins, over `focusDelay` too), while the next opens at once after a close, and before a leave closes. */
  delay: number;
  warm: number;
  linger: number;
  /** The nearest trigger of an event's node, and the layer it opens. */
  triggerOf: (node: Element) => Element | undefined;
  layerOf: (trigger: Element) => HTMLElement | undefined;
  /** Shows it, the trigger as its source; false where it cannot be shown. */
  show: (layer: HTMLElement, trigger: Element) => boolean;
  /** Hides it and takes off what `show` wrote. */
  hide: (layer: HTMLElement) => void;
  /** Whether something the layer opened holds it open (a list, a dialog, a selection). Absent: never. */
  holds?: (layer: HTMLElement, trigger: Element) => boolean;
  /** Whether focus may go on into the layer, which then closes only when focus leaves both. Absent: focus closes it. */
  enters?: boolean;
  /** Milliseconds a keyboard focus waits. Absent: none. */
  focusDelay?: number;
};

/** `effect`, as a setup hands it on: core's own, or one that starts at once and belongs to the host. */
export type Begin = (fn: () => (() => void) | void | undefined, options?: { timing?: 'layout' }) => unknown;

/** What is asked of the live editor. No editor's own types: this module imports none. */
export type LiveField = {
  readonly view: { readonly dom: HTMLElement; readonly scrollDOM: HTMLElement; focus: () => void };
  set: (text: string) => void;
  /** Reads the textarea's own attributes again. */
  follow: () => void;
  /** Takes a value the page wrote on the textarea since the last one. */
  adopt: () => void;
  release: () => void;
};

/** An editor that takes a textarea's place once it is wanted. */
export type Swap<L extends LiveField> = {
  /** The editor, once it is in the textarea's place. */
  readonly live: L | null;
  /** Loads it; the same promise for every ask, so a load that failed is tried again only by a new page. Answers false where the textarea stays. */
  load: () => Promise<boolean>;
  release: () => void;
};

/**
 * **A list of a text's headings in a nav the page owns**, for the editors' outlines: an ordered list nested by level, a button for each heading, and the one the caret is
 * under marked `aria-current="location"`. It is written only where the headings' levels or words changed, and the mark only where it moves.
 */
export type OutlineHeading = { at: number; level: number; text: string };

/** A nav that lists a text's headings, kept in step with it. */
export type OutlineList = {
  /** The headings as they are now, in order, and where the caret is. */
  set: (headings: OutlineHeading[], from: number) => void;
  /** The nav as it was found. */
  release: () => void;
};

/**
 * Why a picker closed, so the caller can decide what to keep. `chosen` is the caller's own `close()`; `trigger` a press on
 * the button; `outside` a press elsewhere; `focus` focus leaving the element; `off` an input that was disabled or made
 * read-only, or a caller with nothing left to offer; `released` a picker let go. `unknown` is anything that cannot be seen from a page: a script's `hidePopover()`,
 * another popover opening, a phone's back gesture.
 */
export type PickerClosed = 'chosen' | 'escape' | 'trigger' | 'outside' | 'focus' | 'off' | 'released' | 'unknown';

/** A picker being served. */
export type Picker = {
  readonly trigger: HTMLButtonElement;
  readonly popup: HTMLElement;
  /** Showing now, as the popover itself says. */
  shown: () => boolean;
  /** Not to be edited now: disabled (a `<fieldset>`'s too) or read-only. */
  off: () => boolean;
  /** The input's accessible name with the button and the popover left out. */
  label: () => string;
  /**
   * Closes it. Give the key event that chose: the rest of that press is kept from the node focus goes back to, where a
   * held Enter would submit the form or press the button again.
   */
  close: (why: PickerClosed, event?: Event) => void;
  /**
   * Writes the input as a user's edit does, then says the events named, also where the value is the same: a color says
   * `input` at each move and `change` once at the end. False, and nothing, while the input is off.
   */
  write: (value: string, events: readonly ('input' | 'change')[]) => boolean;
  /** After a change of the input's attributes. Writes only what differs, so an observer may call it. */
  refresh: () => void;
  /** Its button or popover was taken out, or the author's own button came: release it and make another. */
  stale: () => boolean;
  /** Says the button's name again, once something else may have labeled the input. */
  rename: () => void;
  release: () => void;
};

/** The plain form of a component whose container has to be ready before it is used: its roles, its one tab stop. */
export type Marked = {
  /** A `_$…$` name on the root and on each container: whichever copy of the package came first serves it. */
  key: string;
  /** The name of the animation. */
  heard: string;
  /** The attribute it is found by. */
  mark: string;
  /**
   * Serves one, as the tag's setup does, and answers the release. Nothing tells us that one has left the page: a component that listens beyond its own element calls `gone` where it finds
   * it out, and one that comes back is served anew.
   */
  serve: (element: HTMLElement, gone: () => void) => () => void;
};

/**
 * **The plain form of a component that keeps a text** (local-time, format-number, relative-time): the page's own marked element, its text written now and after each
 * change to it while it has its mark. There is no look to link, so the rule it is heard by, an animation of nothing, is adopted here. Our own writes are taken back out of the observer.
 */
export type PlainText<T extends HTMLElement> = {
  /** A `_$…$` name on the root and on each element: whichever copy of the package came first serves it. */
  key: string;
  /** The name of the animation. */
  heard: string;
  selector: string;
  /** The tag that serves such an element itself. */
  tag: string;
  names: readonly string[];
  write: (element: T) => void;
  /** Takes out what `write` put beside the page's own, once the mark is off. */
  gone?: (element: T) => void;
};

/** Which spelling: Apple's symbols, Windows' words, or everyone else's words. */
export type Platform = 'apple' | 'windows' | 'other';

/** Where the person changed the same lines meanwhile, `clashes` are those in `now`, the text as it is, and nothing is written. */
export type Received = { taken: true } | { taken: false; now: string; clashes: readonly { from: number; to: number }[] };

/** What a required control left empty asks. `own` is false where the browser asks it too, of a control that is still `required`. `row` has the focus at a blocked submit. */
export type Missing = { message: string; own: boolean; control: HTMLInputElement; row: HTMLElement | null };

/** A host's validity, held and said for it: `hold` sets what is missing or clears it, `report` runs a `reportValidity`. */
export type Refused = { hold: (missing: Missing | null) => void; report: (ask: () => boolean) => boolean; release: () => void };

/** Whether a key press is the shortcut. */
export type Shortcut = (event: KeyboardEvent) => boolean;

/** A modifier key, by its role. */
export type ShortcutModifier = 'ctrl' | 'alt' | 'shift' | 'meta';

/** A node that a popup is anchored to in place of its trigger. */
export type StandIn = {
  /** What it serves: a caller whose render replaced either makes a new one. */
  readonly popup: HTMLElement;
  readonly trigger: HTMLElement | null;
  /** Before the popup opens from its trigger: placed over the trigger, where a transform makes that necessary. */
  over(): void;
  /** Before the popup opens at a point, in viewport pixels. */
  at(x: number, y: number): void;
  /** The popup closed: hidden, and out of the page, once its exit transition is over, so a fading popup does not jump. */
  closed(): void;
  /** Hides it and takes its node out. */
  release(): void;
};

/** One suggestion. */
export type Suggestion = {
  value: string;
  label: string;
  disabled: boolean;
  /** The value and the label, folded, with a line break between: a typed text holds none, so it never matches across. */
  text: string;
  /** The author's own `<option>` or row: the newest one, where the page wrote an equal one again. */
  source: HTMLElement;
  /** What is shown for it: the author's own row, or ours, made when it is first drawn. */
  node: HTMLElement | null;
};

/** What `markTag` needs from its caller. */
export type MarkedTag = {
  /** The package's `adopt`, told of the tag too. */
  serve: (root: Document | ShadowRoot, host: HTMLElement) => void;
  /** `data-vera-popover` */
  mark: string;
  /** The tag's attributes, each with the mark's name for it. */
  says?: Record<string, string>;
  /** The attribute whose value is the mark's own. */
  value?: string;
  /** The child that has the mark, by its local name; without it the tag has it. */
  inside?: string;
  /** Told of the marked element each time the marks are written: a root that is already served is not looked over again. */
  marked?: (node: HTMLElement) => void;
};
