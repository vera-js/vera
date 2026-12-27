/** The vocabulary of `focusHandoff`. */

/** What `focusHandoff` needs from its caller: `items` is required. */
export type FocusHandoffOptions = {
  /** The rows, in order. Read when the focus comes to one and after each change in the list, so rows need no announcing. A row that is leaving by an animation is left out by you. */
  items: () => readonly Element[];
  /**
   * What takes the focus in `row`. `was` is the control that had it in the row before. Null for none, and the next row is asked. Default: the control at the same place among the
   * row's own, else its first that takes the focus.
   */
  target?: (row: Element, was: Element) => HTMLElement | null;
  /** Where the focus goes when no row is left: a heading with `tabindex="-1"`. Default: nowhere. */
  empty?: () => HTMLElement | null;
  /** Called when there are fewer rows than before, once the focus is placed: how many are left, and those known to be gone. Say the count here, by `announce`. */
  onLeave?: (left: number, gone: readonly Element[]) => void;
};

/** What `focusHandoff` hands back. */
export type FocusHandoff = {
  /** Removes every listener. The focus stays where it is. Idempotent. */
  release: () => void;
};
