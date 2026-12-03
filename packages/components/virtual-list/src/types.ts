/** The rows to render: `start` is the first, `end` is one past the last, and `keep` one more outside them, which has focus (-1: none). */
export type VirtualListRange = { start: number; end: number; keep: number };

/** `scrollToIndex`'s second argument: where in the view the row goes. */
export type VirtualListBlock = 'start' | 'center' | 'end';

export type VirtualListHost = HTMLElement & {
  count: string | null;
  estimate: string | null;
  overscan: string | null;
  readonly range: VirtualListRange;
  scrollToIndex: (index: number, options?: { block?: VirtualListBlock }) => void;
  splice: (at: number, removed: number, added: number) => void;
  /** What serves it while it is connected. `_$`, so no build mangles it. */
  _$virtualList$?: Served;
};

/** What a served element answers its members with. */
export type Served = {
  range: () => VirtualListRange;
  refresh: () => void;
  splice: (at: number, removed: number, added: number) => void;
  scrollToIndex: (index: number, block: VirtualListBlock) => void;
  release: () => void;
};
