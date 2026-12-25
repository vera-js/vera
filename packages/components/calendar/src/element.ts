/**
 * **<vera-calendar>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * One month as a `<table role="grid">`, rendered in light DOM (the APG date grid). A day is the `<td>` itself, focusable:
 * a button in every cell would be some thirty more nodes a month, a second accessible object inside the grid cell, and
 * no keys the grid does not handle anyway. Every date is a day number (shared-utils' `date-math`), so no zone and no
 * daylight saving moves one, and the reader's clock is read only for today.
 */
import { effect, html, isServer, signal, untrack } from '@verajs/core';
import type { Week } from '@verajs/components-utils';
import { adoptOwnSheet, dateOf, dayIn, dayOf, FIRST_DAY, isoOf, languageOf, LAST_DAY, monthOf, monthStart, parseDay, reflectName, weekdayOf, weekIn } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { RULES, SHEET } from './calendar/sheet.js';

/** What a page says of one day: a few characters drawn under the number (none: a dot), and the words added to the day's spoken name. */
export type CalendarNote = { text?: string; label: string };

/** What `define` hands the setup: the element, with its declared attributes and properties. */
export interface CalendarHost extends HTMLElement {
  value: string | null;
  min: string | null;
  max: string | null;
  month: string | null;
  today: string | null;
  firstDay: string | null;
  /** `narrow`; anything else is short. */
  weekdayFormat: string | null;
  /** `fit`: only the rows a month needs; anything else is six. */
  weeks: string | null;
  previousLabel: string | null;
  nextLabel: string | null;
  name: string | null;
  /** `range` or `multiple`; anything else is one date. */
  selection: string | null;
  /** Not null: each row begins with its week's number. */
  weekNumbers: string | null;
  /** How many months are shown, 1 to 12; `month` is the first of them. */
  months: string | null;
  /** Not null: the title is two menus, of months and of years. */
  monthMenus: string | null;
  unavailable: ((date: string) => boolean) | null;
  /** The page's own in the two buttons: a node or a template. Null: ours, a character. */
  previousIcon: unknown;
  nextIcon: unknown;
  /** Asked with each shown date; null for a day with nothing to say. */
  note: ((date: string) => CalendarNote | null | undefined) | null;
  isDisabled: boolean;
  /** One per element for life, and a setup runs again at every reconnect. Read only here; `_$`, so no build mangles it. */
  _$calendarForm$?: ElementInternals;
  /** A range's first press, for the form's callbacks: a value equal to the one before runs no effect that would give it up. */
  _$calendarFrom$?: { value: number | null };
}

const giveUp = ({ _$calendarFrom$: from }: CalendarHost): void => {
  if (from !== undefined) from.value = null;
};

/** The tag and the element's options, handed to core's `define` by `register.ts`. */
export const options = {
  tag: 'vera-calendar',
  attributes: ['value', 'min', 'max', 'month', 'today', 'first-day', 'weekday-format', 'weeks', 'previous-label', 'next-label', 'name', 'selection', 'week-numbers', 'months', 'month-menus'],
  props: { unavailable: null, note: null, previousIcon: null, nextIcon: null, isDisabled: false },
  /** There is no native control under it to submit. */
  formAssociated: true,
  /** It renders no `<slot>`. */
  ownsChildren: true,
  methods: {
    formResetCallback(this: CalendarHost) {
      giveUp(this);
      this.value = this.getAttribute('value');
    },
    formStateRestoreCallback(this: CalendarHost, state: unknown) {
      if (typeof state !== 'string') return;
      giveUp(this);
      this.value = state;
    },
    /** Its own `disabled` and a `<fieldset disabled>` around it both arrive here. */
    formDisabledCallback(this: CalendarHost, disabled: boolean) {
      this.isDisabled = disabled;
    },
  },
} as const;

/** Why the value is about to change. */
export type CalendarReason = 'pointer' | 'keyboard';
/** `beforecalendarselect`'s detail: both are values as the element holds them, a range as `first/last`, several dates with spaces between. */
export type CalendarSelectDetail = { value: string; previous: string | null; reason: CalendarReason };
/** `calendarmonth`'s detail: the month now shown, `YYYY-MM`. */
export type CalendarMonthDetail = { month: string };
/** `calendarday`'s detail: the day pressed, `YYYY-MM-DD`. */
export type CalendarDayDetail = { date: string; reason: CalendarReason };

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
/** A day in milliseconds: what `Intl` is given for a day number. */
const MS = 864e5;

