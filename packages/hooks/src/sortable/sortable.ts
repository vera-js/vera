/**
 * **Items of a list, or of several, put in order by their user**, by drag, by keys and by press, for the component that has
 * the lists: it says what is moved aloud and dispatches its own events.
 *
 * Every listener is on the host, so items added later work and nothing is kept per item. While an item is held the DOM
 * does not change: the held row and the ones standing aside are moved by `translate`, whether a pointer or the keys move
 * it, and the DOM changes once, at the end. A press on a handle is read from its `click`, never its `keydown`: a screen
 * reader's press often sends only the first.
 */
import { asideOf, offsetAt, offsetIn, placeAt, placeIn, roomFor, zoneAt } from './place.js';
import type { Row, Zone } from './place.js';
import { scrollersOf, scrollStep } from './scroll.js';
import type { SortableChange, SortableOptions, SortablePlace, SortableReason } from './types.js';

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
type Press = { handle: HTMLElement; item: HTMLElement; id: number; startX: number; startY: number; x: number; y: number };

/** An item being held. */
type Move = {
  /** `pointer` is a drag; `keyboard` is an item picked up by a press, whatever made the press. */
  by: SortableReason;
  handle: HTMLElement;
  item: HTMLElement;
  /** Every list, its own among them. */
  zones: Zone[];
  home: number;
  from: number;
  /** The list it is over, and the place there. */
  at: number;
  to: number;
  /** How far the held row is from its own place. */
  x: number;
  y: number;
  /** The list under the pointer that takes nothing. */
  refused: Element | null;
  /** The last frame's time, for a speed that does not follow the frame rate. */
  time: number;
};

/** An item the reader can see; jsdom has no `checkVisibility`. */
const shown = (item: HTMLElement): boolean => !item.hidden && (typeof item.checkVisibility !== 'function' || item.checkVisibility());

/** The list's shown items and their boxes. */
const readRows = (list: Element): Row[] => {
  const rows: Row[] = [];
  let index = -1;
  for (const child of list.children) {
    /** The author's "nothing here" row is no item and no place. */
    if (child.localName !== 'li' || child.getAttribute('data-vera-part') === 'empty') continue;
    index++;
    const item = child as HTMLElement;
    if (!shown(item)) continue;
    const { top, bottom } = item.getBoundingClientRect();
    rows.push({ item, index, top, bottom, aside: 0, own: item.style.translate });
  }
  return rows;
};

const setTranslate = (row: Row, x: number, y: number): void => {
  row.item.style.translate = x === 0 && y === 0 ? row.own : `${x === 0 ? 0 : `${x}px`} ${y}px`;
  if (row.item.getAttribute('style') === '') row.item.removeAttribute('style');
};

/** On every host this serves, whatever its element: a list in a card of a board is its own, and its handles are not the board's. */
const MARK = 'data-vera-sortable';

