/**
 * **A long select draws only the rows in view.** Loaded the first time a select's options pass the threshold, so a short
 * select never fetches it, and everything only a long list needs is here: its rows, its gaps and its measuring.
 * `@vera-hooks/virtual-range` does the arithmetic; this file reads the list's scroll and the drawn rows' sizes, says which
 * rows to draw, and draws them.
 *
 * A row's size is its top to the next drawn row's top, so a margin, and a group heading drawn between two rows, count to
 * the row above it. The active row is always drawn, since `aria-activedescendant` must name a node: when it is outside
 * the rows in view it is drawn on its own, between two gaps, where its offset says.
 */
import { html } from '@verajs/core';
import { keyed } from '@verajs/renderer/keyed';
import type { SelectOption } from '@vera-hooks/listbox';
import { createVirtualRange } from '@vera-hooks/virtual-range';
import type { VirtualRange } from '@vera-hooks/virtual-range';

/** Consecutive options that share a group, with each one's index in the filtered rows. */
export type Segment = { group: string | null; rows: { option: SelectOption; index: number }[] };
/** Rows `start` to `end` (not included), drawn after `gap` pixels of empty list. */
export type Run = { gap: number; start: number; end: number };
/** What to draw: one or two runs, then `tail` pixels of empty list. */
export type Span = { runs: Run[]; tail: number };

export type SelectWindow = {
  /** The rows to draw for `count` rows; `keep` (the active row, or -1) is among them. */
  span: (count: number, keep: number) => Span;
  /** The span's rows in their segments, between gaps. `uid` prefixes the ids, as a short list's rows do. */
  draw: (segments: Segment[], span: Span, active: number, uid: string, chosen: (option: SelectOption) => boolean) => unknown[];
  /** After a draw: measures the rows drawn and keeps the first row in view where it was. */
  settle: (list: HTMLElement) => void;
  /** Moves the view to `index`'s row, as an open does with the chosen row before the menu paints. */
  show: (index: number) => void;
};

/** A row's size before any is measured, and the list's height before it is laid out (a closed menu has none). */
const ROW = 32;
const VIEW = 320;

/**
 * A long list's row: the short one's, with its place in its set ("37 of 1,500"), which a reader cannot count from a
 * window. Its own template, so a short list's rows carry no extra parts.
 */
const longRow = (option: SelectOption, index: number, active: number, size: number, place: number, uid: string, chosen: boolean) =>
  keyed(option.value, html`
  <div
    id=${`${uid}-opt-${index}`}
    part="option"
    role="option"
    data-index=${index}
    ?data-active=${index === active}
    aria-selected=${String(chosen)}
    aria-disabled=${String(option.disabled === true)}
    aria-setsize=${size}
    aria-posinset=${place}
  >
    ${option.iconBefore != null ? html`<span part="option-icon" aria-hidden="true">${option.iconBefore}</span>` : null}
    <span part="option-label">
      ${option.label}${option.description ? html`<span part="option-description">${option.description}</span>` : null}
    </span>
    ${option.iconAfter != null ? html`<span part="option-icon" aria-hidden="true">${option.iconAfter}</span>` : null}
  </div>
`);

/** Empty list where rows are not drawn, as tall as they would be. */
const gap = (height: number) => (height > 0 ? html`<div part="gap" aria-hidden="true" style=${`height:${height}px`}></div>` : null);

/**
 * The rows a window draws, in their segments. Each row's set is its whole segment (a grouped listbox counts per group), so
 * the place is the row's in the segment. A heading's height is in the size of the row above it (top to next top), so a
 * heading is drawn only where that row is: inside a run, or at the very top. A group a run starts in keeps its name
 * (`aria-label` is what a reader hears entering it); its heading, aria-hidden, would sit a view above what is seen.
 */
