/** **One grid served**, the tag's or the page's own (`./plain`): its one tab stop, its keys, its editor and rows that come and go. */
import { borrow, composing, hasSpans, SPANS } from '@verajs/components-utils';
import { diagnostic, warnOnce } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { along, cellIn, cellOf, endRow, headerOf, inSight, isEditable, nextRow, shown } from './cells.js';
import type { Cell, Data } from './cells.js';
import { createEditor, TYPES } from './editor.js';

/** How a host is served. */
export type Way = {
  /** How development names the host. */
  subject: string;
  /** What the names of its words start with. */
  prefix: '' | 'data-vera-';
  /** Called where a host that has left the page is found out by what the page around it hears: nothing tells the page's own element. */
  gone: () => void;
};
/** What an entry adds to a table while it is served. Answers its release. */
export type Extra = (host: HTMLElement, table: HTMLTableElement, way: Way) => () => void;
/** On a table while a host serves it, whichever copy: the mark is also what the page's own table is found by. */
type Served = HTMLTableElement & { _$veraDataGridServed$?: boolean | undefined };

/** What the browser's Tab would stop on inside a cell. The cells themselves are the grid's. */
const CONTROLS =
  'a[href],area[href],button,input:not([type="hidden"]),select,textarea,summary,iframe,audio[controls],video[controls],[contenteditable]:not([contenteditable="false"]),[tabindex]:not(td):not(th)';
/** A handle the arrows move, as a column's in its header is (`@vera-components/table/resize`). */
const HANDLE = '[role="separator"]';
/** Whether a control needs the arrows itself. */
const keeps = (control: Element): boolean =>
  control.localName === 'input' ? !/^(?:checkbox|button|submit|reset|image)$/.test((control as HTMLInputElement).type) : control.matches(`select,textarea,iframe,audio,video,[contenteditable],${HANDLE}`);
/** Page Up and Page Down where no height can be read. */
const PAGE = 10;

