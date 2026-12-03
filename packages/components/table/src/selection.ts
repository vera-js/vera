/**
 * **The header's checkbox and the rows' own.** `row-check` is the author's checkbox (or radio) in a body row, `all-check` the one
 * in the `<thead>` or `<tfoot>`. The boxes themselves are the only state.
 */

/** The table's own boxes matching `selector`; one in a table inside a cell is that table's. */
const own = (table: Element, selector: string): HTMLInputElement[] =>
  [...table.querySelectorAll<HTMLInputElement>(selector)].filter((box) => box.closest('table') === table);

/** The boxes "all" speaks for: never one in a row that is hidden (filtered out) or one that is disabled. */
export const reachable = (table: Element): HTMLInputElement[] =>
  own(table, ':scope>tbody:not([hidden])>tr:not([hidden]) [data-vera-part="row-check"]:enabled');

/** Every checked row box, those in hidden rows included: what a form around the table sends. */
export const selected = (table: Element): HTMLInputElement[] => own(table, ':scope>tbody>tr [data-vera-part="row-check"]:checked');

/** Puts the header's checkbox in step with the rows' boxes: after a script added, removed, hid or checked some. */
export const syncSelection = (table: Element): void => {
  const heads = own(table, ':scope>:is(thead,tfoot)>tr [data-vera-part="all-check"]');
  if (heads.length === 0) return;
  const boxes = reachable(table);
  const some = boxes.some((box) => box.checked);
  const all = some && boxes.every((box) => box.checked);
  for (const head of heads) {
    if (head.checked !== all) head.checked = all;
    /** A mixed box is not checked, so the press on it (which flips `checked`) selects the rest. */
    if (head.indeterminate !== (some && !all)) head.indeterminate = some && !all;
  }
};
