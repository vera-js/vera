/** The vocabulary of the `selectable` controller. */

/** One choosable row. `value` is the identity; two options must never share one. */
export type SelectOption = {
  label: string;
  value: string;
  disabled?: boolean;
  /**
   * One sentence rendered under the label, smaller and dimmer — what picking this does. Inside
   * the option's accessible name on purpose: a listbox has no aria-describedby path, and a
   * description worth showing is worth announcing. (wp-omni's design, ported contract-for-contract.)
   */
  description?: string;
  /**
   * The heading this option sits under. Consecutive options sharing a group render inside one
   * labeled `role="group"` — a real group, never a heading faked as a disabled option, which a
   * screen reader would announce as a selectable choice.
   */
  group?: string;
  /**
   * Decorative content before/after the label — a Vera template (`html\`<svg…>\``) or a plain
   * string rendered as text (an emoji, a dot). DECORATIVE BY CONTRACT: rendered `aria-hidden`,
   * so an icon can never be the only carrier of meaning. Author-supplied markup only — a string
   * from data renders as text, so content can never inject.
   */
  iconBefore?: unknown;
  iconAfter?: unknown;
};

/** What `selectable` needs from its host component — functions, so attribute changes stay live. */
export type SelectConfig = {
  /** Multi mode: picking toggles membership and the menu stays open. Default single. */
  multi?: () => boolean;
  /** Disabled: every gesture, key and typeahead no-ops; open() refuses. */
  disabled?: () => boolean;
  /** Creatable: a search string matching no option offers a create row. */
  creatable?: () => boolean;
  /** Remote filtering: `matches()` returns options untouched — the host owns narrowing them. */
  remote?: () => boolean;
  /** Called after every committed change with the new selection. */
  onChange?: (value: SelectOption[]) => void;
  /** Called when the create row is activated, with the searched label. The host decides what a
   *  created option looks like (and whether creation is async) — the controller only navigates. */
  onCreate?: (label: string) => void;
  /** Called on every search edit with the query — the host's seam for remote typeahead. */
  onSearch?: (query: string) => void;
  /**
   * Called before open/close with the intended state; returning false vetoes it — the host's
   * cancelable `beforetoggle` seam. `onToggle` reports the settled state after.
   */
  canToggle?: (next: 'open' | 'closed') => boolean;
  onToggle?: (next: 'open' | 'closed') => void;
  /**
   * Called synchronously at every write that changes what a trigger shows: open, close, a committed change and a
   * selection's label upgrade. A host with markup it does not render (a slotted trigger) restamps it here, so the stamp
   * is current in the same task as the write, wherever the write began (the menu's keys, a row click, an outside
   * press). The host's own template needs nothing: it re-renders on what it read.
   */
  changed?: () => void;
  /** Called after a close that returns focus (Escape, a pick): the host focuses its trigger. */
  focusTrigger?: () => void;
};
