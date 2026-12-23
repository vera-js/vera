/**
 * **<vera-date-picker>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's own `<input type="date">`, read where it is and never moved: the engine's segments, its validity, its ISO
 * value in the form, and the whole field with no script. The element adds a button after it and a popover holding a
 * `<vera-calendar>`, made at the first opening, so a closed picker costs two nodes and a calendar never opened costs none;
 * its placement (an anchor name on the input, the popup pointed at it) is written at that opening too.
 * An `<input type="datetime-local">` is served too: the calendar writes its day and leaves its time.
 * Two date inputs are a range: its first day and its last, one calendar for both.
 * The input is the one truth: the calendar is filled from it at each opening and while open, and a day chosen is written
 * back to it as a user's edit is. Opening, Escape, a press outside and the top layer are the platform's (`popover="auto"`).
 */
import { effect, flush, isServer } from '@verajs/core';
import type { Borrowed, StandIn } from '@verajs/components-utils';
import { adoptOwnSheet, borrow, createStandIn, CROSSED, dayOf, isoOf, labelName, markCrossed, nextId, parseDay } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { LOOK, SHEET, WORKS } from './date-picker/sheet.js';

/** The tag and the element's declared options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-date-picker', ownsChildren: true } as const;

/** What is used of a `<vera-calendar>`. */
type Calendar = HTMLElement & { value: string | null; min: string | null; max: string | null; month: string | null; selection: string | null };

const MARK = 'data-vera-date-picker';
/** The inputs served, a day alone or a day and a time. */
const FIELD = 'input:is([type="date"],[type="datetime-local"])';
/** The day in an input's value, its `min` or its `max`: `YYYY-MM-DD`, or nothing. */
const dayIn = (value: string): string => value.slice(0, 10);
/** The days a preset's value names: ISO dates, or `today` with days added or taken, one or two with a slash between. Null for anything else. */
const presetDays = (value: string, count: number): string[] | null => {
  const now = new Date();
  const today = dayOf(now.getFullYear(), now.getMonth(), now.getDate());
  const days = value.split('/').map((each) => {
    const found = /^today([+-]\d{1,5})?$/.exec(each.trim());
    return found === null ? parseDay(each.trim()) : today + +(found[1] ?? 0);
  });
  if (days.length !== count || days.includes(null) || days[0]! > days[count - 1]!) return null;
  return days.map((day) => isoOf(day!));
};
/** By the attribute: an engine that has no date input (WebKit on Windows and Linux) says "text" for its `type`. */
const isDay = (input: Element): boolean => input.matches('[type="date"]');
/** What an input holds with another day: its time is kept, or the day's first, and either end of a limit that falls on that day holds. */
const onDay = (input: HTMLInputElement, day: string): string => {
  if (day === '' || isDay(input)) return day;
  const value = `${day}T${input.value.slice(11) || '00:00'}`;
  return input.min !== '' && value < input.min ? input.min : input.max !== '' && value > input.max ? input.max : value;
};
const SVG = 'http://www.w3.org/2000/svg';

/** The calendar glyph: a frame, its line and two rings, in the text's color. */
const glyph = (doc: Document): SVGElement => {
  const svg = doc.createElementNS(SVG, 'svg');
  for (const [name, value] of [['viewBox', '0 0 24 24'], ['width', '1.25em'], ['height', '1.25em'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '2'], ['aria-hidden', 'true']])
    svg.setAttribute(name, value);
  const path = svg.appendChild(doc.createElementNS(SVG, 'path'));
  path.setAttribute('d', 'M4 5h16v16H4zM4 10h16M8 2v5M16 2v5');
  return svg;
};

/** Sets an attribute the author did not write, and answers how to take it off again. */
const give = (node: Element, name: string, value: string): (() => void) => {
  if (node.hasAttribute(name)) return () => {};
  node.setAttribute(name, value);
  return () => node.removeAttribute(name);
};

