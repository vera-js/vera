/**
 * **The rows filtered by the author's own fields** (`data-vera-part="search"`), for the `./filter` entry: one anywhere in the element searches the whole
 * row, one in a header its column. The rows are the page's and stay in the table: one that does not match has `hidden`, which the grid reads
 * already, so the tab stop, the focus and an open edit go on from it as from a row the page hides.
 */
import { announce } from '@verajs/hooks/announce';
import { borrow, composing, fold, languageOf, listenFor, matching, onReset, words } from '@verajs/components-utils';
import { cellOf, shown } from './cells.js';
import type { Way } from '../types.js';

const FIELD = 'input[data-vera-part="search"]';
/** How long typing rests before the count is said: a message in the middle of it talks over the typed letters. */
const SAY_MS = 1000;

/** What is found or hidden as one: a row and the detail rows after it. */
type Entry = { rows: HTMLTableRowElement[]; text: string };

/** What a cell that shows holds as text, a line each, so no word is read over the edge of two; in one column, that cell's alone. */
const textOf = (row: HTMLTableRowElement, column: number | null): string =>
  (column === null ? [...row.cells].filter((cell) => !cell.hidden) : [row.cells[column] as HTMLTableCellElement | undefined]).map((cell) => cell?.textContent ?? '').join('\n');

/** A body's heading (`<th scope="rowgroup">` in its first row), which goes with all of its rows, and its entries. The author's "nothing found" is neither. */
const read = (body: HTMLTableSectionElement): { heading: HTMLTableRowElement | null; entries: Entry[] } => {
  let heading: HTMLTableRowElement | null = null;
  const entries: Entry[] = [];
  for (const row of body.rows) {
    const part = row.getAttribute('data-vera-part');
    if (part === 'empty') continue;
    if (entries.length > 0 && part === 'detail') entries[entries.length - 1].rows.push(row);
    else if (entries.length === 0 && heading === null && row.firstElementChild?.getAttribute('scope') === 'rowgroup') heading = row;
    else entries.push({ rows: [row], text: '' });
  }
  return { heading, entries };
};

/** Whether a node that came or went changes what is searched, or what it is searched for. */
const matters = (node: Node): boolean => node.nodeType === 1 && ((node as Element).matches(`tr,tbody,${FIELD}`) || (node as Element).querySelector(FIELD) !== null);

/** Filters `table`'s rows from now on. Answers the release, which shows them all again. */
export const filtering = (host: HTMLElement, table: HTMLTableElement, { prefix, gone }: Way): (() => void) => {
  const win = host.ownerDocument.defaultView as Window & typeof globalThis;
  const lent = borrow();
  let saying = 0;
  let said = '';
  /** Rows that show, of those that are no detail, no heading and no "nothing found". */
  let count = 0;
  /** Whether a field has something typed, as the rows stand now. */
  let asking = false;

  /** A row the page hid itself is never shown, and not written on. */
  const show = (row: HTMLTableRowElement, found: boolean): void => {
    if (found) lent.undo(row, 'hidden');
    else if (!row.hidden) lent.write(row, 'hidden', '');
  };
  const draw = (): void => {
    const asked = [...host.querySelectorAll<HTMLInputElement>(FIELD)]
      .filter((field) => field.value.trim() !== '')
      .map((field) => ({ query: field.value, language: languageOf(field), column: cellOf(table, field)?.cellIndex ?? null }));
    count = 0;
    asking = asked.length > 0;
    for (const body of table.tBodies) {
      const { heading, entries } = read(body);
      let hits = entries;
      for (const { query, language, column } of asked) {
        for (const entry of hits) entry.text = fold(textOf(entry.rows[0], column), language);
        hits = matching(hits, query, language);
      }
      const found = new Set(hits);
      for (const entry of entries) for (const row of entry.rows) show(row, found.has(entry));
      if (heading !== null) show(heading, !asking || hits.length > 0);
      for (const { rows } of hits) if (shown(rows[0])) count++;
    }
    for (const note of host.querySelectorAll('[data-vera-part="empty"]'))
      if (asking && count === 0) lent.write(note, 'hidden', null);
      else lent.undo(note, 'hidden');
    /** Rows are watched only while some are hidden: a grid nobody searches pays nothing as its rows come. */
    if (asking) watch.observe(host, { childList: true, subtree: true });
    else watch.disconnect();
  };
  /**
   * Rows that came are searched with the others. A cell whose text changed is not: the row somebody just edited would go from under them. The
   * page is not told: it brought the rows, and one that renders at the event would go round and round.
   */
  const watch = new win.MutationObserver((records) => {
    if (!records.some(({ addedNodes, removedNodes }) => [...addedNodes, ...removedNodes].some(matters))) return;
    lent.giveBack((node) => !host.contains(node));
    draw();
  });
  const tell = (): void => {
    host.dispatchEvent(new win.CustomEvent('gridfilter', { detail: { count }, bubbles: true }));
  };
  /** Said when it changes, once typing rests. */
  const say = (): void => {
    win.clearTimeout(saying);
    saying = win.setTimeout(() => {
      const text = count === 0 ? words(host, `${prefix}empty-label`, 'No rows found') : words(host, `${prefix}count-label`, ['{count} row found', '{count} rows found'], { count });
      if (text === said) return;
      said = text;
      if (text !== '') announce(host, text, { key: 'vera-data-grid-filter' });
    }, SAY_MS);
  };
  const isField = (event: Event): boolean => (event.target as Element).matches(FIELD);
  const onInput = (event: Event): void => {
    if (!isField(event)) return;
    draw();
    tell();
    say();
  };
  /** Enter in a search would send the form, by the browser's rule for a form's one field. */
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Enter' && !composing(event) && isField(event)) event.preventDefault();
  };
  /** A value that came or went with no typing: served, put back by the browser, or by a form's reset. Nobody waits to hear a count. */
  const again = (): void => {
    if (!host.isConnected) return gone();
    if (!asking && ![...host.querySelectorAll<HTMLInputElement>(FIELD)].some((field) => field.value.trim() !== '')) return;
    draw();
    tell();
  };

  again();
  const stopReset = onReset(host, () => host.querySelector<HTMLInputElement>(FIELD)?.form, again, listenFor);
  host.addEventListener('input', onInput);
  host.addEventListener('keydown', onKeyDown);
  const endShow = listenFor(host, win, 'pageshow', again);
  return () => {
    watch.disconnect();
    win.clearTimeout(saying);
    stopReset();
    host.removeEventListener('input', onInput);
    host.removeEventListener('keydown', onKeyDown);
    endShow();
    lent.giveBack();
  };
};
