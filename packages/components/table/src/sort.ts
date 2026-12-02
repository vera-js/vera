/**
 * **Sorting a table's rows by one column.** Every value is read first, then the rows are placed from the last to the first,
 * so each moves at most once and nothing is measured. The order in the DOM is the only order: nothing here remembers rows.
 */
import { flatText, languageOf } from '@verajs/components-utils';
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import type { TableSortDirection } from './types.js';

/** What moves as one: a row and the detail rows after it, with the row's value as text and, in a column of numbers or dates, as a number. */
type Entry = { rows: Element[]; text: string; value: number };

/** The column a header cell starts in, counted as the grid counts it: past the cells spanning in from the rows above. */
const columnOf = (header: HTMLTableCellElement): number => {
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

/** The cell of `row` in `column`; a body cell spans columns, never rows (those tables are refused). */
const cellAt = (row: Element, column: number): Element | null => {
  let left = column;
  let cell = row.firstElementChild;
  while (cell !== null && (left -= (cell as HTMLTableCellElement).colSpan ?? 0) >= 0) cell = cell.nextElementSibling;
  return cell;
};

/** What a cell is sorted by: `data-sort-value`; else the machine's value of a `<data>` or `<time>` that is its only element; else its text. */
const valueOf = (cell: Element | null): string => {
  if (cell === null) return '';
  const only = cell.childElementCount === 1 ? cell.firstElementChild : null;
  const machine = only?.localName === 'data' ? 'value' : only?.localName === 'time' ? 'datetime' : null;
  return flatText(cell.getAttribute('data-sort-value') ?? (machine === null ? null : only!.getAttribute(machine)) ?? cell.textContent ?? '');
};

/** A month, a day or a moment as HTML writes it. Anything else is not guessed at: `Date.parse` would read "Room 5" in one engine. */
const DATE = /^\d{4}-\d\d(?:-\d\d(?:[T ]\d\d:\d\d.*)?)?$/;
/** A month and a day are their first moment, in local time as a moment with no zone is: alone, `Date.parse` reads them as UTC. */
const dateOf = (text: string): number =>
  DATE.test(text) ? Date.parse(text.length === 7 ? `${text}-01T00:00` : text.length === 10 ? `${text}T00:00` : text.replace(' ', 'T')) : NaN;

const entriesOf = (body: HTMLTableSectionElement, column: number): Entry[] => {
  const entries: Entry[] = [];
  for (const row of body.rows) {
    const last = entries[entries.length - 1];
    if (last === undefined) {
      /** A heading for the group (`<th scope="rowgroup">`) stays first. */
      if (row.firstElementChild?.getAttribute('scope') === 'rowgroup') continue;
    } else if (row.getAttribute('data-vera-part') === 'detail') {
      last.rows.push(row);
      continue;
    }
    entries.push({ rows: [row], text: valueOf(cellAt(row, column)), value: 0 });
  }
  return entries;
};

/** Puts the rows in their entries' order, before what followed the last row (a framework's end marker stays after them). */
const place = (body: HTMLTableSectionElement, entries: readonly Entry[]): void => {
  const root = body.getRootNode() as Document | ShadowRoot;
  const active = root.activeElement as HTMLElement | null;
  const held = active !== null && body.contains(active);
  let before: Node | null = body.rows[body.rows.length - 1]?.nextSibling ?? null;
  let next: Element | null = null;
  for (let i = entries.length - 1; i >= 0; i--) {
    const { rows } = entries[i];
    for (let j = rows.length - 1; j >= 0; j--) {
      const row = rows[j];
      if (row.nextElementSibling !== next) body.insertBefore(row, before);
      before = next = row;
    }
  }
  /** A moved row loses the focus in it. */
  if (held && root.activeElement !== active) active.focus({ preventScroll: true });
};

/**
 * Sorts the rows of each `<tbody>` on its own by `header`'s column, and moves `aria-sort` to it. Numbers and dates go by value
 * when every cell that is not empty holds one; anything else by the table's language. Equal rows keep their order, and empty
 * cells are last in both directions. Fires no event: the caller knows.
 *
 * @param header A `<th>` in the table's `<thead>`
 * @return Whether the table is sorted: one with a `rowspan` in its body is refused and left as it is
 */
export const sort = (header: HTMLTableCellElement, direction: TableSortDirection): boolean => {
  const table = header.closest('table');
  if (table === null) return false;
  if (table.querySelector(':scope>tbody>tr>[rowspan]:not([rowspan="1"])') !== null) {
    if (__DEV__) warnOnce('table', '<table>', 'table-sort-rowspan', __DEV__ && PROSE['table-sort-rowspan'](), table);
    return false;
  }
  const column = columnOf(header);
  if (column < 0) return false;
  const bodies = [...table.tBodies].map((body) => [body, entriesOf(body, column)] as const);
  /** The first reading every filled cell has: it also leaves each entry's number in place. */
  const filled = bodies.flatMap(([, entries]) => entries).filter((entry) => entry.text !== '');
  const byValue = [Number, dateOf].some((read) => filled.every((entry) => Number.isFinite((entry.value = read(entry.text)))));
  if (__DEV__ && !byValue && header.hasAttribute('data-numeric'))
    warnOnce('table', '<th>', 'table-sort-not-numbers', __DEV__ && PROSE['table-sort-not-numbers'](), header);
  const collator = byValue ? null : new Intl.Collator(languageOf(table), { numeric: true });
  const sign = direction === 'ascending' ? 1 : -1;
  for (const [body, entries] of bodies) {
    entries.sort((a, b) => {
      if (a.text === '' || b.text === '') return Number(a.text === '') - Number(b.text === '');
      return sign * (collator === null ? a.value - b.value : collator.compare(a.text, b.text));
    });
    place(body, entries);
  }
  for (const other of table.querySelectorAll(':scope>thead>tr>[aria-sort]')) if (other !== header) other.removeAttribute('aria-sort');
  header.setAttribute('aria-sort', direction);
  return true;
};