/** The days a value holds: one, a range's two ends, or several. None when it is no value of the element's `selection`. */
const daysOf = ({ value, selection }: CalendarHost): number[] => {
  if (!value) return [];
  const range = selection === 'range';
  const days = (range ? value.split('/') : selection === 'multiple' ? value.trim().split(/\s+/) : [value]).map((date) => parseDay(date));
  if (days.includes(null) || (range && (days.length !== 2 || days[0]! > days[1]!))) return [];
  return days as number[];
};
const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
/** The month a `YYYY-MM` names, else null. */
const parseMonth = (value: string | null): number | null => {
  const first = parseDay(`${value}-01`);
  return first === null ? null : monthOf(first);
};
/** How many months are shown at once. */
const countOf = ({ months }: CalendarHost): number => (months !== null && /^([1-9]|1[0-2])$/.test(months) ? +months : 1);
/** The reader's own date, by the reader's clock and zone. */
const readersToday = (): number => {
  const now = new Date();
  return dayOf(now.getFullYear(), now.getMonth(), now.getDate());
};
/**
 * The ISO 8601 number of the week a day is in: weeks begin on Monday, and week 1 holds the year's first Thursday. So a week's
 * number is its Thursday's place in that Thursday's year.
 */
const isoWeek = (thursday: number): number => Math.floor((thursday - dayOf(Math.floor(monthOf(thursday) / 12), 0, 1)) / 7) + 1;
/** The day may be chosen. */
const selectable = (day: number, low: number, high: number, unavailable: CalendarHost['unavailable']): boolean =>
  day >= low && day <= high && !(typeof unavailable === 'function' && unavailable(isoOf(day)));

