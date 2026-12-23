/** **Where the columns are**, read from the spans of the author's cells. */

/** The column a header cell starts in, counted as the grid counts it: past the cells spanning in from the rows above. */
export const columnOf = (header: HTMLTableCellElement): number => {
  /** For each column, how many more rows its last cell covers. */
  const covered: number[] = [];
  for (const row of (header.parentElement as Element).parentElement!.children) {
    let at = 0;
    for (const cell of row.children as unknown as Iterable<HTMLTableCellElement>) {
      while (covered[at] > 0) at++;
      if (cell === header) return at;
      /** 0 spans to the end of the section. */
      for (let left = cell.colSpan; left > 0; left--) covered[at++] = cell.rowSpan || Infinity;
    }
    for (let i = 0; i < covered.length; i++) covered[i]--;
  }
  return -1;
};

/** Whether a body cell spans rows: a row is then not whole on its own, so it is neither moved nor stacked. */
export const spansRows = (table: Element): boolean => table.querySelector(':scope>tbody>tr>[rowspan]:not([rowspan="1"])') !== null;
