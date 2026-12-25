/**
 * **Several events picked**, with `multiple`: by a press with Ctrl, Cmd or Shift, by keys, by a box (`box.ts`) and by the page. What is picked goes together in a drag
 * and in Ctrl+X. Held by the nodes: a page that renders an event anew picks it again, and hears that it was lost. What is not on show is not picked, or a drag would
 * move what nobody sees.
 */
import type { SchedulerReason } from '../types.js';
import { serveBox } from './box.js';
import { FIELD, isOwn } from './days.js';
import { eventOf } from './later.js';
import { wordsOn } from './words-on.js';

type PickCalls = {
  host: HTMLElement;
  list: HTMLElement;
  /** The event that a node is in, by a later part of it too. */
  eventAt: (node: EventTarget | null) => HTMLElement | null;
  /** Whether a point is in a day as a whole: in hours an empty part is a time. */
  isDay: (x: number, y: number) => boolean;
  /** The events on show, in the order of the list, which is the order of a range. */
  events: () => HTMLElement[];
  pickedText: () => string;
  /** Others are picked than before, told once a batch. */
  changed: (items: HTMLElement[], reason: SchedulerReason) => void;
};

/** Which events are picked. */
export type Picking = {
  picked: () => HTMLElement[];
  /** The events that go with `item`: those picked where it is one of them, itself first. */
  withIt: (item: HTMLElement) => HTMLElement[];
  /** Exactly these, of those on show; the page's own call tells nobody. */
  set: (items: Iterable<HTMLElement>, reason: SchedulerReason) => void;
  toggle: (item: HTMLElement, reason: SchedulerReason) => void;
  /** From the last one picked without Shift, or `from`, to `item`. */
  widen: (item: HTMLElement, from: HTMLElement, reason: SchedulerReason) => void;
  /** After each time the days were read. Answers whether some are no longer picked; `told` is called once the page's changes are heard again. */
  refresh: () => boolean;
  told: () => void;
  release: () => void;
};

/** The event before or after one in its day's list. A hidden one is passed over, and so is a box of ours. */
const beside = (item: Element, way: 'previousElementSibling' | 'nextElementSibling'): Element | null => {
  let node = item[way];
  while (node !== null && ((node as HTMLElement).hidden || isOwn(node))) node = node[way];
  return node;
};

/** A control that is none of an event's own links and buttons: a press on it is its own, such as the page's checkbox. */
const OWN = `${FIELD},label,summary`;

