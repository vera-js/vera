/**
 * **<vera-scheduler>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The page writes days, each with its list of events, and with no script that is an agenda. The element says which days are on show, puts the empty ones
 * between them, and hands them to a view (`scheduler/views.ts`), which is ours or the page's own. Keys, drags, what is said and the events are here, so every
 * view has them. It writes no date and moves no event: it asks, and the page writes its data.
 *
 * **No grid role.** A grid needs rows, and the days are the page's own siblings in one list; rows by `aria-owns` alone are too thinly supported to rest a
 * calendar on. A reader hears a list of days under headings, each with its list. The month's one tab stop and its arrows are for who sees it.
 */
import { effect, isServer, signal, untrack } from '@verajs/core';
import { adoptOwnSheet, borrow, dateOf, dayOf, FIRST_DAY, isoOf, languageOf, LAST_DAY, letterOf, parseDay, weekdayOf, weekIn, words } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { announce } from '@verajs/hooks/announce';
import { PROSE } from './diagnostics.js';
import { clearOwn, continuing, controlsOf, eventsOf, FIELD, focusable, isOwn, listOf, ownEvent, readDays } from './scheduler/days.js';
import { minutesOf, timeOf } from './scheduler/hours.js';
import { eventOf } from './scheduler/later.js';
import { serveLength } from './scheduler/length.js';
import type { Length } from './scheduler/length.js';
import { agenda, month } from './scheduler/month.js';
import { serveMove } from './scheduler/move.js';
import type { Moving } from './scheduler/move.js';
import { servePick } from './scheduler/pick.js';
import type { Picking } from './scheduler/pick.js';
import { IMPORTANT, LOOK, SHEET } from './scheduler/sheet.js';
import type { SchedulerDay, SchedulerRules, SchedulerServed, SchedulerView } from './scheduler/views.js';
import { isWords } from './scheduler/words-on.js';
import type { SchedulerDropDetail, SchedulerMoveDetail, SchedulerPickDetail, SchedulerPlace, SchedulerRangeDetail, SchedulerReason, SchedulerResizeDetail, SchedulerSelectDetail } from './types.js';

/** What `define` hands the setup: the element, with its declared attributes and properties. */
export interface SchedulerHost extends HTMLElement {
  view: string | null;
  date: string | null;
  today: string | null;
  firstDay: string | null;
  monthOnly: string | null;
  from: string | null;
  to: string | null;
  selectable: string | null;
  multiple: string | null;
  views: Readonly<Record<string, SchedulerView>> | null;
  unavailable: ((date: string) => boolean) | null;
  moveTo(items: Iterable<HTMLElement>, to: { day: string; time?: string | null }): boolean;
  pick(items: Iterable<HTMLElement>): void;
  resizeTo(item: HTMLElement, end: { day: string; time?: string | null }): boolean;
  takeDrag(event: DragEvent | TouchEvent, data: unknown, may?: (to: SchedulerPlace) => boolean): boolean;
}

/** What the methods reach while the element is connected. */
type Live = { ask: (items: HTMLElement[], to: SchedulerPlace, reason: SchedulerReason) => boolean; length: Length; moving: Moving; picking: Picking };
/** Private to this copy: one class serves an element. */
const LIVE = Symbol('scheduler.live');
type Marked = HTMLElement & { [LIVE]?: Live };

/** The tag and the element's options, handed to core's `define` by `register.ts`. The days in it are the author's. */
export const options = {
  tag: 'vera-scheduler',
  attributes: ['view', 'date', 'today', 'first-day', 'from', 'to', 'selectable', 'multiple', 'month-only'],
  props: { views: null, unavailable: null },
  ownsChildren: true,
  methods: {
    moveTo(this: SchedulerHost, items: Iterable<HTMLElement>, { day, time = null }: { day: string; time?: string | null }): boolean {
      return (this as Marked)[LIVE]?.ask([...items], { day, time, lane: null }, 'script') ?? false;
    },
    pick(this: SchedulerHost, items: Iterable<HTMLElement>): void {
      if (this.hasAttribute('multiple')) (this as Marked)[LIVE]?.picking.set(items, 'script');
    },
    resizeTo(this: SchedulerHost, item: HTMLElement, { day, time = null }: { day: string; time?: string | null }): boolean {
      return (this as Marked)[LIVE]?.length.to(item, { day, time, lane: null }) ?? false;
    },
    takeDrag(this: SchedulerHost, event: DragEvent | TouchEvent, data: unknown, may: (to: SchedulerPlace) => boolean = () => true): boolean {
      return (this as Marked)[LIVE]?.moving.takeDrag(event, data, may) ?? false;
    },
  },
} as const;

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const VIEWS: Readonly<Record<string, SchedulerView>> = { month, agenda };
const END = /^(?:\d{4}-\d\d-\d\d)?(?:(?:^|T)(?:(?:[01]\d|2[0-3]):[0-5]\d|24:00))?$/;
const MS = 864e5;
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

