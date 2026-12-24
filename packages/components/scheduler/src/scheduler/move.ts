/**
 * **An event taken to another place**: by a drag, by Ctrl+X and Ctrl+V, or by a drag that began outside and was given with `takeDrag`. Nothing is moved here: the
 * page is asked, and writes its data.
 *
 * A mouse's drag is the platform's own, so Escape and the picture under the pointer are the engine's; a finger's is `hold.ts`. What is dragged is kept here and not read from the event: during
 * a `dragover` most engines let no data be read. The clipboard is never read or written: the two keys are heard, no more.
 */
import type { SchedulerPlace, SchedulerReason } from '../types.js';
import { FIELD } from './days.js';
import { serveEdge } from './edge.js';
import { serveHold } from './hold.js';
import { ownName, wordsOn } from './words-on.js';

export type MoveCalls = {
  host: HTMLElement;
  list: HTMLElement;
  /** The event a node is in, or null. */
  eventAt: (node: EventTarget | null) => HTMLElement | null;
  /** The events that go with one: those picked, the one itself first. */
  withIt: (item: HTMLElement) => HTMLElement[];
  /** `held`: how far below the start of an event with a time the pointer took it, else null. */
  placeAt: (x: number, y: number, held: number | null) => SchedulerPlace | null;
  /** The day's own box, which carries the mark of a drop. */
  itemOf: (place: SchedulerPlace) => HTMLElement | null;
  /** Whether `items` may go there; of a drag from outside, whether the day takes anything. */
  may: (items: readonly HTMLElement[], to: SchedulerPlace) => boolean;
  ask: (items: HTMLElement[], to: SchedulerPlace, reason: SchedulerReason) => boolean;
  dropped: (data: unknown, to: SchedulerPlace) => void;
  /** Marks a place with a time, which is less than its day; null takes the mark away. */
  point: (to: SchedulerPlace | null) => void;
  /** What a cut event says of itself when a reader comes back to it. */
  cutText: () => string;
};

export type Moving = {
  /** What Ctrl+X marked and the page still has. */
  cut: () => HTMLElement[];
  /** Whether the page took away all that was marked. */
  lost: () => boolean;
  mark: (items: readonly HTMLElement[]) => void;
  takeDrag: (event: DragEvent | TouchEvent, data: unknown, may: (to: SchedulerPlace) => boolean) => boolean;
  /** What `movable` asks of the list. */
  refresh: () => void;
  release: () => void;
};

const DROP = 'data-vera-drop';
const LIFTED = 'data-vera-lifted';
/** Does nothing: that it is there, and not passive, makes an engine ask before a finger scrolls. One added in the middle of a touch is not asked. */
const onTouchMove = (): void => {};

