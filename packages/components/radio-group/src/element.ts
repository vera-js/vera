/**
 * **<vera-radio-group>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The group is the author's own `<fieldset>` of `<input type="radio">`s, read where it is and never moved: there is no
 * default render, and with no script it is a working group. So the radios stay the form participants (submit, reset,
 * `required`, `<fieldset disabled>`), the selected state is the platform's own `:checked`, and no radio is given a
 * `tabindex` or an `aria-checked`. The element writes a role on the fieldset, marks, and only the behavior an engine
 * lacks, measured on Chromium 159, Firefox 159 and WebKit 27.2 (Windows): WebKit's arrows stop at the ends and do not
 * follow a right-to-left direction, and Firefox's check the only enabled radio.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, labelName } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { LOOK, SHEET } from './radio-group/sheet.js';

/** The tag and the element's declared options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-radio-group', ownsChildren: true } as const;

const uid: { n: number } = ((globalThis as Record<symbol, unknown>)[Symbol.for('vera.uid')] ??= { n: 0 }) as { n: number };
const idOf = (node: Element, prefix: string): string => node.id || (node.id = `${prefix}${++uid.n}`);

const isRadio = (node: EventTarget | null): node is HTMLInputElement => (node as Element | null)?.localName === 'input' && (node as HTMLInputElement).type === 'radio';

/** The radios served: those in the host and not inside another custom element, which are that component's. */
const radiosOf = (host: Element): HTMLInputElement[] =>
  [...host.querySelectorAll('input')].filter((input) => {
    if (input.type !== 'radio') return false;
    for (let at = input.parentElement; at !== null && at !== host; at = at.parentElement) if (at.localName.includes('-')) return false;
    return true;
  });

/** The radios one choice is made among: the same name and the same form as `radio`. One with no name is alone, as in HTML. */
const groupOf = (host: Element, radio: HTMLInputElement): HTMLInputElement[] =>
  radio.name === '' ? [radio] : radiosOf(host).filter((other) => other.name === radio.name && other.form === radio.form);

/** What the arrows can reach: enabled (a disabled fieldset's are not) and rendered. */
const reachable = (radio: HTMLInputElement): boolean => !radio.matches(':disabled') && (typeof radio.checkVisibility !== 'function' || radio.checkVisibility());

const STEP: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 1, ArrowLeft: -1 };

/** Development: what the markup lacks. Each code is named literally at its call. */
const warn = (host: HTMLElement) => {
  const subject = '<vera-radio-group>';
  const fieldset = host.querySelector('fieldset');
  const radios = radiosOf(host);
  if (fieldset === null || radios.length === 0) return console.warn(diagnostic('radio-group', subject, 'radio-group-no-radios', __DEV__ && PROSE['radio-group-no-radios']()));
  if (fieldset.querySelector('legend') === null && !fieldset.hasAttribute('aria-label') && !fieldset.hasAttribute('aria-labelledby')) console.warn(diagnostic('radio-group', subject, 'radio-group-no-label', __DEV__ && PROSE['radio-group-no-label']()));
  if (radios.some((radio) => radio.name === '' || radio.name !== radios[0].name)) console.warn(diagnostic('radio-group', subject, 'radio-group-names', __DEV__ && PROSE['radio-group-names']()));
  if (radios.some((radio) => labelName(radio) === '')) console.warn(diagnostic('radio-group', subject, 'radio-group-unnamed', __DEV__ && PROSE['radio-group-unnamed']()));
};

