/**
 * **A header that is dragged to another place, or stepped there by Shift and an arrow** (`data-vera-movable` on its `<th>`).
 *
 * A column changes places only with those beside it that can move too, so one that cannot (a sticky first column) stays where it is and
 * nothing passes it. `@verajs/hooks/sortable` orders the `<li>`s of a list, downward, by a handle in each, and moves the rows aside as it goes; a
 * column is a cell in every row, so here a line shows the place and the cells move once, at the end.
 */
import { borrow, dragOn, optionOf, WRITABLE } from '@verajs/components-utils';
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { change } from './order.js';
import { HEADER as MOVABLE } from './sheet.js';
import type { Borrowed } from '@verajs/components-utils';

type Header = HTMLTableCellElement;

const HEADER = `[data-vera-table]${MOVABLE}`;
/** What a header holds that a press may be on. */
const CONTROL = `a[href],button,input,select,summary,label,[tabindex],${WRITABLE}`;
/**
 * On what a hand came to: its drag is listened for. On a root: its headers are. On the node and by name, so two copies of this module on a
 * page agree.
 */
const WIRED = '_$veraTableMove$';
type Wired = { [WIRED]?: true };
/** How far a pressed pointer goes before it is a drag, in pixels; less is a press. */
const THRESHOLD = 5;

type Held = {
  header: Header;
  /** The headers it can change places among, itself one of them, as they stand. */
  run: Header[];
  x: number;
  /** -1 right to left: the later column is the one further left. */
  sign: 1 | -1;
  /** Whether it went far enough to be a drag. */
  moving: boolean;
  /** The header whose place it would take. */
  over: Header;
  lent: Borrowed;
};

const rtl = (header: Header): boolean => header.matches(':dir(rtl)');

/** The headers around `header` with no fixed one between, the shown ones: a hidden column is passed over. */
const runOf = (header: Header): Header[] => {
  const cells = [...(header.parentElement as HTMLTableRowElement).cells];
  const free = (cell: Header | undefined): boolean => cell !== undefined && (!!cell.hidden || optionOf(cell, 'data-vera-movable') !== null);
  let first = cells.indexOf(header);
  let last = first;
  while (free(cells[first - 1])) first--;
  while (free(cells[last + 1])) last++;
  return cells.slice(first, last + 1).filter((cell) => !cell.hidden);
};

/**
 * Whether the headers stand in one line. In a narrow stacked table they wrap, and then where the pointer is across says nothing of the order. One that
 * is clipped there has no place.
 */
const inLine = (run: readonly Header[]): boolean => {
  const boxes = run.map((cell) => cell.getBoundingClientRect()).filter(({ height }) => height > 1);
  const bottom = Math.min(...boxes.map((box) => box.bottom));
  return boxes.every(({ top }) => top + 1 < bottom);
};

/** What of `header` a hand at `target` holds: a button or a link in it, else the header; null on a control with presses and keys of its own. */
const gripOf = (header: Header, target: Element): HTMLElement | null => {
  const control = target.closest<HTMLElement>(CONTROL);
  if (control === null || control === header || !header.contains(control)) return header;
  return control.matches('a[href],button') ? control : null;
};

/** The header the pointer has taken the place of: it passes one at that one's middle. */
const overAt = ({ header, run, sign }: Held, x: number): Header => {
  const middle = (cell: Header): number => {
    const { left, right } = cell.getBoundingClientRect();
    return (sign * (left + right)) / 2;
  };
  const from = run.indexOf(header);
  let to = from;
  while (to + 1 < run.length && sign * x > middle(run[to + 1])) to++;
  if (to === from) while (to > 0 && sign * x < middle(run[to - 1])) to--;
  return run[to];
};

/** The line at the edge the column would stand at, and the next column on that way brought into view, as the wrapper may scroll. */
const mark = ({ header, run, sign, over, lent }: Held): void => {
  lent.giveBack((node) => node !== header);
  const by = run.indexOf(over) - run.indexOf(header);
  if (by === 0) return;
  lent.write(over, 'data-vera-drop', by * sign > 0 ? 'right' : 'left');
  run[run.indexOf(over) + Math.sign(by)]?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
};

