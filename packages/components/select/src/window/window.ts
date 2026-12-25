/**
 * **A long select draws only the rows in view.** Loaded the first time a select's options pass the threshold, so a short
 * select never fetches it, and everything only a long list needs is here: its rows, its gaps and its measuring.
 * `@verajs/hooks/virtual-range` does the arithmetic; this file reads the list's scroll and the drawn rows' sizes, says which
 * rows to draw, and draws them.
 *
 * A row's size is its top to the next drawn row's top, so a margin, and a group heading drawn between two rows, count to
 * the row above it. The active row is always drawn, since `aria-activedescendant` must name a node: when it is outside
 * the rows in view it is drawn on its own, between two gaps, where its offset says.
 */
import { html } from '@verajs/core';
import { keyed } from '@verajs/renderer/keyed';
import type { SelectOption } from '@verajs/hooks/selectable';
import { createVirtualRange } from '@verajs/hooks/virtual-range';
import type { VirtualRange } from '@verajs/hooks/virtual-range';

/** Consecutive options that share a group, with each one's index in the filtered rows. */
export type Segment = { group: string | null; rows: { option: SelectOption; index: number }[] };
/** Rows `start` to `end` (not included), drawn after `gap` pixels of empty list. */
export type Run = { gap: number; start: number; end: number };
/** What to draw: one or two runs, then `tail` pixels of empty list. */
export type Span = { runs: Run[]; tail: number };

