/**
 * **<vera-transfer-list>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * Ticking is choosing: each ticked checkbox of the author's list has an entry in the author's second list, and the order of the
 * entries is the order of the choice. No node of the author's moves and the checkboxes keep their names, so the form is the platform's:
 * submit, reset, `disabled` and what a browser restores. Only the order is ours, put in when a form's data is made (`formdata`). The
 * lists themselves are `<vera-listbox>`'s and `<vera-sortable-list>`'s, or plain ones: neither is imported.
 */
import { effect, isServer } from '@verajs/core';
import { announce } from '@verajs/hooks/announce';
import { adoptOwnSheet, borrow, fold, labelName, languageOf, matching, words as wordsOf } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { LOOK, SHEET, WORKS } from './transfer-list/sheet.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-transfer-list', ownsChildren: true } as const;

/** `{item}` is the entry's name and `{count}` how many are chosen. */
const WORDS = {
  'move-text': 'Move {item}',
  'remove-text': 'Remove {item}',
  'added-message': '{item} added, {count} chosen',
  'removed-message': '{item} removed, {count} chosen',
  'all-added-message': 'All added, {count} chosen',
  'all-removed-message': 'All removed',
  'found-message': '{count} found',
  /** Here `{count}` is `max`. */
  'limit-message': 'No more than {count} can be chosen',
} as const;

const part = (name: string): string => `[data-vera-part="${name}"]`;

/** The author's two search fields: over the rows, and over the entries. */
const SEARCHES = ['search', 'search-chosen'] as const;
type Search = (typeof SEARCHES)[number];
const SEARCH = `input:is(${part('search')},${part('search-chosen')})`;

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

/** The nearest entry on one side that shows. */
const beside = (node: Element, way: 'nextElementSibling' | 'previousElementSibling'): HTMLElement | null => {
  let at = node[way] as HTMLElement | null;
  while (at?.hidden) at = at[way] as HTMLElement | null;
  return at;
};

type Entry = {
  node: HTMLElement;
  /** The row's name as it was last written, and where it goes: the label, and each `aria-label` with its `{item}` in it. */
  item: string | null;
  label: Element | null;
  named: [node: Element, text: string][];
};

