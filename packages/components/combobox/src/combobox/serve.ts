/** **One input served**, the tag's or in the page's own box (`./plain`): the list of its suggestions, the keys, a choice written as the user's own edit, and what `strict` refuses. */
import { anchor } from '@verajs/hooks/anchor';
import type { Anchored } from '@verajs/hooks/anchor';
import { announce } from '@verajs/hooks/announce';
import { lightDismiss } from '@verajs/hooks/light-dismiss';
import { flatText, fold, giveAttribute as give, isPopoverOpen as isOpen, labelName, languageOf, listenFor, matching, nextId, observerFor, optionNode, placeAfter, putAttribute as put, revealIn } from '@verajs/components-utils';
import type { Suggestion } from '@verajs/components-utils';
import { diagnostic, quoted, warnOnce } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import type { ComboboxReason, ComboboxSelectDetail } from '../types.js';
import { groupNode } from './groups.js';
import { completionOf, isSuggestion } from './rows.js';
import { createRefusal } from './validity.js';

/** On the host: the tag, or the page's own box, which writes it. */
const MARK = 'data-vera-combobox';
/** On what is served inside it, while it is. */
const PART = 'data-vera-combobox-part';
/** The most rows drawn at once. */
const LIMIT = 100;
/** How long typing rests before the count is said: a message in the middle of it talks over the typed letters. */
const SAY_MS = 1000;
/** How long typing rests before `auto-highlight` marks a row: while one is active, NVDA may not say what is typed. */
const HIGHLIGHT_MS = 500;
/** The types a `list` attribute and a whole-value write both work on. */
const TYPES = ['text', 'search', 'url', 'tel', 'email'];

/** What the element says, by attribute. No plural is needed, so one template serves each language. */
const WORDS = {
  'count-label': 'Suggestions: {total}',
  'more-label': '{shown} of {total}',
  'empty-label': 'No suggestions',
  'loading-label': 'Loading',
  'strict-message': 'Choose one of the suggestions.',
} as const;

/** A suggestion, and the `<optgroup>` it is in: its name, and which of that name it is, with a line break between. */
interface Row extends Suggestion {
  group: string | null;
}
/** `complete-inline`: the text typed, the whole it was completed to, and by which row. */
type Completion = { typed: string; whole: string; row: Row };
/** What the author wrote that is served. Any of the three can come, go or be replaced later. */
type Parts = { input: HTMLInputElement; rich: HTMLElement | null; trigger: HTMLButtonElement | null };
interface Served extends Parts {
  /** The list, the author's or ours. */
  list: HTMLElement;
  /** The id the author's `list` attribute named. */
  named: () => string | null;
  /** What an attribute says has changed. */
  refresh: () => void;
  release: () => void;
}

type Prefix = '' | 'data-vera-';
/** `"false"` on the page's own box is off, as a framework writes it. */
const has = (host: Element, prefix: Prefix, name: string): boolean => host.hasAttribute(prefix + name) && (prefix === '' || host.getAttribute(prefix + name) !== 'false');

