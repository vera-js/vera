/** **Where the rows are and where each goes: arithmetic over boxes read once.** Nothing here reads or writes the page. */

/** One shown item, as it was when the move began. */
export type Row = {
  item: HTMLElement;
  /** Its index among all the list's items, hidden ones counted. */
  index: number;
  top: number;
  bottom: number;
  /** How far it stands aside now. */
  aside: number;
  /** Its own inline `translate`, put back at the end. */
  own: string;
};

const middle = (row: Row): number => (row.top + row.bottom) / 2;

/** How far the row at `from` moves to stand in place `to`. */
export const offsetAt = (rows: readonly Row[], from: number, to: number): number =>
  to > from ? rows[to].bottom - rows[from].bottom : rows[to].top - rows[from].top;

/** The place a row moved by `offset` is over: it passes a neighbor when its leading edge passes that one's middle. */
export const placeAt = (rows: readonly Row[], from: number, offset: number): number => {
  let to = from;
  while (to + 1 < rows.length && rows[from].bottom + offset > middle(rows[to + 1])) to++;
  if (to === from) while (to > 0 && rows[from].top + offset < middle(rows[to - 1])) to--;
  return to;
};

/** How far the row at `at` stands aside while `from` is over `to`: one row and its gap, or not at all. */
export const asideOf = (rows: readonly Row[], from: number, to: number, at: number): number => {
  if (at > from && at <= to) return rows[from].top - rows[from + 1].top;
  if (at < from && at >= to) return rows[from].bottom - rows[from - 1].bottom;
  return 0;
};
