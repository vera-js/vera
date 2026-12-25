/** The rows to render: `start` is the first, `end` is one past the last. */
export type Range = { start: number; end: number };

/** `count` rows, each `estimate` pixels until it is measured; `overscan` rows more are rendered at each side of what is seen. */
export type VirtualRangeOptions = { count: number; estimate: number; overscan?: number };

/** What is seen: `top` is how far the rows are scrolled, `height` how much of them shows, and `travel` which way they were last scrolled. */
export type View = { top: number; height: number; travel?: -1 | 0 | 1 };

/** The sizes and places of a long list's rows, and which of them are in view. */
export type VirtualRange = {
  readonly count: number;
  /** The height of all rows. */
  total: () => number;
  /** Where a row begins; for `count`, where the last one ends. */
  offsetOf: (index: number) => number;
  /** The row at an offset, the nearest one outside the ends; 0 with no rows. */
  indexAt: (offset: number) => number;
  /** A row's real size, from its top to the next one's. Answers by how much it differs from what was taken for it. */
  measure: (index: number, size: number) => number;
  /** `removed` rows went at `at`, and `added` came there: the sizes of the others stay theirs. */
  splice: (at: number, removed: number, added: number) => void;
  /** The rows to render for what is seen. */
  range: (view: View) => Range;
};
