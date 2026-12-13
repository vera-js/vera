/**
 * **<vera-virtual-list>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The page renders the rows and the element says which: no row is made, moved or removed here, so a framework's list
 * works as a plain one does. The arithmetic is `@verajs/hooks/virtual-range`'s. The rows are in normal flow between two
 * spacers. When a row above the view turns out taller than its estimate the spacer above gives that much way, so what is seen stays and no
 * scroll position is written while the user scrolls; once the scroll is still the two are put right together. The engines' own scroll
 * anchoring is off: they differ in when it acts, and one path is the same on all three.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, borrow, borrowStyle } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { createVirtualRange } from '@verajs/hooks/virtual-range';
import { PROSE } from './diagnostics.js';
import type { Served, VirtualListBlock, VirtualListHost, VirtualListRange } from './types.js';
import { RULES, SHEET } from './virtual-list/sheet.js';

/** The tag, the element's declared attributes and its methods, handed to core's `define` by `register.ts`. The list in it is the author's. */
export const options = {
  tag: 'vera-virtual-list',
  attributes: ['count', 'estimate', 'overscan', 'orientation', 'columns'],
  ownsChildren: true,
  methods: {
    /** Brings a row to a place in the view. Its neighbors may not be measured yet: it is put right as they are. */
    scrollToIndex(this: VirtualListHost, index: number, { block = 'start' }: { block?: VirtualListBlock } = {}) {
      this._$virtualList$?.scrollToIndex(index, block);
    },
    /** Rows went and came: the sizes of the others stay theirs, and what is seen stays in view. It writes `count`. */
    splice(this: VirtualListHost, at: number, removed: number, added: number) {
      this._$virtualList$?.splice(at, removed, added);
    },
  },
} as const;

/** How long a scroll is still before the difference is written, in milliseconds. */
const STILL = 150;
/** Firefox 159 gives a box of 20,000,000 px no height at all, and holds 17,000,000. */
const HIGHEST = 17_000_000;

/** How long after a splice rows that nobody renumbered are taken to be right as they are, in milliseconds: a page may only rewrite the text in them. */
const LATE = 500;
/** How many frames a scroll to a row may take to be put right. */
const TURNS = 10;
const FOCUSABLE = 'a[href],button,input,select,textarea,summary,[tabindex],[contenteditable]';
const NONE: VirtualListRange = { start: 0, end: 0, keep: -1 };

const listOf = (host: Element): HTMLElement | null => host.querySelector<HTMLElement>(':scope > ul, :scope > ol');
const numberOf = (text: string | null, usual: number): number => {
  const number = parseFloat(text ?? '');
  return Number.isFinite(number) && number >= 0 ? number : usual;
};
const indexOf = (row: Element): number => parseInt(row.getAttribute('data-index') ?? '', 10);
/** A style property taken back, and the attribute with it where that leaves it empty. */
const unstyle = (element: HTMLElement, name: string): void => {
  element.style.removeProperty(name);
  if (element.getAttribute('style') === '') element.removeAttribute('style');
};

