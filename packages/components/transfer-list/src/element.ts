/**
 * **<vera-transfer-list>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * Ticking is choosing: each ticked checkbox of the author's list has an entry in the author's second list, and the order of the
 * entries is the order of the choice. No node of the author's moves. With no script the checkboxes submit under their own name;
 * while served, the name is on a hidden input in each entry instead, so the form has the values in the order chosen. The lists
 * themselves are `<vera-listbox>`'s and `<vera-sortable-list>`'s, or plain ones: neither is imported.
 */
import { effect, isServer } from '@verajs/core';
import { announce } from '@vera-hooks/announce';
import { adoptOwnSheet, labelName } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { LOOK, SHEET } from './transfer-list/sheet.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-transfer-list', ownsChildren: true } as const;

/** `{item}` is the entry's name and `{count}` how many are chosen. */
const WORDS = {
  'move-text': 'Move {item}',
  'remove-text': 'Remove {item}',
  'added-message': '{item} added, {count} chosen',
  'removed-message': '{item} removed, {count} chosen',
} as const;

const part = (name: string): string => `[data-vera-part="${name}"]`;

/** The author's list of entries: their own `<ul>` or `<ol>`, inside a `<vera-sortable-list>` or not. */
const chosenIn = (host: Element): HTMLElement | null => host.querySelector<HTMLElement>(`:is(ul,ol)${part('chosen')}`);

/** The checkboxes a choice is made among: each in a row. One outside a row (the page's "select all") is the page's. */
const boxesIn = (host: Element, list: Element): HTMLInputElement[] =>
  [...host.querySelectorAll<HTMLInputElement>('li input[type="checkbox" i]')].filter((box) => !list.contains(box));

/** The order served, and the order after a reset: by `data-place`, those without one after, as they stand. */
const placeOf = (box: Element): number => {
  const place = parseFloat(box.getAttribute('data-place') ?? '');
  return Number.isFinite(place) ? place : Infinity;
};
const inPlace = (boxes: HTMLInputElement[]): HTMLInputElement[] =>
  boxes
    .map((box) => ({ box, place: placeOf(box) }))
    .sort((a, b) => (a.place === b.place ? 0 : a.place - b.place))
    .map(({ box }) => box);

const nameOf = (box: HTMLInputElement): string => {
  const row = box.closest('li') as HTMLElement;
  return row.getAttribute('data-vera-label') ?? (labelName(box, [...row.querySelectorAll(part('description'))]) || box.value);
};

type Entry = { node: HTMLElement; field: HTMLInputElement };

