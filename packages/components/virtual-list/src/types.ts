/** The rows to render: `start` is the first, `end` is one past the last, and `keep` one more outside them, which has focus (-1: none). */
export type VirtualListRange = { start: number; end: number; keep: number };

/** `scrollToIndex`'s second argument: where in the view the row goes. */
export type VirtualListBlock = 'start' | 'center' | 'end';

/** The element as its page has it. */
export interface VirtualListElement extends VirtualListHost { readonly range: VirtualListRange }

/** The element, with its methods and its attributes as properties. */
export interface VirtualListHost extends HTMLElement {
  count: string | null;
  estimate: string | null;
  overscan: string | null;
  orientation: string | null;
  columns: string | null;
  scrollToIndex: (index: number, options?: { block?: VirtualListBlock }) => void;
  splice: (at: number, removed: number, added: number) => void;
  /** What serves it while it is connected. `_$`, so no build mangles it. */
  _$virtualList$?: Served;
}

/** What a served element answers its members with. */
export type Served = {
  range: () => VirtualListRange;
  refresh: () => void;
  splice: (at: number, removed: number, added: number) => void;
  scrollToIndex: (index: number, block: VirtualListBlock) => void;
  release: () => void;
};
