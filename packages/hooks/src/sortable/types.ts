/** What moved the item: a pointer (a drag, or a press on a button or a place), or the keyboard, a screen reader's press included. */
export type SortableReason = 'pointer' | 'keyboard';

/** A place in a list: `index` is from 0 among the list's items, hidden ones counted and its empty part not. */
export type SortablePlace = { list: Element; index: number };

/** One change of place, in one list or from one to another. */
export type SortableChange = { item: HTMLElement; from: SortablePlace; to: SortablePlace; reason: SortableReason };

/** What is said: an item picked up, moved while held or by a button at an end, put down, put back, or put back since the list takes nothing. */
export type SortableMessage = 'lifted' | 'moved' | 'dropped' | 'canceled' | 'refused';

/** What the component brings. */
export type SortableOptions = {
  /** The lists now, in the order the keys cross them: a framework may render one after the host, or swap it. */
  lists: () => readonly Element[];
  /** False for a list that takes no item of another's. Absent: each takes them. */
  takes?: (list: Element) => boolean;
  /** `place` is from 0, among the `count` items shown in `list`. */
  say: (message: SortableMessage, item: HTMLElement, control: HTMLElement, place: number, count: number, list: Element) => void;
  /** Before the DOM changes; false where the page canceled it and moves its own data. */
  before: (change: SortableChange) => boolean;
  after: (change: SortableChange) => void;
  /** Development: the items stand side by side, which the drag does not follow. */
  flat?: () => void;
};

/** One shown item, as it was when the move began. */
export type Row = {
  item: HTMLElement;
  /** Its index among all the list's items, hidden ones counted. */
  index: number;
  top: number;
  bottom: number;
  /** How far it stands aside now. */
  aside: number;
  /** Its own inline `translate`, put back at the end. */
  own: string;
};

/** A list as it was when the move began, and where it is now. */
export type Zone = {
  list: Element;
  rows: Row[];
  /** It takes no item of another list's. */
  closed: boolean;
  /** Its corner when the rows were read, its own scrolling taken off. */
  left: number;
  top: number;
  /** Of its content, then. */
  height: number;
  /** Its box now, and how far its rows have scrolled since. */
  box: DOMRect;
  dx: number;
  dy: number;
  /** What scrolls it up and down, and sideways: itself, and what is around it. */
  scrollers: Element[];
  across: Element[];
};