const serve = (host: VirtualListHost, orientation: string | null, columns: string | null): Served => {
  const win = host.ownerDocument.defaultView as Window & typeof globalThis;
  /**
   * The axis: down the page, or across it, right to left too. And how many items to a line, in a grid down the page: the arithmetic is
   * of lines, each as high as its first item's top to the next line's first. Given by the setup's effect, which serves the list anew at a change of either.
   */
  const across = orientation === 'horizontal';
  const back = across && win.getComputedStyle(host).direction === 'rtl';
  const per = across ? 1 : Math.max(1, Math.trunc(numberOf(columns, 1)));
  const lineOf = (index: number): number => Math.floor(index / per);
  const linesOf = (count: number): number => Math.ceil(count / per);
  /** The view's length along the axis, the rows' whole length, and how far they are scrolled. */
  const length = (): number => (across ? host.clientWidth : host.clientHeight);
  const extent = (): number => (across ? host.scrollWidth : host.scrollHeight);
  const position = (): number => (across ? Math.abs(host.scrollLeft) : host.scrollTop);
  /** From one box's start to another's, along the axis, and a box's own length. */
  const between = (from: DOMRect, to: DOMRect): number => (!across ? to.top - from.top : back ? from.right - to.right : to.left - from.left);
  const along = (box: DOMRect): number => (across ? box.width : box.height);
  const wanted = (): number => Math.trunc(numberOf(host.getAttribute('count'), 0));
  const said = (): { estimate: number; overscan: number } => ({
    estimate: numberOf(host.getAttribute('estimate'), 40) || 40,
    overscan: Math.trunc(numberOf(host.getAttribute('overscan'), 4)),
  });

  let how = said();
  /** How many items there are; `rows` counts lines of `per` of them. */
  let items = wanted();
  let rows = createVirtualRange({ count: linesOf(items), ...how });
  let list: HTMLElement | null = null;
  let now = NONE;
  /** The scroll position last read, and which way it went. */
  let scrolled = position();
  /** More lines or fewer, at the end: the others keep their sizes. */
  const relines = (count: number): void => {
    if (count !== rows.count) rows.splice(Math.min(count, rows.count), Math.max(0, rows.count - count), Math.max(0, count - rows.count));
  };
  let travel: -1 | 0 | 1 = 0;
  /** How much taller the rows above the view are than the top spacer allows for, until the scroll is still. */
  let debt = 0;
  let still = 0;
  let started = false;
  /** What it writes on the host and the list, given back where it is still as written. */
  const lent = borrow();
  /** The sheet keys the axis on this mark of ours, not on what the page wrote: columns across are not taken. */
  lent.write(host, 'data-vera-virtual-axis', across ? 'across' : per > 1 ? 'grid' : null);
  let spacers: ReturnType<typeof borrowStyle> | null = null;
  /** The page is told at the next turn, whatever the numbers are. */
  let anew = false;
  /** After a splice the page's rows carry their old numbers until it renders: what each is now, -1 for one that went. */
  let renumber: ((index: number) => number) | null = null;
  let late = 0;

  const numberIn = (row: Element): number => {
    const index = indexOf(row);
    return renumber === null || !(index >= 0) ? index : renumber(index);
  };
  /** The rows in the document now, in order, and their indexes. */
  const standing = (): { row: HTMLElement; index: number }[] =>
    ([...(list?.children ?? [])] as HTMLElement[]).map((row) => ({ row, index: numberIn(row) })).filter(({ index }) => index >= 0 && index < items);
  /** A transform around the list scales every box read here, and no length written. `offsetHeight` is whole: less than a pixel is its rounding. */
  const scale = (): number => {
    const { height } = host.getBoundingClientRect();
    return Math.abs(height - host.offsetHeight) < 1 || host.offsetHeight === 0 ? 1 : height / host.offsetHeight;
  };
  /** How far into the rows the view begins, from the host's inner edge: right to left, its right border. */
  const viewTop = (): number => {
    if (list === null) return 0;
    const edge = !across ? host.clientTop : back ? host.offsetWidth - host.clientWidth - host.clientLeft : host.clientLeft;
    return between(list.getBoundingClientRect(), host.getBoundingClientRect()) / scale() + edge + debt;
  };
  /** At once, whatever `scroll-behavior` the page gave it. Right to left, further is less. */
  const go = (by: number): void => {
    if (by !== 0) host.scrollBy(across ? { left: back ? -by : by, behavior: 'instant' } : { top: by, behavior: 'instant' });
    scrolled = position();
  };

  /** The scroll is still: the spacer and the scroll are put right together. */
  const payUp = (): void => {
    space(true);
    update();
  };
  /** The lines' real sizes, each from its first item's start to the next line's, so margins and gaps are in it. */
  const measure = (): void => {
    const by = scale();
    const above = rows.indexAt(viewTop());
    const inFlow = standing().filter(({ row, index }) => !row.hasAttribute('data-vera-kept') && index % per === 0);
    const boxes = inFlow.map(({ row }) => row.getBoundingClientRect());
    inFlow.forEach(({ row, index }, i) => {
      let size = 0;
      const line = lineOf(index);
      /** Beside each other in the page too: one that went may stand between until the page renders. */
      if (inFlow[i + 1]?.index === index + per && (per > 1 || row.nextElementSibling === inFlow[i + 1].row)) size = between(boxes[i], boxes[i + 1]) / by;
      else if (line === rows.count - 1) size = along(boxes[i]) / by;
      const more = rows.measure(line, size);
      if (line < above) debt += more;
    });
  };
  /** The spacers and the kept row's place, for the rows that are in the document: a page may render later than it is told. `settle` writes the difference. */
  const space = (settle = false): void => {
    if (list === null) return;
    const all = standing();
    const outside = (index: number): boolean => index === now.keep && (index < now.start || index >= now.end);
    const inFlow = all.filter(({ index }) => !outside(index));
    const first = inFlow[0]?.index ?? now.start;
    const top = rows.offsetOf(lineOf(first));
    const after = rows.total() - (inFlow.length === 0 ? top : rows.offsetOf(lineOf(inFlow[inFlow.length - 1].index) + 1));
    /** More than the spacer has room for, or a gap above the first row, is written at once. */
    const due = settle || debt > top || (debt < 0 && first === 0) ? debt : 0;
    debt -= due;
    /** Written where it differs: at each scroll event most are the same. */
    spacers?.write('--_vera-virtual-before', `${top - debt}px`);
    spacers?.write('--_vera-virtual-after', `${after}px`);
    if (per > 1) spacers?.write('--_vera-virtual-columns', String(per));
    /** Across and in a grid the spacers are the list's own padding along the axis, inline: a page's `ul { padding: 0 }` would beat a rule. */
    if (across || per > 1) {
      spacers?.write(across ? 'padding-inline-start' : 'padding-block-start', `${top - debt}px`);
      spacers?.write(across ? 'padding-inline-end' : 'padding-block-end', `${after}px`);
    }
    for (const { row, index } of all) {
      const kept = outside(index);
      if (kept) {
        const at = `${rows.offsetOf(lineOf(index)) - debt}px`;
        if (row.style.getPropertyValue('--_vera-virtual-at') !== at) row.style.setProperty('--_vera-virtual-at', at);
      } else if (row.hasAttribute('data-vera-kept')) unstyle(row, '--_vera-virtual-at');
      row.toggleAttribute('data-vera-kept', kept);
      for (const [name, value] of [['aria-setsize', items], ['aria-posinset', index + 1]] as const)
        if (row.getAttribute(name) !== String(value)) row.setAttribute(name, String(value));
    }
    go(due);
    win.clearTimeout(still);
    if (debt !== 0) still = win.setTimeout(payUp, STILL);
    /** One query of the list, not one a row. */
    reach(list.querySelector(FOCUSABLE) !== null);
  };
  /** A scroller a keyboard cannot get into cannot be scrolled by one. It is not taken back from under focus. */
  const reach = (reachable: boolean): void => {
    if (reachable || items === 0) {
      if (lent.isOurs(host, 'tabindex') && !host.matches(':focus')) unreach();
    } else if (!host.hasAttribute('tabindex')) {
      lent.write(host, 'tabindex', '0');
      /** A name is not allowed on an element with no role. */
      if (!host.hasAttribute('role') && (host.hasAttribute('aria-label') || host.hasAttribute('aria-labelledby'))) lent.write(host, 'role', 'group');
    }
  };
  const unreach = (): void => {
    lent.undo(host, 'tabindex');
    lent.undo(host, 'role');
  };

  /** The row with focus, or -1. */
  const focused = (): number => {
    for (let at = (host.getRootNode() as Document | ShadowRoot).activeElement; at !== null && at !== host; at = at.parentElement)
      if (at.parentElement === list) return numberIn(at);
    return -1;
  };
  /** What to render for the view as it is, or as it is about to be. The page is told when it changed, and what it renders at once is laid out at once. */
  const update = (top?: number): void => {
    const height = length();
    if (!started || list === null || height === 0) return;
    hear();
    measure();
    const lines = rows.range({ top: top ?? viewTop(), height, travel });
    const start = lines.start * per;
    const end = Math.min(lines.end * per, items);
    const held = focused();
    const keep = held >= 0 && held < items && (held < start || held >= end) ? held : -1;
    if (!anew && start === now.start && end === now.end && keep === now.keep) return space();
    anew = false;
    now = { start, end, keep };
    host.dispatchEvent(new win.CustomEvent<VirtualListRange>('virtualrange', { detail: { ...now } }));
    hear();
    space();
    /** The new rows are measured before they are painted, and what they differ by is in the spacer then. */
    measure();
    space();
    soon();
    return undefined;
  };

  /** Sizes and spacers at once, before the paint. The page is told a frame later: a standing row it changes in here would be a loop for the window. */
  const onSizes = () => {
    if (started && list !== null && length() > 0) {
      hear();
      measure();
      space();
    }
    soon(true);
  };
  const resized = win.ResizeObserver === undefined ? null : new win.ResizeObserver(onSizes);
  const followed = new Set<Element>();
  /** A row that went is let go at once: its size is nothing now, which inside the observer's callback the window would report as a loop. */
  const leave = (): void => {
    for (const row of [...followed])
      if (row.parentElement !== list) {
        followed.delete(row);
        resized?.unobserve(row);
      }
  };
  /** The rows the page rendered: each one's size is followed. A new one never from inside the callback, for the same reason. */
  const follow = (): void => {
    leave();
    for (const { row } of standing())
      if (!followed.has(row)) {
        followed.add(row);
        resized?.observe(row);
      }
  };
  let frame = 0;
  /** At the next frame: the rows are followed, and what focus or the page changed is read again. */
  const soon = (again = false): void => {
    if (again) pending = true;
    if (frame === 0)
      frame = win.requestAnimationFrame(() => {
        frame = 0;
        follow();
        if (pending) update();
        pending = false;
      });
  };
  let pending = false;

  const giveBack = (): void => {
    if (list === null) return;
    spacers?.giveBack();
    spacers = null;
    lent.giveBack((node) => node === list);
    for (const row of list.children as HTMLCollectionOf<HTMLElement>) {
      for (const name of ['aria-setsize', 'aria-posinset', 'data-vera-kept']) row.removeAttribute(name);
      unstyle(row, '--_vera-virtual-at');
    }
  };
  /** The list in the host now, and its rows are watched. */
  const find = (): void => {
    const found = listOf(host);
    if (found === list) return;
    giveBack();
    list = found;
    changes.disconnect();
    numbers.disconnect();
    changes.observe(host, { childList: true });
    if (list === null) return;
    spacers = borrowStyle(list);
    lent.write(list, 'data-vera-virtual-rows', '');
    /** With no marker WebKit does not tell a list as one. */
    if (!list.hasAttribute('role')) lent.write(list, 'role', 'list');
    changes.observe(list, { childList: true });
    numbers.observe(list, { subtree: true, attributes: true, attributeFilter: ['data-index'] });
  };
  /** The page rendered: its rows have the new numbers. */
  const renumbered = (): void => {
    win.clearTimeout(late);
    renumber = null;
    find();
    leave();
  };
  /** What the page did since an observer last told, inside its own listener among it. True where it did something. */
  const hear = (): boolean => {
    if (changes.takeRecords().length + numbers.takeRecords().length === 0) return false;
    renumbered();
    soon();
    return true;
  };
  /** A page that renders later than the event: the spacers follow its rows before they are painted. */
  const track = (): void => {
    renumbered();
    space();
    soon(true);
  };
  const changes = new win.MutationObserver(track);
  const numbers = new win.MutationObserver(track);

  const onScroll = (): void => {
    const at = position();
    if (at !== scrolled) travel = at > scrolled ? 1 : -1;
    scrolled = at;
    /** The end is the end, however much longer the rows there turn out: read before they are rendered. */
    const last = travel === 1 && at + length() >= extent() - 1;
    /** The end of the lines there are now: a page that adds more as the end is reached would else be run through. */
    const { count } = rows;
    update();
    if (last) toEnd(count);
  };
  const toEnd = (lines: number): void => aim(() => rows.offsetOf(Math.min(lines, rows.count)) - length());
  /**
   * The engine scrolls smoothly to the end as it was at the press, and the rows it passes make the list higher: it would stop far from the
   * end. Not a key of a field's, nor of a scroller in a row.
   */
  const onKeyDown = (event: KeyboardEvent): void => {
    const { key, altKey, metaKey, shiftKey, defaultPrevented } = event;
    const forward = !across ? 'ArrowDown' : back ? 'ArrowLeft' : 'ArrowRight';
    if (defaultPrevented || altKey || shiftKey || list === null || !(metaKey ? key === forward : key === 'End')) return;
    for (let at = event.composedPath()[0] as HTMLElement; at !== host; at = at.parentElement ?? ((at.getRootNode() as ShadowRoot).host as HTMLElement)) {
      const scrolls = across ? at.scrollWidth > at.clientWidth : at.scrollHeight > at.clientHeight;
      if (at.isContentEditable || at.matches('input,textarea,select') || (scrolls && /auto|scroll/.test(win.getComputedStyle(at)[across ? 'overflowX' : 'overflowY']))) return;
    }
    event.preventDefault();
    travel = 1;
    toEnd(rows.count);
  };
  /** Not at once: while focus goes, the row it leaves must stand. */
  const onFocus = (): void => soon(true);

  let turning = 0;
  const onUser = (): void => win.cancelAnimationFrame(turning);
  /**
   * Scrolls until the view begins at `goal`: each turn the rows around it are truer. The rows there are rendered first and the scroll is
   * written from where they are laid out. The user's own scroll ends it.
   */
  const aim = (goal: () => number): void => {
    win.cancelAnimationFrame(turning);
    const turn = (left: number): void => {
      const before = position();
      travel = 0;
      space(true);
      update(goal());
      space(true);
      go(goal() - viewTop());
      if (left > 0 && (left === TURNS || Math.abs(position() - before) > 0.5)) turning = win.requestAnimationFrame(() => turn(left - 1));
    };
    turn(TURNS);
  };

  changes.observe(host, { childList: true });
  track();
  resized?.observe(host);
  host.addEventListener('scroll', onScroll);
  host.addEventListener('keydown', onKeyDown);
  for (const type of ['focusin', 'focusout']) host.addEventListener(type, onFocus);
  for (const type of ['wheel', 'touchmove']) host.addEventListener(type, onUser, { passive: true });
  /** A task after connect, so the page's listener is there for the first event. */
  const first = win.setTimeout(() => {
    started = true;
    update();
  }, 0);
  /** Later than any framework's first render. */
  const look = __DEV__ ? win.setTimeout(() => warn(host, list, rows.total(), now, length() >= extent()), 1000) : 0;

  return {
    range: () => ({ ...now }),
    refresh: () => {
      const next = said();
      items = wanted();
      const count = linesOf(items);
      if (next.estimate !== how.estimate || next.overscan !== how.overscan) rows = createVirtualRange({ count, ...(how = next) });
      else relines(count);
      space();
      update();
    },
    splice: (at, removed, added) => {
      /** Records not told yet are of this very task: the page rendered before it called, and its rows have the new numbers. */
      const rendered = hear();
      const from = viewTop();
      const line = rows.indexAt(from);
      const seen = line * per;
      const into = from - rows.offsetOf(line);
      const before = items;
      const place = Math.max(0, Math.min(before, Math.trunc(at) || 0));
      const gone = Math.min(before - place, Math.max(0, removed));
      items = before - gone + Math.max(0, added);
      /** A list keeps each row's size; a grid's lines are of one height, and only their number changes. */
      if (per === 1) rows.splice(place, removed, added);
      else relines(linesOf(items));
      const by = items - before;
      if (!rendered) {
        const earlier = renumber;
        renumber = (old) => {
          const index = earlier === null ? old : earlier(old);
          if (index < place) return index;
          return index < place + gone ? -1 : index + by;
        };
        win.clearTimeout(late);
        late = win.setTimeout(track, LATE);
      }
      anew = true;
      host.setAttribute('count', String(items));
      /** At the very top new rows are seen; further down the row seen first stays where it was, and where it went the one after it. */
      if (from > 0 && place <= seen && items > 0) {
        const held = seen >= place + gone;
        const index = held ? seen + by : Math.min(place, items - 1);
        aim(() => rows.offsetOf(lineOf(index)) + (held ? into : 0));
      } else update();
    },
    scrollToIndex: (index, block) => {
      if (items === 0 || list === null) return;
      const target = lineOf(Math.max(0, Math.min(items - 1, Math.trunc(index) || 0)));
      aim(() => {
        const room = length() - (rows.offsetOf(target + 1) - rows.offsetOf(target));
        return rows.offsetOf(target) - (block === 'start' ? 0 : block === 'center' ? room / 2 : room);
      });
    },
    release: () => {
      for (const timer of [first, still, look, late]) win.clearTimeout(timer);
      win.cancelAnimationFrame(turning);
      win.cancelAnimationFrame(frame);
      resized?.disconnect();
      changes.disconnect();
      numbers.disconnect();
      host.removeEventListener('scroll', onScroll);
      host.removeEventListener('keydown', onKeyDown);
      for (const type of ['focusin', 'focusout']) host.removeEventListener(type, onFocus);
      for (const type of ['wheel', 'touchmove']) host.removeEventListener(type, onUser);
      unreach();
      lent.undo(host, 'data-vera-virtual-axis');
      giveBack();
    },
  };
};

