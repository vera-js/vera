/**
 * **<vera-listbox>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's own list is the listbox, each `<li>` an option, and **the value is the author's own checkboxes or radios**,
 * one in each row: with no script they work and submit. Served, they are `hidden`, so they still submit and reset, and
 * every choice is a click on one (`control.click()`), so the page hears the platform's own click, input and change and
 * can cancel it. A control kept in sight would be one inside an option, which axe refuses and a screen reader reads beside
 * it. A hidden control cannot show a validation message, so `required` comes off them and the message is set on the
 * element, which is form-associated for that alone: it never submits a value of its own.
 */
import { effect, isServer, untrack } from '@verajs/core';
import { adoptOwnSheet, createRanging, flatText, nextId } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { gridNext, rovingFocus, type RovingNext } from '@verajs/hooks/roving-focus';
import { createTypeahead } from '@verajs/hooks/typeahead';
import { PROSE } from './diagnostics.js';
import { IMPORTANT, RULES, SHEET } from './listbox/sheet.js';
import { written } from './listbox/written.js';
import type { ListboxHost, ListboxReason, ListboxSelectDetail } from './types.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = {
  tag: 'vera-listbox',
  /** Not the page's to write: `:disabled` says it. */
  props: { _$listboxOff$: false },
  formAssociated: true,
  ownsChildren: true,
  methods: {
    /** Its own `disabled` and a `<fieldset disabled>` around it both arrive here. */
    formDisabledCallback(this: ListboxHost, disabled: boolean) {
      this._$listboxOff$ = disabled;
    },
    /** Both read the controls first: a value a script wrote to `checked` raises no event. */
    checkValidity(this: ListboxHost): boolean {
      this._$listboxRead$?.();
      return this._$listboxForm$?.checkValidity?.() ?? true;
    },
    reportValidity(this: ListboxHost): boolean {
      this._$listboxRead$?.();
      return this._$listboxForm$?.reportValidity?.() ?? true;
    },
  },
} as const;

const LIST = /^(?:ul|ol)$/;
const CONTROL = 'input[type="checkbox" i],input[type="radio" i]';
/** What a page changes that the list must follow. Our own writes of them are read away at the end of each pass. */
const WATCHED = ['aria-describedby', 'aria-disabled', 'aria-invalid', 'aria-label', 'aria-labelledby', 'checked', 'disabled', 'hidden', 'id', 'required', 'selection', 'type'];
/** What a page, or a `<vera-field>`, says of the element, said of the list, which is what a screen reader meets. */
const SAID = ['aria-label', 'aria-labelledby', 'aria-describedby', 'aria-invalid'];

const listIn = (element: Element): HTMLElement | null => ([...element.children].find((child) => LIST.test(child.localName)) as HTMLElement | undefined) ?? null;
const isDescription = (node: Node): boolean => (node as Element).getAttribute?.('data-vera-part') === 'description';
/** A row's words, its description's left out. */
const wordsOf = (node: Node): string => {
  let out = '';
  for (const child of node.childNodes) if (child.nodeType === 3) out += (child as Text).data;
  else if (child.nodeType === 1 && !isDescription(child)) out += wordsOf(child);
  return out;
};

/** The members a native control has and a `<vera-field>` reads, from the element's internals. */
const expose = (host: ListboxHost, form: ElementInternals | undefined): void => {
  if (form === undefined || Object.hasOwn(host, 'validity')) return;
  for (const name of ['form', 'labels', 'validity', 'validationMessage', 'willValidate'] as const)
    Object.defineProperty(host, name, { get: () => form[name], configurable: true });
};

/** What a served element hands its setup. */
type Served = { disable: (disabled: boolean) => void; release: () => void };