/** The button, the popover and the keys around one input, or a range's two. Returns `refresh`, for a changed attribute, and `release`. */
const serve = (host: HTMLElement, inputs: readonly HTMLInputElement[]): { refresh: () => void; release: () => void } => {
  const input = inputs[0]!;
  const last = inputs[inputs.length - 1]!;
  const range = last !== input;
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const id = nextId('vdp');
  const undo: (() => void)[] = [];
  /** The popover is showing, as its own `beforetoggle` last said: `toggle` comes a task later, and no selector is needed that an engine might not parse. */
  let shown = false;
  /** Where focus goes back to: an input when a key in it opened the calendar, else the button. */
  let opener: HTMLElement | null = null;

  const own = host.querySelector<HTMLButtonElement>('button[data-vera-part="trigger"]');
  const trigger = own ?? doc.createElement('button');
  if (own === null) {
    trigger.setAttribute('data-vera-part', 'trigger');
    trigger.append(glyph(doc));
    /** Not in the label: its text would be part of the input's name. */
    const label = last.closest('label');
    (label !== null && host.contains(label) ? label : last).after(trigger);
    undo.push(() => trigger.remove());
  }
  const theirs = host.querySelector<HTMLElement>(':scope > [data-vera-part="popup"]');
  const popup = theirs ?? doc.createElement('div');
  undo.push(give(popup, 'popover', 'auto'), give(popup, 'id', `${id}-popup`), give(popup, 'role', 'dialog'));
  if (theirs === null) {
    popup.setAttribute('data-vera-part', 'popup');
    host.append(popup);
    undo.push(() => popup.remove());
  }
  for (const each of inputs) undo.push(give(each, MARK, 'input'));
  for (const [node, value] of [[trigger, 'trigger'], [popup, 'popup']] as const) undo.push(give(node, MARK, value));
  /** The platform's own opening: its invoker keeps a press on the button from dismissing first, and says expanded or not. */
  undo.push(give(trigger, 'popovertarget', popup.id), give(trigger, 'type', 'button'), give(trigger, 'aria-haspopup', 'dialog'));

  /**
   * The popover is placed at the input, beside any anchor name the page gave it, from the first opening on: a picker
   * never opened writes no style, and one removed before then has nothing of ours to take off.
   */
  const name = `--_vera-date-picker-${id}`;
  const use = (anchorName: string) => popup.style.setProperty('--_vera-date-picker-anchor', anchorName);
  let standIn: StandIn | null = null;
  const place = (): StandIn => {
    if (standIn !== null) return standIn;
    const before = input.style.getPropertyValue('anchor-name');
    input.style.setProperty('anchor-name', before === '' || before === 'none' ? name : `${before}, ${name}`);
    undo.push(() => input.style.setProperty('anchor-name', before));
    /** The pointer goes with the element: an author's own popover stays, and keeps no property of ours, nor an empty `style`. */
    const styled = popup.hasAttribute('style');
    undo.push(() => {
      popup.style.removeProperty('--_vera-date-picker-anchor');
      if (!styled && popup.getAttribute('style') === '') popup.removeAttribute('style');
    });
    use(name);
    standIn = createStandIn({ popup, trigger: input, parent: host, name, use, part: 'point' });
    return standIn;
  };

  undo.push(() => popup.removeAttribute(CROSSED));

  /** A disabled button of the author's stays disabled. */
  const locked = trigger.disabled;
  /** Not to be edited now: read at use, a disabled `<fieldset>` included. */
  const off = (): boolean => inputs.some((each) => each.matches(':disabled') || each.readOnly);

  /** Named after the input, so two pickers on one page have two names: "Choose date, Departure". */
  const nameIsOurs = own === null;
  const popupNameIsOurs = !popup.hasAttribute('aria-label') && !popup.hasAttribute('aria-labelledby');
  const callIt = () => {
    const label = inputs.map((each) => labelName(each)).filter((name) => name !== '').join(', ');
    const text = `${host.getAttribute('trigger-label') ?? 'Choose date'}${label === '' ? '' : `, ${label}`}`;
    if (nameIsOurs) trigger.setAttribute('aria-label', text);
    if (popupNameIsOurs) popup.setAttribute('aria-label', text);
  };
  if (popupNameIsOurs) undo.push(() => popup.removeAttribute('aria-label'));

  const calendar = (): Calendar | null => popup.querySelector<Calendar>('[data-vera-calendar]');
  /** The calendar says what the input says. Equal writes do nothing. */
  const fill = (to: Calendar) => {
    const first = dayIn(input.value);
    const end = dayIn(last.value);
    to.min = dayIn(input.min) || null;
    to.max = dayIn(last.max) || null;
    if (range) to.selection = 'range';
    /** Half a range, or one typed the wrong way round, is none: the days are still in the inputs. */
    to.value = !range ? first || null : first !== '' && first <= end ? `${first}/${end}` : null;
  };
  if (range)
    undo.push(() => {
      const to = calendar();
      if (to !== null) to.selection = null;
    });
  /** What an opening writes on the page's own clear and preset buttons, from the first on: theirs stays, and ours is taken off with the rest. */
  let lent: Borrowed | null = null;
  const mark = (button: HTMLButtonElement, name: string, value: string | null): void => {
    lent ??= /*@__NOINLINE__*/ borrow();
    if (value === null) lent.undo(button, name);
    else lent.write(button, name, value);
  };
  undo.push(() => lent?.giveBack());
  /** The day an opening shows: that of the input it was opened from, else the first there is. */
  const shownDay = (): string => dayIn(opener === last && last.value !== '' ? last.value : input.value || last.value);
  /** At an opening: the input's month again, whatever was paged to last time. False when there is no calendar to show. */
  const prepare = (): boolean => {
    let to = calendar();
    if (to === null) {
      /** The registry of the window this module loaded in, which is the host's own class's, wherever the host has moved. */
      const Class = customElements.get('vera-calendar');
      if (Class === undefined) return false;
      to = new Class() as Calendar;
      fill(to);
      if (range && shownDay() !== '') to.month = shownDay().slice(0, 7);
      popup.append(to);
    } else {
      /** The last opening may have been left with only a first day pressed: another selection, once, gives that up. */
      if (range) {
        to.selection = null;
        flush();
      }
      fill(to);
      /** A new range shows its first day's month, so the month asked for comes after it. */
      if (range) flush();
      if (shownDay() !== '') to.month = shownDay().slice(0, 7);
    }
    return true;
  };
  /**
   * The chosen day, else the grid's tab stop: what the calendar renders is read, so what is queued is rendered
   * first: a page may have a scheduler of its own, and a key pressed while open comes right after a write.
   */
  const focusDay = () => {
    flush();
    const day = shownDay();
    const chosen = day === '' ? null : popup.querySelector<HTMLElement>(`td[data-date="${day}"]`);
    (chosen ?? popup.querySelector<HTMLElement>('td[tabindex="0"]'))?.focus();
  };
  /** The button that empties the inputs: the page's own, or made at an opening when `clear-label` gives its word. */
  const clearer = (): void => {
    let button = popup.querySelector<HTMLButtonElement>('button[data-vera-part="clear"]');
    const word = host.getAttribute('clear-label');
    if (button === null) {
      if (!word) return;
      const made = (button = doc.createElement('button'));
      made.type = 'button';
      made.setAttribute('data-vera-part', 'clear');
      made.setAttribute(MARK, 'clear');
      made.textContent = word;
      popup.append(made);
      undo.push(() => made.remove());
    }
    mark(button, 'disabled', inputs.every((each) => each.value === '') ? '' : null);
  };
  /** The page's own buttons in its popover, each with the days it means. One outside `min` and `max` says so and does nothing. */
  const presets = (): void => {
    for (const button of popup.querySelectorAll<HTMLButtonElement>('button[data-vera-part="preset"]')) {
      const days = presetDays(button.value, inputs.length);
      if (__DEV__ && days === null) console.warn(diagnostic('date-picker', `<${host.localName}>`, 'date-picker-bad-preset', __DEV__ && PROSE['date-picker-bad-preset'](button.value, range ? 'two' : 'one')));
      const min = dayIn(input.min);
      const max = dayIn(last.max);
      mark(button, 'aria-disabled', days === null || (min !== '' && days[0]! < min) || (max !== '' && days[inputs.length - 1]! > max) ? 'true' : null);
    }
  };
  const focusInside = (): boolean => popup.contains((popup.getRootNode() as Document | ShadowRoot).activeElement);

  const onBeforeToggle = (event: Event) => {
    if ((event as ToggleEvent).newState !== 'open') {
      shown = false;
      /** Escape and a chosen day leave focus inside; a press or a Tab elsewhere has moved it already. */
      if (focusInside()) (opener ?? trigger).focus();
      return;
    }
    /** Refused: no `toggle` comes, so the stand-in is put away here. */
    if (off()) {
      event.preventDefault();
      standIn?.closed();
      return;
    }
    if (!prepare()) {
      event.preventDefault();
      standIn?.closed();
      console.warn(diagnostic('date-picker', `<${host.localName}>`, 'date-picker-no-calendar', __DEV__ && PROSE['date-picker-no-calendar']()));
      return;
    }
    /** An opening by a script or another invoker is placed here; the button and the keys placed theirs already. */
    place();
    callIt();
    clearer();
    presets();
    shown = true;
    markCrossed(popup);
  };
  const onToggle = (event: Event) => {
    if ((event as ToggleEvent).newState !== 'open') {
      opener = null;
      standIn?.closed();
      return;
    }
    /** An `autofocus` of the author's in the popover has won already. */
    if (!focusInside()) focusDay();
  };

  const onTriggerClick = () => {
    /** Safari focuses no button at a press, and focus is to come back here. */
    trigger.focus();
    opener = null;
    /** Before the platform's own `popovertarget` action, which runs after this event. */
    if (!shown) place().over();
  };
  /**
   * The keys that open the engine's own picker in the field: Space in Chromium and Firefox, Alt+ArrowDown and F4 in
   * Chromium, its indicator hidden or not. They open the calendar instead, so a field has one.
   */
  const onKeyDown = (event: KeyboardEvent) => {
    const { key } = event;
    const target = inputs.find((each) => each === event.target);
    if (target === undefined || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || off()) return;
    if (event.altKey ? key !== 'ArrowDown' : key !== ' ' && key !== 'F4') return;
    event.preventDefault();
    if (event.repeat) return;
    if (shown) return focusDay();
    opener = target;
    place().over();
    popup.showPopover();
  };
  /** Typed while the calendar is open: it follows. */
  const onInput = (event: Event) => {
    const to = calendar();
    if (to === null) return;
    /** The calendar's own two are the input's to say, once. */
    if (event.target === to) event.stopPropagation();
    else if (shown && inputs.includes(event.target as HTMLInputElement)) {
      fill(to);
      clearer();
    }
  };

  /** The days written to the inputs as a user's edit is: all of them first, so no listener reads half a range. */
  const write = (days: readonly string[]) => {
    const next = inputs.map((each, i) => onDay(each, days[i]!));
    /** Both on one day, each with its own time: the end is no earlier than the start. A day alone has no time to raise. */
    if (range && isDay(last) === isDay(input) && next[1]! < next[0]!) next[1] = next[0]!;
    const changed = inputs.filter((each, i) => each.value !== next[i]);
    /** The prototype's setter, not the instance's: React tracks a controlled value through an own-property setter. */
    const { set } = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value')!;
    for (const each of changed) set!.call(each, next[inputs.indexOf(each)]);
    for (const each of changed) {
      each.dispatchEvent(new win.Event('input', { bubbles: true, composed: true }));
      each.dispatchEvent(new win.Event('change', { bubbles: true }));
    }
  };

  /**
   * A day was chosen, the one already chosen included, which the calendar says nothing about: after its own listener, the
   * day pressed is its value. A refused or canceled one is not.
   */
  const onChoose = (event: Event) => {
    const { key } = event as KeyboardEvent;
    /** The calendar took the key, so it was one that chooses, with no modifier. */
    if (event.type === 'keydown' && (!event.defaultPrevented || (key !== 'Enter' && key !== ' ') || (event as KeyboardEvent).repeat)) return;
    /** The button's own press, by any key too, is a click. */
    const clear = event.type === 'click' ? (event.target as Element).closest?.<HTMLButtonElement>('button[data-vera-part="clear"]') : null;
    if (clear) {
      if (off()) return;
      /** Safari focuses no button at a press, and focus goes back only from inside. */
      clear.focus();
      popup.hidePopover();
      return write(inputs.map(() => ''));
    }
    const preset = event.type === 'click' ? (event.target as Element).closest?.<HTMLButtonElement>('button[data-vera-part="preset"]') : null;
    if (preset) {
      const days = presetDays(preset.value, inputs.length);
      if (off() || days === null || preset.getAttribute('aria-disabled') === 'true') return;
      preset.focus();
      popup.hidePopover();
      return write(days);
    }
    const to = calendar();
    const cell = event.composedPath().find((node) => (node as Element).matches?.('td[data-date]')) as Element | undefined;
    if (to === null || cell === undefined || !to.contains(cell) || off()) return;
    if (range) {
      /** A refused day, or a range with only its first: the calendar marks that one as not made yet. */
      if (cell.getAttribute('aria-disabled') === 'true' || !to.value) return;
      flush();
      if (to.querySelector('[data-range~="preview"]') !== null) return;
    } else if (cell.getAttribute('data-date') !== to.value) return;
    const days = to.value!.split('/');
    /** First, so a focus the page moves in its `change` listener stays. */
    popup.hidePopover();
    write(days);
  };

  /** Tab went past the last day, or back before the input: an open calendar is not left behind. */
  const onFocusOut = (event: FocusEvent) => {
    const to = event.relatedTarget as Node | null;
    if (shown && to !== null && !host.contains(to)) popup.hidePopover();
  };

  /** What the input's attributes say, now. Only a change is written: the element watches `disabled`, so an equal write would come back. */
  const refresh = () => {
    const disabled = locked || inputs.some((each) => each.disabled || each.readOnly);
    if (trigger.disabled !== disabled) trigger.disabled = disabled;
    if (!shown) return;
    const to = calendar();
    if (off()) popup.hidePopover();
    else if (to !== null) fill(to);
  };

  /** A reset reaches the form before its values are back: read a task later. */
  let resetting = 0;
  const onReset = (event: Event) => {
    if (event.target !== input.form) return;
    win.clearTimeout(resetting);
    resetting = win.setTimeout(refresh, 0);
  };

  const root = host.getRootNode();
  popup.addEventListener('beforetoggle', onBeforeToggle);
  popup.addEventListener('toggle', onToggle);
  popup.addEventListener('click', onChoose);
  popup.addEventListener('keydown', onChoose);
  trigger.addEventListener('click', onTriggerClick);
  host.addEventListener('keydown', onKeyDown);
  host.addEventListener('input', onInput);
  host.addEventListener('change', onInput);
  host.addEventListener('focusout', onFocusOut);
  root.addEventListener('reset', onReset);
  callIt();
  refresh();
  /** A task later, so a `<vera-field>` around it has labeled the input. */
  const naming = win.setTimeout(() => {
    callIt();
    if (__DEV__ && inputs.some((each) => labelName(each) === '')) console.warn(diagnostic('date-picker', `<${host.localName}>`, 'date-picker-no-name', __DEV__ && PROSE['date-picker-no-name']()));
  }, 0);

  return {
    refresh,
    release: () => {
      win.clearTimeout(naming);
      win.clearTimeout(resetting);
      /** Closing gives focus back, and a button of ours goes with us: the input may stay. */
      if (own === null && input.isConnected) opener = input;
      if (shown) popup.hidePopover();
      popup.removeEventListener('beforetoggle', onBeforeToggle);
      popup.removeEventListener('toggle', onToggle);
      popup.removeEventListener('click', onChoose);
      popup.removeEventListener('keydown', onChoose);
      trigger.removeEventListener('click', onTriggerClick);
      host.removeEventListener('keydown', onKeyDown);
      host.removeEventListener('input', onInput);
      host.removeEventListener('change', onInput);
      host.removeEventListener('focusout', onFocusOut);
      root.removeEventListener('reset', onReset);
      standIn?.release();
      trigger.disabled = locked;
      for (const each of undo) each();
    },
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look and serves the input. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      adoptOwnSheet(host, SHEET, LOOK, WORKS);
      const win = host.ownerDocument.defaultView as Window & typeof globalThis;
      host.setAttribute(`${MARK}-host`, '');
      let inputs: readonly HTMLInputElement[] = [];
      let served: ReturnType<typeof serve> | null = null;
      /** A renderer may append the input after the host, or swap it: what is served is found again. */
      const track = () => {
        const found = [...host.querySelectorAll<HTMLInputElement>(FIELD)].filter((each) => each.closest('[data-vera-part="popup"]') === null).slice(0, 2);
        if (found.length === inputs.length && found.every((each, i) => each === inputs[i])) return served?.refresh();
        served?.release();
        inputs = found;
        served = found.length === 0 ? null : serve(host, found);
      };
      track();
      const observer = new win.MutationObserver(track);
      observer.observe(host, { childList: true, subtree: true, attributeFilter: ['type', 'value', 'min', 'max', 'disabled', 'readonly'] });
      let timer = 0;
      /** Development: a task later, so a framework that appends the input after the host has run. */
      if (__DEV__)
        timer = win.setTimeout(() => {
          if (inputs.length === 0) console.warn(diagnostic('date-picker', `<${host.localName}>`, 'date-picker-no-input', __DEV__ && PROSE['date-picker-no-input']()));
        }, 0);
      return () => {
        if (__DEV__) win.clearTimeout(timer);
        observer.disconnect();
        served?.release();
        host.removeAttribute(`${MARK}-host`);
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