/** The reader's own date, by the reader's clock and zone. */
const readersToday = (): number => {
  const now = new Date();
  return dayOf(now.getFullYear(), now.getMonth(), now.getDate());
};

/** Development. A page often gives its views after the element is there, so not at connect. */
const warnView = (host: SchedulerHost): void => {
  const names = Object.keys({ ...VIEWS, ...host.views });
  const asked = host.view ?? 'month';
  if (!names.includes(asked)) console.warn(diagnostic('scheduler', `<${host.localName}>`, 'scheduler-no-view', __DEV__ && PROSE['scheduler-no-view'](asked, names.join(', '))));
};

/** Development: what the markup holds that cannot be read. Each code is named literally at its call. */
const warn = (host: SchedulerHost, list: HTMLElement): void => {
  const subject = `<${host.localName}>`;
  const seen = new Set<string>();
  let last = '';
  for (const item of list.children) {
    if (isOwn(item) || item.localName !== 'li') continue;
    const day = item.getAttribute('data-day') ?? '';
    if (parseDay(day) === null) console.warn(diagnostic('scheduler', subject, 'scheduler-bad-day', __DEV__ && PROSE['scheduler-bad-day'](day)));
    else if (seen.has(day)) console.warn(diagnostic('scheduler', subject, 'scheduler-day-twice', __DEV__ && PROSE['scheduler-day-twice'](day)));
    else if (day < last) console.warn(diagnostic('scheduler', subject, 'scheduler-order', __DEV__ && PROSE['scheduler-order'](day, last)));
    seen.add(day);
    last = day;
    for (const event of item.querySelectorAll<HTMLElement>(':scope > :is(ul,ol) > :is([data-start],[data-end])')) {
      const { start = '', end = '' } = event.dataset;
      for (const [name, value, fits] of [['data-start', start, minutesOf(start) !== null], ['data-end', end, END.test(end)]] as const)
        if (value !== '' && !fits) console.warn(diagnostic('scheduler', subject, 'scheduler-bad-time', __DEV__ && PROSE['scheduler-bad-time'](name, value)));
      if (end === '' || !END.test(end)) continue;
      /** `09:00`, `2026-12-05` or both: what has no day ends on this one. */
      const full = end.length >= 10 ? end : `${day}T${end}`;
      if (full < (full.length === 10 ? day : `${day}T${start}`)) console.warn(diagnostic('scheduler', subject, 'scheduler-bad-end', __DEV__ && PROSE['scheduler-bad-end'](end, day)));
    }
  }
  for (const [name, value] of [['date', host.date], ['today', host.today]] as const)
    if (value && parseDay(value) === null) console.warn(diagnostic('scheduler', subject, 'scheduler-bad-date', __DEV__ && PROSE['scheduler-bad-date'](name, value)));
  /** A day ends at 24:00 and does not begin there. */
  for (const [name, value] of [['from', host.from], ['to', host.to]] as const)
    if (value && (name === 'from' ? !TIME.test(value) : minutesOf(value) === null)) console.warn(diagnostic('scheduler', subject, 'scheduler-bad-time', __DEV__ && PROSE['scheduler-bad-time'](name, value)));
  if (host.firstDay !== null && !DAYS.includes(host.firstDay)) console.warn(diagnostic('scheduler', subject, 'scheduler-bad-first-day', __DEV__ && PROSE['scheduler-bad-first-day'](host.firstDay)));
};