/** What one language needs: kept until the language changes, since a formatter is costly to make. */
type Words = {
  language: string | undefined;
  narrow: boolean;
  week: Week;
  heading: Intl.DateTimeFormat;
  spoken: Intl.DateTimeFormat;
  weekday: Intl.DateTimeFormat;
  digits: Intl.NumberFormat;
  /** The language's own words for a week, a month and a year, made only for a calendar that shows them. */
  names?: Intl.DisplayNames;
  /** The menus' own: a month alone, a year alone, and whether the language writes the year first. */
  menus?: { month: Intl.DateTimeFormat; year: Intl.DateTimeFormat; yearFirst: boolean };
};
/** Gregorian and UTC whatever the language's own calendar and the reader's zone: the dates are day numbers. */
const formatter = (language: string | undefined, parts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat =>
  new Intl.DateTimeFormat(language, { calendar: 'gregory', timeZone: 'UTC', ...parts });
const wordsIn = (language: string | undefined, narrow: boolean): Words => ({
  language,
  narrow,
  week: weekIn(language),
  heading: formatter(language, { month: 'long', year: 'numeric' }),
  spoken: formatter(language, { dateStyle: 'full' }),
  weekday: formatter(language, { weekday: narrow ? 'narrow' : 'short' }),
  digits: new Intl.NumberFormat(language),
});

const namesIn = (words: Words): Intl.DisplayNames => (words.names ??= new Intl.DisplayNames(words.language, { type: 'dateTimeField' }));
const menusIn = (words: Words): NonNullable<Words['menus']> =>
  (words.menus ??= {
    month: formatter(words.language, { month: 'long' }),
    year: formatter(words.language, { year: 'numeric' }),
    yearFirst: words.heading.formatToParts(0).find(({ type }) => type === 'year' || type === 'month')?.type === 'year',
  });

/** A page's icon, else our character. The button has its name already, so a title or a text in the icon is not read. */
const glyph = (icon: unknown, ours: string): unknown => (icon == null ? ours : html`<span data-vera-part="icon" aria-hidden="true">${icon}</span>`);

/** Development: what the attributes hold that cannot be read. Each code is named literally at its call. */
const warn = (host: CalendarHost): void => {
  const subject = '<vera-calendar>';
  if (host.selection !== null && host.selection !== 'range' && host.selection !== 'multiple')
    console.warn(diagnostic('calendar', subject, 'calendar-bad-selection', __DEV__ && PROSE['calendar-bad-selection'](host.selection)));
  if (host.value && daysOf(host).length === 0) console.warn(diagnostic('calendar', subject, 'calendar-bad-date', __DEV__ && PROSE['calendar-bad-date']('value', host.value)));
  for (const [name, value] of [['min', host.min], ['max', host.max], ['today', host.today]] as const)
    if (value && parseDay(value) === null) console.warn(diagnostic('calendar', subject, 'calendar-bad-date', __DEV__ && PROSE['calendar-bad-date'](name, String(value))));
  if (host.month && parseMonth(host.month) === null) console.warn(diagnostic('calendar', subject, 'calendar-bad-month', __DEV__ && PROSE['calendar-bad-month'](String(host.month))));
  if (host.firstDay !== null && !DAYS.includes(host.firstDay))
    console.warn(diagnostic('calendar', subject, 'calendar-bad-first-day', __DEV__ && PROSE['calendar-bad-first-day'](String(host.firstDay))));
  if (host.weekdayFormat !== null && host.weekdayFormat !== 'narrow' && host.weekdayFormat !== 'short')
    console.warn(diagnostic('calendar', subject, 'calendar-bad-weekday-format', __DEV__ && PROSE['calendar-bad-weekday-format'](host.weekdayFormat)));
  if (host.weeks !== null && host.weeks !== 'fit') console.warn(diagnostic('calendar', subject, 'calendar-bad-weeks', __DEV__ && PROSE['calendar-bad-weeks'](String(host.weeks))));
  if (host.months !== null && host.months !== '1' && countOf(host) === 1) console.warn(diagnostic('calendar', subject, 'calendar-bad-months', __DEV__ && PROSE['calendar-bad-months'](String(host.months))));
  const low = parseDay(host.min);
  const high = parseDay(host.max);
  if (low !== null && high !== null && low > high)
    console.warn(diagnostic('calendar', subject, 'calendar-empty-range', __DEV__ && PROSE['calendar-empty-range'](isoOf(low), isoOf(high))));
  const language = languageOf(host);
  if (language !== undefined && !/^en\b/.test(language) && (host.previousLabel === null || host.nextLabel === null))
    console.warn(diagnostic('calendar', subject, 'calendar-english-labels', __DEV__ && PROSE['calendar-english-labels'](language)));
};

export const setup = (host: CalendarHost) => {
  const server = isServer();
  if (server) reflectName(host);
  host.setAttribute('data-vera-calendar', '');
  /** A name on the element names the whole; the table is named by the month it shows. */
  if (!host.hasAttribute('role') && (host.hasAttribute('aria-label') || host.hasAttribute('aria-labelledby'))) host.setAttribute('role', 'group');

  /** Said here too: a server has no form callbacks. */
  if (host.hasAttribute('disabled')) host.isDisabled = true;

  const lowest = (): number => parseDay(host.min) ?? FIRST_DAY;
  const highest = (): number => parseDay(host.max) ?? LAST_DAY;

  const month = parseMonth(host.month);
  const chosen = daysOf(host)[0] ?? null;
  /** A server knows neither the reader's day nor, with no `lang`, the reader's language: it renders only what will match. */
  if (server && ((month ?? chosen ?? parseDay(host.today)) === null || languageOf(host) === undefined)) return undefined;

  /** The day holding the grid's one tab stop. The month shown is the one it is in. */
  const at = signal(
    month === null
      ? (chosen ?? clamp(parseDay(host.today) ?? readersToday(), lowest(), highest()))
      : chosen !== null && monthOf(chosen) >= month && monthOf(chosen) < month + countOf(host)
        ? chosen
        : monthStart(month),
  );
  /** The last month that may come first: months past `max` are shown only when there are too few before it. */
  const ending = (): number => Math.max(monthOf(lowest()), monthOf(highest()) - countOf(host) + 1);
  /** The first month shown, where there are several. Read through `leading`, which holds the tab stop's month within them. */
  const lead = signal(month ?? Math.min(monthOf(at.value), ending()));
  const leading = (day: number): number => clamp(lead.value, monthOf(day) - countOf(host) + 1, Math.min(monthOf(day), monthOf(LAST_DAY) - countOf(host) + 1));
  /** Over a server's markup the first render must match it, so the reader's today is marked just after. */
  const matching = signal(server || host.firstElementChild !== null);

  /** A range's first press, until the second makes the value; and the day the pointer is over meanwhile. */
  const from = signal<number | null>(null);
  const over = signal<number | null>(null);
  /** The value last acted on: a write of our own moves nothing. And the selection, which gives up a waiting day when it changes. */
  let seen = host.value;
  let kind = host.selection;

  let words: Words | undefined;
  const speech = (): Words => {
    const language = languageOf(host);
    const narrow = host.weekdayFormat === 'narrow';
    if (words === undefined || words.language !== language || words.narrow !== narrow) words = wordsIn(language, narrow);
    return words;
  };
  /** The first day of the week, Sunday 0. */
  const weekStart = (week: Week): number => {
    const given = DAYS.indexOf(host.firstDay ?? '');
    return given === -1 ? week.first : given;
  };

  /** The host's own window, so a listener's `instanceof` reads its realm's classes. */
  const own = (): Window & typeof globalThis => host.ownerDocument.defaultView as Window & typeof globalThis;
  const show = (day: number, first = leading(day)): void => {
    at.value = day;
    lead.value = first;
    over.value = null;
    host.month = isoOf(monthStart(first)).slice(0, 7);
  };
  /** A move of the user's: the app hears of a new month, to load what it shows there. */
  const move = (day: number, first = leading(day)): void => {
    const before = leading(at.value);
    show(day, first);
    if (first !== before) host.dispatchEvent(new (own().CustomEvent)('calendarmonth', { detail: { month: host.month! } satisfies CalendarMonthDetail, bubbles: true }));
  };
  /** The day that holds the tab stop when `first` comes first: the one that does, or its date in the nearest month shown. */
  const within = (first: number): number => dayIn(clamp(monthOf(at.value), first, first + countOf(host) - 1), dateOf(at.value));
  /** Another month first, and none past `min` or `max`. */
  const open = (month: number): void => {
    const next = clamp(month, monthOf(lowest()), ending());
    move(within(next), next);
  };
  /** The buttons: the months shown move by one. One given past the ends turns back only. */
  const turn = (by: number): void => {
    const before = leading(at.value);
    if (by < 0 ? before > monthOf(lowest()) : before < ending()) open(before + by);
  };
  /** The years listed where `min` or `max` names no end: a hundred before the first day shown, and ten after. */
  const born = Math.floor(monthOf(at.value) / 12);
  /** A menu's events are its own: the page hears `change` for a chosen day only. */
  const onMenu = (event: Event): void => {
    event.stopPropagation();
    if (event.type !== 'change') return;
    const menu = event.target as HTMLSelectElement;
    const asked = +menu.value;
    /** Put back first: `min` and `max` may allow another month or none, and a render writes only what changed since the last. */
    menu.value = String(leading(at.value));
    open(asked);
  };
  /** Days stop at the ends of the months that hold `min` and `max`, so every day shown can be reached. */
  const step = (days: number): void => move(clamp(at.value + days, monthStart(monthOf(lowest())), dayIn(monthOf(highest()), 31)));
  /** Months keep the date, or take the month's last; past the first or last month nothing moves. */
  const page = (months: number): void => {
    const now = monthOf(at.value);
    const first = monthOf(lowest());
    const last = monthOf(highest());
    if (months < 0 ? now <= first : now >= last) return;
    move(dayIn(clamp(now + months, first, last), dateOf(at.value)));
  };
  /** Every day from a range's start, which can be chosen, to the other can be too: a range never covers one that cannot. */
  const clear = (start: number, other: number): boolean => {
    const { unavailable } = host;
    if (!selectable(other, lowest(), highest(), unavailable)) return false;
    /** Between two days inside `min` and `max` only the function can refuse one. */
    if (typeof unavailable === 'function') for (let day = Math.min(start, other) + 1; day < Math.max(start, other); day++) if (unavailable(isoOf(day))) return false;
    return true;
  };
  /** False for a day that is refused, by us or by the page. */
  const take = (day: number, reason: CalendarReason): boolean => {
    if (host.isDisabled || !selectable(day, lowest(), highest(), host.unavailable)) return false;
    const previous = host.value;
    let value = isoOf(day);
    if (host.selection === 'range') {
      const start = from.value;
      /** The first press, or one past a day that cannot be chosen, which starts again there. */
      if (start === null || !clear(start, day)) {
        from.value = day;
        return true;
      }
      value = `${isoOf(Math.min(start, day))}/${isoOf(Math.max(start, day))}`;
    } else if (host.selection === 'multiple') {
      const now = daysOf(host);
      value = (now.includes(day) ? now.filter((other) => other !== day) : [...now, day]).sort((a, b) => a - b).map((other) => isoOf(other)).join(' ');
    }
    if (value === previous) {
      from.value = null;
      return true;
    }
    const detail: CalendarSelectDetail = { value, previous, reason };
    if (!host.dispatchEvent(new (own().CustomEvent)('beforecalendarselect', { detail, bubbles: true, cancelable: true }))) return false;
    from.value = null;
    seen = value;
    host.value = value;
    host.dispatchEvent(new (own().Event)('input', { bubbles: true }));
    host.dispatchEvent(new (own().Event)('change', { bubbles: true }));
    return true;
  };
  /** Each press is said, the chosen day's again too: a page that shows the calendar in a popup closes it by this. */
  const choose = (day: number, reason: CalendarReason): void => {
    if (take(day, reason)) host.dispatchEvent(new (own().CustomEvent)('calendarday', { detail: { date: isoOf(day), reason } satisfies CalendarDayDetail, bubbles: true }));
  };

  /** The day cell an event happened in. */
  const cellOf = (event: Event): HTMLElement | null => (event.target as Element).closest<HTMLElement>('td[data-date]');
  const onKeyDown = (event: KeyboardEvent): void => {
    const cell = cellOf(event);
    if (cell === null || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key;
    const paging = key === 'PageUp' || key === 'PageDown';
    if (event.shiftKey && !paging) return;
    if (paging) page((key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1));
    else if (key === 'ArrowUp') step(-7);
    else if (key === 'ArrowDown') step(7);
    else if (key === 'ArrowLeft' || key === 'ArrowRight') step((key === 'ArrowRight') === cell.matches(':dir(rtl)') ? -1 : 1);
    else if (key === 'Home' || key === 'End') {
      const into = (weekdayOf(at.value) - weekStart(speech().week) + 7) % 7;
      step(key === 'Home' ? -into : 6 - into);
    } else if (key === 'Enter' || key === ' ') {
      if (!event.repeat) choose(at.value, 'keyboard');
    } else if (key === 'Escape' && from.value !== null) from.value = null;
    else return;
    event.preventDefault();
  };
  /** Only while a range waits for its other end: the days it would cover are shown. */
  const onPointerOver = (event: PointerEvent): void => {
    if (from.value !== null) over.value = parseDay(cellOf(event)?.getAttribute('data-date'));
  };
  const onClick = (event: MouseEvent): void => {
    /** A press on the words of a `<label>`, or beside the days: to the day Tab goes to, unless the focus is in here. A script's click moves none, as in a native field. */
    if (event.composedPath()[0] === host) {
      if (event.isTrusted && !host.matches(':focus-within')) host.querySelector<HTMLElement>('td[tabindex="0"]')?.focus();
      return;
    }
    const cell = cellOf(event);
    if (cell !== null) {
      const day = parseDay(cell.getAttribute('data-date'));
      if (day === null || host.isDisabled) return;
      /** Where a press does not focus the cell, the tab stop still follows it. */
      show(day);
      /** detail 0: a click no pointer made, a screen reader's. */
      choose(day, event.detail === 0 ? 'keyboard' : 'pointer');
      return;
    }
    const part = (event.target as Element).closest('button')?.getAttribute('data-vera-part');
    if (part === 'previous') turn(-1);
    else if (part === 'next') turn(1);
  };
  /**
   * The heading is live, so a month turned by a button is said once. Not while a day has focus: there the day itself is
   * said, its month included, and the heading would be a second voice.
   */
  const live = (how: 'off' | 'polite'): void => host.querySelector('[data-vera-part="heading"]')?.setAttribute('aria-live', how);
  const onFocusIn = (event: FocusEvent): void => {
    const day = parseDay(cellOf(event)?.getAttribute('data-date'));
    /** A menu says its own new choice too. */
    if (day !== null || (event.target as Element).localName === 'select') live('off');
    if (day === null) return;
    if (day !== at.value) show(day);
  };
  /** The render took the focused cell's place from the month, and with its `tabindex` an engine takes the focus. */
  let taken = false;
  const onFocusOut = (event: FocusEvent): void => {
    const cell = event.target as HTMLElement;
    if (cell.localName === 'td' && event.relatedTarget === null && !cell.hasAttribute('tabindex') && !host.isDisabled) taken = true;
    live('polite');
  };

  if (!server) {
    const form = (host._$calendarForm$ ??= host.attachInternals?.());
    host._$calendarFrom$ = from;
    /** Both before the render (50), so a value or a month a script wrote is shown in that same render. */
    effect(
      () => {
        reflectName(host);
        const value = host.value;
        const day = daysOf(host)[0];
        /** Emptied, it says so in its state: with none, going back to the page would bring the attribute's date again. */
        if (day === undefined && value !== host.getAttribute('value')) form?.setFormValue?.(null, '');
        else form?.setFormValue?.(day === undefined ? null : value);
        if (kind !== host.selection) {
          kind = host.selection;
          from.value = null;
        }
        if (value === seen) return;
        seen = value;
        from.value = null;
        if (day !== undefined) untrack(() => show(day));
      },
      { priority: 25 },
    );
    effect(
      () => {
        const asked = parseMonth(host.month);
        /** Read, so that a change of `months` shows `month` first again. */
        countOf(host);
        if (asked === null) return;
        untrack(() => {
          if (asked !== leading(at.value)) show(within(asked), asked);
        });
      },
      { priority: 26 },
    );
    effect(
      () => {
        adoptOwnSheet(host, SHEET, RULES);
        host.addEventListener('keydown', onKeyDown);
        host.addEventListener('click', onClick);
        host.addEventListener('pointerover', onPointerOver);
        host.addEventListener('focusin', onFocusIn);
        host.addEventListener('focusout', onFocusOut);
        return () => {
          host.removeEventListener('keydown', onKeyDown);
          host.removeEventListener('click', onClick);
          host.removeEventListener('pointerover', onPointerOver);
          host.removeEventListener('focusin', onFocusIn);
          host.removeEventListener('focusout', onFocusOut);
        };
      },
      { timing: 'layout' },
    );
    /** A render reuses the cells by place, so focus moves to the cell that now holds the tab stop's day. */
    effect(
      () => {
        const cell = host.querySelector<HTMLElement>(`td[data-date="${isoOf(at.value)}"]`);
        const focused = (host.getRootNode() as Document | ShadowRoot).activeElement ?? null;
        /** Only where focus is nowhere: an engine may say it late, and the user may be elsewhere by then. */
        const nowhere = host.ownerDocument.activeElement === host.ownerDocument.body;
        if (cell !== null && focused !== cell && ((taken && nowhere) || (focused?.localName === 'td' && host.contains(focused)))) cell.focus();
        taken = false;
      },
      { timing: 'layout' },
    );
    effect(() => {
      matching.value = false;
    });
    if (__DEV__)
      effect(() => {
        const win = host.ownerDocument.defaultView;
        if (win === null) return undefined;
        const timer = win.setTimeout(() => warn(host), 0);
        return () => win.clearTimeout(timer);
      });
  }

  return () => {
    const said = speech();
    const { week, heading, spoken, weekday, digits } = said;
    const stop = at.value;
    const range = host.selection === 'range';
    const chosen = daysOf(host);
    /** A range waiting for its other end shows what it would cover, and tells a screen reader the end there is. */
    const pending = range ? from.value : null;
    const other = pending === null ? null : (over.value ?? stop);
    const ends = pending === null ? chosen : clear(pending, other!) ? [Math.min(pending, other!), Math.max(pending, other!)] : [pending, pending];
    const today = parseDay(host.today) ?? (matching.value ? null : readersToday());
    const low = lowest();
    const high = highest();
    const disabled = host.isDisabled;
    const { unavailable, note } = host;
    const start = weekStart(week);
    const shown = leading(stop);
    const count = countOf(host);
    /** Several months are one title, "December 2026 – January 2027", as the engine writes the language's own. */
    const title = count === 1 ? heading.format(monthStart(shown) * MS) : heading.formatRange(monthStart(shown) * MS, monthStart(shown + count - 1) * MS);

    const names: unknown[] = [];
    const weekName = host.weekNumbers === null ? null : namesIn(said).of('weekOfYear');
    if (weekName !== null) names.push(html`<td></td>`);
    /** Day 3, 1970-01-04, was a Sunday. */
    for (let i = 0; i < 7; i++) names.push(html`<th scope="col" data-vera-part="weekday">${weekday.format((3 + start + i) * MS)}</th>`);

    const fit = host.weeks === 'fit';
    /** The row that holds the focus may go, with no word from the engine: the day the tab stop is on takes it. */
    if (fit && !server) taken = host.querySelector('td:focus') !== null;
    const rowsOf = (month: number): unknown[] => {
      const first = monthStart(month);
      const last = dayIn(month, 31);
      /** Six rows whatever the month, so turning a page never moves what is under the calendar, unless the page asks for those the month needs. */
      const rows: unknown[] = [];
      let day = first - ((weekdayOf(first) - start + 7) % 7);
      for (let row = 0; row < 6 && !(fit && day > last); row++) {
        const empty = day > last;
        const cells: unknown[] = [];
        if (weekName !== null) {
          /** The row's Thursday is in the ISO week most of the row is in, whatever day the row begins on. */
          const number = empty ? '' : digits.format(isoWeek(day + ((4 - start + 7) % 7)));
          cells.push(html`<th scope="row" data-vera-part=${empty ? null : 'week'} aria-label=${empty ? null : `${weekName} ${number}`}>${number}</th>`);
        }
        /** One template for a day and for an empty cell: two would replace the node, and the focus in it, at each new month. */
        for (let i = 0; i < 7; i++, day++) {
          const inside = day >= first && day <= last;
          const noted = inside && typeof note === 'function' ? note(isoOf(day)) : null;
          const mark = noted ? (noted.text ?? '') : null;
          const name = inside ? spoken.format(day * MS) + (noted?.label ? `, ${noted.label}` : '') : null;
          if (range) {
            const covered = inside && ends.length === 2 && day >= ends[0]! && day <= ends[1]!;
            const place = !covered ? null : `${pending === null ? '' : 'preview '}${day === ends[0] ? 'start' : ''}${day === ends[0] && day === ends[1] ? ' ' : ''}${day === ends[1] ? 'end' : ''}${day > ends[0]! && day < ends[1]! ? 'middle' : ''}`;
            cells.push(
              html`<td data-vera-part=${inside ? 'day' : null} data-date=${inside ? isoOf(day) : null} data-weekend=${inside && week.weekend.includes((start + i) % 7) ? '' : null} data-range=${place} tabindex=${!inside || disabled ? null : day === stop ? '0' : '-1'} data-note=${mark} aria-label=${name} aria-selected=${pending === null ? (covered ? 'true' : null) : inside && day === pending ? 'true' : null} aria-current=${inside && day === today ? 'date' : null} aria-disabled=${inside && (disabled || !selectable(day, low, high, unavailable)) ? 'true' : null}>${inside ? digits.format(dateOf(day)) : ''}</td>`,
            );
            continue;
          }
          cells.push(
            html`<td data-vera-part=${inside ? 'day' : null} data-date=${inside ? isoOf(day) : null} data-weekend=${inside && week.weekend.includes((start + i) % 7) ? '' : null} tabindex=${!inside || disabled ? null : day === stop ? '0' : '-1'} data-note=${mark} aria-label=${name} aria-selected=${inside && chosen.includes(day) ? 'true' : null} aria-current=${inside && day === today ? 'date' : null} aria-disabled=${inside && (disabled || !selectable(day, low, high, unavailable)) ? 'true' : null}>${inside ? digits.format(dateOf(day)) : ''}</td>`,
          );
        }
        rows.push(html`<tr aria-hidden=${empty ? 'true' : null}>${cells}</tr>`);
      }
      return rows;
    };
    /** One table of several has its own month over it. */
    const tables = (): unknown => {
      const all: unknown[] = [];
      for (let month = shown; month < shown + count; month++) {
        const title = heading.format(monthStart(month) * MS);
        all.push(html`<table role="grid" data-vera-part="grid" aria-label=${title} aria-multiselectable=${range || host.selection === 'multiple' ? 'true' : null} aria-disabled=${disabled ? 'true' : null}><caption data-vera-part="caption" ?hidden=${count === 1}>${title}</caption><thead aria-hidden="true"><tr>${names}</tr></thead><tbody>${rowsOf(month)}</tbody></table>`);
      }
      return html`<div data-vera-part="months">${all}</div>`;
    };

    /** Each option's value is the month it shows, as a count of months. */
    const menus = (): unknown => {
      const { month, year, yearFirst } = menusIn(said);
      const at = Math.floor(shown / 12);
      const option = (value: number, text: string, off: boolean): unknown => html`<option value=${value} ?disabled=${off} ?selected=${value === shown} .selected=${value === shown}>${text}</option>`;
      const months: unknown[] = [];
      for (let value = at * 12; value < at * 12 + 12; value++) months.push(option(value, month.format(monthStart(value) * MS), value < monthOf(low) || value > ending()));
      const years: unknown[] = [];
      const from = Math.min(at, low === FIRST_DAY ? Math.max(1, born - 100) : Math.floor(monthOf(low) / 12));
      const to = Math.max(at, high === LAST_DAY ? Math.min(9999, born + 10) : Math.floor(ending() / 12));
      for (let each = from; each <= to; each++) years.push(option(each * 12 + (shown % 12), year.format(monthStart(each * 12) * MS), false));
      const both = [
        html`<select data-vera-part="month-menu" aria-label=${namesIn(said).of('month')} ?disabled=${disabled} @input=${onMenu} @change=${onMenu}>${months}</select>`,
        html`<select data-vera-part="year-menu" aria-label=${namesIn(said).of('year')} ?disabled=${disabled} @input=${onMenu} @change=${onMenu}>${years}</select>`,
      ];
      return html`<span data-vera-part="menus">${yearFirst ? both.reverse() : both}</span>`;
    };
    const menued = host.monthMenus !== null;
    /** Ours are mirrored characters: right to left, the text layout turns them, and the sheet turns an icon. */
    const back = glyph(host.previousIcon, '‹');
    const on = glyph(host.nextIcon, '›');
    if (count > 1 || menued)
      return html`<div data-vera-part="header" ?data-several=${!menued} ?data-menus=${menued}><button type="button" data-vera-part="previous" aria-label=${host.previousLabel ?? 'Previous month'} ?disabled=${disabled} aria-disabled=${shown <= monthOf(low) ? 'true' : null}>${back}</button><div data-vera-part="heading" aria-live="polite">${title}</div>${menued ? menus() : null}<button type="button" data-vera-part="next" aria-label=${host.nextLabel ?? 'Next month'} ?disabled=${disabled} aria-disabled=${shown >= ending() ? 'true' : null}>${on}</button></div>${tables()}`;
    return html`<div data-vera-part="header"><button type="button" data-vera-part="previous" aria-label=${host.previousLabel ?? 'Previous month'} ?disabled=${disabled} aria-disabled=${shown <= monthOf(low) ? 'true' : null}>${back}</button><div data-vera-part="heading" aria-live="polite">${title}</div><button type="button" data-vera-part="next" aria-label=${host.nextLabel ?? 'Next month'} ?disabled=${disabled} aria-disabled=${shown >= ending() ? 'true' : null}>${on}</button></div><table role="grid" data-vera-part="grid" aria-label=${title} aria-multiselectable=${range || host.selection === 'multiple' ? 'true' : null} aria-disabled=${disabled ? 'true' : null}><thead aria-hidden="true"><tr>${names}</tr></thead><tbody>${rowsOf(shown)}</tbody></table>`;
  };
};
