/**
 * **The days on show**: the page's own `<li data-day>`, with ours between them where the page wrote none, so every day of the range is a place. The page's nodes
 * are read where they are and never moved; ours carry `data-vera-own` and are taken out again.
 */
import { isoOf, parseDay } from '@verajs/components-utils';
import type { SchedulerDay } from './views.js';

/** Empty on a day of ours; a view may put a node of its own into the list with a name in it, and takes that out itself. */
const OWN = 'data-vera-own';
/** What in an event can hold the focus. */
const CONTROLS = 'a[href],button,input,select,textarea,summary,[tabindex],[contenteditable]';

export const listOf = (host: Element): HTMLElement | null => host.querySelector<HTMLElement>(':scope > ol, :scope > ul');
export const isOwn = (item: Element): boolean => item.hasAttribute(OWN);
export const controlsOf = (node: Element): HTMLElement[] => [...node.querySelectorAll<HTMLElement>(CONTROLS)];
/** What is written in: its keys, and a press in its text, are its own. */
export const FIELD = 'input,textarea,select,[contenteditable]';
/** Those that take the focus now. */
export const focusable = (event: Element): HTMLElement[] => controlsOf(event).filter((control) => !control.matches(':disabled') && control.closest('[hidden]') === null);
/** A day's events. */
export const eventsOf = ({ list }: SchedulerDay): HTMLElement[] => ([...list.children].filter((child) => child.localName === 'li' && !isOwn(child)) as HTMLElement[]);

/** The event a node is in and its day, whether that day is on show or not: an event that was cut is carried to another month, and one may reach in from the last. */
export const ownEvent = (list: Element, node: Node | null): { day: string; event: HTMLElement } | null => {
  let at = node;
  while (at !== null && at.parentNode?.parentNode?.parentNode !== list) at = at.parentNode;
  if (at === null || (at as Element).localName !== 'li' || isOwn(at as Element)) return null;
  const item = at.parentNode?.parentNode as HTMLElement;
  /** A day's list is its first, as `readDay` takes it: another is the page's, such as one of tags. */
  const own = [...item.children].find((child) => /^[ou]l$/.test(child.localName) && child.getAttribute(OWN) !== 'list');
  return own !== at.parentNode || parseDay(item.dataset.day) === null ? null : { day: item.dataset.day as string, event: at as HTMLElement };
};

/** A day with no list yet has one of ours until the page writes its own: a view puts parts of other days' events there. */
const readDay = (item: HTMLElement): SchedulerDay => {
  let list: HTMLElement | null = null;
  let ours: HTMLElement | null = null;
  for (const child of item.querySelectorAll<HTMLElement>(':scope > :is(ul,ol)'))
    if (child.getAttribute(OWN) === 'list') ours = child;
    else list ??= child;
  if (list === null) {
    list = ours ?? item.ownerDocument.createElement('ul');
    if (ours === null) {
      list.setAttribute(OWN, 'list');
      item.append(list);
    }
  } else ours?.remove();
  return { day: item.dataset.day as string, item, list };
};

/** The page's days, in the order they stand. One with no date that exists is left out; of two with the same date the first is taken. */
const pagesDays = (list: Element): Map<number, HTMLElement> => {
  const days = new Map<number, HTMLElement>();
  for (const child of list.children) {
    const day = isOwn(child) ? null : parseDay(child.getAttribute('data-day'));
    if (day !== null && !days.has(day)) days.set(day, child as HTMLElement);
  }
  return days;
};

/** Takes out our days that `which` answers true for; without it all of them, and our lists in the page's. */
export const clearOwn = (list: Element, which?: (day: number) => boolean): void => {
  if (which === undefined) for (const ours of list.querySelectorAll(`:scope > li > [${OWN}="list"]`)) ours.remove();
  for (const item of list.querySelectorAll(`:scope > [${OWN}=""]`)) if (which === undefined || which(parseDay(item.getAttribute('data-day')) as number)) item.remove();
};

/** The last day of an event whose `data-end` has one, else null. An end at midnight is the day before's. */
export const lastDay = ({ dataset: { end = '' } }: HTMLElement): number | null => {
  const day = end.length < 10 ? null : parseDay(end.slice(0, 10));
  return day !== null && end.endsWith('T00:00') ? day - 1 : day;
};

/** How many events that began on an earlier day are still on at each day of the range: they stand in the day they began, and nothing else says that they go on. */
export const continuing = (days: readonly SchedulerDay[], [first, last]: readonly [number, number]): Map<string, number> => {
  const found = new Map<string, number>();
  for (const day of days)
    for (const event of eventsOf(day)) {
      const until = event.hidden ? null : lastDay(event);
      if (until === null) continue;
      for (let at = Math.max(first, (parseDay(day.day) as number) + 1); at <= Math.min(last, until); at++) found.set(isoOf(at), (found.get(isoOf(at)) ?? 0) + 1);
    }
  return found;
};

/** What stands after a day in the list: a row a view put between two days is none. */
const after = (item: Element): Element | null => {
  let next = item.nextElementSibling;
  while (next?.getAttribute(OWN)) next = next.nextElementSibling;
  return next;
};

/** What one reading found: the days of the range in order, the page's earlier ones, and those of its days that are not on show. */
export type Read = { days: SchedulerDay[]; before: SchedulerDay[]; out: HTMLElement[] };

/** Reads the list, and fills the range. `title` is what the heading of a day of ours says. */
export const readDays = (list: HTMLElement, [first, last]: readonly [number, number], title: (day: number) => string): Read => {
  const pages = pagesDays(list);
  clearOwn(list, (day) => day < first || day > last || pages.has(day));
  const own = new Map<number, HTMLElement>();
  for (const item of list.querySelectorAll<HTMLElement>(`:scope > [${OWN}=""]`)) own.set(parseDay(item.dataset.day) as number, item);

  /** Ours are headed as the page's are, so a reader who walks by headings meets every day. */
  const heading = list.querySelector(`:scope > :not([${OWN}]) > :is(h2,h3,h4,h5,h6)`)?.localName ?? 'h3';
  const make = (day: number): HTMLElement => {
    const doc = list.ownerDocument;
    const item = doc.createElement('li');
    item.setAttribute(OWN, '');
    item.dataset.day = isoOf(day);
    item.append(doc.createElement(heading), doc.createElement('ul'));
    return item;
  };

  /** From the end, so each of ours is put before the day after it. */
  const late = [...pages].filter(([day]) => day > last).map(([, item]) => item);
  let next: Element | null = late[0] ?? null;
  const items: HTMLElement[] = [];
  for (let day = last; day >= first; day--) {
    let item = pages.get(day);
    if (item === undefined) {
      item = own.get(day) ?? make(day);
      if (item.parentNode !== list || after(item) !== next) list.insertBefore(item, next);
    }
    /** The language may have changed. */
    const head = isOwn(item) ? item.firstElementChild : null;
    const text = head === null ? '' : title(day);
    if (head !== null && head.textContent !== text) head.textContent = text;
    items.push(item);
    next = item;
  }
  const early = [...pages].filter(([day]) => day < first).map(([, item]) => item);
  return { days: items.reverse().map(readDay), before: early.map(readDay).filter((day) => eventsOf(day).some((event) => (lastDay(event) ?? -Infinity) >= first)), out: [...early, ...late] };
};
