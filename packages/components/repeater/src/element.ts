/**
 * **<vera-repeater>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's rows are the state: real nodes are added from the author's `<template>`, moved and taken out, and never made again
 * from data, so a chosen file, a caret and a component in a row stay. The order of the rows is the order of the form, and the
 * indexes in the names are counted from it. With no script the buttons submit, and the server answers with the changed form.
 */
import { effect, isServer } from '@verajs/core';
import { announce } from '@verajs/hooks/announce';
import { adoptOwnSheet, nextId, onReset, reflectName, serveFound, borrow, type Borrowed, opensByFind } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { nameAt } from './repeater/names.js';
import { RULES, SHEET } from './repeater/sheet.js';

/** What was done to the rows. */
export type RepeaterKind = 'add' | 'copy' | 'remove' | 'move' | 'undo';
/**
 * `beforerepeaterchange`'s and `repeaterchange`'s detail: the row, and its place after the change, or before a removal, from 0.
 * A copy is a new row, and `from` the row it was copied from.
 */
export type RepeaterChangeDetail = { kind: RepeaterKind; row: HTMLElement; index: number; from?: HTMLElement };

/** Where a served host keeps its `add`: a `_$…$` name the minifier leaves alone. */
const ADD = '_$veraRepeaterAdd$';
/** The element, with what `add` finds on it. */
export type RepeaterHost = HTMLElement & { name: string | null; [ADD]?: () => HTMLElement | null };

/** The tag and the element's options, handed to core's `define` by `register.ts`. Every attribute is read at use; `name` can be given as a property too. */
export const options = {
  tag: 'vera-repeater',
  attributes: ['name'],
  ownsChildren: true,
  methods: {
    /** Adds a row at the end, as a press on the button does, and leaves focus alone. Answers the row, or null where it was refused. */
    add(this: RepeaterHost): HTMLElement | null {
      return this[ADD]?.() ?? null;
    },
  },
} as const;

const MARK = 'data-vera-repeater';

const WORDS = {
  'removed-message': 'Row {number} removed. {count} left.',
  'moved-message': 'Row {number} of {count}.',
  'undone-message': 'Row {number} is back.',
} as const;

const PARTS = ['add', 'copy', 'remove', 'earlier', 'later', 'undo', 'fold'] as const;
type Part = (typeof PARTS)[number];
const BUTTONS = PARTS.map((part) => `button[data-vera-part="${part}"]`).join();
const FOLD = 'button[data-vera-part="fold"]';
const BODY = '[data-vera-part="body"]';
const FIELDS = 'input:not([type="hidden"]),select,textarea';

/** The repeater a node is in: by its mark, or by its tag before it is served. */
const ownerOf = (host: Element, node: Element): Element | null => node.parentElement?.closest(`[${MARK}],${host.localName}`) ?? null;
const rowsIn = (host: Element): HTMLElement | null => {
  for (const found of host.querySelectorAll<HTMLElement>('[data-vera-part="rows"]')) if (ownerOf(host, found) === host) return found;
  return host.querySelector<HTMLElement>(':scope>:is(ul,ol)');
};
const isOff = (button: Element): boolean => button.matches(':disabled') || button.getAttribute('aria-disabled') === 'true';