export const setup = (host: SchedulerHost) => {
  host.setAttribute('data-vera-scheduler', '');
  if (isServer()) return;
  effect(() => adoptOwnSheet(host, SHEET, LOOK, IMPORTANT), { timing: 'layout' });

  /** Set while the element serves a list. */
  let show: (() => void) | undefined;
  /** The `date` that is on show, the element's own writes too. Not the one an effect saw last: a page may write the old one back in the event of a step. */
  let onShow: string | null = null;

  /** The page's list. It may come after the element, whose script can run before the parser has read its children, and another may take its place. */
  const listed = signal(listOf(host));
  effect(() => {
    const win = host.ownerDocument.defaultView as (Window & typeof globalThis) | null;
    if (win === null) return undefined;
    const look = (): void => void (listed.value = listOf(host));
    look();
    const observer = new win.MutationObserver(look);
    observer.observe(host, { childList: true });
    /** A task later, as the page may write its list right after the element. */
    const warning = __DEV__
      ? win.setTimeout(() => {
          if (listOf(host) === null) console.warn(diagnostic('scheduler', `<${host.localName}>`, 'scheduler-no-list', __DEV__ && PROSE['scheduler-no-list']()));
        }, 0)
      : 0;
    return () => {
      if (__DEV__) win.clearTimeout(warning);
      observer.disconnect();
    };
  });

  effect(() => {
    const list = listed.value;
    return untrack(() => {
      /** The host's own window, so a listener's `instanceof` reads its realm's classes. */
      const win = host.ownerDocument.defaultView as (Window & typeof globalThis) | null;
      if (win === null || list === null) return undefined;

      const borrowed = borrow();
      /** The date whose range is on show. */
      let at = parseDay(host.date) ?? parseDay(host.today) ?? readersToday();
      /** The day that holds the tab stop: often the same, and never the one that decides the range, or a press on a day beside the month would turn it. */
      let tab = at;
      let name = '';
      /** Development: what was wrong at connect is said, so what comes later is said at once. */
      let warned = false;
      /** The view last looked at for it: an unknown one is said once. */
      let wrong = '';
      let view: SchedulerView = agenda;
      /** The view on show, and not only the one asked for. */
      let serving: SchedulerView | undefined;
      let rules: SchedulerRules = { first: 0, language: undefined, hours: ['08:00', '18:00'] };
      let range: readonly [number, number] = [at, at];
      let days: SchedulerDay[] = [];
      let served: SchedulerServed | undefined;
      /** Both made in the first `show`, before anything reads them, and again for another language. */
      let full: Intl.DateTimeFormat;
      let digits: Intl.NumberFormat;
      /** Where a cut event would go in a view with hours: the arrows lead it. */
      let aim: SchedulerPlace | null = null;
      /** The box of a place with a time: a day's own box would say less. */
      const spot = host.ownerDocument.createElement('div');
      spot.setAttribute('data-vera-part', 'place');
      spot.setAttribute('aria-hidden', 'true');
      const drawSpot = (box: { left: number; top: number; width: number; height: number } | null): void => {
        if (box === null) return spot.remove();
        const { left, top } = host.getBoundingClientRect();
        Object.assign(spot.style, { left: `${box.left - left - host.clientLeft}px`, top: `${box.top - top - host.clientTop}px`, width: `${box.width}px`, height: `${box.height}px` });
        if (spot.parentNode !== host) host.append(spot);
      };
      const point = (to: SchedulerPlace | null): void => drawSpot(to === null || to.time === null ? null : (served?.rectOf(to) ?? null));
      /** The day whose events the focus is in: there its controls are in the Tab order. */
      let entered: string | null = null;
      /** Where the focus was seen last, for a page that renders the day anew under it. */
      let held: { day: string; node: Element } | null = null;

      const active = (): Element | null => (host.getRootNode() as Document | ShadowRoot).activeElement ?? null;
      const dayAt = (node: EventTarget | null): SchedulerDay | undefined => days.find(({ item }) => item.contains(node as Node | null));
      /** Of the page's, on show or not. */
      const eventAt = (node: EventTarget | null): HTMLElement | null => ownEvent(list, node as Node | null)?.event ?? null;
      const dayOf = (item: HTMLElement): string => ownEvent(list, item)?.day ?? '';
      const isClosed = (day: string): boolean => typeof host.unavailable === 'function' && host.unavailable(day);
      const say = (attribute: string, english: string | readonly [string, string], values: Readonly<Record<string, string | number>>): void => {
        const text = words(host, attribute, english, values);
        /** One key: a burst says its last. */
        if (text !== '') announce(host, text, { key: 'vera-scheduler' });
      };
      const fire = <K extends 'schedulermove' | 'schedulerpick' | 'schedulerresize' | 'schedulerselect' | 'schedulerdrop' | 'schedulerrange'>(type: K, detail: GlobalEventHandlersEventMap[K]['detail'], cancelable = false): boolean => host.dispatchEvent(new win.CustomEvent(type, { detail, bubbles: true, cancelable }));

      const readRules = (): SchedulerRules => {
        const language = languageOf(host);
        const given = DAYS.indexOf(host.firstDay ?? '');
        return {
          first: given === -1 ? weekIn(language).first : given,
          language,
          hours: [TIME.test(host.from ?? '') ? (host.from as string) : '08:00', minutesOf(host.to ?? '') !== null ? (host.to as string) : '18:00'],
          monthOnly: host.monthOnly !== null,
        };
      };
      const label = (): string => view.label?.(at, rules) ?? new Intl.DateTimeFormat(rules.language, { dateStyle: 'medium', timeZone: 'UTC' }).formatRange(range[0] * MS, range[1] * MS);

      /** In a view of one tab stop a day's controls are out of the Tab order, until the focus is in that day. */
      const stops = (day: SchedulerDay): void => {
        for (const event of eventsOf(day))
          for (const control of controlsOf(event))
            if (view.single && day.day !== entered) borrowed.write(control, 'tabindex', '-1');
            else borrowed.undo(control, 'tabindex');
      };
      const stop = (): void => {
        if (view.single) for (const { day, item } of days) borrowed.write(item, 'tabindex', day === isoOf(tab) ? '0' : '-1');
      };
      /** A press on the day itself that is a control for everybody: a list's item is none. In the page's own `<li>`, at its end, and taken away again. */
      const buttons = new Map<HTMLElement, HTMLButtonElement>();
      const unbutton = (item: HTMLElement): void => {
        buttons.get(item)?.remove();
        buttons.delete(item);
      };
      const button = ({ day, item }: SchedulerDay): void => {
        /** Asked once a day, in `mark`. */
        if (!host.hasAttribute('selectable') || item.hasAttribute('data-vera-unavailable')) return unbutton(item);
        let add = buttons.get(item);
        if (add === undefined) {
          buttons.set(item, (add = host.ownerDocument.createElement('button')));
          add.type = 'button';
          add.setAttribute('data-vera-part', 'add');
          add.textContent = '+';
        }
        const text = words(host, 'add-label', 'New event, {date}', { date: full.format((parseDay(day) as number) * MS) });
        if (add.getAttribute('aria-label') !== text) add.setAttribute('aria-label', text);
        add.tabIndex = view.single && day !== entered ? -1 : 0;
        if (add.parentNode !== item) item.append(add);
      };
      const enter = (day: string | null): void => {
        if (day === entered) return;
        const left = entered;
        entered = day;
        for (const each of days)
          if (each.day === day || each.day === left) {
            stops(each);
            button(each);
          }
      };

      /** What is written on the days, and given back where a view or a node goes. */
      const mark = (out: readonly HTMLElement[], before: readonly SchedulerDay[]): void => {
        const goOn = view.single ? continuing([...before, ...days], range) : null;
        const today = isoOf(parseDay(host.today) ?? readersToday());
        const inside = isoOf(at).slice(0, 7);
        for (const item of out) borrowed.write(item, 'data-vera-out', '');
        for (const day of days) {
          const { item, list: events } = day;
          const number = parseDay(day.day) as number;
          borrowed.undo(item, 'data-vera-out');
          borrowed.write(item, 'data-vera-date', digits.format(dateOf(number)));
          borrowed.write(item, 'data-vera-beside', view.single && day.day.slice(0, 7) !== inside ? '' : null);
          borrowed.write(item, 'data-vera-unavailable', isClosed(day.day) ? '' : null);
          borrowed.write(item, 'aria-current', day.day === today ? 'date' : null);
          if (view.single) {
            /** An author's own name stays. */
            if (!item.hasAttribute('aria-label') || borrowed.isOurs(item, 'aria-label')) {
              const own = words(host, 'day-label', ['{date}, {count} event', '{date}, {count} events'], { date: full.format(number * MS), count: eventsOf(day).filter((event) => !event.hidden).length });
              const count = goOn?.get(day.day) ?? 0;
              borrowed.write(item, 'aria-label', count === 0 ? own : `${own}, ${words(host, 'continues-label', ['{count} continues', '{count} continue'], { count })}`);
            }
            /** A list that scrolls is a tab stop of its own in some engines. */
            borrowed.write(events, 'tabindex', '-1');
          } else for (const [node, attribute] of [[item, 'aria-label'], [item, 'tabindex'], [events, 'tabindex']] as const) borrowed.undo(node, attribute);
          stops(day);
          button(day);
        }
        stop();
        /** The page's own heading, left empty for it. */
        const headings = host.querySelectorAll('[data-vera-part="heading"]');
        if (headings.length === 0) return;
        const text = label();
        for (const heading of headings) if (heading.textContent !== text) heading.textContent = text;
      };

      /** The focus goes to the day that took the place of the one it was in, and nowhere else: the user may be elsewhere by now. */
      const refocus = (): void => {
        if (held === null || held.node.isConnected) return;
        const { day } = held;
        held = null;
        const now = active();
        if (now !== null && now !== host.ownerDocument.body) return;
        const from = days.findIndex((each) => each.day === day);
        /** Where a day is no tab stop: the next event that takes the focus, from that day on, else the one before. */
        if (view.single) days[from]?.item.focus();
        else (days.slice(Math.max(0, from)).flatMap(eventsOf).flatMap(focusable)[0] ?? days.flatMap(eventsOf).flatMap(focusable).at(-1))?.focus();
      };

      show = () => {
        const views = { ...VIEWS, ...host.views };
        const asked = host.view ?? 'month';
        name = Object.hasOwn(views, asked) ? asked : 'agenda';
        const next = views[name];
        if (__DEV__ && warned && asked !== wrong) {
          wrong = asked;
          warnView(host);
        }
        const now = readRules();
        const changed = next !== view || JSON.stringify(now) !== JSON.stringify(rules);
        if (now.language !== rules.language || served === undefined) {
          full = new Intl.DateTimeFormat(now.language, { dateStyle: 'full', timeZone: 'UTC' });
          digits = new Intl.NumberFormat(now.language);
        }
        view = next;
        rules = now;
        const [first, last] = view.range(at, rules);
        /** Served again only where the days are others. Else the view is told, which is dear for nobody. */
        const moved = first !== range[0] || last !== range[1];
        range = [first, last];
        const before = days;
        const read = readDays(list, range, (day) => full.format(day * MS));
        days = read.days;
        if (!days.some(({ day }) => day === isoOf(tab))) tab = at;
        if (entered !== null && !days.some(({ day }) => day === entered)) entered = null;
        const kept = new Set(days.map(({ item }) => item));
        borrowed.giveBack((node) => !list.contains(node) || (node.parentElement === list && !kept.has(node as HTMLElement) && !read.out.includes(node as HTMLElement)));
        host.setAttribute('data-vera-view', name);
        list.setAttribute('data-vera-days', '');
        for (const item of [...buttons.keys()]) if (!kept.has(item)) unbutton(item);
        mark(read.out, read.before);
        const others = before.length !== days.length || days.some(({ item, list: events }, index) => item !== before[index].item || events !== before[index].list);
        if (served === undefined || changed || moved || others) {
          aim = null;
          point(null);
          const again = serving === view;
          const { scrollTop, scrollLeft } = list;
          served?.release();
          served = view.serve({ host, range, days, before: read.before, rules, again });
          serving = view;
          if (again) {
            list.scrollTop = scrollTop;
            list.scrollLeft = scrollLeft;
          }
        } else {
          served.refresh(days, read.before);
        }
        moving.refresh();
        /** The page took the cut event away: Enter would else begin something new. */
        if (moving.lost()) {
          drop();
          say('unmoved-message', 'Not moved', {});
        }
        const lost = picking.refresh();
        observer.takeRecords();
        /** What the page does as it hears these is its own, and is seen. */
        refocus();
        if (lost) picking.told();
      };

      /** Whether a date's range is the one on show. */
      const same = (day: number): boolean => {
        const [first, last] = view.range(day, rules);
        return first === range[0] && last === range[1];
      };
      /** The user goes to a day. The page hears it where other days are on show. `within`: a day that is on show already turns nothing, the days beside a month too. */
      const go = (day: number, reason: SchedulerReason, focus: boolean, within = false): void => {
        const to = Math.max(FIRST_DAY + 366, Math.min(LAST_DAY - 366, day));
        tab = to;
        const turns = !within || !days.some((each) => each.day === isoOf(to));
        if (turns || same(to)) {
          at = to;
          host.date = onShow = isoOf(to);
        }
        if (turns && !same(to)) {
          show?.();
          say('range-message', '{range}', { range: label() });
          fire('schedulerrange', { date: isoOf(at), from: isoOf(range[0]), to: isoOf(range[1]), reason } satisfies SchedulerRangeDetail);
        } else stop();
        if (focus) days.find((each) => each.day === isoOf(tab))?.item.focus();
      };

      const placeOf = (item: HTMLElement): SchedulerPlace => ({ day: dayOf(item), time: item.dataset.start ?? null, lane: null });
      const may = (items: readonly HTMLElement[], to: SchedulerPlace): boolean =>
        !isClosed(to.day) && (items.length === 0 || items.some((item) => dayOf(item) !== to.day || (to.time !== null && to.time !== placeOf(item).time)));
      const ask = (items: HTMLElement[], to: SchedulerPlace, reason: SchedulerReason): boolean => {
        const ours = items.filter((item) => eventAt(item) === item);
        if (ours.length === 0 || parseDay(to.day) === null || (to.time !== null && !TIME.test(to.time)) || !may(ours, to)) return false;
        /** Asked before: the page may render it anew as it hears this. */
        const wasCut = moving.cut().some((item) => ours.includes(item));
        if (!fire('schedulermove', { items: ours, from: ours.map(placeOf), to, reason } satisfies SchedulerMoveDetail, true)) return false;
        /** It went another way than by the keys that cut it. */
        if (wasCut) drop();
        say('moved-message', '{count} moved to {date}', { count: ours.length, date: full.format((parseDay(to.day) as number) * MS) });
        return true;
      };
      const select = (place: SchedulerPlace, reason: SchedulerReason): void => {
        if (host.hasAttribute('selectable') && !isClosed(place.day)) fire('schedulerselect', { start: place, end: place, reason } satisfies SchedulerSelectDetail);
      };
      /** Before the moves: a press on an end edge is no drag of the event. */
      const length = serveLength({
        host,
        list,
        eventAt,
        dayOf,
        served: () => served,
        itemOf: (day) => days.find((each) => each.day === day)?.item ?? null,
        draw: drawSpot,
        isClosed,
        ask: (item, end, was, reason) => {
          if (!fire('schedulerresize', { item, end, was, reason } satisfies SchedulerResizeDetail, true)) return false;
          const date = full.format((parseDay(end.day) as number) * MS);
          say('resized-message', 'Ends {place}', { place: end.time === null ? date : `${date}, ${end.time}` });
          return true;
        },
      });
      const moving = serveMove({
        host,
        list,
        eventAt,
        withIt: (item) => picking.withIt(item),
        placeAt: (x, y, held) => {
          const place = served?.placeAt(x, y) ?? null;
          if (place === null || place.time === null || held === null) return place;
          /**
           * Where the event's own start would be: it is taken by its middle as often as by its top. Reckoned from two times of the day, since that start may be out of
           * sight, where no point answers. A view that draws no midnight or no noon has the pointer's own time.
           */
          const box = served?.rectOf(place) ?? null;
          const top = served?.rectOf({ ...place, time: '00:00' })?.top;
          const noon = served?.rectOf({ ...place, time: '12:00' })?.top;
          if (box === null || box.height === 0 || top === undefined || noon === undefined || noon <= top) return place;
          const step = Math.round((box.height * 720) / (noon - top));
          return { ...place, time: timeOf(Math.max(0, Math.min(1440 - step, Math.round((y - held - top) / box.height) * step))) };
        },
        itemOf: (place) => days.find(({ day }) => day === place.day)?.item ?? null,
        may,
        ask,
        point,
        cutText: () => words(host, 'cut-label', 'to move'),
        dropped: (data, to) => void fire('schedulerdrop', { data, to } satisfies SchedulerDropDetail),
      });
      const onShowing = (): HTMLElement[] => days.flatMap(eventsOf).filter((event) => !event.hidden);
      const picking = servePick({
        host,
        list,
        eventAt: (node) => eventAt(eventOf(node as Element) ?? node),
        isDay: (x, y) => served?.placeAt(x, y)?.time === null,
        events: onShowing,
        pickedText: () => words(host, 'picked-label', 'picked'),
        changed: (items, reason) => {
          if (reason !== 'script') say('picked-message', '{count} picked', { count: items.length });
          fire('schedulerpick', { items, reason } satisfies SchedulerPickDetail);
        },
      });
      /** The keys that pick: whether one was taken. Space presses a button, so there it is Ctrl+Space. */
      const pickBy = (event: KeyboardEvent, day: SchedulerDay, item: HTMLElement | null): boolean => {
        const { key, shiftKey, target } = event;
        const held = event.ctrlKey || event.metaKey;
        if (held && !shiftKey && letterOf(event) === 'a') picking.set(onShowing(), 'keyboard');
        else if (item === null) return false;
        else if (key === ' ' && !shiftKey && (held || (target as Element).closest('a') !== null)) {
          if (event.repeat) return true;
          /** Firefox presses a button as the key goes up, whatever its going down was told. A key that goes up elsewhere takes the focus along. */
          const done = (up: Event): void => {
            if (up.type === 'keyup' && (up as KeyboardEvent).key !== ' ') return;
            up.preventDefault();
            for (const type of ['keyup', 'blur']) target?.removeEventListener(type, done);
          };
          for (const type of ['keyup', 'blur']) target?.addEventListener(type, done);
          picking.toggle(item, 'keyboard');
        } else if (shiftKey && !held && (key === 'ArrowUp' || key === 'ArrowDown')) {
          const order = (view.single ? eventsOf(day) : onShowing()).filter((each) => !each.hidden && focusable(each).length > 0);
          const next = order[order.indexOf(item) + (key === 'ArrowUp' ? -1 : 1)];
          if (next === undefined) return true;
          picking.widen(next, item, 'keyboard');
          focusable(next)[0].focus();
        } else if (key === 'Escape' && moving.cut().length === 0 && picking.picked().length > 0) picking.set([], 'keyboard');
        else return false;
        return true;
      };
      const whole = (day: string): SchedulerPlace => ({ day, time: null, lane: null });
      const put = (to: SchedulerPlace): void => {
        const items = moving.cut();
        /** Refused, they stay marked, and another day can be tried. Canceled by the page, what is said is the page's. */
        if (!may(items, to)) return say('unmoved-message', 'Not moved', {});
        drop();
        ask(items, to, 'keyboard');
      };
      const drop = (): void => {
        moving.mark([]);
        aim = null;
        point(null);
      };
      /** A key in a view of more than one tab stop, while an event is cut: the arrows lead it from place to place, and Enter puts it there. */
      const lead = ({ key }: KeyboardEvent, from: SchedulerPlace): boolean => {
        if (key === 'Enter') {
          if (aim === null) return false;
          put(aim);
          return true;
        }
        if (!/^Arrow/.test(key)) return false;
        const at = aim ?? from;
        const across = key === 'ArrowLeft' || key === 'ArrowRight' ? ((key === 'ArrowRight') === host.matches(':dir(rtl)') ? -1 : 1) : 0;
        const beside = isoOf((parseDay(at.day) as number) + across);
        const next = served?.next(at, key) ?? (across !== 0 && at.time !== null && days.some(({ day }) => day === beside) ? { ...at, day: beside } : null);
        /** At an end of the hours the key is spent all the same. */
        if (next === null) return at.time !== null;
        aim = next;
        point(next);
        const date = full.format((parseDay(next.day) as number) * MS);
        say('place-message', '{place}', { place: next.time === null ? date : `${date}, ${next.time}` });
        return true;
      };

      /** Out of a day's events, onto the day. */
      const out = (day: SchedulerDay): boolean => {
        day.item.focus();
        return true;
      };
      /** A key in a view of one tab stop: whether it was taken. `item` is null on the day itself. */
      const walk = (event: KeyboardEvent, day: SchedulerDay, item: HTMLElement | null): boolean => {
        const { key } = event;
        if (item !== null) {
          if (key !== 'ArrowUp' && key !== 'ArrowDown') return false;
          const events = eventsOf(day).filter((each) => focusable(each).length > 0);
          const next = events[events.indexOf(item) + (key === 'ArrowUp' ? -1 : 1)];
          if (next !== undefined) focusable(next)[0].focus();
          return true;
        }
        const number = parseDay(day.day) as number;
        const rtl = host.matches(':dir(rtl)');
        const into = (weekdayOf(number) - rules.first + 7) % 7;
        const told = served?.next({ day: day.day, time: null, lane: null }, key) ?? null;
        if (told !== null && parseDay(told.day) !== null) go(parseDay(told.day) as number, 'keyboard', true, true);
        else if (key === 'ArrowLeft' || key === 'ArrowRight') go(number + ((key === 'ArrowRight') === rtl ? -1 : 1), 'keyboard', true, true);
        else if (key === 'ArrowUp' || key === 'ArrowDown') go(number + (key === 'ArrowUp' ? -7 : 7), 'keyboard', true, true);
        else if (key === 'Home' || key === 'End') go(Math.min(Math.max(number + (key === 'Home' ? -into : 6 - into), range[0]), range[1]), 'keyboard', true, true);
        else if (key === 'PageUp' || key === 'PageDown') go(view.step(at, key === 'PageUp' ? -1 : 1, rules), 'keyboard', true);
        else if (key === 'Enter') {
          if (event.repeat) return true;
          const first = eventsOf(day).flatMap(focusable)[0];
          if (moving.cut().length > 0) put(whole(day.day));
          else if (first === undefined) select(whole(day.day), 'keyboard');
          else first.focus();
        } else return false;
        return true;
      };
      const onKey = (event: KeyboardEvent): void => {
        const day = dayAt(event.target);
        if (day === undefined || event.defaultPrevented || (event.target as Element).closest(FIELD) !== null) return;
        const item = eventAt(event.target);
        if (item !== null && length.key(event, item)) {
          event.stopPropagation();
          event.preventDefault();
          return;
        }
        if (event.altKey) return;
        if (host.hasAttribute('multiple') && pickBy(event, day, item)) {
          event.stopPropagation();
          event.preventDefault();
          return;
        }
        if (event.shiftKey) return;
        const inside = item !== null || event.target !== day.item;
        const cut = moving.cut();
        if (event.key === 'Escape' && cut.length > 0) {
          drop();
          say('unmoved-message', 'Not moved', {});
        } else if (event.ctrlKey || event.metaKey) {
          const letter = letterOf(event);
          if (event.repeat || !host.hasAttribute('movable')) return;
          if (letter === 'x' && item !== null) {
            drop();
            const items = picking.withIt(item);
            moving.mark(items);
            say('cut-message', '{count} to move', { count: items.length });
            /** Where the arrows walk the days. */
            if (view.single) day.item.focus();
          } else if (letter === 'v' && cut.length > 0) put(aim ?? whole(day.day));
          else return;
        } else if (!view.single) {
          if (cut.length === 0 || view.flat === true || (event.repeat && event.key === 'Enter') || !lead(event, placeOf(cut[0]))) return;
        } else if (!(inside && event.key === 'Escape' ? out(day) : (item !== null || !inside) && walk(event, day, item))) return;
        /** Spent: a dialog around the calendar stays, and the page does not scroll. */
        event.stopPropagation();
        event.preventDefault();
      };

      const onClick = (event: MouseEvent): void => {
        if (event.defaultPrevented) return;
        const target = event.target as Element;
        /** A later part of an event is pressed as the event. */
        const whose = eventOf(target);
        if (whose !== null) return focusable(whose)[0]?.click();
        const part = target.closest('button')?.getAttribute('data-vera-part');
        if (!list.contains(target)) {
          if (part === 'previous' || part === 'next') go(view.step(at, part === 'next' ? 1 : -1, rules), 'pointer', false);
          else if (part === 'today') go(parseDay(host.today) ?? readersToday(), 'pointer', false);
          return;
        }
        const day = dayAt(target);
        if (part === 'add' && day !== undefined) return select(whole(day.day), event.detail === 0 ? 'keyboard' : 'pointer');
        /** The empty part of a day: no event, no control of the page's, and not the end of a selection of text. */
        if (day === undefined || eventAt(target) !== null || target.closest('a,button,label,summary,input,select,textarea') !== null || win.getSelection()?.isCollapsed === false) return;
        select(served?.placeAt(event.clientX, event.clientY) ?? whole(day.day), 'pointer');
      };
      const onFocusIn = (event: FocusEvent): void => {
        const day = dayAt(event.target);
        if (day === undefined) return;
        held = { day: day.day, node: event.target as Element };
        enter(event.target === day.item ? null : day.day);
        const number = parseDay(day.day) as number;
        if (!view.single || number === tab) return;
        tab = number;
        if (same(number)) {
          at = number;
          host.date = onShow = day.day;
        }
        stop();
      };
      const onFocusOut = (event: FocusEvent): void => {
        if (event.relatedTarget !== null) {
          if (!list.contains(event.relatedTarget as Node)) {
            held = null;
            enter(null);
          }
          return;
        }
        /** A press on nothing, or a node taken away under the focus: which one is known a task later. */
        const node = event.target as Element;
        win.setTimeout(() => {
          if (held?.node === node && node.isConnected && active() !== node) held = null;
        }, 0);
      };

      /** The page redraws at each key typed in a form beside it: a text alone is none of ours, but for one with later parts, which have its name. */
      const observer = new win.MutationObserver((records) => {
        if (records.some(({ type, target, addedNodes, removedNodes }) => type === 'attributes' || (target.parentElement?.closest('[data-end*="-"]') ?? null) !== null || [...addedNodes, ...removedNodes].some((node) => node.nodeType === 1 && !isWords(node)))) show?.();
      });
      show();
      observer.observe(list, { childList: true, characterData: true, subtree: true, attributeFilter: ['data-day', 'data-start', 'data-end', 'hidden'] });
      observer.observe(host, { attributeFilter: ['movable'] });

      const heard = [
        ['keydown', onKey],
        ['click', onClick],
        ['focusin', onFocusIn],
        ['focusout', onFocusOut],
      ] as const;
      for (const [type, listener] of heard) host.addEventListener(type, listener as EventListener);
      (host as Marked)[LIVE] = { ask, length, moving, picking };
      const follow = show;
      show = () => {
        const asked = parseDay(host.date);
        if (asked !== null && asked !== at) at = tab = asked;
        follow();
      };
      /** A task after connect, so a framework that fills the list after the element has run. */
      const warning = __DEV__
        ? win.setTimeout(() => {
            warned = true;
            wrong = host.view ?? 'month';
            warnView(host);
            warn(host, list);
          }, 0)
        : 0;

      return () => {
        win.clearTimeout(warning);
        show = undefined;
        (host as Marked)[LIVE] = undefined;
        observer.disconnect();
        for (const [type, listener] of heard) host.removeEventListener(type, listener as EventListener);
        length.release();
        moving.release();
        picking.release();
        point(null);
        for (const item of [...buttons.keys()]) unbutton(item);
        served?.release();
        borrowed.giveBack();
        clearOwn(list);
        list.removeAttribute('data-vera-days');
        host.removeAttribute('data-vera-view');
      };
    });
  });

  /** What the page sets, shown at once. The first run is after the one above, which has read them all. */
  let before: unknown[] | undefined;
  effect(() => {
    const now = [host.date, host.view, host.today, host.firstDay, host.from, host.to, host.selectable, host.multiple, host.monthOnly, host.views, host.unavailable];
    const last = before;
    before = now;
    if (last === undefined) onShow = host.date;
    if (last !== undefined && (now.some((value, index) => value !== last[index] && index > 0) || now[0] !== onShow)) {
      onShow = host.date;
      untrack(() => show?.());
    }
  });
};
