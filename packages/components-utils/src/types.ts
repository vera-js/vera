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