const serve = (host: HTMLElement, table: HTMLTableElement, data: Data): (() => void) => {
  const win = host.ownerDocument.defaultView as Window & typeof globalThis;
  const root = host.getRootNode() as Document | ShadowRoot;
  const lent = borrow();
  /** Outside the table, so the page's renderer never meets it: in the host, or right after a table that is the host itself and what scrolls it, so Tab goes on from there. */
  const editor = createEditor(host, table, data, (box) => {
    if (host !== table) return host.append(box);
    (table.closest('[data-vera-table-scroll]') ?? table).after(box);
    hear(box);
  });
  /** The node with the one tab stop, and the cell it is in. */
  let stop: HTMLElement | null = null;
  let place: Cell | null = null;
  /** Where `place` was, to find it again when the page renders its row away. */
  let was = { key: null as string | null, row: 0, column: 0 };
  /** Whether focus is in the table, also once the node that had it is gone. */
  let held = false;
  let leaving = 0;

  const controlsIn = (cell: Cell): HTMLElement[] => [...cell.querySelectorAll<HTMLElement>(CONTROLS)].filter((node) => cellOf(table, node) === cell && !node.matches(':disabled'));
  /** What takes the focus for a cell: its one control, else itself. Never a handle: with the focus there Left and Right would not go through the cells. */
  const targetOf = (cell: Cell): HTMLElement => {
    const controls = isEditable(table, cell, data) ? [] : controlsIn(cell);
    return controls.length === 1 && !controls[0].matches(HANDLE) ? controls[0] : cell;
  };
  const remember = (): void => {
    if (place === null) return;
    const row = place.parentElement as HTMLTableRowElement;
    was = { key: row.getAttribute(`${data}key`), row: row.rowIndex, column: place.cellIndex };
  };
  /** The old stop is written `-1` and not taken off: Chromium drops the focus with the attribute. */
  const rest = (cell: Cell | null, target = cell === null ? null : targetOf(cell)): void => {
    /** One rendered away was given back already. */
    if (stop !== null && stop !== target && table.contains(stop)) lent.write(stop, 'tabindex', '-1');
    stop = target;
    place = cell;
    if (target !== null) lent.write(target, 'tabindex', '0');
    remember();
  };
  const go = (cell: Cell, target = targetOf(cell)): void => {
    rest(cell, target);
    target.focus();
  };
  /** The first cell of the first body row, so Tab lands on data; a table with none has the header's. */
  const first = (): Cell | null => {
    let row = endRow(table, -1);
    while (row !== null && row.parentElement!.localName === 'thead') {
      const next = nextRow(table, row, 1);
      if (next === null) break;
      row = next;
    }
    return row === null ? null : cellIn(row, 0);
  };

  /** The indexes of the edited columns, read once a change: a renderer's thousand rows are one change, not a thousand reads of the header. */
  const editedColumns = (): number[] =>
    [...(table.tHead?.rows[table.tHead.rows.length - 1]?.cells ?? [])].filter((header) => header.hasAttribute(`${data}editable`)).map((header) => header.cellIndex);
  /** Controls are no stops of their own, and an editable cell says so over the grid's `aria-readonly`. */
  const take = (within: Element, columns: readonly number[]): void => {
    for (const node of [within, ...within.querySelectorAll(CONTROLS)]) if (node !== stop && node.matches(CONTROLS) && cellOf(table, node) !== null) lent.write(node, 'tabindex', '-1');
    if (columns.length === 0) return;
    /** A row, a cell of one that came alone, or what holds rows. */
    const around = within.closest<HTMLTableRowElement>('tr');
    for (const row of around !== null ? [around] : within.querySelectorAll<HTMLTableRowElement>('tr'))
      if (row.closest('table') === table) for (const column of columns) if (row.cells[column] !== undefined && isEditable(table, row.cells[column], data)) lent.write(row.cells[column], 'aria-readonly', 'false');
  };

  /** An edit is kept, or given back with what was typed told: there is one editor. */
  const settle = (): void => {
    if (!editor.keep()) editor.drop('left');
  };
  const edit = (cell: Cell, typed?: string): void => {
    settle();
    /** The page may have rendered the cell away as it kept the last edit. */
    if (!table.contains(cell)) return;
    rest(cell, cell);
    if (!editor.open(cell, typed)) cell.focus();
  };
  /** The next editable cell in reading order, over the rows' ends. */
  const nextEditable = (from: Cell, step: 1 | -1): Cell | null => {
    let row: HTMLTableRowElement | null = from.parentElement as HTMLTableRowElement;
    let column = from.cellIndex + step;
    while (row !== null) {
      for (; column >= 0 && column < row.cells.length; column += step) if (!row.cells[column].hidden && isEditable(table, row.cells[column], data)) return row.cells[column];
      row = nextRow(table, row, step);
      column = step === 1 || row === null ? 0 : row.cells.length - 1;
    }
    return null;
  };
  /** The cell of `key`'s row, where that shows. */
  const again = (key: string | null, column: number): Cell | null => {
    if (key === null) return null;
    for (const row of table.rows) if (row.getAttribute(`${data}key`) === key && shown(row)) return cellIn(row, column);
    return null;
  };

  /** How many rows a page is: those that fit where the table scrolls, less one that stays in view. */
  const pageOf = (row: HTMLTableRowElement): number => {
    const box = table.closest('[data-vera-table-scroll]');
    const height = box !== null && box.scrollHeight > box.clientHeight ? box.clientHeight : win.innerHeight;
    const each = row.getBoundingClientRect().height;
    return each > 0 ? Math.max(1, Math.floor(height / each) - 1) : PAGE;
  };
  /** Where a key goes from `cell`; undefined: not the grid's key. */
  const toward = (cell: Cell, event: KeyboardEvent): Cell | undefined => {
    const row = cell.parentElement as HTMLTableRowElement;
    const column = cell.cellIndex;
    const far = event.ctrlKey || event.metaKey;
    const { key } = event;
    if (key === 'Home' || key === 'End') {
      const to = far ? (endRow(table, key === 'Home' ? -1 : 1) ?? row) : row;
      return along(to, key === 'Home' ? 0 : to.cells.length - 1, key === 'Home' ? 1 : -1) ?? cell;
    }
    if (far || event.shiftKey) return undefined;
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const step = (key === 'ArrowRight') === table.matches(':dir(rtl)') ? -1 : 1;
      return along(row, column + step, step) ?? cell;
    }
    const step = key === 'ArrowDown' || key === 'PageDown' ? 1 : key === 'ArrowUp' || key === 'PageUp' ? -1 : 0;
    if (step === 0) return undefined;
    let to = row;
    for (let left = key.startsWith('Page') ? pageOf(row) : 1; left > 0; left--) {
      const next = nextRow(table, to, step);
      /** A page goes to the last row of the body, not over into the header or the footer. */
      if (next === null || (key.startsWith('Page') && next.parentElement!.localName !== row.parentElement!.localName)) break;
      to = next;
    }
    return cellIn(to, column);
  };

  const onEditorKey = (event: KeyboardEvent, cell: Cell): void => {
    const { key, shiftKey } = event;
    if (event.ctrlKey || event.metaKey) return;
    if (key === 'Escape') {
      event.preventDefault();
      editor.drop();
      go(cell, cell);
    } else if (key === 'Enter') {
      if (editor.field()?.localName === 'textarea' && shiftKey) return;
      event.preventDefault();
      const row = nextRow(table, cell.parentElement as HTMLTableRowElement, shiftKey ? -1 : 1);
      const { key: rowKey } = was;
      const column = cell.cellIndex;
      if (!editor.keep()) return;
      const to = row !== null && row.parentElement!.localName === 'tbody' && row.isConnected ? cellIn(row, column) : table.contains(cell) ? cell : again(rowKey, column);
      if (to !== null) go(to, to);
    } else if (key === 'Tab') {
      const next = nextEditable(cell, shiftKey ? -1 : 1);
      /** Past the last one Tab is the browser's, and focus leaving keeps the edit: no trap. Closed here, Firefox and WebKit would have no place to go on from. */
      if (next === null) {
        if (!editor.check()) event.preventDefault();
        return;
      }
      event.preventDefault();
      const key2 = (next.parentElement as Element).getAttribute(`${data}key`);
      const column = next.cellIndex;
      if (!editor.keep()) return;
      const to = table.contains(next) ? next : again(key2, column);
      if (to !== null) edit(to);
    }
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.altKey || composing(event)) return;
    const target = event.composedPath()[0] as HTMLElement;
    const open = editor.cell();
    if (open !== null && target === editor.field()) return onEditorKey(event, open);
    const cell = cellOf(table, target);
    if (cell === null) return;
    const { key } = event;
    if (target !== cell) {
      const controls = controlsIn(cell);
      if (key === 'Escape' && (controls.length > 1 || keeps(target))) {
        event.preventDefault();
        return go(cell, cell);
      }
      /** In a cell with several, Tab goes through them and stays: Escape is the way out. */
      if (controls.length > 1) {
        if (key !== 'Tab') return;
        event.preventDefault();
        const at = controls.indexOf(target) + (event.shiftKey ? -1 : 1);
        return go(cell, controls[(at + controls.length) % controls.length]);
      }
      if (keeps(target)) return;
    } else if ((key === 'Enter' || key === 'F2') && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      const controls = controlsIn(cell);
      if (isEditable(table, cell, data)) edit(cell);
      else if (controls.length > 0) go(cell, controls[0]);
      else return;
      return event.preventDefault();
    } else if (!event.ctrlKey && !event.metaKey && isEditable(table, cell, data) && (key === 'Backspace' || key === 'Delete' || (key !== ' ' && [...key].length === 1))) {
      /**
       * As a spreadsheet does: a letter begins an edit with it, Backspace with the cell emptied, and Delete empties it and keeps that. An input
       * method's first key is composing, and passed over above: there Enter or the second function key opens the cell. Space is left to row selection.
       */
      event.preventDefault();
      edit(cell, key === 'Backspace' || key === 'Delete' ? '' : key);
      if (key === 'Delete' && editor.cell() === cell && editor.keep()) go(cell, cell);
      return;
    }
    const to = toward(cell, event);
    if (to === undefined) return;
    event.preventDefault();
    if (to !== cell) go(to);
  };

  const onFocusIn = (event: FocusEvent): void => {
    const target = event.composedPath()[0] as HTMLElement;
    const cell = cellOf(table, target);
    if (cell === null) return;
    held = true;
    win.clearTimeout(leaving);
    /** The focus is on another cell: the edit is over, since the timer that would have kept it is off. */
    if (editor.cell() !== null) settle();
    if (!table.contains(cell)) return;
    /** A press, a script, or a screen reader's own cursor. */
    if (target !== stop) rest(cell, target === cell || controlsIn(cell).includes(target) ? target : undefined);
  };
  const onFocusOut = (): void => {
    win.clearTimeout(leaving);
    /** A task later: a node rendered away is found by the observer first, and the window's own blur keeps the focus. */
    leaving = win.setTimeout(() => {
      const now = root.activeElement;
      if (now === null || !table.contains(now)) held = false;
      if (editor.cell() !== null && now !== editor.field()) editor.keep();
      /** Back outside, the tab stop of a cell left through a control of several is the cell. */
      if (!held && place !== null && stop !== targetOf(place)) rest(place);
    }, 0);
  };
  const onControl = (event: Event, cell: Cell): boolean => {
    for (const node of event.composedPath()) {
      if (node === cell) return false;
      if ((node as Element).matches?.(CONTROLS)) return true;
    }
    return false;
  };
  const hear = (node: HTMLElement): void => {
    node.addEventListener('keydown', onKeyDown);
    node.addEventListener('focusin', onFocusIn);
    node.addEventListener('focusout', onFocusOut);
  };
  const onClick = (event: MouseEvent): void => {
    const cell = cellOf(table, event.target);
    if (cell === null || event.defaultPrevented || onControl(event, cell) || cell === editor.cell()) return;
    /** Text that was just selected stays so. */
    const selection = host.ownerDocument.getSelection();
    if (selection?.type === 'Range' && selection.containsNode(cell, true)) return;
    go(cell);
  };
  const onDoubleClick = (event: MouseEvent): void => {
    const cell = cellOf(table, event.target);
    if (cell !== null && !event.defaultPrevented && !onControl(event, cell) && isEditable(table, cell, data)) edit(cell);
  };

  /** By the rows that came and went, not by the table. A row taken off and put back in one task is not gone; one that a filter hides is. */
  const onChange = (records: MutationRecord[]): void => {
    let gone = false;
    const came = new Set<Element>();
    for (const { addedNodes, removedNodes } of records) {
      gone ||= removedNodes.length > 0;
      for (const node of addedNodes) if (node.nodeType === 1 && table.contains(node)) came.add(node as Element);
    }
    if (gone) lent.giveBack((node) => node !== table && !table.contains(node));
    if (came.size > 0) {
      const columns = editedColumns();
      for (const node of came) take(node, columns);
    }
    const open = editor.cell();
    /** The editor's field has the focus for the cell under it. */
    const had = held || (open !== null && root.activeElement === editor.field());
    const before = place;
    /** Its row or its column may have moved, and the table be as large as before: nothing else would tell the editor. */
    if (open !== null && inSight(table, open)) editor.move(open);
    else if (open !== null) {
      const to = again(was.key, was.column);
      /** `again` answers the nearest cell where that column is hidden or gone: the focus may go there, what was typed may not. */
      if (to === null || to.cellIndex !== was.column || !isEditable(table, to, data)) editor.drop('removed');
      else {
        editor.move(to);
        rest(to, to);
      }
    }
    if (place === null || !inSight(table, place)) {
      const row = table.rows[Math.min(was.row, table.rows.length - 1)] as HTMLTableRowElement | undefined;
      /** What took its place, else the next body row that shows, else the one before. */
      const beside = row === undefined || shown(row) ? row : ([1, -1] as const).map((step) => nextRow(table, row, step)).find((each) => each?.parentElement!.localName === 'tbody');
      rest((place === null ? null : again(was.key, was.column)) ?? (beside == null ? first() : cellIn(beside, was.column)));
    } else if (stop !== null && !table.contains(stop)) rest(place);
    else remember();
    /** Only where the focus was in the table and nobody has it since: a row that was only moved loses it too. */
    const now = root.activeElement;
    /** A hidden node may have the focus until the next frame. */
    const lost = now === null || now === host.ownerDocument.body || (before !== place && before?.contains(now) === true);
    if (had && editor.cell() === null && lost) stop?.focus();
  };

  lent.write(table, 'data-vera-data-grid', '');
  lent.write(table, 'role', 'grid');
  lent.write(table, 'aria-readonly', 'true');
  take(table, editedColumns());
  rest(first());
  const observer = new win.MutationObserver(onChange);
  observer.observe(table, { childList: true, subtree: true, attributeFilter: ['hidden'] });
  hear(host);
  table.addEventListener('click', onClick);
  table.addEventListener('dblclick', onDoubleClick);
  return () => {
    observer.disconnect();
    win.clearTimeout(leaving);
    editor.drop('disconnected');
    editor.release();
    host.removeEventListener('keydown', onKeyDown);
    host.removeEventListener('focusin', onFocusIn);
    host.removeEventListener('focusout', onFocusOut);
    table.removeEventListener('click', onClick);
    table.removeEventListener('dblclick', onDoubleClick);
    lent.giveBack();
  };
};

