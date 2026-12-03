/**
 * **<vera-sortable-list>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's own `<ul>` or `<ol>`, put in order by its user. Every listener is on the host, so items added later work
 * and nothing is kept per item. While an item is held the DOM does not change: the held row and the ones standing aside
 * are moved by `translate`, whether a pointer or the keys move it, and the DOM changes once, at the end. A press on a
 * handle is read from its `click`, never its `keydown`: a screen reader's press often sends only the first.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { announce } from '@vera-hooks/announce';
import { PROSE } from './diagnostics.js';
import { asideOf, offsetAt, placeAt } from './sortable-list/place.js';
import type { Row } from './sortable-list/place.js';
import { scrollersOf, scrollStep } from './sortable-list/scroll.js';
import { LOOK, SHEET } from './sortable-list/sheet.js';
import { fill, nameOf, WORDS } from './sortable-list/words.js';
import type { Message } from './sortable-list/words.js';
import type { SortableChangeDetail, SortableReason } from './types.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. The list in it is the author's. */
export const options = { tag: 'vera-sortable-list', ownsChildren: true } as const;

/** A button of the author's that can be pressed. Written out, since jsdom's selector engine refuses an `:is()` before a `:not()`. */
const enabled = (part: string): string => `button[data-vera-part="${part}"]:not(:disabled,[aria-disabled="true"])`;
const HANDLE = enabled('handle');
const STEP = `${enabled('earlier')},${enabled('later')}`;
/** How far a pressed pointer goes before it is a drag, in pixels; less is a press. */
const THRESHOLD = 5;
/** How long a dropped row takes to settle, in milliseconds. */
const SETTLE = 160;
/** How long the page has, after it canceled the event, to move the item itself before it counts as refused, in milliseconds. */
const PATIENCE = 1000;

/** A pointer down on a handle, until it is up. */
type Press = { handle: HTMLElement; item: HTMLElement; id: number; startX: number; startY: number; y: number };

/** An item being held. */
type Move = {
  /** `pointer` is a drag; `keyboard` is an item picked up by a press, whatever made the press. */
  by: SortableReason;
  handle: HTMLElement;
  item: HTMLElement;
  list: Element;
  rows: Row[];
  from: number;
  to: number;
  /** How far the held row is from its own place. */
  offset: number;
  /** The list's top in the window when the rows were read. */
  top: number;
  scrollers: Element[];
  /** The last frame's time, for a speed that does not follow the frame rate. */
  time: number;
};

const listOf = (host: Element): Element | null => host.querySelector(':scope > ul, :scope > ol');

/** An item the reader can see; jsdom has no `checkVisibility`. */
const shown = (item: HTMLElement): boolean => !item.hidden && (typeof item.checkVisibility !== 'function' || item.checkVisibility());

/** The list's shown items and their boxes. */
const readRows = (list: Element): Row[] => {
  const rows: Row[] = [];
  let index = -1;
  for (const child of list.children) {
    if (child.localName !== 'li') continue;
    index++;
    const item = child as HTMLElement;
    if (!shown(item)) continue;
    const { top, bottom } = item.getBoundingClientRect();
    rows.push({ item, index, top, bottom, aside: 0, own: item.style.translate });
  }
  return rows;
};

const setTranslate = (row: Row, y: number): void => {
  row.item.style.translate = y === 0 ? row.own : `0 ${y}px`;
  if (row.item.getAttribute('style') === '') row.item.removeAttribute('style');
};

/** The author's item that holds `node`, or null outside this host's own list. */
const itemAround = (host: Element, node: Element): HTMLElement | null => {
  const list = listOf(host);
  let at: Element | null = node;
  while (at !== null && at.parentElement !== list) at = at.parentElement;
  return at !== null && list !== null && at.localName === 'li' ? (at as HTMLElement) : null;
};

/**
 * The first element along an event's path that matches and is this host's own: a press may land in a shadow root inside
 * a button (an icon's), and a list inside an item is that list's.
 */