const serve = (host: RepeaterHost, list: HTMLElement): (() => void) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  /** The buttons we changed: what they were, and the `aria-disabled` and `hidden` we last left there. */
  const served = new Map<HTMLButtonElement, { type: string | null; disabled: string | null; hidden: boolean; off: string | null; hid: boolean }>();
  /** What an undo puts back, and before what. */
  let gone: { row: HTMLElement; before: Element | null; index: number } | null = null;

  const rows = (): HTMLElement[] => [...list.children].filter((row) => row.localName !== 'template') as HTMLElement[];
  const limit = (name: string, or: number): number => {
    const given = parseInt(host.getAttribute(name) ?? '', 10);
    return given >= 0 ? given : or;
  };
  const all = <T extends Element>(inside: Element, selector: string): T[] => [...inside.querySelectorAll<T>(selector)].filter((node) => ownerOf(host, node) === host);

  /**
   * Counts the names again. In two passes: a checked radio renamed into a group that has a checked one would uncheck it, so each row's
   * radios first take a name nobody uses. A nested repeater's `name` is one of them, and it counts its own from there. A button's
   * `value` that ends in an index ("remove:0") is its row's too: it is what is sent once the element is gone.
   */
  const count = (now: readonly HTMLElement[]): void => {
    const base = host.getAttribute('name');
    if (base === null || base === '' || host.getAttribute('names') === 'keep') return;
    const changes: [Element, string][] = [];
    now.forEach((row, index) => {
      for (const field of [...(row.hasAttribute('name') ? [row] : []), ...row.querySelectorAll('[name]')]) {
        const name = field.getAttribute('name') as string;
        const next = nameAt(name, base, index);
        if (next !== null && next !== name) changes.push([field, next]);
      }
      for (const button of all<HTMLButtonElement>(row, BUTTONS)) {
        const value = button.getAttribute('value');
        if (value !== null && /:\d+$/.test(value)) button.setAttribute('value', value.replace(/\d+$/, String(index)));
      }
    });
    const spare = `${nextId('vera-')}-`;
    for (const [field, next] of changes) if ((field as HTMLInputElement).type === 'radio') field.setAttribute('name', spare + next);
    for (const [field, next] of changes) field.setAttribute('name', next);
  };

  const write = (button: Element, name: string, value: string | null): void => {
    if (value === null) button.removeAttribute(name);
    else button.setAttribute(name, value);
  };
  /** A button of ours: no submit while served, or Enter in a field would press the form's first one, which can be a "Remove". */
  const take = (button: HTMLButtonElement): void => {
    if (served.has(button)) return;
    const disabled = button.getAttribute('aria-disabled');
    served.set(button, { type: button.getAttribute('type'), disabled, hidden: button.hasAttribute('hidden'), off: disabled, hid: false });
    button.type = 'button';
    button.hidden = false;
  };
  /** Only what is still as we left it: anything else is the page's by now. */
  const giveBack = (button: HTMLButtonElement): void => {
    const was = served.get(button);
    if (was === undefined) return;
    served.delete(button);
    if (button.getAttribute('type') === 'button') write(button, 'type', was.type);
    if (button.getAttribute('aria-disabled') === was.off) write(button, 'aria-disabled', was.disabled);
    if (button.hidden === was.hid) button.hidden = was.hidden;
  };
  /** `aria-disabled`, not `disabled`, which would drop the focus of the button just pressed. */
  const allow = (button: HTMLButtonElement, may: boolean): void => {
    const was = served.get(button);
    if (was === undefined) return;
    const value = may ? was.disabled : 'true';
    /** Already what we left: a value the page wrote since stays. */
    if (was.off === value) return;
    was.off = value;
    write(button, 'aria-disabled', value);
  };

  /** What folding writes, from the first row that has a fold button. A page with none has no record and no listener for it. */
  let marks: Borrowed | null = null;
  /** The button's `aria-expanded` is the state, so it goes where the row goes: moved, dragged, or taken out and put back. */
  const show = (row: HTMLElement, open: boolean): void => {
    const button = all(row, FOLD)[0];
    const body = all(row, BODY)[0];
    if (button === undefined || body === undefined) return;
    if (marks === null) {
      marks = /*@__NOINLINE__*/ borrow();
      host.addEventListener('beforematch', onWanted);
      /** It does not bubble. */
      host.addEventListener('invalid', onWanted, true);
    }
    marks.write(button, 'aria-expanded', String(open));
    marks.write(body, 'hidden', open ? null : /*@__NOINLINE__*/ opensByFind(body) ? 'until-found' : '');
  };
  /**
   * Find-in-page found text in a folded row, or a field in one is invalid. The browser tells each invalid field before it looks for one to
   * focus, so a row opened here can take the focus: folded, the submit would be blocked with nothing shown.
   */
  const onWanted = (event: Event): void => {
    const row = rows().find((each) => each.contains(event.target as Node));
    if (row === undefined || !all(row, BODY)[0]?.contains(event.target as Node)) return;
    show(row, true);
    /** Laid out now: WebKit looks for the field to focus by the boxes there are, and what `until-found` hid has none yet. */
    (event.target as Element).getBoundingClientRect();
  };

  /** Everything that follows from the rows' order. */
  const sync = (): void => {
    const now = rows();
    const [min, max] = [limit('min', 0), limit('max', Infinity)];
    count(now);
    const here = new Set(all<HTMLButtonElement>(host, BUTTONS));
    for (const button of [...served.keys()]) if (!here.has(button)) giveBack(button);
    /** The row an undo would put back keeps its state. */
    marks?.giveBack((node) => !host.contains(node) && !gone?.row.contains(node));
    for (const button of here) {
      take(button);
      const part = button.getAttribute('data-vera-part') as Part;
      const at = now.findIndex((row) => row.contains(button));
      if (part === 'add' || part === 'copy') allow(button, now.length < max);
      else if (part === 'undo') {
        button.hidden = gone === null;
        served.get(button)!.hid = button.hidden;
      }
      else if (part === 'remove') allow(button, now.length > min);
      else if (part === 'fold') {
        if (at !== -1) show(now[at], button.getAttribute('aria-expanded') !== 'false');
      }
      else allow(button, part === 'earlier' ? at > 0 : at < now.length - 1);
    }
    now.forEach((row, index) => {
      for (const number of all(row, '[data-vera-part="number"]')) if (number.textContent !== String(index + 1)) number.textContent = String(index + 1);
    });
    /** Our own writes, read already. */
    observer.takeRecords();
  };

  const detail = (kind: RepeaterKind, row: HTMLElement, index: number, from?: HTMLElement): RepeaterChangeDetail =>
    from === undefined ? { kind, row, index } : { kind, row, index, from };
  const ask = (kind: RepeaterKind, row: HTMLElement, index: number, from?: HTMLElement): boolean =>
    host.dispatchEvent(new win.CustomEvent<RepeaterChangeDetail>('beforerepeaterchange', { detail: detail(kind, row, index, from), bubbles: true, cancelable: true }));
  const tell = (kind: RepeaterKind, row: HTMLElement, index: number, from?: HTMLElement): void => {
    host.dispatchEvent(new win.CustomEvent<RepeaterChangeDetail>('repeaterchange', { detail: detail(kind, row, index, from), bubbles: true }));
  };
  const say = (name: keyof typeof WORDS, index: number): void => {
    const text = (host.getAttribute(name) ?? WORDS[name]).replace('{number}', String(index + 1)).replace('{count}', String(rows().length));
    if (text !== '') announce(host, text, { key: MARK });
  };
  /** The row itself, so it is read from its start; a `tabindex` of ours goes when focus does. */
  const focus = (row: HTMLElement | undefined): void => {
    const target = row ?? all<HTMLButtonElement>(host, 'button[data-vera-part="add"]')[0];
    if (target === undefined) return;
    if (row !== undefined && host.getAttribute('focus-on') === 'field') {
      /** Not one in a folded part: it cannot take focus. */
      const field = [...row.querySelectorAll<HTMLElement>(FIELDS)].find((each) => each.closest('[hidden]') === null);
      if (field !== undefined) return field.focus();
    }
    if (row !== undefined && !row.hasAttribute('tabindex')) {
      row.setAttribute('tabindex', '-1');
      row.addEventListener('blur', () => row.removeAttribute('tabindex'), { once: true });
    }
    target.focus();
  };

  /** A row of the author's template, with `{id}` in its attributes written once. */
  const make = (): HTMLElement | null => {
    const template = [...host.children, ...list.children].find((child) => child.localName === 'template') as HTMLTemplateElement | undefined;
    const row = (template && doc.importNode(template.content, true).firstElementChild) as HTMLElement | null | undefined;
    if (row == null) return null;
    const id = nextId('vrp');
    for (const node of [row, ...row.querySelectorAll('*')])
      for (const { name, value } of [...node.attributes]) if (value.includes('{id}')) node.setAttribute(name, value.replaceAll('{id}', id));
    return row;
  };
  const add = (): HTMLElement | null => {
    const index = rows().length;
    if (index >= limit('max', Infinity)) return null;
    const row = make();
    if (row === null || !ask('add', row, index)) return null;
    gone = null;
    /** Named before it is in the page, or a checked radio in it would join another row's group. */
    const base = host.getAttribute('name');
    if (base && host.getAttribute('names') !== 'keep')
      for (const field of row.querySelectorAll('[name]')) field.setAttribute('name', nameAt(field.getAttribute('name') as string, base, index) ?? (field.getAttribute('name') as string));
    const last = rows().pop();
    if (last === undefined) list.prepend(row);
    else last.after(row);
    sync();
    return row;
  };

  /**
   * The values of `from` put in the fields of a row made from the template, each to the field of its name, the row's own index aside,
   * and in their order where names repeat. A hidden field is the server's (a record's id) and a file cannot be given: both stay as the
   * template has them, as a component's value does. Where the names are counted a radio is unchecked here and answered with what it is
   * to be, checked once they are, or it would cross into another row's group; with the names kept it stays as the template made it.
   */
  const copyInto = (row: HTMLElement, from: HTMLElement, counted: boolean): [HTMLInputElement, boolean][] => {
    const base = host.getAttribute('name') as string;
    const key = (field: Element): string => {
      const name = field.getAttribute('name') as string;
      return counted ? (nameAt(name, base, 0) ?? name) : name;
    };
    const sources = new Map<string, Element[]>();
    for (const field of from.querySelectorAll('[name]')) {
      const same = sources.get(key(field));
      if (same === undefined) sources.set(key(field), [field]);
      else same.push(field);
    }
    const radios: [HTMLInputElement, boolean][] = [];
    for (const field of row.querySelectorAll('[name]')) {
      const source = sources.get(key(field))?.shift();
      if (field.localName === 'input' && (field as HTMLInputElement).type === 'radio') {
        if (!counted) continue;
        const radio = field as HTMLInputElement;
        radios.push([radio, source?.localName === 'input' && (source as HTMLInputElement).type === 'radio' ? (source as HTMLInputElement).checked : radio.checked]);
        radio.checked = false;
      } else if (source === undefined || source.localName !== field.localName) continue;
      else if (field.localName === 'select')
        for (const option of (field as HTMLSelectElement).options) option.selected = [...(source as HTMLSelectElement).selectedOptions].some((each) => each.value === option.value);
      else if (field.localName === 'textarea') (field as HTMLTextAreaElement).value = (source as HTMLTextAreaElement).value;
      else if (field.localName === 'input') {
        const [to, was] = [field, source] as HTMLInputElement[];
        if (to.type !== was.type || to.type === 'hidden' || to.type === 'file') continue;
        if (to.type === 'checkbox') to.checked = was.checked;
        else to.value = was.value;
      }
    }
    return radios;
  };
  /** A row made from the template after `from`, with its values; focus goes to it, as to an added one. */
  const copy = (from: HTMLElement): void => {
    const now = rows();
    const index = now.indexOf(from) + 1;
    if (now.length >= limit('max', Infinity)) return;
    const row = make();
    if (row === null || !ask('copy', row, index, from)) return;
    gone = null;
    const base = host.getAttribute('name');
    const counted = base !== null && base !== '' && host.getAttribute('names') !== 'keep';
    if (counted)
      for (const field of row.querySelectorAll('[name]')) field.setAttribute('name', nameAt(field.getAttribute('name') as string, base, index) ?? (field.getAttribute('name') as string));
    const radios = copyInto(row, from, counted);
    from.after(row);
    sync();
    for (const [radio, checked] of radios) if (checked) radio.checked = true;
    focus(row);
    tell('copy', row, index, from);
  };

  const remove = (row: HTMLElement): void => {
    const now = rows();
    const index = now.indexOf(row);
    if (now.length <= limit('min', 0) || !ask('remove', row, index)) return;
    gone = { row, before: row.nextElementSibling, index };
    /** Focus first: a removed button drops it on the page, and a screen reader starts over. */
    focus(now[index - 1] ?? now[index + 1]);
    row.remove();
    sync();
    say('removed-message', index);
    tell('remove', row, index);
  };
  const undo = (): void => {
    if (gone === null) return;
    const { row, before, index } = gone;
    if (rows().length >= limit('max', Infinity) || !ask('undo', row, index)) return;
    gone = null;
    const next = before?.parentNode === list ? before : null;
    /** Counted before it is back: with its old names its checked radio would join another row's group. */
    const after = rows();
    after.splice(next === null ? after.length : after.indexOf(next as HTMLElement), 0, row);
    count(after);
    list.insertBefore(row, next);
    sync();
    focus(row);
    say('undone-message', index);
    tell('undo', row, index);
  };
  const move = (row: HTMLElement, by: 1 | -1, button: HTMLElement): void => {
    const now = rows();
    const index = now.indexOf(row) + by;
    const other = now[index];
    if (other === undefined || !ask('move', row, index)) return;
    gone = null;
    const before = by < 0 ? other : other.nextSibling;
    /** `moveBefore` keeps a playing video and an iframe; where an engine lacks it, focus is given back. */
    const mover = list as HTMLElement & { moveBefore?: (node: Node, child: Node | null) => void };
    if (typeof mover.moveBefore === 'function') mover.moveBefore(row, before);
    else list.insertBefore(row, before);
    sync();
    button.focus();
    say('moved-message', index);
    tell('move', row, index);
  };

  const onClick = (event: MouseEvent): void => {
    if (event.defaultPrevented) return;
    const button = event.composedPath().find((node) => served.has(node as HTMLButtonElement)) as HTMLButtonElement | undefined;
    if (button === undefined || isOff(button)) return;
    const part = button.getAttribute('data-vera-part') as Part;
    if (part === 'undo') return undo();
    if (part === 'add') {
      const row = add();
      if (row === null) return;
      focus(row);
      return tell('add', row, rows().indexOf(row));
    }
    const row = rows().find((each) => each.contains(button));
    if (row === undefined) return;
    if (part === 'fold') show(row, button.getAttribute('aria-expanded') === 'false');
    else if (part === 'remove') remove(row);
    else if (part === 'copy') copy(row);
    else move(row, part === 'earlier' ? -1 : 1, button);
  };

  const observer = new win.MutationObserver((records) => {
    /** The page, or a drag, changed the rows: the removed one has no place to go back to. */
    if (records.some(({ target, type }) => target === list && type === 'childList')) gone = null;
    sync();
  });
  const dropReset = onReset(
    host,
    () => host.closest('form'),
    () => {
      gone = null;
      sync();
    },
  );
  host[ADD] = () => {
    const row = add();
    if (row !== null) tell('add', row, rows().indexOf(row));
    return row;
  };
  sync();
  /** Subtree: a row's own button can come later, and `<vera-sortable-list>` moves the rows. */
  observer.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['min', 'max', 'name', 'names'] });
  host.addEventListener('click', onClick);
  return () => {
    host[ADD] = undefined;
    observer.disconnect();
    host.removeEventListener('click', onClick);
    dropReset();
    for (const button of [...served.keys()]) giveBack(button);
    host.removeEventListener('beforematch', onWanted);
    host.removeEventListener('invalid', onWanted, true);
    marks?.giveBack();
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look and serves the rows; the other follows the name. */
export const setup = (host: RepeaterHost) => {
  if (isServer()) {
    reflectName(host);
    return undefined;
  }
  /** Made first, so it runs first: the rows are counted from the attribute, and the observer there hears a later name. */
  effect(() => reflectName(host), { timing: 'layout' });
  effect(
    () => {
      const win = host.ownerDocument.defaultView;
      if (win === null) return undefined;
      adoptOwnSheet(host, SHEET, RULES);
      host.setAttribute(MARK, '');
      const release = serveFound(
        host,
        () => ({ list: rowsIn(host) }),
        ({ list }) => (list === null ? null : serve(host, list)),
        ({ list }) => {
          if (!__DEV__) return;
          const subject = `<${host.localName}>`;
          if (list === null) return console.warn(diagnostic('repeater', subject, 'repeater-no-rows', __DEV__ && PROSE['repeater-no-rows']()));
          const template = [...host.children, ...list.children].some((child) => child.localName === 'template');
          if (!template && host.querySelector('button[data-vera-part="add"]') !== null)
            console.warn(diagnostic('repeater', subject, 'repeater-no-template', __DEV__ && PROSE['repeater-no-template']()));
          if (host.querySelector(FOLD) !== null && host.querySelector(BODY) === null)
            console.warn(diagnostic('repeater', subject, 'repeater-no-body', __DEV__ && PROSE['repeater-no-body']()));
          /** One box left unchecked sends nothing, and each later row's value moves up by one. */
          const row = list.firstElementChild;
          if (row?.querySelector('input:is([type="checkbox"],[type="radio"])[name$="[]"]') && row.querySelectorAll('[name]').length > 1)
            console.warn(diagnostic('repeater', subject, 'repeater-flat-box', __DEV__ && PROSE['repeater-flat-box']()));
        },
      );
      return () => {
        release();
        host.removeAttribute(MARK);
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
