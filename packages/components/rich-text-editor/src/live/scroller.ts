/**
 * The editor, or the nearest box around it, that scrolls up and down now, or null for the page: an editor in a scrolled pane (a CMS's
 * usual layout) has its blocks out of sight in the pane, which the page's scroll never brings in. From the editor itself: one given a height
 * of its own (a form's editor box) scrolls its own blocks.
 */
export const scrollerOf = (from: Element, win: Window): Element | null => {
  for (let node: Element | null = from; node !== null && node !== from.ownerDocument.documentElement; node = node.parentElement) {
    const { overflowY } = win.getComputedStyle(node);
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) return node;
  }
  return null;
};

/** What is seen of `scroller` (or of the page, for null), in viewport pixels: its box cut to what the viewport shows. */
export const shownOf = (scroller: Element | null, win: Window): { top: number; bottom: number } => {
  const seen = win.visualViewport;
  const top = seen?.offsetTop ?? 0;
  const bottom = top + (seen?.height ?? win.innerHeight);
  const box = scroller?.getBoundingClientRect();
  return { top: Math.max(top, box?.top ?? top), bottom: Math.min(bottom, box?.bottom ?? bottom) };
};
