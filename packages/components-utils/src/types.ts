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