const serveInput = (host: HTMLElement, { input, rich, trigger }: Parts, prefix: Prefix, gone: () => void): Served => {
  /** What an `<li>` of the author's own list stands for, where its text is not it. */
  const VALUE = `${prefix || 'data-'}value`;
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const root = input.getRootNode() as Document | ShadowRoot;
  const id = nextId('vcb');
  const undo: (() => void)[] = [];

  const list = rich ?? doc.createElement('div');
  if (rich === null) list.setAttribute('data-vera-part', 'list');
  /** Seen only: what it says is announced, and a listbox holds options alone. */
  const more = doc.createElement(list.localName === 'ul' || list.localName === 'ol' ? 'li' : 'div');
  for (const [name, value] of [['data-vera-part', 'more'], [PART, 'more'], ['aria-hidden', 'true'], ['hidden', '']]) more.setAttribute(name, value);
  undo.push(() => more.remove());
  undo.push(give(list, 'id', `${id}-list`), give(list, 'role', 'listbox'), put(list, PART, 'list'));
  /** Manual, whatever the author wrote for a page with no script: an `auto` one would close on a press in the input. */
  undo.push(put(list, 'popover', 'manual'));
  /** `anchor` puts each inline property back, which can leave an empty attribute. */
  if (!list.hasAttribute('style'))
    undo.push(() => {
      if (list.getAttribute('style') === '') list.removeAttribute('style');
    });
  if (list.hasAttribute('hidden')) {
    const before = list.getAttribute('hidden') as string;
    list.removeAttribute('hidden');
    undo.push(() => list.setAttribute('hidden', before));
  }
  const nameIsOurs = !list.hasAttribute('aria-label') && !list.hasAttribute('aria-labelledby');
  if (nameIsOurs) undo.push(() => list.removeAttribute('aria-label'));
  if (rich === null) {
    list.append(more);
    host.append(list);
    undo.push(() => list.remove());
  }

  undo.push(put(input, PART, 'input'), give(input, 'role', 'combobox'), give(input, 'autocomplete', 'off'));
  undo.push(put(input, 'aria-controls', list.id), put(input, 'aria-expanded', 'false'));
  /** `aria-autocomplete` as it was last given, and how to take it off: `complete-inline` may come and go. */
  let told = '';
  let untell = (): void => {};
  undo.push(() => untell());
  /** The button is disabled because the input cannot be edited, and not by the page. */
  let disabledByUs = false;
  if (trigger !== null) {
    undo.push(put(trigger, PART, 'trigger'), give(trigger, 'type', 'button'), give(trigger, 'tabindex', '-1'), give(trigger, 'aria-controls', list.id));
    undo.push(put(trigger, 'aria-expanded', 'false'), () => {
      if (disabledByUs) trigger.disabled = false;
    });
  }

  /** The id the author's `list` attribute named: the attribute is off while served, and a framework may write it again. */
  let named: string | null = null;
  /** Where the suggestions are read: the author's rows, else the `<datalist>`. */
  let source: HTMLElement | null = null;
  /** What `connect` last looked for; undefined before the first time. */
  let sought: string | null | undefined;
  /** What the datalist is in, watched for another one in its place. */
  let around: Node | null = null;
  /** The whole root is watched, for a datalist that is named and missing. */
  let waiting = false;
  let rows: Row[] = [];
  /** An `<optgroup>` was read. */
  let grouped = false;
  /** The groups drawn, by their rows' `group`. */
  let groups = new Map<string, HTMLElement>();
  let matched: Row[] = [];
  let shown: Row[] = [];
  let active: Row | null = null;
  let language: string | undefined;
  /** The source changed since it was read. */
  let stale = true;
  /** The user asked for suggestions and has not left them: what comes later may open the list. */
  let wanted = false;
  /** The open button asked: every row, whatever the text. */
  let everything = false;
  /** `auto-highlight`'s rest after typing is over, and the user has done nothing since. */
  let due = false;
  /** Until the user takes what was added, or drops it. */
  let completed: Completion | null = null;
  let completing = 0;
  /** Our own write is under way. */
  let writing = false;
  let beforeInput: Event | null = null;
  /** The user typed, or moved by an arrow, since the list was last closed: until then an arrow starts at the text's own row. */
  let begun = false;
  /** Enter chose a row, and may still be held down. */
  let held = false;
  /** The text was last changed by a whole edit (`change`), not a letter ago. */
  let committed = false;
  /** The text a choice left, which stays a suggestion when the page's next list lacks it. */
  let chosen: string | null = null;
  let said = '';
  let saying = 0;
  let highlighting = 0;
  let resetting = 0;
  /** Set from a label's click until the task is over: the platform clicks the input within it. */
  let byLabel = 0;
  let count = 0;
  let placed: Anchored | null = null;
  /** The row that was active when an edit was announced, for one that then does not come. */
  let parked: Row | null = null;
  let parking = 0;
  const refusal = createRefusal(input);

  const off = (): boolean => input.matches(':disabled') || input.readOnly;
  const unfiltered = (): boolean => host.getAttribute(`${prefix}filter`) === 'none';
  /** The completion, while the input still holds it: a page may have written another text since. */
  const standing = (): Completion | null => (completed !== null && completed.whole === input.value ? completed : null);
  /** The row the user starts at: the field's own text, or `start-at` where the field is empty. */
  const ownRow = (): Row | undefined => {
    const text = input.value || host.getAttribute(`${prefix}start-at`);
    return shown.find(({ value }) => value === text);
  };
  const isBusy = (): boolean => source?.getAttribute('aria-busy') === 'true';
  const word = (name: keyof typeof WORDS): string =>
    (host.getAttribute(prefix + name) ?? WORDS[name]).replace('{shown}', shown.length.toLocaleString(language)).replace('{total}', matched.length.toLocaleString(language));

  /** The author's rows: each with what we wrote on it taken off again. */
  const taken = new Map<HTMLElement, (() => void)[]>();
  const take = (node: HTMLElement): void => {
    if (taken.has(node)) return;
    const hidden = node.getAttribute('hidden');
    const selected = node.getAttribute('aria-selected');
    node.removeAttribute('aria-selected');
    taken.set(node, [
      give(node, 'role', 'option'),
      give(node, 'id', `${id}-${++count}`),
      give(node, 'data-vera-part', 'option'),
      put(node, PART, 'option'),
      () => (hidden === null ? node.removeAttribute('hidden') : node.setAttribute('hidden', hidden)),
      () => (selected === null ? node.removeAttribute('aria-selected') : node.setAttribute('aria-selected', selected)),
    ]);
  };
  const letGo = (node: HTMLElement): void => {
    for (const each of taken.get(node) ?? []) each();
    taken.delete(node);
  };

  /**
   * Finds the source, and watches it and, for a datalist, the place it is in, so one replaced is followed. One that is
   * named and not there is looked for at each use; only while the user waits for it is the whole root watched.
   */
  const connect = (): void => {
    const at = rich ?? (named === null ? null : root.getElementById(named));
    const found = at !== null && (rich !== null || at.localName === 'datalist') ? at : null;
    const waits = found === null && wanted && Boolean(named);
    const place = rich === null && found !== null ? found.parentNode : null;
    const moved = found !== source || sought !== named || place !== around;
    if (!moved && waits === waiting) return;
    source = found;
    sought = named;
    around = place;
    waiting = waits;
    stale ||= moved;
    watch.disconnect();
    if (found === null) {
      if (waits) watch.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['id'] });
      return;
    }
    watch.observe(found, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: rich === null ? ['id', 'value', 'label', 'disabled', 'aria-busy'] : [VALUE, 'aria-disabled', 'aria-busy'],
    });
    if (place !== null) watch.observe(place, { childList: true });
  };
  const onSource = (records: MutationRecord[]): void => {
    if (!host.isConnected) return gone();
    const before = source;
    connect();
    /** Not ours to act on: a neighbor's change, or our own line. */
    if (source === before && !records.some(({ target }) => source !== null && source.contains(target) && !more.contains(target))) return;
    stale = true;
    if (wanted) update();
    judge();
  };
  /** The datalist may be anywhere in the page. */
  const { observer: watch, end: unwatch } = observerFor(host, win.MutationObserver, onSource);

  /** Reads the source into `rows`. An unchanged suggestion keeps its row, and so its node, its id and its folded text. */
  const read = (): void => {
    connect();
    const now = languageOf(input);
    if (!stale && now === language) return;
    const keyOf = (value: string, label: string, disabled: boolean, group: string | null): string => `${value}\n${label}\n${disabled}\n${group}`;
    const old = new Map<unknown, Row>();
    if (now === language) for (const row of rows) old.set(rich === null ? keyOf(row.value, row.label, row.disabled, row.group) : row.source, row);
    stale = grouped = false;
    language = now;
    const next: Row[] = [];
    const add = (from: HTMLElement, written: string, label: string, disabled: boolean, group: string | null): void => {
      /** A text input holds no line breaks. */
      const value = written.replace(/[\r\n]+/g, '');
      if (value === '') return;
      const key = rich === null ? keyOf(value, label, disabled, group) : from;
      const known = old.get(key);
      old.delete(key);
      if (known !== undefined && known.value === value && known.label === label && known.disabled === disabled) {
        known.source = from;
        next.push(known);
      } else next.push({ value, label, disabled, text: `${fold(value, language)}\n${fold(label, language)}`, source: from, node: rich === null ? null : from, group });
    };
    if (rich !== null) {
      const present = new Set<Element>();
      for (const child of rich.children as HTMLCollectionOf<HTMLElement>) {
        const role = child.getAttribute('role');
        /** A row with another role is the author's own heading or rule: always shown, never chosen. */
        if (child === more || (role === null ? child.localName !== 'li' : role !== 'option')) continue;
        const text = flatText(child.textContent ?? '');
        const value = child.getAttribute(VALUE) ?? text;
        if (value === '') continue;
        present.add(child);
        take(child);
        add(child, value, text, child.getAttribute('aria-disabled') === 'true', null);
      }
      for (const node of [...taken.keys()]) if (!present.has(node)) letGo(node);
    } else if (source !== null) {
      /** How many groups of each name were read: two of one name are two groups. */
      const counted = new Map<string, number>();
      let around: HTMLOptGroupElement | null = null;
      let group: string | null = null;
      for (const option of source.querySelectorAll('option')) {
        const within = option.closest('optgroup');
        if (within !== around) {
          around = within;
          /** One with no name has nothing to show: its rows stand by themselves. */
          const name = flatText(within?.label ?? '');
          const before = counted.get(name) ?? 0;
          counted.set(name, before + 1);
          group = name === '' ? null : `${name}\n${before}`;
          grouped ||= group !== null;
        }
        add(option, option.value, flatText(option.label), option.disabled || within?.disabled === true, group);
      }
    }
    rows = next;
  };

  const setActive = (row: Row | null): void => {
    if (row === active) return;
    active?.node?.removeAttribute('aria-selected');
    active = row;
    const node = row?.node ?? null;
    if (node === null) return input.removeAttribute('aria-activedescendant');
    node.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', node.id);
    /** A group's first row brings its heading: no key goes to a heading, so none else would scroll back to it. */
    const above = grouped ? (node.previousElementSibling as HTMLElement | null) : null;
    if (above?.getAttribute(PART) === 'group-label') revealIn(list, above);
    revealIn(list, node);
  };

  /** Only when they differ: a row put back where it was would lose the press that is on it. */
  const fill = (parent: HTMLElement, nodes: HTMLElement[]): void => {
    if (parent.children.length !== nodes.length || nodes.some((node, at) => parent.children[at] !== node)) parent.replaceChildren(...nodes);
  };
  /** The rows' nodes, those of each `<optgroup>` put in a group. A group still shown keeps its node, so its rows stay where they are. */
  const inGroups = (nodes: HTMLElement[]): HTMLElement[] => {
    const before = groups;
    groups = new Map();
    const top: HTMLElement[] = [];
    const filled: [HTMLElement, HTMLElement[]][] = [];
    let last: string | null = null;
    let inside = top;
    for (const [at, node] of nodes.entries()) {
      const { group } = shown[at] as Row;
      if (group === null) inside = top;
      else if (group !== last) {
        const drawn = before.get(group) ?? /*@__NOINLINE__*/ groupNode(doc, PART, group.split('\n')[0] as string);
        groups.set(group, drawn);
        top.push(drawn);
        inside = [drawn.firstElementChild as HTMLElement];
        filled.push([drawn, inside]);
      }
      last = group;
      inside.push(node);
    }
    for (const [drawn, children] of filled) fill(drawn, children);
    return top;
  };

  /** What the text finds, drawn. The active row follows its value, never its place; its value gone, nothing is active. */
  const draw = (): void => {
    read();
    matched = everything || unfiltered() ? rows : matching(rows, standing()?.typed ?? input.value, language);
    shown = matched.slice(0, LIMIT);
    if (rich !== null) {
      const visible = new Set(shown);
      for (const row of rows) if (row.source.hidden === visible.has(row)) row.source.hidden = !visible.has(row);
      if (list.lastElementChild !== more) list.append(more);
    } else {
      const nodes = shown.map((row) => (row.node ??= optionNode(doc, PART, `${id}-${++count}`, row)));
      fill(list, [...(grouped ? /*@__NOINLINE__*/ inGroups(nodes) : nodes), more]);
    }
    /** The author's own list says it for itself, and is where it is read. */
    if (rich === null) {
      if (isBusy()) list.setAttribute('aria-busy', 'true');
      else list.removeAttribute('aria-busy');
    }
    const text = isBusy() ? word('loading-label') : matched.length > shown.length ? word('more-label') : '';
    if (more.textContent !== text) more.textContent = text;
    more.hidden = text === '';
    if (active !== null && !shown.includes(active)) {
      const { value } = active;
      setActive(shown.find((row) => row.value === value && !row.disabled) ?? null);
    }
  };

  const expanded = (open: boolean): void => {
    input.setAttribute('aria-expanded', String(open));
    trigger?.setAttribute('aria-expanded', String(open));
  };
  const hide = (): void => {
    dismiss.deactivate();
    placed?.release();
    placed = null;
    setActive(null);
    expanded(false);
    if (isOpen(list)) list.hidePopover();
  };
  const show = (): void => {
    if (isOpen(list) || off() || !list.isConnected) return;
    if (nameIsOurs) {
      const name = labelName(input);
      if (name !== '') list.setAttribute('aria-label', name);
    }
    list.showPopover();
    /** The page may refuse it, in `beforetoggle`. */
    if (!isOpen(list)) return;
    /** Measured, so it is right under a transform too; and it follows `visualViewport`, so a phone's keyboard does not cover it. */
    const box = [...host.querySelectorAll('[data-vera-part="box"]')].find((node) => node.contains(input));
    placed = anchor(list, box ?? input.closest('[data-vera-input-host],[data-vera-input-box]') ?? input, { placement: 'bottom-start', size: 'match', squeeze: true });
    placed.open();
    list.scrollTop = 0;
    /**
     * The row the user starts at: one out of view goes to the middle. Once placed, which may make the list shorter.
     * Scrolled to and no more, so it is not active: the first arrow makes it so.
     */
    const own = ownRow()?.node;
    if (own) revealIn(list, own);
    if (own && list.scrollTop > 0) list.scrollTop += (list.clientHeight - own.offsetHeight) / 2;
    dismiss.activate();
    expanded(true);
  };
  /** The user is done with the list. */
  const stop = (): void => {
    win.clearTimeout(saying);
    win.clearTimeout(highlighting);
    win.clearTimeout(completing);
    wanted = everything = due = begun = false;
    completed = null;
    said = '';
    hide();
    if (waiting) connect();
  };
  /** An Escape comes with its event, and where the engine has no `CloseWatcher` it comes here before the input hears the key. A press outside keeps the text. */
  const dismiss = lightDismiss(host, (key) => {
    if (!host.isConnected) return gone();
    if (key !== undefined) dropTail();
    stop();
  });

  /** Said when it changes, once typing rests: the count, or that there is none, or that more is coming. */
  const say = (): void => {
    win.clearTimeout(saying);
    saying = win.setTimeout(() => {
      if (source === null || !host.isConnected) return;
      const text = word(isBusy() ? 'loading-label' : matched.length === 0 ? 'empty-label' : matched.length > shown.length ? 'more-label' : 'count-label');
      if (text === said) return;
      said = text;
      announce(host, text, { key: id });
    }, SAY_MS);
  };
  const highlight = (): void => {
    if (!due || active !== null || !isOpen(list)) return;
    /** The one the text was completed from, where there is one: Enter then takes what is read in the input. */
    const row = standing()?.row;
    setActive(row !== undefined && shown.includes(row) ? row : (shown.find(({ disabled }) => !disabled) ?? null));
  };
  const update = (): void => {
    draw();
    if (shown.length > 0 || isBusy()) show();
    else hide();
    highlight();
    say();
  };
  /** The user asked by a key or a press. True when the list is open now. */
  const ask = (all: boolean): boolean => {
    if (off()) return false;
    wanted = true;
    everything = all;
    update();
    return isOpen(list);
  };
  /** What the user does next is theirs: no row is marked for them. */
  const rest = (): void => {
    win.clearTimeout(highlighting);
    win.clearTimeout(completing);
    due = false;
  };

  /**
   * `strict`. A text is refused once it is committed, and pardoned as soon as it is a suggestion, so typing is never
   * interrupted. Nothing is judged while there is nothing to judge by: no source, rows still loading, or an empty list that
   * the page does not filter itself.
   */
  const judge = (): void => {
    if (!has(host, prefix, 'strict') || input.value === '' || input.value === chosen) return refusal.clear();
    read();
    if (source === null || isBusy() || (rows.length === 0 && !unfiltered()) || isSuggestion(rows, input.value, language)) refusal.clear();
    else if (committed) refusal.set(word('strict-message'));
  };

  /**
   * Writes the value, from the place `from` on, as the user's own edit, so undo has it, one undo of a whole value brings the
   * typed text back, and the platform fires `change` when the input is left. The setter serves where the engine refuses the command, and where `maxlength`, which binds
   * typing and not a script, would cut the value. False when the page refused the edit in `beforeinput`.
   */
  const write = (value: string, from = 0): boolean => {
    input.focus();
    if (input.value === value) return true;
    writing = true;
    beforeInput = null;
    try {
      /** An email's caret cannot be set, and its text only ever changes whole. */
      if (from === 0) input.select();
      else input.setSelectionRange(from, input.value.length);
      const tail = value.slice(from);
      const fits = input.maxLength < 0 || value.length <= input.maxLength;
      const done = fits && typeof doc.execCommand === 'function' && (tail === '' ? doc.execCommand('delete') : doc.execCommand('insertText', false, tail));
      if ((beforeInput as Event | null)?.defaultPrevented) return false;
      if (done) return true;
      /** The prototype's setter, not the instance's: React tracks a controlled value through an own-property setter. */
      Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value')!.set!.call(input, value);
      input.dispatchEvent(new win.InputEvent('input', { bubbles: true, composed: true, inputType: 'insertReplacementText', data: value }));
      return true;
    } finally {
      writing = false;
    }
  };

  /** Selected, so the next letter replaces it. */
  const selectTail = (): void => {
    const now = standing();
    if (now !== null) input.setSelectionRange(now.typed.length, now.whole.length);
  };
  /** The user took it: the caret goes after it, and the next letter no longer replaces it. */
  const takeTail = (): void => {
    if (standing() !== null) input.setSelectionRange(input.value.length, input.value.length);
    completed = null;
  };
  /** The text as it was typed again. True when there was a tail. */
  const dropTail = (): boolean => {
    const now = standing();
    completed = null;
    if (now === null) return false;
    write(now.typed, now.typed.length);
    judge();
    return true;
  };
  /** `complete-inline`: adds the rest of the first suggestion that starts with the text, an edit of its own. */
  const complete = (): void => {
    const text = input.value;
    /** An email has no caret to read, so it is never completed. */
    if (off() || root.activeElement !== input || input.selectionStart !== text.length) return;
    const found = /*@__NOINLINE__*/ completionOf(shown, text, language);
    if (found === null || found.whole === text || (input.maxLength >= 0 && found.whole.length > input.maxLength)) return;
    /** The typed letters stay as they are, so a mark left out would make a text that `strict` refuses. */
    if (has(host, prefix, 'strict') && !isSuggestion([found.row], found.whole, language)) return;
    completed = { typed: text, ...found };
    if (write(found.whole, text.length)) selectTail();
    else completed = null;
    judge();
  };
  const choose = (row: Row, reason: ComboboxReason): void => {
    if (row.disabled || off()) return;
    const detail: ComboboxSelectDetail = { value: row.value, label: row.label, option: row.source, reason };
    if (!host.dispatchEvent(new win.CustomEvent('beforecomboboxselect', { detail, bubbles: true, cancelable: true }))) return;
    takeTail();
    /** Closed first, so nothing is active while the text changes. */
    stop();
    if (!write(row.value)) return;
    chosen = input.value;
    judge();
    host.dispatchEvent(new win.CustomEvent('comboboxselect', { detail, bubbles: true }));
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    const { key } = event;
    /** 229: Safari's key that ends a composition says nothing else of it. */
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'Home' || key === 'End') {
      /** The caret's. Nothing is active before it moves, or a screen reader says the row and not the letter. */
      rest();
      completed = null;
      setActive(null);
      return;
    }
    if (key === 'Tab') return stop();
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    const open = isOpen(list);
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      rest();
      if (event.altKey) {
        if (key === 'ArrowUp' ? !open : !open && !ask(false)) return;
        if (key === 'ArrowUp') stop();
      } else {
        if (!open && !ask(false)) return;
        const own = begun || active !== null ? undefined : ownRow();
        const at = own ?? active;
        begun = true;
        /** A disabled one is where the move starts, and not where it goes. */
        setActive(own?.disabled === false ? own : (shown[placeAfter(at === null ? -1 : shown.indexOf(at), key === 'ArrowDown' ? 1 : -1, shown.length)] ?? null));
      }
      event.preventDefault();
    } else if (key === 'Enter' && !event.altKey) {
      /** The same press, still held, would submit. */
      if (event.repeat && held) return event.preventDefault();
      held = open && active !== null;
      if (!held) {
        takeTail();
        return stop();
      }
      event.preventDefault();
      choose(active as Row, 'keyboard');
    } else if (key === 'Escape') {
      const dropped = dropTail();
      stop();
      /** Open, it was the list's, and nothing else hears it: `<vera-input>` clears a search field by it, on this same input. */
      if (!open && !dropped) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };
  const onBeforeInput = (event: Event): void => {
    beforeInput = event;
    if (writing || active === null) return;
    /** Before the text changes: NVDA says no deletion while a row is active. */
    parked = active;
    setActive(null);
    win.clearTimeout(parking);
    /** A page that refused the edit, or a full `maxlength`, leaves the text as it was: the row is active again. */
    parking = win.setTimeout(() => {
      if (parked !== null && isOpen(list) && shown.includes(parked)) setActive(parked);
      parked = null;
    }, 0);
  };
  const onInput = (event: Event): void => {
    parked = null;
    committed = false;
    /** Before the page's listeners above hear it, so they can read where the typed text ends. */
    if (writing) {
      /** Pardoned while the event runs: Firefox asks here whether its own bubble may go, and one left up takes the presses under it. */
      judge();
      return selectTail();
    }
    completed = null;
    chosen = null;
    judge();
    setActive(null);
    rest();
    everything = false;
    /** Autofill, a spelling correction and a script's event are no request for suggestions. */
    const how = (event as InputEvent).inputType ?? '';
    const typed = how !== '' && how !== 'insertReplacementText';
    wanted ||= typed;
    if (!wanted) return;
    begun = true;
    list.scrollTop = 0;
    update();
    /**
     * A letter at a time: no paste, and no composition, which is the IME's to write. A task later, so every listener hears
     * the letter's own `input` with the text as typed, and then the completion's.
     */
    if (how === 'insertText' && !(event as InputEvent).isComposing && input.value !== '' && has(host, prefix, 'complete-inline')) completing = win.setTimeout(complete, 0);
    /** Forward only: a row marked after a deletion would fight it. */
    if (typed && how.startsWith('insert') && input.value !== '' && has(host, prefix, 'auto-highlight'))
      highlighting = win.setTimeout(() => {
        due = true;
        highlight();
      }, HIGHLIGHT_MS);
  };
  const onChange = (): void => {
    committed = true;
    judge();
  };
  /**
   * A click on a label of the input's, and not on the input in it: the click the platform then gives the input is to focus
   * it. Told by the order of the two, since a screen reader's click on the input has no pointer before it either.
   */
  const onRootClick = (event: Event): void => {
    const path = event.composedPath();
    if (path.includes(input) || ![...(input.labels ?? [])].some((label) => path.includes(label))) return;
    win.clearTimeout(byLabel);
    byLabel = win.setTimeout(() => {
      byLabel = 0;
    }, 0);
  };
  const onInputClick = (): void => {
    if (byLabel !== 0) return;
    rest();
    completed = null;
    setActive(null);
    if (!isOpen(list)) ask(false);
  };
  const onFocusOut = (event: FocusEvent): void => {
    const to = event.relatedTarget as Node | null;
    /** The whole window lost focus: the input has it still. */
    if (to === null ? root.activeElement === input : to === input || to === trigger || list.contains(to)) return;
    stop();
  };
  /** Moved in the page with its list open: the platform closed it, and says so to nobody. */
  const onFocus = (): void => {
    if (placed !== null && !isOpen(list)) stop();
  };
  /** Focus and the caret stay in the input. */
  const keepFocus = (event: Event): void => event.preventDefault();
  const onListClick = (event: MouseEvent): void => {
    /** In a `<label>` around the element, a press here would press the input too. */
    event.preventDefault();
    const path = event.composedPath();
    const row = shown.find(({ node }) => node !== null && path.includes(node));
    /** detail 0: a click no pointer made, a screen reader's. */
    if (row !== undefined) choose(row, event.detail === 0 ? 'keyboard' : 'pointer');
  };
  const onTriggerClick = (): void => {
    if (isOpen(list)) return stop();
    input.focus();
    rest();
    ask(true);
  };
  /** Closed by the page, or by the platform. The event comes a task later, so the popover itself is asked. */
  const onToggle = (): void => {
    if (!isOpen(list) && placed !== null) stop();
  };
  /** A reset reaches the form before its values are back: read a task later. */
  const onReset = (event: Event): void => {
    /** A page that asks first cancels this one after it has reset from inside its own listener: that one's timer stands. */
    if (event.target !== input.form || event.defaultPrevented) return;
    win.clearTimeout(resetting);
    resetting = win.setTimeout(() => {
      /** Asked again: a listener after this one may have canceled it, and then nothing was reset. */
      if (event.defaultPrevented) return;
      stop();
      committed = false;
      chosen = null;
      refusal.clear();
    }, 0);
  };

  const refresh = (): void => {
    const written = input.getAttribute('list');
    if (written !== null) {
      named = written;
      input.removeAttribute('list');
    }
    if (rich === null && !list.isConnected) host.append(list);
    connect();
    const how = has(host, prefix, 'complete-inline') ? 'both' : 'list';
    if (how !== told) {
      untell();
      untell = give(input, 'aria-autocomplete', (told = how));
    }
    if (trigger !== null) {
      const locked = input.disabled || input.readOnly;
      if (locked && !trigger.disabled) trigger.disabled = disabledByUs = true;
      else if (!locked && disabledByUs) trigger.disabled = disabledByUs = false;
    }
    if (off()) stop();
    else if (wanted) update();
    judge();
  };

  input.addEventListener('keydown', onKeyDown);
  input.addEventListener('beforeinput', onBeforeInput);
  input.addEventListener('input', onInput);
  input.addEventListener('change', onChange);
  input.addEventListener('click', onInputClick);
  input.addEventListener('focus', onFocus);
  host.addEventListener('focusout', onFocusOut);
  list.addEventListener('pointerdown', keepFocus);
  list.addEventListener('click', onListClick);
  list.addEventListener('toggle', onToggle);
  trigger?.addEventListener('pointerdown', keepFocus);
  trigger?.addEventListener('click', onTriggerClick);
  const ends = [listenFor(host, root, 'reset', onReset), listenFor(host, root, 'click', onRootClick, { capture: true })];
  refresh();

  return {
    input,
    rich,
    trigger,
    list,
    named: () => named,
    refresh,
    release: () => {
      stop();
      win.clearTimeout(resetting);
      win.clearTimeout(byLabel);
      win.clearTimeout(parking);
      unwatch();
      input.removeEventListener('keydown', onKeyDown);
      input.removeEventListener('beforeinput', onBeforeInput);
      input.removeEventListener('input', onInput);
      input.removeEventListener('change', onChange);
      input.removeEventListener('click', onInputClick);
      input.removeEventListener('focus', onFocus);
      host.removeEventListener('focusout', onFocusOut);
      list.removeEventListener('pointerdown', keepFocus);
      list.removeEventListener('click', onListClick);
      list.removeEventListener('toggle', onToggle);
      trigger?.removeEventListener('pointerdown', keepFocus);
      trigger?.removeEventListener('click', onTriggerClick);
      for (const end of ends) end();
      refusal.clear();
      for (const node of [...taken.keys()]) letGo(node);
      for (const each of undo) each();
      if (named !== null && !input.hasAttribute('list')) input.setAttribute('list', named);
    },
  };
};

