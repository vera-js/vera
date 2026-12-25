/**
 * **A column resized by the author's handle in its header** (`data-vera-part="resize"`), with the drag, the steps and the ARIA of
 * `@vera-components/resizer`, through the helpers both take from components-utils.
 *
 * Not that package's own bar: it writes one element's size, and a table's columns share one width, so a column alone would take
 * from the others or give to them. The first change pins them all: `table-layout: fixed`, each column at the width it has,
 * and from then on the table is as much wider or narrower as the column. The widths are inline styles, on the author's `<col>`s
 * where there are any, else on the cells of the first header row, which is where a fixed table reads them; a page can serve them.
 */
import { dragOn, RESIZE_FAR, RESIZE_STEP, rimsOf, words, writtenAs } from '@verajs/components-utils';
import { warnOnce } from '@verajs/shared-utils';
import { columnOf } from '../columns.js';
import { fire } from '../fire.js';
import { PROSE } from './diagnostics.js';
import type { TableResizeDetail } from '../types.js';

const HANDLE = '[data-vera-table]>thead>tr>th [data-vera-part="resize"]';
/**
 * On a handle: its drag and its keys are listened for. On a root: it is. On the node and by name, so two copies of this
 * module on a page agree.
 */
const WIRED = '_$veraTableResize$';
type Wired = { [WIRED]?: true };

/** A column no narrower than this, in pixels, where the page's CSS gives no `min-width`: its handle stays in reach. */
const NARROWEST = 40;

/**
 * A column that shows: a header cell to measure it by, where its width is written, and what of that width the property leaves out:
 * a content box's padding and border on a cell, nothing on a `<col>`, whose width is the whole column.
 */
type Column = { at: number; cell: HTMLTableCellElement; holder: HTMLElement; width: number; frame: number };

/** The table as it was when a hand came to the handle. */
type Held = {
  table: HTMLTableElement;
  header: HTMLTableCellElement;
  columns: Column[];
  mine: Column;
  /** The table's own width. */
  across: number;
  min: number;
  max: number;
  /** 1 where the handle is right of the column's middle, else -1. */
  side: 1 | -1;
  /** Each inline style this may write, as it was; the first three are the table's. */
  had: [style: CSSStyleDeclaration, name: string, value: string, priority: string][];
  /** Whether the columns are pinned. */
  pinned: boolean;
};

/** By column, one each: a cell across several measures none of them. */
const columnsOf = (table: HTMLTableElement): Column[] => {
  const win = table.ownerDocument.defaultView!;
  const cols = table.querySelectorAll<HTMLElement>(':scope>colgroup>col');
  const columns = new Map<number, Column>();
  for (const row of cols.length > 0 ? table.tHead!.rows : [table.tHead!.rows[0]])
    for (const cell of row.cells) {
      const at = columnOf(cell);
      const { width } = cell.getBoundingClientRect();
      const holder = cols.length > 0 ? cols[at] : cell;
      if (cell.colSpan !== 1 || width === 0 || holder === undefined) continue;
      const style = win.getComputedStyle(cell);
      columns.set(at, { at, cell, holder, width, frame: holder !== cell || style.boxSizing === 'border-box' ? 0 : rimsOf(style, false) });
    }
  return [...columns.values()].sort((a, b) => a.at - b.at);
};

/** Null where the handle is off, or its column has no width of its own to write. */
const hold = (handle: Element): Held | null => {
  const header = handle.closest('th')!;
  const table = header.closest('table')!;
  if (handle.getAttribute('aria-disabled') === 'true') return null;
  const columns = columnsOf(table);
  const at = columnOf(header);
  const mine = header.colSpan === 1 ? columns.find((column) => column.at === at) : undefined;
  if (mine === undefined) return null;
  const style = header.ownerDocument.defaultView!.getComputedStyle(header);
  /** As the engine means them: a content box's are without its padding and border. Firefox holds a fixed column to that `min-width` itself. */
  const rims = style.boxSizing === 'border-box' ? 0 : rimsOf(style, false);
  const bound = (value: string, none: number): number => (value.endsWith('px') && value !== '0px' ? parseFloat(value) + rims : none);
  const box = header.getBoundingClientRect();
  const line = handle.getBoundingClientRect();
  const styles: [CSSStyleDeclaration, string][] = [
    ...['table-layout', 'width', 'overflow-wrap'].map((name): [CSSStyleDeclaration, string] => [table.style, name]),
    ...columns.map(({ holder }): [CSSStyleDeclaration, string] => [holder.style, 'width']),
  ];
  return {
    table,
    header,
    columns,
    mine,
    across: table.getBoundingClientRect().width,
    min: bound(style.minWidth, NARROWEST),
    max: bound(style.maxWidth, Infinity),
    side: line.left + line.right < box.left + box.right ? -1 : 1,
    had: styles.map(([each, name]) => [each, name, each.getPropertyValue(name), each.getPropertyPriority(name)]),
    pinned: false,
  };
};

const put = ({ holder, frame }: Column, size: number): void => holder.style.setProperty('width', `${size - frame}px`);

const write = (held: Held, want: number): void => {
  const { table, columns, mine, across, min, max } = held;
  if (!held.pinned) {
    held.pinned = true;
    table.style.setProperty('table-layout', 'fixed');
    /** A fixed column is not widened by a long word, which would lie over the next one. */
    table.style.setProperty('overflow-wrap', 'break-word');
    for (const column of columns) put(column, column.width);
  }
  /** Dragged back to where it began, it is as it was, to the fraction. */
  const size = want === mine.width ? want : Math.round(Math.max(min, Math.min(max, want)));
  put(mine, size);
  table.style.setProperty('width', `${across + size - mine.width}px`);
};

