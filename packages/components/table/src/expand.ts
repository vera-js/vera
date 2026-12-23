/**
 * **A row's detail rows, shown and hidden by the author's button in the row** (`data-vera-part="expand"`). They are the rows
 * marked `data-vera-part="detail"` right after it, as sorting has them; their own `hidden` is the only state.
 *
 * Plain `hidden`, not `until-found`: the engine hides what is until-found by `content-visibility`, which does nothing on a
 * table row (CSS Containment 2: it needs layout containment, and an internal table box takes none), so the row would stay.
 */
import { idOf } from './ids.js';

const detailsOf = (row: Element): HTMLElement[] => {
  const details: HTMLElement[] = [];
  for (let at = row.nextElementSibling; at?.getAttribute('data-vera-part') === 'detail'; at = at.nextElementSibling) details.push(at as HTMLElement);
  return details;
};

/** Whether every detail row of `row` shows: one with none is not open, so a page may add them as it is asked to open it. */
export const isOpen = (row: Element): boolean => {
  const details = detailsOf(row);
  return details.length > 0 && details.every((detail) => !detail.hidden);
};

/** Puts `aria-expanded` and `aria-controls` of the row's button in step with its detail rows; a row with none is left as written. */
export const syncExpand = (row: Element): void => {
  const details = detailsOf(row);
  if (details.length === 0) return;
  for (const button of row.querySelectorAll('[data-vera-part="expand"]')) {
    /** One in a table inside a cell is that table's. */
    if (button.closest('tr') !== row) continue;
    button.setAttribute('aria-expanded', String(isOpen(row)));
    button.setAttribute('aria-controls', details.map(idOf).join(' '));
  }
};

/**
 * Shows or hides the detail rows after `row`, and says so on its button. Fires no event: the caller knows.
 *
 * @param row A row of the table's `<tbody>`
 * @return Whether the row has detail rows
 */
export const expand = (row: HTMLTableRowElement, open: boolean): boolean => {
  const details = detailsOf(row);
  for (const detail of details) detail.hidden = !open;
  syncExpand(row);
  return details.length > 0;
};