const serve = (host: ListboxHost): Served => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const root = host.getRootNode() as Document | ShadowRoot;
  const form = (host._$listboxForm$ ??= host.attachInternals?.());
  expose(host, form);
  const { put, authored, forget, only, release: giveBack } = written();
  const typeahead = createTypeahead();

  let list: HTMLElement | null = null;
  let roving: ReturnType<typeof rovingFocus> | null = null;
  /** The options in order, groups' included, and each one's control. */
  let rows: HTMLElement[] = [];
  /** The rows' words for typing, in their order; null after a change, until the next letter asks. */
  let labels: string[] | null = null;
  let controls = new Map<EventTarget, HTMLInputElement | null>();
  let multiple = false;
  /** Rows with no control, chosen through our events. */
  let bare = false;
  /** `selection="extended"`: a press alone chooses that row and no other. */
  let replaces = false;
  let disabled = host._$listboxOff$;
  /** The row focus is in, so a row taken away hands focus on only when it had it. */
  let held: HTMLElement | null = null;
  /** Which arrows move is asked at each key: a new group at a change of `layout` took the focus off its row in Chromium. */
  const next: RovingNext = (items, index, key, axis, reachable) =>
    host.getAttribute('layout') === 'grid' ? gridNext(items, index, key, axis, reachable) : key === 'ArrowLeft' || key === 'ArrowRight' ? null : undefined;
  const range = createRanging<HTMLElement>(() => rows.filter(chosen));
  /** The row a key with Shift held is leaving. */
  let leaving: HTMLElement | null = null;
  /** True while a range's clicks are under way: they are read once, at the last. */
  let writing = false;

  const off = (): boolean => disabled || host.hasAttribute('disabled');
  const chosen = (row: HTMLElement): boolean => controls.get(row)?.checked ?? row.getAttribute('aria-selected') === 'true';
  /** Passed over by the keys: natively disabled, or hidden by the page (a filter). */
  const skipped = (row: Element): boolean => {
    if (off() || controls.get(row)?.matches(':disabled')) return true;
    for (let at: Element | null = row; at !== null && at !== list; at = at.parentElement) if (at.hasAttribute('hidden')) return true;
    return false;
  };
  /** `aria-disabled` is reachable and does nothing, as the APG asks. */
  const usable = (row: HTMLElement): boolean => !skipped(row) && row.getAttribute('aria-disabled') !== 'true';
  /** The row Tab lands on. */
  const stop = (): HTMLElement | null => rows.find((row) => row.getAttribute('tabindex') === '0') ?? null;

  const idOf = (element: Element): string => {
    if (element.id === '') put(element, 'id', nextId('vlb'));
    /** Ours from an earlier pass: written again, so this pass keeps it. */
    else if (authored(element, 'id') === null) put(element, 'id', element.id);
    return element.id;
  };

  /** The browser's own words for a required control of this type left empty, in the browser's language. */
  const said: Record<string, string> = {};
  const ownWords = (type: 'checkbox' | 'radio'): string => {
    if (said[type] === undefined) {
      const spare = doc.createElement('input');
      spare.type = type;
      /** A radio with no name is in no group. */
      spare.name = 'x';
      spare.required = true;
      said[type] = spare.validationMessage || 'Required';
    }
    return said[type];
  };
  /** What `required` asks, natively: each required checkbox checked, one radio of a required name. On the element: at least one. */
  const hold = (): void => {
    const inputs = [...controls.values()].filter((control) => control !== null);
    const open = inputs.filter((control) => !control.matches(':disabled'));
    const required = open.filter((control) => authored(control, 'required') !== null);
    const any = (name?: string): boolean => inputs.some((control) => control.checked && (name === undefined || control.name === name));
    let missing: 'checkbox' | 'radio' | null = null;
    if ((host.hasAttribute('required') && open.length > 0 && !any()) || required.some((control) => control.type === 'radio' && !control.checked && !any(control.name))) missing = 'radio';
    else if (required.some((control) => control.type === 'checkbox' && !control.checked)) missing = 'checkbox';
    if (missing === null) form?.setValidity?.({});
    else form?.setValidity?.({ valueMissing: true }, host.getAttribute('required-message') || ownWords(missing), stop() ?? undefined);
  };

  /** Outside, the tab stop is the first chosen row, else the first one not disabled. Inside, it is where focus is. */
  const rest = (): void => roving?.refresh(held !== null ? undefined : (rows.find((row) => !skipped(row) && chosen(row)) ?? rows.find(usable)));

  /** What a screen reader is told of the choice, the tab stop and the validity, read from the controls. */
  const sync = (): void => {
    for (const row of rows) put(row, 'aria-selected', bare || controls.get(row) ? String(chosen(row)) : undefined);
    rest();
    hold();
  };
  /** A task later, when a reset has put the values back, or a click canceled after it passed here has. */
  let timer = 0;
  const soon = (): void => {
    win.clearTimeout(timer);
    timer = win.setTimeout(sync, 0);
  };

  host._$listboxRead$ = sync;

  /** Makes each row as asked: a click on its control, or one pair of events for rows with none. */
  const make = (want: ReadonlyMap<HTMLElement, boolean>, reason: ListboxReason): void => {
    const changes = [...want].filter(([row, on]) => chosen(row) !== on);
    if (changes.length === 0) return;
    if (!bare) {
      /** The last is heard as a press is, so a page's listener finds the validity in step. */
      for (const [index, [row]] of changes.entries()) {
        writing = index < changes.length - 1;
        controls.get(row)?.click();
      }
    } else {
      const items = rows.filter((row) => want.get(row) ?? (multiple && chosen(row)));
      const detail: ListboxSelectDetail = { items, reason };
      if (!host.dispatchEvent(new win.CustomEvent('beforelistboxselect', { detail, bubbles: true, cancelable: true }))) return;
      const now = new Set(items);
      for (const row of rows) put(row, 'aria-selected', String(now.has(row)));
      host.dispatchEvent(new win.CustomEvent('listboxselect', { detail, bubbles: true }));
    }
    sync();
  };
  /** A press or Space: it toggles in a multiple list and chooses in a single one, whose last choice cannot be taken away. */
  const choose = (row: HTMLElement, reason: ListboxReason): void => {
    if (!usable(row)) return;
    range.start(row);
    make(new Map([[row, multiple ? !chosen(row) : true]]), reason);
  };
  /** Only `row`, or none, rows out of sight too. An `aria-disabled` one is left as it is. */
  const chooseAlone = (row: HTMLElement | null, reason: ListboxReason): void => {
    range.start(row);
    make(new Map(rows.filter((each) => each.getAttribute('aria-disabled') !== 'true').map((each) => [each, each === row])), reason);
  };
  /** The range to `to`. `left` is the row a key with Shift held moved from. A row that cannot be chosen, or is gone, is left as it is. */
  const extend = (to: HTMLElement, reason: ListboxReason, left?: HTMLElement): void =>
    make(new Map([...range.to(rows, to, left)].filter(([row]) => controls.has(row) && usable(row))), reason);

  const onMove = (element: Element): void => {
    const row = element as HTMLElement;
    if (!multiple) choose(row, 'keyboard');
    else if (leaving !== null) extend(row, 'keyboard', leaving);
    else range.end();
  };
  /** Before the roving hook's own listener on the same list, which moves focus and calls `onMove`. */
  const onKeyDown = (event: KeyboardEvent): void => {
    const row = event.composedPath()[0] as HTMLElement;
    leaving = null;
    if (event.defaultPrevented || event.isComposing || event.altKey || !controls.has(row)) return;
    const { key, shiftKey } = event;
    if (event.ctrlKey || event.metaKey) {
      if (!multiple) return;
      if (shiftKey && (key === 'Home' || key === 'End')) {
        const open = rows.filter((each) => !skipped(each));
        const to = key === 'Home' ? open[0] : open[open.length - 1];
        if (to === undefined) return;
        event.preventDefault();
        roving?.focus(to);
        extend(to, 'keyboard', row);
      } else if (!shiftKey && key.toLowerCase() === 'a') {
        event.preventDefault();
        if (event.repeat) return;
        const open = rows.filter(usable);
        const on = !open.every(chosen);
        range.end();
        make(new Map(open.map((each) => [each, on])), 'keyboard');
      }
      return;
    }
    if (shiftKey) leaving = row;
    /** Mid-word a space is a character ("New York"). */
    if (key === ' ' && !typeahead.warm(event.timeStamp)) {
      event.preventDefault();
      if (event.repeat) return;
      if (shiftKey && multiple) extend(row, 'keyboard');
      else choose(row, 'keyboard');
    } else if (key.length === 1) {
      if (key === ' ') event.preventDefault();
      /** Read at the first letter after a change, not at each: the observer sees every change to a row's words. */
      labels ??= rows.map((each) => flatText(wordsOf(each)));
      const index = typeahead.type(key, event.timeStamp, rows.map((each, i) => ({ label: (labels as string[])[i] as string, disabled: skipped(each) })), rows.indexOf(row));
      if (index < 0) return;
      range.end();
      roving?.focus(rows[index]);
      if (!multiple) choose(rows[index], 'keyboard');
    }
  };

  /**
   * On `click`, so a touch that scrolls chooses nothing. A press on a row's `<label>` sends two, the label's and the
   * control's: the platform's own toggle is left to it, and everything else is ours.
   */
  const onClick = (event: MouseEvent): void => {
    if (event.defaultPrevented) return;
    const path = event.composedPath();
    /** A `<label for>` the element, or a press on its edge. */
    if (path[0] === host) return stop()?.focus();
    const row = path.find((node) => controls.has(node)) as HTMLElement | undefined;
    const modified = event.shiftKey || event.ctrlKey || event.metaKey;
    if (row === undefined) {
      /** The empty space of the list, and not a group's label or a line. */
      if (replaces && !modified && path[0] === list && !off()) chooseAlone(null, 'pointer');
      return;
    }
    const control = controls.get(row) ?? null;
    if (control !== null && path[0] === control) {
      if (writing) return;
      /** Checked already, and `input` comes next: a `<vera-field>` reads the validity there, before any listener of ours. */
      hold();
      soon();
      return;
    }
    if (skipped(row)) return;
    const label = control !== null && path.some((node) => (node as Element).localName === 'label' && (node as HTMLLabelElement).control === control);
    roving?.focus(row);
    if (!usable(row)) {
      if (label) event.preventDefault();
      return;
    }
    if (label) {
      if (!event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
        range.start(row);
        return;
      }
      /** With a key held, Firefox's label does nothing and the others' toggles: ours, so all three agree. */
      event.preventDefault();
    }
    /** detail 0: a click no pointer made, a screen reader's. */
    const reason: ListboxReason = event.detail === 0 ? 'keyboard' : 'pointer';
    if (multiple && event.shiftKey) extend(row, reason);
    else if (replaces && !modified) chooseAlone(row, reason);
    else choose(row, reason);
  };
  const onChange = (event: Event): void => {
    if (!writing && [...controls.values()].includes(event.composedPath()[0] as HTMLInputElement)) sync();
  };

  /** The element (a blocked submit, a script) and the list (a press between rows) hand focus to the tab stop. */
  const onFocus = (event: FocusEvent): void => {
    if (event.target === host || event.target === list) stop()?.focus({ preventScroll: event.target === list });
  };
  let blurred = 0;
  const onFocusIn = (event: FocusEvent): void => {
    win.clearTimeout(blurred);
    /** Where focus is now, not the event's target: a hand-over inside `focus` can be heard before the event it left. */
    held = rows.find((row) => row.contains(root.activeElement)) ?? null;
    /** Entering: a value a script wrote to `checked` is read here, since it raises no event. */
    if (event.relatedTarget === null || !host.contains(event.relatedTarget as Node)) sync();
  };
  const leave = (): void => {
    held = null;
    range.end();
    rest();
    hold();
  };
  const onFocusOut = (event: FocusEvent): void => {
    const to = event.relatedTarget as Node | null;
    if (to !== null) {
      if (!host.contains(to)) leave();
      return;
    }
    /** To nothing: the window's blur, which keeps the focused row, a press on the page, or the row was removed. Told apart a task later. */
    win.clearTimeout(blurred);
    blurred = win.setTimeout(() => {
      if (held !== null && !held.contains(root.activeElement)) leave();
    }, 0);
  };
  /**
   * A reset reaches the form before its values are back, and is not composed: it is heard on the host's own root. One the page
   * cancels, as late as the window, resets nothing: a range keeps its start.
   */
  const onReset = (event: Event): void => {
    if (form?.form !== event.target && ![...controls.values()].some((control) => control?.form === event.target)) return;
    win.setTimeout(() => event.defaultPrevented || range.start(null), 0);
    soon();
  };

  /** The roles, names and groups of one list. `options` in a nested one are the group's. */
  const wire = (from: Element): void => {
    for (const child of from.children as HTMLCollectionOf<HTMLElement>) {
      const role = authored(child, 'role');
      if (child.localName !== 'li' || role === 'separator') {
        /** Only an option or a group may be in a listbox. */
        if (child.localName === 'hr' || role === 'separator') {
          put(child, 'role', 'presentation');
          put(child, 'data-vera-part', 'separator');
        }
        continue;
      }
      if (role === 'presentation' || role === 'none') continue;
      const nested = listIn(child);
      if (nested !== null) {
        const label = child.firstElementChild as HTMLElement;
        /** The nested list is the group: HTML allows an `<li>` no such role. */
        put(child, 'role', 'none');
        put(nested, 'role', 'group');
        if (label !== nested) {
          put(label, 'role', 'presentation');
          put(label, 'data-vera-part', 'group-label');
        }
        const named = (element: Element): boolean => authored(element, 'aria-label') !== null || authored(element, 'aria-labelledby') !== null;
        /** The list's own name stays its only one. */
        const own = named(nested);
        const byLabel = !own && !named(child) && label !== nested;
        for (const each of ['aria-label', 'aria-labelledby']) {
          const theirs = authored(child, each);
          put(nested, each, own ? undefined : (theirs ?? (byLabel && each === 'aria-labelledby' ? idOf(label) : undefined)));
          /** The `<li>`'s own name is the group's, and a named element keeps no role `none`. */
          put(child, each, theirs === null ? undefined : null);
        }
        wire(nested);
        continue;
      }
      const control = child.querySelector<HTMLInputElement>(CONTROL);
      rows.push(child);
      controls.set(child, control);
      put(child, 'role', 'option');
      if (control !== null) {
        put(control, 'hidden', '');
        put(control, 'required', authored(control, 'required') === null ? undefined : null);
        /** The element's own `disabled` reaches no control natively; a fieldset's does. */
        put(control, 'disabled', host.hasAttribute('disabled') ? '' : undefined);
      }
      /** A hidden control cannot say it is disabled, so its row does. */
      put(child, 'aria-disabled', off() || control?.matches(':disabled') || control?.getAttribute('aria-disabled') === 'true' ? 'true' : undefined);
      const description = child.querySelector('[data-vera-part="description"]');
      put(child, 'aria-describedby', description !== null && authored(child, 'aria-describedby') === null ? idOf(description) : undefined);
      /** The option is named by its content, and a description in it would be said twice. */
      put(child, 'aria-label', description !== null && authored(child, 'aria-label') === null && authored(child, 'aria-labelledby') === null ? flatText(wordsOf(child)) : undefined);
    }
  };
  /** The list's own name and state, from the element and its labels. */
  const name = (box: HTMLElement): void => {
    const named = [host, box].some((each) => authored(each, 'aria-label') !== null || authored(each, 'aria-labelledby') !== null);
    const labelIds = named ? '' : ([...(form?.labels ?? [])] as Element[]).map(idOf).join(' ');
    for (const each of SAID) {
      const value = host.getAttribute(each) ?? (each === 'aria-labelledby' && labelIds !== '' ? labelIds : undefined);
      put(box, each, authored(box, each) === null ? value : undefined);
    }
  };

  const drop = (): void => {
    roving?.release();
    roving = null;
    list?.removeEventListener('keydown', onKeyDown);
    list = null;
  };
  /** Everything read again from the page's nodes: at connect, and after any change the observer sees. */
  const refresh = (): void => {
    labels = null;
    const old = rows;
    const found = listIn(host);
    if (found !== list) {
      drop();
      list = found;
      list?.addEventListener('keydown', onKeyDown);
    }
    only(() => {
      rows = [];
      controls = new Map();
      put(host, 'data-vera-listbox', '');
      if (list === null) return;
      /** Focusable, so a blocked submit can reach it. */
      if (authored(host, 'tabindex') === null) put(host, 'tabindex', '-1');
      put(list, 'role', 'listbox');
      put(list, 'data-vera-part', 'list');
      /** Firefox makes a list that scrolls a Tab stop of its own. */
      if (authored(list, 'tabindex') === null) put(list, 'tabindex', '-1');
      wire(list);
      const first = [...controls.values()].find((control) => control !== null);
      const selection = host.getAttribute('selection');
      replaces = first === undefined && selection === 'extended';
      bare = replaces || (first === undefined && (selection === 'single' || selection === 'multiple'));
      multiple = first === undefined ? replaces || selection === 'multiple' : first.type === 'checkbox';
      put(list, 'aria-multiselectable', multiple ? 'true' : undefined);
      put(list, 'aria-disabled', off() ? 'true' : undefined);
      const asks = host.hasAttribute('required') || [...controls.values()].some((control) => control?.type === 'radio' && authored(control, 'required') !== null);
      put(list, 'aria-required', asks ? 'true' : undefined);
      name(list);
      for (const row of rows) put(row, 'aria-selected', bare || controls.get(row) ? String(chosen(row)) : undefined);
    });
    /** No rows handed over while every one is skipped: a disabled list has no tab stop, and that is no mistake to warn about. */
    if (list !== null && roving === null) {
      roving = rovingFocus(list, { items: () => (rows.every(skipped) ? [] : rows), wrap: false, skip: skipped, onMove, orientation: 'both', next });
    }
    const lost = held;
    if (lost !== null && !controls.has(lost)) {
      held = null;
      const active = root.activeElement;
      if (active === null || active === doc.body) {
        const at = old.indexOf(lost);
        const stays = (row: HTMLElement): boolean => controls.has(row) && !skipped(row);
        const next = old.slice(at + 1).find(stays) ?? old.slice(0, at).reverse().find(stays) ?? rows.find(stays);
        if (next !== undefined) roving?.focus(next);
      }
    }
    rest();
    hold();
    /** Our own writes, read already. */
    observer.takeRecords();
  };
  const observer = new win.MutationObserver(refresh);

  /** Development: what the markup lacks. Each code is named literally at its call. */
  const warn = (): void => {
    const subject = `<${host.localName}>`;
    if (list === null) return console.warn(diagnostic('listbox', subject, 'listbox-no-list', __DEV__ && PROSE['listbox-no-list']()));
    if (!list.hasAttribute('aria-label') && !list.hasAttribute('aria-labelledby')) console.warn(diagnostic('listbox', subject, 'listbox-no-label', __DEV__ && PROSE['listbox-no-label']()));
    const all = [...controls.values()];
    const kinds = new Set(all.map((control) => (control === null ? '' : control.type === 'radio' ? `radio ${control.name}` : 'checkbox')));
    if (kinds.size > 1) console.warn(diagnostic('listbox', subject, 'listbox-mixed', __DEV__ && PROSE['listbox-mixed']()));
    else if (kinds.has('') && !bare) console.warn(diagnostic('listbox', subject, 'listbox-no-choice', __DEV__ && PROSE['listbox-no-choice']()));
    for (const row of rows) {
      const inside = [...row.querySelectorAll('a[href],button,input,select,textarea')].find((node) => node !== controls.get(row));
      if (inside === undefined) continue;
      console.warn(diagnostic('listbox', subject, 'listbox-interactive', __DEV__ && PROSE['listbox-interactive'](inside.localName)));
      break;
    }
    if ([...list.querySelectorAll('[role="group"]')].some((group) => !group.hasAttribute('aria-label') && !group.hasAttribute('aria-labelledby')))
      console.warn(diagnostic('listbox', subject, 'listbox-group-no-label', __DEV__ && PROSE['listbox-group-no-label']()));
  };

  refresh();
  observer.observe(host, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: WATCHED });
  /** A task later: a `<vera-field>` has written its label by then, and a framework has appended its rows. */
  const settled = win.setTimeout(() => {
    refresh();
    if (__DEV__) warn();
  }, 0);
  host.addEventListener('click', onClick);
  host.addEventListener('change', onChange);
  /** `focus` does not bubble. */
  host.addEventListener('focus', onFocus, true);
  host.addEventListener('focusin', onFocusIn);
  host.addEventListener('focusout', onFocusOut);
  root.addEventListener('reset', onReset);
  /** The browser put the controls' values back on the way here. */
  win.addEventListener('pageshow', sync);

  return {
    disable: (now) => {
      if (now === disabled) return;
      disabled = now;
      refresh();
    },
    release: () => {
      host._$listboxRead$ = undefined;
      observer.disconnect();
      for (const each of [timer, blurred, settled]) win.clearTimeout(each);
      host.removeEventListener('click', onClick);
      host.removeEventListener('change', onChange);
      host.removeEventListener('focus', onFocus, true);
      host.removeEventListener('focusin', onFocusIn);
      host.removeEventListener('focusout', onFocusOut);
      root.removeEventListener('reset', onReset);
      win.removeEventListener('pageshow', sync);
      drop();
      form?.setValidity?.({});
      /** With no control the attribute is the only record of the choice, so a move in the page keeps it. */
      if (bare)
        for (const row of rows) {
          forget(row, 'aria-selected');
          if (!chosen(row)) row.removeAttribute('aria-selected');
        }
      giveBack();
    },
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look and serves the list. */
export const setup = (host: ListboxHost) => {
  if (isServer()) return undefined;
  let served: Served | undefined;
  effect(
    () => {
      adoptOwnSheet(host, SHEET, RULES, IMPORTANT);
      served = untrack(() => serve(host));
      return () => {
        served?.release();
        served = undefined;
      };
    },
    { timing: 'layout' },
  );
  effect(
    () => {
      const disabled = host._$listboxOff$;
      untrack(() => served?.disable(disabled));
    },
    { timing: 'layout' },
  );
  return undefined;
};