const check = (header: Header): void => {
  if (header.tabIndex < 0 && header.querySelector('a[href],button') === null && header.closest('table')!.getAttribute('role') !== 'grid')
    warnOnce('table', '<th data-vera-movable>', 'table-move-no-key', __DEV__ && PROSE['table-move-no-key'](), header);
};

/**
 * Once for each header, and each button in one, that a pointer comes to. The button has a drag of its own because the pointer is captured by what is
 * dragged, and an engine gives the click to that: captured by the header, a plain press would never reach the button.
 */
const wire = (grip: HTMLElement & Wired): void => {
  if (grip[WIRED]) return;
  grip[WIRED] = true;
  let held: Held | null = null;
  /** A drag ended, and the click its release makes is no press. */
  let dragged = false;
  dragOn(grip, {
    start: (down) => {
      dragged = false;
      const header = grip.closest<Header>(HEADER);
      /** A press on something in the header passes here too, and is that one's. */
      if (header === null || gripOf(header, down.target as Element) !== grip) return false;
      const run = runOf(header);
      if (run.length < 2 || !(/*@__NOINLINE__*/ inLine(run))) return false;
      held = { header, run, x: down.clientX, sign: rtl(header) ? -1 : 1, moving: false, over: header, lent: borrow() };
      /** The press is canceled, so no focus comes of it. A mouse gets no ring where the engine can be told. */
      if (grip !== header) grip.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
      return true;
    },
    move: (event) => {
      /** The button came up where nobody heard it. */
      if (held === null || event.buttons === 0) return false;
      if (!held.moving) {
        if (Math.abs(event.clientX - held.x) < THRESHOLD) return true;
        held.moving = dragged = true;
        held.lent.write(held.header, 'data-vera-lifted', '');
      }
      const over = /*@__NOINLINE__*/ overAt(held, event.clientX);
      if (over !== held.over) {
        held.over = over;
        /*@__NOINLINE__*/ mark(held);
      }
      return true;
    },
    end: (back) => {
      const was = held;
      held = null;
      if (was === null || !was.moving) return;
      was.lent.giveBack();
      /** The page may have drawn the header anew meanwhile. */
      if (!back && was.over !== was.header && was.header.isConnected && was.over.isConnected) change(was.header, was.over.cellIndex);
    },
  });
  grip.addEventListener(
    'click',
    (event) => {
      /** A key's or a script's press has no count. */
      if (dragged && event.detail !== 0) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      dragged = false;
    },
    true,
  );
  /** The browser's own drag of a link would take the pointer away. */
  grip.addEventListener('dragstart', (event) => event.preventDefault());
};

/** In capture, so the header has its drag before the press reaches it. */
const onPress = (event: Event): void => {
  const target = event.target as Element;
  const header = target.closest?.<Header>(HEADER);
  if (header == null) return;
  if (__DEV__) check(header);
  const grip = gripOf(header, target);
  if (grip !== null) wire(grip);
};

const onKey = (event: Event): void => {
  const { key, defaultPrevented, shiftKey, altKey, ctrlKey, metaKey } = event as KeyboardEvent;
  if (defaultPrevented || !shiftKey || altKey || ctrlKey || metaKey || (key !== 'ArrowLeft' && key !== 'ArrowRight')) return;
  const target = event.target as Element;
  const header = target.closest?.<Header>(HEADER);
  if (header == null || gripOf(header, target) === null) return;
  event.preventDefault();
  const run = runOf(header);
  const to = run[run.indexOf(header) + ((key === 'ArrowRight') === rtl(header) ? -1 : 1)];
  if (to !== undefined) change(header, to.cellIndex);
};

/** Listens in `root` (a document or a shadow root), once. */
export const listen = (root: Document | ShadowRoot): void => {
  const marked = root as (Document | ShadowRoot) & Wired;
  if (marked[WIRED]) return;
  marked[WIRED] = true;
  root.addEventListener('pointerdown', onPress, true);
  root.addEventListener('keydown', onKey);
};
