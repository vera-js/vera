/** **Scrolling while a row is held near an edge.** The scrollers are found once per drag; each frame reads, and the caller writes. */

export type Axis = 'x' | 'y';

/** How near an edge scrolls, in pixels, or a quarter of a small scroller. */
const EDGE = 48;
/** The fastest, in pixels per millisecond. */
const SPEED = 0.9;

/**
 * What scrolls around `from`, the nearest first, through shadow roots and slots; the page last, unless something fixed
 * (a modal) is between. A `<body>` that scrolls apart from the page is passed over: its own style may belong to the window.
 */
export const scrollersOf = (from: Element, axis: Axis): Element[] => {
  const doc = from.ownerDocument;
  const view = doc.defaultView as Window;
  const page = doc.scrollingElement;
  const out: Element[] = [];
  let at: Element | null = from;
  while (at !== null && at !== page && at !== doc.documentElement) {
    const style = view.getComputedStyle(at);
    const over = axis === 'y' ? at.scrollHeight > at.clientHeight : at.scrollWidth > at.clientWidth;
    if (at !== doc.body && over && /auto|scroll/.test(axis === 'y' ? style.overflowY : style.overflowX)) out.push(at);
    if (style.position === 'fixed') return out;
    at = at.assignedSlot ?? at.parentElement ?? (at.getRootNode() as ShadowRoot).host ?? null;
  }
  if (page) out.push(page);
  return out;
};

/**
 * What to scroll this frame along one axis, and how far: the nearest scroller with the pointer at its edge, room left to
 * scroll, and more that way of what reaches from `first` to `last` (the list, or across, all of them).
 */
export const scrollStep = (scrollers: readonly Element[], axis: Axis, pointer: number, first: number, last: number, elapsed: number): { scroller: Element; by: number } | null => {
  for (const scroller of scrollers) {
    const doc = scroller.ownerDocument;
    const size = axis === 'y' ? doc.documentElement.clientHeight : doc.documentElement.clientWidth;
    const box = scroller === doc.scrollingElement ? null : scroller.getBoundingClientRect();
    const start = box === null ? 0 : Math.max(0, axis === 'y' ? box.top : box.left);
    const end = box === null ? size : Math.min(size, axis === 'y' ? box.bottom : box.right);
    const edge = Math.min(EDGE, (end - start) / 4);
    const depth = pointer < start + edge ? pointer - start - edge : pointer > end - edge ? pointer - end + edge : 0;
    if (depth === 0 || (depth > 0 ? last <= end : first >= start)) continue;
    /** A whole pixel at least, or a fast screen's short frames would round to none and the scrolling would stop. */
    const wanted = Math.sign(depth) * Math.max(1, Math.min(1, Math.abs(depth) / edge) * SPEED * elapsed);
    const room = axis === 'y' ? scroller.scrollHeight - scroller.clientHeight : scroller.scrollWidth - scroller.clientWidth;
    const now = axis === 'y' ? scroller.scrollTop : scroller.scrollLeft;
    /** Right to left, a scroller starts at 0 and goes below it. */
    const back = axis === 'x' && doc.defaultView?.getComputedStyle(scroller).direction === 'rtl';
    const by = Math.max((back ? -room : 0) - now, Math.min((back ? 0 : room) - now, wanted));
    if (Math.abs(by) >= 1) return { scroller, by };
  }
  return null;
};