/** Serves `host`. Answers the release. */
export const sortable = (host: HTMLElement, options: SortableOptions): (() => void) => {
  const { lists, say } = options;
  const doc = host.ownerDocument;
  const win = doc.defaultView as (Window & typeof globalThis) | null;
  if (win === null) return () => {};

  /** The author's item that holds `node`, or null outside this host's own lists. */
  const itemAround = (node: Element): HTMLElement | null => {
    const within = lists();
    let at: Element | null = node;
    while (at !== null && (at.parentElement === null || !within.includes(at.parentElement))) at = at.parentElement;
    return at !== null && at.localName === 'li' ? (at as HTMLElement) : null;
  };

  /**
   * The first element along an event's path that matches and is this host's own: a press may land in a shadow root inside
   * a button (an icon's), and a list inside an item is that list's.
   */
  const pressed = (event: Event, selector: string): HTMLElement | null => {
    for (const node of event.composedPath()) {
      if (node === host) return null;
      if ((node as Node).nodeType === 1 && (node as Element).matches(selector))
        return (node as Element).closest(`[${MARK}]`) === host ? (node as HTMLElement) : null;
    }
    return null;
  };

  /** The item of this host's own lists that an event happened in, and the list, which may be pressed beside its items. */
  const spotOf = (event: Event): { item: HTMLElement | null; list: Element } | null => {
    const within = lists();
    let item: HTMLElement | null = null;
    for (const node of event.composedPath()) {
      /** First: the host may be its own list. */
      if (within.includes(node as Element)) return { item, list: node as Element };
      if (node === host) return null;
      item = (node as Element).localName === 'li' ? (node as HTMLElement) : null;
    }
    return null;
  };

  /** Beside the items of a list is a place (its end), but not where the list is the only one. */
  const isPlace = (spot: ReturnType<typeof spotOf>): spot is NonNullable<typeof spot> => spot !== null && (spot.item !== null || lists().length > 1);

  let press: Press | null = null;
  let move: Move | null = null;
  let frame = 0;
  /** Ends the wait for a page that moves the item itself. */
  let unwait = (): void => {};
  /** A drag ended, and the click its release makes is not a press. */
  let dragged = false;

  /** The rows changed under a held item: their boxes are stale, so it is let go. */
  const observer = new win.MutationObserver(() => {
    dragged = press !== null;
    if (move !== null) cancel(false);
    release();
  });

  /** Where each list is now: one may have scrolled, or the page. */
  const measure = (held: Move): void => {
    for (const zone of held.zones) {
      const { list } = zone;
      zone.box = list.getBoundingClientRect();
      /** A list that scrolls itself stays where it is, and its rows go. */
      zone.dx = zone.box.left - list.scrollLeft - zone.left;
      zone.dy = zone.box.top - list.scrollTop - zone.top;
    }
  };
  /** How many items the list has with the held one in it. */
  const countIn = (held: Move, at: number): number => held.zones[at].rows.length + (at === held.home ? 0 : 1);
  /** How far from its own place the held row stands in place `to` of the list `at`. */
  const restAt = (held: Move, at: number, to: number): { x: number; y: number } => {
    const home = held.zones[held.home];
    return at === held.home ? { x: 0, y: offsetAt(home.rows, held.from, to) } : offsetIn(held.zones[at], home, held.from, to);
  };

  /** The held row goes to `x` and `y`, over place `to` of the list `at`, and the rows there stand aside. Writes only. */
  const place = (held: Move, at: number, to: number, x: number, y: number): void => {
    const { zones, home, from } = held;
    if (at !== held.at || to !== held.to)
      zones.forEach(({ rows }, zone) => {
        /** Its own list closes behind it once it is over another. */
        const asideFor = (i: number): number => {
          if (zone === home) return asideOf(rows, from, at === home ? to : rows.length - 1, i);
          return zone === at && i >= to ? roomFor(zones[at], zones[home], from) : 0;
        };
        rows.forEach((row, i) => {
          const aside = asideFor(i);
          if ((zone === home && i === from) || aside === row.aside) return;
          row.aside = aside;
          setTranslate(row, 0, aside);
        });
      });
    if (x !== held.x || y !== held.y) setTranslate(zones[home].rows[from], x, y);
    Object.assign(held, { at, to, x, y });
  };

  /** Picks the item up. Everything is read before anything is written. */
  const begin = (handle: HTMLElement, item: HTMLElement, by: SortableReason): Move | null => {
    unwait();
    const all = lists();
    const home = all.indexOf(item.parentElement as Element);
    if (home === -1) return null;
    const pointer = by === 'pointer';
    const zones = all.map((list): Zone => {
      const box = list.getBoundingClientRect();
      const closed = list !== item.parentElement && options.takes?.(list) === false;
      return {
        list,
        rows: readRows(list),
        closed,
        left: box.left - list.scrollLeft,
        top: box.top - list.scrollTop,
        height: list.scrollHeight,
        box,
        dx: 0,
        dy: 0,
        scrollers: pointer ? scrollersOf(list, 'y') : [],
        across: pointer && all.length > 1 ? scrollersOf(list, 'x') : [],
      };
    });
    const { rows } = zones[home];
    const from = rows.findIndex((row) => row.item === item);
    if (from === -1) return null;
    if (__DEV__ && rows.length > 1 && rows[0].bottom > rows[0].top && rows[1].top < (rows[0].top + rows[0].bottom) / 2) options.flat?.();
    host.setAttribute('data-vera-sorting', by);
    item.setAttribute('data-vera-lifted', '');
    /** Its state, to a screen reader on the handle and not only in the words said; the author's own value comes back at the end. */
    was = handle.getAttribute('aria-pressed');
    handle.setAttribute('aria-pressed', 'true');
    for (const { list } of zones) observer.observe(list, { childList: true });
    move = { by, handle, item, zones, home, from, at: home, to: from, x: 0, y: 0, refused: null, time: 0 };
    return move;
  };

  /** The handle's own `aria-pressed` before it was held. */
  let was: string | null = null;
  /** Everything written while the item was held is taken back, so the DOM is the author's again. */
  const end = (): void => {
    if (move === null) return;
    observer.disconnect();
    /** First: without it no row has a transition, so none animates back. */
    host.removeAttribute('data-vera-sorting');
    move.item.removeAttribute('data-vera-lifted');
    if (was === null) move.handle.removeAttribute('aria-pressed');
    else move.handle.setAttribute('aria-pressed', was);
    for (const { rows } of move.zones) for (const row of rows) if (row.aside !== 0 || row.item === move.item) setTranslate(row, 0, 0);
    /** A reveal still waiting on a shift is for a place that is gone. */
    revealed++;
    move = null;
    win.cancelAnimationFrame(frame);
    frame = 0;
  };

  /** The dropped row glides from where it was let go. */
  const settle = (item: HTMLElement, x: number, y: number): void => {
    if (Math.hypot(x, y) < 1 || typeof item.animate !== 'function' || win.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    item.animate([{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: SETTLE, easing: 'ease' });
  };

  /** Counts the keys' reveals: one waiting on a shift is stale once a later key or the end has come. */
  let revealed = 0;
  /**
   * The place a key moved to, brought into view where it will rest. A row standing aside is read where its shift has
   * carried it so far, and scrolling to that scrolled every scroller around it, the board too, for a place that ends in
   * view: a tall card taken by the keys to the end of another column, at a person's pace, scrolled the board its whole
   * overflow (83 px in its browser row, on all three engines). So the reveal waits for the row's own shift to end: its
   * transition of `translate`, and no other animation of the row's, since the page's own may never end (a card that pulses).
   */
  const reveal = (node: Element): void => {
    const ticket = ++revealed;
    const now = (): void => {
      if (ticket === revealed) node.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    };
    /** Read by its property, so an engine without the `CSSTransition` global still finds it. */
    const shifting = (typeof node.getAnimations === 'function' ? node.getAnimations() : []).filter(
      (each) => (each as CSSTransition).transitionProperty === 'translate',
    );
    if (shifting.length === 0) return now();
    /** A shift a later key replaces is canceled, and that key has its own reveal. */
    void Promise.all(shifting.map((each) => each.finished)).then(now, now);
  };

  const cancel = (keepFocus: boolean): void => {
    if (move === null) return;
    const { by, handle, item, zones, home, x, y, refused } = move;
    const { list } = zones[home];
    end();
    /** Read again: the rows may have changed, which is one reason to be here. */
    const rows = readRows(list);
    const at = rows.findIndex((row) => row.item === item);
    if (at === -1) return;
    if (by === 'pointer') settle(item, x, y);
    if (keepFocus) handle.focus({ preventScroll: true });
    if (refused === null) say('canceled', item, handle, at, rows.length, list);
    else say('refused', item, handle, at, rows.length, refused);
  };

  /**
   * The one place the DOM changes. Canceled, the page moves its own data, and its framework the item: at the lists'
   * first change focus is given back if it was lost, and the item's place is said. With no change in `PATIENCE` it was
   * refused. Answers whether the item is now where it was let go.
   */
  const change = (item: HTMLElement, control: HTMLElement, home: Zone, from: number, zone: Zone, to: number, reason: SortableReason): boolean => {
    unwait();
    control.focus({ preventScroll: true });
    const same = zone === home;
    const { list, rows } = zone;
    if (same && to === from) {
      say('dropped', item, control, from, rows.length, list);
      return true;
    }
    /** The row whose place it takes; past the last row of another list there is none. */
    const target = rows[to] as Row | undefined;
    const last = rows[rows.length - 1] as Row | undefined;
    const place = (index: number, within: Element): SortablePlace => ({ list: within, index });
    const detail: SortableChange = { item, from: place(home.rows[from].index, home.list), to: place(target?.index ?? (last?.index ?? -1) + 1, list), reason };
    if (options.before(detail)) {
      /** A listener may have changed the lists. */
      const near = target ?? last;
      if (item.parentNode !== home.list || (near !== undefined && near.item.parentNode !== list)) return false;
      const next = target === undefined ? (last?.item.nextSibling ?? null) : same && to > from ? target.item.nextSibling : target.item;
      /** `moveBefore` keeps an iframe, a playing video and focus; where an engine lacks it, focus is given back. */
      const mover = list as Element & { moveBefore?: (node: Node, child: Node | null) => void };
      if (typeof mover.moveBefore === 'function') mover.moveBefore(item, next);
      else list.insertBefore(item, next);
      control.focus({ preventScroll: true });
      say('dropped', item, control, to, rows.length + (same ? 0 : 1), list);
      options.after(detail);
      return true;
    }
    const tell = (last: boolean): void => {
      /** A framework may make an item anew in another list: the one with its id is it. */
      const again = item.isConnected || item.id === '' ? null : (host.getRootNode() as Document | ShadowRoot).getElementById(item.id);
      const moved = item.isConnected ? item : again;
      const now = moved?.parentElement ?? null;
      /** Taken out and not there again yet. */
      if ((moved === null || now === null) && !last) return;
      unwait();
      if (moved === null || now === null) return;
      const button = moved === item ? control : (moved.querySelector<HTMLElement>(HANDLE) ?? control);
      if (doc.activeElement === null || doc.activeElement === doc.body) button.focus({ preventScroll: true });
      const shownNow = readRows(now);
      const at = shownNow.findIndex((row) => row.item === moved);
      if (at !== -1) say(now === home.list && at === from ? 'canceled' : 'dropped', moved, button, at, shownNow.length, now);
    };
    const changes = new win.MutationObserver(() => tell(false));
    const timer = win.setTimeout(() => tell(true), PATIENCE);
    unwait = () => {
      changes.disconnect();
      win.clearTimeout(timer);
    };
    for (const each of new Set([home.list, list])) changes.observe(each, { childList: true });
    /** A page that moved it inside its listener is done already. */
    if (item.parentElement !== home.list || readRows(home.list).findIndex((row) => row.item === item) !== from) tell(false);
    return false;
  };

  const drop = (reason: SortableReason): void => {
    if (move === null) return;
    const { by, handle, item, zones, home, from, at, to, x, y, refused } = move;
    if (refused !== null) return cancel(true);
    const rest = restAt(move, at, to);
    end();
    if (change(item, handle, zones[home], from, zones[at], to, reason) && by === 'pointer' && item.isConnected) settle(item, x - rest.x, y - rest.y);
  };

  /** Follows the pointer: every box is read, then the scrolling and the rows are written. Answers whether it scrolled. */
  const follow = (held: Move, x: number, y: number, startX: number, startY: number, elapsed: number): boolean => {
    const { zones, from } = held;
    measure(held);
    const home = zones[held.home];
    const { rows } = home;
    const over = zoneAt(zones, x, y);
    const zone = zones[over];
    /** The ends of the rows: past the box of a list that scrolls itself. */
    const own = zone.scrollers.includes(zone.list);
    const first = zone.box.top - (own ? zone.list.scrollTop : 0);
    /** As high as it was at the start: the held card, past its end, makes it higher without end. A card of another list needs its room. */
    const last = own ? first + zone.height + (over === held.home ? 0 : roomFor(zone, home, from)) : zone.box.bottom;
    const down = elapsed === 0 ? null : scrollStep(zone.scrollers, 'y', y, first, last, elapsed);
    const across =
      elapsed === 0 || zones.length === 1
        ? null
        : scrollStep(zone.across, 'x', x, Math.min(...zones.map(({ box }) => box.left)), Math.max(...zones.map(({ box }) => box.right)), elapsed);
    /** What is about to scroll goes under the pointer, with every list it scrolls. Not `contains`: a scroller may be outside a shadow root. */
    for (const each of zones) {
      if (down !== null && each.scrollers.includes(down.scroller)) each.dy -= down.by;
      if (across !== null && each.across.includes(across.scroller)) each.dx -= across.by;
    }
    /** The pointer's travel, less the own list's. */
    let moved = { x: x - startX - home.dx, y: y - startY - home.dy };
    /** Alone, the row stays within its list. */
    if (zones.length === 1) moved = { x: 0, y: Math.max(offsetAt(rows, from, 0), Math.min(offsetAt(rows, from, rows.length - 1), moved.y)) };
    /** `instant`: a page's smooth scrolling would still be under way at the next frame's read. */
    down?.scroller.scrollBy({ top: down.by, behavior: 'instant' });
    across?.scroller.scrollBy({ left: across.by, behavior: 'instant' });
    held.refused = zone.closed ? zone.list : null;
    if (zone.closed) place(held, held.home, from, moved.x, moved.y);
    else if (over === held.home) place(held, over, placeAt(rows, from, moved.y), moved.x, moved.y);
    else place(held, over, placeIn(zone, (rows[from].top + rows[from].bottom) / 2 + home.dy + moved.y), moved.x, moved.y);
    return down !== null || across !== null;
  };
  const onFrame = (time: number): void => {
    frame = 0;
    if (move?.by !== 'pointer' || press === null) return;
    const scrolled = follow(move, press.x, press.y, press.startX, press.startY, move.time === 0 ? 16 : Math.min(50, time - move.time));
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
    press.x = event.clientX;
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
    const { startX, startY } = press;
    release();
    if (move?.by !== 'pointer') return;
    dragged = true;
    /** The last move may not have had its frame. */
    follow(move, event.clientX, event.clientY, startX, startY, 0);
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
    const handle = pressed(event, HANDLE);
    const item = handle === null ? null : itemAround(handle);
    if (handle === null || item === null) return;
    press = { handle, item, id: event.pointerId, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY };
    doc.addEventListener('pointermove', onPointerMove);
    doc.addEventListener('pointerup', onPointerUp);
    doc.addEventListener('pointercancel', onPointerCancel);
    doc.addEventListener('lostpointercapture', onLostCapture);
    doc.addEventListener('keydown', onDragKey, true);
    doc.addEventListener('scroll', onScroll, true);
    doc.addEventListener('contextmenu', onMenu, true);
  };

  /** The first press after a native drag is a `pointermove` in WebKit and in Safari: button 0, and no other held (the browser ledger). */
  const onLatePress = (event: PointerEvent): void => {
    if (event.button === 0 && event.buttons === 1) onPointerDown(event);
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
      const spot = spotOf(event);
      if (!isPlace(spot)) return;
      /** A press anywhere in a row is that row's place, not its link's or its button's. */
      event.preventDefault();
      const zone = move.zones.findIndex(({ list }) => list === spot.list);
      if (zone === -1) return;
      const { rows, closed, list } = move.zones[zone];
      const at = rows.findIndex((row) => row.item === spot.item);
      if (closed) move.refused = list;
      /** The place as seen: a row that stands aside is one away from its own. Beside the rows it is the end. */
      else if (at === -1) goTo(move, zone, countIn(move, zone) - 1);
      else if (zone !== move.home || at !== move.from) goTo(move, zone, at + Math.sign(rows[at].aside));
      return drop(reason);
    }
    const handle = pressed(event, HANDLE);
    const control = handle ?? pressed(event, STEP);
    const item = control === null ? null : itemAround(control);
    if (control === null || item === null) return;
    /** A button in a form submits it, which is what it does with no script. */
    event.preventDefault();
    if (handle !== null) {
      const held = begin(handle, item, 'keyboard');
      if (held === null) return;
      /** WebKit does not focus a pressed button. */
      handle.focus({ preventScroll: true });
      return say('lifted', item, handle, held.from, countIn(held, held.home), held.zones[held.home].list);
    }
    const within = item.parentElement as Element;
    const rows = readRows(within);
    const from = rows.findIndex((row) => row.item === item);
    const to = from + (control.getAttribute('data-vera-part') === 'earlier' ? -1 : 1);
    if (from === -1) return;
    if (to < 0 || to >= rows.length) return say('moved', item, control, from, rows.length, within);
    const zone = { list: within, rows } as Zone;
    change(item, control, zone, from, zone, to, reason);
  };
  const goTo = (held: Move, at: number, to: number): void => {
    /** With one list nothing is read: the rows move by what was read at the start. */
    if (held.zones.length > 1) measure(held);
    const { x, y } = restAt(held, at, to);
    place(held, at, to, x, y);
  };
  /** The next list that takes it, to the left or the right as they stand; itself where there is none. */
  const beside = (held: Move, key: string): number => {
    const rightward = win.getComputedStyle(host).direction !== 'rtl';
    const step = (key === 'ArrowRight') === rightward ? 1 : -1;
    let at = held.at + step;
    while (at >= 0 && at < held.zones.length && held.zones[at].closed) at += step;
    return at >= 0 && at < held.zones.length ? at : held.at;
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    const onHandle = pressed(event, HANDLE) !== null;
    /** A held Enter clicks again and again, which would pick up and drop by turns. */
    if (event.key === 'Enter' && event.repeat && onHandle) return event.preventDefault();
    if (move?.by !== 'keyboard' || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      return cancel(true);
    }
    if (!onHandle) return;
    const sideways = (event.key === 'ArrowLeft' || event.key === 'ArrowRight') && move.zones.length > 1;
    const at = sideways ? beside(move, event.key) : move.at;
    const last = countIn(move, at) - 1;
    const places: Record<string, number | undefined> = { ArrowUp: move.to - 1, ArrowDown: move.to + 1, Home: 0, End: last };
    /** Across, the same place, or the last one there. */
    const to = sideways ? Math.min(move.to, last) : places[event.key];
    if (to === undefined) return;
    event.preventDefault();
    if (to < 0 || to > last || (sideways && at === move.at)) return;
    goTo(move, at, to);
    /** In another list its own list would scroll for it: the place there is what should be seen. */
    const { rows, list } = move.zones[at];
    const seen = at === move.home ? move.item : (rows[Math.min(to, rows.length - 1)]?.item ?? list);
    /*@__NOINLINE__*/ reveal(seen);
    say('moved', move.item, move.handle, to, last + 1, list);
  };

  /** A press on a row while an item is held moves no focus: leaving the list is what cancels. */
  const onMouseDown = (event: MouseEvent): void => {
    if (move?.by === 'keyboard' && isPlace(spotOf(event))) event.preventDefault();
  };
  /** Focus left the list with an item held: it goes back. A window that lost focus keeps its `activeElement`. */
  const onFocusOut = (event: FocusEvent): void => {
    if (move?.by !== 'keyboard') return;
    const active = event.relatedTarget ?? (host.getRootNode() as Document | ShadowRoot).activeElement;
    if (active === null || !host.contains(active as Node)) cancel(false);
  };
  /** An image in a handle would start the browser's own drag. */
  const onDragStart = (event: Event): void => {
    if (pressed(event, HANDLE) !== null) event.preventDefault();
  };

  host.setAttribute(MARK, '');
  host.addEventListener('pointerdown', onPointerDown);
  host.addEventListener('pointermove', onLatePress);
  host.addEventListener('click', onClickFirst, true);
  host.addEventListener('click', onClick);
  host.addEventListener('keydown', onKeyDown);
  host.addEventListener('mousedown', onMouseDown);
  host.addEventListener('focusout', onFocusOut);
  host.addEventListener('dragstart', onDragStart);

  return () => {
    unwait();
    release();
    end();
    host.removeAttribute(MARK);
    host.removeEventListener('pointerdown', onPointerDown);
    host.removeEventListener('pointermove', onLatePress);
    host.removeEventListener('click', onClickFirst, true);
    host.removeEventListener('click', onClick);
    host.removeEventListener('keydown', onKeyDown);
    host.removeEventListener('mousedown', onMouseDown);
    host.removeEventListener('focusout', onFocusOut);
    host.removeEventListener('dragstart', onDragStart);
  };
};