const pressed = (host: Element, event: Event, selector: string): HTMLElement | null => {
  for (const node of event.composedPath()) {
    if (node === host) return null;
    if ((node as Node).nodeType === 1 && (node as Element).matches(selector))
      return (node as Element).closest('[data-vera-sortable-list]') === host ? (node as HTMLElement) : null;
  }
  return null;
};

/** The item of this host's own list that an event happened in. */
const itemOf = (host: Element, event: Event): HTMLElement | null => {
  const list = listOf(host);
  for (const node of event.composedPath()) {
    if (node === host) return null;
    if (list !== null && (node as Element).parentElement === list && (node as Element).localName === 'li') return node as HTMLElement;
  }
  return null;
};

/** Development: what keeps the list from working, or from being heard. Each code is named literally at its call. */
const warn = (host: Element): void => {
  const subject = '<vera-sortable-list>';
  const list = listOf(host);
  if (list === null) {
    console.warn(diagnostic('sortable-list', subject, 'sortable-list-no-list', __DEV__ && PROSE['sortable-list-no-list']()));
    return;
  }
  const controls = [...list.querySelectorAll('button:is([data-vera-part="handle"],[data-vera-part="earlier"],[data-vera-part="later"])')].filter(
    (control) => control.closest('[data-vera-sortable-list]') === host,
  );
  if (controls.length === 0 && list.querySelector(':scope > li') !== null)
    console.warn(diagnostic('sortable-list', subject, 'sortable-list-no-handle', __DEV__ && PROSE['sortable-list-no-handle']()));
  const nameless = controls.find(
    (control) => !control.getAttribute('aria-label') && !control.hasAttribute('aria-labelledby') && !control.getAttribute('title') && !control.textContent?.trim() && control.querySelector('[aria-label],[alt]') === null,
  );
  if (nameless !== undefined)
    console.warn(diagnostic('sortable-list', subject, 'sortable-list-no-name', __DEV__ && PROSE['sortable-list-no-name'](String(nameless.getAttribute('data-vera-part')))));
};