const serve = (host: HTMLElement, list: HTMLElement): (() => void) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const entries = new Map<HTMLInputElement, Entry>();
  /** Each checkbox's own name, off it while its entry's field has it. */
  const names = new Map<HTMLInputElement, string>();
  /** The author's "nothing chosen yet", and what its `hidden` was. */
  let empty: { node: HTMLElement; was: boolean } | null = null;

  const words = (key: keyof typeof WORDS, item: string): string =>
    (host.getAttribute(key) ?? WORDS[key]).replace('{item}', () => item).replace('{count}', () => String(entries.size));

  const button = (name: 'handle' | 'remove', label: string): HTMLButtonElement => {
    const node = doc.createElement('button');
    node.type = 'button';
    node.setAttribute('data-vera-part', name);
    node.setAttribute('aria-label', label);
    return node;
  };
  /** The author's `<template data-vera-part="entry">`, else a handle, the name and a remove button. */
  const make = (box: HTMLInputElement): Entry => {
    const item = nameOf(box);
    const own = host.querySelector<HTMLTemplateElement>(`template${part('entry')}`)?.content.firstElementChild;
    let node: HTMLElement;
    if (own?.localName === 'li') {
      node = doc.importNode(own, true) as HTMLElement;
      const label = node.querySelector(part('label'));
      if (label !== null) label.textContent = item;
      for (const named of node.querySelectorAll('[aria-label*="{item}"]')) named.setAttribute('aria-label', (named.getAttribute('aria-label') as string).replace('{item}', () => item));
    } else {
      node = doc.createElement('li');
      const label = doc.createElement('span');
      label.setAttribute('data-vera-part', 'label');
      label.textContent = item;
      const remove = button('remove', words('remove-text', item));
      remove.textContent = '×';
      node.append(button('handle', words('move-text', item)), label, remove);
    }
    const field = doc.createElement('input');
    field.type = 'hidden';
    node.append(field);
    return { node, field };
  };

  /** What an entry submits and whether it can be taken away, as its checkbox says. */
  const fill = (box: HTMLInputElement, { node, field }: Entry): void => {
    const off = box.matches(':disabled');
    const name = names.get(box) ?? '';
    const form = box.getAttribute('form');
    if (field.name !== name) field.name = name;
    if (field.value !== box.value) field.value = box.value;
    if (field.disabled !== off) field.disabled = off;
    if (field.getAttribute('form') !== form) {
      if (form === null) field.removeAttribute('form');
      else field.setAttribute('form', form);
    }
    const remove = node.querySelector<HTMLButtonElement>(`button${part('remove')}`);
    if (remove !== null && remove.disabled !== off) remove.disabled = off;
  };

  /** The entries follow the checkboxes: one that is ticked comes at the end, one that is not goes, the others keep their place. */
  const sync = (): void => {
    const boxes = boxesIn(host, list);
    for (const box of boxes) {
      const name = box.getAttribute('name');
      if (name === null) continue;
      names.set(box, name);
      box.removeAttribute('name');
    }
    const ticked = new Set(boxes.filter((box) => box.checked));
    for (const [box, { node }] of [...entries])
      if (!ticked.has(box)) {
        entries.delete(box);
        node.remove();
      }
    /** One the page took out of the host has its name back. */
    const here = new Set(boxes);
    for (const box of [...names.keys()]) if (!here.has(box)) unname(box);
    const added = [...ticked].filter((box) => !entries.has(box));
    for (const box of entries.size === 0 ? inPlace(added) : added) {
      const entry = make(box);
      entries.set(box, entry);
      fill(box, entry);
      list.append(entry.node);
    }
    for (const [box, entry] of entries) {
      fill(box, entry);
      /** A page that drew the list again took ours out. */
      if (entry.node.parentNode !== list) list.append(entry.node);
    }
    const note = host.querySelector<HTMLElement>(part('empty'));
    if (note !== (empty?.node ?? null)) {
      if (empty !== null) empty.node.hidden = empty.was;
      empty = note === null ? null : { node: note, was: note.hidden };
    }
    if (note !== null && note.hidden !== entries.size > 0) note.hidden = entries.size > 0;
  };
  const unname = (box: HTMLInputElement): void => {
    const name = names.get(box);
    names.delete(box);
    if (name !== undefined && !box.hasAttribute('name')) box.setAttribute('name', name);
  };
  const clear = (): void => {
    for (const { node } of entries.values()) node.remove();
    entries.clear();
  };

  /** One key: a range of ticks says its last, with the count of them all. */
  const onChange = (event: Event): void => {
    const box = event.target as HTMLInputElement;
    if (!names.has(box) && !boxesIn(host, list).includes(box)) return;
    const had = entries.has(box);
    sync();
    if (had === entries.has(box)) return;
    const text = words(had ? 'removed-message' : 'added-message', nameOf(box));
    if (text !== '') announce(host, text, { key: 'vera-transfer-list' });
  };
  /** A click on the checkbox, so the page hears the platform's own events and can refuse it. */
  const onClick = (event: MouseEvent): void => {
    const pressed = event.composedPath().find((node) => (node as Element).matches?.(`button${part('remove')}`)) as HTMLButtonElement | undefined;
    if (pressed === undefined || event.defaultPrevented) return;
    const found = [...entries].find(([, { node }]) => node.contains(pressed));
    if (found === undefined) return;
    const [box, { node }] = found;
    event.preventDefault();
    const next = (node.nextElementSibling ?? node.previousElementSibling) as HTMLElement | null;
    const focused = node.matches(':focus-within');
    box.click();
    if (entries.has(box) || !focused) return;
    /** Focus goes on: to the entry that took its place, else back to where choices are made. */
    const to =
      next?.querySelector<HTMLElement>(`button${part('remove')}:not(:disabled)`) ??
      host.querySelector<HTMLElement>('[role="option"][tabindex="0"]') ??
      boxesIn(host, list).find((each) => !each.matches(':disabled'));
    to?.focus();
  };

  /** After a reset the order is the served one, so every entry is made again. */
  let resetting = 0;
  const root = host.getRootNode();
  const onReset = (event: Event): void => {
    if (event.defaultPrevented || !boxesIn(host, list).some((box) => box.form === event.target)) return;
    win.clearTimeout(resetting);
    resetting = win.setTimeout(() => {
      /** A listener after this one may have canceled it. */
      if (event.defaultPrevented) return;
      clear();
      sync();
    }, 0);
  };

  sync();
  const observer = new win.MutationObserver(sync);
  observer.observe(host, { childList: true, subtree: true, attributeFilter: ['name', 'value', 'checked', 'disabled', 'form'] });
  host.addEventListener('change', onChange);
  host.addEventListener('click', onClick);
  /** A value a script wrote to `checked` raises no event. */
  host.addEventListener('focusin', sync);
  root.addEventListener('reset', onReset);
  /** A page that comes back has its form's state put back after this ran. */
  win.addEventListener('pageshow', sync);
  return () => {
    observer.disconnect();
    win.clearTimeout(resetting);
    host.removeEventListener('change', onChange);
    host.removeEventListener('click', onClick);
    host.removeEventListener('focusin', sync);
    root.removeEventListener('reset', onReset);
    win.removeEventListener('pageshow', sync);
    clear();
    for (const box of [...names.keys()]) unname(box);
    if (empty !== null) empty.node.hidden = empty.was;
  };
};