/** Development: what the markup lacks. Each code is named literally at its call. */
const warn = (host: Element, table: HTMLTableElement | null, extra: Extra | undefined, subject: string, data: Data): void => {
  if (host.localName.includes('-')) warnOnce('data-grid', subject, 'data-grid-tag-goes', __DEV__ && PROSE['data-grid-tag-goes']());
  if (table === null) console.warn(diagnostic('data-grid', subject, 'data-grid-no-table', __DEV__ && PROSE['data-grid-no-table']()));
  else if (hasSpans(table)) console.warn(diagnostic('data-grid', subject, 'data-grid-spans', __DEV__ && PROSE['data-grid-spans']()));
  else if ([...table.querySelectorAll(':scope>thead>tr>th')].some((header) => !['', 'true'].includes(header.getAttribute(`${data}editable`) ?? '') && !TYPES.test(header.getAttribute(`${data}editable`)!)))
    console.warn(diagnostic('data-grid', subject, 'data-grid-type', __DEV__ && PROSE['data-grid-type'](data)));
  else if ([...(table.tBodies[0]?.rows[0]?.cells ?? [])].some((cell) => isEditable(table, cell, data) && (headerOf(table, cell)?.getAttribute(`${data}key`) ?? null) === null))
    console.warn(diagnostic('data-grid', subject, 'data-grid-no-key', __DEV__ && PROSE['data-grid-no-key'](data)));
  else if (extra === undefined && host.querySelector('input[data-vera-part="search"]') !== null) console.warn(diagnostic('data-grid', subject, 'data-grid-no-filter', __DEV__ && PROSE['data-grid-no-filter']()));
};