const putBack = ({ had }: Held): void => {
  for (const [style, name, value, priority] of had) {
    if (value === '') style.removeProperty(name);
    else style.setProperty(name, value, priority);
  }
};

/** At focus and after each change, not at each move of a drag: a screen reader does not drag, and each write is work. */
const say = (handle: HTMLElement, { header, min, max }: Held): void => {
  const now = Math.round(header.getBoundingClientRect().width);
  handle.setAttribute('aria-valuemin', String(Math.round(min)));
  if (max === Infinity) handle.removeAttribute('aria-valuemax');
  else handle.setAttribute('aria-valuemax', String(Math.round(max)));
  handle.setAttribute('aria-valuenow', String(now));
  handle.setAttribute('aria-valuetext', words(handle, writtenAs(handle, 'data-vera-value-text'), ['{count} pixel', '{count} pixels'], { count: now }));
};

/** After the columns were written, so what the page is asked about is what the engine made of it; refused, it is all put back. */
const settle = (handle: HTMLElement, held: Held, reset = false): void => {
  const { table, header, columns } = held;
  const widthOf = (cell: Element): number => Math.round(cell.getBoundingClientRect().width);
  const detail: TableResizeDetail = { header, width: widthOf(header), widths: reset ? [] : columns.map(({ cell }) => widthOf(cell)) };
  const go = fire(table, 'beforetableresize', detail, true);
  if (!go) putBack(held);
  say(handle, held);
  if (go) fire(table, 'tableresize', detail);
};

/** By a drag or a key. One that came to nothing, at a bound, is taken off again and told to nobody. */
const resized = (handle: HTMLElement, held: Held): void => {
  if (Math.abs(held.header.getBoundingClientRect().width - held.mine.width) < 0.5) putBack(held);
  else settle(handle, held);
};

/** Every column back to what the page's CSS says: they were pinned together, and one let go alone would keep the width that is left. */
const reset = (handle: HTMLElement): void => {
  const held = hold(handle);
  if (held === null || held.had.every(([, , value]) => value === '')) return;
  for (const [style, name] of held.had) style.removeProperty(name);
  settle(handle, held, true);
};

const onKey = (event: KeyboardEvent): void => {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  const handle = event.currentTarget as HTMLElement;
  const { key } = event;
  const step = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;
  if (step === 0 && key !== 'Home' && key !== 'End' && key !== 'Enter') return;
  const held = hold(handle);
  if (held === null) return;
  event.preventDefault();
  if (key === 'Enter') return reset(handle);
  const want = key === 'Home' ? held.min : key === 'End' ? held.max : held.mine.width + step * held.side * (event.shiftKey ? RESIZE_FAR : RESIZE_STEP);
  if (want === Infinity) return;
  write(held, want);
  resized(handle, held);
};

const check = (handle: Element): void => {
  if (handle.getAttribute('role') !== 'separator' || !handle.hasAttribute('tabindex') || handle.getAttribute('aria-orientation') !== 'vertical')
    warnOnce('table', '[data-vera-part="resize"]', 'table-resize-not-separator', __DEV__ && PROSE['table-resize-not-separator'](), handle);
  if (hold(handle) === null && handle.getAttribute('aria-disabled') !== 'true')
    warnOnce('table', '[data-vera-part="resize"]', 'table-resize-no-column', __DEV__ && PROSE['table-resize-no-column'](), handle);
};

/** Once for each handle a hand or the focus comes to: nothing is set up for one nobody touches. */
const wire = (handle: HTMLElement & Wired): void => {
  if (__DEV__) check(handle);
  if (handle[WIRED]) return;
  handle[WIRED] = true;
  let held: Held | null = null;
  let from = 0;
  dragOn(handle, {
    start: (down) => {
      held = hold(handle);
      if (held === null) return false;
      from = down.clientX;
      /** The press is canceled, so no focus comes of it. A mouse gets no ring where the engine can be told. */
      handle.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
      return true;
    },
    move: (event) => {
      /** The button came up where nobody heard it. */
      if (held === null || event.buttons === 0) return false;
      write(held, held.mine.width + (event.clientX - from) * held.side);
      return true;
    },
    end: (back) => {
      const was = held;
      held = null;
      if (was === null || !was.pinned) return;
      if (back) putBack(was);
      else resized(handle, was);
    },
  });
  handle.addEventListener('keydown', onKey);
  handle.addEventListener('dblclick', () => reset(handle));
};

/** In capture, so the handle has its drag before the press reaches it. */
const onPress = (event: Event): void => {
  const handle = (event.target as Element).closest?.<HTMLElement>(HANDLE);
  if (handle != null) wire(handle);
};

/** The width is read again as focus reaches the handle, so what is announced is true after the page changed the columns. */
const onFocus = (event: Event): void => {
  const handle = event.target as HTMLElement;
  if (handle.matches?.(HANDLE) !== true) return;
  wire(handle);
  const held = hold(handle);
  if (held !== null) say(handle, held);
};

/** Listens in `root` (a document or a shadow root), once. */
export const listen = (root: Document | ShadowRoot): void => {
  const marked = root as (Document | ShadowRoot) & Wired;
  if (marked[WIRED]) return;
  marked[WIRED] = true;
  root.addEventListener('pointerdown', onPress, true);
  root.addEventListener('focusin', onFocus);
};