export const servePick = ({ host, list, eventAt, isDay, events, pickedText, changed }: PickCalls): Picking => {
  let picked = new Set<HTMLElement>();
  /** Where Shift counts from. */
  let anchor: HTMLElement | null = null;

  const laters = (): Element[] => [...list.querySelectorAll('[data-vera-own="later"]')];
  /**
   * What the mark says: where the event stands among picked ones next to each other in its day, so a page can draw them as one. Our boxes are drawn anew by the
   * view and follow their event, each by itself.
   */
  const follow = (): void => {
    const mark = (node: Element, value: string): void => {
      if (node.getAttribute('data-vera-picked') !== value) node.setAttribute('data-vera-picked', value);
    };
    for (const item of picked) {
      const [before, after] = [picked.has(beside(item, 'previousElementSibling') as HTMLElement), picked.has(beside(item, 'nextElementSibling') as HTMLElement)];
      mark(item, before && after ? 'middle' : before ? 'end' : after ? 'start' : 'start end');
    }
    for (const box of laters())
      if (picked.has(eventOf(box) as HTMLElement)) mark(box, 'start end');
      else box.removeAttribute('data-vera-picked');
  };
  /** The marks alone. Answers whether they are others. */
  const write = (next: Set<HTMLElement>): boolean => {
    const gone = [...picked].filter((item) => !next.has(item));
    const come = [...next].filter((item) => !picked.has(item));
    for (const item of gone) wordsOn(item, 'picked', null);
    for (const item of come) wordsOn(item, 'picked', pickedText());
    picked = next;
    if (gone.length + come.length === 0) return false;
    follow();
    return true;
  };
  const inOrder = (): HTMLElement[] => events().filter((item) => picked.has(item));
  const set = (items: Iterable<HTMLElement>, reason: SchedulerReason): void => {
    const here = new Set(events());
    if (write(new Set([...items].filter((item) => here.has(item)))) && reason !== 'script') changed(inOrder(), reason);
  };
  const toggle = (item: HTMLElement, reason: SchedulerReason): void => {
    /** A part of one that began before the range. */
    if (!events().includes(item)) return;
    anchor = item;
    const next = new Set(picked);
    if (!next.delete(item)) next.add(item);
    set(next, reason);
  };
  const widen = (item: HTMLElement, from: HTMLElement, reason: SchedulerReason): void => {
    const order = events();
    if (anchor === null || !order.includes(anchor)) anchor = from;
    const [one, other] = [order.indexOf(anchor), order.indexOf(item)];
    /** One that began before the range is in no range. */
    if (one === -1 || other === -1) return;
    set(order.slice(Math.min(one, other), Math.max(one, other) + 1), reason);
  };

  /** What was picked as a box began, while one is drawn. */
  let before: Set<HTMLElement> | null = null;
  const box = serveBox({
    host,
    list,
    begins: ({ target, clientX, clientY }) => host.hasAttribute('multiple') && eventAt(target) === null && (target as Element).closest(`a,button,${OWN}`) === null && isDay(clientX, clientY),
    boxes: () => {
      const here = events();
      return [...here.map((item) => [item, item] as const), ...laters().map((node) => [eventOf(node) as HTMLElement, node] as const).filter(([item]) => here.includes(item))];
    },
    over: (items, more) => {
      before ??= picked;
      write(new Set([...(more ? before : []), ...items]));
    },
    ended: (given) => {
      const was = before ?? picked;
      before = anchor = null;
      if (!given) write(was);
      else if (was.size !== picked.size || [...picked].some((item) => !was.has(item))) changed(inOrder(), 'pointer');
    },
  });

  /** Shift and a press would select the text between. */
  const onMouseDown = (event: MouseEvent): void => {
    if (event.shiftKey && host.hasAttribute('multiple') && eventAt(event.target) !== null && (event.target as Element).closest(OWN) === null) event.preventDefault();
  };
  /** Before the page's own listeners: a press that picks opens nothing. One with the middle button is an `auxclick`, and opens its tab. */
  const onClick = (event: MouseEvent): void => {
    const target = event.target as Element;
    if (!host.hasAttribute('multiple') || event.detail === 0 || target.closest(OWN) !== null) return;
    const item = eventAt(target);
    if (item !== null && event.shiftKey) widen(item, item, 'pointer');
    else if (item !== null && (event.ctrlKey || event.metaKey)) toggle(item, 'pointer');
    else {
      const some = picked.size > 0;
      const bare = item === null && target.closest('a,button') === null;
      anchor = null;
      if (item !== null || bare) set([], 'pointer');
      /** A press on nothing that lets go of what was picked is no more than that. */
      if (!some || !bare) return;
    }
    event.preventDefault();
    event.stopPropagation();
  };
  list.addEventListener('mousedown', onMouseDown);
  list.addEventListener('click', onClick, true);

  return {
    picked: inOrder,
    withIt: (item) => (picked.has(item) ? [item, ...inOrder().filter((each) => each !== item)] : [item]),
    set,
    toggle,
    widen,
    refresh: () => {
      const here = new Set(host.hasAttribute('multiple') ? events() : []);
      box.refresh(here);
      if (anchor !== null && !here.has(anchor)) anchor = null;
      const kept = [...picked].filter((item) => here.has(item));
      if (kept.length < picked.size) return write(new Set(kept));
      if (picked.size > 0) follow();
      return false;
    },
    told: () => changed(inOrder(), 'script'),
    release: () => {
      box.release();
      write(new Set());
      list.removeEventListener('mousedown', onMouseDown);
      list.removeEventListener('click', onClick, true);
    },
  };
};
