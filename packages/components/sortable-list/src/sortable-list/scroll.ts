/** **Scrolling while a row is held near an edge.** The scrollers are found once per drag; each frame reads, and the caller writes. */

/** How near an edge scrolls, in pixels, or a quarter of a small scroller. */
const EDGE = 48;
/** The fastest, in pixels per millisecond. */
const SPEED = 0.9;

/**
 * What scrolls around `from`, the nearest first, through shadow roots and slots; the page last, unless something fixed
 * (a modal) is between. A `<body>` that scrolls apart from the page is passed over: its own style may belong to the window.
 */
export const scrollersOf = (from: Element): Element[] => {
  const doc = from.ownerDocument;
  const view = doc.defaultView as Window;
  const page = doc.scrollingElement;
  const out: Element[] = [];
  let at: Element | null = from;
  while (at !== null && at !== page && at !== doc.documentElement) {
    const style = view.getComputedStyle(at);
    if (at !== doc.body && at.scrollHeight > at.clientHeight && /auto|scroll/.test(style.overflowY)) out.push(at);
    if (style.position === 'fixed') return out;
    at = at.assignedSlot ?? at.parentElement ?? (at.getRootNode() as ShadowRoot).host ?? null;
  }
  if (page) out.push(page);
  return out;
};

/**
 * What to scroll this frame, and how far: the nearest scroller with the pointer at its edge, room left to scroll, and
 * more of the list that way.
 */
export const scrollStep = (scrollers: readonly Element[], y: number, list: DOMRect, elapsed: number): { scroller: Element; by: number } | null => {
  for (const scroller of scrollers) {
    const doc = scroller.ownerDocument;
    const height = doc.documentElement.clientHeight;
    const box = scroller === doc.scrollingElement ? null : scroller.getBoundingClientRect();
    const top = box === null ? 0 : Math.max(0, box.top);
    const bottom = box === null ? height : Math.min(height, box.bottom);
    const edge = Math.min(EDGE, (bottom - top) / 4);
    const depth = y < top + edge ? y - top - edge : y > bottom - edge ? y - bottom + edge : 0;
    if (depth === 0 || (depth > 0 ? list.bottom <= bottom : list.top >= top)) continue;
    /** A whole pixel at least, or a fast screen's short frames would round to none and the scrolling would stop. */
    const wanted = Math.sign(depth) * Math.max(1, Math.min(1, Math.abs(depth) / edge) * SPEED * elapsed);
    const by = Math.max(-scroller.scrollTop, Math.min(scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop, wanted));
    if (Math.abs(by) >= 1) return { scroller, by };
  }
  return null;
};
