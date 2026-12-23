/**
 * **<vera-time-picker>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's own `<input type="time">`, read where it is and never moved: the engine's segments, its validity, its `HH:MM`
 * in the form, and the whole field with no script. The element adds a button after it and a popover that is a listbox of
 * times, made at each opening, so a closed picker costs two nodes. Arrows move and do not choose, or each would write the
 * field; Enter, Space and a press write it once and close. The button, the popover and the write are shared-utils'
 * `createPicker`; the arrows are `@verajs/hooks/roving-focus`' and the typing `@verajs/hooks/typeahead`'s.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, createPicker } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { rovingFocus } from '@verajs/hooks/roving-focus';
import { createTypeahead } from '@verajs/hooks/typeahead';
import { PROSE } from './diagnostics.js';
import { LOOK, SHEET, WORKS } from './time-picker/sheet.js';
import { inRange, intervalOf, minutesOf, nearestOf, passesMidnight, timeOf, timesBetween } from './time-picker/times.js';

/** The tag and the element's declared options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-time-picker', ownsChildren: true } as const;

/** A time that is offered: as the input takes it, in minutes, and what the reader sees. The one for now has no time until it is chosen. */
type Slot = { time: string; at: number; label: string; taken: boolean };

const MARK = 'data-vera-time-picker';
/** The time of the row that empties the input: one no input has, and no typing finds. */
const CLEAR = ' ';