/** Development: what the markup lacks. Each code is named literally at its call. */
const warn = (host: HTMLElement, subject: string, prefix: Prefix, served: Served | null): void => {
  if (host.localName.includes('-')) warnOnce('combobox', subject, 'combobox-tag-goes', __DEV__ && PROSE['combobox-tag-goes']());
  if (served === null) return console.warn(diagnostic('combobox', subject, 'combobox-no-input', __DEV__ && PROSE['combobox-no-input']()));
  const { input, rich, trigger } = served;
  if (labelName(input) === '') console.warn(diagnostic('combobox', subject, 'combobox-no-name', __DEV__ && PROSE['combobox-no-name']()));
  const list = served.named();
  if (rich === null && (list === null || (input.getRootNode() as Document | ShadowRoot).getElementById(list)?.localName !== 'datalist'))
    console.warn(
      diagnostic('combobox', subject, 'combobox-no-suggestions', __DEV__ && PROSE['combobox-no-suggestions'](list === null ? 'its input has no list attribute' : `no <datalist> has the id ${quoted(list)}`)),
    );
  if (host.closest('label') !== null) console.warn(diagnostic('combobox', subject, 'combobox-in-label', __DEV__ && PROSE['combobox-in-label']()));
  if (
    trigger !== null &&
    !trigger.matches('[aria-label],[aria-labelledby],[title]') &&
    flatText(trigger.textContent ?? '') === '' &&
    trigger.querySelector('[aria-label],img[alt]:not([alt=""])') === null
  )
    console.warn(diagnostic('combobox', subject, 'combobox-trigger-no-name', __DEV__ && PROSE['combobox-trigger-no-name']()));
  const language = languageOf(input);
  const missing = Object.keys(WORDS)
    .filter((name) => !host.hasAttribute(prefix + name) && (name !== 'strict-message' || has(host, prefix, 'strict')))
    .map((name) => prefix + name);
  if (language !== undefined && !/^en\b/.test(language) && missing.length > 0)
    console.warn(diagnostic('combobox', subject, 'combobox-english-words', __DEV__ && PROSE['combobox-english-words'](language, missing.join(', '))));
};

