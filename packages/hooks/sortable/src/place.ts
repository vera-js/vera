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

/** A list as it was when the move began, and where it is now. */
export type Zone = {
  list: Element;
  rows: Row[];
  /** It takes no item of another list's. */
  closed: boolean;
  /** Its corner when the rows were read, its own scrolling taken off. */
  left: number;
  top: number;
  /** Of its content, then. */
  height: number;
  /** Its box now, and how far its rows have scrolled since. */
  box: DOMRect;
  dx: number;
  dy: number;
  /** What scrolls it up and down, and sideways: itself, and what is around it. */
  scrollers: Element[];
  across: Element[];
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

/** The space between two rows: the list's own, else that of the list the item comes from. */
const gapOf = (rows: readonly Row[], home: readonly Row[]): number => {
  const two = rows.length > 1 ? rows : home;
  return two.length > 1 ? two[1].top - two[0].bottom : 0;
};

/** The room an item makes in a list that is not its own. */
export const roomFor = (zone: Zone, home: Zone, from: number): number => home.rows[from].bottom - home.rows[from].top + gapOf(zone.rows, home.rows);

/** The place in another list for an item whose middle is at `y` in the window: after each row whose middle is above it. */
export const placeIn = (zone: Zone, y: number): number => zone.rows.filter((row) => middle(row) + zone.dy < y).length;

/** How far an item is from its own place when it stands in place `to` of another list. */
export const offsetIn = (zone: Zone, home: Zone, from: number, to: number): { x: number; y: number } => {
  const { rows } = zone;
  const top = to < rows.length ? rows[to].top : rows.length > 0 ? rows[rows.length - 1].bottom + gapOf(rows, home.rows) : zone.top;
  return { x: zone.left + zone.dx - home.left - home.dx, y: top + zone.dy - home.rows[from].top - home.dy };
};

/** The list under the pointer: the nearest across, and of two as near (one above the other) the nearest down. */
export const zoneAt = (zones: readonly Zone[], x: number, y: number): number => {
  const far = (from: number, to: number, at: number): number => Math.max(from - at, 0, at - to);
  let best = 0;
  let least = [Infinity, Infinity];
  zones.forEach(({ box }, i) => {
    const now = [far(box.left, box.right, x), far(box.top, box.bottom, y)];
    if (now[0] < least[0] || (now[0] === least[0] && now[1] < least[1])) {
      best = i;
      least = now;
    }
  });
  return best;
};
