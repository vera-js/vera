/**
 * **<vera-date-picker>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's own `<input type="date">`, read where it is and never moved: the engine's segments, its validity, its ISO
 * value in the form, and the whole field with no script. The element adds a button after it and a popover holding a
 * `<vera-calendar>`, made at the first opening, so a closed picker costs two nodes and a calendar never opened costs none;
 * its placement (an anchor name on the input, the popup pointed at it) is written at that opening too.
 * The input is the one truth: the calendar is filled from it at each opening and while open, and a day chosen is written
 * back to it as a user's edit is. Opening, Escape, a press outside and the top layer are the platform's (`popover="auto"`).
 */
import { effect, flush, isServer } from '@verajs/core';
import type { StandIn } from '@verajs/components-utils';
import { adoptOwnSheet, createStandIn, CROSSED, labelName, markCrossed, nextId } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { LOOK, SHEET } from './date-picker/sheet.js';

/** The tag and the element's declared options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-date-picker', ownsChildren: true } as const;

/** What is used of a `<vera-calendar>`. */
type Calendar = HTMLElement & { value: string | null; min: string | null; max: string | null; month: string | null };

const MARK = 'data-vera-date-picker';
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

/** The button, the popover and the keys around one input. Returns `refresh`, for a changed attribute, and `release`. */
const serve = (host: HTMLElement, input: HTMLInputElement): { refresh: () => void; release: () => void } => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const id = nextId('vdp');
  const undo: (() => void)[] = [];
  /** The popover is showing, as its own `beforetoggle` last said: `toggle` comes a task later, and no selector is needed that an engine might not parse. */
  let shown = false;
  /** Where focus goes back to: the input when a key in it opened the calendar, else the button. */
  let opener: HTMLElement | null = null;

  const own = host.querySelector<HTMLButtonElement>('button[data-vera-part="trigger"]');
  const trigger = own ?? doc.createElement('button');
  if (own === null) {
    trigger.setAttribute('data-vera-part', 'trigger');
    trigger.append(glyph(doc));
    /** Not in the label: its text would be part of the input's name. */
    const label = input.closest('label');
    (label !== null && host.contains(label) ? label : input).after(trigger);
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
  for (const [node, value] of [[input, 'input'], [trigger, 'trigger'], [popup, 'popup']] as const) undo.push(give(node, MARK, value));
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
  const off = (): boolean => input.matches(':disabled') || input.readOnly;

  /** Named after the input, so two pickers on one page have two names: "Choose date, Departure". */
  const nameIsOurs = own === null;
  const popupNameIsOurs = !popup.hasAttribute('aria-label') && !popup.hasAttribute('aria-labelledby');
  const callIt = () => {
    const label = labelName(input);
    const text = `${host.getAttribute('trigger-label') ?? 'Choose date'}${label === '' ? '' : `, ${label}`}`;
    if (nameIsOurs) trigger.setAttribute('aria-label', text);
    if (popupNameIsOurs) popup.setAttribute('aria-label', text);
  };
  if (popupNameIsOurs) undo.push(() => popup.removeAttribute('aria-label'));

  const calendar = (): Calendar | null => popup.querySelector<Calendar>('[data-vera-calendar]');
  /** The calendar says what the input says. Equal writes do nothing. */
  const fill = (to: Calendar) => {
    to.min = input.min || null;
    to.max = input.max || null;
    to.value = input.value || null;
  };
  /** At an opening: the input's month again, whatever was paged to last time. False when there is no calendar to show. */
  const prepare = (): boolean => {
    let to = calendar();
    if (to === null) {
      /** The registry of the window this module loaded in, which is the host's own class's, wherever the host has moved. */
      const Class = customElements.get('vera-calendar');
      if (Class === undefined) return false;
      to = new Class() as Calendar;
      fill(to);
      popup.append(to);
    } else {
      fill(to);
      if (input.value !== '') to.month = input.value.slice(0, 7);
    }
    return true;
  };
  /**
   * The chosen day, else the grid's tab stop: what the calendar renders is read, so what is queued is rendered
   * first: a page may have a scheduler of its own, and a key pressed while open comes right after a write.
   */
  const focusDay = () => {
    flush();
    const chosen = input.value === '' ? null : popup.querySelector<HTMLElement>(`td[data-date="${input.value}"]`);
    (chosen ?? popup.querySelector<HTMLElement>('td[tabindex="0"]'))?.focus();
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
    if (event.target !== input || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || off()) return;
    if (event.altKey ? key !== 'ArrowDown' : key !== ' ' && key !== 'F4') return;
    event.preventDefault();
    if (event.repeat) return;
    if (shown) return focusDay();
    opener = input;
    place().over();
    popup.showPopover();
  };
  /** Typed while the calendar is open: it follows. */
  const onInput = (event: Event) => {
    const to = calendar();
    if (to === null) return;
    /** The calendar's own two are the input's to say, once. */
    if (event.target === to) event.stopPropagation();
    else if (event.target === input && shown) fill(to);
  };

  /**
   * A day was chosen, the one already chosen included, which the calendar says nothing about: after its own listener, the
   * day pressed is its value. A refused or canceled one is not.
   */
  const onChoose = (event: Event) => {
    const { key } = event as KeyboardEvent;
    /** The calendar took the key, so it was one that chooses, with no modifier. */
    if (event.type === 'keydown' && (!event.defaultPrevented || (key !== 'Enter' && key !== ' ') || (event as KeyboardEvent).repeat)) return;
    const to = calendar();
    const cell = event.composedPath().find((node) => (node as Element).matches?.('td[data-date]')) as Element | undefined;
    if (to === null || cell === undefined || !to.contains(cell) || off()) return;
    const value = cell.getAttribute('data-date') as string;
    if (value !== to.value) return;
    /** First, so a focus the page moves in its `change` listener stays. */
    popup.hidePopover();
    if (input.value === value) return;
    /** The prototype's setter, not the instance's: React tracks a controlled value through an own-property setter. */
    Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new win.Event('input', { bubbles: true, composed: true }));
    input.dispatchEvent(new win.Event('change', { bubbles: true }));
  };

  /** Tab went past the last day, or back before the input: an open calendar is not left behind. */
  const onFocusOut = (event: FocusEvent) => {
    const to = event.relatedTarget as Node | null;
    if (shown && to !== null && !host.contains(to)) popup.hidePopover();
  };

  /** What the input's attributes say, now. Only a change is written: the element watches `disabled`, so an equal write would come back. */
  const refresh = () => {
    const disabled = locked || input.disabled || input.readOnly;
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
    if (__DEV__ && labelName(input) === '') console.warn(diagnostic('date-picker', `<${host.localName}>`, 'date-picker-no-name', __DEV__ && PROSE['date-picker-no-name']()));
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
      adoptOwnSheet(host, SHEET, LOOK);
      const win = host.ownerDocument.defaultView as Window & typeof globalThis;
      host.setAttribute(`${MARK}-host`, '');
      let input: HTMLInputElement | null = null;
      let served: ReturnType<typeof serve> | null = null;
      /** A renderer may append the input after the host, or swap it: what is served is found again. */
      const track = () => {
        const found = host.querySelector<HTMLInputElement>('input[type="date"]');
        if (found === input) return served?.refresh();
        served?.release();
        input = found;
        served = found === null ? null : serve(host, found);
      };
      track();
      const observer = new win.MutationObserver(track);
      observer.observe(host, { childList: true, subtree: true, attributeFilter: ['type', 'value', 'min', 'max', 'disabled', 'readonly'] });
      let timer = 0;
      /** Development: a task later, so a framework that appends the input after the host has run. */
      if (__DEV__)
        timer = win.setTimeout(() => {
          if (input === null) console.warn(diagnostic('date-picker', `<${host.localName}>`, 'date-picker-no-input', __DEV__ && PROSE['date-picker-no-input']()));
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