/** Development: what keeps it from working. Each code is named literally at its call. */
const warn = (host: Element, list: Element | null, total: number, { start, end }: VirtualListRange, unbounded: boolean): void => {
  const subject = `<${host.localName}>`;
  if (list === null) console.warn(diagnostic('virtual-list', subject, 'virtual-list-no-list', __DEV__ && PROSE['virtual-list-no-list']()));
  else if (end > start && list.querySelector(':scope > [data-index]') === null) console.warn(diagnostic('virtual-list', subject, 'virtual-list-no-rows', __DEV__ && PROSE['virtual-list-no-rows']()));
  if (total > HIGHEST) console.warn(diagnostic('virtual-list', subject, 'virtual-list-too-high', __DEV__ && PROSE['virtual-list-too-high'](String(Math.round(total)))));
  else if (end - start > 200 && unbounded) console.warn(diagnostic('virtual-list', subject, 'virtual-list-no-height', __DEV__ && PROSE['virtual-list-no-height']()));
};

/** The setup: no render (the rows are the page's). One effect, before paint, adopts the rules and serves the list; another hears the attributes. */
export const setup = (host: VirtualListHost) => {
  host.setAttribute('data-vera-virtual-list', '');
  if (isServer()) return undefined;
  /** An accessor of its own: one in `methods` is read once, as the class is made. */
  if (!Object.hasOwn(host, 'range')) Object.defineProperty(host, 'range', { get: () => host._$virtualList$?.range() ?? { ...NONE }, configurable: true });
  effect(
    () => {
      /** Read here, so that a change of either serves it anew: `serve` takes them once. */
      const { orientation, columns } = host;
      if (host.ownerDocument.defaultView === null) return undefined;
      adoptOwnSheet(host, SHEET, RULES);
      const served = serve(host, orientation, columns);
      host._$virtualList$ = served;
      return () => {
        served.release();
        host._$virtualList$ = undefined;
      };
    },
    { timing: 'layout' },
  );
  let heard = '';
  effect(
    () => {
      const said = `${host.count} ${host.estimate} ${host.overscan}`;
      if (heard !== '' && heard !== said) host._$virtualList$?.refresh();
      heard = said;
    },
    { timing: 'layout' },
  );
  return undefined;
};