export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  host.setAttribute('data-vera-radio-group', '');

  /** The fieldsets whose `aria-required`, `aria-readonly` or `aria-invalid` is ours: one the author wrote is never taken off. */
  const required = new WeakSet<Element>();
  const readonly = new WeakSet<Element>();
  const invalid = new WeakSet<Element>();
  /** What the page wrote over ours is the page's. */
  const unmark = (fieldset: Element | null, ours: WeakSet<Element>, name: string) => {
    if (fieldset !== null && ours.delete(fieldset) && fieldset.getAttribute(name) === 'true') fieldset.removeAttribute(name);
  };
  const mark = (fieldset: Element, ours: WeakSet<Element>, name: string) => {
    if (fieldset.hasAttribute(name)) return;
    ours.add(fieldset);
    fieldset.setAttribute(name, 'true');
  };
  /** Each reference of ours to a card's own node, so a node the page replaces is followed and an author's is left. */
  const pointed = new WeakMap<Element, Record<string, string>>();
  const point = (radio: Element, name: string, node: Element | null | undefined, prefix: string) => {
    const before = pointed.get(radio)?.[name];
    if (radio.getAttribute(name) !== (before ?? null)) return;
    const id = node ? idOf(node, prefix) : undefined;
    if (id === before) return;
    if (id === undefined) radio.removeAttribute(name);
    else radio.setAttribute(name, id);
    pointed.set(radio, { ...pointed.get(radio), [name]: id as string });
  };
  /** The fieldset's role and state, and each card's name and description: run at connect, whenever a child comes or goes, and when `required` or `readonly` is written. */
  const wire = () => {
    const fieldset = host.querySelector('fieldset');
    if (fieldset === null) return;
    const radios = radiosOf(host);
    /** A plain group supports none of `aria-required`, `aria-readonly` and `aria-invalid`. */
    if (!fieldset.hasAttribute('role')) fieldset.setAttribute('role', 'radiogroup');
    (radios.some((radio) => radio.required) ? mark : unmark)(fieldset, required, 'aria-required');
    (host.hasAttribute('readonly') ? mark : unmark)(fieldset, readonly, 'aria-readonly');
    for (const radio of radios) {
      /** A card's whole label would be its name, so a description in it would be said as part of the name and again. */
      const around = radio.closest('label');
      /** A label around the host itself is no card. */
      const card = host.contains(around) ? around : null;
      point(radio, 'aria-labelledby', card?.querySelector('[data-vera-part="title"]'), 'vrt');
      point(radio, 'aria-describedby', card?.querySelector('[data-vera-part="description"]'), 'vrd');
    }
  };

  /** True while an arrow of ours clicks a radio: never a press asking to clear it. */
  let moving = false;
  const onKeyDown = (event: KeyboardEvent) => {
    const radio = event.target;
    if (!isRadio(radio) || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === ' ') {
      if (!event.repeat) held = radio.checked ? radio : null;
      return;
    }
    const end = event.key === 'Home' || event.key === 'End';
    let step = STEP[event.key];
    if ((step === undefined && !end) || radio.name === '') return;
    const all = radiosOf(host).includes(radio) ? groupOf(host, radio).filter(reachable) : [];
    if (all.length === 0) return;
    event.preventDefault();
    /** Alone, an arrow does nothing (Firefox would check it). */
    if (all.length === 1) return;
    /** Read at the key: the direction can change while the page lives. */
    if (event.key[5] === 'L' || event.key[5] === 'R') if (host.ownerDocument.defaultView!.getComputedStyle(host).direction === 'rtl') step = -step;
    const next = end ? all[event.key === 'Home' ? 0 : all.length - 1] : all[(all.indexOf(radio) + step + all.length) % all.length];
    next.focus();
    moving = true;
    /** The platform's own click: it checks the radio and fires `input` and `change` when the choice moved. */
    next.click();
    moving = false;
  };

  /**
   * Read-only: every click on a radio is canceled, which puts the choice back. `readonly` on the radio itself would bar it
   * from validation, and by the time a click is dispatched the platform has already checked the radio, so a click that
   * changes nothing cannot be told apart.
   */
  const onCapture = (event: MouseEvent) => {
    if (isRadio(event.target) && host.hasAttribute('readonly') && radiosOf(host).includes(event.target)) event.preventDefault();
  };

  /** Clearing is offered, not `readonly`, and never takes a required group back to empty. */
  const clears = (radio: HTMLInputElement): boolean => host.hasAttribute('deselect') && !host.hasAttribute('readonly') && !groupOf(host, radio).some((other) => other.required);
  const clear = (radio: HTMLInputElement) => {
    radio.checked = false;
    /** The host's own window's events, so a framework's `instanceof` reads its realm's class. */
    const { Event } = host.ownerDocument.defaultView as Window & typeof globalThis;
    radio.dispatchEvent(new Event('input', { bubbles: true }));
    radio.dispatchEvent(new Event('change', { bubbles: true }));
  };
  /** The radio the last choice moved to, set by its `input`. */
  let moved: EventTarget | null = null;
  const onInput = (event: Event) => {
    moved = event.target;
  };
  /**
   * A press on the checked radio. It reads as checked either way by now, so the choice is known by what follows: a press
   * that moved it fires `input` before the next task (measured on all three engines); one that did not fires none.
   */
  const onClick = (event: MouseEvent) => {
    const radio = event.target;
    if (moving || !isRadio(radio) || !clears(radio)) return;
    moved = null;
    host.ownerDocument.defaultView!.setTimeout(() => {
      if (moved !== radio && radio.checked && !event.defaultPrevented) clear(radio);
    }, 0);
  };
  /** Space on the checked radio sends a click on Firefox alone, at the key's release: its default is taken, and it clears. */
  let held: HTMLInputElement | null = null;
  const onKeyUp = (event: KeyboardEvent) => {
    const radio = held;
    if (event.key !== ' ') return;
    held = null;
    if (radio === null || event.target !== radio || !radio.checked || event.defaultPrevented || !clears(radio)) return;
    event.preventDefault();
    clear(radio);
  };

  /** In the host's own window, as its other timers. */
  let resetting = 0;
  /** A failed check marks the group, not one radio; the next choice, or a reset, takes the mark off. */
  const onInvalid = (event: Event) => {
    const fieldset = host.querySelector('fieldset');
    /** A check after a reset, in the same task: the mark is this check's. */
    if (isRadio(event.target)) host.ownerDocument.defaultView?.clearTimeout(resetting);
    if (isRadio(event.target) && fieldset !== null) mark(fieldset, invalid, 'aria-invalid');
  };
  const onChange = () => {
    if (radiosOf(host).every((radio) => radio.validity.valid)) unmark(host.querySelector('fieldset'), invalid, 'aria-invalid');
  };

  effect(
    () => {
      adoptOwnSheet(host, SHEET, LOOK);
      const doc = host.ownerDocument;
      const win = doc.defaultView as Window & typeof globalThis;
      wire();
      const observer = new win.MutationObserver(wire);
      observer.observe(host, { childList: true, subtree: true, attributeFilter: ['readonly', 'required'] });
      /** A reset reaches the form, not the radios, and is not composed: it is heard on the host's own root. */
      const root = host.getRootNode();
      const onReset = (event: Event) => {
        /** A page that asks first cancels this one after it has reset from inside its own listener: that one's timer stands. */
        if (event.defaultPrevented) return;
        if (!(event.target as Element).contains(host) && !radiosOf(host).some((radio) => radio.form === event.target)) return;
        win.clearTimeout(resetting);
        /** And again a task later: a listener after this one may cancel it, and then nothing was reset. */
        resetting = win.setTimeout(() => {
          if (!event.defaultPrevented) unmark(host.querySelector('fieldset'), invalid, 'aria-invalid');
        }, 0);
      };
      let timer = 0;
      /** Development: a task after it settles, so a framework that appends the radios after the host has run. */
      if (__DEV__) timer = win.setTimeout(() => warn(host), 0);
      host.addEventListener('keydown', onKeyDown);
      host.addEventListener('keyup', onKeyUp);
      host.addEventListener('click', onCapture, true);
      host.addEventListener('click', onClick);
      host.addEventListener('input', onInput);
      host.addEventListener('change', onChange);
      /** `invalid` does not bubble. */
      host.addEventListener('invalid', onInvalid, true);
      root.addEventListener('reset', onReset);
      return () => {
        observer.disconnect();
        win.clearTimeout(resetting);
        if (__DEV__) win.clearTimeout(timer);
        host.removeEventListener('keydown', onKeyDown);
        host.removeEventListener('keyup', onKeyUp);
        host.removeEventListener('click', onCapture, true);
        host.removeEventListener('click', onClick);
        host.removeEventListener('input', onInput);
        host.removeEventListener('change', onChange);
        host.removeEventListener('invalid', onInvalid, true);
        root.removeEventListener('reset', onReset);
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