/**
 * Serves `host`. `subject` is how development names it, and `prefix` what the names of its options and words start with. `gone` is called where one that has left the page is found out by what
 * the page around it hears: nothing tells the page's own box.
 */
export const serve = (host: HTMLElement, subject: string, prefix: Prefix, gone: () => void): (() => void) => {
  const win = host.ownerDocument.defaultView as Window & typeof globalThis;
  if (prefix === '') host.setAttribute(MARK, '');
  let served: Served | null = null;
  /** A renderer may append any of the parts after the host, or swap one: what is served is found again. */
  const track = (): void => {
    const input = [...host.querySelectorAll('input')].find(({ type }) => TYPES.includes(type)) ?? null;
    const rich = [...host.querySelectorAll<HTMLElement>('[data-vera-part="list"]')].find((node) => served === null || served.rich !== null || served.list !== node) ?? null;
    const trigger = host.querySelector<HTMLButtonElement>('button[data-vera-part="trigger"]');
    if (served !== null && served.input === input && served.rich === rich && served.trigger === trigger) return served.refresh();
    served?.release();
    served = input === null ? null : serveInput(host, { input, rich, trigger }, prefix, gone);
  };
  track();
  const observer = new win.MutationObserver((records) => {
    /** What happens inside the list is our own drawing, or the author's rows, which `serveInput` watches. */
    const list = served?.list;
    if (list === undefined || records.some(({ target }) => !list.contains(target))) track();
  });
  observer.observe(host, { childList: true, subtree: true, attributeFilter: ['list', 'type', 'disabled', 'readonly', `${prefix}filter`, `${prefix}strict`, `${prefix}complete-inline`] });
  let timer = 0;
  /** A task later, so a framework that appends the input after the host, and a `<vera-field>` that labels it, have run. */
  if (__DEV__) timer = win.setTimeout(() => host.isConnected && warn(host, subject, prefix, served), 0);
  return () => {
    if (__DEV__) win.clearTimeout(timer);
    observer.disconnect();
    served?.release();
    if (prefix === '') host.removeAttribute(MARK);
  };
};