/** Development: what keeps it from working. Each code is named literally at its call. */
const warn = (host: Element): void => {
  const subject = `<${host.localName}>`;
  const list = chosenIn(host);
  if (list === null) console.warn(diagnostic('transfer-list', subject, 'transfer-list-no-list', __DEV__ && PROSE['transfer-list-no-list']()));
  else if (boxesIn(host, list).length === 0) console.warn(diagnostic('transfer-list', subject, 'transfer-list-no-rows', __DEV__ && PROSE['transfer-list-no-rows']()));
  const own = host.querySelector<HTMLTemplateElement>(`template${part('entry')}`);
  if (own !== null && own.content.firstElementChild?.localName !== 'li')
    console.warn(diagnostic('transfer-list', subject, 'transfer-list-entry', __DEV__ && PROSE['transfer-list-entry']()));
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the rules and serves the lists. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      const win = host.ownerDocument.defaultView;
      if (win === null) return undefined;
      host.setAttribute('data-vera-transfer-list', '');
      adoptOwnSheet(host, SHEET, LOOK);
      /** The list of entries may come after the host, or be another node later. */
      let list: HTMLElement | null = null;
      let release: (() => void) | undefined;
      const track = (): void => {
        const found = chosenIn(host);
        if (found === list) return;
        release?.();
        list = found;
        release = found === null ? undefined : serve(host, found);
      };
      track();
      const observer = new win.MutationObserver(track);
      observer.observe(host, { childList: true, subtree: true });
      /** Development: a task later, so a framework that appends the children after the host has run. */
      const timer = __DEV__ ? win.setTimeout(() => warn(host), 0) : 0;
      return () => {
        if (__DEV__) win.clearTimeout(timer);
        observer.disconnect();
        release?.();
        host.removeAttribute('data-vera-transfer-list');
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