/** The list, its keys and its choice, around one input. */
const serve = (host: HTMLElement, input: HTMLInputElement) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  let slots: Slot[] = [];
  /**
   * The reader's own time by their clock, read when it is asked: the minute, or the nearest time offered where `step` refuses
   * that minute. Null outside `min` and `max`.
   */
  let present: () => string | null = () => null;
  let items: HTMLElement[] = [];
  /** What the list was last made from. */
  let madeFrom = '';
  /**
   * The author's `<datalist>`, which may stand anywhere in the root, watched for an edit: its words were compared whole
   * (its `innerHTML`) at each draw. Its records are taken at the draw too, so an edit in the same task is seen.
   */
  let watched: Element | null = null;
  let edited = false;
  const watcher = new win.MutationObserver(() => {
    edited = true;
  });

  /**
   * The input's `list`, off while served: two lists under one field otherwise. Taken again if the page writes another. Kept
   * here and not in a property of the input's, which the author owns.
   */
  let list: string | null = null;
  const takeList = () => {
    const named = input.getAttribute('list');
    if (named === null) return;
    list = named;
    input.removeAttribute('list');
  };
  const datalist = (): HTMLDataListElement | null => {
    const found = list ? (host.getRootNode() as Document | ShadowRoot).getElementById(list) : null;
    return found?.localName === 'datalist' ? (found as HTMLDataListElement) : null;
  };

  /** What is offered now: the author's options, else a time each `interval`, without those the platform would refuse. */
  const read = (from: HTMLDataListElement | null): Slot[] => {
    const cycle = host.getAttribute('hour-cycle');
    /** The browser's language, as the field beside it: 14:00 beside 2:00 PM is two clocks. UTC, so no time zone moves a time. */
    const format = new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: 'UTC', ...(cycle === 'h12' || cycle === 'h23' ? { hourCycle: cycle } : {}) });
    picker.popup.lang = format.resolvedOptions().locale;
    const spoken = (at: number): string => format.format(at * 60_000);
    const [min, max] = [minutesOf(input.min), minutesOf(input.max)];
    /** The platform judges `step`, its base included, on a spare field: the author's own would show each try. */
    const spare = doc.createElement('input');
    spare.type = 'time';
    for (const name of ['min', 'max', 'step', 'value']) {
      const said = input.getAttribute(name);
      if (said !== null) spare.setAttribute(name, said);
    }
    const kept = ({ time, at }: Slot): boolean => {
      spare.value = time;
      return inRange(at, min, max) && !spare.validity.stepMismatch;
    };
    const interval = intervalOf(host.getAttribute('interval'));
    /** With no `min` the platform counts `step` from the value attribute, so times from midnight could all be refused. */
    const base = min === null && Number(input.step) > 60 ? minutesOf(input.defaultValue) : null;
    const all =
      from === null
        ? timesBetween(min, max, interval, base === null ? undefined : base % interval).map((at) => ({ time: timeOf(at), at, label: spoken(at), taken: false }))
        : /** Not `options`: Firefox leaves the disabled ones out of it. */
          [...from.querySelectorAll('option')].flatMap((option) => {
            const at = minutesOf(option.value);
            /** Whole minutes, in the form the input's value is compared in. */
            if (at === null || timeOf(at) !== option.value) return [];
            const words = (option.getAttribute('label') ?? option.textContent ?? '').trim();
            return [{ time: option.value, at, label: words === '' || words === option.value ? spoken(at) : words, taken: option.disabled }];
          });
    const offered = all.filter(kept);
    /** With no time to offer the list stays closed: neither of these stands alone. */
    if (offered.length === 0) return offered;
    /** Endlessly far, so neither is ever the nearest to the input's own time. */
    const row = (time: string, label: string, taken: boolean): Slot => ({ time, at: Infinity, label, taken });
    const cleared = host.getAttribute('clear-label');
    const rest = cleared ? [row(CLEAR, cleared, false), ...offered] : offered;
    const word = host.getAttribute('now-label');
    /** Beside the author's own slots there is no now: it would offer a time that is none of them. */
    if (!word || from !== null) return rest;
    present = () => {
      const clock = new Date();
      const at = clock.getHours() * 60 + clock.getMinutes();
      if (!inRange(at, min, max)) return null;
      const time = timeOf(at);
      return kept({ time, at, label: '', taken: false }) ? time : (offered[nearestOf(offered.map((slot) => slot.at), at, passesMidnight(min, max))]?.time ?? null);
    };
    return [row('', word, present() === null), ...rest];
  };

  /** Says which time is the input's, and whether there is one to clear. A value with seconds is none of them. */
  const select = () => {
    items.forEach((item, index) => {
      const slot = slots[index]!;
      if (slot.time === CLEAR && slot.taken !== (input.value === '')) {
        slot.taken = !slot.taken;
        if (slot.taken) item.setAttribute('aria-disabled', 'true');
        else item.removeAttribute('aria-disabled');
      }
      const chosen = String(input.value !== '' && slot.time === input.value);
      if (item.getAttribute('aria-selected') !== chosen) item.setAttribute('aria-selected', chosen);
    });
  };
  /** Makes the list where what it is made from has changed, and answers whether it has a time. */
  const draw = (): boolean => {
    takeList();
    const from = datalist();
    if (from !== watched) {
      watcher.disconnect();
      watched = from;
      edited = true;
      if (from !== null) watcher.observe(from, { subtree: true, childList: true, characterData: true, attributes: true });
    } else if (watcher.takeRecords().length > 0) edited = true;
    const source = JSON.stringify([input.min, input.max, input.step, input.getAttribute('value'), host.getAttribute('interval'), host.getAttribute('hour-cycle'), host.getAttribute('now-label'), host.getAttribute('clear-label')]);
    if (edited || source !== madeFrom) {
      madeFrom = source;
      edited = false;
      slots = read(from);
      items = slots.map(({ label, taken }) => {
        const item = doc.createElement('div');
        item.setAttribute('role', 'option');
        item.setAttribute('data-vera-part', 'option');
        item.setAttribute(MARK, 'option');
        if (taken) item.setAttribute('aria-disabled', 'true');
        item.textContent = label;
        return item;
      });
      picker.popup.replaceChildren(...items);
      roving.refresh();
    }
    select();
    return slots.length > 0;
  };

  /** The focused time; undefined where focus is not on one. */
  const focused = (): string | undefined => slots[items.indexOf((picker.popup.getRootNode() as Document | ShadowRoot).activeElement as HTMLElement)]?.time;
  /** The time that is `value`, else the nearest, else the first, but not the row that clears; in the middle of the list, and nothing but the list scrolls. */
  const focus = (value: string) => {
    const at = minutesOf(value);
    const exact = slots.findIndex(({ time }) => time === value);
    const near = at === null ? Number(slots[0]?.time === CLEAR) : Math.max(0, nearestOf(slots.map((slot) => slot.at), at, passesMidnight(minutesOf(input.min), minutesOf(input.max))));
    const item = items[exact >= 0 ? exact : near];
    if (item === undefined) return;
    const { popup } = picker;
    /** Before the focus, which then finds it in view and scrolls nothing. */
    popup.scrollTop = item.offsetTop - (popup.clientHeight - item.offsetHeight) / 2;
    roving.focus(item);
  };

  const picker = createPicker({
    host,
    input,
    name: 'time-picker',
    opens: 'listbox',
    icon: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    popup: null,
    words: () => host.getAttribute('trigger-label') ?? 'Choose time',
    prepare: () => {
      /** Made at each opening: the browser's language may have changed, and a list can be edited with nothing said. */
      madeFrom = '';
      if (draw()) return true;
      if (__DEV__) console.warn(diagnostic('time-picker', `<${host.localName}>`, 'time-picker-no-times', __DEV__ && PROSE['time-picker-no-times']()));
      return false;
    },
    focus: () => focus(input.value),
    follow: () => {
      const before = focused();
      if (!draw()) picker.close('off');
      /** The focused time was made again with the list. */
      else if (before !== undefined && focused() === undefined) focus(before);
    },
  });
  const { popup } = picker;
  /** Firefox makes a box that scrolls a tab stop of its own. */
  popup.tabIndex = -1;
  const roving = rovingFocus(popup, { items: () => items, orientation: 'vertical', wrap: false });

  /** The option an event came from, in this list. */
  const optionOf = (event: Event): HTMLElement | undefined => {
    const path = event.composedPath();
    return items.find((item) => path.includes(item));
  };
  const choose = (item: HTMLElement, event: Event) => {
    const slot = slots[items.indexOf(item)]!;
    if (slot.taken || picker.off()) return;
    /** Asked again: the list may have been open for a while. */
    const time = slot.time === CLEAR ? '' : slot.time || present();
    if (time === null) return;
    /** First, so a focus the page moves in its `change` listener stays. */
    picker.close('chosen', event);
    if (input.value !== time) picker.write(time, ['input', 'change']);
  };
  const onClick = (event: Event) => {
    /** In a label around the element a press on a time is the label's too, and would go on to the input. */
    event.preventDefault();
    const item = optionOf(event);
    if (item !== undefined) choose(item, event);
  };
  /** One buffer each, for what is read and for `HH:MM`: "2" and "14" both find 2:00 PM. */
  const spoken = createTypeahead({ doubled: true });
  const written = createTypeahead({ doubled: true });
  const onKeyDown = (event: KeyboardEvent) => {
    const { key } = event;
    const item = optionOf(event);
    if (item === undefined || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      /** A repeat is still the press that opened it. */
      if (!event.repeat && !event.shiftKey) choose(item, event);
      return;
    }
    if (key.length !== 1) return;
    const active = items.indexOf(item);
    const heard = spoken.type(key, event.timeStamp, slots, active);
    /** Always asked, so both hold the whole of what was typed. */
    const wrote = written.type(key, event.timeStamp, slots.map(({ time }) => ({ label: time })), active);
    const to = items[heard >= 0 ? heard : wrote];
    if (to !== undefined) roving.focus(to);
  };
  popup.addEventListener('click', onClick);
  popup.addEventListener('keydown', onKeyDown);

  takeList();
  /** A task later, so a `<vera-field>` around it has labeled the input. */
  const naming = win.setTimeout(() => {
    picker.rename();
    if (__DEV__ && picker.label() === '') console.warn(diagnostic('time-picker', `<${host.localName}>`, 'time-picker-no-name', __DEV__ && PROSE['time-picker-no-name']()));
  }, 0);

  return {
    stale: picker.stale,
    /** Its own nodes, whose changes are its own writes. */
    mine: (node: Node): boolean => picker.popup.contains(node) || picker.trigger.contains(node),
    refresh: () => {
      takeList();
      picker.refresh();
    },
    release: () => {
      win.clearTimeout(naming);
      watcher.disconnect();
      popup.removeEventListener('click', onClick);
      popup.removeEventListener('keydown', onKeyDown);
      picker.release();
      roving.release();
      if (list !== null && !input.hasAttribute('list')) input.setAttribute('list', list);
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
      let input: HTMLInputElement | null = null;
      let served: ReturnType<typeof serve> | null = null;
      /** A renderer may append the input after the host, or swap it or what we made: what is served is found again. */
      const track = () => {
        const found = host.querySelector<HTMLInputElement>('input[type="time"]');
        if (found === input && !served?.stale()) return served?.refresh();
        served?.release();
        input = found;
        served = found === null ? null : serve(host, found);
      };
      track();
      /** Its own popup and trigger are its own writes: nothing to find again. */
      const observer = new win.MutationObserver((records) => {
        if (served !== null && records.every(({ target }) => served!.mine(target))) return;
        track();
      });
      observer.observe(host, { childList: true, subtree: true, attributeFilter: ['type', 'value', 'min', 'max', 'step', 'list', 'label', 'disabled', 'readonly', 'interval', 'hour-cycle', 'now-label', 'clear-label'] });
      let timer = 0;
      /** Development: a task later, so a framework that appends the input after the host has run. */
      if (__DEV__)
        timer = win.setTimeout(() => {
          if (input === null) console.warn(diagnostic('time-picker', `<${host.localName}>`, 'time-picker-no-input', __DEV__ && PROSE['time-picker-no-input']()));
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