export const serveMove = ({ host, list, eventAt, withIt, placeAt, itemOf, may, ask, dropped, point, cutText }: MoveCalls): Moving => {
  const doc = host.ownerDocument;
  let cut: HTMLElement[] = [];
  const mark = (items: readonly HTMLElement[]): void => {
    for (const item of cut) wordsOn(item, 'cut', null);
    cut = [...items];
    for (const item of cut) wordsOn(item, 'cut', cutText());
  };

  let pressed: HTMLElement | null = null;
  let dragged: HTMLElement[] | null = null;
  let held: number | null = null;
  /** A drag that began outside, as the page gave it. Never beside `dragged`. */
  let taken: { data: unknown; may: (to: SchedulerPlace) => boolean; source: EventTarget } | null = null;
  /** The place last asked about, and whether it takes what is dragged: a `dragover` comes many times a second. */
  let asked: { key: string; may: boolean } | null = null;
  let over: HTMLElement | null = null;
  /** What a finger holds: no picture of it goes along, so it says so itself. */
  let lifted: readonly Element[] = [];
  const hold = serveHold(doc);
  const lift = (nodes: readonly Element[]): void => {
    lifted = nodes;
    for (const node of nodes) node.setAttribute(LIFTED, '');
  };

  const leave = (): void => {
    over?.removeAttribute(DROP);
    if (asked !== null) point(null);
    over = asked = null;
  };
  const unpress = (): void => {
    pressed?.removeAttribute('draggable');
    pressed = null;
  };
  const finish = (): void => {
    hold.stop();
    edge.stop();
    leave();
    unpress();
    for (const node of lifted) node.removeAttribute(LIFTED);
    lifted = [];
    dragged = held = null;
    taken?.source.removeEventListener('dragend', finish);
    taken = null;
    doc.removeEventListener('pointermove', onStray, true);
  };
  /** A source the page rendered anew says no `dragend`. A pointer that moves with no button held says that the drag is over. */
  const onStray = (event: PointerEvent): void => {
    if (event.buttons === 0) finish();
  };

  /** The event a press or a finger may take. A field's text is selected by a press and a drag, and a finger would never reach it. An author's own `draggable` is theirs. */
  const takable = (target: EventTarget | null): HTMLElement | null => {
    const item = host.hasAttribute('movable') ? eventAt(target) : null;
    return item === null || item.hasAttribute('draggable') || (target as Element).closest(FIELD) !== null ? null : item;
  };
  const take = (item: HTMLElement, y: number): void => {
    dragged = withIt(item);
    held = item.dataset.start === undefined ? null : y - item.getBoundingClientRect().top;
  };
  /** Only the pressed event, so a calendar pays no write for each. */
  const onPress = (event: PointerEvent): void => {
    /** A move that is no press. */
    if (event.button < 0) return;
    unpress();
    /** The press was for its end edge. A finger's drag is ours. */
    if (event.defaultPrevented || event.pointerType === 'touch') return;
    const item = takable(event.target);
    if (item === null) return;
    item.setAttribute('draggable', 'true');
    pressed = item;
  };
  const onStart = (event: DragEvent): void => {
    const now = pressed;
    pressed = null;
    finish();
    pressed = now;
    const item = host.hasAttribute('movable') ? eventAt(event.target) : null;
    /** Not a selection of text, whose target is the text. A link or a picture in it is the event's own drag. */
    if (item === null || event.target === null || (event.target as Node).nodeType !== 1) return;
    take(item, event.clientY);
    doc.addEventListener('pointermove', onStray, true);
    if (event.dataTransfer === null) return;
    event.dataTransfer.effectAllowed = 'copyMove';
    /** A link's drag has its address; an item's needs something, or an engine may not start it. */
    if (event.target === item) event.dataTransfer.setData('text/plain', ownName(item));
  };
  const takes = (to: SchedulerPlace): boolean => (taken !== null ? may([], to) && taken.may(to) : dragged !== null && may(dragged, to));
  let last: readonly [number, number] = [0, 0];
  const look = (): void => {
    const to = placeAt(...last, held);
    const key = to === null ? '' : `${to.day} ${to.time} ${to.lane}`;
    if (asked?.key !== key) {
      leave();
      /** Refused until it is answered: a `may` of the page's that throws does so once, and not at each `dragover`. */
      const asking = { key, may: false };
      asked = asking;
      asking.may = to !== null && takes(to);
      if (asked === asking && asking.may) {
        over = itemOf(to as SchedulerPlace);
        over?.setAttribute(DROP, '');
        point(to);
      }
    } else if (to !== null && asked.may) point(to);
  };
  const edge = serveEdge(list, look);
  const lookAt = (x: number, y: number): void => {
    last = [x, y];
    look();
    edge.at(x, y);
  };
  const onOver = (event: DragEvent): void => {
    if (dragged === null && taken === null) return;
    lookAt(event.clientX, event.clientY);
    if (asked === null || !asked.may) return;
    event.preventDefault();
    if (event.dataTransfer !== null) event.dataTransfer.dropEffect = 'move';
  };
  const onLeave = (event: DragEvent): void => {
    if (list.contains(event.relatedTarget as Node | null)) return;
    edge.stop();
    leave();
  };
  const drop = (x: number, y: number): void => {
    const to = placeAt(x, y, held);
    const items = dragged;
    const outside = taken;
    /** Asked again: the page may have changed under the pointer. */
    let goes = false;
    try {
      goes = to !== null && takes(to);
    } finally {
      finish();
    }
    if (!goes) return;
    if (items !== null) ask(items, to as SchedulerPlace, 'pointer');
    else dropped(outside?.data, to as SchedulerPlace);
  };
  const onDrop = (event: DragEvent): void => {
    if (dragged === null && taken === null) return;
    /** Else a link's drop can open its address. */
    event.preventDefault();
    drop(event.clientX, event.clientY);
  };
  const byFinger = {
    /** Outside the list nothing is near its edge: a finger that comes from a list beside it begins there. */
    over: (x: number, y: number): void => {
      const { left, right, top, bottom } = list.getBoundingClientRect();
      if (x >= left && x <= right && y >= top && y <= bottom) return lookAt(x, y);
      edge.stop();
      leave();
    },
    drop,
    off: finish,
  };
  const onTouch = (event: TouchEvent): void => {
    const item = event.touches.length === 1 ? takable(event.target) : null;
    if (item === null) return;
    finish();
    const y = event.touches[0].clientY;
    hold.begin(event, {
      ...byFinger,
      lift: () => {
        /** The page rendered it anew before it was lifted. */
        if (!list.contains(item)) return hold.stop();
        take(item, y);
        lift(dragged as HTMLElement[]);
      },
    });
  };

  const heard = [
    ['pointerdown', onPress],
    /** The first press after a drag is a `pointermove` in WebKit, which was not told that the drag's button is up. */
    ['pointermove', onPress],
    ['pointerup', unpress],
    ['dragstart', onStart],
    ['dragover', onOver],
    ['dragleave', onLeave],
    ['drop', onDrop],
    ['dragend', finish],
  ] as const;
  for (const [type, listener] of heard) list.addEventListener(type, listener as EventListener);
  list.addEventListener('touchstart', onTouch, { passive: true });

  return {
    cut: () => cut.filter((item) => list.contains(item)),
    lost: () => cut.length > 0 && !cut.some((item) => list.contains(item)),
    mark,
    refresh: () => {
      /** Without `movable` a finger's scroll waits for nothing. */
      if (host.hasAttribute('movable')) list.addEventListener('touchmove', onTouchMove, { passive: false });
      else list.removeEventListener('touchmove', onTouchMove);
    },
    takeDrag: (event, data, mayGo) => {
      const path = event.composedPath();
      const finger = event.type === 'touchstart';
      /** The calendar's own drag is the calendar's. */
      if (!host.hasAttribute('movable') || (event.type !== 'dragstart' && !finger) || path.length === 0 || path.includes(list)) return false;
      if (finger) {
        if ((event as TouchEvent).touches.length !== 1) return false;
        finish();
        const source = path[0] as Element;
        hold.begin(event as TouchEvent, {
          ...byFinger,
          lift: () => {
            taken = { data, may: mayGo, source };
            lift([source]);
          },
        });
        return true;
      }
      finish();
      /** On the source, not on a document: a source taken out of the page sends its `dragend` nowhere else. */
      taken = { data, may: mayGo, source: path[0] };
      taken.source.addEventListener('dragend', finish);
      doc.addEventListener('pointermove', onStray, true);
      return true;
    },
    release: () => {
      mark([]);
      finish();
      for (const [type, listener] of heard) list.removeEventListener(type, listener as EventListener);
      list.removeEventListener('touchstart', onTouch);
      list.removeEventListener('touchmove', onTouchMove);
    },
  };
};
