/** A slide along the scrolling direction, in px from the start of what scrolls. */
export type Extent = { readonly start: number; readonly size: number };

/** Engines give scroll positions to a device pixel and boxes to a fraction of one. */
export const ROUNDING = 1;

/**
 * Where the list can stop, as scroll positions: each page starts at the first slide the one before did not show whole, and the last
 * is the end. A slide wider than the view is a page. `view` is the visible size, `most` the furthest scroll.
 */
export const pagesOf = (slides: readonly Extent[], view: number, most: number): number[] => {
  const pages: number[] = [];
  let shown = -Infinity;
  for (const { start, size } of slides) {
    if (start + size <= shown + ROUNDING) continue;
    const at = Math.max(0, Math.min(start, most));
    if (pages.length === 0 || at > pages[pages.length - 1] + ROUNDING) pages.push(at);
    shown = at + view;
  }
  return pages;
};

/** The page a scroll position is nearest to; 0 with no pages. */
export const nearest = (pages: readonly number[], at: number): number => {
  let best = 0;
  for (let i = 1; i < pages.length; i++) if (Math.abs(pages[i] - at) < Math.abs(pages[best] - at)) best = i;
  return best;
};