/** Which rows of a long list are drawn, by what is seen of it. */
export type SelectWindow = {
  /** The rows to draw for `count` rows; `keep` (the active row, or -1) is among them. */
  span: (count: number, keep: number) => Span;
  /** The span's rows in their segments, between gaps. `uid` prefixes the ids, as a short list's rows do. */
  draw: (segments: Segment[], span: Span, active: number, uid: string, chosen: (option: SelectOption) => boolean) => unknown[];
  /** After a draw: measures the rows drawn and keeps the first row in view where it was. */
  settle: (list: HTMLElement) => void;
  /**
   * The draw's span, with the select's bookkeeping kept here so the eager bundle carries one call: at an open, the view
   * moves to `active` (the chosen row) before the menu paints; while open, the rows are measured once drawn. `active`
   * past the rows (the create row) keeps none. `options` are the rows, in order (a search's matches); `root` is where the
   * list is.
   */
  view: (options: readonly SelectOption[], active: number, open: boolean, root: ParentNode) => Span;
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

/**
 * Measures the rows drawn into `rows`, each from its top to the next row's top where that row is the next index (so a
 * heading counts in the row above it), its own height otherwise, and records each row's height for the observer. Answers
 * the mean of the sizes measured, or -1 when none had a size (a menu not yet laid out).
 */
const measureRows = (rows: VirtualRange, drawnRows: NodeListOf<HTMLElement>, known: WeakMap<Element, number>): number => {
  let sum = 0;
  let measured = 0;
  for (let i = 0; i < drawnRows.length; i++) {
    const row = drawnRows[i];
    const index = Number(row.dataset['index']);
    const next = drawnRows[i + 1];
    const rect = row.getBoundingClientRect();
    known.set(row, rect.height);
    const size = next !== undefined && Number(next.dataset['index']) === index + 1 ? next.getBoundingClientRect().top - rect.top : rect.height;
    if (size > 0) {
      rows.measure(index, size);
      sum += size;
      measured++;
    }
  }
  return measured > 0 ? sum / measured : -1;
};

export const createWindow = (redraw: () => void, mark: { $at: number }): SelectWindow => {
  let rows: VirtualRange = createVirtualRange({ count: 0, estimate: ROW });
  let top = 0;
  let height = 0;
  let frame = 0;
  /** The span last drawn, to tell whether a scroll changed it. */
  let drawn = { start: 0, end: 0 };
  /** The mean measured size, the estimate a new count starts from (a filter changes which row is at each index). */
  let mean = ROW;
  /**
   * **Rows not yet measured are priced at what the first rows measured.** The range starts at the built-in 32 px; rows of
   * another size left every row not drawn priced wrong, so a scroll far down drew a span that came up short once its rows
   * measured, and drew again, and again, as each new row measured: three draws for one scroll on Linux's 27.69 px rows
   * (Chromium, Firefox and WebKit, rows padded 4.355 px), against one or two on Windows, where those rows measure about
   * the estimate. So the first rows a range measures set the price of the rest, once: later means differ row to row (a
   * description, a heading), and pricing again at each would throw away the sizes measured. Within half a pixel of the
   * estimate, nothing changes.
   */
  let priced = false;
  /**
   * Priced again since the rows on the page were drawn: their gaps are the old prices until the next draw, so an offset read
   * from the range does not match the page. The open's row waits for that draw: placed over the old layout, a chosen row far
   * down landed 1,200 px from the view (Linux, Chromium, Firefox and WebKit) and 18,600 px on rows padded taller (macOS
   * Firefox). The draw waits for a settle outside the observer, which may not draw.
   */
  let stale = false;
  /** An open asked for a row: the next settle scrolls the list there instead of reading where it is. */
  let showing = false;
  /**
   * The row an open shows, until the settle after it has measured the rows drawn: the open scrolls to the row's estimated
   * offset, and the rows drawn above it (about a view) then measure their real size, which moves it by however much they
   * differ from the estimate. Rows of the built-in size would move it by nothing, but few measure it (33 px on Windows,
   * 30.5 on macOS Chromium, Linux's fonts, a page's own rows), and those left it below or above the view. -1: none.
   */
  let shown = -1;
  /**
   * **A scroll made after an open wins over the open's place.** The place is written in the settle after the open, which
   * the window first runs a frame or more after it (the element draws its first rows, and reveals its active row, until
   * then), and a reader (or a page) that scrolled in between had its scroll written over: a list scrolled to its end in the
   * open's first frame went back to its top, and its last row was never drawn (Chromium and Firefox, macOS: every windowed
   * build). The element, which sees the open in time, reads where the list is after its own reveal (`mark.$at`; `$`-named
   * to cross the two bundles' manglers); the open's place is written only while the list still reads that, and else the
   * place is the reader's. Each place the window writes is read back (`placed`; engines round and clamp what they are
   * given, so a read is compared with a read, never with what was written), and the chosen row's measured place is written
   * only while the list still reads it. -1: nothing written yet.
   */
  let placed = -1;
  /** Whether the last draw was open: an open shows the active row. */
  let wasOpen = false;
  /**
   * The list was scrolled to its end: it stays there as rows near the end measure taller or shorter than estimated, as a
   * reader who dragged to the bottom expects the last row in view, not 8 px below it (Chromium, Firefox and WebKit, Windows).
   */
  let ended = false;
  /**
   * **The row the view keeps still**: the one the list's top edge cuts when the reader last scrolled, as scroll anchoring
   * keeps it, and how far below the edge it was then. After rows change size the view moves by however far that row
   * really moved, read from the layout and always back to where the reader left it, so nothing adds up step after step.
   * The sizes the range keeps are estimates of the layout, not the layout: WebKit's 1/64-pixel layout units made a
   * correction computed from them miss by 1.29 px over five steps (WebKit, Windows).
   */
  let anchor: HTMLElement | null = null;
  let anchorAt = 0;
  /** The held row's index when it was held: drawn again by value, a row the rows changed under keeps its node. */
  let anchorIndex = '';
  /**
   * The rows the last view drew, and the value at the held row's index when it was held: by value, as rows are drawn, since
   * a page that loads more builds its options anew (another object, the same option).
   */
  let options: readonly SelectOption[] = [];
  let anchorValue: unknown;
  /** The scrollTop the window last left: a scroll to anywhere else is the reader's. */
  let left = -1;
  /**
   * **A scroll is read against the prices it was made in.** A re-price changes every row's offset, and the list takes the
   * new total only when the draw after it lands, a frame later. A reader who scrolls in that frame scrolls the old list: a
   * drag to its end clamped at the old end (47,928 px of a list about to be 60,006), and read in the new prices that place
   * is row 1198 of 1,500, not the end; a drag to the middle (row 750 at 32 px) read in 40 px rows is row 600 (Chromium,
   * macOS, a list of fonts whose rows measure 40 px). The old prices and the old height are kept until the list has the
   * new total, and a reader's place is read through them: the row their top edge cut, placed where the new prices put it,
   * or the end. null: no re-price waits for its draw.
   */
  let prior: VirtualRange | null = null;
  let priorHeight = 0;

  /** The first drawn row the top edge cuts, and where it is. A settle gives the rows it has already found. */
  const hold = (list: HTMLElement, drawnRows: NodeListOf<HTMLElement> = list.querySelectorAll<HTMLElement>('[part="option"]:not([data-create])')): void => {
    const edge = list.getBoundingClientRect().top;
    anchor = null;
    for (let i = 0; i < drawnRows.length; i++) {
      const rect = drawnRows[i].getBoundingClientRect();
      if (rect.bottom > edge) {
        anchor = drawnRows[i];
        anchorAt = rect.top - edge;
        anchorIndex = anchor.dataset['index'] ?? '';
        anchorValue = options[Number(anchorIndex)]?.value;
        return;
      }
    }
  };

  /**
   * Moves the view by `by`. A fractional scrollTop is kept by Firefox, rounded to the nearest pixel by Chromium and
   * truncated by WebKit, each read back as where the list then sits (Windows, device pixel ratio 1): a truncation of half
   * a pixel or more takes the next one, so every engine lands within half a pixel.
   */
  const move = (list: HTMLElement, by: number): void => {
    const want = list.scrollTop + by;
    list.scrollTop = want;
    if (want - list.scrollTop >= 0.5) list.scrollTop += 1;
    placed = list.scrollTop;
  };
  /** The list this window listens to: the one the last settle was given. */
  let bound: HTMLElement | null = null;

  const range = (count: number) => {
    /**
     * **Rows added at the end keep the sizes measured above them.** A list that loads more as it is read grows under the
     * reader; starting the range again, at the measured mean, moved every row not yet measured by the difference between
     * the mean and the estimate it was placed at, so the view landed elsewhere and the row being read was no longer drawn.
     * Rows seldom measure the built-in estimate, so that difference is seldom 0: Windows draws them at 33 px (plain and
     * grouped; a list of fonts at 40, Chromium, Firefox and WebKit), macOS Chromium at 30.5, and Linux's fonts and a page's
     * own rows at their own sizes (CI, Chromium, Firefox and WebKit). Fewer rows is another list (a search, options replaced), whose
     * rows are other options at each index: that one starts again. A list that grows back (a search cleared) keeps the few
     * sizes it had, which its rows re-measure as they are drawn.
     */
    if (rows.count < count) rows.splice(rows.count, 0, count - rows.count);
    else if (rows.count !== count) {
      rows = createVirtualRange({ count, estimate: mean });
      priced = true;
    }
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
      if (Math.abs(top - left) >= 1) {
        left = top;
        hold(list);
      }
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
      /**
       * A change is a size apart by more than rounding: Firefox gives the observer's border box and the settle's rect
       * different fractions of a pixel for one row, so rows of a fractional height read as changed when first watched, and
       * every scroll settled twice more (Windows, rows padded to fractional heights, as Linux's fonts draw them).
       */
      if (Math.abs((known.get(entry.target) ?? -1) - size) > 0.1) changed = true;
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
      if (list.scrollTop === mark.$at) {
        list.scrollTop = top;
        placed = list.scrollTop;
        /** The open places its own row: a list left at its end before a close is not at its end now. */
        ended = false;
      } else {
        /** The reader's place: read now, before a re-price moves the end, whether it is the list's end, which it stays at. */
        shown = -1;
        ended = list.scrollTop + list.clientHeight >= list.scrollHeight - 1;
      }
    }
    const drawnRows = list.querySelectorAll<HTMLElement>('[part="option"][data-index]:not([data-create])');
    const found = measureRows(rows, drawnRows, known);
    const measured = found > 0;
    if (measured) {
      mean = found;
      if (!priced) {
        priced = true;
        if (Math.abs(mean - ROW) >= 0.5) {
          prior = rows;
          priorHeight = list.scrollHeight;
          rows = createVirtualRange({ count: rows.count, estimate: mean });
          measureRows(rows, drawnRows, known);
          stale = true;
        }
      }
    }
    /**
     * Measured: the open's row where it now begins. Ours, so the next lines do not read it as the reader's scroll; and the row
     * held before is let go, so they hold one from this place: held before a draw that replaced it (the draw after a
     * re-price), it read as rows changed under it, as a search does, and the list went back to its top (macOS Firefox).
     */
    if (shown >= 0 && measured && !stale && list.scrollTop !== placed) shown = -1;
    if (shown >= 0 && measured && !stale) {
      list.scrollTop = rows.offsetOf(shown);
      /**
       * Then by where the row is drawn: the offset is the range's model of the rows (a heading counted in the row above it),
       * and in a grouped list on Linux's fonts the chosen row opened 11 px above the view by it (CI, and Chromium, Firefox and
       * WebKit in a Linux VM).
       */
      for (let i = 0; i < drawnRows.length; i++)
        if (Number(drawnRows[i].dataset['index']) === shown) {
          move(list, drawnRows[i].getBoundingClientRect().top - list.getBoundingClientRect().top);
          break;
        }
      left = placed = list.scrollTop;
      shown = -1;
      anchor = null;
    }
    /**
     * The reader scrolled since the window last moved the view (its frame has not come yet): that place is the reader's.
     * Not when the list got shorter under the view and the engine pulled the view up to its new end: a search whose matches
     * overflow the view by a few pixels left it there, at 8, not at its first match (Chromium, Firefox and WebKit; rows of a
     * fractional height, as Linux's fonts draw them, where 11 rows overflow the view; at 32 px they fit, and nothing clamps).
     */
    const clamped = list.scrollTop < left && list.scrollTop >= list.scrollHeight - list.clientHeight - 1;
    const theirs = !clamped && Math.abs(list.scrollTop - left) >= 1;
    /**
     * A move that is not the window's is where the list is now, at its end or not. Read only in the reader's scroll frame,
     * the end outlived a key's move: scrolled to the end, a type-ahead to a row far up (or Home) put the list back at its
     * end, the active row 11,645 px above the view in a list of fonts (Chromium, macOS; the same on Firefox and WebKit).
     */
    if (theirs) ended = list.scrollTop + list.clientHeight >= list.scrollHeight - 1;
    /**
     * The rows changed under the held row (a search, options replaced): another value is at its index now. The list starts
     * again at its top, as a filtered list shows its first match first; holding it would keep the view where that option
     * went, far into the results. A scroll cannot do it, since the reader's frame holds a row in view first; options added
     * at the end leave the option where it is, so a list that loads more as it is read stays put. Read from the options,
     * not from the row's node: a grouped list's draw can make the held row's node again with the same option at the same
     * index, and a node gone read as rows changed and sent a chosen row, just placed at the open, back to the top
     * (Chromium, Firefox and WebKit, Windows). The same row drawn anew is held as the old one was.
     */
    const other = !theirs && anchor !== null && options[Number(anchorIndex)]?.value !== anchorValue;
    if (!other && anchor !== null && !anchor.isConnected) {
      anchor = null;
      for (let i = 0; i < drawnRows.length; i++)
        if (drawnRows[i].dataset['index'] === anchorIndex) {
          anchor = drawnRows[i];
          break;
        }
    }
    if (other) {
      list.scrollTop = 0;
      ended = false;
    }
    /**
     * The list has its new total: a reader's scroll made before it is read through the prices it was made in. The total
     * a re-price leaves moves by at least half a pixel a row over more than 200 rows, so it never equals the old one by
     * chance. Two paths reach here with `prior` from another moment, and need no guard (each has a row): a list started
     * again while it waits (a search) has no reader's scroll to read, so `theirs` is false, and an old index is clamped to
     * the new count by `offsetOf`; a close before the draw is read by the settle the draw's own layout reports, before
     * any later open (the rows resize as they take their new prices; measured on Chromium, macOS): a reader who scrolled
     * had their scroll frame make that place the window's own first, so `theirs` is false there, and the next open
     * places its view itself (its chosen row, or the list's top), which a row checks with a row chosen.
     */
    if (prior !== null && list.scrollHeight !== priorHeight) {
      if (theirs) {
        /**
         * At the end of either list is the end. A list priced shorter (Chromium's plain rows measured 30.5 px against the
         * 32 estimate) has had the reader past its new end pulled back to it by the engine before this reads the place: a
         * reader in the old list's last stretch lands at the end, not on the row they cut, since the clamp lost that place.
         */
        if (list.scrollTop + list.clientHeight >= Math.min(priorHeight, list.scrollHeight) - 1) ended = true;
        else {
          const at = prior.indexAt(list.scrollTop);
          move(list, rows.offsetOf(at) - prior.offsetOf(at));
        }
      }
      prior = null;
    }
    /** Rows above the view grew or shrank, or a draw changed the gap above it: the view moves so what was in view stays. */
    if (ended) list.scrollTop = list.scrollHeight;
    else if (!theirs && !other && anchor !== null && anchor.isConnected) {
      const drift = anchor.getBoundingClientRect().top - list.getBoundingClientRect().top - anchorAt;
      if (Math.abs(drift) > 0.01) move(list, drift);
    }
    if (other || ended) placed = list.scrollTop;
    left = top = list.scrollTop;
    if (theirs || other || anchor === null || !anchor.isConnected || ended) hold(list, drawnRows);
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
    if (stale) redraw();
    else if (height > 0) follow();
  };

  return {
    span: (count, keep) => {
      stale = false;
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
    view(rowsNow, active, open, root) {
      options = rowsNow;
      const count = rowsNow.length;
      const keep = active < count ? active : -1;
      if (open && !wasOpen) {
        top = keep > 0 ? rows.offsetOf(keep) : 0;
        showing = true;
        shown = keep > 0 ? keep : -1;
      }
      wasOpen = open;
      const span = this.span(count, keep);
      /** Measured once drawn, and only open: a closed list has no layout. */
      if (open)
        queueMicrotask(() => {
          const list = root.querySelector<HTMLElement>('[part="list"]');
          if (list !== null) settle(list);
        });
      return span;
    },
  };
};
