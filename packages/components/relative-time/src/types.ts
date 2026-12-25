/** The types that more than one file of the package uses, or that it gives out. */

/** What says how: the element, or the page's own `<time>`. */
export interface Asking extends HTMLElement {
  /** The time the page gave, in epoch milliseconds: on the element, so a move in the page keeps it. `_$`, so no build mangles it. */
  _$relativeTimeNow$?: number;
  /** Writes it again, while it is served. */
  _$relativeTimeUpdate$?: () => void;
}
