/**
 * **What of a row goes behind the More button**, from where each thing stands when everything is shown on one line. It reads
 * no DOM and is told nothing of what was hidden before, so the same row in the same room always folds the same way.
 */

/** A child of the toolbar on that line: its two sides, and whether it is a separator. */
export type Place = { left: number; right: number; separator: boolean };

/**
 * @param row Everything on the line, the More button's child too, in document order
 * @param room The width there is
 * @param more Where the More button's child is in `row`; -1 when it is not on the line
 * @param kept Where the child holding the focus is, which stays; -1 for none
 * @returns The indexes to hide; none when the controls fit without the button
 */
export const foldRow = (row: readonly Place[], room: number, more: number, kept: number): Set<number> => {
  const out = new Set<number>();
  const last = row.length - 1;
  /** Right to left (or a row the page reversed), read from the line itself. */
  const back = last > 0 && row[last].left < row[0].left;
  /** What each adds to the line: itself and all that is between it and the one before (a gap, margins, white space). */
  const takes = row.map(({ left, right }, i) => (i === 0 ? right - left : back ? row[i - 1].left - left : right - row[i - 1].right));
  let sum = 0;
  /** Up to the last control: a separator after it separates nothing, so it folds no row. */
  let whole = 0;
  row.forEach(({ separator }, i) => {
    if (i === more) return;
    sum += takes[i];
    if (!separator) whole = sum;
  });
  if (more === -1 || whole <= room) return out;

  let left = room - takes[more] - (kept === -1 ? 0 : takes[kept]);
  let full = false;
  row.forEach((_, i) => {
    if (i === more || i === kept) return;
    left -= takes[i];
    /** From the first that does not fit, all go, and so does what is written after the button: it ends the row. */
    if (left < 0 || i > more) full = true;
    if (full) out.add(i);
  });

  /** A separator stays only between two controls that are shown. */
  let waiting = -1;
  let begun = false;
  row.forEach(({ separator }, i) => {
    if (i === more || out.has(i)) return;
    if (!separator) {
      begun = true;
      waiting = -1;
    } else if (begun && waiting === -1) waiting = i;
    else out.add(i);
  });
  if (waiting !== -1) out.add(waiting);
  /** The button is for controls: with none behind it, nothing is folded. */
  if ([...out].every((i) => row[i].separator)) out.clear();
  return out;
};