const serve = (host: HTMLElement, list: HTMLElement): (() => void) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const entries = new Map<HTMLInputElement, Entry>();
  /** The user has chosen or moved one: from now on the order is theirs, and `data-place` is asked no more until a reset. */
  let theirs = false;
  /** The entries as we last left them. Another order is a move of the user's. */
  let left: HTMLElement[] = [];
  /** The author's "nothing chosen yet", and what its `hidden` was. */
  let empty: { node: HTMLElement; was: HTMLElement['hidden'] } | null = null;

  /** `{count}` in the page's numerals, and `-one`, `-few` and the rest where a language counts in forms. */
  const words = (key: keyof typeof WORDS, item: string, count = entries.size): string => wordsOf(host, key, WORDS[key], { item, count });
  const tell = (text: string, key = 'vera-transfer-list'): void => {
    if (text !== '') announce(host, text, { key });
  };
  /** The most that can be chosen: no limit without a `max`. */
  const most = (): number => {
    const given = parseInt(host.getAttribute('max') ?? '', 10);
    return given >= 0 ? given : Infinity;
  };
  /** A key of its own, so it is heard after the row just added. */
  const tellLimit = (): void => tell(words('limit-message', '', most()), 'vera-transfer-list-limit');
  /**
   * What it writes on the author's nodes: a row or an entry a search hides, the state of the two buttons that choose or remove all, and at
   * `max` the checkboxes held back and the note that says so.
   */
  const lent = borrow();
  /** Ticking or unticking all: each box's own click, so the page can refuse one, and one pass and one message at the end. */
  let bulk = false;
  const rowOf = (box: HTMLInputElement): HTMLElement => box.closest('li') as HTMLElement;
  const choosable = (): HTMLInputElement[] =>
    boxesIn(host, list).filter((box) => !box.checked && !box.matches(':disabled') && rowOf(box).closest('[hidden]') === null);
  const removable = (): HTMLInputElement[] => boxesIn(host, list).filter((box) => box.checked && !box.matches(':disabled'));
  /** The searches that hide something now: a field that a reset empties, or that is taken away, fires no `input`. */
  const narrowed = new Set<Search>();
  /**
   * Hides the nodes whose name does not hold each word searched, in any order ("smith john" finds "John Smith"), case and accents aside
   * in the field's language; answers how many show. One the page hid stays hidden.
   */
  const narrow = <T>(name: Search, field: HTMLInputElement | undefined, items: readonly T[], nodeOf: (item: T) => HTMLElement, textOf: (item: T) => string): number => {
    const query = field?.value.trim() ?? '';
    const language = field === undefined ? undefined : languageOf(field);
    const rows = items.map((item) => ({ node: nodeOf(item), text: query === '' ? '' : fold(textOf(item), language) }));
    const hits = new Set(query === '' ? rows : matching(rows, query, language));
    let shown = 0;
    for (const each of rows) {
      const { node } = each;
      const found = hits.has(each);
      if (found && lent.isOurs(node, 'hidden')) lent.undo(node, 'hidden');
      else if (!found && !node.hidden) lent.write(node, 'hidden', '');
      if (!node.hidden) shown++;
    }
    if (query === '') narrowed.delete(name);
    else narrowed.add(name);
    return shown;
  };
  const filter = (name: Search, field: HTMLInputElement | undefined): number =>
    name === 'search'
      ? narrow(name, field, boxesIn(host, list), rowOf, nameOf)
      : narrow(name, field, [...entries.values()], ({ node }) => node, ({ item }) => item ?? '');

  /** At `max`, or past it by what was served. */
  let capped = false;
  /**
   * `aria-disabled` and not `disabled` on what cannot be ticked: it stays reachable, a press on it says why, and the page's own `disabled` is
   * never touched. What is ticked stays ticked, however many. A box that has left the page is given back too, or it would be kept.
   */
  const cap = (boxes: readonly HTMLInputElement[]): void => {
    const full = entries.size >= most();
    if (!full && !capped) return;
    capped = full;
    lent.giveBack((node) => !host.contains(node));
    for (const box of boxes)
      if (full && !box.checked) lent.write(box, 'aria-disabled', 'true');
      else lent.undo(box, 'aria-disabled');
    for (const note of host.querySelectorAll(part('limit')))
      if (full) lent.write(note, 'hidden', null);
      else lent.undo(note, 'hidden');
  };
  /**
   * Answers whether a press asks for one more than `max`, and says so. On the checkbox it is canceled, so no `change` comes. In a
   * `<vera-listbox>` a row held back passes no click on to its checkbox, so the press or the key on the row itself is heard. Counted from the
   * checkboxes: a `checked` a script wrote has no entry yet.
   */
  const refuse = (event: Event): boolean => {
    const max = most();
    if (max === Infinity) return false;
    const path = event.composedPath();
    const boxes = boxesIn(host, list);
    const box = boxes.find((each) => path.includes(rowOf(each)));
    if (box === undefined) return false;
    /** The click of a checkbox comes with its new state, any other event with the old one. */
    const own = path[0] === box;
    if (box.checked !== own || box.matches(':disabled') || boxes.filter((each) => each.checked && each !== box).length < max) return false;
    if (own ? event.defaultPrevented : rowOf(box).getAttribute('role') !== 'option') return false;
    if (own) event.preventDefault();
    tellLimit();
    return true;
  };
  /** The two buttons are shown by the script, since with none they do nothing, and are off where there is nothing to do. */
  const buttons = (): void => {
    for (const [name, may] of [['choose-all', entries.size < most() && choosable().length > 0], ['remove-all', removable().length > 0]] as const)
      for (const button of host.querySelectorAll<HTMLButtonElement>(`button${part(name)}`)) {
        lent.write(button, 'hidden', null);
        lent.write(button, 'aria-disabled', may ? null : 'true');
      }
  };
  const every = (choose: boolean): void => {
    const boxes = choose ? choosable() : removable();
    if (boxes.length === 0) return;
    const max = choose ? most() : Infinity;
    /** Kept by count: reading every checkbox at each click would be a pass over them all for each. */
    let room = max === Infinity ? max : max - boxesIn(host, list).filter((box) => box.checked).length;
    bulk = true;
    for (const box of boxes) {
      if (room <= 0) break;
      box.click();
      if (box.checked) room--;
    }
    bulk = false;
    theirs = true;
    sync();
    /** Stopped by `max`, it has not added all. */
    if (room <= 0 && choosable().length > 0) tellLimit();
    else tell(words(choose ? 'all-added-message' : 'all-removed-message', ''));
  };

  const button = (name: 'handle' | 'remove', key: 'move-text' | 'remove-text'): HTMLButtonElement => {
    const node = doc.createElement('button');
    node.type = 'button';
    node.setAttribute('data-vera-part', name);
    node.setAttribute('aria-label', host.getAttribute(key) ?? WORDS[key]);
    return node;
  };
  /** The author's `<template data-vera-part="entry">`, else the name and a remove button, with a handle where an element around the list can sort. */
  const make = (): Entry => {
    const own = host.querySelector<HTMLTemplateElement>(`template${part('entry')}`)?.content.firstElementChild;
    let node: HTMLElement;
    if (own?.localName === 'li') node = doc.importNode(own, true) as HTMLElement;
    else {
      node = doc.createElement('li');
      const label = doc.createElement('span');
      label.setAttribute('data-vera-part', 'label');
      const remove = button('remove', 'remove-text');
      remove.textContent = '×';
      const around = list.parentElement;
      if (around !== null && around !== host && around.localName.includes('-')) node.append(button('handle', 'move-text'));
      node.append(label, remove);
    }
    const named = [...node.querySelectorAll('[aria-label*="{item}"]')].map((each): [Element, string] => [each, each.getAttribute('aria-label') as string]);
    return { node, item: null, label: node.querySelector(part('label')), named };
  };
  /** The entry's words, and whether it can be taken away. A fieldset around the host turns the button off by itself. */
  const fill = (box: HTMLInputElement, entry: Entry): void => {
    const item = nameOf(box);
    if (item !== entry.item) {
      entry.item = item;
      if (entry.label !== null) entry.label.textContent = item;
      for (const [node, text] of entry.named) node.setAttribute('aria-label', text.replace('{item}', () => item));
    }
    const around = box.closest('fieldset[disabled]');
    const off = box.disabled || (around !== null && around !== host && host.contains(around));
    const remove = entry.node.querySelector<HTMLButtonElement>(`button${part('remove')}`);
    if (remove !== null && remove.disabled !== off) remove.disabled = off;
  };

  const hasFocus = (node: HTMLElement): boolean => node.contains((node.getRootNode() as Document | ShadowRoot).activeElement);
  /** The entries in the order they stand. */
  const standing = (): HTMLElement[] => {
    const ours = new Set([...entries.values()].map(({ node }) => node));
    return ([...list.children] as HTMLElement[]).filter((node) => ours.has(node));
  };
  /** The others move around the entry with focus: a moved node loses it. */
  const arrange = (nodes: HTMLElement[]): void => {
    const now = standing();
    if (now.length === nodes.length && now.every((node, i) => node === nodes[i])) return;
    const still = nodes.findIndex(hasFocus);
    nodes.forEach((node, i) => {
      if (i !== still) list.insertBefore(node, i < still ? nodes[still] : null);
    });
  };

  /** Set once it is made: what `sync` itself writes needs no second pass. */
  let observer: MutationObserver | null = null;
  /** The entries follow the checkboxes: one that is ticked comes at the end, one that is not goes, the others keep their place. */
  const sync = (): void => {
    const boxes = boxesIn(host, list);
    const now = standing();
    /** Of those that were there and are: one may have come or gone in the same task. Sets: 500 chosen are 500 steps, not 250,000. */
    const nowSet = new Set(now);
    const leftSet = new Set(left);
    const stayed = left.filter((node) => nowSet.has(node));
    if (now.filter((node) => leftSet.has(node)).some((node, i) => node !== stayed[i])) theirs = true;
    const ticked = new Set(boxes.filter((box) => box.checked));
    for (const [box, { node }] of [...entries])
      if (!ticked.has(box)) {
        entries.delete(box);
        lent.undo(node, 'hidden');
        node.remove();
      }
    const order = standing();
    const added: HTMLElement[] = [];
    for (const box of ticked) {
      let entry = entries.get(box);
      if (entry === undefined) {
        entries.set(box, (entry = make()));
        added.push(entry.node);
      }
      fill(box, entry);
    }
    /** Ours that a page took out as it drew the list again: each goes back after the one it stood after. */
    const ours = new Set([...entries.values()].map(({ node }) => node));
    const placed = new Set(order);
    left
      .filter((node) => ours.has(node))
      .forEach((node, i, all) => {
        if (placed.has(node)) return;
        order.splice(i === 0 ? 0 : order.indexOf(all[i - 1] as HTMLElement) + 1, 0, node);
        placed.add(node);
      });
    arrange(theirs ? [...order, ...added] : inPlace([...ticked]).map((box) => (entries.get(box) as Entry).node));
    left = standing();
    const note = host.querySelector<HTMLElement>(part('empty'));
    if (note !== (empty?.node ?? null)) {
      if (empty !== null) empty.node.hidden = empty.was;
      empty = note === null ? null : { node: note, was: note.hidden };
    }
    if (note !== null && note.hidden !== entries.size > 0) note.hidden = entries.size > 0;
    /** What comes while something is searched is searched too, and once nothing is, all show again. */
    const fields = [...host.querySelectorAll<HTMLInputElement>(SEARCH)];
    for (const name of SEARCHES) {
      const field = fields.find((each) => each.matches(part(name)));
      if ((field?.value.trim() ?? '') !== '' || narrowed.has(name)) filter(name, field);
    }
    /*@__NOINLINE__*/ cap(boxes);
    buttons();
    observer?.takeRecords();
  };
  /** A value a script wrote to `checked` raises no event: at focus, only a box whose state the entries do not match calls for a pass. */
  const onFocusIn = (): void => {
    if (boxesIn(host, list).some((box) => box.checked !== entries.has(box))) sync();
  };

  /**
   * The order, where it counts: our values change places among themselves, in the places the platform gave them, and every other
   * field keeps its own. Of two with one name and one value no reader can tell which is which.
   */
  const onFormData = (event: Event): void => {
    const form = event.target;
    const data = (event as FormDataEvent).formData;
    sync();
    const ours = boxesIn(host, list).filter((box) => box.form === form && box.checked && box.name !== '' && !box.matches(':disabled'));
    if (ours.length < 2) return;
    const all = [...data];
    const slots: number[] = [];
    for (const [i, [name, value]] of all.entries()) {
      const next = ours[slots.length];
      if (next !== undefined && name === next.name && value === next.value) slots.push(i);
    }
    /** The page has changed the data already: it is the page's. */
    if (slots.length < ours.length) return;
    const order = standing();
    const at = (box: HTMLInputElement): number => order.indexOf((entries.get(box) as Entry).node);
    const sorted = [...ours].sort((a, b) => at(a) - at(b));
    if (sorted.every((box, i) => box === ours[i])) return;
    sorted.forEach((box, i) => (all[slots[i] as number] = [box.name, box.value]));
    for (const name of new Set(all.map(([each]) => each))) data.delete(name);
    /** A `File` goes back as it is, with its own name. */
    for (const [name, value] of all) data.append(name, value as string);
  };

  /** One key: a range of ticks says its last, with the count of them all. */
  const onChange = (event: Event): void => {
    const box = event.target as HTMLInputElement;
    if (bulk || !boxesIn(host, list).includes(box)) return;
    const had = entries.has(box);
    theirs = true;
    sync();
    if (had === entries.has(box)) return;
    tell(words(had ? 'removed-message' : 'added-message', nameOf(box)));
    if (!had && entries.size >= most()) tellLimit();
  };
  /** A click on the checkbox, so the page hears the platform's own events and can refuse it. */
  const onClick = (event: MouseEvent): void => {
    /** Choosing all counts for itself. */
    if (!bulk && refuse(event)) return;
    const all = event.composedPath().find((node) => (node as Element).matches?.(`button:is(${part('choose-all')},${part('remove-all')})`)) as HTMLButtonElement | undefined;
    if (all !== undefined) {
      if (event.defaultPrevented) return;
      const choose = all.matches(part('choose-all'));
      if (all.getAttribute('aria-disabled') !== 'true') every(choose);
      else if (choose && entries.size >= most()) tellLimit();
      return;
    }
    const pressed =event.composedPath().find((node) => (node as Element).matches?.(`button${part('remove')}`)) as HTMLButtonElement | undefined;
    if (pressed === undefined || event.defaultPrevented) return;
    const found = [...entries].find(([, { node }]) => node.contains(pressed));
    if (found === undefined) return;
    const [box, { node }] = found;
    event.preventDefault();
    const next = beside(node, 'nextElementSibling') ?? beside(node, 'previousElementSibling');
    const focused = hasFocus(node);
    box.click();
    if (entries.has(box) || !focused) return;
    /** Focus goes on: to the entry that took its place, else to the search that hides the others, else back to where choices are made. */
    const to =
      next?.querySelector<HTMLElement>(`button${part('remove')}:not(:disabled)`) ??
      (next === null && narrowed.has('search-chosen') && entries.size > 0 ? host.querySelector<HTMLElement>(`input${part('search-chosen')}`) : null) ??
      host.querySelector<HTMLElement>('[role="option"][tabindex="0"]') ??
      boxesIn(host, list).find((each) => !each.matches(':disabled'));
    to?.focus();
  };

  /** After a reset the order is the served one again. */
  let resetting = 0;
  const root = host.getRootNode();
  const onReset = (event: Event): void => {
    if (event.defaultPrevented || !boxesIn(host, list).some((box) => box.form === event.target)) return;
    win.clearTimeout(resetting);
    resetting = win.setTimeout(() => {
      /** A listener after this one may have canceled it. */
      if (event.defaultPrevented) return;
      theirs = false;
      left = standing();
      sync();
    }, 0);
  };

  /** What is searched, at each key; the count found is said, as a list that narrows says nothing of itself. */
  const onInput = (event: Event): void => {
    const field = event.target as HTMLInputElement;
    const name = SEARCHES.find((each) => field.matches(`input${part(each)}`));
    if (name === undefined) return;
    const shown = filter(name, field);
    buttons();
    observer?.takeRecords();
    tell(words('found-message', '', shown), 'vera-transfer-list-found');
  };
  /** Enter in a search would send the form, by the browser's rule for a form's one field. */
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Enter' && !event.isComposing && (event.target as Element).matches(SEARCH)) event.preventDefault();
    else if (event.key === ' ' && !event.repeat) refuse(event);
  };

  sync();
  observer = new win.MutationObserver(sync);
  observer.observe(host, { childList: true, subtree: true, characterData: true, attributeFilter: ['aria-label', 'checked', 'data-vera-label', 'disabled', 'max'] });
  host.addEventListener('change', onChange);
  host.addEventListener('click', onClick);
  host.addEventListener('input', onInput);
  host.addEventListener('keydown', onKeyDown);
  /** A value a script wrote to `checked` raises no event. */
  host.addEventListener('focusin', onFocusIn);
  root.addEventListener('reset', onReset);
  root.addEventListener('formdata', onFormData);
  /** A page that comes back has its form's state put back after this ran. */
  win.addEventListener('pageshow', sync);
  return () => {
    observer?.disconnect();
    win.clearTimeout(resetting);
    host.removeEventListener('change', onChange);
    host.removeEventListener('click', onClick);
    host.removeEventListener('input', onInput);
    host.removeEventListener('keydown', onKeyDown);
    host.removeEventListener('focusin', onFocusIn);
    root.removeEventListener('reset', onReset);
    root.removeEventListener('formdata', onFormData);
    win.removeEventListener('pageshow', sync);
    for (const { node } of entries.values()) node.remove();
    if (empty !== null) empty.node.hidden = empty.was;
    lent.giveBack();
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
      adoptOwnSheet(host, SHEET, LOOK, WORKS);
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