/** Serves the host's table, or the host where it is one, while it has no span. */
export const gridding = (host: HTMLElement, way: Way, extra?: Extra): (() => void) => {
  const win = host.ownerDocument.defaultView as (Window & typeof globalThis) | null;
  if (win === null) return () => {};
  const data = way.prefix || 'data-';
  let table: Served | null = null;
  let stopServing: (() => void) | undefined;
  let stopExtra: (() => void) | undefined;
  let timer = 0;
  const stop = (): void => {
    stopExtra?.();
    if (stopServing !== undefined) table!._$veraDataGridServed$ = undefined;
    stopServing?.();
    stopExtra = stopServing = undefined;
  };
  /** Asked of what came, so a change pays no search of the table. */
  const spans = (records: MutationRecord[]): boolean =>
    records.some(({ addedNodes }) => [...addedNodes].some((node) => node.nodeType === 1 && ((node as Element).matches(SPANS) || (node as Element).querySelector(SPANS) !== null)));
  const look = (records: MutationRecord[] = []): void => {
    const now = (host.localName === 'table' ? host : host.querySelector('table')) as Served | null;
    if (now === table && (now === null || (stopServing === undefined ? hasSpans(now) : !spans(records) || !hasSpans(now)))) return;
    stop();
    table = now;
    /** One with the mark in a host that has it too is served once. */
    if (now !== null && !now._$veraDataGridServed$ && !hasSpans(now)) {
      now._$veraDataGridServed$ = true;
      stopServing = serve(host, now, data);
      stopExtra = extra?.(host, now, way);
    }
    if (__DEV__) {
      win.clearTimeout(timer);
      timer = win.setTimeout(() => host.isConnected && warn(host, table, extra, way.subject, data), 0);
    }
  };
  look();
  if (__DEV__ && table === null) timer = win.setTimeout(() => host.isConnected && warn(host, table, extra, way.subject, data), 0);
  const observer = new win.MutationObserver((records) => look(records));
  observer.observe(host, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    win.clearTimeout(timer);
    stop();
  };
};