const draw: SelectWindow['draw'] = (segments, span, active, uid, chosen) => {
  const out: unknown[] = [];
  let s = 0;
  for (const run of span.runs) {
    out.push(gap(run.gap));
    while (s < segments.length && segments[s].rows[segments[s].rows.length - 1].index < run.start) s++;
    for (let t = s; t < segments.length && segments[t].rows[0].index < run.end; t++) {
      const segment = segments[t];
      const first = segment.rows[0].index;
      const drawn = segment.rows
        .slice(Math.max(0, run.start - first), Math.max(0, run.end - first))
        .map((row) => longRow(row.option, row.index, active, segment.rows.length, row.index - first + 1, uid, chosen(row.option)));
      out.push(
        segment.group === null
          ? drawn
          : html`
              <div part="group" role="group" aria-label=${segment.group}>
                ${run.start > 0 && run.start >= first ? null : html`<span part="group-label" aria-hidden="true">${segment.group}</span>`}
                ${drawn}
              </div>
            `
      );
    }
  }
  out.push(gap(span.tail));
  return out;
};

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
  /**
   * The list was scrolled to its end: it stays there as rows near the end measure taller or shorter than estimated, as a
   * reader who dragged to the bottom expects the last row in view, not 8 px below it (Chromium, Firefox and WebKit, Windows).
   */
  let ended = false;
  /**
   * Where the window last moved the view, unrounded. WebKit keeps a whole-pixel scrollTop, so a move read back and moved
   * again is rounded twice (1.18 px off, measured on WebKit on Windows); while the list is within a pixel of it, it is
   * the place, and a correction is rounded once.
   */
  let wrote = -1;
  /** The list this window listens to: the one the last settle was given. */
  let bound: HTMLElement | null = null;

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

  const scrolled = (): void => {
    if (frame !== 0 || bound === null) return;
    const list = bound;
    frame = requestAnimationFrame(() => {
      frame = 0;
      top = list.scrollTop;
      height = list.clientHeight;
      ended = top + height >= list.scrollHeight - 1;
      follow();
    });
  };

  /**
   * Rows change size without a draw (a font preview grows as its face loads): each drawn row is watched, once, and a
   * change settles the list in the frame it is seen, before it paints. A row's first report, which every newly watched
   * row gets, is the size the settle just measured, so it settles nothing. That is also why the settle at the open is
   * safe before the menu has layout: its rows measure 0 and are skipped, and their first real size differs from the 0
   * recorded, so they settle then. Rows no longer drawn are let go.
   *
   * From a report, the settle only measures and moves the view; watching new rows and drawing others wait a frame. A row
   * watched, or drawn, while the observer delivers is a report it cannot deliver in that frame, which every engine says
   * as an error ("ResizeObserver loop completed with undelivered notifications"), measured on Chromium, Firefox and
   * WebKit on Windows.
   */
  let sizes: ResizeObserver | null = null;
  const watched = new Set<Element>();
  const known = new WeakMap<Element, number>();
  const resized = (entries: ResizeObserverEntry[]): void => {
    let changed = false;
    for (const entry of entries) {
      /** The border box, as the settle's rect reads it for an untransformed row, delivered with the entry. */
      const size = entry.borderBoxSize?.[0]?.blockSize ?? entry.target.getBoundingClientRect().height;
      if (known.get(entry.target) !== size) changed = true;
    }
    if (changed && bound !== null) settle(bound, true);
  };
  /** The frame after a report, when its settle watches and draws. */
  let later = 0;

  const bind = (list: HTMLElement): void => {
    bound?.removeEventListener('scroll', scrolled);
    bound = list;
    list.addEventListener('scroll', scrolled, { passive: true });
    /** The window keeps the view still as rows above it change size; the engine's own anchoring would move it twice. */
    list.style.overflowAnchor = 'none';
    sizes?.disconnect();
    sizes = null;
    watched.clear();
  };

  const settle = (list: HTMLElement, reported = false): void => {
    if (list !== bound) bind(list);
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
      known.set(row, rect.height);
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
    if (ended) list.scrollTop = list.scrollHeight;
    else if (moved !== 0) {
      const at = Math.abs(list.scrollTop - wrote) < 1 ? wrote : top;
      wrote = at + moved;
      list.scrollTop = wrote;
    }
    top = list.scrollTop;
    if (reported) {
      if (later === 0)
        later = requestAnimationFrame(() => {
          later = 0;
          settle(list);
        });
      return;
    }
    const Observer = list.ownerDocument.defaultView?.ResizeObserver;
    if (Observer !== undefined) {
      sizes ??= new Observer(resized);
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
    draw,
    settle,
    show: (index) => {
      top = index > 0 ? rows.offsetOf(index) : 0;
      showing = true;
    },
  };
};
