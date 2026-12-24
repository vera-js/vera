/** **@vera-components/tree's cross-file types.** */
import type { RovingFocus } from '@verajs/hooks/roving-focus';

/** `treetoggle`: the branch, and whether it is open now. */
export type TreeToggleDetail = { item: Element; expanded: boolean; reason: TreeReason };

/** Why the tree changed. */
export type TreeReason = 'pointer' | 'keyboard' | 'find' | 'script';
/**
 * What was asked for: `one` item in place of what was chosen, `toggle` for one put in or taken out (Ctrl or Cmd with a press, Space, a
 * checkbox), a `range` (Shift), or `all` (Ctrl+A).
 */
export type TreeSelectKind = 'one' | 'toggle' | 'range' | 'all';
/**
 * The detail of `beforetreeselect` and `treeselect`: every item that is chosen, and with `selection="checkbox"` every checked
 * item that has no items in it, in document order. A branch is in it only while it is empty or not loaded: its state is its items'.
 * `from` is the item a range began at, and null for the other kinds.
 */
export type TreeSelectDetail = { items: Element[]; reason: TreeReason; kind: TreeSelectKind; from: Element | null };

/** The detail of `beforetreerename` and `treerename`: the item, the name it was given and the one it had. */
export type TreeRenameDetail = { item: Element; name: string; previous: string };

/**
 * The detail of `treerenameend`: the name the item was left with, the old one too; null where nothing was kept, or the page
 * canceled. `undone` is Escape, `refused` a name that cannot be, `cut` an item, a label or an element that went.
 */
export type TreeRenameEndDetail = { item: Element; name: string | null; reason: 'written' | 'kept' | 'undone' | 'refused' | 'canceled' | 'cut' };

/** The detail of `treefiles`. `entries` are the platform's own, for a folder to be read: taken in the drop, they can be read after it. */
export type TreeFilesDetail = { files: File[]; entries: FileSystemEntry[]; to: Element | null };

/**
 * The detail of `treedrop`: what the page gave `takeDrag`, the branch it was dropped on, or null for the top level, and the item directly in
 * it that it was dropped in front of, or null for the end.
 */
export type TreeDropDetail = { data: unknown; to: Element | null; before: Element | null };

/**
 * The page's word on a move a person would make: `items` into the branch `to`, or to the top level for null, in front of `before`, or at the end for null.
 * The first two are those of the `may` that `takeDrag` takes, so one function can be both. `reason` is what `beforetreemove` would name: a drag asks at every
 * place it comes to and a key once, or again while Alt with an up or down arrow is held, so a page that says why it refuses says it at `'keyboard'`.
 */
export type TreeMayMove = (to: Element | null, before: Element | null, items: Element[], reason: 'pointer' | 'keyboard') => boolean;

/** The detail of `beforetreemove` and `treemove`. `to` is a branch, or null for the top level; `before` is the item directly in it that they go in front of, or null for the end. */
export type TreeMoveDetail = { items: Element[]; to: Element | null; before: Element | null; reason: 'pointer' | 'keyboard' | 'script' };

/** What a filter wrote on the author's nodes, to give back: made at the first filter, gone when it is cleared. */
export type Sifted = {
  /** The items it hid. */
  readonly hid: Set<Element>;
  /** Each branch, and the `hidden` its group had before the filter (`null`: it was open). */
  readonly was: Map<Element, string | null>;
  /** The branches this text opened, each once, so one the user closes again is left closed. */
  readonly opened: Set<Element>;
};

/** An open rename. `focused`: the field has the focus. `close` puts the label back and keeps nothing; `leave` keeps the name where it is valid and changed. */
export type RenameField = { readonly item: Element; readonly input: HTMLInputElement; readonly focused: () => boolean; readonly close: () => void; readonly leave: () => void };

/** The checkboxes of a tree with `selection="checkbox"`, while they are served. */
export type Checks = {
  /** Checks or unchecks an item and everything in it; `ranged` checks from the item pressed last to this one. */
  readonly press: (item: Element, reason: TreeReason, ranged: boolean) => void;
  /** Checks everything that is not hidden. */
  readonly all: () => void;
  /** Whether a press `ahead` pixels before the content of `label` is on its drawn box, and not on the chevron before that. */
  readonly onBox: (label: Element, ahead: number) => boolean;
  readonly release: () => void;
};

/** How a host is served: its options, which are the tag's attributes and properties, or the attributes of the page's own list. */
export type Way = {
  /** How development names the host. */
  readonly subject: string;
  /** What the names of its attributes start with. */
  readonly prefix: '' | 'data-vera-';
  readonly selection: () => string | null;
  readonly movable: () => string | null;
  readonly acceptsFiles: () => string | null;
  readonly isOpen: () => TreeIsOpen | null | undefined;
  /** The page's own word, whatever it wrote there. */
  readonly mayMove: () => unknown;
  /** Hears of the tree before anything of it can call the page. */
  readonly keep: (wired: Wired) => void;
};

/** One connected tree, as its methods find it on the host. */
export type Wired = {
  /** The tree itself, where the page marked its own list. */
  readonly host: HTMLElement;
  readonly tree: HTMLElement;
  readonly way: Way;
  /** The items a user can reach now, in document order: outside every closed branch, not `hidden` and not inside one that is. */
  readonly visible: () => HTMLElement[];
  /** The roles and positions, over a list and all below it. */
  readonly wire: (list: Element, level: number) => void;
  /** Opens or closes a branch, and says so; undefined as `roving` is. */
  toggle: ((item: Element, open: boolean, reason: 'pointer' | 'keyboard' | 'script') => void) | undefined;
  /** The host's `takeDrag`; undefined while nothing serves a drag. */
  takeDrag: ((event: DragEvent, data: unknown, may: (to: Element | null, before: Element | null) => boolean) => boolean) | undefined;
  /** True the first time it is asked about a development warning's code. */
  readonly first: (code: string) => boolean;
  /** The one tab stop; undefined before the element's effect has run, and after it is released. */
  roving: RovingFocus | undefined;
  /** The filter's text; empty where there is none. */
  text: string;
  sifted: Sifted | null;
  /** Renamed under this filter: shown until the next one, whatever it is called now. */
  kept: Element | null;
  /** Whether the tree itself carries our `tabindex`, holding the focus because no item is shown. */
  parked: boolean;
  field: RenameField | null;
  /** The key that closed a rename: its repeats, while it is still held, are not the item's. */
  pressed: string;
};

/** The page's `isOpen`: whether `item`, a folder with no `aria-expanded` of its own, starts open; `undefined` leaves it as it would be. */
export type TreeIsOpen = (item: Element) => boolean | null | undefined;

/** `treeload`: the empty lazy branch the user opened, to put its items in. */
export type TreeLoadDetail = { item: Element };