export const setup = (host: HTMLElement) => {
  host.setAttribute('data-vera-sortable-list', '');
  if (isServer()) return;
  effect(() => adoptOwnSheet(host, SHEET, LOOK), { timing: 'layout' });

  effect(() => {
    const doc = host.ownerDocument;
    /** The host's own window, so a listener's `instanceof` reads its realm's classes. */
    const win = doc.defaultView as (Window & typeof globalThis) | null;
    if (win === null) return undefined;

    /** The list whose `role` is ours. */
    let marked: Element | null = null;
    const unmark = (): void => {
      if (marked?.getAttribute('role') === 'list') marked.removeAttribute('role');
      marked = null;
    };
    /** WebKit drops a list's role where a sheet takes its bullets away, and ours does. An author's role stays. */
    const mark = (): void => {
      const list = listOf(host);
      if (list === marked) return;
      unmark();
      if (list === null || list.localName !== 'ul' || list.hasAttribute('role')) return;
      list.setAttribute('role', 'list');
      marked = list;
    };
    mark();
    /** A framework may render the list after the element, or swap it. */
    const lists = new win.MutationObserver(mark);
    lists.observe(host, { childList: true });

    let press: Press | null = null;
    let move: Move | null = null;
    let frame = 0;
    /** Ends the wait for a page that moves the item itself. */
    let unwait = (): void => {};
    /** Development: said once. */
    let toldFlat = false;
    /** A drag ended, and the click its release makes is not a press. */
    let dragged = false;

    const say = (message: Message, item: Element, control: Element, place: number, count: number): void => {
      const text = host.getAttribute(message) ?? WORDS[message];
      /** One key: a burst of moves says its last. */
      if (text !== '') announce(host, fill(text, nameOf(item, control), place + 1, count), { key: 'vera-sortable-list' });
    };

    /** The rows changed under a held item: their boxes are stale, so it is let go. */
    const observer = new win.MutationObserver(() => {
      dragged = press !== null;
      if (move !== null) cancel(false);
      release();
    });

    /** The held row goes to `offset`, over `to`, and each row between stands aside. Writes only. */
    const place = (held: Move, to: number, offset: number): void => {
      const { rows, from } = held;
      if (to !== held.to)
        rows.forEach((row, at) => {
          const aside = asideOf(rows, from, to, at);
          if (at === from || aside === row.aside) return;
          row.aside = aside;
          setTranslate(row, aside);
        });
      if (offset !== held.offset) setTranslate(rows[from], offset);
      held.to = to;
      held.offset = offset;
    };

    /** Picks the item up. Everything is read before anything is written. */
    const begin = (handle: HTMLElement, item: HTMLElement, by: SortableReason): Move | null => {
      unwait();
      const list = listOf(host);
      if (list === null || item.parentElement !== list) return null;
      const rows = readRows(list);
      const from = rows.findIndex((row) => row.item === item);
      if (from === -1) return null;
      const { top } = list.getBoundingClientRect();
      const scrollers = by === 'pointer' ? scrollersOf(list) : [];
      if (__DEV__ && !toldFlat && rows.length > 1 && rows[0].bottom > rows[0].top && rows[1].top < (rows[0].top + rows[0].bottom) / 2) {
        toldFlat = true;
        console.warn(diagnostic('sortable-list', '<vera-sortable-list>', 'sortable-list-not-vertical', __DEV__ && PROSE['sortable-list-not-vertical']()));
      }
      host.setAttribute('data-vera-sorting', by);
      item.setAttribute('data-vera-lifted', '');
      observer.observe(list, { childList: true });
      move = { by, handle, item, list, rows, from, to: from, offset: 0, top, scrollers, time: 0 };
      return move;
    };

    /** Everything written while the item was held is taken back, so the DOM is the author's again. */
    const end = (): void => {
      if (move === null) return;
      observer.disconnect();
      /** First: without it no row has a transition, so none animates back. */
      host.removeAttribute('data-vera-sorting');
      move.item.removeAttribute('data-vera-lifted');
      for (const row of move.rows) if (row.aside !== 0 || row.item === move.item) setTranslate(row, 0);
      move = null;
      win.cancelAnimationFrame(frame);
      frame = 0;
    };

    /** The dropped row glides from where it was let go. */
    const settle = (item: HTMLElement, by: number): void => {
      if (Math.abs(by) < 1 || typeof item.animate !== 'function' || win.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
      item.animate([{ translate: `0 ${by}px` }, { translate: '0 0' }], { duration: SETTLE, easing: 'ease' });
    };

    const cancel = (keepFocus: boolean): void => {
      if (move === null) return;
      const { by, handle, item, list, offset } = move;
      end();
      /** Read again: the rows may have changed, which is one reason to be here. */
      const rows = readRows(list);
      const at = rows.findIndex((row) => row.item === item);
      if (at === -1) return;
      if (by === 'pointer') settle(item, offset);
      if (keepFocus) handle.focus({ preventScroll: true });
      say('canceled-message', item, handle, at, rows.length);
    };

    /**
     * The one place the DOM changes. Canceled, the page moves its own data, and its framework the item: at the list's
     * first change focus is given back if it was lost, and the item's place is said. With no change in `PATIENCE` it was
     * refused. Answers whether the item is now where it was let go.
     */
    const change = (list: Element, item: HTMLElement, control: HTMLElement, rows: Row[], from: number, to: number, reason: SortableReason): boolean => {
      unwait();
      control.focus({ preventScroll: true });
      if (to === from) {
        say('dropped-message', item, control, from, rows.length);
        return true;
      }
      const target = rows[to].item;
      const detail: SortableChangeDetail = { item, from: rows[from].index, to: rows[to].index, reason };
      const before = new win.CustomEvent('beforesortablechange', { detail, bubbles: true, cancelable: true });
      if (host.dispatchEvent(before)) {
        /** A listener may have changed the list. */
        if (item.parentNode !== list || target.parentNode !== list) return false;
        const next = to > from ? target.nextSibling : target;
        /** `moveBefore` keeps an iframe, a playing video and focus; where an engine lacks it, focus is given back. */
        const mover = list as Element & { moveBefore?: (node: Node, child: Node | null) => void };
        if (typeof mover.moveBefore === 'function') mover.moveBefore(item, next);
        else list.insertBefore(item, next);
        control.focus({ preventScroll: true });
        say('dropped-message', item, control, to, rows.length);
        host.dispatchEvent(new win.CustomEvent('sortablechange', { detail, bubbles: true }));
        return true;
      }
      const tell = (): void => {
        unwait();
        if (!item.isConnected || item.parentElement === null) return;
        if (doc.activeElement === null || doc.activeElement === doc.body) control.focus({ preventScroll: true });
        const now = readRows(item.parentElement);
        const at = now.findIndex((row) => row.item === item);
        if (at !== -1) say(at === from ? 'canceled-message' : 'dropped-message', item, control, at, now.length);
      };
      const changes = new win.MutationObserver(tell);
      const timer = win.setTimeout(tell, PATIENCE);
      unwait = () => {
        changes.disconnect();
        win.clearTimeout(timer);
      };
      changes.observe(list, { childList: true });
      /** A page that moved it inside its listener is done already. */
      if (readRows(list).findIndex((row) => row.item === item) !== from) tell();
      return false;
    };

    const drop = (reason: SortableReason): void => {
      if (move === null) return;
      const { by, handle, item, list, rows, from, to, offset } = move;
      const rest = offsetAt(rows, from, to);
      end();
      if (change(list, item, handle, rows, from, to, reason) && by === 'pointer' && item.isConnected) settle(item, offset - rest);
    };

    /** Follows the pointer: every box is read, then the scroll and the rows are written. Answers whether it scrolled. */
    const follow = (held: Move, y: number, startY: number, elapsed: number): boolean => {
      const { rows, from, list } = held;
      const box = list.getBoundingClientRect();
      const step = elapsed === 0 ? null : scrollStep(held.scrollers, y, box, elapsed);
      /** The pointer's travel, less the list's own: it scrolls under the pointer. The row stays within the list. */
      const travel = y - startY - (box.top - (step?.by ?? 0) - held.top);
      const offset = Math.max(offsetAt(rows, from, 0), Math.min(offsetAt(rows, from, rows.length - 1), travel));
      /** `instant`: a page's smooth scrolling would still be under way at the next frame's read. */
      step?.scroller.scrollBy({ top: step.by, behavior: 'instant' });
      place(held, placeAt(rows, from, offset), offset);
      return step !== null;
    };
    const onFrame = (time: number): void => {
      frame = 0;
      if (move?.by !== 'pointer' || press === null) return;
      const scrolled = follow(move, press.y, press.startY, move.time === 0 ? 16 : Math.min(50, time - move.time));
      move.time = scrolled ? time : 0;
      /** It goes on scrolling under a pointer that stays still. */
      if (scrolled) draw();
    };
    const draw = (): void => {
      if (frame === 0) frame = win.requestAnimationFrame(onFrame);
    };

    const onPointerMove = (event: PointerEvent): void => {
      if (press === null || event.pointerId !== press.id) return;
      /** Released where the page could not hear it. */
      if (event.buttons === 0) return onPointerCancel(event);
      press.y = event.clientY;
      if (move?.by !== 'pointer') {
        if (Math.hypot(event.clientX - press.startX, event.clientY - press.startY) < THRESHOLD) return;
        /** A drag from an item picked up by a press starts over. */
        end();
        if (begin(press.handle, press.item, 'pointer') === null) return release();
        /** From here, not from the press: captured at once, a plain press may never become a click. */
        try {
          press.handle.setPointerCapture?.(event.pointerId);
        } catch {
          /* The pointer is gone already: the document hears the rest. */
        }
      }
      draw();
    };
    const onPointerUp = (event: PointerEvent): void => {
      if (press === null || event.pointerId !== press.id) return;
      const { startY } = press;
      release();
      if (move?.by !== 'pointer') return;
      dragged = true;
      /** The last move may not have had its frame. */
      follow(move, event.clientY, startY, 0);
      drop('pointer');
    };
    const onPointerCancel = (event: PointerEvent): void => {
      if (press === null || event.pointerId !== press.id) return;
      release();
      if (move?.by === 'pointer') cancel(true);
    };
    /** Only the handle's own: a touch begins captured by what is inside the handle, which loses it as the handle takes it. */
    const onLostCapture = (event: PointerEvent): void => {
      const at = event.composedPath()[0];
      if (at === press?.handle || at === doc) onPointerCancel(event);
    };
    /** Escape during a drag is the drag's: it does not also close the dialog around it. */
    const onDragKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || move?.by !== 'pointer') return;
      event.preventDefault();
      event.stopPropagation();
      dragged = true;
      release();
      cancel(true);
    };
    /** The page scrolled by a wheel while a row is held. */
    const onScroll = (): void => {
      if (move?.by === 'pointer') draw();
    };
    /** A long touch asks for a menu; a drag does not. */
    const onMenu = (event: Event): void => {
      if (move?.by === 'pointer') event.preventDefault();
    };
    /** On the document, and only while a pointer is down on a handle. */
    const release = (): void => {
      press = null;
      doc.removeEventListener('pointermove', onPointerMove);
      doc.removeEventListener('pointerup', onPointerUp);
      doc.removeEventListener('pointercancel', onPointerCancel);
      doc.removeEventListener('lostpointercapture', onLostCapture);
      doc.removeEventListener('keydown', onDragKey, true);
      doc.removeEventListener('scroll', onScroll, true);
      doc.removeEventListener('contextmenu', onMenu, true);
    };
    const onPointerDown = (event: PointerEvent): void => {
      dragged = false;
      /** A second finger changes nothing; Ctrl and a press is the Mac's menu. */
      if (press !== null || event.button !== 0 || !event.isPrimary || event.ctrlKey) return;
      const handle = pressed(host, event, HANDLE);
      const item = handle === null ? null : itemAround(host, handle);
      if (handle === null || item === null) return;
      press = { handle, item, id: event.pointerId, startX: event.clientX, startY: event.clientY, y: event.clientY };
      doc.addEventListener('pointermove', onPointerMove);
      doc.addEventListener('pointerup', onPointerUp);
      doc.addEventListener('pointercancel', onPointerCancel);
      doc.addEventListener('lostpointercapture', onLostCapture);
      doc.addEventListener('keydown', onDragKey, true);
      doc.addEventListener('scroll', onScroll, true);
      doc.addEventListener('contextmenu', onMenu, true);
    };

    /** The click a drag's release makes. One with `detail` 0 had no pointer, so it is the keyboard's and is kept. */
    const onClickFirst = (event: MouseEvent): void => {
      if (!dragged || event.detail === 0) return;
      dragged = false;
      event.preventDefault();
      event.stopPropagation();
    };
    const onClick = (event: MouseEvent): void => {
      if (event.defaultPrevented || move?.by === 'pointer') return;
      const reason: SortableReason = event.detail === 0 ? 'keyboard' : 'pointer';
      if (move !== null) {
        const item = itemOf(host, event);
        if (item === null) return;
        /** A press anywhere in a row is that row's place, not its link's or its button's. */
        event.preventDefault();
        const at = move.rows.findIndex((row) => row.item === item);
        /** The place as seen: a row that stands aside is one away from its own. */
        if (at !== -1 && at !== move.from) goTo(move, at + Math.sign(move.rows[at].aside));
        return drop(reason);
      }
      const handle = pressed(host, event, HANDLE);
      const control = handle ?? pressed(host, event, STEP);
      const item = control === null ? null : itemAround(host, control);
      if (control === null || item === null) return;
      /** A button in a form submits it, which is what it does with no script. */
      event.preventDefault();
      if (handle !== null) {
        const held = begin(handle, item, 'keyboard');
        if (held === null) return;
        /** WebKit does not focus a pressed button. */
        handle.focus({ preventScroll: true });
        return say('lifted-message', item, handle, held.from, held.rows.length);
      }
      const list = listOf(host) as Element;
      const rows = readRows(list);
      const from = rows.findIndex((row) => row.item === item);
      const to = from + (control.getAttribute('data-vera-part') === 'earlier' ? -1 : 1);
      if (from === -1) return;
      if (to < 0 || to >= rows.length) return say('moved-message', item, control, from, rows.length);
      change(list, item, control, rows, from, to, reason);
    };
    const goTo = (held: Move, to: number): void => place(held, to, offsetAt(held.rows, held.from, to));

    const onKeyDown = (event: KeyboardEvent): void => {
      const onHandle = pressed(host, event, HANDLE) !== null;
      /** A held Enter clicks again and again, which would pick up and drop by turns. */
      if (event.key === 'Enter' && event.repeat && onHandle) return event.preventDefault();
      if (move?.by !== 'keyboard' || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        return cancel(true);
      }
      if (!onHandle) return;
      const last = move.rows.length - 1;
      const places: Record<string, number | undefined> = { ArrowUp: move.to - 1, ArrowDown: move.to + 1, Home: 0, End: last };
      const to = places[event.key];
      if (to === undefined) return;
      event.preventDefault();
      if (to < 0 || to > last) return;
      goTo(move, to);
      move.item.scrollIntoView?.({ block: 'nearest' });
      say('moved-message', move.item, move.handle, to, last + 1);
    };

    /** A press on a row while an item is held moves no focus: leaving the list is what cancels. */
    const onMouseDown = (event: MouseEvent): void => {
      if (move?.by === 'keyboard' && itemOf(host, event) !== null) event.preventDefault();
    };
    /** Focus left the list with an item held: it goes back. A window that lost focus keeps its `activeElement`. */
    const onFocusOut = (event: FocusEvent): void => {
      if (move?.by !== 'keyboard') return;
      const active = event.relatedTarget ?? (host.getRootNode() as Document | ShadowRoot).activeElement;
      if (active === null || !host.contains(active as Node)) cancel(false);
    };
    /** An image in a handle would start the browser's own drag. */
    const onDragStart = (event: Event): void => {
      if (pressed(host, event, HANDLE) !== null) event.preventDefault();
    };

    host.addEventListener('pointerdown', onPointerDown);
    host.addEventListener('click', onClickFirst, true);
    host.addEventListener('click', onClick);
    host.addEventListener('keydown', onKeyDown);
    host.addEventListener('mousedown', onMouseDown);
    host.addEventListener('focusout', onFocusOut);
    host.addEventListener('dragstart', onDragStart);

    /** A task after connect, so a framework that fills the list after the element has run. */
    const warning = __DEV__ ? win.setTimeout(() => warn(host), 0) : 0;

    return () => {
      win.clearTimeout(warning);
      unwait();
      lists.disconnect();
      release();
      end();
      host.removeEventListener('pointerdown', onPointerDown);
      host.removeEventListener('click', onClickFirst, true);
      host.removeEventListener('click', onClick);
      host.removeEventListener('keydown', onKeyDown);
      host.removeEventListener('mousedown', onMouseDown);
      host.removeEventListener('focusout', onFocusOut);
      host.removeEventListener('dragstart', onDragStart);
      unmark();
    };
  });
};
