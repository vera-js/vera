/** What moved the item: a pointer (a drag, or a press on a button or a place), or the keyboard, a screen reader's press included. */
export type SortableReason = 'pointer' | 'keyboard';

/** One change of place: `from` and `to` are indexes among the list's items, from 0, hidden ones counted. */
export type SortableChange = { item: HTMLElement; from: number; to: number; reason: SortableReason };

/** What is said: an item picked up, moved while held or by a button at an end, put down, or put back. */
export type SortableMessage = 'lifted' | 'moved' | 'dropped' | 'canceled';

/** What the component brings. */
export type SortableOptions = {
  /** The attribute the component writes on its host: a control in another such host inside this one is that one's. */
  mark: string;
  /** The list now: a framework may render it after the host, or swap it. */
  list: () => Element | null;
  /** `place` is from 0, among the `count` items that are shown. */
  say: (message: SortableMessage, item: HTMLElement, control: HTMLElement, place: number, count: number) => void;
  /** Before the DOM changes; false where the page canceled it and moves its own data. */
  before: (change: SortableChange) => boolean;
  after: (change: SortableChange) => void;
  /** Development: the items stand side by side, which the drag does not follow. */
  flat?: () => void;
};
