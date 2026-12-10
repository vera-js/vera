/**
 * **A long select draws only the rows in view.** Loaded the first time a select's options pass the threshold, so a short
 * select never fetches it. `@vera-hooks/virtual-range` does the arithmetic; this file reads the list's scroll and the
 * drawn rows' sizes, and says which rows to draw.
 *
 * A row's size is its top to the next drawn row's top, so a margin, and a group heading drawn between two rows, count to
 * the row above it. The active row is always drawn, since `aria-activedescendant` must name a node: when it is outside
 * the rows in view it is drawn on its own, between two gaps, where its offset says.
 */
import { createVirtualRange } from '@vera-hooks/virtual-range';
import type { VirtualRange } from '@vera-hooks/virtual-range';

/** Rows `start` to `end` (not included), drawn after `gap` pixels of empty list. */
export type Run = { gap: number; start: number; end: number };
/** What to draw: one or two runs, then `tail` pixels of empty list. */
export type Span = { runs: Run[]; tail: number };

export type SelectWindow = {
  /** The rows to draw for `count` rows; `keep` (the active row, or -1) is among them. */
  span: (count: number, keep: number) => Span;
  /** After a draw: measures the rows drawn and keeps the first row in view where it was. */
  settle: (list: HTMLElement) => void;
  /** The list scrolled: draws again on the next frame if other rows are now in view. */
  scrolled: (list: HTMLElement) => void;
  /** Moves the view to `index`'s row, as an open does with the chosen row before the menu paints. */
  show: (index: number) => void;
};

/** A row's size before any is measured, and the list's height before it is laid out (a closed menu has none). */
const ROW = 32;
const VIEW = 320;

export const createWindow = (redraw: () => void): SelectWindow => {
  let rows: VirtualRange = createVirtualRange({ count: 0, estimate: ROW });
  let top = 0;
  let height = 0;
  let frame = 0;
  /** The span last drawn, to tell whether a scroll changed it. */
  let drawn = { start: 0, end: 0 };
  /** The mean measured size, the estimate a new count starts from (a filter changes which row is at each index). */
  let mean = ROW;
  /** An open asked for a row: the next settle scrolls the list there instead of reading where it is. */
  let showing = false;

  const range = (count: number) => {
    if (rows.count !== count) rows = createVirtualRange({ count, estimate: mean });
    const seen = height > 0 ? height : VIEW;
    /** About one view more on each side: a fling over short rows does not show blank. */
    return rows.range({ top: Math.max(0, top - seen), height: seen * 3 });
  };

  /** Draws again where the rows now in view are not the rows drawn. */
  const follow = (): void => {
    const next = rows.range({ top: Math.max(0, top - height), height: height * 3 });
    if (next.start !== drawn.start || next.end !== drawn.end) redraw();
  };

  /**
   * Rows change size without a draw (a font preview grows as its face loads): each drawn row is watched, once, and a
   * change settles the list in the frame it is seen, before it paints. Rows no longer drawn are let go.
   */
  let sizes: ResizeObserver | null = null;
  const watched = new Set<Element>();

  const settle = (list: HTMLElement): void => {
    height = list.clientHeight;
    if (showing) {
      showing = false;
      list.scrollTop = top;
    }
    top = list.scrollTop;
    const seen = rows.indexAt(top);
    const before = rows.offsetOf(seen);
    const drawnRows = list.querySelectorAll<HTMLElement>('[part="option"][data-index]:not([data-create])');
    let sum = 0;
    let measured = 0;
    for (let i = 0; i < drawnRows.length; i++) {
      const row = drawnRows[i];
      const index = Number(row.dataset['index']);
      const next = drawnRows[i + 1];
      const rect = row.getBoundingClientRect();
      /** Top to the next row's top where the next row is the next index; the row's own height otherwise. */
      const size = next !== undefined && Number(next.dataset['index']) === index + 1 ? next.getBoundingClientRect().top - rect.top : rect.height;
      if (size > 0) {
        rows.measure(index, size);
        sum += size;
        measured++;
      }
    }
    if (measured > 0) mean = sum / measured;
    /** Rows above the view grew or shrank: the view moves with them, so what was in view stays. */
    const moved = rows.offsetOf(seen) - before;
    if (moved !== 0) {
      list.scrollTop = top + moved;
      top = list.scrollTop;
    }
    const Observer = list.ownerDocument.defaultView?.ResizeObserver;
    if (Observer !== undefined) {
      sizes ??= new Observer(() => settle(list));
      for (const row of watched)
        if (!row.isConnected) {
          sizes.unobserve(row);
          watched.delete(row);
        }
      for (let i = 0; i < drawnRows.length; i++)
        if (!watched.has(drawnRows[i])) {
          watched.add(drawnRows[i]);
          sizes.observe(drawnRows[i]);
        }
    }
    if (height > 0) follow();
  };

  return {
    span: (count, keep) => {
      const { start, end } = range(count);
      drawn = { start, end };
      const total = rows.total();
      if (keep < 0 || keep >= count || (keep >= start && keep < end))
        return { runs: [{ gap: rows.offsetOf(start), start, end }], tail: total - rows.offsetOf(end) };
      const [first, second] = keep < start ? [keep, start] : [start, keep];
      const firstEnd = first === keep ? keep + 1 : end;
      const secondEnd = second === keep ? keep + 1 : end;
      return {
        runs: [
          { gap: rows.offsetOf(first), start: first, end: firstEnd },
          { gap: rows.offsetOf(second) - rows.offsetOf(firstEnd), start: second, end: secondEnd },
        ],
        tail: total - rows.offsetOf(secondEnd),
      };
    },
    settle,
    scrolled: (list) => {
      if (frame !== 0) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        top = list.scrollTop;
        height = list.clientHeight;
        follow();
      });
    },
    show: (index) => {
      top = index > 0 ? rows.offsetOf(index) : 0;
      showing = true;
    },
  };
};
